const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs/promises')

const root = process.env.CAVERN_EVIDENCE_DIR || 'output/phase4'
const base = require('./cavern-test-helpers.cjs').cavernUrl(process.env.CAVERN_TEST_URL || 'http://127.0.0.1:5197/')
async function run() {
  await fs.mkdir(root, { recursive: true })
  const browser = await chromium.launch({ channel: process.env.CAVERN_BROWSER_CHANNEL, args: ['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist'] })
  try {
    const page = await browser.newPage({ viewport: {width: 1440, height: 900} })
    const errors = []
    page.on('pageerror', e => errors.push(String(e)))
    page.on('console', msg => { if (msg.type()==='error') errors.push(msg.text()) })
    // Observe the signal at the real output without replacing the audio engine.
    await page.addInitScript(() => {
      const connect = AudioNode.prototype.connect
      window.audioProbes = []
      AudioNode.prototype.connect = function (dest, ...args) {
        if (dest === this.context.destination) {
          const analyser = this.context.createAnalyser()
          connect.call(this, analyser)
          window.audioProbes.push(analyser)
        }
        return connect.call(this, dest, ...args)
      }
    })
    await page.goto(base)
    const canvas = page.locator('canvas')
    const settings = page.locator('.lamp')
    const getMetrics = () => page.locator('.scene-host').evaluate(e => JSON.parse(e.dataset.metrics))
    const shot = name => page.screenshot({path:path.join(root, name+'.png')})
    await page.locator('canvas[data-camera=room]').waitFor()
    assert.equal(await page.evaluate(() => window.audioProbes.length), 0)
    await settings.click()
    const sound = page.getByLabel('Sound', {exact:true})
    await sound.check()
    await page.waitForFunction(() => {
      const a = window.audioProbes[0]
      if (!a || a.context.state !== 'running') return false
      const wave = new Float32Array(a.fftSize)
      a.getFloatTimeDomainData(wave)
      return wave.some(x => Math.abs(x) > .0001)
    })
    await settings.click()
    const samples = []
    for (const time of [0,3,6.4,9.8,12,15.8,19.8,22,24.2,26,29,32,36]) {
      await page.waitForFunction(t => JSON.parse(document.querySelector('.scene-host').dataset.metrics).ambientTime >= t, time)
      samples.push(await getMetrics())
      await shot('room-'+time)
    }
    await page.locator('#house').focus()
    await page.keyboard.press('Enter')
    await page.waitForTimeout(280)
    await shot('reaction')
    await page.locator('canvas[data-camera=relic]').waitFor()
    await shot('relic')
    assert.equal((await getMetrics()).alert, 1)
    await page.getByRole('button', {name:'Mute', exact:true}).click()
    await page.waitForFunction(() => window.audioProbes[0].context.state === 'suspended')
    await page.keyboard.press('Escape')
    await page.locator('canvas[data-camera=room]').waitFor()
    await page.locator('#cauldron').press('Enter')
    await page.locator('canvas[data-camera=brew]').waitFor()
    assert.equal((await getMetrics()).curious, 1)
    await shot('table')
    await page.keyboard.press('Escape')
    await page.locator('canvas[data-camera=room]').waitFor()
    await settings.click()
    await sound.check()
    await page.waitForFunction(() => window.audioProbes[0].context.state === 'running')
    await settings.click()
    // There is no below-fold content now. Move the host outside the viewport.
    await page.locator('.scene-host').evaluate(e => { e.style.transform='translateY(110vh)' })
    await page.waitForFunction(() => window.audioProbes[0].context.state === 'suspended')
    const offscreen = await getMetrics()
    await page.waitForTimeout(800)
    assert.equal((await getMetrics()).ambientTime, offscreen.ambientTime)
    await page.locator('.scene-host').evaluate(e => { e.style.transform='' })
    await page.waitForFunction(() => window.audioProbes[0].context.state === 'running')
    assert.equal(await page.evaluate(() => window.audioProbes.length), 1)
    await settings.click()
    await sound.uncheck()
    await page.getByLabel('Reduce motion').check()
    await settings.click()
    await page.waitForTimeout(400)
    const still = await canvas.screenshot()
    await page.waitForTimeout(800)
    assert.ok(still.equals(await canvas.screenshot()), 'Motion continued after reduction')
    assert.deepEqual(errors, [])
    await fs.writeFile(path.join(root,'cycle.json'), JSON.stringify(samples,null,2))
    console.log('Full cycle, reactions, audio output, mute, offscreen suspension and still frame passed')
  } finally { await browser.close() }
}
run().catch(e => { console.error(e); process.exitCode=1 })
