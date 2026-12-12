const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  await page.goto('http://localhost:5180/inspect-room-glb.html?view=piano', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ROOM_READY === true, null, { timeout: 120000 });
  const samples = await page.evaluate(() => {
    const points = [];
    for (const x of [-1.0, 0.0, 1.28, 2.0, 2.5, 3.0]) {
      for (const y of [0.4, 1.0, 1.5, 1.9, 2.2]) {
        points.push({ x, y, hits: window.__RAY(x, y) });
      }
    }
    return points;
  });
  console.log(JSON.stringify(samples, null, 1));
  await browser.close();
})();
