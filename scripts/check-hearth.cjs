const assert = require('node:assert/strict')
const { mkdir } = require('node:fs/promises')
const { join } = require('node:path')
const evidence = process.env.CAVERN_EVIDENCE_DIR || 'output/hearth'
const { chromium } = require('playwright')
const url = require('./cavern-test-helpers.cjs').cavernUrl(process.env.CAVERN_TEST_URL || 'http://127.0.0.1:5197/')
async function run(){
  await mkdir(evidence,{recursive:true})
  const browser = await chromium.launch({channel:process.env.CAVERN_BROWSER_CHANNEL,args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist']})
  try {
    const page = await browser.newPage({viewport:{width:1440,height:900},hasTouch:true})
    const errors = []
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{
      if(m.type()==='error' && /Shader Error|VALIDATE_STATUS/.test(m.text())) errors.push(m.text())
    })
    const camera = name => page.locator('canvas[data-camera="'+name+'"]').waitFor()
    const shot = async name => page.screenshot({path:join(evidence,name+'.jpg'),quality:90})
    const film = page.locator('video')
    await page.goto(url)
    await camera('room')
    assert.equal(await page.locator('#ingredients').count(),0)
    const pickPot=async()=>{
      const [x,y]=JSON.parse(await page.locator('canvas').getAttribute('data-cauldron'))
      await page.mouse.click(x,y)
    }
    await pickPot()
    await camera('brew')
    assert.equal(await film.count(),0)
    await page.locator('#bottle-0').click()
    await page.waitForFunction(()=>document.querySelector('video').currentTime>.2)
    await shot('hearth')
    // One scroll opens the room without also travelling to the desk.
    await page.mouse.move(410,300)
    await page.mouse.wheel(0,130)
    await camera('room')
    const canvas = page.locator('canvas')
    assert.equal(await canvas.getAttribute('data-stop'),'0')
    assert.equal(await canvas.getAttribute('data-film'),'1')
    const [x,y] = JSON.parse(await canvas.getAttribute('data-cauldron'))
    await page.mouse.click(x,y)
    await camera('brew')
    for(let i=0;i<7;i++){
      const bottle = page.locator('#bottle-'+i)
      await bottle.focus()
      await page.keyboard.press('Enter')
      await page.locator('#bottle-'+i+'[aria-pressed=true]').waitFor()
    }
    await page.waitForFunction(()=>document.querySelector('video').currentTime>.1)
    const before = await film.evaluate(v=>[v.currentSrc,v.currentTime])
    const box = await page.locator('#bottle-0').boundingBox()
    await page.mouse.move(box.x+box.width/2,box.y+box.height/2)
    await page.mouse.down()
    await page.mouse.move(box.x+390,box.y-90,{steps:12})
    await page.mouse.up()
    await camera('room')
    assert.equal(new URL(page.url()).hash,'#ninth')
    assert(Number(await page.locator('canvas').getAttribute('data-heading'))>0)
    await page.keyboard.press('ArrowDown')
    await page.locator('canvas[data-stop="1"][data-camera=room]').waitFor()
    assert.equal(await canvas.getAttribute('data-film'),'1')
    await page.getByText('Return to cauldron').click()
    await camera('brew')
    assert(await film.evaluate((v,[url,time])=>v.currentSrc===url && v.currentTime>time && !v.paused,before))
    await page.keyboard.press('Escape')
    await page.getByRole('dialog',{name:'Cauldron'}).waitFor()
    await page.keyboard.press('Escape')
    await camera('room')
    for(const [width,height] of [[1024,768],[768,1024],[390,844],[320,568],[568,320]]){
      await page.setViewportSize({width,height})
      await page.locator('#cauldron').press('Enter')
      await camera('brew')
      await page.locator('#bottle-6').click()
      await camera('brew')
      await page.waitForTimeout(300)
      await shot('hearth-'+width)
      const labels = await page.locator('#ingredients .bottle-name').evaluateAll(labels=>labels.map(el=>{
        const text = document.createRange()
        text.selectNodeContents(el.firstElementChild)
        const ink = text.getBoundingClientRect()
        const slip = el.getBoundingClientRect()
        return {name:el.textContent, fits:ink.left>=slip.left && ink.right<=slip.right && ink.top>=slip.top-2 && ink.bottom<=slip.bottom+2 && text.getClientRects().length<=3}
      }))
      assert.equal(labels.length,9)
      assert.deepEqual(labels.filter(l=>!l.fits),[],width+' label clipping')
      if(width===390){
        const touch = await page.context().newCDPSession(page)
        for(const [type,touchPoints] of [['touchStart',[{x:280,y:128}]],['touchMove',[{x:88,y:145}]],['touchEnd',[]]]){
          // Give the swipe a real duration, as in check-cavern-touch.cjs.
          if(type==='touchEnd') await page.waitForTimeout(280)
          await touch.send('Input.dispatchTouchEvent',{type,touchPoints})
        }
        await camera('room')
        await page.getByText('Return to cauldron').tap()
        await camera('brew')
        assert.equal(new URL(page.url()).hash,'#ninth')
      }
      await page.keyboard.press('Escape')
      await page.getByRole('dialog',{name:'Cauldron'}).waitFor()
      await page.keyboard.press('Escape')
      await camera('room')
    }
    assert.deepEqual(errors,[])
    console.log('Hearth keyboard selection, look around and film continuity passed')
  } finally {await browser.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1})
