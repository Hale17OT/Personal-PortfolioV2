const fs = require('fs');
const http = require('http');
const net = require('net');
const path = require('path');
const { spawn, execFileSync } = require('child_process');
const { chromium } = require('playwright');

const REPO_ROOT = path.resolve(__dirname, '..');
const LOOPBACK_HOST = '127.0.0.1';
const SERVER_READY_TIMEOUT_MS = 20000;
const PROHIBITED_TERMS_REGEX = /betting|wager|sportsbook|odds|\bbet\b/i;

function assert(condition, message) {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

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

async function startOwnedViteServer() {
  const viteBin = path.join(REPO_ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
  assert(fs.existsSync(viteBin), `Vite CLI not found at ${viteBin}`);

  const port = await reserveFreeLoopbackPort();
  const baseUrl = `http://${LOOPBACK_HOST}:${port}`;
  let stdoutLog = '';
  let stderrLog = '';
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
      const probeRes = await fetchHttpText(`${baseUrl}/src/App.vue`);
      if (probeRes.statusCode === 200) {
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
      // Process may have exited already; fall through.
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

(async () => {
  let serverHandle = null;
  let browser = null;
  const errors = [];
  const results = [];

  try {
    serverHandle = await startOwnedViteServer();
    browser = await launchBrowserWithFallback();

    async function pageAt(url = `${serverHandle.baseUrl}/`) {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      page.setDefaultTimeout(20000);
      page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
      page.on('console', (m) => {
        if (m.type() === 'error') {
          const text = m.text();
          if (!/favicon\.ico/i.test(text)) {
            errors.push(`console: ${text}`);
          }
        }
      });
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      return page;
    }

    async function openFromNav(page) {
      const nav = page.getByRole('navigation', { name: 'Main navigation' });
      await nav.getByRole('link', { name: 'Architecture', exact: true }).click();
      const dialog = page.getByRole('dialog');
      await dialog.waitFor({ state: 'visible' });
      await page.waitForFunction(
        () => {
          const d = document.querySelector('[role="dialog"]');
          return !!d && d.contains(document.activeElement);
        },
        undefined,
        { timeout: 5000 }
      );
      return { nav, dialog };
    }

    // ------------------------------------------------------- 1. Desktop flow
    const page = await pageAt();
    const promptBtn = page.locator('.tv-off-prompt');
    await promptBtn.waitFor({ state: 'visible' });
    await promptBtn.click();
    await page.waitForFunction(
      () => {
        const root = document.querySelector('.retro-experience-root');
        return !!root && root.classList.contains('state-world');
      },
      undefined,
      { timeout: 8000 }
    );

    const { nav, dialog } = await openFromNav(page);
    assert(await dialog.isVisible(), 'About dialog must be visible after clicking Architecture');
    assert(
      await page.locator('#app').evaluate((el) => el.inert === true),
      '#app must be inert while About dialog is open'
    );
    assert(
      await page.evaluate(() => document.body.style.overflow === 'hidden'),
      'document.body.style.overflow must be hidden while About dialog is open'
    );
    assert(
      await dialog.evaluate((el) => el.contains(document.activeElement)),
      'Focus must start inside About dialog'
    );
    results.push('About opens from Architecture with #app inert, scroll locked, and focus inside dialog');

    const text = await dialog.innerText();
    const lower = text.toLowerCase();
    for (const term of [
      'Eaglepoint AI',
      'Vision Vertex Solutions',
      'Ethiopian Airlines',
      'AASTU',
      'Power Apps',
      'Movn',
      'NINTH',
    ]) {
      assert(lower.includes(term.toLowerCase()), `About dossier missing verified term "${term}"`);
    }
    assert(
      ['English', 'Amharic', 'Arabic'].every((t) => lower.includes(t.toLowerCase())),
      'About dossier must include verified languages English, Amharic, and Arabic'
    );
    assert(
      !PROHIBITED_TERMS_REGEX.test(text),
      'About dossier contains prohibited gambling/betting terminology'
    );
    results.push('About dossier contains all verified CV entities/languages and zero prohibited terms');

    const navItems = page.locator('.about-nav-item');
    await navItems.filter({ hasText: 'Selected Work' }).click();
    await page.waitForFunction(
      () => {
        const active = document.querySelector('.about-nav-item.is-active');
        const scroller = document.querySelector('.about-scroll');
        const workHeading = document.getElementById('work-title');
        if (!active || !scroller || !workHeading) return false;
        const scrollerRect = scroller.getBoundingClientRect();
        const headingRect = workHeading.getBoundingClientRect();
        return (
          /03\s*Selected Work/i.test(active.textContent || '') &&
          scroller.scrollTop > 100 &&
          headingRect.top >= scrollerRect.top - 40 &&
          headingRect.top <= scrollerRect.bottom
        );
      },
      undefined,
      { timeout: 8000 }
    );
    const selectedWorkActiveText = (
      await page.locator('.about-nav-item.is-active').innerText()
    )
      .replace(/\s+/g, ' ')
      .trim();
    assert(
      /^03\s+SELECTED WORK$/i.test(selectedWorkActiveText),
      `Expected active nav "03 SELECTED WORK", got "${selectedWorkActiveText}"`
    );
    results.push(`Selected Work nav settles cleanly: ${selectedWorkActiveText}`);

    await navItems.filter({ hasText: 'Services' }).click();
    await page.waitForFunction(
      () => {
        const active = document.querySelector('.about-nav-item.is-active');
        const scroller = document.querySelector('.about-scroll');
        const servicesHeading = document.getElementById('services-title');
        if (!active || !scroller || !servicesHeading) return false;
        const scrollerRect = scroller.getBoundingClientRect();
        const headingRect = servicesHeading.getBoundingClientRect();
        return (
          /06\s*Services/i.test(active.textContent || '') &&
          scroller.scrollTop > 400 &&
          headingRect.top >= scrollerRect.top - 40 &&
          headingRect.top <= scrollerRect.bottom - 40
        );
      },
      undefined,
      { timeout: 8000 }
    );
    await sleep(250);
    const servicesActiveText = (
      await page.locator('.about-nav-item.is-active').innerText()
    )
      .replace(/\s+/g, ' ')
      .trim();
    assert(
      /^06\s+SERVICES$/i.test(servicesActiveText),
      `Expected active nav "06 SERVICES" after scroll settle, got "${servicesActiveText}"`
    );
    // Verify scrollbar-thumb drag back to scrollTop=0 releases pin and updates active nav to 01 PROFILE
    await page.evaluate(() => {
      const scroller = document.querySelector('.about-scroll');
      if (scroller) scroller.scrollTop = 0;
    });
    await page.waitForFunction(
      () => /^01\s+PROFILE$/i.test((document.querySelector('.about-nav-item.is-active')?.textContent || '').replace(/\s+/g, ' ').trim()),
      undefined,
      { timeout: 4000 }
    );
    results.push(`Services nav settles deterministically and scrollbar-drag to top updates to 01 PROFILE`);

    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached' });
    await page.waitForFunction(
      () => {
        const appEl = document.getElementById('app');
        return !!appEl && !appEl.inert && document.body.style.overflow === '';
      },
      undefined,
      { timeout: 5000 }
    );
    assert(
      !(await page.locator('#app').evaluate((el) => el.inert)),
      '#app inert must be cleared after closing About dialog'
    );
    assert(
      await nav
        .getByRole('link', { name: 'Architecture', exact: true })
        .evaluate((el) => el === document.activeElement),
      'Focus must return to Architecture link after Escape'
    );
    const retainedChannel = (await page.locator('.lcd-bright').innerText()).trim();
    assert(
      retainedChannel === '08',
      `Expected CH 08 retained after closing About, got "${retainedChannel}"`
    );
    // Verify CH 08 keeps all hidden .bloom-footage videos paused
    const allRigPausedOnCh8 = await page
      .locator('.bloom-footage')
      .evaluateAll((els) => els.length > 0 && els.every((el) => el.paused));
    assert(allRigPausedOnCh8, 'All .bloom-footage videos must remain paused while tuned to CH 08');
    results.push('Escape closes About, clears #app inert, restores Architecture focus, retains CH 08, and keeps rig videos paused');

    await nav.getByRole('link', { name: 'Work', exact: true }).click();
    await page.waitForFunction(
      () =>
        document.querySelectorAll('[role="dialog"]').length === 0 &&
        document.querySelector('.lcd-bright')?.textContent?.trim() === '01',
      undefined,
      { timeout: 5000 }
    );
    assert(
      (await page.getByRole('dialog').count()) === 0,
      'Work link must leave zero open dialogs'
    );
    assert(
      (await page.locator('.lcd-bright').innerText()).trim() === '01',
      'Work link must tune CH 01'
    );
    results.push('Work link tunes CH 01 cleanly with zero open dialogs');

    // ----------------------------------- 2. Atomic About -> Case Study handoff
    await openFromNav(page);
    await page.locator('.about-nav-item').filter({ hasText: 'Selected Work' }).click();
    const firstCaseStudyBtn = page
      .locator('.work-card')
      .first()
      .getByRole('button', { name: /Open case study/i });
    await firstCaseStudyBtn.waitFor({ state: 'visible' });

    // Observe #app mutations and synchronous property/attribute writes continuously across handoff
    await page.evaluate(() => {
      const appEl = document.getElementById('app');
      window.__INERT_DROPPED_DURING_HANDOFF = !appEl || !appEl.inert || !appEl.hasAttribute('inert');
      const origRemoveAttr = Element.prototype.removeAttribute;
      const inertDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'inert');

      Element.prototype.removeAttribute = function patchedRemoveAttr(name, ...rest) {
        if (this === appEl && String(name).toLowerCase() === 'inert') {
          window.__INERT_DROPPED_DURING_HANDOFF = true;
        }
        return origRemoveAttr.call(this, name, ...rest);
      };

      if (appEl && inertDesc && typeof inertDesc.set === 'function') {
        Object.defineProperty(appEl, 'inert', {
          configurable: true,
          get() {
            return inertDesc.get ? inertDesc.get.call(this) : false;
          },
          set(val) {
            if (!val) {
              window.__INERT_DROPPED_DURING_HANDOFF = true;
            }
            if (inertDesc.set) inertDesc.set.call(this, val);
          },
        });
      }

      const obs = new MutationObserver((records) => {
        for (const rec of records) {
          if (rec.attributeName === 'inert') {
            window.__INERT_DROPPED_DURING_HANDOFF = true;
          }
        }
        if (appEl && (!appEl.inert || !appEl.hasAttribute('inert'))) {
          window.__INERT_DROPPED_DURING_HANDOFF = true;
        }
      });
      if (appEl) obs.observe(appEl, { attributes: true, attributeFilter: ['inert'] });
      window.__CLEANUP_HANDOFF_SPY = () => {
        obs.disconnect();
        Element.prototype.removeAttribute = origRemoveAttr;
        if (appEl && Object.prototype.hasOwnProperty.call(appEl, 'inert')) {
          delete appEl.inert;
        }
      };
    });

    await firstCaseStudyBtn.click();

    const projectDialogTitle = page.locator('#project-dialog-title');
    await projectDialogTitle.waitFor({ state: 'visible' });

    const inertDropped = await page.evaluate(() => {
      const appEl = document.getElementById('app');
      if (!appEl || !appEl.inert || !appEl.hasAttribute('inert')) {
        window.__INERT_DROPPED_DURING_HANDOFF = true;
      }
      if (typeof window.__CLEANUP_HANDOFF_SPY === 'function') {
        window.__CLEANUP_HANDOFF_SPY();
      }
      return Boolean(window.__INERT_DROPPED_DURING_HANDOFF);
    });
    assert(!inertDropped, '#app.inert transiently dropped during About -> Project handoff');

    assert(
      (await page.getByRole('dialog').count()) === 1,
      'About -> Project handoff must leave exactly 1 dialog open'
    );
    assert(
      (await projectDialogTitle.innerText()) === 'Movn Platform',
      'Handoff must open Movn Platform case study'
    );
    assert(
      (await page.locator('.about-dialog').count()) === 0,
      'About dialog must unmount on handoff'
    );
    assert(
      await page.locator('#app').evaluate((el) => el.inert === true),
      '#app must remain inert continuously across About -> Project handoff'
    );
    assert(
      await page.evaluate(() => document.body.style.overflow === 'hidden'),
      'document.body.style.overflow must remain hidden across About -> Project handoff'
    );
    await page.waitForFunction(
      () => {
        const d = document.querySelector('[role="dialog"]');
        return !!d && d.contains(document.activeElement);
      },
      undefined,
      { timeout: 5000 }
    );

    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    await page.waitForFunction(
      () => {
        const appEl = document.getElementById('app');
        const active = document.activeElement;
        return (
          !!appEl &&
          !appEl.inert &&
          document.body.style.overflow === '' &&
          !!active &&
          active !== document.body &&
          active !== document.documentElement
        );
      },
      undefined,
      { timeout: 5000 }
    );

    const restoredDesc = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body || el === document.documentElement) return null;
      return (
        el.getAttribute('aria-label') ||
        el.textContent?.trim() ||
        el.className ||
        el.tagName
      );
    });
    assert(
      Boolean(restoredDesc),
      'Focus after closing handed-off ProjectModal must land on a connected interactive control, never <body>'
    );
    results.push(
      `Atomic About -> Movn Platform handoff keeps #app inert continuously (0 MutationObserver drops) and restores focus on Escape (${restoredDesc})`
    );
    await page.close();

    // ----------------------------------------------- 3. Direct hash routing
    for (const [hash, expectedRegex, minScrollTop] of [
      ['#about', /^01\s+PROFILE$/i, 0],
      ['#skills', /^02\s+EXPERTISE$/i, 100],
      ['#contact', /^06\s+SERVICES$/i, 400],
    ]) {
      const hashPage = await pageAt(`${serverHandle.baseUrl}/${hash}`);
      const aboutDialog = hashPage.locator('.about-dialog');
      await aboutDialog.waitFor({ state: 'visible' });
      await hashPage.waitForFunction(
        ({ patternSource, patternFlags, minTop }) => {
          const active = document.querySelector('.about-nav-item.is-active');
          const scroller = document.querySelector('.about-scroll');
          const appEl = document.getElementById('app');
          if (!active || !scroller || !appEl || !appEl.inert) return false;
          const normalized = (active.textContent || '').replace(/\s+/g, ' ').trim();
          return (
            new RegExp(patternSource, patternFlags).test(normalized) &&
            scroller.scrollTop >= minTop
          );
        },
        {
          patternSource: expectedRegex.source,
          patternFlags: expectedRegex.flags,
          minTop: minScrollTop,
        },
        { timeout: 8000 }
      );

      const activeText = (
        await hashPage.locator('.about-nav-item.is-active').innerText()
      )
        .replace(/\s+/g, ' ')
        .trim();
      assert(
        expectedRegex.test(activeText),
        `Direct hash ${hash} expected active nav matching ${expectedRegex}, got "${activeText}"`
      );
      results.push(`Direct hash ${hash} opens About and lands on ${activeText}`);

      if (hash === '#contact') {
        await hashPage.keyboard.press('Escape');
        await aboutDialog.waitFor({ state: 'detached' });
        await hashPage.waitForFunction(
          () => {
            const active = document.activeElement;
            const appEl = document.getElementById('app');
            return (
              !!appEl &&
              !appEl.inert &&
              !!active &&
              active !== document.body &&
              active !== document.documentElement
            );
          },
          undefined,
          { timeout: 5000 }
        );
        const fallbackClass = await hashPage.evaluate(
          () => document.activeElement?.className || ''
        );
        assert(
          fallbackClass.includes('key-dossier'),
          `Expected fallbackSelectors to focus .key-dossier on hash-opened close, got class="${fallbackClass}"`
        );
        results.push('Hash-opened About dialog close recovers focus via fallbackSelectors (.key-dossier)');
      }

      await hashPage.close();
    }

    assert(errors.length === 0, `Runtime/console errors encountered: ${errors.join(' | ')}`);

    console.log(
      JSON.stringify(
        {
          results,
          errors,
          ownedServerUrl: serverHandle.baseUrl,
        },
        null,
        2
      )
    );
    console.log('✅ ALL ABOUT DESKTOP VERIFICATION CHECKS PASSED!');
  } catch (err) {
    errors.push(`FATAL: ${err instanceof Error ? err.message : String(err)}`);
    console.error(JSON.stringify({ results, errors }, null, 2));
    console.error('❌ About desktop verification failed:', err);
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
