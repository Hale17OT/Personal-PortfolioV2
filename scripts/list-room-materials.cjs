const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  await page.goto('http://localhost:5180/inspect-room-glb.html?view=piano', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ROOM_READY === true, null, { timeout: 120000 });
  const mats = await page.evaluate(() => window.__MATS);
  console.log(JSON.stringify(mats, null, 1));
  await browser.close();
})();
