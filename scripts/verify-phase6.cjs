// Run against an existing Vite dev or preview server, e.g.
// node scripts/verify-phase6.cjs http://localhost:5322/
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { observeInventory, verifyInventoryIsolation } = require('./cavern-test-helpers.cjs')
const root = new URL(process.argv[2] || process.env.CAVERN_TEST_URL || process.env.CAVERN_URL || 'http://localhost:5197/')
root.searchParams.set('mode', 'boring')
const sizes = [
  [1440, 900],
  [1024, 768],
  [768, 1024],
  [390, 844],
  [320, 568],
  [360, 800],
  [568, 320],
]
const scenes = ['house', 'clasp', 'wing', 'spark', 'drawer0', 'brush', 'facets', 'ring1', 'cord', 'cover']
const model = /\/spring(?:-phone)?(?:\.glb)?(?:-[\w-]+)?\.(?:glb|gz)(?:\?.*)?$/i
const frames = (p, n = 2) =>
  p.evaluate(
    (n) =>
      new Promise((resolve) => {
        const next = () => (--n ? requestAnimationFrame(next) : resolve())
        requestAnimationFrame(next)
      }),
    n,
  )
const href = (p, sel = '.mouth') => p.locator(sel).evaluate((el) => new URL(el.href).hash)
const fit = async (p) =>
  assert.deepEqual(
    await p.evaluate(() => {
      const issues = []
      if (document.documentElement.scrollWidth > innerWidth) issues.push('overflow')
      const name = document.querySelector('.signature')
      const first = document.createRange()
      first.selectNodeContents(name.firstChild)
      if (first.getClientRects().length !== 1 || first.getBoundingClientRect().right > innerWidth)
        issues.push('broken name')
      const toggle = document.querySelector('.still')
      const range = document.createRange()
      range.selectNodeContents(toggle)
      if (toggle.offsetHeight && range.getClientRects().length > 1) issues.push('wrapped motion switch')
      if (document.querySelector('.exam').getClientRects().length !== 1) issues.push('broken credential')
      for (const el of document.querySelectorAll('a,button,summary,figure[role=button]')) {
        const b = el.getBoundingClientRect()
        if (b.width && b.height && (b.width < 43.99 || b.height < 43.99))
          issues.push(el.textContent.trim() + ': small target')
      }
      return issues
    }),
    [],
    String(p.viewportSize().width),
  )

async function inventory(browser) {
  const p = await browser.newPage({ reducedMotion: 'reduce' })
  const faults = []
  p.on('pageerror', (e) => faults.push(e.message))
  await observeInventory(p)
  await p.goto(root.href + '#hstack')
  await p.locator('#hstack details[open]').waitFor()
  await p.evaluate(() => document.fonts.ready)
  assert.deepEqual(
    await p.locator('link[rel="preload"][as="font"]').evaluateAll((links) =>
      links.map((link) => link.getAttribute('href')).sort(),
    ),
    ['/fonts/fondamento-italic.woff2', '/fonts/source-sans-3.woff2', '/fonts/uncial-antiqua.woff2'],
  )
  assert.equal(await p.locator('#projects article').count(), 8)
  assert.equal(await p.locator('#hstack button,#hstack video,#ninth a[href*=github]').count(), 0)
  assert.equal(await p.locator('#hstack a[href="https://github.com/Hale17OT/Hstack"]').count(), 1)
  assert.equal(await p.locator('#experience .medal').count(), 4)
  assert.equal(await p.locator('#expertise details').count(), 3)
  assert.match(await p.locator('#education').innerText(), /FB7DBB252DD8EB82/)
  assert.equal(await href(p), '#hstack')
  assert.equal(await p.locator('.still').getAttribute('aria-checked'), 'true')
  assert.deepEqual(
    await p
      .locator('main .relic')
      .evaluateAll(
        (arts, keys) => arts.map((el, i) => !!el.querySelector('[data-part="' + keys[i] + '"]')),
        scenes,
      ),
    scenes.map(() => true),
  )
  const still = () => p.locator('main .relic').evaluateAll((els) => els.map((e) => e.innerHTML))
  // The first lamp frame applies the completed poses even in reduced motion.
  await p.waitForFunction(() => [...document.querySelectorAll('main .relic')]
    .every(relic => relic.closest('summary,figure').classList.contains('awake')))
  const first = await still()
  await p.locator('#hstack summary').hover()
  await frames(p, 10)
  assert.deepEqual(await still(), first)
  for (const [width, height] of sizes) {
    await p.setViewportSize({ width, height })
    await p.evaluate(() => window.scrollTo(0, 0))
    await frames(p, 4)
    await fit(p)
    await p.locator('#hstack').evaluate((el) => el.scrollIntoView())
    await frames(p, 4)
    await fit(p)
  }
  await p.evaluate(() => window.dispatchEvent(new Event('beforeprint')))
  await p.emulateMedia({ media: 'print' })
  assert.equal(await p.locator('details:not([open]),[data-lamp]:visible').count(), 0)
  await p.emulateMedia({ media: 'screen' })
  await p.evaluate(() => window.dispatchEvent(new Event('afterprint')))
  assert.equal(await p.locator('details[open]').count(), 1)
  await verifyInventoryIsolation(p)
  await p.evaluate(() => {
    sessionStorage.setItem('ink-cavern:preferences', JSON.stringify({ lightweight: true }))
  })
  await p.emulateMedia({ reducedMotion: 'no-preference' })
  await p.reload()
  await p.locator('.still:disabled').waitFor({ state: 'attached' })
  assert.equal(await p.locator('.still').getAttribute('aria-checked'), 'true')
  await verifyInventoryIsolation(p)
  assert.deepEqual(faults, [])
  await p.close()
}

