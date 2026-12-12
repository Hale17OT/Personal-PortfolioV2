const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage();
  await page.setViewportSize({ width: 1000, height: 800 });

  await page.goto('http://localhost:5176/test-new-tv.html');
  await page.waitForFunction(() => window.__modelLoaded === true, { timeout: 20000 });
  await page.waitForTimeout(2000); // Allow video to play a few frames

  await page.screenshot({ path: 'output/new-tv-video-front.png' });
  console.log('Saved: output/new-tv-video-front.png');

  await page.evaluate(() => window.__rotate(0.45));
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'output/new-tv-video-angle.png' });
  console.log('Saved: output/new-tv-video-angle.png');

  await browser.close();
})();
