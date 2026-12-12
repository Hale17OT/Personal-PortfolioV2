const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

(async () => {
  const auditDir = path.resolve('output/visual-audit');
  fs.mkdirSync(auditDir, { recursive: true });

  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage();

  // 1. Desktop TV OFF
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://localhost:5174');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(auditDir, 'audit-01-desktop-off.png') });
  console.log('1. audit-01-desktop-off.png');

  // 2. Mobile TV OFF
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(auditDir, 'audit-02-mobile-off.png') });
  console.log('2. audit-02-mobile-off.png');

  // 3. Desktop Boot Sequence
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(400);
  const powerBtn = page.getByRole('button', { name: /Turn on vintage television/i });
  await powerBtn.click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(auditDir, 'audit-03-desktop-booting.png') });
  console.log('3. audit-03-desktop-booting.png');

  // Wait for intro then skip to world
  await page.waitForTimeout(1600);
  const skipBtn = page.getByRole('button', { name: /Skip broadcast introduction/i });
  await skipBtn.click();
  await page.waitForTimeout(1800);

  // 4. Desktop World Normal Lighting
  await page.screenshot({ path: path.join(auditDir, 'audit-04-desktop-world-normal.png') });
  console.log('4. audit-04-desktop-world-normal.png');

  // 5. Mobile World
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(auditDir, 'audit-05-mobile-world.png') });
  console.log('5. audit-05-mobile-world.png');

  // Reset to desktop for project CRT captures
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(400);

  const projects = [
    { id: 'movn', name: 'Movn Platform' },
    { id: 'shoptr', name: 'ShopTR' },
    { id: 'checklist-app', name: 'Safety Checklist' },
    { id: 'power-platform', name: 'Power Platform Portfolio' },
    { id: 'folder-icon-generator', name: 'Folder Icon Generator' },
    { id: 'power-canvas', name: 'PowerCanvas' },
    { id: 'ninth', name: 'NINTH' },
  ];

  for (let i = 0; i < projects.length; i++) {
    const p = projects[i];
    // Open project via rig button to set active-id, then close modal so we see the CRT screen directly!
    const rigBtn = page.getByRole('button', { name: `Open ${p.name} project`, exact: true });
    if (await rigBtn.count()) {
      await rigBtn.click();
      await page.waitForTimeout(300);
      // Close the modal dialog so the 3D CRT is visible
      await page.keyboard.press('Escape');
      await page.waitForTimeout(800);
      const filename = `audit-06-crt-${p.id}.png`;
      await page.screenshot({ path: path.join(auditDir, filename) });
      console.log(`Captured ${filename}`);
    }
  }

  // Close-up on TV
  await page.screenshot({ path: path.join(auditDir, 'audit-07-tv-inspection.png') });
  console.log('Captured audit-07-tv-inspection.png');

  await browser.close();
  console.log('VISUAL AUDIT COMPLETE');
})();
