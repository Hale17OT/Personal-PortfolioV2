const fs = require('fs');
const http = require('http');
const net = require('net');
const Module = require('module');
const path = require('path');
const { spawn, execFileSync } = require('child_process');
const { chromium } = require('playwright');
const ts = require('typescript');

const REPO_ROOT = path.resolve(__dirname, '..');
const LOOPBACK_HOST = '127.0.0.1';
const SERVER_READY_TIMEOUT_MS = 20000;
const PROHIBITED_TERMS_REGEX = /betting|wager|sportsbook|odds|\bbet\b/i;

const EXPECTED_RELIC_SPECS = [
  { id: 'movn', baseY: 1.067, proxyCenter: [-0.88, 1.21, -2.98], proxyRadius: 0.2 },
  { id: 'shoptr', baseY: 0.96, proxyCenter: [2.22, 1.1, -2.42], proxyRadius: 0.2 },
  { id: 'checklist-app', baseY: 1.329, proxyCenter: [-0.97, 1.47, -3.26], proxyRadius: 0.2 },
  { id: 'power-platform', baseY: 0.96, proxyCenter: [1.78, 1.1, -2.76], proxyRadius: 0.2 },
  { id: 'folder-icon-generator', baseY: 1.38, proxyCenter: [2.04, 1.52, -2.86], proxyRadius: 0.2 },
  { id: 'power-canvas', baseY: 1.067, proxyCenter: [-1.38, 1.21, -2.98], proxyRadius: 0.2 },
  { id: 'ninth', baseY: 0.88, proxyCenter: [0.58, 1.02, -2.76], proxyRadius: 0.2 },
  { id: 'resume', baseY: 1.06, proxyCenter: [0.36, 1.2, -1.92], proxyRadius: 0.2 },
  { id: 'experience', baseY: 1.329, proxyCenter: [-1.79, 1.47, -3.26], proxyRadius: 0.2 },
];

function reserveFreeLoopbackPort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, LOOPBACK_HOST, () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

function fetchHttpText(url) {
  return new Promise((resolve) => {
    const req = http.get(url, { timeout: 1500 }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => {
        if (body.length < 65536) body += chunk;
      });
      res.on('end', () => resolve({ statusCode: res.statusCode ?? 0, body }));
    });
    req.on('error', () => resolve({ statusCode: 0, body: '' }));
    req.on('timeout', () => {
      req.destroy();
      resolve({ statusCode: 0, body: '' });
    });
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function startOwnedViteServer() {
  const viteBin = path.join(REPO_ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
  if (!fs.existsSync(viteBin)) {
    throw new Error(`Vite CLI not found at ${viteBin}`);
  }

  const port = await reserveFreeLoopbackPort();
  const baseUrl = `http://${LOOPBACK_HOST}:${port}`;
  let stderrLog = '';
  let stdoutLog = '';
  let earlyExitCode = null;

  const child = spawn(
    process.execPath,
    [viteBin, '--host', LOOPBACK_HOST, '--port', String(port), '--strictPort'],
    {
      cwd: REPO_ROOT,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    }
  );

  child.stdout.on('data', (chunk) => {
    stdoutLog += chunk.toString();
  });
  child.stderr.on('data', (chunk) => {
    stderrLog += chunk.toString();
  });
  child.on('exit', (code) => {
    earlyExitCode = code;
  });

  const deadline = Date.now() + SERVER_READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (earlyExitCode !== null) {
      throw new Error(
        `Spawned Vite server exited prematurely (code ${earlyExitCode}).\nSTDOUT:\n${stdoutLog}\nSTDERR:\n${stderrLog}`
      );
    }
    const rootRes = await fetchHttpText(baseUrl);
    if (rootRes.statusCode === 200 && rootRes.body.includes('id="app"')) {
      const probeRes = await fetchHttpText(`${baseUrl}/src/data/lairCatalog.ts`);
      if (probeRes.statusCode === 200 && probeRes.body.includes('RELIC_CATALOG')) {
        return { spawned: child, baseUrl, port };
      }
    }
    await sleep(200);
  }

  terminateSpawnedServer(child);
  throw new Error(
    `Timed out after ${SERVER_READY_TIMEOUT_MS}ms waiting for owned Vite server at ${baseUrl}.\nSTDOUT:\n${stdoutLog}\nSTDERR:\n${stderrLog}`
  );
}

function terminateSpawnedServer(child) {
  if (!child || child.killed || child.exitCode !== null) return;
  if (process.platform === 'win32' && child.pid) {
    try {
      execFileSync('taskkill', ['/T', '/F', '/PID', String(child.pid)], {
        stdio: 'ignore',
      });
      return;
    } catch {
      // Fall back to child.kill below if process already exited.
    }
  }
  try {
    child.kill('SIGTERM');
  } catch {
    // Ignore if already terminated.
  }
}

async function launchBrowserWithFallback() {
  try {
    return await chromium.launch({ channel: 'chrome' });
  } catch {
    return await chromium.launch();
  }
}

function scanTypeScriptAstForProhibitedTerms(relFilePath) {
  const absPath = path.join(REPO_ROOT, relFilePath);
  const sourceText = fs.readFileSync(absPath, 'utf-8');
  const sf = ts.createSourceFile(absPath, sourceText, ts.ScriptTarget.ES2020, true);

  function visit(node) {
    if (ts.isRegularExpressionLiteral(node)) {
      return;
    }
    if (
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node)
    ) {
      const match = PROHIBITED_TERMS_REGEX.exec(node.text);
      if (match) {
        const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
        throw new Error(
          `Prohibited term "${match[0]}" found in ${relFilePath}:${line + 1}`
        );
      }
    }
    ts.forEachChild(node, visit);
  }

  visit(sf);
}

