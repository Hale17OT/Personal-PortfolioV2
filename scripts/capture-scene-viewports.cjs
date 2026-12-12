const { chromium } = require('playwright');

let browser;
(async () => {
  browser = await chromium.launch();
  for (const [w, h, name] of [
    [1440, 900, 'scene-1440'],
    [1024, 768, 'scene-1024'],
    [768, 1024, 'scene-768'],
    [390, 844, 'scene-390'],
    [320, 700, 'scene-320'],
  ]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    page.setDefaultTimeout(20000);
    await page.goto('http://localhost:5180/', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3200);
    const prompt = page.locator('.tv-off-prompt');
    if (await prompt.count()) {
      await prompt.click();
      await page.waitForTimeout(3500);
    }
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `output/after/${name}.png` });
    await page.close();
    console.log('captured', name);
  }
})().catch((e) => {
  console.error('FATAL', e);
  process.exitCode = 1;
}).finally(async () => {
  if (browser) await browser.close();
});
