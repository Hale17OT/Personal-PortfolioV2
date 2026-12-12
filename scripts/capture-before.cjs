const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const outDir = path.resolve(__dirname, '..', 'output', 'before');
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('http://localhost:5180/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: path.join(outDir, 'before-off-desktop.png') });
  const prompt = page.locator('.tv-off-prompt');
  if (await prompt.count()) { await prompt.click(); }
  await page.waitForTimeout(3000);
  await page.screenshot({ path: path.join(outDir, 'before-world-desktop.png') });
  // channel 4
  await page.keyboard.press('4');
  await page.waitForTimeout(2400);
  await page.screenshot({ path: path.join(outDir, 'before-ch04-desktop.png') });
  // open about via hash maybe
  await page.keyboard.press('8');
  await page.waitForTimeout(2400);
  await page.screenshot({ path: path.join(outDir, 'before-ch08-desktop.png') });
  console.log('ERRORS', JSON.stringify(errors, null, 1));

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await mobile.goto('http://localhost:5180/', { waitUntil: 'networkidle' });
  await mobile.waitForTimeout(2000);
  await mobile.screenshot({ path: path.join(outDir, 'before-off-mobile.png') });
  const mp = mobile.locator('.tv-off-prompt');
  if (await mp.count()) await mp.click();
  await mobile.waitForTimeout(3000);
  await mobile.screenshot({ path: path.join(outDir, 'before-world-mobile.png') });
  await browser.close();
})();
