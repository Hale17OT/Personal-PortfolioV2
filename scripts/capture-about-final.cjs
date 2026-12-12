const { chromium } = require('playwright');
const path = require('path');

const OUT = path.resolve(__dirname, '..', 'output', 'after');
let browser;

(async () => {
  browser = await chromium.launch();

  async function open(width, height, url) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.setDefaultTimeout(20000);
    page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
    page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text()); });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2600);
    const prompt = page.locator('.tv-off-prompt');
    if (await prompt.count()) {
      await prompt.click();
      await page.waitForTimeout(3000);
    }
    return page;
  }

  async function goToSection(page, label, headingId) {
    await page.locator('.about-nav-item').filter({ hasText: label }).dispatchEvent('click');
    // Use an instant scroll for evidence captures so a slow smooth-scroll
    // animation cannot leave the screenshot on the previous section.
    await page.evaluate((id) => {
      const scroller = document.querySelector('.about-scroll');
      const heading = document.getElementById(id);
      const target = heading?.closest('section') || heading;
      if (!scroller || !target) return;
      const top =
        target.getBoundingClientRect().top -
        scroller.getBoundingClientRect().top +
        scroller.scrollTop -
        16;
      scroller.scrollTo({ top, behavior: 'auto' });
    }, headingId);
    await page.waitForFunction(
      (text) => {
        const active = document.querySelector('.about-nav-item.is-active');
        return !!active && (active.textContent || '').toLowerCase().includes(text.toLowerCase());
      },
      label,
      { timeout: 4000 }
    ).catch(() => {});
    await page.waitForTimeout(400);
  }

  // Desktop — direct hash lands on the profile.
  const desktop = await open(1440, 900, 'http://localhost:5180/#about');
  await desktop.getByRole('dialog').waitFor({ state: 'visible' });
  await desktop.waitForTimeout(900);
  await desktop.screenshot({ path: path.join(OUT, 'about-profile-1440.png') });

  for (const [label, heading, file] of [
    ['Expertise', 'expertise-title', 'about-expertise-1440.png'],
    ['Selected Work', 'work-title', 'about-work-1440.png'],
    ['Approach', 'approach-title', 'about-approach-1440.png'],
    ['Background', 'background-title', 'about-background-1440.png'],
    ['Services', 'services-title', 'about-services-1440.png'],
    ['Philosophy', 'philosophy-title', 'about-philosophy-1440.png'],
  ]) {
    await goToSection(desktop, label, heading);
    await desktop.screenshot({ path: path.join(OUT, file) });
  }

  // Contact panel, scrolled to the bottom of the services section.
  await goToSection(desktop, 'Services', 'services-title');
  await desktop.locator('.contact-panel').evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await desktop.waitForTimeout(500);
  await desktop.screenshot({ path: path.join(OUT, 'about-contact-1440.png') });
  await desktop.close();

  // Mobile 390 — direct hash open.
  const mobile = await open(390, 844, 'http://localhost:5180/#about');
  await mobile.getByRole('dialog').waitFor({ state: 'visible' });
  await mobile.waitForTimeout(900);
  await mobile.screenshot({ path: path.join(OUT, 'about-profile-390.png') });
  await goToSection(mobile, 'Selected Work', 'work-title');
  await mobile.screenshot({ path: path.join(OUT, 'about-work-390.png') });
  await goToSection(mobile, 'Background', 'background-title');
  await mobile.screenshot({ path: path.join(OUT, 'about-background-390.png') });
  await mobile.close();

  // Tiny 320 — direct hash open.
  const tiny = await open(320, 700, 'http://localhost:5180/#about');
  await tiny.getByRole('dialog').waitFor({ state: 'visible' });
  await tiny.waitForTimeout(900);
  await tiny.screenshot({ path: path.join(OUT, 'about-profile-320.png') });
  console.log('fits320', await tiny.locator('.about-dialog').evaluate((el) => el.scrollWidth <= el.clientWidth));
  console.log('pageFits320', await tiny.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await tiny.close();

  // Direct contact hash.
  const contact = await open(1440, 900, 'http://localhost:5180/#contact');
  await contact.getByRole('dialog').waitFor({ state: 'visible' });
  await contact.waitForTimeout(1500);
  await contact.screenshot({ path: path.join(OUT, 'about-contact-hash-1440.png') });
  console.log('contactSection', (await contact.locator('.about-nav-item.is-active').innerText()).trim());
  await contact.close();

  console.log('done');
})().catch((e) => {
  console.error('FATAL', e);
  process.exitCode = 1;
}).finally(async () => {
  if (browser) await browser.close();
});
