const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const outDir = path.resolve(__dirname, '..', 'output', 'after');
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  const errors = [];

  async function capture(name, width, height, actions) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`${name}: ${m.text()}`); });
    await page.goto('http://localhost:5180/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2500);
    const prompt = page.locator('.tv-off-prompt');
    if (await prompt.count()) {
      await prompt.click();
      await page.waitForTimeout(3200);
    }
    if (actions) await actions(page);
    await page.screenshot({ path: path.join(outDir, `${name}.png`) });
    await page.close();
  }

  await capture('scene-1440', 1440, 900);
  await capture('scene-1024', 1024, 768);
  await capture('scene-768', 768, 1024);
  await capture('scene-390', 390, 844);
  await capture('scene-320', 320, 700);

  await capture('ch04-1440', 1440, 900, async (page) => {
    await page.keyboard.press('4');
    await page.waitForTimeout(2400);
  });

  await capture('ch08-1440', 1440, 900, async (page) => {
    await page.keyboard.press('8');
    await page.waitForTimeout(2400);
  });

  console.log('ERRORS', JSON.stringify(errors, null, 1));
  await browser.close();
})();
