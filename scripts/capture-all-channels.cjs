const { chromium } = require('playwright');
const fs = require('fs');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage();
  await page.setViewportSize({ width: 1440, height: 900 });

  // 1. Initial Page - TV OFF
  await page.goto('http://localhost:5174');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'output/v2-01-tv-off.png' });
  console.log('Captured: output/v2-01-tv-off.png');

  // 2. Click Power to boot
  await page.locator('.tv-off-prompt').click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'output/v2-02-tv-booting.png' });
  console.log('Captured: output/v2-02-tv-booting.png');

  // Wait for world transition (at ~1400ms)
  await page.waitForTimeout(1500);

  // 3. Channel 01: Movn Platform (with OSD)
  await page.screenshot({ path: 'output/v2-03-ch01-movn.png' });
  console.log('Captured: output/v2-03-ch01-movn.png');

  // 4. Remote Control Detail Zoom
  const remote = page.locator('.retro-handheld-remote');
  if (await remote.isVisible()) {
    await remote.screenshot({ path: 'output/v2-04-remote-detail.png' });
    console.log('Captured: output/v2-04-remote-detail.png');
  }

  // 5. Channel 02: ShopTR (via channel up)
  await page.locator('.rocker-pair .rocker-up').first().click();
  await page.waitForTimeout(400); // Capture during OSD
  await page.screenshot({ path: 'output/v2-05-ch02-shoptr.png' });
  console.log('Captured: output/v2-05-ch02-shoptr.png');

  // 6. Channel 03: Safety Checklist (via direct numeric button 3)
  await page.getByRole('button', { name: /Tune Channel 3/ }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'output/v2-06-ch03-safety-checklist.png' });
  console.log('Captured: output/v2-06-ch03-safety-checklist.png');

  // 7. Channel 04: Power Platform (via direct numeric button 4)
  await page.getByRole('button', { name: /Tune Channel 4/ }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'output/v2-07-ch04-power-platform.png' });
  console.log('Captured: output/v2-07-ch04-power-platform.png');

  // 8. Channel 05: Folder Icon Generator (via direct numeric button 5)
  await page.getByRole('button', { name: /Tune Channel 5/ }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'output/v2-08-ch05-folder-icon.png' });
  console.log('Captured: output/v2-08-ch05-folder-icon.png');

  // 9. Channel 06: PowerCanvas (via direct numeric button 6)
  await page.getByRole('button', { name: /Tune Channel 6/ }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'output/v2-09-ch06-power-canvas.png' });
  console.log('Captured: output/v2-09-ch06-power-canvas.png');

  // 10. Channel 07: NINTH (via direct numeric button 7)
  await page.getByRole('button', { name: /Tune Channel 7/ }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'output/v2-10-ch07-ninth.png' });
  console.log('Captured: output/v2-10-ch07-ninth.png');

  // 10b. Channel 08: About Me (via direct numeric button 8)
  await page.getByRole('button', { name: /Tune Channel 8/ }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'output/v2-10b-ch08-about-me.png' });
  console.log('Captured: output/v2-10b-ch08-about-me.png');

  // 10c. Open Channel 08 About Me Dossier Modal
  await page.locator('.key-dossier').click();
  await page.locator('.about-backdrop').waitFor({ state: 'visible' });
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'output/v2-10c-about-modal.png' });
  console.log('Captured: output/v2-10c-about-modal.png');

  // Close with Escape (must return back to Channel 08!)
  await page.keyboard.press('Escape');
  await page.locator('.about-backdrop').waitFor({ state: 'detached' });
  await page.waitForTimeout(300);

  // 10d. Remote Control Detail on Channel 8 with Guide Open
  await page.getByRole('button', { name: /Toggle Channel Station Guide/ }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'output/v2-10d-remote-guide.png' });
  console.log('Captured: output/v2-10d-remote-guide.png');
  await page.getByRole('button', { name: /Toggle Channel Station Guide/ }).click();
  await page.waitForTimeout(200);

  // 11. Open Dossier on Channel 07 (NINTH)
  await page.getByRole('button', { name: /Tune Channel 7/ }).click();
  await page.waitForTimeout(400);
  await page.locator('.key-dossier').click();
  await page.getByRole('dialog').waitFor({ state: 'visible' });
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'output/v2-11-dossier-modal.png' });
  console.log('Captured: output/v2-11-dossier-modal.png');

  // Close with Escape
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await page.waitForTimeout(300);

  // 12. Mobile Viewport (390x844)
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'output/v2-12-mobile-world.png' });
  console.log('Captured: output/v2-12-mobile-world.png');

  // Expand remote on mobile
  const mobilePill = page.locator('.remote-collapsed-pill');
  if (await mobilePill.isVisible()) {
    await mobilePill.click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: 'output/v2-13-mobile-remote-open.png' });
    console.log('Captured: output/v2-13-mobile-remote-open.png');
  }

  await browser.close();
  console.log('ALL V2 DELIVERABLE EVIDENCE CAPTURED SUCCESSFULLY!');
})();
