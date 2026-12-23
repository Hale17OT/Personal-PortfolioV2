const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const { chromium } = require('playwright')

const widths = [1440, 1024, 768, 390, 320]
const evidence = process.env.CAVERN_EVIDENCE_DIR
const root = path.resolve(__dirname, '..')
const readings = []
const errors = []

async function visible(locator) {
  await locator.waitFor({ state: 'visible' })
}

async function hidden(locator) {
  await locator.waitFor({ state: 'hidden' })
}

async function focused(page, id) {
  await page.waitForFunction(expected => document.activeElement?.id === expected, id)
}

async function capture(page, name) {
  if (evidence) await page.screenshot({ path: path.join(evidence, `${name}.png`) })
}

async function layout(page) {
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Page overflows horizontally')
}

async function sceneReady(page) {
  await visible(page.locator('.scene-host[data-scene-state="ready"] canvas'))
  await page.waitForFunction(() => document.querySelector('.scene-host')?.dataset.metrics)
}

async function sample(page, label) {
  await page.waitForFunction(() => {
    const value = document.querySelector('.scene-host')?.dataset.metrics
    return value && JSON.parse(value).samples >= 35
  })
  const result = JSON.parse(await page.locator('.scene-host').getAttribute('data-metrics'))
  assert(result.drawCalls > 0 && result.triangles > 0, 'The cavern scene did not render')
  readings.push({ label, ...result })
}

async function pick(page, object, touch) {
  const canvas = page.locator('.scene-host canvas')
  await page.waitForFunction(name => {
    const data = document.querySelector('.scene-host canvas')?.dataset
    return data?.camera === 'room' && data[name]
  }, object)
  const [x, y] = JSON.parse(await canvas.getAttribute(`data-${object}`))
  const box = await canvas.boundingBox()
  assert(box, 'Canvas has no layout bounds')
  if (touch) await page.touchscreen.tap(box.x + x, box.y + y)
  else await page.mouse.click(box.x + x, box.y + y)
}

