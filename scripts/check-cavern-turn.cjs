const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const root = require('./cavern-test-helpers.cjs').cavernUrl(process.env.CAVERN_TEST_URL || 'http://127.0.0.1:5197/')
const out = process.env.CAVERN_EVIDENCE_DIR
const mode = process.argv[2]

async function faceFailures(browser) {
  const failures = []
  for (const failure of ['rejected imprint', 'stalled decode']) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    try {
      await page.addInitScript(failure => {
        window.faceAttempts = 0
        if (failure === 'rejected imprint') {
          CanvasRenderingContext2D.prototype.fillText = function () {
            window.faceAttempts++
            throw new Error('Forced page imprint failure')
          }
        } else {
          const decode = HTMLImageElement.prototype.decode
          const gate = new Promise(resolve => { window.releaseFaces = resolve })
          HTMLImageElement.prototype.decode = function () {
            if (!this.src.startsWith('data:image/svg+xml;charset=utf-8,')) return decode.call(this)
            window.faceAttempts++
            return gate.then(() => decode.call(this))
          }
        }
      }, failure)
      await page.goto(root + '#grimoire')
      await page.locator('.reader:not(.unsettled):not(.plain)').waitFor()
      await page.waitForFunction(() => window.faceAttempts > 0)
      await page.evaluate(() => {
        window.faceTurns = []
        const replace = history.replaceState
        history.replaceState = function (state, title, url) {
          if (String(url).startsWith('#grimoire')) {
            const curl = Number(document.querySelector('canvas[data-curl]').dataset.curl)
            window.faceTurns.push({ url, curl })
          }
          return replace.apply(this, arguments)
        }
      })
      await page.keyboard.press('ArrowRight')
      await page.waitForURL(root + '#grimoire/shoptr', { timeout: 3500 })
      if (failure === 'stalled decode') {
        await page.evaluate(() => window.releaseFaces())
        await page.locator('.reader[data-cached=true]').waitFor()
      }
      assert.deepEqual(await page.evaluate(() => window.faceTurns), [{ url: '#grimoire/shoptr', curl: 0 }])
      console.log(failure + ' advanced exactly once without a curl')
    } catch (error) {
      failures.push(new Error(`${failure} ended at ${new URL(page.url()).hash}: ${error.message}`, { cause: error }))
    } finally {
      await page.close()
    }
  }
  if (failures.length) throw new AggregateError(failures, 'Page-face failure regressions')
}

// A trackpad glide keeps sending scroll events after the turn was requested.
async function glidingTurns(browser) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const lost = []
  let curled = 0, total = 0
  for (const gap of [15, 100, 250, 400, 550]) {
    for (const key of ['ArrowLeft', 'ArrowRight']) {
      await page.goto('about:blank')
      await page.goto(root + '#grimoire/experience')
      await page.locator('.reader[data-cached=true]').waitFor()
      const turns = await page.evaluate(({ gap, key }) => new Promise(resolve => {
        const turns = []
        const replace = history.replaceState
        history.replaceState = function (state, title, url) {
          if (String(url).startsWith('#grimoire'))
            turns.push({ url, curl: Number(document.querySelector('canvas[data-curl]').dataset.curl) })
          return replace.apply(this, arguments)
        }
        const section = document.querySelector('.book-page[data-id=experience]')
        const start = performance.now()
        let asked = false
        function glide(now) {
          const time = now - start
          section.scrollTop = 200 * (1 - (1 - Math.min(1, time / 700)) ** 2)
          if (!asked && time >= gap) {
            asked = true
            window.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }))
          }
          if (time < 700) requestAnimationFrame(glide)
        }
        requestAnimationFrame(glide)
        setTimeout(resolve, 3200, turns)
      }), { gap, key })
      total++
      if (turns.length !== 1) lost.push({ gap, key, turns })
      else if (turns[0].curl > 0) curled++
    }
  }
  await page.close()
  console.log(`Turns requested during a glide: ${total - lost.length}/${total} turned once, ${curled} with a curl`)
  assert.deepEqual(lost, [], 'A turn requested while the page glides must happen exactly once')
}