function loadTypeScriptDataModule(absPath, cache = new Map()) {
  const normalized = path.resolve(absPath);
  if (cache.has(normalized)) {
    return cache.get(normalized).exports;
  }

  const source = fs.readFileSync(normalized, 'utf-8');
  const transpiled = ts.transpileModule(source, {
    fileName: normalized,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
      strict: true,
    },
  });

  const mod = new Module(normalized, module);
  mod.filename = normalized;
  mod.paths = Module._nodeModulePaths(path.dirname(normalized));
  cache.set(normalized, mod);

  const originalRequire = mod.require.bind(mod);
  mod.require = (request) => {
    if (request.startsWith('.')) {
      const baseResolved = path.resolve(path.dirname(normalized), request);
      const candidates = [
        baseResolved,
        `${baseResolved}.ts`,
        path.join(baseResolved, 'index.ts'),
      ];
      for (const candidate of candidates) {
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return loadTypeScriptDataModule(candidate, cache);
        }
      }
    }
    return originalRequire(request);
  };

  mod._compile(transpiled.outputText, normalized);
  return mod.exports;
}

function assertFiniteNear(actual, expected, label, eps = 1e-6) {
  if (typeof actual !== 'number' || !Number.isFinite(actual) || Math.abs(actual - expected) > eps) {
    throw new Error(`${label} mismatch: expected ${expected}, got ${String(actual)}`);
  }
}

function assertVecEquals(actual, expected, label) {
  if (
    !Array.isArray(actual) ||
    actual.length !== expected.length ||
    actual.some(
      (v, idx) => typeof v !== 'number' || !Number.isFinite(v) || Math.abs(v - expected[idx]) > 1e-6
    )
  ) {
    throw new Error(
      `${label} mismatch: expected [${expected.join(', ')}], got ${JSON.stringify(actual)}`
    );
  }
}

function assertCleanExportedStrings(value, contextPath) {
  if (typeof value === 'string') {
    const match = PROHIBITED_TERMS_REGEX.exec(value);
    if (match) {
      throw new Error(
        `Prohibited term "${match[0]}" in exported data at ${contextPath}`
      );
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, idx) =>
      assertCleanExportedStrings(item, `${contextPath}[${idx}]`)
    );
    return;
  }
  if (value && typeof value === 'object' && !(value instanceof RegExp)) {
    for (const [key, child] of Object.entries(value)) {
      assertCleanExportedStrings(child, `${contextPath}.${key}`);
    }
  }
}

