const assert = require('node:assert/strict')
const { chromium } = require('playwright')

const rows = [
  ['movn','Movn Platform','Writing desk'],
  ['shoptr','ShopTR','Grotto'],
  ['checklist-app','Safety Checklist','Workshop'],
  ['power-platform','Power Platform Portfolio','Stone arch'],
  ['folder-icon-generator','Folder Icon Generator','Stone arch'],
  ['power-canvas','PowerCanvas','Writing desk'],
  ['ninth','NINTH','Hidden spring'],
  ['cv','Curriculum vitae','Writing desk'],
  ['experience','Experience','Writing desk'],
]
const room = 'canvas[data-camera="room"]'
const law = /\b(bet|betting|wager|odds|sportsbook|gambling)\b/i
const inspectionHash = id => id==='movn' ? '#house' : `#relic/${id}`
const brewHash = (id,i) => i<7 ? `#${id}` : `#brew/${id}`
const dialog = page => page.getByRole('dialog')
const escape = page => page.keyboard.press('Escape')

async function hashIs(page,hash) {
  await page.waitForFunction(hash=>location.hash===hash,hash)
}

async function fit(page) {
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth), 'Horizontal overflow')
}

async function readDestination(page,i) {
  const [,name] = rows[i]
  await dialog(page).getByRole('heading',{name,exact:true}).waitFor()
  if (i===6) assert.doesNotMatch(await dialog(page).innerText(),law)
  if (i===7) assert.match(await dialog(page).getByRole('link',{name:'Download CV'}).getAttribute('href'),/Hallelujah-Abdissa-CV\.pdf$/)
  if (i===8) await dialog(page).getByRole('heading',{name:'Eaglepoint AI'}).waitFor()
  await fit(page)
}

async function roomRoutes(browser,url) {
  const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'})
  try {
    await page.goto(url)
    await page.locator(room).waitFor()
    for (const [i,[id,,stop]] of rows.entries()) {
      await page.getByRole('button',{name:`View ${stop}`,exact:true}).click()
      const canvas=page.locator(room)
      await canvas.waitFor()
      const key=i===0?'house':`relic${i}`
      await page.waitForFunction(key=>{
        const element=document.querySelector('canvas[data-camera="room"]')
        if (!element?.dataset[key]) return false
        const [x,y]=JSON.parse(element.dataset[key])
        return x>=0 && y>=0 && x<innerWidth && y<innerHeight && document.elementFromPoint(x,y)===element
      },key,{timeout:4500}).catch(async error=>{
        const point=await canvas.evaluate((c,key)=>{const [x,y]=JSON.parse(c.dataset[key]);return [x,y,document.elementFromPoint(x,y)?.outerHTML.slice(0,120)]},key)
        throw Error(id+' blocked at '+JSON.stringify(point),{cause:error})
      })
      const home=JSON.parse(await canvas.getAttribute(`data-${key}`))
      await page.mouse.click(...home)
      await hashIs(page,inspectionHash(id))
      await readDestination(page,i)
      const held=page.locator(`canvas[data-camera="relic"][data-relic="${i}"]`)
      await held.waitFor()
      await page.getByRole('button',{name:'Rotate right'}).press('Enter')
      await page.waitForFunction(()=>Number(document.querySelector('canvas').dataset.rotation.split(',')[0])>0)
      if (i===7) {
        await page.getByRole('button',{name:'Add to cauldron'}).click()
        await hashIs(page,'#brew/cv')
        await readDestination(page,7)
        await escape(page)
        await hashIs(page,inspectionHash(id))
      }
      await escape(page)
      await dialog(page).waitFor({state:'hidden'})
      await canvas.waitFor()
      const after=JSON.parse(await canvas.getAttribute(`data-${key}`))
      assert(Math.hypot(home[0]-after[0],home[1]-after[1])<2, `${id} did not return to its home`)
    }
  } finally { await page.close() }
}

