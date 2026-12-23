const { chromium } = require('playwright')
const assert = require('node:assert/strict')

async function run() {
  const browser = await chromium.launch({ channel: process.env.CAVERN_BROWSER_CHANNEL, args: ['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist'] })
  try {
    for (const [width, height, deviceScaleFactor=1] of [[1440,900,1.5],[390,844,3],[320,568,2],[844,390,3],[1440,844], [1024,844], [768,844], [390,844], [320,568], [568,320], [844,390]]) {
      const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true, deviceScaleFactor })
      await page.goto(require('./cavern-test-helpers.cjs').cavernUrl(process.env.CAVERN_TEST_URL || 'http://127.0.0.1:5197/'))
      const canvas = page.locator('canvas[data-camera="room"]')
      await canvas.waitFor()
      const bounds = await canvas.boundingBox()
      assert.equal(bounds.width,width)
      assert.equal(bounds.height,height)
      console.log(width, height, deviceScaleFactor+'x')
      const touch = await page.context().newCDPSession(page)
      const start = { x: bounds.x + bounds.width * .55, y: bounds.y + bounds.height * .58 }
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] })
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...start, x: start.x + width * .25 }] })
      await page.waitForTimeout(280)
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await page.waitForTimeout(550)
      assert.equal(await page.getByRole('dialog').count(), 0)
      const heading = Number(await canvas.getAttribute('data-heading'))
      assert(heading>290 && heading<325, width+' horizontal swipe did not turn left')
      await page.getByRole('button',{name:/Face the front of/}).tap()
      await page.locator('canvas[data-camera=room][data-heading="0"]').waitFor({timeout:3000})
      for (const target of ['house', 'wayroot', 'cauldron']) {
        await canvas.waitFor()
        const [x, y] = JSON.parse(await canvas.getAttribute('data-' + target))
        const current = await canvas.boundingBox()
        const tap = { x: current.x + x, y: current.y + y }
        assert.ok(await canvas.evaluate((element, point) =>
          document.elementFromPoint(point.x, point.y) === element, tap), width + ' ' + target + ' intercepted')
        await page.touchscreen.tap(tap.x, tap.y)
        const name = target==='cauldron' ? 'Cauldron' : 'Movn Platform'
        await page.getByRole('dialog', { name }).waitFor({ timeout: 4000 })
        await page.locator('canvas[data-camera='+(target==='house'?'relic':'brew')+']').waitFor()
        if (target==='cauldron') {
          const ids = ['movn','shoptr','checklist-app','power-platform','folder-icon-generator','power-canvas','ninth']
          for (const i of [1,2,3,4,5,6,0]) {
            const bottle = page.locator('#bottle-'+i)
            const box = await bottle.boundingBox()
            assert(box && box.width>=24 && box.height>=24, width+' undersized bottle '+i)
            const x = box.x+box.width/2, y = box.y+box.height*.6
            assert(await bottle.evaluate((button,[x,y])=>button.contains(document.elementFromPoint(x,y)),[x,y]),
              width+' bottle '+i+' intercepted')
            await page.touchscreen.tap(x,y)
            await page.waitForFunction(id=>{
              const v=document.querySelector('video')
              return location.hash==='#'+id && v.currentSrc.endsWith('/'+id+'.mp4') && v.readyState>=2
            },ids[i],{timeout:6500})
            assert.equal(await bottle.getAttribute('aria-pressed'),'true')
            assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
          }
          console.log(width,'seven project bottles passed')
        }
        await page.keyboard.press('Escape')
        if (target==='cauldron') {
          await page.getByRole('dialog',{name:'Cauldron'}).waitFor()
          await page.keyboard.press('Escape')
        }
        await page.getByRole('dialog').waitFor({ state: 'hidden' })
        console.log(width, target, 'passed')
      }
      if (width===844) {
        await canvas.waitFor()
        await page.getByRole('button',{name:'View Writing desk'}).click()
        await page.locator('canvas[data-camera=room][data-stop="1"]').waitFor()
        const [x,y]=JSON.parse(await canvas.getAttribute('data-house'))
        assert.equal(await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.tagName,[x,y]),'CANVAS')
        await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
        await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-100}]})
        await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
        await page.locator('canvas[data-camera=room][data-stop="2"]').waitFor({timeout:4500})
        assert.equal(await page.getByRole('dialog').count(),0)
        console.log('Landscape swipe on Walking house passed')
      }
      await page.close()
    }
  } finally {
    await browser.close()
  }
}

run().catch(error => { console.error(error); process.exitCode = 1 })
