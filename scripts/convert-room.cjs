const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text()); });
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.goto('http://localhost:5180/convert-room.html', { waitUntil: 'load' });
  await page.waitForFunction(() => document.title === 'converted' || document.title === 'error', null, { timeout: 180000 });
  console.log(await page.locator('#log').textContent());
  if (await page.title() !== 'converted') process.exit(1);
  const b64 = await page.evaluate(() => window.__GLB_BASE64);
  const out = path.resolve(__dirname, '..', 'public', 'models', 'living-room', 'living-room.glb');
  fs.writeFileSync(out, Buffer.from(b64, 'base64'));
  console.log('WROTE', out, fs.statSync(out).size);
  await browser.close();
})();