async function tableRoutes(browser,url) {
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'})
  try {
    await page.goto(url+'#cauldron')
    await page.locator('canvas[data-camera="brew"]').waitFor()
    const tray=page.getByRole('group',{name:'Project ingredients'})
    await tray.waitFor()
    assert.equal(await tray.getByRole('button').count(),rows.length)
    for (const [i,[id]] of rows.entries()) {
      const bottle=page.locator(`#bottle-${i}`)
      const bounds=await bottle.boundingBox()
      assert(bounds && bounds.width>=24 && bounds.height>=24,`${id} bottle has an undersized tap target`)
      await bottle.tap()
      await hashIs(page,brewHash(id,i))
      await readDestination(page,i)
      assert.equal(await bottle.getAttribute('aria-pressed'),'true')
      if (i<7) {
        const video=dialog(page).locator('video')
        assert.match(await video.getAttribute('poster'),new RegExp(`/films/${id}\\.jpg$`))
        if (i===0) {
          await page.getByRole('button',{name:'English captions'}).click()
          await page.waitForFunction(()=>{
            const v=document.querySelector('video')
            return v?.readyState>=2 && v.textTracks[0]?.cues?.length
          })
          await video.evaluate(v=>{
            const cue=v.textTracks[0].cues[0]
            v.currentTime=(cue.startTime+cue.endTime)/2
          })
          await page.locator('.film-captions').waitFor()
          await page.getByRole('button',{name:'English captions'}).click()
        }
      } else {
        assert.equal(await dialog(page).locator('video').count(),0)
        await page.locator(`canvas[data-camera="brew"][data-project="${i}"][data-film="0"]`).waitFor()
      }
      await escape(page)
      await hashIs(page,'#cauldron')
      await page.getByRole('dialog',{name:'Cauldron'}).waitFor()
    }
  } finally { await page.close() }
}

async function motionAndCancellation(browser,url) {
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  try {
    await page.goto(url)
    await page.locator(room).waitFor()
    await page.locator('#entry-5').press('Enter')
    await page.locator('canvas[data-camera="moving"][data-relic="5"]').waitFor()
    await escape(page)
    await page.locator(room).waitFor()
    await page.locator('#entry-5').press('Enter')
    await page.locator('.writing-sheet--active .quill i').waitFor({state:'visible'})
    const skip=page.getByRole('button',{name:'Skip writing'})
    const tick=Date.now()
    assert(await skip.evaluate(el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}))
    await skip.click({timeout:1500})
    assert.match(await page.locator('.ink-copy').innerText(),/PowerCanvas/)
    assert(Date.now()-tick<1800)
    await page.locator('.writing-sheet--active').waitFor({state:'hidden'})
    await page.getByRole('button',{name:'Watch in the cauldron'}).click()
    await page.locator('canvas[data-pour="tip"]').waitFor()
    await page.goBack({waitUntil:'commit'})
    await hashIs(page,'#relic/power-canvas')
    await page.locator('canvas[data-camera="relic"][data-pour="idle"]').waitFor()
    assert.equal(await dialog(page).locator('video').count(),0)
  } finally { await page.close() }
}

async function fallbackRoutes(browser,url) {
  const page=await browser.newPage({viewport:{width:320,height:568},reducedMotion:'reduce'})
  try {
    await page.addInitScript(()=>{
      const original=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(type,...args) {
        return type.startsWith('webgl') ? null : original.call(this,type,...args)
      }
    })
    await page.goto(url)
    await page.getByRole('button',{name:'Retry 3D'}).waitFor()
    await page.locator('#fallback-book').click()
    for (const [i,[id]] of rows.entries()) {
      const entry=page.locator('#fetch-'+id)
      await entry.focus()
      await page.keyboard.press('Enter')
      await hashIs(page,inspectionHash(id))
      await readDestination(page,i)
      await page.keyboard.press('Shift+Tab')
      assert(await dialog(page).evaluate(el=>el.contains(document.activeElement)))
      await escape(page)
      await page.waitForFunction(id=>document.activeElement?.id===id,'fetch-'+id)
    }
    for (const [i,[id]] of rows.entries()) {
      await page.goto(url+inspectionHash(id))
      await page.reload()
      await readDestination(page,i)
      assert.equal(await page.getByRole('button',{name:'Skip writing'}).count(),0)
      await page.goto(url+brewHash(id,i))
      await page.reload()
      await readDestination(page,i)
    }
    await page.goto(url+'#contact')
    await page.getByRole('heading',{name:'Services'}).waitFor()
    await page.goto(url+'#about')
    await page.getByRole('heading',{name:'The maker’s creed', exact:true}).waitFor()
  } finally { await page.close() }
}

async function run() {
  let server,browser
  let url=process.env.CAVERN_TEST_URL
  try {
    if (!url) {
      const {createServer}=await import('vite')
      server=await createServer({server:{host:'127.0.0.1',port:0,open:false}})
      await server.listen()
      url=`http://127.0.0.1:${server.httpServer.address().port}/`
    }
    browser=await chromium.launch({channel:process.env.CAVERN_BROWSER_CHANNEL,args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist']})
    url = require('./cavern-test-helpers.cjs').cavernUrl(url)
    await roomRoutes(browser,url)
    await tableRoutes(browser,url)
    await motionAndCancellation(browser,url)
    await fallbackRoutes(browser,url)
    console.log('Phase 5 relic, cauldron, captions, routing and text journeys passed')
  } finally {
    await browser?.close()
    await server?.close()
  }
}

run().catch(error=>{console.error(error);process.exitCode=1})