async function checkLightSource(p, selector) {
  const distance = await p.evaluate((sel) => {
    const b = document.querySelector(sel + ' .light').getBoundingClientRect()
    const m = new DOMMatrix(getComputedStyle(document.querySelector('.warmth')).transform)
    return Math.hypot(m.e - b.x - b.width / 2, m.f - b.y - b.height / 2)
  }, selector)
  assert(distance < 1, selector + ' light is not at the lamp')
}

async function idleLamp(browser) {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  try {
    await p.addInitScript(() => {
      window.lampFrames = 0
      const raf = window.requestAnimationFrame.bind(window)
      window.requestAnimationFrame = (callback) => raf((time) => {
        window.lampFrames++
        callback(time)
      })
    })
    await p.goto(root.href)
    const light = p.locator('.mouth .light')
    const flicker = p.locator('.mouth .lamp-flicker')
    await flicker.waitFor({ state: 'attached' })
    await p.evaluate(() => document.fonts.ready)
    const count = () => p.evaluate(() => window.lampFrames)
    const checkAsleep = async () => {
      const before = await count()
      await p.waitForTimeout(350)
      assert.equal(await count(), before, 'The inventory frame loop sleeps')
    }
    // Arrival can start the three-second house drawing beside the header.
    await p.waitForTimeout(6000)
    await checkAsleep()
    const opacities = await flicker.evaluate(async (el) => {
      const samples = []
      for (let i = 0; i < 5; i++) {
        await new Promise((resolve) => setTimeout(resolve, 85))
        samples.push(Number(getComputedStyle(el).opacity))
      }
      return samples
    })
    assert(Math.max(...opacities) - Math.min(...opacities) > 0.04, 'CSS flickers while the loop sleeps')
    const base = Number(await light.evaluate((el) => el.style.opacity))
    const before = await count()
    const box = await p.locator('.mouth').boundingBox()
    await p.mouse.move(box.x + box.width + 24, box.y + box.height / 2)
    await p.waitForFunction(
      (base) => Number(document.querySelector('.mouth .light').style.opacity) > base + 0.05,
      base,
      { polling: 25, timeout: 1500 },
    )
    assert((await count()) > before, 'Pointer proximity wakes the inventory frame loop')
    assert.equal(await p.locator('.sky').evaluate((el) => el.style.opacity), '0', 'Proximity works outside hover')
    await p.waitForTimeout(850)
    await checkAsleep()
    await p.mouse.move(1430, 10)
    await p.waitForFunction(
      (base) => Number(document.querySelector('.mouth .light').style.opacity) === base,
      base,
      { polling: 25, timeout: 1500 },
    )
    await checkAsleep()
    await p.locator('.still').click()
    await p.waitForFunction(() => document.querySelector('.still').getAttribute('aria-checked') === 'true')
    assert.equal(await flicker.evaluate((el) => getComputedStyle(el).animationName), 'none')
    await p.locator('.still').click()
    await p.waitForFunction(() => getComputedStyle(document.querySelector('.mouth .lamp-flicker')).animationName === 'lamp-flicker')
    await p.emulateMedia({ reducedMotion: 'reduce' })
    await p.reload()
    await flicker.waitFor({ state: 'attached' })
    assert.equal(await flicker.evaluate((el) => getComputedStyle(el).animationName), 'none')
  } finally {
    await p.close()
  }
}

