const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const root = process.env.CAVERN_TEST_URL || 'http://127.0.0.1:5197/'
const out = process.env.CAVERN_EVIDENCE_DIR
async function run() {
  const browser = await chromium.launch({channel:process.env.CAVERN_BROWSER_CHANNEL,args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist']})
  try {
    const page = await browser.newPage({viewport:{width:1280,height:800}, reducedMotion:'reduce'})
    const errors = []
    page.on('pageerror', e=>errors.push(e.message))
    if (out) await fs.mkdir(out,{recursive:true})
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
  } finally { await browser.close() }
}
run().catch(e=>{ console.error(e); process.exitCode=1 })
