const fs = require('fs');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage();
  
  // 1. Desktop TV OFF
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://localhost:5174');
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'output/baseline-renders/baseline-01-full-desktop-off.png' });
  console.log('Saved baseline-01-full-desktop-off.png');

  // 2. Mobile TV OFF
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'output/baseline-renders/baseline-02-full-mobile-off.png' });
  console.log('Saved baseline-02-full-mobile-off.png');

  // Back to desktop
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(500);

  // Click power button to turn ON
  const powerBtn = page.getByRole('button', { name: /Turn on vintage television/i });
  await powerBtn.click();
  await page.waitForTimeout(600); // During boot
  await page.screenshot({ path: 'output/baseline-renders/baseline-03-tv-booting.png' });
  console.log('Saved baseline-03-tv-booting.png');

  // Wait for intro
  await page.waitForTimeout(1800);
  await page.screenshot({ path: 'output/baseline-renders/baseline-04-tv-intro.png' });
  console.log('Saved baseline-04-tv-intro.png');

  // Skip intro to enter WORLD
  const skipBtn = page.getByRole('button', { name: /Skip broadcast introduction/i });
  await skipBtn.click();
  await page.waitForTimeout(1500); // Allow camera pullback
  await page.screenshot({ path: 'output/baseline-renders/baseline-05-full-desktop-world-on.png' });
  console.log('Saved baseline-05-full-desktop-world-on.png');

  // Mobile in WORLD
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'output/baseline-renders/baseline-06-full-mobile-world.png' });
  console.log('Saved baseline-06-full-mobile-world.png');

  await browser.close();
  console.log('All baseline screenshots captured!');
})();