async function motion(browser, width, height, colorScheme) {
  const p = await browser.newPage({
    viewport: { width, height },
    colorScheme,
    reducedMotion: 'no-preference',
  })
  const faults = []
  p.on('pageerror', (e) => faults.push(e.message))
  await p.goto(root.href)
  await p.locator('.signature').waitFor()
  await p.evaluate(() => document.fonts.ready)
  await p.waitForFunction(() => parseFloat(getComputedStyle(document.querySelector('.ember')).opacity) > 0.8)
  await p.locator('.mouth').hover()
  await frames(p, 12)
  const level = () => p.locator('.sky').evaluate((el) => Number(el.style.opacity))
  const moving = await level()
  assert(moving > 0 && moving < 1)
  await p.mouse.move(1, 1)
  await frames(p, 5)
  assert((await level()) < moving, 'Dusk reverses immediately')
  await p.keyboard.press('Tab')
  await p.locator('.mouth').focus()
  await p.waitForFunction(() => document.querySelector('.sky').style.opacity === '1')
  await fit(p)
  assert.equal(await p.evaluate(() => document.documentElement.classList.contains('night')), true)
  await checkLightSource(p, '.mouth')
  await p.locator('.still').click()
  await frames(p)
  assert.equal(await p.locator('.ember').evaluate((e) => getComputedStyle(e).opacity), '0')
  assert.equal(
    await p.evaluate(() => JSON.parse(sessionStorage.getItem('ink-cavern:preferences')).reduced),
    true,
  )
  await p.locator('.still').click()
  const entry = p.locator('#movn summary')
  await entry.focus()
  await p.keyboard.press('Enter')
  await frames(p, 5)
  await p.keyboard.press('Enter')
  await frames(p, 2)
  await p.keyboard.press('Enter')
  await p.waitForFunction(
    () =>
      document.querySelector('#movn details').open && !document.querySelector('#movn .notes').style.height,
  )
  assert.equal(await href(p), '#movn', 'An open project on screen should open its scroll')
  await p.locator('#movn button').click()
  await p.locator('#movn video').waitFor()
  await p.locator('#movn button').click()
  await entry.click()
  await p.waitForFunction(() => !document.querySelector('#movn details').open)
  await p.evaluate(() => (location.hash = '#hstack'))
  await p.locator('#hstack details[open]').waitFor()
  await frames(p, 4)
  assert.equal(await href(p), '#hstack')
  await p.locator('#hstack summary').hover()
  const ring = p.locator('#hstack [data-part=ring1]')
  const one = await ring.getAttribute('transform')
  await p.waitForFunction(before =>
    document.querySelector('#hstack [data-part=ring1]').getAttribute('transform') !== before, one)
  await p.locator('#ninth summary').hover()
  const facet = p.locator('#ninth [data-part=cap] path')
  const initial = await facet.getAttribute('d')
  await p.waitForFunction(before =>
    document.querySelector('#ninth [data-part=cap] path').getAttribute('d') !== before, initial)
  assert.equal(
    await p.locator('#ninth [data-part=stone]').evaluate((el) => getComputedStyle(el).opacity),
    '1',
  )
  await p.mouse.move(1, 1)
  for (const [name, badge] of [
    ['experience', '.medal'],
    ['education', '.wax'],
  ]) {
    await p.evaluate((id) => document.getElementById(id).scrollIntoView(), name)
    await p.waitForFunction((sel) => document.querySelector(sel).style.opacity === '1', badge, {
      timeout: 1600,
    })
    const anchored = await p
      .locator('#' + name + ' figure')
      .evaluate((el) => getComputedStyle(el).position !== 'static')
    assert(anchored, 'Pool anchored to ' + name + ' drawing')
    assert.equal(await href(p), '', 'Entering from ' + name + ' should open the room')
    await fit(p)
  }
  assert.equal(await p.locator('#hstack summary').evaluate((el) => el.classList.contains('awake')), true)
  await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
  await p.waitForFunction(() => document.querySelector('.ember').style.opacity === '0')
  assert.equal(await href(p, '.ending'), '', 'Entering from the end of the page should open the room')
  await p.locator('.ending').hover()
  await p.waitForFunction(() => document.querySelector('.sky').style.opacity === '1')
  await checkLightSource(p, '.ending')
  if (width === 390)
    assert.equal(
      await p.locator('.travel.pinned').evaluate((el) => getComputedStyle(el).backgroundColor),
      'rgb(12, 28, 53)',
    )
  await p.mouse.move(1, 1)
  await p.waitForFunction(() => document.querySelector('.sky').style.opacity === '0')
  assert.equal(await p.evaluate(() => document.documentElement.classList.contains('night')), false)
  await fit(p)
  assert.deepEqual(faults, [])
  await p.close()
}

