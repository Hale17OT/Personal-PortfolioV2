const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const outDir = path.resolve(__dirname, '..', 'output', 'room-audit');
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  page.on('console', (m) => console.log('CONSOLE', m.type(), m.text()));
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  page.on('response', (r) => { if (r.status() >= 400) console.log('HTTP', r.status(), r.url()); });
  page.on('requestfailed', (r) => console.log('REQFAIL', r.url(), r.failure()?.errorText));
  const views = ['fit', 'top', 'front', 'back', 'left', 'right'];
  for (const v of views) {
    await page.goto(`http://localhost:5180/inspect-room.html?view=${v}`, { waitUntil: 'load' });
    await page.waitForFunction(() => document.title === 'room-loaded' || document.title === 'room-error', null, { timeout: 60000 });
    await page.waitForTimeout(800);
    const info = await page.evaluate(() => window.__ROOM_INFO);
    if (v === 'fit') {
      fs.writeFileSync(path.join(outDir, 'room-info.json'), JSON.stringify(info, null, 1));
      console.log('BOX', JSON.stringify(info.box));
      console.log('DIRECT', JSON.stringify(info.direct, null, 1));
      console.log('ROWS', JSON.stringify(info.rows, null, 1));
      console.log('NAMES', JSON.stringify(info.allNames));
      console.log('TYPES', JSON.stringify(info.types));
      console.log('MATS', JSON.stringify(info.mats, null, 1));
    }
    await page.screenshot({ path: path.join(outDir, `room-${v}.png`) });
  }
  await page.goto(`http://localhost:5180/inspect-room.html?view=fit&override=normal`, { waitUntil: 'load' });
  await page.waitForFunction(() => document.title === 'room-loaded' || document.title === 'room-error', null, { timeout: 60000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(outDir, 'room-normal.png') });
  await browser.close();
})();