async function pageTurns(browser) {
  const misses = []
  for (const [width, height, mobile] of [[1440, 900, false], [390, 844, true]]) {
    const page = await browser.newPage({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile })
    const cdp = await page.context().newCDPSession(page)
    for (const rate of [1, 4]) {
      if (rate === 1) await page.goto(root + '#grimoire')
      else await page.reload()
      await page.locator('.reader[data-cached=true]').waitFor()
      await cdp.send('Emulation.setCPUThrottlingRate', { rate })
      await page.evaluate(() => {
        window.turns = []
        window.freezes = []
        const tasks = new PerformanceObserver(list => {
          for (const { duration } of list.getEntries()) window.freezes.push(Math.round(duration))
        })
        tasks.observe({ type: 'longtask' })
        const replace = history.replaceState
        history.replaceState = function (state, title, url) {
          if (String(url).startsWith('#grimoire')) {
            const curl = Number(document.querySelector('canvas[data-curl]').dataset.curl)
            window.turns.push({ url, curl })
          }
          return replace.apply(this, arguments)
        }
      })
      for (const input of ['held', 'tapped']) {
        for (const direction of ['Right', 'Left']) {
          const key = 'Arrow' + direction
          const end = direction === 'Right' ? '.next' : '.previous'
          const advance = page.locator('.reader ' + end)
          const label = `${width}px ${rate}x ${input} ${direction}`
          await page.evaluate(() => { window.turns = []; window.freezes = [] })
          const until = Date.now() + 18000
          while (Date.now() < until && await advance.count()) {
            if (input === 'held') await page.keyboard.down(key)
            else await page.keyboard.press(key)
            await page.waitForTimeout(input === 'held' ? 33 : 250)
          }
          await page.keyboard.up(key)
          const expected = mobile ? 12 : 6
          const { turns, freezes } = await page.evaluate(() => ({ turns: window.turns, freezes: window.freezes }))
          const skipped = turns.filter(({ curl }) => !(curl > 0))
          console.log(`${label}: ${turns.length - skipped.length}/${turns.length} curled, longest task ${Math.max(0, ...freezes)} ms`)
          assert.equal(turns.length, expected, label + ' must reach the end of the book')
          if (skipped.length) misses.push({ label, skipped })
        }
      }
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
    }
    if (out) {
      const { x, y, width: w, height: h } = await page.locator('.spread').boundingBox()
      await page.locator('.reader[data-cached=true]').waitFor()
      await page.mouse.move(x + w * .99, y + h * .58)
      await page.mouse.down()
      await page.mouse.move(x + w * .57, y + h * .56, { steps: 10 })
      await page.waitForFunction(() => Number(document.querySelector('canvas[data-curl]').dataset.curl) > .38)
      await page.screenshot({ path: out + '/page-curl-' + width + '.png' })
      await page.mouse.up()
    }
    await page.close()
  }
  if (mode !== '--measure') assert.deepEqual(misses, [], 'Every accepted page turn must show a rendered curl')
}

async function run() {
  const browser = await chromium.launch({channel:process.env.CAVERN_BROWSER_CHANNEL,args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist']})
  try {
    if (out) await fs.mkdir(out,{recursive:true})
    if (mode === '--face-failures-only') return await faceFailures(browser)
    if (mode === '--glide-only') return await glidingTurns(browser)
    if (mode) {
      assert(['--pages-only', '--measure'].includes(mode))
      return await pageTurns(browser)
    }
    await faceFailures(browser)
    await glidingTurns(browser)
    const page = await browser.newPage({viewport:{width:1280,height:800}, reducedMotion:'reduce'})
    const errors = []
    page.on('pageerror', e=>errors.push(e.message))
    await page.goto(root)
    const facing = (i,deg)=>page.locator('canvas[data-camera="room"][data-stop="'+i+'"][data-heading="'+deg+'"]').waitFor({timeout:20000})
    await facing(0,0)
    await page.mouse.move(900,400)
    await page.mouse.down()
    await page.mouse.move(350,400,{steps:8})
    await page.mouse.up()
    await facing(0,90)
    await page.getByRole('button',{name:/Face the front of/}).click()
    await facing(0,0)
    for(let i=0;i<6;i++){
      if(i) await page.keyboard.press('ArrowDown')
      await facing(i,0)
      for(let angle=0;angle<360;angle+=45){
        await facing(i,angle)
        assert.equal(await page.locator('#house.prominent,.recenter,.text-index').count(),0)
        assert.equal(await page.locator('.marks [aria-current]').getAttribute('id'),'stop-'+i)
        if(out) await page.screenshot({path:out+'/room-'+i+'-'+String(angle).padStart(3,'0')+'.jpg',quality:88})
        for(let n=0;n<3;n++) await page.keyboard.press('ArrowRight')
      }
      await facing(i,0)
      await page.keyboard.press('ArrowLeft')
      await facing(i,345)
      console.log('Full rotation and seam passed at stop',i)
    }
    await page.locator('#stop-4').click()
    await facing(4,0)
    await page.keyboard.press('ArrowLeft')
    await facing(4,345)
    await page.mouse.click(...JSON.parse(await page.locator('canvas').getAttribute('data-cauldron')))
    await page.locator('canvas[data-camera="brew"]').waitFor()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Escape')
    await facing(4,345)
    await page.keyboard.press('Home')
    await facing(4,0)
    assert.deepEqual(errors,[])
    await page.close()
    await pageTurns(browser)
  } finally { await browser.close() }
}
run().catch(e=>{ console.error(e); process.exitCode=1 })