function runCatalogAndSourceComplianceChecks() {
  const summary = [];

  for (const relPath of [
    'src/data/content.ts',
    'src/data/lairCatalog.ts',
    'src/composables/useDialogLock.ts',
    'src/composables/useLairState.ts',
    'src/composables/useSound.ts',
  ]) {
    scanTypeScriptAstForProhibitedTerms(relPath);
  }

  const rawUseSoundText = fs.readFileSync(
    path.join(REPO_ROOT, 'src', 'composables', 'useSound.ts'),
    'utf-8'
  );
  const rawUseSoundMatch = PROHIBITED_TERMS_REGEX.exec(rawUseSoundText);
  if (rawUseSoundMatch) {
    throw new Error(
      `Prohibited term "${rawUseSoundMatch[0]}" found in raw src/composables/useSound.ts`
    );
  }

  summary.push(
    'Static AST & raw source scan clean across content.ts, lairCatalog.ts, useDialogLock.ts, useLairState.ts, and useSound.ts'
  );

  const cache = new Map();
  const contentMod = loadTypeScriptDataModule(
    path.join(REPO_ROOT, 'src', 'data', 'content.ts'),
    cache
  );
  const catalogMod = loadTypeScriptDataModule(
    path.join(REPO_ROOT, 'src', 'data', 'lairCatalog.ts'),
    cache
  );

  assertCleanExportedStrings(contentMod, 'content.ts');
  assertCleanExportedStrings(catalogMod, 'lairCatalog.ts');

  if (
    !(catalogMod.LAIR_PROHIBITED_TERMS_REGEX instanceof RegExp) ||
    catalogMod.LAIR_PROHIBITED_TERMS_REGEX.source !== PROHIBITED_TERMS_REGEX.source ||
    catalogMod.LAIR_PROHIBITED_TERMS_REGEX.flags !== 'i'
  ) {
    throw new Error(
      'LAIR_PROHIBITED_TERMS_REGEX must match required superset pattern with stateless flag "i"'
    );
  }

  for (const sample of ['wagering', 'against the odds', 'sportsbook', 'betting', 'a bet on']) {
    let threw = false;
    try {
      catalogMod.assertCleanLairCopy(sample, 'compliance-self-test');
    } catch {
      threw = true;
    }
    if (!threw) {
      throw new Error(`assertCleanLairCopy failed to reject prohibited sample "${sample}"`);
    }
  }

  const cauldron = catalogMod.CAULDRON_DEFINITION;
  if (!cauldron || cauldron.id !== 'cauldron') {
    throw new Error('Missing CAULDRON_DEFINITION with id "cauldron"');
  }
  assertFiniteNear(cauldron.baseY, 0.16, 'CAULDRON_DEFINITION.baseY');
  assertFiniteNear(cauldron.kettleRadius, 0.38, 'CAULDRON_DEFINITION.kettleRadius');
  assertFiniteNear(cauldron.proxyRadius, 0.36, 'CAULDRON_DEFINITION.proxyRadius');
  assertVecEquals(cauldron.proxyCenter, [1.18, 0.54, -2.68], 'CAULDRON_DEFINITION.proxyCenter');

  assertFiniteNear(catalogMod.LAIR_BREAKPOINT_MOBILE_MAX, 768, 'LAIR_BREAKPOINT_MOBILE_MAX');
  assertFiniteNear(catalogMod.LAIR_FLOOR_Y, 0.0508, 'LAIR_FLOOR_Y');
  assertVecEquals(
    catalogMod.LAIR_FRONT_STAGE_POSES.desktop,
    [-0.46, -0.02, -1.38],
    'LAIR_FRONT_STAGE_POSES.desktop'
  );
  assertVecEquals(
    catalogMod.LAIR_FRONT_STAGE_POSES.mobile,
    [0.0, 0.28, -1.52],
    'LAIR_FRONT_STAGE_POSES.mobile'
  );

  const presets = catalogMod.LAIR_CAMERA_PRESETS;
  if (!presets || !presets.desktop || !presets.tablet || !presets.mobile) {
    throw new Error('Missing LAIR_CAMERA_PRESETS entries');
  }
  assertFiniteNear(presets.desktop.fov, 49, 'LAIR_CAMERA_PRESETS.desktop.fov');
  assertFiniteNear(presets.tablet.fov, 50, 'LAIR_CAMERA_PRESETS.tablet.fov');
  assertFiniteNear(
    presets.tablet.preserveHorizontalFovBelowAspect,
    1.333,
    'LAIR_CAMERA_PRESETS.tablet.preserveHorizontalFovBelowAspect'
  );
  assertFiniteNear(presets.tablet.maxFov, 68, 'LAIR_CAMERA_PRESETS.tablet.maxFov');
  assertFiniteNear(presets.mobile.fov, 58, 'LAIR_CAMERA_PRESETS.mobile.fov');
  assertFiniteNear(presets.mobile.maxYawRad, 0.57, 'LAIR_CAMERA_PRESETS.mobile.maxYawRad');

  // Exercise resolveCameraPresetFov across wide, interpolated, capped, and fallback aspects
  assertFiniteNear(
    catalogMod.resolveCameraPresetFov(presets.tablet, 1440 / 900),
    50,
    'resolveCameraPresetFov(tablet, wide)'
  );
  const interpolatedFov = catalogMod.resolveCameraPresetFov(presets.tablet, 1024 / 900);
  const expectedInterpolated =
    (2 * Math.atan(Math.tan((50 * Math.PI) / 360) * (1.333 / (1024 / 900))) * 180) / Math.PI;
  assertFiniteNear(
    interpolatedFov,
    expectedInterpolated,
    'resolveCameraPresetFov(tablet, interpolated)'
  );
  assertFiniteNear(
    catalogMod.resolveCameraPresetFov(presets.tablet, 769 / 900),
    68,
    'resolveCameraPresetFov(tablet, capped)'
  );
  assertFiniteNear(
    catalogMod.resolveCameraPresetFov(presets.tablet, Number.NaN),
    50,
    'resolveCameraPresetFov(tablet, NaN fallback)'
  );

  const relics = catalogMod.RELIC_CATALOG;
  if (!Array.isArray(relics) || relics.length !== EXPECTED_RELIC_SPECS.length) {
    throw new Error(`Expected 9 entries in RELIC_CATALOG, got ${relics?.length}`);
  }

  EXPECTED_RELIC_SPECS.forEach((expected, idx) => {
    const actual = relics[idx];
    if (!actual || actual.id !== expected.id) {
      throw new Error(
        `RELIC_CATALOG[${idx}] expected id "${expected.id}", got "${actual?.id}"`
      );
    }
    if (catalogMod.RELIC_BY_ID[expected.id] !== actual) {
      throw new Error(`RELIC_BY_ID["${expected.id}"] does not reference RELIC_CATALOG[${idx}]`);
    }
    assertFiniteNear(actual.baseY, expected.baseY, `${expected.id}.baseY`);
    assertFiniteNear(actual.proxyRadius, expected.proxyRadius, `${expected.id}.proxyRadius`);
    assertVecEquals(actual.proxyCenter, expected.proxyCenter, `${expected.id}.proxyCenter`);
  });

  const selectedIds = ['movn', 'power-platform', 'ninth', 'shoptr', 'checklist-app'];
  for (const id of selectedIds) {
    const entry = catalogMod.getProjectShowcaseEntry(id);
    if (
      entry.source !== 'selected-work' ||
      !entry.problem ||
      !Array.isArray(entry.decisions) ||
      entry.decisions.length === 0
    ) {
      throw new Error(`Expected selected-work showcase entry for "${id}"`);
    }
  }

  for (const fallbackId of ['folder-icon-generator', 'power-canvas']) {
    const entry = catalogMod.getProjectShowcaseEntry(fallbackId);
    if (
      entry.source !== 'project-registry' ||
      entry.problem !== null ||
      entry.decisions.length !== 0 ||
      !entry.lede ||
      !entry.body ||
      entry.stack.length === 0
    ) {
      throw new Error(`Expected clean PROJECTS fallback showcase entry for "${fallbackId}"`);
    }
  }

  if (
    catalogMod.RELIC_BY_ID.resume.resumeData.cvHref !== '/Hallelujah-Abdissa-CV.pdf' ||
    catalogMod.RELIC_BY_ID.experience.experienceData.experience.length !== 4
  ) {
    throw new Error('Resume or Experience relic payload missing canonical CV references');
  }

  summary.push(
    'Verified RELIC_CATALOG (9 relics), CAULDRON_DEFINITION, camera presets, FOV curve, and 5-vs-7 selectedWork resolution'
  );
  return summary;
}