const ids = ['movn','shoptr','checklist-app','power-platform','folder-icon-generator','power-canvas','ninth']
async function neutralCauldron(page, withScene = true) {
  const dialog = page.getByRole('dialog', { name: 'Cauldron' })
  await visible(dialog)
  assert.equal(new URL(page.url()).hash, '#cauldron')
  const ingredients = dialog.getByRole('group', { name: 'Project ingredients' })
  await visible(ingredients)
  assert.equal(await ingredients.getByRole('button', { pressed: false }).count(), ids.length+2)
  assert.equal(await dialog.locator('video, .film-controls, .film-credit').count(), 0)
  if (withScene) await visible(page.locator('canvas[data-camera="brew"][data-project="-1"][data-film="0"]'))
}
async function film(page,i) {
  await page.waitForFunction(([id,index])=>{
    const v=document.querySelector('video'), c=document.querySelector('canvas')
    return v.currentSrc.endsWith('/'+id+'.mp4') && v.currentTime>.05 && !v.paused
      && c.dataset.camera==='brew' && c.dataset.project===String(index) && c.dataset.film==='1'
  },[ids[i],i],{timeout:9000})
  assert.equal(new URL(page.url()).hash,'#'+ids[i])
  assert.equal(await page.locator('#bottle-'+i).getAttribute('aria-pressed'),'true')
  assert(await page.locator('video').evaluate(v=>v.muted))
  await layout(page)
}
async function mainJourneys(browser,url,touch) {
  const viewport=touch?{width:390,height:844}:{width:1440,height:900}
  const page=await browser.newPage({viewport,isMobile:touch,hasTouch:touch})
  const label=touch?'phone':'desktop'
  const dialog=page.getByRole('dialog')
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  try {
    await page.goto(url)
    await sceneReady(page)
    await sample(page,label)
    await capture(page,label+'-grotto')
    assert(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight))
    await pick(page,'house',touch)
    await visible(dialog)
    const skip=page.getByRole('button',{name:'Skip writing'})
    await skip.waitFor()
    const started=Date.now()
    assert(await skip.evaluate(el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}),'Skip writing is clipped')
    await skip.click({timeout:1300})
    await visible(dialog.getByRole('heading',{name:'Movn Platform'}))
    await hidden(dialog.locator('.writing-sheet--active'))
    assert(Date.now()-started<1800,'The skip must finish before the natural reveal')
    await hidden(page.getByText('Skip writing'))
    await page.getByText('Watch in the cauldron').click()
    await film(page,0)
    await page.keyboard.press('Escape')
    await visible(page.locator('canvas[data-camera="relic"]'))
    await page.keyboard.press('Escape')
    await focused(page,'house')
    await pick(page,'cauldron',touch)
    await neutralCauldron(page)
    if(touch) await page.locator('#bottle-0').tap()
    else await page.locator('#bottle-0').click()
    await film(page,0)
    for(let i=1;i<ids.length;i++){
      const bottle=page.locator('#bottle-'+i)
      if(touch) await bottle.tap()
      else await bottle.click()
      await film(page,i)
      if(i===6) assert.doesNotMatch(await dialog.innerText(),/\b(bet|betting|wager|odds|sportsbook|gambling)\b/i)
    }
    await capture(page,label+'-film')
    await page.getByRole('button',{name:'Pause film'}).click()
    assert(await page.locator('video').evaluate(v=>v.paused))
    await page.keyboard.press('Escape')
    await neutralCauldron(page)
    await page.keyboard.press('Escape')
    await focused(page,'cauldron')
    await pick(page,'wayroot',touch)
    await film(page,0)
    await page.getByRole('button',{name:'Close'}).click()
    await hidden(dialog)
    await visible(page.locator('canvas[data-camera=room]'))
    if(touch) {
      const cdp=await page.context().newCDPSession(page)
      for(const [type,touchPoints] of [['touchStart',[{x:198,y:430}]],['touchMove',[{x:198,y:284}]],['touchEnd',[]]]){
        await cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
      }
    } else await page.mouse.wheel(0,200)
    await visible(page.locator('canvas[data-stop="1"][data-camera=room]'))
    await page.locator('.lamp').click()
    await page.getByLabel('Lightweight graphics').check()
    await page.locator('.lamp').click()
    await page.locator('#cauldron').press('Enter')
    await neutralCauldron(page)
    await page.getByRole('button', { name: 'Look around' }).click()
    await page.getByRole('button', { name: 'Return to cauldron' }).click()
    await neutralCauldron(page)
    await page.locator('#bottle-1').click()
    assert.equal(await page.getByText('Skip writing').count(),0)
    assert(await page.locator('video').evaluate(v=>v.paused))
  } finally {await page.close()}
}
async function fallbackJourneys(browser,url) {
  const page=await browser.newPage({reducedMotion:'reduce'})
  page.on('pageerror',e=>errors.push(String(e)))
  try {
    await page.addInitScript(()=>{
      const original=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(kind,...args){
        if(kind.startsWith('webgl'))return null
        return original.call(this,kind,...args)
      }
      HTMLMediaElement.prototype.play=()=>Promise.reject(new DOMException('blocked','NotAllowedError'))
    })
    await page.goto(url+'#cauldron')
    await neutralCauldron(page, false)
    await page.locator('#bottle-6').click()
    await visible(page.getByRole('dialog', { name: 'NINTH' }))
    assert.equal(new URL(page.url()).hash, '#ninth')
    await page.keyboard.press('Escape')
    await neutralCauldron(page, false)
    await page.keyboard.press('Escape')
    await focused(page,'cauldron')
    await visible(page.getByText('Retry 3D'))
    for (const width of widths){
      await page.setViewportSize({width,height:width===320?568:844})
      await layout(page)
      await page.locator('#bottle-6').click()
      const dialog=page.getByRole('dialog',{name:'NINTH'})
      await visible(dialog)
      await layout(page)
      assert.doesNotMatch(await dialog.innerText(),/\b(bet|betting|wager|odds|sportsbook|gambling)\b/i)
      assert.equal(await page.getByText('Skip writing').count(),0)
      await page.keyboard.press('Shift+Tab')
      assert(await dialog.evaluate(d=>d.contains(document.activeElement)))
      await page.getByLabel('Play film').click()
      await visible(page.getByText('Press Play to start the film.'))
      await page.keyboard.press('Escape')
      await focused(page,'bottle-6')
    }
    for(const id of ['about','experience','cv','contact']) {
      await page.locator('#fallback-book').click()
      await page.locator('#read-'+id).click()
      await visible(page.getByRole('dialog'))
      await page.keyboard.press('Escape')
      await focused(page,'read-'+id)
      await page.keyboard.press('Escape')
      await focused(page,'fallback-book')
    }
    await page.route('**/films/movn.mp4',r=>r.abort())
    await page.goto(url+'#movn')
    await visible(page.getByText('Film unavailable.',{exact:false}))
    await visible(page.getByText('Visit Movn',{exact:false}))
  } finally {await page.close()}
}


async function stalledModuleJourney(browser, url) {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  let requests = 0
  let release
  const held = new Promise(resolve => { release = resolve })
  try {
    await page.route(/\/(?:assets\/scene-[^/]+\.js|cavern\/scene\.ts)(?:\?.*)?$/, async route => {
      if (++requests === 1) await held
      await route.continue()
    })
    await page.goto(url + '#explore', { waitUntil: 'domcontentloaded' })
    const retry = page.getByRole('button', { name: 'Retry 3D' })
    await visible(retry)
    assert.equal(requests, 1)
    await retry.click()
    // Keep the original import unresolved until a separate request renders.
    await page.locator('.scene-host[data-scene-state="ready"] canvas').waitFor({ timeout: 10000 })
    assert.equal(requests, 2)
    assert.equal(new URL(page.url()).hash, '#explore')
    release()
    await sceneReady(page)
    assert.equal(await page.locator('.scene-host canvas').count(), 1)
  } finally {
    release()
    await page.close()
  }
}

