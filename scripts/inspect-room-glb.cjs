const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const outDir = path.resolve(__dirname, '..', 'output', 'room-audit');
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text()); });
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  for (const v of ['interior', 'closer', 'left', 'piano', 'wide', 'top']) {
    await page.goto(`http://localhost:5180/inspect-room-glb.html?view=${v}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__ROOM_READY === true, null, { timeout: 120000 });
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(outDir, `glb-${v}.png`) });
  }
  await browser.close();
})();
