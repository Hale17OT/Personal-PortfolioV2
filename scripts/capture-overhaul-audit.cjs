const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

(async () => {
  const auditDir = path.resolve('output/visual-audit-after');
  fs.mkdirSync(auditDir, { recursive: true });

  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage();

  // 1. Desktop TV OFF
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://localhost:5174');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(auditDir, 'audit-after-01-desktop-off.png') });
  console.log('1. audit-after-01-desktop-off.png');

  // 2. Mobile TV OFF
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(auditDir, 'audit-after-02-mobile-off.png') });
  console.log('2. audit-after-02-mobile-off.png');

  // 3. Desktop Boot Sequence
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(400);
  const powerBtn = page.getByRole('button', { name: /Turn on vintage television/i });
  await powerBtn.click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(auditDir, 'audit-after-03-booting.png') });
  console.log('3. audit-after-03-booting.png');

  // Wait for intro then skip to world
  await page.waitForTimeout(1800);
  const skipBtn = page.getByRole('button', { name: /Skip broadcast introduction/i });
  if (await skipBtn.count()) {
    await skipBtn.click();
    await page.waitForTimeout(1800);
  }

  // 4. Desktop World State
  await page.screenshot({ path: path.join(auditDir, 'audit-after-04-desktop-world.png') });
  console.log('4. audit-after-04-desktop-world.png');

  // 5. Mobile World State
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(auditDir, 'audit-after-05-mobile-world.png') });
  console.log('5. audit-after-05-mobile-world.png');

  // Reset to desktop for project CRT captures
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(500);

  const projects = [
    { id: 'movn', name: 'Movn Platform', file: 'audit-after-06-crt-movn.png' },
    { id: 'shoptr', name: 'ShopTR', file: 'audit-after-07-crt-shoptr.png' },
    { id: 'checklist-app', name: 'Safety Checklist', file: 'audit-after-08-crt-checklist-app.png' },
    { id: 'power-platform', name: 'Power Platform Portfolio', file: 'audit-after-09-crt-power-platform.png' },
    { id: 'folder-icon-generator', name: 'Folder Icon Generator', file: 'audit-after-10-crt-folder-icon.png' },
    { id: 'power-canvas', name: 'PowerCanvas', file: 'audit-after-11-crt-power-canvas.png' },
    { id: 'ninth', name: 'NINTH', file: 'audit-after-12-crt-ninth.png' },
  ];

  for (let i = 0; i < projects.length; i++) {
    const p = projects[i];
    // Tune project using remote project pill
    const pill = page.getByRole('button', { name: `Tune ${p.name} station` });
    if (await pill.count()) {
      await pill.click();
      await page.waitForTimeout(400);
      // Close dialog modal with escape so we see the 3D CRT directly
      await page.keyboard.press('Escape');
      await page.waitForTimeout(1000);
      await page.screenshot({ path: path.join(auditDir, p.file) });
      console.log(`Captured ${p.file}`);
    }
  }

  // TV close-up
  await page.screenshot({ path: path.join(auditDir, 'audit-after-13-tv-closeup.png') });
  console.log('Captured audit-after-13-tv-closeup.png');

  await browser.close();
  console.log('ALL OVERHAUL SCREENSHOTS CAPTURED SUCCESSFULLY!');
})();