async function retryJourney(browser, url) {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  try {
    const failExport = route => route.abort()
    await page.route(/\/spring(?:-phone)?(?:\.glb)?(?:-[\w-]+)?\.(?:glb|gz)(?:\?.*)?$/, failExport)
    await page.goto(url)
    await visible(page.getByRole('button', { name: 'Retry 3D' }))
    await page.unroute(/\/spring(?:-phone)?(?:\.glb)?(?:-[\w-]+)?\.(?:glb|gz)(?:\?.*)?$/, failExport)
    await page.getByRole('button', { name: 'Retry 3D' }).click()
    await sceneReady(page)
    assert.equal(await page.locator('.scene-host canvas').count(), 1)
  } finally {
    await page.close()
  }
}

async function directJourney(browser,url) {
  const page = await browser.newPage({reducedMotion:'reduce'})
  page.on('pageerror',e=>errors.push(String(e)))
  try {
    let pending
    await page.route('**/films/shoptr.mp4',route=>{pending=route},{times:1})
    await page.goto(url+'#shoptr',{waitUntil:'domcontentloaded'})
    await visible(page.getByRole('button',{name:'Retry film'}))
    assert(pending)
    await page.getByRole('button',{name:'Retry film'}).click()
    await pending.abort().catch(()=>{})
    await visible(page.locator('canvas[data-camera=brew][data-film="1"]'))
    await hidden(page.getByRole('button',{name:'Retry film'}))
    assert(await page.locator('video').evaluate(v=>v.paused))
    // Check actual composited pixels. The media element can be ready while the GPU still shows black.
    const bounds = await page.locator('#pool-frame').boundingBox()
    const clip = {x:bounds.x+bounds.width/2-32,y:bounds.y+bounds.height/2-24,width:64,height:48}
    const data = await page.screenshot({clip})
    const bright = await page.evaluate(async encoded=>{
      const image = new Image()
      image.src='data:image/png;base64,'+encoded
      await image.decode()
      const ctx=document.createElement('canvas').getContext('2d')
      ctx.drawImage(image,0,0)
      return ctx.getImageData(0,0,64,48).data.filter((v,i)=>i%4!==3 && v>40).length
    },data.toString('base64'))
    assert(bright>60,'Paused ShopTR frame missing from liquid')
    if (await page.evaluate(()=>document.fullscreenEnabled)) {
      await page.getByRole('button',{name:'View film fullscreen'}).click()
      await page.waitForFunction(()=>document.fullscreenElement?.tagName==='VIDEO')
      await page.keyboard.press('Escape')
      await page.waitForFunction(()=>!document.fullscreenElement)
      assert(await page.getByRole('dialog').isVisible(),'First Escape must only exit fullscreen')
    }
    await page.keyboard.press('Escape')
    await focused(page,'cauldron')
    const stop = n=>visible(page.locator('canvas[data-camera="room"][data-stop="'+n+'"]'))
    await stop(4)
    await page.keyboard.press('ArrowDown')
    await stop(5)
    await page.keyboard.press('ArrowDown')
    await page.waitForTimeout(150)
    await stop(5)
    for(let i=4;i>=0;i--) {
      await page.keyboard.press('ArrowUp')
      await stop(i)
    }
    await page.mouse.wheel(0,-200)
    await page.waitForTimeout(150)
    await stop(0)
  } finally {await page.close()}
}

async function run() {
  let server
  let browser
  let url = process.env.CAVERN_TEST_URL
  try {
    if (evidence) await fs.mkdir(evidence, { recursive: true })
    if (!url) {
      const { createServer } = await import('vite')
      server = await createServer({ root, server: { host: '127.0.0.1', port: 0, open: false } })
      await server.listen()
      url = `http://127.0.0.1:${server.httpServer.address().port}/`
    }
    browser = await chromium.launch(process.env.CAVERN_BROWSER_CHANNEL
      ? { channel: process.env.CAVERN_BROWSER_CHANNEL, args: ['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist'] } : {})
    url = require('./cavern-test-helpers.cjs').cavernUrl(url)
    await directJourney(browser, url)
    await mainJourneys(browser, url, false)
    await mainJourneys(browser, url, true)
    await fallbackJourneys(browser, url)
    await retryJourney(browser, url)
    await stalledModuleJourney(browser, url)
    assert.deepEqual(errors, [], 'Unexpected page errors')
    const results = {
      machine: process.env.CAVERN_TEST_HARDWARE ?? os.hostname(),
      cpu: os.cpus()[0]?.model, ramBytes: os.totalmem(), platform: os.platform(),
      browser: browser.version(), readings,
    }
    if (evidence) await fs.writeFile(path.join(evidence, 'performance.json'), JSON.stringify(results, null, 2))
    console.log(JSON.stringify(results, null, 2))
    console.log('Ink Cavern journey checks passed')
  } finally {
    await browser?.close()
    await server?.close()
  }
}

run().catch(error => {
  console.error(error)
  process.exitCode = 1
})