async function runPortfolioRuntimeChecks(page, baseUrl) {
  const results = [];
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(baseUrl);

  const titles = [
    'Movn Platform',
    'ShopTR',
    'Safety Checklist',
    'Power Platform Portfolio',
    'Folder Icon Generator',
    'PowerCanvas',
    'NINTH',
  ];

  for (const title of titles) {
    const bloom = page.getByRole('button', { name: `Open ${title} project`, exact: true });
    await bloom.click();
    const dialog = page.getByRole('dialog');
    await dialog.waitFor({ state: 'visible' });
    if ((await dialog.getAttribute('aria-labelledby')) !== 'project-dialog-title') {
      throw new Error(`Missing dialog label for ${title}`);
    }
    if ((await dialog.locator('#project-dialog-title').innerText()) !== title) {
      throw new Error(`Wrong project title for ${title}`);
    }
    if (!(await page.locator('#app').evaluate((el) => el.inert))) {
      throw new Error(`Background #app not inert while ${title} dialog open`);
    }
    await page.keyboard.press('Shift+Tab');
    if (!(await dialog.evaluate((el) => el.contains(document.activeElement)))) {
      throw new Error(`Focus escaped dialog for ${title}`);
    }
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached' });
    if (!(await bloom.evaluate((el) => el === document.activeElement))) {
      throw new Error(`Focus not returned to trigger for ${title}`);
    }
    results.push(`${title}: opens, focus trapped, Escape closes, focus restored`);
  }

  // Check #8: Active .bloom-footage playback -> Pause freeze -> Resume playback -> Reduced-motion freeze
  await page.waitForFunction(
    () => {
      const els = Array.from(document.querySelectorAll('.bloom-footage'));
      return els.length > 0 && els.some((el) => !el.paused && el.readyState >= 2);
    },
    undefined,
    { timeout: 8000 }
  );
  const initialTimes = await page
    .locator('.bloom-footage')
    .evaluateAll((els) => els.map((el) => el.currentTime));
  await page.waitForFunction(
    (baseline) => {
      const els = Array.from(document.querySelectorAll('.bloom-footage'));
      return els.some(
        (el, idx) => !el.paused && Math.abs(el.currentTime - (baseline[idx] ?? 0)) >= 0.04
      );
    },
    initialTimes,
    { timeout: 5000 }
  );

  await page.getByRole('button', { name: 'Pause bloom animations' }).click();
  const pausedSnapshot = await page
    .locator('.bloom-footage')
    .evaluateAll((els) => ({
      count: els.length,
      allPaused: els.length > 0 && els.every((el) => el.paused),
      times: els.map((el) => el.currentTime),
    }));
  if (!pausedSnapshot.allPaused) {
    throw new Error('Pause failed: expected >0 .bloom-footage elements and all paused');
  }
  await sleep(220);
  const pausedFrozenCheck = await page.locator('.bloom-footage').evaluateAll(
    (els, baseline) =>
      els.length > 0 &&
      els.every((el, idx) => el.paused && el.currentTime === baseline[idx]),
    pausedSnapshot.times
  );
  if (!pausedFrozenCheck) {
    throw new Error('Pause freeze failed: .bloom-footage currentTime advanced while paused');
  }

  await page.getByRole('button', { name: 'Resume bloom animations' }).click();
  const resumeBaseline = await page
    .locator('.bloom-footage')
    .evaluateAll((els) => els.map((el) => el.currentTime));
  await page.waitForFunction(
    (baseline) => {
      const els = Array.from(document.querySelectorAll('.bloom-footage'));
      return els.some(
        (el, idx) => !el.paused && Math.abs(el.currentTime - (baseline[idx] ?? 0)) >= 0.04
      );
    },
    resumeBaseline,
    { timeout: 5000 }
  );

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(
    () => {
      const els = Array.from(document.querySelectorAll('.bloom-footage'));
      return els.length > 0 && els.every((el) => el.paused);
    },
    undefined,
    { timeout: 5000 }
  );
  const reducedBaseline = await page
    .locator('.bloom-footage')
    .evaluateAll((els) => els.map((el) => el.currentTime));
  await sleep(220);
  const reducedMotionCheck = await page.locator('.bloom-footage').evaluateAll(
    (els, baseline) =>
      els.length > 0 &&
      els.every((el, idx) => el.paused && el.currentTime === baseline[idx]),
    reducedBaseline
  );
  if (!reducedMotionCheck) {
    throw new Error('Reduced motion failed: expected all .bloom-footage paused with 0 delta');
  }
  results.push('Pause/resume and reduced motion work');
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)) {
      throw new Error(`Overflow at ${width}`);
    }
    results.push(`No horizontal overflow at ${width}px`);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Toggle navigation' }).click();
  await page
    .getByRole('navigation', { name: 'Mobile navigation' })
    .getByRole('link', { name: 'Work', exact: true })
    .click();
  if (await page.locator('#mobile-nav').count()) {
    throw new Error('Mobile nav did not close');
  }
  results.push('Mobile navigation opens and closes on selection');

  await page.getByRole('button', { name: 'Read NINTH case study' }).click();
  const ninthDialog = page.getByRole('dialog');
  await ninthDialog.waitFor({ state: 'visible' });
  if ((await ninthDialog.locator('#project-dialog-title').innerText()) !== 'NINTH') {
    throw new Error('Mobile NINTH check opened the wrong project dialog');
  }
  const text = await ninthDialog.innerText();
  const accessibleTexts = await page.evaluate(() => {
    const attrs = ['aria-label', 'aria-description', 'title', 'alt'];
    const parts = [];
    for (const el of document.querySelectorAll('*')) {
      for (const attr of attrs) {
        const val = el.getAttribute(attr);
        if (val) parts.push(val);
      }
      const describedBy = el.getAttribute('aria-describedby');
      if (describedBy) {
        for (const id of describedBy.split(/\s+/).filter(Boolean)) {
          const target = document.getElementById(id);
          if (target && target.textContent) parts.push(target.textContent);
        }
      }
    }
    return parts.join('\n');
  });
  if (PROHIBITED_TERMS_REGEX.test(text) || PROHIBITED_TERMS_REGEX.test(accessibleTexts)) {
    throw new Error('Excluded topic present in NINTH dialog or accessible descriptions');
  }

  const screenshotDir = path.join(REPO_ROOT, 'output', 'playwright');
  fs.mkdirSync(screenshotDir, { recursive: true });
  await page.screenshot({ path: path.join(screenshotDir, 'ninth-mobile.png') });
  await page.keyboard.press('Escape');
  await ninthDialog.waitFor({ state: 'detached' });

  if (pageErrors.length > 0) {
    throw new Error(`Uncaught pageerror(s): ${pageErrors.join(' | ')}`);
  }

  return results;
}