async function roundTrip(browser, origin) {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await p.goto(root.href + '#hstack')
  await p.locator('#hstack details[open]').waitFor()
  await p.evaluate(() => document.fonts.ready)
  if (origin === '.ending') await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
  await frames(p, 5)
  const expected = await p.locator(origin + ' .light').evaluate((el) => {
    const r = el.getBoundingClientRect()
    return [(r.x + r.width / 2) / innerWidth, (r.y + r.height / 2) / innerHeight, scrollY]
  })
  await p.locator(origin).click({ noWaitAfter: true })
  const point = await p.evaluate(() => JSON.parse(sessionStorage.getItem('ink-cavern:passage')))
  assert(
    point && !point.reduced && Math.hypot(point.x - expected[0], point.y - expected[1]) < 0.01,
    'Ink flood starts at ' + origin,
  )
  await p.waitForURL((url) => url.searchParams.get('mode') === 'cavern', { waitUntil: 'commit' })
  assert.equal(new URL(p.url()).hash, origin === '.ending' ? '' : '#hstack')
  await p.goBack({ waitUntil: 'domcontentloaded' })
  await p.locator('#hstack details[open]').waitFor()
  await p.waitForFunction((sel) => document.activeElement.matches(sel), origin)
  assert(Math.abs((await p.evaluate(() => scrollY)) - expected[2]) < 4, 'Restored reading position')
  await p.close()
}

