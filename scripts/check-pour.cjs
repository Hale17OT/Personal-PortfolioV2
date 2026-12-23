const assert = require('node:assert/strict')
const { chromium } = require('playwright')

// Use the real composited pixels inside each station. Match hue independently
// of how brightly the glass is lit, excluding the brass stopper and paper.
async function checkLiquids(page) {
  const counts = await page.evaluate(async encoded => {
    const image = new Image()
    image.src = 'data:image/png;base64,'+encoded
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const ctx = canvas.getContext('2d')
    ctx.drawImage(image,0,0)
    const colors = [0xffa334,0x34e799,0x52cfff,0xa36bff,0xff6544,0xff45a3,0x666cff,0xedca61,0xc48362]
    const hue = (r,g,b) => Math.atan2(Math.sqrt(3)*(g-b),2*r-g-b)
    return [...document.querySelectorAll('#ingredients button')].map((button,i) => {
      const {left,top,width,height} = button.getBoundingClientRect()
      const slip = button.firstElementChild.getBoundingClientRect()
      const sx=image.width/innerWidth,sy=image.height/innerHeight
      const shoulders=[[.05,.43],[.57,.93]].map(([a,b])=>ctx.getImageData(
        (left+width*a)*sx,(top+height*.26)*sy,(b-a)*width*sx,(slip.top-top-height*.26)*sy).data)
      const c = colors[i]
      const target = hue(c>>16,c>>8&255,c&255)
      let count = 0, x = 0, y = 0
      for(const data of shoulders)for (let j=0; j<data.length; j+=4) {
        const r=data[j], g=data[j+1], b=data[j+2]
        const angle = hue(r,g,b)
        if (Math.max(r,g,b)-Math.min(r,g,b)>35 && Math.cos(angle-target)>.92) {
          count++
          x += Math.cos(angle)
          y += Math.sin(angle)
        }
      }
      return { count, angle: Math.atan2(y,x) }
    })
  }, (await page.screenshot()).toString('base64'))
  assert.equal(counts.length,9)
  assert(counts.every(c => c.count>30), 'Missing ingredient color '+JSON.stringify(counts))
  // The gold and copper archives additionally use distinct silhouettes and marks.
  for (const [i,c] of counts.slice(0,7).entries()) {
    for (let j=0; j<i; j++) {
      assert(Math.cos(c.angle-counts[j].angle)<Math.cos(10*Math.PI/180),
        'Indistinguishable liquid hues at bottles '+j+' and '+i)
    }
  }
}

// Sample every rendered phase. A timeout or a single end-state screenshot can
// miss a film which flashes early and disappears again during the pour.
async function observe(page) {
  await page.evaluate(() => {
    const canvas = document.querySelector('.scene-host canvas')
    window.pours = []
    new MutationObserver(() => {
      const { project, pour, film } = canvas.dataset
      const video = document.querySelector('video')
      const visible = !!document.querySelector('.parchment') || Number(film) > 0 || (video && !video.paused)
      window.pours.push({ project: Number(project), pour, visible, time: performance.now() })
    }).observe(canvas, { attributes:true, attributeFilter:['data-pour'] })
  })
}

async function check(page, index) {
  await page.waitForFunction(i => {
    const { project, pour, film } = document.querySelector('canvas').dataset
    const video = document.querySelector('video')
    return Number(project) === i && pour === 'idle' && film === '1' && video && !video.paused
  }, index, { timeout: 9000 })
  const frames = await page.evaluate(i => window.pours.filter(f => f.project === i), index)
  assert.deepEqual([...new Set(frames.map(f => f.pour))], ['lift','uncork','tip','stream','impact','return','idle'])
  const impact = frames.findIndex(f => f.pour === 'impact')
  assert(frames.findIndex(f => f.visible) > frames.findIndex(f => f.pour==='return'),
    'A film or scroll appeared during the splash')
  const gaps = frames.slice(impact).flatMap((f,i) =>
    f.time-frames[impact].time < 640 ? [f.time-frames[impact+i-1].time] : [])
  console.log('Bottle',index,'longest splash frame (ms)',Math.max(...gaps).toFixed(1))
  assert.match(await page.locator('.brew-status').textContent(), /scroll ready/)
  assert.equal(await page.locator('#bottle-'+index).getAttribute('aria-pressed'), 'true')
  assert.equal(await page.locator('.parchment').count(), 1)
}

async function run() {
  const errors = []
  let server, browser
  let url = process.env.CAVERN_TEST_URL
  try {
    if (!url) {
      const { createServer } = await import('vite')
      server = await createServer({ server:{ host:'127.0.0.1', port:0, open:false } })
      await server.listen()
      url = 'http://127.0.0.1:' + server.httpServer.address().port + '/'
    }
    browser = await chromium.launch({ channel:process.env.CAVERN_BROWSER_CHANNEL, args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist'] })
    const page = await browser.newPage({ viewport:{width:1440,height:900}, hasTouch:true })
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', m => { if (m.type()==='error') errors.push(m.text()) })
    const phase = name => page.waitForFunction(s => document.querySelector('canvas').dataset.pour === s, name)
    const bottle = i => page.locator('#bottle-'+i)
    url = require('./cavern-test-helpers.cjs').cavernUrl(url)
    await page.goto(url+'#cauldron')
    await page.locator('canvas[data-camera=brew][data-project="-1"][data-pour=idle]').waitFor()
    assert.equal(await page.locator('.parchment,video').count(), 0)
    await checkLiquids(page)
    await observe(page)
    await bottle(1).click()
    await check(page,1)
    await bottle(2).click()
    await phase('stream')
    await bottle(4).click()
    await check(page,4)
    assert(!await page.evaluate(() => window.pours.some(f => f.project===2 && (f.visible || f.pour==='impact'))))
    await bottle(3).click()
    await phase('tip')
    await page.keyboard.press('Escape')
    await page.locator('canvas[data-camera=brew][data-project="-1"][data-pour=idle]').waitFor()
    await page.keyboard.press('Escape')
    await page.locator('canvas[data-camera=room][data-pour=idle]').waitFor()
    assert.equal(await page.locator('video,.parchment').count(),0)
    const wayroot = await page.locator('canvas').getAttribute('data-wayroot')
    await page.mouse.click(...JSON.parse(wayroot))
    await check(page,0)
    await page.setViewportSize({width:390,height:844})
    await page.locator('canvas[data-camera=brew]').waitFor()
    await bottle(6).tap()
    await check(page,6)
    await bottle(5).tap()
    await phase('tip')
    await page.emulateMedia({reducedMotion:'reduce'})
    await page.locator('canvas[data-project="5"][data-pour=idle][data-film="1"]').waitFor()
    assert(await page.locator('video').evaluate(v => v.paused))
    assert(await page.locator('.parchment').isVisible())
    assert(!await page.evaluate(() => window.pours.some(f => f.project===5 && f.pour==='impact')))
    assert.deepEqual(errors,[])
    console.log('Pour sequence, interruption, room pick, touch and motion preference passed')
  } finally {
    await browser?.close()
    await server?.close()
  }
}
run().catch(error => { console.error(error); process.exitCode = 1 })