async function runKeyboardRegressionChecks(page, baseUrl) {
  const checks = [];
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(baseUrl);

  const root = page.locator('.retro-experience-root');
  const initialOff = await root.evaluate((el) => el.classList.contains('state-off'));
  if (!initialOff) {
    throw new Error('Expected initial .retro-experience-root to have class state-off');
  }

  const movnTrigger = page.getByRole('button', {
    name: 'Open Movn Platform project',
    exact: true,
  });
  await movnTrigger.focus();
  await page.keyboard.press('Enter');

  const dialog = page.getByRole('dialog');
  await dialog.waitFor({ state: 'visible' });
  const titleText = await dialog.locator('#project-dialog-title').innerText();
  if (titleText !== 'Movn Platform') {
    throw new Error(`Expected Movn Platform dialog on Enter, got "${titleText}"`);
  }

  const stillOffWhileOpen = await root.evaluate((el) => el.classList.contains('state-off'));
  if (!stillOffWhileOpen) {
    throw new Error(
      'Pressing Enter on Open Movn Platform project powered on the background room (state-off lost)'
    );
  }

  const pauseBtnCountWhileOpen = await page
    .locator('button[aria-label="Pause bloom animations"]')
    .count();
  if (pauseBtnCountWhileOpen !== 1) {
    throw new Error(
      `Expected exactly 1 Pause bloom animations button in state-off, found ${pauseBtnCountWhileOpen}`
    );
  }
  checks.push(
    'P1 Keyboard Path A: Enter on Open Movn Platform project opens dialog while keeping state-off and 1 Pause button'
  );

  const closeBtn = dialog.locator('.modal-close');
  await closeBtn.focus();
  await page.keyboard.press('Space');
  await dialog.waitFor({ state: 'detached' });

  const stillOffAfterSpaceClose = await root.evaluate((el) =>
    el.classList.contains('state-off')
  );
  if (!stillOffAfterSpaceClose) {
    throw new Error(
      'Pressing Space on .modal-close powered on the background room (state-off lost)'
    );
  }

  const pauseRoleCountAfterClose = await page
    .getByRole('button', { name: 'Pause bloom animations' })
    .count();
  if (pauseRoleCountAfterClose !== 1) {
    throw new Error(
      `Expected 1 accessible Pause bloom animations button after Space close, found ${pauseRoleCountAfterClose}`
    );
  }

  const restoredToTrigger = await movnTrigger.evaluate((el) => el === document.activeElement);
  if (!restoredToTrigger) {
    throw new Error('Focus did not return to Open Movn Platform project after Space close');
  }
  checks.push(
    'P1 Keyboard Path B: Space on .modal-close detaches dialog cleanly while preserving state-off and restoring focus'
  );

  const thresholdBtn = page.locator('button.tv-off-prompt');
  await thresholdBtn.focus();
  await page.keyboard.press('Enter');
  const poweredOnFromPrompt = await root.evaluate((el) => !el.classList.contains('state-off'));
  if (!poweredOnFromPrompt) {
    throw new Error('Semantic button.tv-off-prompt failed to power on room via Enter');
  }
  await page.getByRole('button', { name: 'Open ShopTR project', exact: true }).click();
  await dialog.waitFor({ state: 'visible' });
  await page.waitForFunction(
    () => document.querySelector('.retro-experience-root')?.classList.contains('state-world'),
    undefined,
    { timeout: 5000 }
  );
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  const channelAfterBoot = (await page.locator('.lcd-bright').innerText()).trim();
  if (channelAfterBoot !== '02') {
    throw new Error(
      `Expected CH 02 preserved when ShopTR opened during boot window, got "${channelAfterBoot}"`
    );
  }
  checks.push(
    'Threshold activation & boot-window channel preservation: semantic button.tv-off-prompt powers room and preserves CH 02'
  );

  if (pageErrors.length > 0) {
    throw new Error(`Uncaught pageerror(s) in keyboard regression checks: ${pageErrors.join(' | ')}`);
  }

  return checks;
}