async function scrollCord(browser) {
  const cavern = new URL(root)
  cavern.searchParams.set('mode', 'cavern')
  const p = await browser.newPage({ hasTouch: true })
  const faults = []
  p.on('pageerror', (error) => faults.push(error.message))
  // Exercise the actual reader and history even on a machine without WebGL.
  await p.route(model, (request) => request.abort())
  await p.goto(cavern.href + '#house')
  await p.locator('dialog.offline .parchment').waitFor()
  assert.equal(await p.locator('link[rel="preload"][as="font"]').count(), 0)
  await p.evaluate(() => document.fonts.ready)
  const cord = p.getByRole('button', { name: 'Close', exact: true })
  const tag = cord.getByText('Roll up')
  const reader = p.locator('.scroll-body')
  const rolling = p.locator('.parchment[data-winding]')
  await tag.waitFor({ timeout: 1500 })
  const hash = (name) => p.waitForURL((url) => url.hash === '#' + name)
  const visit = async (name) => {
    await p.evaluate((name) => { location.hash = name }, name)
    await frames(p)
    await cord.waitFor()
  }
  for (const [width, height] of sizes) {
    await p.setViewportSize({ width, height })
    for (const name of ['relic/power-platform', 'relic/folder-icon-generator', 'cv', 'about', 'brew/cv']) {
      await visit(name)
      const box = await cord.boundingBox()
      assert(box.width >= 44 && box.height >= 44 && box.x + box.width <= width && box.y + box.height <= height)
      assert.deepEqual(await reader.evaluate((el) => {
        const left = document.querySelector('.scroll-cord').getBoundingClientRect().left
        const issues = el.scrollWidth > el.clientWidth ? ['horizontal overflow'] : []
        const range = document.createRange()
        const text = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
        for (let node; (node = text.nextNode()); ) {
          if (!node.textContent.trim()) continue
          range.selectNodeContents(node)
          if ([...range.getClientRects()].some((r) => r.right > left)) issues.push(node.textContent)
        }
        el.scrollTop = el.scrollHeight
        return issues
      }), [], width + ' ' + name + ' cord clearance')
      assert.deepEqual(await cord.boundingBox(), box, 'Pinned while reading')
    }
  }
  await p.setViewportSize({ width: 390, height: 844 })
  await visit('about')
  await tag.waitFor()
  const label = await tag.boundingBox()
  assert(label.x >= 0 && label.x + label.width <= 390 && label.y >= 0 && label.y + label.height <= 844)
  await tag.waitFor({ state: 'hidden', timeout: 2200 })
  await p.keyboard.press('Shift+Tab')
  assert(await cord.evaluate((el) => el.matches(':focus-visible') && getComputedStyle(el).outlineStyle !== 'none'))
  await tag.waitFor()
  await p.keyboard.press('Tab')
  await cord.hover()
  await tag.waitFor()
  await p.mouse.move(0, 0)
  await p.waitForTimeout(550)
  const box = await cord.boundingBox()
  const x = box.x + box.width / 2, y = box.y + box.height / 2
  const session = await p.context().newCDPSession(p)
  const touch = (type, dy) => session.send('Input.dispatchTouchEvent', {
    type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: y + dy }],
  })
  for (const distance of [21, 57]) {
    await touch('touchStart', 0)
    await touch('touchMove', distance)
    await frames(p)
    assert.equal(await reader.evaluate((el) => el.scrollTop), 0)
    assert((await cord.locator('svg').boundingBox()).y > box.y + 8)
    await touch('touchEnd')
    if (distance < 32) {
      await p.waitForTimeout(750)
      assert.equal(await rolling.count(), 0)
      assert.equal(new URL(p.url()).hash, '#about')
      assert(Math.abs((await cord.locator('svg').boundingBox()).y - box.y) < 2)
    }
  }
  await p.waitForFunction(() => {
    const paper = document.querySelector('[data-winding]')
    if (!paper) return false
    const roll = getComputedStyle(paper, '::after')
    return parseFloat(roll.bottom) > 20 && getComputedStyle(paper.querySelector('.scroll-body')).clipPath !== 'none'
  })
  await hash('explore')
  await visit('house')
  await p.getByRole('button', { name: 'Watch in the cauldron' }).click()
  await hash('movn')
  await cord.tap()
  await rolling.waitFor()
  await p.keyboard.press('Escape')
  await hash('house')
  await cord.click()
  await rolling.waitFor()
  await visit('contact')
  await p.waitForTimeout(750)
  assert.equal(await rolling.count(), 0)
  await hash('contact')
  await p.evaluate(() => { location.hash = 'grimoire/hstack' })
  await p.locator('.plain #read-hstack').click()
  await cord.press('Enter')
  await rolling.waitFor()
  await p.goBack()
  await p.waitForTimeout(750)
  await hash('grimoire/hstack')
  assert.equal(await p.evaluate(() => document.activeElement.id), 'read-hstack')
  await p.locator('#read-hstack').click()
  await cord.click()
  await rolling.waitFor()
  await cord.click()
  await hash('grimoire/hstack')
  await p.waitForTimeout(750)
  assert.equal(await p.evaluate(() => document.activeElement.id), 'read-hstack')
  for (const lightweight of [false, true]) {
    await p.emulateMedia({ reducedMotion: lightweight ? 'no-preference' : 'reduce' })
    await p.evaluate((lightweight) => sessionStorage.setItem('ink-cavern:preferences', JSON.stringify({ lightweight })), lightweight)
    await p.goto(cavern.href + '#cv')
    await p.reload()
    await cord.waitFor()
    assert.equal(await cord.evaluate((el) => el.getAnimations({ subtree: true }).length), 0)
    await cord.tap()
    assert.equal(await rolling.count(), 0)
    await hash('explore')
  }
  assert.deepEqual(faults, [])
  await p.close()
}

;(async () => {
  const browser = await chromium.launch({ channel: process.env.CAVERN_BROWSER_CHANNEL })
  try {
    await inventory(browser)
    await idleLamp(browser)
    console.log('Phase 6 lamp sleep, flicker and pointer wake passed.')
    await scrollCord(browser)
    console.log('Phase 6 scroll cord passed.')
    for (const scheme of ['light', 'dark'])
      for (const [w, h] of [sizes[0], sizes[3]]) await motion(browser, w, h, scheme)
    for (const origin of ['.mouth', '.ending']) await roundTrip(browser, origin)
    console.log('Phase 6 inventory, motion and both passages passed.')
  } finally {
    await browser.close()
  }
})().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
