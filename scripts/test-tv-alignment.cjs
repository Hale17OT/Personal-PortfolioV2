const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage();
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.goto('http://localhost:5174');
  await page.waitForTimeout(2000);

  await page.screenshot({ path: 'output/test-align-off.png' });
  console.log('Saved output/test-align-off.png');

  // Click power prompt
  await page.locator('.tv-off-prompt').click();
  await page.waitForTimeout(2000);

  await page.screenshot({ path: 'output/test-align-boot.png' });
  console.log('Saved output/test-align-boot.png');

  await browser.close();
})();