async function runArcaneAudioChecks(browser, baseUrl) {
  const audioChecks = [];
  const audioPage = await browser.newPage();
  const pageErrors = [];
  audioPage.on('pageerror', (err) => pageErrors.push(err.message));

  try {
    const harnessUrl = `${baseUrl}/__arcane-audio-harness__`;
    await audioPage.route(harnessUrl, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'text/html; charset=utf-8',
        body: '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Arcane Audio Harness</title></head><body><button id="unlock-audio-btn" type="button">Unlock Audio</button></body></html>',
      })
    );

    await audioPage.addInitScript(() => {
      const NativeAudioContext = window.AudioContext || window.webkitAudioContext;
      if (!NativeAudioContext) {
        throw new Error('Native AudioContext unavailable in Chromium harness');
      }

      const outgoingEdges = new Map();
      const nodeMeta = new Map();
      const everConnectedToDestination = new Set();

      const telemetry = {
        contexts: [],
        gainNodes: [],
        filterNodes: [],
        sourceNodes: [],
        createBufferCount: 0,
        expRampCount: 0,
        invalidParamCalls: [],
        errors: [],
      };

      window.addEventListener('unhandledrejection', (ev) => {
        telemetry.errors.push(`UnhandledRejection: ${String(ev.reason)}`);
      });

      function ensureEdgeSet(node) {
        let set = outgoingEdges.get(node);
        if (!set) {
          set = new Set();
          outgoingEdges.set(node, set);
        }
        return set;
      }

      function canReach(startNode, targetNode) {
        if (!startNode || !targetNode) return false;
        const visited = new Set([startNode]);
        const queue = [startNode];
        while (queue.length > 0) {
          const curr = queue.shift();
          if (curr === targetNode) return true;
          const nextSet = outgoingEdges.get(curr);
          if (!nextSet) continue;
          for (const nxt of nextSet) {
            if (!visited.has(nxt)) {
              visited.add(nxt);
              queue.push(nxt);
            }
          }
        }
        return false;
      }

      function countActiveIncoming(targetNode) {
        let count = 0;
        for (const [, targets] of outgoingEdges.entries()) {
          if (targets.has(targetNode)) count += 1;
        }
        return count;
      }

      const origConnect = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function patchedConnect(...args) {
        try {
          const result = origConnect.apply(this, args);
          const dest = args[0];
          if (dest && dest instanceof AudioNode) {
            ensureEdgeSet(this).add(dest);
            if (this.context && dest === this.context.destination) {
              everConnectedToDestination.add(this);
            }
          }
          return result;
        } catch (err) {
          telemetry.errors.push(`connect error: ${err && err.name}: ${err && err.message}`);
          throw err;
        }
      };

      const origDisconnect = AudioNode.prototype.disconnect;
      AudioNode.prototype.disconnect = function patchedDisconnect(...args) {
        const result = origDisconnect.apply(this, args);
        const meta = nodeMeta.get(this);
        if (meta) {
          meta.disconnectCount += 1;
        }
        if (args.length === 0) {
          outgoingEdges.delete(this);
        } else if (args[0] && args[0] instanceof AudioNode) {
          if (args.length === 1) {
            const set = outgoingEdges.get(this);
            if (set) set.delete(args[0]);
          }
        }
        return result;
      };

      for (const methodName of [
        'setValueAtTime',
        'linearRampToValueAtTime',
        'exponentialRampToValueAtTime',
        'setTargetAtTime',
        'setValueCurveAtTime',
        'cancelScheduledValues',
        'cancelAndHoldAtTime',
      ]) {
        const origMethod = AudioParam.prototype[methodName];
        if (typeof origMethod !== 'function') continue;
        AudioParam.prototype[methodName] = function patchedParamMethod(...args) {
          let allValid = true;
          if (methodName === 'setValueCurveAtTime') {
            const [values, startTime, duration] = args;
            const curveValid =
              values &&
              typeof values.length === 'number' &&
              values.length >= 2 &&
              Array.from(values).every((v) => typeof v === 'number' && Number.isFinite(v));
            allValid =
              Boolean(curveValid) &&
              typeof startTime === 'number' &&
              Number.isFinite(startTime) &&
              typeof duration === 'number' &&
              Number.isFinite(duration) &&
              duration > 0;
          } else {
            allValid = args.every((v) => typeof v === 'number' && Number.isFinite(v));
          }
          if (!allValid) {
            telemetry.invalidParamCalls.push(`${methodName}(${args.map(String).join(', ')})`);
          }
          if (methodName === 'exponentialRampToValueAtTime') {
            telemetry.expRampCount += 1;
            const [val, endTime] = args;
            if (
              typeof val !== 'number' ||
              !Number.isFinite(val) ||
              val < 0.0001 ||
              typeof endTime !== 'number' ||
              !Number.isFinite(endTime) ||
              endTime < 0
            ) {
              telemetry.invalidParamCalls.push(
                `exponentialRampToValueAtTime out-of-bounds(${String(val)}, ${String(endTime)})`
              );
            }
          }
          try {
            return origMethod.apply(this, args);
          } catch (err) {
            telemetry.invalidParamCalls.push(
              `${methodName} threw ${err && err.name}: ${err && err.message}`
            );
            telemetry.errors.push(`${methodName} threw ${err && err.name}: ${err && err.message}`);
            throw err;
          }
        };
      }

      function resolveMasterGainForContext(ctx) {
        for (const node of everConnectedToDestination) {
          if (node.context === ctx && node instanceof GainNode) {
            return node;
          }
        }
        return null;
      }

      class InstrumentedAudioContext extends NativeAudioContext {
        constructor(...args) {
          super(...args);
          telemetry.contexts.push(this);
        }

        createGain() {
          const g = super.createGain();
          const rec = { kind: 'gain', node: g, disconnectCount: 0 };
          nodeMeta.set(g, rec);
          telemetry.gainNodes.push(rec);
          return g;
        }

        createBiquadFilter() {
          const f = super.createBiquadFilter();
          const rec = { kind: 'filter', node: f, disconnectCount: 0 };
          nodeMeta.set(f, rec);
          telemetry.filterNodes.push(rec);
          return f;
        }

        createBuffer(...args) {
          telemetry.createBufferCount += 1;
          return super.createBuffer(...args);
        }

        createOscillator() {
          const osc = super.createOscillator();
          return this._instrumentSource(osc, 'oscillator');
        }

        createBufferSource() {
          const src = super.createBufferSource();
          return this._instrumentSource(src, 'bufferSource');
        }

        _instrumentSource(src, kind) {
          const rec = {
            kind,
            node: src,
            started: false,
            startArgs: null,
            stopped: false,
            stopArgs: null,
            hasOnEnded: false,
            routedToMasterAtStart: false,
            connectedDirectlyToDestination: false,
            endedObserved: false,
            disconnectCount: 0,
          };
          nodeMeta.set(src, rec);
          telemetry.sourceNodes.push(rec);

          src.addEventListener('ended', () => {
            setTimeout(() => {
              rec.endedObserved = true;
            }, 0);
          });

          const origStart = src.start.bind(src);
          src.start = (...sArgs) => {
            if (
              sArgs.length > 0 &&
              !sArgs.every((v) => typeof v === 'number' && Number.isFinite(v) && v >= 0)
            ) {
              telemetry.errors.push(`Invalid start args: ${sArgs.map(String).join(', ')}`);
            }
            const master = resolveMasterGainForContext(this);
            const directDest = Boolean(outgoingEdges.get(src)?.has(this.destination));
            rec.connectedDirectlyToDestination = directDest;
            rec.routedToMasterAtStart = Boolean(master && canReach(src, master) && !directDest);
            rec.hasOnEnded = typeof src.onended === 'function';
            try {
              const out = origStart(...sArgs);
              rec.started = true;
              rec.startArgs = sArgs;
              return out;
            } catch (err) {
              telemetry.errors.push(`start threw ${err && err.name}: ${err && err.message}`);
              throw err;
            }
          };

          const origStop = src.stop.bind(src);
          src.stop = (...stArgs) => {
            if (
              stArgs.length === 0 ||
              !stArgs.every((v) => typeof v === 'number' && Number.isFinite(v) && v >= 0)
            ) {
              telemetry.errors.push(`Invalid stop args: ${stArgs.map(String).join(', ')}`);
            }
            rec.hasOnEnded = rec.hasOnEnded || typeof src.onended === 'function';
            try {
              const out = origStop(...stArgs);
              rec.stopped = true;
              rec.stopArgs = stArgs;
              return out;
            } catch (err) {
              telemetry.errors.push(`stop threw ${err && err.name}: ${err && err.message}`);
              throw err;
            }
          };

          return src;
        }
      }

      window.AudioContext = InstrumentedAudioContext;
      if ('webkitAudioContext' in window) {
        window.webkitAudioContext = InstrumentedAudioContext;
      }

      window.__getArcaneAudioStatus = () => {
        const ctx = telemetry.contexts[0] || null;
        const master = ctx ? resolveMasterGainForContext(ctx) : null;
        const transientGains = telemetry.gainNodes.filter((g) => g.node !== master);

        const directNonMasterToDest = Array.from(everConnectedToDestination).filter(
          (n) => n !== master
        ).length;

        const startedCount = telemetry.sourceNodes.filter((s) => s.started).length;
        const stoppedCount = telemetry.sourceNodes.filter((s) => s.stopped).length;
        const endedCount = telemetry.sourceNodes.filter((s) => s.endedObserved).length;
        const disconnectedSources = telemetry.sourceNodes.filter(
          (s) => s.disconnectCount > 0 && (outgoingEdges.get(s.node)?.size ?? 0) === 0
        ).length;
        const disconnectedFilters = telemetry.filterNodes.filter(
          (f) => f.disconnectCount > 0 && (outgoingEdges.get(f.node)?.size ?? 0) === 0
        ).length;
        const disconnectedTransientGains = transientGains.filter(
          (g) => g.disconnectCount > 0 && (outgoingEdges.get(g.node)?.size ?? 0) === 0
        ).length;

        const activeIncomingToMaster = master ? countActiveIncoming(master) : 0;
        const activeIncomingToDestination = ctx ? countActiveIncoming(ctx.destination) : 0;

        const allEndedAndCleaned =
          telemetry.sourceNodes.length > 0 &&
          endedCount === telemetry.sourceNodes.length &&
          disconnectedSources === telemetry.sourceNodes.length &&
          disconnectedFilters === telemetry.filterNodes.length &&
          disconnectedTransientGains === transientGains.length &&
          activeIncomingToMaster === 0 &&
          activeIncomingToDestination === 1;

        return {
          contextState: ctx ? ctx.state : 'none',
          contextsCreated: telemetry.contexts.length,
          hasMasterGain: Boolean(master),
          everConnectedToDestinationCount: everConnectedToDestination.size,
          directNonMasterToDest,
          totalSources: telemetry.sourceNodes.length,
          oscillatorCount: telemetry.sourceNodes.filter((s) => s.kind === 'oscillator').length,
          bufferSourceCount: telemetry.sourceNodes.filter((s) => s.kind === 'bufferSource').length,
          startedCount,
          stoppedCount,
          allSourcesHaveOnEnded: telemetry.sourceNodes.every((s) => s.hasOnEnded),
          allSourcesRoutedToMaster: telemetry.sourceNodes.every(
            (s) => s.routedToMasterAtStart && !s.connectedDirectlyToDestination
          ),
          allStopAfterStart: telemetry.sourceNodes.every(
            (s) =>
              Array.isArray(s.startArgs) &&
              Array.isArray(s.stopArgs) &&
              typeof s.stopArgs[0] === 'number' &&
              s.stopArgs[0] > (s.startArgs[0] ?? 0)
          ),
          endedCount,
          disconnectedSources,
          totalFilters: telemetry.filterNodes.length,
          disconnectedFilters,
          totalTransientGains: transientGains.length,
          disconnectedTransientGains,
          activeIncomingToMaster,
          activeIncomingToDestination,
          createBufferCount: telemetry.createBufferCount,
          expRampCount: telemetry.expRampCount,
          invalidParamCalls: telemetry.invalidParamCalls.slice(),
          errors: telemetry.errors.slice(),
          allEndedAndCleaned,
        };
      };
    });

    await audioPage.goto(harnessUrl);

    // (a) Export & composable shape check + (b) Muted / disabled / zero-volume no-op check
    const exportAndMuteCheck = await audioPage.evaluate(async () => {
      const mod = await import('/src/composables/useSound.ts');
      const sound = mod.useSound();

      const newFnNames = [
        'playArcaneChime',
        'playLevitationHum',
        'playScrollUnfurl',
        'playQuillScratch',
        'playCauldronBubble',
      ];
      const legacyKeys = [
        'soundEnabled',
        'volume',
        'isMuted',
        'toggleSound',
        'toggleMute',
        'volumeUp',
        'volumeDown',
        'setVolume',
        'playClick',
        'previewProject',
        'stopPreview',
        'playMechanicalClick',
        'playCrtStartup',
        'playStaticBurst',
        'playDialClick',
        'startCrtHum',
        'stopCrtHum',
      ];

      const missingOnComposable = newFnNames.filter((k) => typeof sound[k] !== 'function');
      const missingDirectExport = newFnNames.filter((k) => typeof mod[k] !== 'function');
      const missingLegacy = legacyKeys.filter((k) => !(k in sound));

      // Test muted no-op (toggleMute from false -> true does not emit click)
      sound.toggleMute();
      if (sound.isMuted.value !== true) {
        throw new Error('Expected toggleMute() to set isMuted.value = true');
      }
      for (const fn of newFnNames) {
        sound[fn]();
        mod[fn]();
      }

      // Test zero-volume no-op
      sound.isMuted.value = false;
      sound.setVolume(0);
      for (const fn of newFnNames) {
        sound[fn]();
      }

      // Test disabled-sound no-op
      sound.setVolume(0.75);
      sound.soundEnabled.value = false;
      for (const fn of newFnNames) {
        sound[fn]();
      }

      const mutedSnapshot = window.__getArcaneAudioStatus();

      // Restore unmuted ready state and wire trusted gesture button for (c)
      sound.soundEnabled.value = true;
      sound.setVolume(0.75);
      sound.isMuted.value = false;

      const btn = document.getElementById('unlock-audio-btn');
      btn.addEventListener(
        'click',
        () => {
          sound.playArcaneChime();
          sound.playLevitationHum();
          sound.playScrollUnfurl();
          sound.playQuillScratch();
          sound.playCauldronBubble();

          for (let i = 0; i < 20; i++) {
            mod.playArcaneChime();
            mod.playQuillScratch();
          }
        },
        { once: true }
      );

      return {
        missingOnComposable,
        missingDirectExport,
        missingLegacy,
        mutedSnapshot,
      };
    });

    if (
      exportAndMuteCheck.missingOnComposable.length > 0 ||
      exportAndMuteCheck.missingDirectExport.length > 0 ||
      exportAndMuteCheck.missingLegacy.length > 0
    ) {
      throw new Error(
        `useSound export mismatch: composable=[${exportAndMuteCheck.missingOnComposable.join(',')}], direct=[${exportAndMuteCheck.missingDirectExport.join(',')}], legacy=[${exportAndMuteCheck.missingLegacy.join(',')}]`
      );
    }
    audioChecks.push(
      'Arcane Audio (a): All 5 new synthesizers exist on both useSound() and direct module exports alongside 100% preserved legacy exports'
    );

    if (
      exportAndMuteCheck.mutedSnapshot.startedCount !== 0 ||
      exportAndMuteCheck.mutedSnapshot.totalSources !== 0 ||
      exportAndMuteCheck.mutedSnapshot.errors.length > 0
    ) {
      throw new Error(
        `Muted/disabled/zero-volume calls were not clean no-ops: ${JSON.stringify(exportAndMuteCheck.mutedSnapshot)}`
      );
    }
    audioChecks.push(
      'Arcane Audio (b): Muted, sound-disabled, and zero-volume calls to all 5 synthesizers are clean no-ops (0 starts, 0 errors)'
    );

    // (c) Trigger unmuted synthesis + 20x rapid burst via trusted user click
    await audioPage.click('#unlock-audio-btn');

    const immediateStatus = await audioPage.evaluate(() => window.__getArcaneAudioStatus());
    if (
      immediateStatus.contextsCreated !== 1 ||
      !immediateStatus.hasMasterGain ||
      immediateStatus.everConnectedToDestinationCount !== 1 ||
      immediateStatus.directNonMasterToDest !== 0 ||
      !immediateStatus.allSourcesRoutedToMaster
    ) {
      throw new Error(
        `masterGain routing invariant violated: ${JSON.stringify(immediateStatus)}`
      );
    }
    if (
      immediateStatus.totalSources !== 114 ||
      immediateStatus.startedCount !== 114 ||
      immediateStatus.stoppedCount !== 114 ||
      !immediateStatus.allSourcesHaveOnEnded ||
      !immediateStatus.allStopAfterStart ||
      immediateStatus.expRampCount === 0 ||
      immediateStatus.invalidParamCalls.length > 0 ||
      immediateStatus.errors.length > 0
    ) {
      throw new Error(
        `Source scheduling / AudioParam math invariant violated: ${JSON.stringify(immediateStatus)}`
      );
    }
    if (immediateStatus.createBufferCount !== 1) {
      throw new Error(
        `Expected WeakMap noise AudioBuffer cache to allocate exactly 1 buffer across 43 noise strokes, got ${immediateStatus.createBufferCount}`
      );
    }

    await audioPage.waitForFunction(
      () => window.__getArcaneAudioStatus().allEndedAndCleaned === true,
      undefined,
      { timeout: 6000 }
    );

    const settledStatus = await audioPage.evaluate(() => window.__getArcaneAudioStatus());
    if (
      settledStatus.activeIncomingToMaster !== 0 ||
      settledStatus.activeIncomingToDestination !== 1 ||
      settledStatus.errors.length > 0
    ) {
      throw new Error(
        `Post-playback onended cleanup invariant violated: ${JSON.stringify(settledStatus)}`
      );
    }
    if (pageErrors.length > 0) {
      throw new Error(`Uncaught pageerror(s) in arcane audio checks: ${pageErrors.join(' | ')}`);
    }

    audioChecks.push(
      `Arcane Audio (c): Unmuted 5 synthesizers + 20x rapid burst (${settledStatus.totalSources} sources, ${settledStatus.createBufferCount} cached noise buffer) routed 100% via masterGain, scheduled finitely, and cleaned up to 0 dangling nodes via onended`
    );

    return audioChecks;
  } finally {
    await audioPage.close().catch(() => {});
  }
}

