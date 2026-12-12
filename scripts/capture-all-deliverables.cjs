const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

(async () => {
  const outDir = path.resolve('output/after-renders');
  fs.mkdirSync(outDir, { recursive: true });

  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage();

  // 1. Desktop TV OFF
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://localhost:5174');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(outDir, 'after-01-full-desktop-off.png') });
  console.log('1. Saved after-01-full-desktop-off.png');

  // 2. Mobile TV OFF
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(outDir, 'after-02-full-mobile-off.png') });
  console.log('2. Saved after-02-full-mobile-off.png');

  // 3. Desktop Booting
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(500);
  const powerBtn = page.getByRole('button', { name: /Turn on vintage television/i });
  await powerBtn.click();
  await page.waitForTimeout(650);
  await page.screenshot({ path: path.join(outDir, 'after-03-tv-booting.png') });
  console.log('3. Saved after-03-tv-booting.png');

  // 4. Intro state
  await page.waitForTimeout(1600);
  await page.screenshot({ path: path.join(outDir, 'after-04-tv-intro.png') });
  console.log('4. Saved after-04-tv-intro.png');

  // 5. Desktop World state (Wide haunted studio view)
  const skipBtn = page.getByRole('button', { name: /Skip broadcast introduction/i });
  await skipBtn.click();
  await page.waitForTimeout(1800);
  await page.screenshot({ path: path.join(outDir, 'after-05-full-desktop-world-on.png') });
  console.log('5. Saved after-05-full-desktop-world-on.png');

  // 6. Mobile World state
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(outDir, 'after-06-full-mobile-world.png') });
  console.log('6. Saved after-06-full-mobile-world.png');

  // 7. Desktop: PowerCanvas Project rendered directly on 3D CRT
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(400);
  // Channel 2 is PowerCanvas in WORLD state
  const ch2Btn = page.getByRole('button', { name: /Switch to Channel 2/i });
  if (await ch2Btn.count()) {
    await ch2Btn.click();
    await page.waitForTimeout(1200);
  }
  await page.screenshot({ path: path.join(outDir, 'after-07-tv-opened-powercanvas.png') });
  console.log('7. Saved after-07-tv-opened-powercanvas.png');

  // 8. Desktop: Movn Logistics Monorepo rendered directly on 3D CRT
  const ch3Btn = page.getByRole('button', { name: /Switch to Channel 3/i });
  if (await ch3Btn.count()) {
    await ch3Btn.click();
    await page.waitForTimeout(600);
    // If channel modal popped up, press Escape to close overlay and view the 3D TV directly
    await page.keyboard.press('Escape');
    await page.waitForTimeout(800);
  }
  await page.screenshot({ path: path.join(outDir, 'after-08-tv-opened-movn.png') });
  console.log('8. Saved after-08-tv-opened-movn.png');

  // 9. Desktop: Safety Checklist on 3D CRT
  const ch4Btn = page.getByRole('button', { name: /Switch to Channel 4/i });
  if (await ch4Btn.count()) {
    await ch4Btn.click();
    await page.waitForTimeout(600);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(800);
  }
  await page.screenshot({ path: path.join(outDir, 'after-09-tv-opened-safety-checklist.png') });
  console.log('9. Saved after-09-tv-opened-safety-checklist.png');

  // 10. Desktop: NINTH MLB StatsAPI on 3D CRT
  const ch5Btn = page.getByRole('button', { name: /Switch to Channel 5/i });
  if (await ch5Btn.count()) {
    await ch5Btn.click();
    await page.waitForTimeout(600);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(800);
  }
  await page.screenshot({ path: path.join(outDir, 'after-10-tv-opened-ninth.png') });
  console.log('10. Saved after-10-tv-opened-ninth.png');

  // 11. TV Close-up on Channel 1 Transmission
  const ch1Btn = page.getByRole('button', { name: /Switch to Channel 1/i });
  if (await ch1Btn.count()) {
    await ch1Btn.click();
    await page.waitForTimeout(1200);
  }
  await page.screenshot({ path: path.join(outDir, 'after-11-tv-close-up-controls.png') });
  console.log('11. Saved after-11-tv-close-up-controls.png');

  // 12. Project Detail Modal View (Full Dossier + Film Player)
  const bloomBtn = page.getByRole('button', { name: 'Open PowerCanvas project', exact: true });
  if (await bloomBtn.count()) {
    await bloomBtn.click();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(outDir, 'after-12-desktop-project-modal.png') });
    console.log('12. Saved after-12-desktop-project-modal.png');
    await page.keyboard.press('Escape');
  }

  await browser.close();
  console.log('ALL DELIVERABLE SCREENSHOTS CAPTURED SUCCESSFULLY!');
})();
