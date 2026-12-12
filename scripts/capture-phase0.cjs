const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage();

  // Desktop Off
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://localhost:5174');
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'output/phase0-baseline/01-desktop-off.png' });

  // Mobile Off
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'output/phase0-baseline/02-mobile-off.png' });

  // Desktop Boot & World
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: /Turn on vintage television/i }).click();
  await page.waitForTimeout(2000);
  await page.getByRole('button', { name: /Skip broadcast introduction/i }).click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'output/phase0-baseline/03-desktop-world.png' });

  // Desktop with Project Modal open
  await page.getByRole('button', { name: 'Open NINTH project', exact: true }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'output/phase0-baseline/04-desktop-project-modal.png' });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);

  // Mobile World
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'output/phase0-baseline/05-mobile-world.png' });

  await browser.close();
  console.log('Phase 0 baseline captures completed');
})();