(async () => {
  let serverHandle = null;
  let browser = null;

  try {
    const catalogResults = runCatalogAndSourceComplianceChecks();
    serverHandle = await startOwnedViteServer();
    browser = await launchBrowserWithFallback();

    const arcaneAudioChecks = await runArcaneAudioChecks(browser, serverHandle.baseUrl);

    const page = await browser.newPage();

    const runtimeResults = await runPortfolioRuntimeChecks(page, serverHandle.baseUrl);
    if (runtimeResults.length !== 14) {
      throw new Error(`Expected 14 runtime compliance checks, got ${runtimeResults.length}`);
    }

    const keyboardPage = await browser.newPage();
    const keyboardRegressionChecks = await runKeyboardRegressionChecks(
      keyboardPage,
      serverHandle.baseUrl
    );
    await keyboardPage.close();

    console.log(
      JSON.stringify(
        {
          runtimeChecks: runtimeResults,
          keyboardRegressionChecks,
          arcaneAudioChecks,
          catalogChecks: catalogResults,
          ownedServerUrl: serverHandle.baseUrl,
        },
        null,
        2
      )
    );
    console.log('✅ ALL VERIFICATION CHECKS PASSED PERFECTLY!');
  } catch (err) {
    console.error('❌ Verification failed:', err);
    process.exitCode = 1;
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
    if (serverHandle?.spawned) {
      terminateSpawnedServer(serverHandle.spawned);
    }
  }
})();
