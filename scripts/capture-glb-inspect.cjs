const fs = require('fs');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage();
  await page.setViewportSize({ width: 1000, height: 800 });

  await page.goto('http://localhost:5176/test-glb.html');
  await page.waitForFunction(() => window.__modelLoaded === true, { timeout: 15000 });
  await page.waitForTimeout(1000);

  await page.screenshot({ path: 'output/tv-glb-front.png' });
  console.log('Saved output/tv-glb-front.png');

  await page.evaluate(() => window.__rotate(0.6));
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'output/tv-glb-angle.png' });
  console.log('Saved output/tv-glb-angle.png');

  await page.evaluate(() => window.__rotate(1.57));
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'output/tv-glb-side.png' });
  console.log('Saved output/tv-glb-side.png');

  await browser.close();
  console.log('ALL GLB SCREENSHOTS CAPTURED');
})();
