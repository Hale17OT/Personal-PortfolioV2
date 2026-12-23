const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const dir=process.env.CAVERN_EVIDENCE_DIR
async function run(){
  const browser=await chromium.launch({channel:process.env.CAVERN_BROWSER_CHANNEL,args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist']})
  try {
    if(dir) await fs.mkdir(dir,{recursive:true})
    for(const [width,height] of [[1440,900],[390,844],[320,568]]){
      const page=await browser.newPage({viewport:{width,height},hasTouch:width<500})
      const shot=async name=>{if(dir) await page.screenshot({path:dir+'/'+width+'-'+name+'.jpg',quality:92})}
      await page.goto(require('./cavern-test-helpers.cjs').cavernUrl(process.env.CAVERN_TEST_URL||'http://127.0.0.1:5197/'))
      await page.locator('canvas[data-camera=room]').waitFor()
      await page.evaluate(()=>document.fonts.ready)
      await shot('front')
      await page.locator('#flask-0').press('Enter')
      const pen=page.locator('.quill')
      await pen.locator('i').waitFor()
      const start=Date.now()
      const pose=()=>pen.evaluate(el=>el.style.transform)
      await page.waitForTimeout(1200)
      const first=await pose()
      await page.waitForTimeout(2200)
      assert.notEqual(first,await pose(),'Quill should still be writing after three seconds')
      await shot('ink')
      const close=page.getByRole('button',{name:'Close',exact:true})
      await close.waitFor()
      assert(await close.evaluate(el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}))
      if(width===1440){
        await pen.waitFor({state:'detached',timeout:18000})
        console.log('Movn duration',Date.now()-start)
      }else await page.getByRole('button',{name:'Skip writing'}).click()
      await shot('read')
      await close.click()
      await page.locator('canvas[data-camera=room]').waitFor()
      await page.getByRole('button',{name:'View Hidden spring',exact:true}).click()
      await page.locator('canvas[data-camera=room][data-stop="3"]').waitFor()
      await shot('spring')
      await page.waitForTimeout(900)
      await shot('cascade')
      console.log(width,'passed')
      await page.close()
    }
  } finally {await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
