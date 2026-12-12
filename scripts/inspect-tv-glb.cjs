const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

(async () => {
  const outDir = path.resolve(__dirname, '..', 'output', 'tv-audit');
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1000, height: 800 } });
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.goto('http://localhost:5180/inspect-tv-glb.html', { waitUntil: 'load' });
  await page.waitForFunction(() => document.title === 'tv-loaded' || document.title === 'tv-error', null, { timeout: 120000 });
  console.log(await page.locator('#log').textContent());
  await page.screenshot({ path: path.join(outDir, 'tv-front.png') });
  for (const [name, x, y, z] of [['side', 3.2, 0.3, 0], ['angle', 2.4, 0.9, 3.2], ['back', 0, 0.3, -3.2]]) {
    await page.evaluate(([x,y,z]) => window.__setCam(x,y,z), [x,y,z]);
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(outDir, `tv-${name}.png`) });
  }
  await browser.close();
})();
