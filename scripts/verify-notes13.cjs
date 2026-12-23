const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const path = require('node:path')
const out = process.env.CAVERN_EVIDENCE_DIR || 'output/notes13/after'
const ids = [
  'movn',
  'shoptr',
  'checklist-app',
  'power-platform',
  'folder-icon-generator',
  'power-canvas',
  'ninth',
  'cv',
  'experience',
  'about',
  'contact',
]
const stops = ['grotto', 'desk', 'arch', 'spring', 'workshop', 'grimoire']
const homes = [1, 0, 4, 2, 2, 1, 3, 1, 1]
const sizes = [
  [1440, 900],
  [1024, 768],
  [768, 1024],
  [390, 844],
  [320, 568],
  [568, 320],
]
const urlHash = (p, hash) => p.waitForFunction((h) => location.hash === h, hash)
const room = (p, i) => p.locator('canvas[data-camera=room][data-stop="' + i + '"]').waitFor()
const key = (i) => (i === 0 ? 'house' : 'relic' + i)
const coords = (p, k) => p.locator('.scene-host canvas').evaluate((el, k) => JSON.parse(el.dataset[k]), k)
const metrics = (p) => p.locator('.scene-host').evaluate((el) => JSON.parse(el.dataset.metrics))
const focused = (p, id) => p.waitForFunction((id) => document.activeElement?.id === id, id)
const fit = async (p) =>
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
    'Page overflow',
  )
async function point(p, k, offset = 0) {
  const [x, y] = await coords(p, k)
  const blocker = await p.evaluate(
    ([x, y]) => {
      const el = document.elementFromPoint(x, y)
      return el === document.querySelector('.scene-host canvas')
        ? null
        : el?.outerHTML.slice(0, 100) || 'outside viewport'
    },
    [x + offset, y],
  )
  assert.equal(blocker, null, k + ' at ' + [x + offset, y] + ' blocked by ' + blocker)
  return [x + offset, y]
}
async function tag(p) {
  await p.locator('.relic-tag:not([hidden])').waitFor()
  const issue = await p.evaluate(() => {
    const tags = document.querySelectorAll('.relic-tag:not([hidden])')
    if (tags.length !== 1) return 'Concurrent labels'
    const r = tags[0].getBoundingClientRect()
    if (r.x < 0 || r.y < 0 || r.right > innerWidth || r.bottom > innerHeight)
      return 'Clipped ' + tags[0].textContent
    for (const el of document.querySelectorAll('.identity,.tools,.bearings,.plate')) {
      const b = el.getBoundingClientRect()
      if (b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top)
        return 'Overlaps ' + el.className
    }
    return ''
  })
  assert.equal(issue, '')
}
async function visit(p, i) {
  await p.locator('#stop-' + i).click()
  await room(p, i)
}
async function reader(p, mobile, shot) {
  const cached = () => p.locator('.reader[data-cached=true]').waitFor()
  const next = mobile ? 'movn' : 'shoptr'
  await cached()
  await shot('index')
  assert.equal(await p.locator('.book-page:not([inert])').count(), mobile ? 1 : 2)
  assert.equal(await p.locator('.book-page[data-id=contents] ol a').count(), 12)
  const spread = await p.locator('.spread').boundingBox()
  const { x, y, width: w, height: h } = spread
  assert(
    Math.abs(x * 2 + w - p.viewportSize().width) < 1 && Math.abs(y * 2 + h - p.viewportSize().height) < 1,
    'Page misaligned',
  )
  async function drag(from, to, save) {
    await cached()
    // Start on the fore edge outside links and the corner shortcut.
    await p.mouse.move(x + w * from, y + h * 0.58)
    await p.mouse.down()
    await p.mouse.move(x + w * to, y + h * 0.56, { steps: 12 })
    await p.waitForFunction(
      (target) => Math.abs(Number(document.querySelector('.scene-host canvas').dataset.curl) - target) < 0.025,
      Math.abs(to - from),
    )
    if (save) await shot(save)
    await p.waitForTimeout(150)
    await p.mouse.up()
    await p.waitForFunction(
      () =>
        !document.querySelector('.turning') &&
        document.querySelector('.scene-host canvas').dataset.curl === '0',
    )
  }
  await drag(0.99, 0.57, 'mid-turn')
  assert.equal(new URL(p.url()).hash, '#grimoire')
  await drag(0.99, 0.24)
  await urlHash(p, '#grimoire/' + next)
  await drag(0.02, 0.78, 'reverse')
  await urlHash(p, '#grimoire')
  await p.keyboard.press('ArrowRight')
  await urlHash(p, '#grimoire/' + next)
  await p.locator('.previous').click()
  await urlHash(p, '#grimoire')
  await p.mouse.move(x + w * 0.85, y + h * 0.7)
  await p.mouse.wheel(180, 0)
  await urlHash(p, '#grimoire/' + next)
  await p.locator('.silk').click()
  await urlHash(p, '#grimoire')
  if (mobile) {
    const cdp = await p.context().newCDPSession(p)
    const send = (type, x) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y: y + h * 0.54 }] : [] })
    await send('touchStart', x + w * 0.98)
    await send('touchMove', x + w * 0.76)
    await send('touchMove', x + w * 0.25)
    await send('touchEnd')
    await urlHash(p, '#grimoire/movn')
    await p.locator('.silk').click()
    await urlHash(p, '#grimoire')
  }
  for (const id of ids) {
    await p.locator('ol a[href="#grimoire/' + id + '"]').click()
    await urlHash(p, '#grimoire/' + id)
    await p.locator('.book-page[data-id="' + id + '"]:not([inert]) h2').waitFor()
    if (id === 'ninth' || id === 'power-canvas') {
      assert.equal(await p.locator('[data-id="' + id + '"] dt:text-is("Status") + dd').textContent(), 'In development')
      await cached()
      await shot('book-' + id)
      if(id==='ninth') await drag(.99,.66,'status-turn')
    }
    if (id === 'ninth')
      assert.doesNotMatch(
        await p.locator('[data-id=ninth]').innerText(),
        /\b(bet|betting|wager|odds|sportsbook|gambling)\b/i,
      )
    if (id !== 'contact') await p.locator('.silk').click()
  }
  await p.locator('#read-contact').click()
  await p.locator('.parchment').waitFor()
  await p.keyboard.press('Escape')
  await urlHash(p, '#grimoire/contact')
  await cached()
  await focused(p, 'read-contact')
  await p.locator('.silk').click()
  await p.locator('ol a[href="#grimoire/ninth"]').click()
  await p.locator('#fetch-ninth').click()
  await urlHash(p, '#relic/ninth')
  await p.getByText('Watch in the cauldron').click()
  await urlHash(p, '#ninth')
  await p.goBack()
  await urlHash(p, '#relic/ninth')
  await p.goBack()
  await urlHash(p, '#grimoire/ninth')
  await cached()
  await focused(p, 'fetch-ninth')
  await p.goForward()
  await urlHash(p, '#relic/ninth')
  await p.keyboard.press('Escape')
  await cached()
  await p.locator('#pour-ninth').click()
  await urlHash(p, '#ninth')
  await p.keyboard.press('Escape')
  await cached()
  await focused(p, 'pour-ninth')
  await p.getByText('Close book', { exact: true }).click()
  await room(p, 5)
  await focused(p, 'grimoire')
}
async function cavern(browser, url, mobile) {
  const viewport = mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }
  const name = mobile ? 'mobile' : 'desktop'
  const p = await browser.newPage({
    viewport,
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: mobile ? 2 : 1,
  })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(12000)
  const shot = (k) => p.screenshot({ path: path.join(out, name + '-' + k + '.png') })
  const tap = async (k, offset) =>
    mobile ? p.touchscreen.tap(...(await point(p, k, offset))) : p.mouse.click(...(await point(p, k, offset)))
  try {
    await p.goto(url)
    await p.locator('canvas[data-camera=room]').waitFor({ timeout: 60000 })
    await fit(p)
    assert.equal(await p.locator('.text-index,.masthead nav,.prominent,.recenter,.compass').count(), 0)
    assert.equal(await p.locator('.marks button').count(), 6)
    assert(
      await p
        .locator('.marks button')
        .evaluateAll((els) => els.every((el) => el.offsetWidth >= 44 && el.offsetHeight >= 44)),
    )
    await tag(p)
    await shot('grotto-tag')
    const firstTag = await p.locator('.relic-tag').textContent()
    await p.waitForFunction(first=>document.querySelector('.relic-tag:not([hidden])')?.textContent &&
      document.querySelector('.relic-tag').textContent!==first,firstTag)
    await p.waitForFunction(
      () => JSON.parse(document.querySelector('.scene-host').dataset.metrics).samples === 180,
    )
    const result = await metrics(p)
    console.log(name, 'warm', result.gpu, result.frameP95Ms, 'ms', result.drawCalls, 'draws')
    await p.locator('.lamp').click()
    await p.keyboard.press('Escape')
    await p.evaluate(() => document.activeElement.blur())
    await p.waitForTimeout(450)
    await shot('grotto')
    await p.locator('.lamp').click()
    await p.locator('.plate').waitFor()
    assert.equal(await p.locator('.relic-tag:not([hidden])').count(), 0)
    await p.getByLabel('Sound', { exact: true }).click()
    await shot('settings')
    await p.keyboard.press('Escape')
    assert(await p.locator('.lamp').evaluate((el) => el === document.activeElement))
    await p.locator('.lamp').click()
    await p.mouse.click(8, 135)
    assert.equal(await p.locator('.plate').count(), 0)
    await p.evaluate(() => document.activeElement.blur())
    for (let i = 0; i < 10; i++) await p.keyboard.press('ArrowRight')
    await p.locator('canvas[data-heading="150"]').waitFor()
    await shot('turn150')
    assert.equal(await p.locator('main').evaluate((el) => el.scrollLeft), 0, 'Lamp shifted the scene')
    await p.locator('.stop').click()
    await p.locator('canvas[data-heading="0"]').waitFor()
    for (let i = 1; i <= 5; i++) {
      await visit(p, i)
      const target = ['', 'relic5', 'relic4', 'relic6', 'relic1', 'grimoire'][i]
      await tag(p)
      await p.mouse.move(...(await point(p, target)))
      await tag(p)
      await shot(stops[i] + '-tag')
      await p.locator('.stop').hover()
      await p.locator('.relic-tag:not([hidden])').waitFor({state:'hidden'})
      await p.waitForTimeout(450)
      await shot(stops[i])
      if (i === 1) {
        // Cover a full broom pass while the brush is seated beside the moving quill.
        const start = (await metrics(p)).ambientTime
        for (let step = 1; step <= 4; step++) {
          await p.waitForFunction(
            (t) => JSON.parse(document.querySelector('.scene-host').dataset.metrics).ambientTime >= t,
            start + 3 * step,
          )
          await shot('flight-' + step)
        }
      }
    }
    assert(await p.locator('.bearings p').evaluate((el) => getComputedStyle(el).opacity === '0'))
    await visit(p, 0)
    await p.waitForTimeout(650)
    assert.equal(await p.locator('.relic-tag:not([hidden])').count(),0,'Repeated introduction')
    await visit(p, 5)
    await tap('grimoire')
    await reader(p, mobile, shot)
    const peak = (await metrics(p)).peakCalls
    console.log(name, 'peak across travel, book and inspection', peak)
    await p.locator('.lamp').click()
    await p.getByLabel('Reduce motion', { exact: true }).click()
    await p.keyboard.press('Escape')
    for (let i = 0; i < 9; i++) {
      await visit(p, homes[i])
      await tap(key(i))
      await urlHash(p, i ? '#relic/' + ids[i] : '#house')
      await p.locator('canvas[data-camera=relic]').waitFor()
      await p.keyboard.press('Escape')
      await room(p, homes[i])
      await focused(p, i ? 'entry-' + i : 'house')
    }
    await visit(p, 1)
    await tap('relic5', mobile ? 18 : 9)
    await urlHash(p, '#relic/power-canvas')
    await p.keyboard.press('Escape')
    await visit(p, 5)
    await tap('grimoire')
    await p.locator('canvas[data-camera=book]').waitFor()
    await p.keyboard.press('ArrowRight')
    await urlHash(p, mobile ? '#grimoire/movn' : '#grimoire/shoptr')
    assert.equal(await p.locator('.turning').count(), 0)
    await p.reload()
    await p.locator('canvas[data-camera=book]').waitFor()
    await p.evaluate(() =>
      document
        .querySelector('.scene-host canvas')
        .getContext('webgl2')
        .getExtension('WEBGL_lose_context')
        .loseContext(),
    )
    await p.locator('.reader.plain').waitFor()
    assert.equal(await p.locator('.plain .book-page').count(), 13)
    assert.equal(await p.locator('.plain dd:text-is("In development")').count(),2)
    assert.deepEqual(errors, [])
    return { name, peak, p95: result.frameP95Ms, limit: mobile ? 15.62 : 15.73 }
  } catch (error) {
    console.error(
      name,
      p.url(),
      await p
        .locator('.scene-host canvas')
        .getAttribute('data-camera', { timeout: 500 })
        .catch(() => ''),
    )
    await shot('failure')
    throw error
  } finally {
    await p.close()
  }
}
async function layouts(browser, url) {
  const p = await browser.newPage({ reducedMotion: 'reduce' })
  try {
    await p.goto(url + '#grimoire/contact')
    for (const [width, height] of sizes) {
      await p.setViewportSize({ width, height })
      await p.locator('canvas[data-camera=book]').waitFor()
      await fit(p)
      if (width===568) {
        await p.waitForFunction(() => document.querySelector('.spread').offsetHeight < innerHeight)
        const spread = await p.locator('.spread').boundingBox()
        const ribbon = await p.locator('.silk').boundingBox()
        await p.screenshot({path:path.join(out,'landscape-568.png')})
        assert.equal(await p.locator('.book-page:not([inert])').count(),2,'N9 missing landscape page')
        assert(Math.abs(spread.x*2+spread.width-width)<1 && Math.abs(spread.y*2+spread.height-height)<1,
          'N9 off-centre spread')
        assert(ribbon.x>=spread.x && ribbon.x+ribbon.width<=spread.x+spread.width &&
          ribbon.y>=spread.y && ribbon.y+ribbon.height<=spread.y+spread.height,'N9 ribbon outside book')
      }
      await p.locator('#read-contact').scrollIntoViewIfNeeded()
      const r = await p.locator('#read-contact').boundingBox()
      assert(
        r.x >= 0 && r.x + r.width <= width && r.y >= 0 && r.y + r.height <= height,
        'Unreachable contact ' + width,
      )
    }
    await p.keyboard.press('Escape')
    await room(p, 5)
    await p.locator('.lamp').click()
    await p.getByLabel('Lightweight graphics').click()
    assert(await p.locator('.tools.dim.still').count())
    await p.keyboard.press('Escape')
    await p.locator('#entry-8').focus()
    await room(p, 1)
    await tag(p)
  } finally {
    await p.close()
  }
}
async function inventory(browser, url) {
  const p = await browser.newPage({ reducedMotion: 'reduce' })
  const { observeInventory, verifyInventoryIsolation } = require('./cavern-test-helpers.cjs')
  await observeInventory(p)
  try {
    const boring = new URL(url)
    boring.searchParams.set('mode', 'boring')
    await p.goto(boring.href + '#ninth')
    await p.locator('#ninth details[open]').waitFor()
    for (const [width, height] of sizes) {
      await p.setViewportSize({ width, height })
      await fit(p)
    }
    for (const id of ['top', 'projects', ...ids, 'hstack', 'education', 'expertise', 'services'])
      assert.equal(await p.locator('#' + id).count(), 1, id)
    assert.equal(await p.locator('#projects article').count(), 8)
    assert.match(await p.locator('a[download]').first().getAttribute('href'), /CV\.pdf$/)
    assert(await p.locator('#contact a[href^="mailto:"]').count())
    await p.keyboard.press('Tab')
    assert(await p.evaluate(() => document.activeElement.matches(':focus-visible')))
    for (const colorScheme of ['dark', 'light']) {
      await p.emulateMedia({ colorScheme })
      assert(
        await p.evaluate(() => {
          const cs = getComputedStyle(document.documentElement)
          const luminance = (key) =>
            cs
              .getPropertyValue(key)
              .trim()
              .slice(1)
              .match(/../g)
              .reduce((n, s, i) => {
                const v = parseInt(s, 16) / 255
                return (
                  n + [0.2126, 0.7152, 0.0722][i] * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
                )
              }, 0)
          const paper = luminance('--paper')
          return ['--ink', '--body', '--quiet', '--accent'].every((k) => {
            const text = luminance(k)
            return (Math.max(paper, text) + 0.05) / (Math.min(paper, text) + 0.05) >= 4.5
          })
        }),
        'Inventory palette contrast',
      )
    }
    await p.emulateMedia({ media: 'print' })
    assert.equal(await p.locator('.mouth:visible').count(), 0)
    await p.emulateMedia({ media: 'screen' })
    await verifyInventoryIsolation(p)
    await p.setViewportSize({ width: 1440, height: 900 })
    await p.goto(url + '#ninth')
    await p.locator('dialog .parchment-tools a').first().click()
    await p.waitForURL(/mode=boring#ninth/)
    await p.locator('#ninth details[open]').waitFor()
    await p.goBack()
    await urlHash(p, '#ninth')
    await p.locator('dialog .parchment-tools a').first().click()
    await p.waitForURL(/mode=boring#ninth/)
    await p.locator('.mouth').click()
    await p.waitForURL((href) => href.searchParams.get('mode') === 'cavern' && href.hash === '#ninth')
    await p.locator('dialog[open]').waitFor()
    assert.equal(await p.locator('body>canvas').count(), 0)
  } finally {
    await p.close()
  }
}
// Observe the real meshes in the production render, including intermediate frames.
function inspectScene() {
  window.__THREE_DEVTOOLS__ = new EventTarget()
  window.brushState = () => {
    const companions = roomProbe.scene.getObjectByName('Desk brush companions')
    return {
      position: brush.position.toArray(), rotation: brush.quaternion.toArray(),
      scale: brush.scale.x, visible: brush.visible,
      companions: companions.children.map(part => part.matrixWorld.toArray()),
    }
  }
  window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: renderer }) => {
    if (!renderer.isWebGLRenderer) return
    const render = renderer.render
    renderer.render = function (scene, camera) {
      if (scene.fog && camera.isPerspectiveCamera) {
        window.roomProbe = {scene, camera}
        window.bird ??= scene.getObjectByName('Relic 2')
        window.brush ??= scene.getObjectByName('Relic 5')
        if (window.brushFrames) window.brushFrames.push(brushState())
      }
      if (camera.isOrthographicCamera && scene.children.length === 4) window.turnScene = scene
      return render.apply(this, arguments)
    }
  })
}
// Compare every channel, including the naturally dark binding and grain.
function plainVerso() {
  const faces = turnScene.children.map(mesh => mesh.material.map.image)
  const back = faces[3]
  if (faces.slice(0,3).includes(back)) return false
  const blank = back.cloneNode()
  paperProbe.paper(blank, true)
  const pixels = c => c.getContext('2d').getImageData(0,0,c.width,c.height).data
  const expected = pixels(blank)
  return pixels(back).every((v,i) => v === expected[i])
}
function houseClearance() {
  const {scene,camera} = roomProbe
  const vertex = camera.position.clone()
  let top = Infinity, bottom = -Infinity
  scene.getObjectByName('House').traverseVisible(mesh => {
    if (!mesh.isMesh) return
    const positions = mesh.geometry.attributes.position
    for (let i=0;i<positions.count;i++) {
      vertex.fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld).project(camera)
      const y = (1 - vertex.y) * innerHeight / 2
      top = Math.min(top,y)
      bottom = Math.max(bottom,y)
    }
  })
  const label = document.querySelector('.relic-tag').getBoundingClientRect()
  return Math.max(top - label.bottom, label.top - bottom)
}
function relicDetails() {
  const relic = i => roomProbe.scene.getObjectByName('Relic ' + i)
  const byColor = (i,color) => relic(i).children.find(o => o.material?.color?.getHex() === color)
  const vertices = mesh => {
    const attr = mesh.geometry.attributes.position
    return Array.from({length:attr.count},(_,i) =>
      mesh.position.clone().fromBufferAttribute(attr,i).applyMatrix4(mesh.matrix))
  }
  // The upper face of the folded wing lies at z=.018 in its local plane.
  const wing = vertices(byColor(2,0xad7943)).filter(v => v.x > .22)
  const spar = wing.every(v => Math.abs(v.z*Math.cos(.63)-v.y*Math.sin(.63)-.018) < .007)
  const slabs = relic(3).children.filter(o => o.isGroup).map(group =>
    vertices(group.children[0]).map(v => v.applyMatrix4(group.matrix).x))
  const gaps = slabs.slice(1).map((xs,i) => Math.min(...xs) - Math.max(...slabs[i]))
  const tab = Math.max(...vertices(byColor(4,0x3f7770)).map(v => v.x))
  const pull = Math.min(...vertices(byColor(4,0xad7943)).map(v => v.x))
  // Six merged 10 by 8 spheres. Recover each centre from its two poles.
  const beads = vertices(byColor(6,0xe2b26b))
  const rock = vertices(relic(6).children.find(o => Array.isArray(o.material)))
  const seated = []
  for (let i=0;i<beads.length;i+=99) {
    const centre = beads[i].clone().lerp(beads[i+88],.5)
    let distance = Infinity
    for (let j=0;j<42;j+=3) {
      const a = rock[j], b = rock[j+1], c = rock[j+2]
      const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize()
      if ([[a,b],[b,c],[c,a]].some(([u,v]) =>
        v.clone().sub(u).cross(centre.clone().sub(u)).dot(normal) < -1e-7)) continue
      distance = Math.min(distance,Math.abs(centre.clone().sub(a).dot(normal)))
    }
    seated.push(distance)
  }
  return {spar:wing.length>0 && spar, gaps, tabGap:pull-tab, seated}
}
function roamTargets() {
  const items = [...document.querySelectorAll('.roam-tools > *')]
  const first = getComputedStyle(items[0])
  return items.length === 3 && items.every((item,i) => {
    const r = item.getBoundingClientRect(), s = getComputedStyle(item)
    return r.width >= 44 && r.height >= 44 && r.left >= 0 && r.right <= innerWidth &&
      s.font === first.font && s.padding === first.padding && (!i || parseFloat(s.borderLeftWidth)>0)
  })
}
function wingFaces() {
  let reversed = 0, checked = 0
  bird.traverseVisible(({ geometry: g }) => {
    if (!g) return
    const { position, normal } = g.attributes
    const vertex = (j) => g.index ? g.index.getX(j) : j
    const point = (j) => bird.position.clone().fromBufferAttribute(position, vertex(j))
    for (let i = 0; i < (g.index?.count ?? position.count); i += 3) {
      const a = point(i), b = point(i + 1), c = point(i + 2)
      if (Math.min(a.x, b.x, c.x) > -.2) continue
      const face = b.sub(a).cross(c.sub(a))
      if (face.lengthSq() < 1e-15) continue
      const n = a.fromBufferAttribute(normal, vertex(i))
      checked++
      if (face.normalize().dot(n) < -.9) reversed++
    }
  })
  return { checked, reversed }
}
function sameNumbers(a,b) {
  return a.length===b.length && a.every((value,i)=>Math.abs(value-b[i])<1e-7)
}
function sameCompanions(a,b) {
  return a.length===b.length && a.every((matrix,i)=>sameNumbers(matrix,b[i]))
}
function sameBrush(a,b) {
  return a && a.visible===b.visible && Math.abs(a.scale-b.scale)<1e-7 &&
    sameNumbers(a.position,b.position) && sameNumbers(a.rotation,b.rotation) &&
    sameCompanions(a.companions,b.companions)
}
async function reviewChecks(browser, url, mobile) {
  const name = mobile ? 'mobile' : 'desktop'
  const viewport = mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }
  const p = await browser.newPage({ viewport, hasTouch: mobile, isMobile: mobile, deviceScaleFactor: mobile ? 2 : 1 })
  const shot = (id) => p.screenshot({ path: path.join(out, name + '-' + id + '.png') })
  const tap = (x, y) => mobile ? p.touchscreen.tap(x, y) : p.mouse.click(x, y)
  const held = () => p.locator('canvas[data-camera=relic]').waitFor()
  const errors = []
  const check = (ok, message) => {
    if (!ok) {
      console.error(name, message)
      errors.push(message)
    }
  }
  const settings = async () => {
    await p.locator('.lamp').click()
    for (const label of ['Reduce motion', 'Lightweight graphics']) await p.getByLabel(label).click()
    await p.keyboard.press('Escape')
  }
  try {
    await p.addInitScript(inspectScene)
    await p.goto(url)
    await room(p, 0)
    await p.evaluate(() => document.fonts.ready)
    await p.locator('.lamp').click()
    await p.locator('.plate').waitFor()
    await tap(...await point(p, 'house'))
    await p.locator('.plate').waitFor({state:'hidden'})
    assert.equal(await p.locator('dialog[open]').count(), 0, 'Click through settings')
    await tap(...await point(p, 'house'))
    await urlHash(p, '#house')
    await p.keyboard.press('Escape')
    await room(p, 0)
    if (!mobile) await pourCaptions(p)
    const atRest = await p.evaluate(()=>brushState())
    assert.equal(atRest.scale,.6)
    assert.equal(atRest.companions.length,2)
    assert(atRest.visible)
    assert.equal(await p.evaluate(()=>roomProbe.scene.getObjectByName('Wet stroke')),undefined)
    await p.evaluate(()=>window.brushFrames=[])
    for (const stop of [1,2,3,4,5,0]) await visit(p,stop)
    await p.waitForTimeout(500)
    const steady = await p.evaluate(()=>window.brushFrames)
    const changedPose = steady.find(frame=>!sameBrush(frame,atRest))
    assert(steady.length>6 && !changedPose,
      'Brush pose changed across room stops or ambient frames. ' +
      JSON.stringify({samples:steady.length,expected:atRest,actual:changedPose}))
    for (const i of [2, 1, 7, 0, 3, 4, 5, 6, 8]) {
      await visit(p, homes[i])
      await p.evaluate(() => window.brushFrames = [])
      await tap(...await point(p, key(i)))
      await held()
      const hash = i ? '#relic/' + ids[i] : '#house'
      const frames = await p.evaluate(() => window.brushFrames)
      const settled = frames.at(-1)
      check(i === 5 ? settled.visible && settled.scale > 1.6 :
        frames.every(frame=>sameBrush(frame,atRest)),
        '1 brush hold during ' + ids[i] + ' at scale ' + settled.scale)
      check(frames.every(frame=>sameCompanions(frame.companions,atRest.companions)),
        '1 desk companions moved during ' + ids[i])
      if (i === 5) {
        const firstRise = frames.filter(frame=>frame.position[1] < atRest.position[1]+.09)
        check(firstRise.length>0 && firstRise.every(frame=>Math.abs(frame.position[0]-atRest.position[0])<.005 &&
          Math.abs(frame.position[2]-atRest.position[2])<.005 && Math.abs(frame.scale-atRest.scale)<.005),
          '1 brush grew or moved sideways inside the pot')
        check(await p.evaluate(()=>{
          const upright = brush.position.clone().set(0,-1,0).transformDirection(brush.matrixWorld)
          return upright.y>.85
        }), '1 brush bristles below handle in close-up')
      }
      if (i === 2) {
        const faces = await p.evaluate(wingFaces)
        console.log(name, 'left wing', faces)
        check(faces.checked > 0 && !faces.reversed, '2 reversed wing faces ' + faces.reversed)
      }
      const skip = p.getByRole('button', { name: 'Skip writing' })
      await skip.waitFor()
      const {x,y,width,height} = await skip.boundingBox()
      const twice = () => tap(x + width/2, y + height/2)
      await twice()
      await skip.waitFor({state:'hidden'})
      await twice()
      await p.waitForTimeout(300)
      await shot('inspect-' + ids[i])
      const unchanged = new URL(p.url()).hash === hash && !await p.locator('dialog.pouring,body>canvas').count()
      check(unchanged, '3 second Skip changed ' + hash + ' to ' + p.url())
      if (!unchanged) {
        await p.goto(url)
        await room(p, 0)
        continue
      }
      if (i === 2) {
        await p.getByRole('button', {name:'Look around'}).click()
        await room(p, homes[i])
        assert(sameBrush(await p.evaluate(()=>brushState()),atRest),'Brush moved while roaming')
        await p.getByRole('button', {name:'Return to scroll'}).click()
        await held()
        assert(sameBrush(await p.evaluate(()=>brushState()),atRest),'Brush moved when returning to the bird')
      }
      await p.evaluate(() => window.brushFrames = [])
      await p.keyboard.press('Escape')
      await room(p, homes[i])
      const back = await p.evaluate(() => window.brushFrames)
      check(sameBrush(back.at(-1),atRest) &&
        (i !== 5 || back.some(frame=>frame.scale>.6 && frame.scale<1.6)), '1 brush return ' + ids[i])
    }
    await p.goto(url)
    await room(p, 0)
    await settings()
    await p.locator('.tools.still.dim').waitFor()
    await p.locator('.boring').click()
    await p.waitForURL(/mode=boring/)
    await p.locator('.mouth').click()
    await p.waitForURL(u => u.searchParams.get('mode') === 'cavern')
    await room(p, 0)
    const classes = await p.locator('.tools').getAttribute('class')
    check(classes.includes('still') && classes.includes('dim'), '4 mode round trip resulted in ' + classes)
    await p.goBack()
    await p.waitForURL(/mode=boring/)
    await p.goForward()
    await room(p, 0)
    check(await p.locator('.tools.still.dim').count(), '4 preferences lost on Forward')
    await p.reload()
    await room(p, 0)
    check(await p.locator('.tools.still.dim').count(), '4 preferences lost on reload')
    await settings()
    await p.reload()
    await room(p, 0)
    check(!await p.locator('.tools.still,.tools.dim').count(), '4 preferences did not stay off')
    assert.deepEqual(errors, [])
  } finally { await p.close() }
}
async function focusChecks(browser, url) {
  const p = await browser.newPage({reducedMotion:'reduce',deviceScaleFactor:2,hasTouch:true})
  try {
    await p.addInitScript(inspectScene)
    await p.goto(url)
    await room(p, 0)
    await p.keyboard.press('Tab')
    for (const [width,height,i] of [[1024,768,2], [568,320,6], [568,320,7]]) {
      await p.setViewportSize({width,height})
      await p.locator('#entry-' + (i - 1)).focus()
      await p.keyboard.press('Tab')
      if (i === 2) {
        // The fox beside the purse comes before the next relic.
        await focused(p, 'fox')
        await p.keyboard.press('Tab')
      }
      await focused(p, 'entry-' + i)
      await room(p, homes[i])
      await tag(p)
      const label = await p.locator('#entry-' + i).textContent()
      assert.equal(await p.locator('.relic-tag').textContent(), label, 'Missing focus for ' + label)
      if (i===6) {
        const [x,y] = await coords(p,'relic6')
        const r = await p.locator('.relic-tag').boundingBox()
        assert(Math.hypot(r.x+r.width/2-x,r.y+r.height/2-y)<110,'N7 distant stone tag')
      }
      await p.screenshot({scale: width === 568 ? 'device' : 'css',
        path:path.join(out, 'notag-' + width + 'x' + height + '-entry-' + i + '.png')})
    }
    await p.setViewportSize({width:1440,height:900})
    await visit(p, 1)
    await p.mouse.move(...await point(p, 'relic3'))
    await tag(p)
    const tagBox = await p.locator('.relic-tag').boundingBox()
    assert.match(await p.locator('.relic-tag').textContent(), /Linked rune tiles/)
    const [left,top,right,bottom] = await p.evaluate(()=>{
      const {camera} = roomProbe, vertex = brush.position.clone()
      const bounds = [Infinity,Infinity,-Infinity,-Infinity]
      brush.traverseVisible(part=>{
        if (!part.isMesh || !part.material.colorWrite) return
        const positions=part.geometry.attributes.position
        for(let i=0;i<positions.count;i++) {
          vertex.fromBufferAttribute(positions,i).applyMatrix4(part.matrixWorld).project(camera)
          const x=(1+vertex.x)*innerWidth/2, y=(1-vertex.y)*innerHeight/2
          bounds[0]=Math.min(bounds[0],x)
          bounds[1]=Math.min(bounds[1],y)
          bounds[2]=Math.max(bounds[2],x)
          bounds[3]=Math.max(bounds[3],y)
        }
      })
      return bounds
    })
    assert(tagBox.x + tagBox.width < left || tagBox.x > right || tagBox.y + tagBox.height < top || tagBox.y > bottom,
      'Tiles tag covers the brush at Writing desk')
    await p.screenshot({scale:'css',path:path.join(out, 'desktop-tiles-tag.png')})
  } finally { await p.close() }
}

async function pourCaptions(p) {
  await visit(p, 4)
  await p.mouse.click(...await point(p, 'cauldron'))
  const caption = p.locator('.ingredient-caption')
  for (const [i, title] of ['Movn Platform', 'ShopTR'].entries()) {
    await p.locator('#ingredients.at-table').waitFor()
    await p.locator('#bottle-' + i).click()
    await p.locator('dialog.pouring').waitFor()
    await p.waitForTimeout(650)
    await p.screenshot({path:path.join(out, 'd-pour' + i + '.png')})
    assert.equal(await caption.textContent(), title, 'Tray moved during the pour')
    await p.locator('.parchment').waitFor()
    assert.equal(await caption.textContent(), title, 'Hover changed without a pointer move')
    await p.locator('#bottle-4').hover()
    assert.equal(await caption.textContent(), 'Folder Icon Generator', 'Hover did not resume')
    await p.keyboard.press('Escape')
    await urlHash(p, '#cauldron')
  }
  await p.keyboard.press('Escape')
  await room(p, 4)
}
async function regressions(browser, url, mobile) {
  const viewport = mobile ? {width:390,height:844} : {width:1440,height:900}
  const p = await browser.newPage({viewport, isMobile:mobile, hasTouch:mobile, deviceScaleFactor:mobile?2:1})
  const tap = (x,y) => mobile ? p.touchscreen.tap(x,y) : p.mouse.click(x,y)
  const errors = []
  function check(ok, message) {
    if (!ok) { console.error(viewport.width, message); errors.push(message) }
  }
  try {
    await p.addInitScript(inspectScene)
    await p.goto(url)
    await room(p, 0)
    await tag(p)
    if (!mobile) {
      assert.match(await p.locator('.relic-tag').innerText(), /Walking house/)
      const gap = await p.evaluate(houseClearance)
      check(gap > 0 && gap < 40, 'N7 house clearance ' + gap)
    }
    const details = await p.evaluate(relicDetails)
    console.log(viewport.width, 'relic geometry', details)
    check(details.spar, 'N5 detached spar')
    check(details.gaps.length===2 && details.gaps.every(gap=>gap>.018), 'N5 buried links')
    check(details.tabGap>0, 'N5 drawer tab crosses pull')
    check(details.seated.length===6 && details.seated.every(d=>d<.0001), 'N5 unseated beads')
    await visit(p,4)
    const labels = await p.locator('[data-object^=ingredient]').allTextContents()
    await p.evaluate(() => {
      window.seenTags = new Set()
      const root = document.querySelector('.scene-host')
      new MutationObserver(() => {
        const tag = root.querySelector('.relic-tag:not([hidden])')
        if (tag) seenTags.add(tag.textContent)
      }).observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']})
    })
    await p.waitForFunction(labels => labels.every(l=>seenTags.has(l)), labels, {timeout:23000})
      .catch(async () => check(false,'N1 missing arrivals ' + await p.evaluate(ls=>ls.filter(l=>!seenTags.has(l)),labels)))
    await p.emulateMedia({reducedMotion:'reduce'})
    await p.locator('.tools.still').waitFor()
    const targets = ids.slice(0,9).map((id,i)=>[key(i),homes[i],i?'#relic/'+id:'#house'])
    targets.push(['grimoire',5,'#grimoire'], ['cauldron',4,'#cauldron'],
      ...ids.slice(0,9).map((id,i)=>['ingredient'+i,4,(i<7?'#':'#brew/')+id]))
    for (const [id,stop,hash] of targets) {
      await visit(p,stop)
      const button = p.locator('[data-object="'+id+'"]')
      const name = id==='cauldron' ? 'Cauldron \u00b7 Projects' : id==='grimoire' ? 'Grimoire \u00b7 Contents' : await button.textContent()
      check(await p.getByRole('button',{name,exact:true}).and(button).count()===1, 'N6 accessible name '+name)
      await tap(...await point(p,id))
      await p.locator('dialog[open]').waitFor({timeout:2500})
      check(new URL(p.url()).hash===hash,'N1 '+id+' expected '+hash+' got '+p.url())
      if (id==='relic7') {
        await p.locator('canvas[data-camera=relic]').waitFor()
        const facing = await p.evaluate(() => {
          const {scene,camera} = roomProbe
          const folio = scene.getObjectByName('Relic 7')
          const normal = folio.position.clone().set(0,1,0).transformDirection(folio.matrixWorld)
          return normal.dot(camera.getWorldDirection(normal.clone()).negate())
        })
        check(facing>.9,'N4 folio cover alignment '+facing)
        console.log(viewport.width, 'folio cover alignment', facing)
      }
      if (new URL(p.url()).hash===hash && !['grimoire','cauldron'].includes(id))
        await p.getByRole('dialog').getByRole('heading',{name:name.split(' \u00b7 ')[1],exact:true}).waitFor()
      await p.keyboard.press('Escape')
      await room(p,stop)
    }
    console.log(viewport.width,'checked 20 home-stop destinations, names and nine bottle introductions')
    await p.emulateMedia({reducedMotion:'no-preference'})
    await p.locator('.tools.still').waitFor({state:'hidden'})
    await p.locator('#cauldron').press('Enter')
    await p.locator('#ingredients.at-table').waitFor()
    await p.locator('#bottle-0').press('Enter')
    await p.locator('dialog.pouring').waitFor()
    await p.keyboard.press('Tab')
    await focused(p,'bottle-1')
    await p.locator('.parchment').waitFor()
    await focused(p,'bottle-1')
    check(await p.locator('.ingredient-caption').textContent()==='ShopTR','R-C focus after pour')
    await p.keyboard.press('Escape')
    await urlHash(p,'#cauldron')
    await p.keyboard.press('Escape')
    await room(p,4)
    if (mobile) {
      const {outputFiles} = require('esbuild').buildSync({
        stdin:{contents:"export {paper} from './cavern/grimoire/paper'",resolveDir:process.cwd()},
        bundle:true, write:false, globalName:'paperProbe',
      })
      await p.addScriptTag({content:outputFiles[0].text})
      await visit(p,5)
      await tap(...await point(p,'grimoire'))
      const cached = () => p.locator('.reader[data-cached=true]').waitFor()
      await cached()
      for (const dir of [1,-1]) {
        const s = await p.locator('.spread').boundingBox()
        const start = s.x+s.width*(dir>0?.99:.01)
        await p.mouse.move(start,s.y+s.height*.5)
        await p.mouse.down()
        await p.mouse.move(start-dir*s.width*.63,s.y+s.height*.5,{steps:10})
        await p.waitForFunction(()=>Number(document.querySelector('.scene-host canvas').dataset.curl)>.6)
        check(await p.evaluate(plainVerso), 'N2 ink on reverse face, direction '+dir)
        await p.mouse.up()
        await urlHash(p,dir>0?'#grimoire/movn':'#grimoire')
        await cached()
      }
      // The table around the book turns pages too.
      for (const dir of [1,-1]) {
        const s = await p.locator('.spread').boundingBox()
        const y = dir>0 ? s.y+s.height+20 : s.y-20
        const from = s.x+s.width*(dir>0?.85:.15)
        assert(await p.evaluate(([x,y])=>!document.elementFromPoint(x,y).closest('.book-page'),[from,y]))
        await p.mouse.move(from,y)
        await p.mouse.down()
        await p.mouse.move(from-dir*s.width*.63,y,{steps:10})
        await p.mouse.up()
        await p.waitForTimeout(700)
        check(new URL(p.url()).hash===(dir>0?'#grimoire/movn':'#grimoire'),'N3 swipe beside the page, direction '+dir)
        await cached()
      }
      const cdp = await p.context().newCDPSession(p)
      async function swipe(link,dir) {
        await link.evaluate(el=>el.scrollIntoView({block:'center'}))
        await p.waitForTimeout(250)
        await cached()
        const r = await link.boundingBox()
        const x = r.x + r.width*(dir>0?.95:.05), y = r.y+r.height/2
        assert(await link.evaluate((el,[x,y])=>el.contains(document.elementFromPoint(x,y)),[x,y]))
        const send = (type,dx)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:dx==null?[]:[{x:x-dir*dx,y}]})
        await send('touchStart',0)
        await send('touchMove',28)
        await send('touchMove',Math.min(225,dir>0?x-5:385-x))
        await send('touchEnd')
        await p.waitForTimeout(700)
      }
      const contents = p.locator('ol a[href="#grimoire/ninth"]')
      // Portrait contents fit without scrolling. In landscape the links overflow.
      await p.setViewportSize({width:568,height:320})
      const scroll = p.locator('.book-page[data-id=contents]')
      await p.waitForFunction(()=> {
        const page = document.querySelector('.book-page[data-id=contents]')
        return page.scrollHeight > page.clientHeight && page.clientHeight < 300
      })
      await cached()
      const touch = await p.locator('ol a[href="#grimoire/checklist-app"]').boundingBox()
      for (const dy of [0,25,70,105]) {
        await cdp.send('Input.dispatchTouchEvent',{type:dy?'touchMove':'touchStart',
          touchPoints:[{x:touch.x+35,y:touch.y+20-dy}]})
      }
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      await p.waitForTimeout(400)
      check(await scroll.evaluate(el=>el.scrollTop>0) && new URL(p.url()).hash==='#grimoire',
        'N3 vertical scroll on contents link')
      await p.setViewportSize(viewport)
      await p.waitForFunction(()=>document.querySelector('.book-page[data-id=contents]').clientHeight>400)
      await cached()
      await swipe(contents,1)
      check(new URL(p.url()).hash==='#grimoire/movn','N3 swipe on contents link')
      if(new URL(p.url()).hash!=='#grimoire/movn') {
        if (new URL(p.url()).hash!=='#grimoire') await p.locator('.silk').click()
        await p.locator('ol a[href="#grimoire/movn"]').press('Enter')
        await urlHash(p,'#grimoire/movn')
      }
      await swipe(p.locator('#fetch-movn'),-1)
      check(new URL(p.url()).hash==='#grimoire','N3 reverse swipe on action link')
      if (new URL(p.url()).hash==='#grimoire') {
        await p.locator('ol a[href="#grimoire/movn"]').tap()
        await urlHash(p,'#grimoire/movn')
      }
      await p.keyboard.press('Escape')
      await room(p,5)
    }
    for (const pattern of ['near','far','edge','triple','natural']) {
      await visit(p,1)
      await tap(...await point(p,'house'))
      await p.locator('canvas[data-camera=relic]').waitFor()
      const skip = p.getByRole('button',{name:'Skip writing'})
      const r = await skip.boundingBox()
      const x = r.x+r.width/2, y = r.y+r.height/2
      const offset = pattern==='far' ? 20 : pattern==='edge' ? (mobile ? 21 : 18) : 0
      const controls = p.locator('.parchment-tools > :not(.skip-writing)')
      const hitBoxes = () => controls.evaluateAll(items => items.map(el => {
        const {left,top,width,height} = el.getBoundingClientRect()
        return [left,top,width,height]
      }))
      const before = await hitBoxes()
      const close = p.locator('.parchment').getByRole('button',{name:'Close',exact:true})
      const cord = await close.boundingBox()
      check(cord && cord.width >= 44 && cord.height >= 44,'R-A missing Close target')
      if (pattern!=='natural') await tap(x-offset,y)
      await skip.waitFor({state:'hidden',timeout:20000})
      check(JSON.stringify(before)===JSON.stringify(await hitBoxes()),'R-A toolbar moved on '+pattern)
      check(JSON.stringify(cord)===JSON.stringify(await close.boundingBox()),'R-A Close moved on '+pattern)
      if (!mobile) check(new Set((await hitBoxes()).map(([,top,,h])=>Math.round(top+h/2))).size===1,'R-A toolbar wrapped')
      await tap(pattern==='near'?x+4:x+offset,y)
      if (pattern==='triple') { await p.waitForTimeout(130); await tap(x,y) }
      await p.waitForTimeout(300)
      const held = new URL(p.url()).hash==='#house' && await p.locator('dialog .parchment:visible').count()===1 &&
        !await p.locator('body>canvas').count()
      check(held,'R-A '+pattern+' press left the scroll '+p.url())
      if (!held) { await p.goto(url); await room(p,0) }
      else {
        if (pattern==='near') {
          await p.getByRole('button',{name:'Look around'}).click()
          await room(p,1)
          check(await p.evaluate(roamTargets),'N8 inconsistent roaming controls')
          await p.screenshot({path:path.join(out,'roam-'+viewport.width+'.png')})
          await p.getByRole('button',{name:'Return to scroll'}).click()
          await p.locator('canvas[data-camera=relic]').waitFor()
        }
        await p.keyboard.press('Escape')
        await room(p,1)
      }
    }
    await p.locator('.lamp').click()
    await p.locator('#stop-3').click()
    await p.locator('.plate').waitFor({state:'hidden'})
    await p.waitForTimeout(1100)
    check(await p.locator('canvas[data-stop="3"]').count(),'R-B stop press swallowed')
    await p.keyboard.press('ArrowRight')
    await p.locator('canvas[data-heading="15"]').waitFor()
    await p.locator('.lamp').click()
    await p.locator('.stop').click()
    await p.locator('.plate').waitFor({state:'hidden'})
    await p.waitForTimeout(900)
    check(await p.locator('canvas[data-heading="0"]').count(),'R-B recentre press swallowed')
    await p.locator('.lamp').click()
    await p.locator('.boring').click()
    await p.waitForURL(/mode=boring/,{timeout:3000}).catch(()=>check(false,'R-B mode press swallowed'))
    assert.deepEqual(errors,[])
  } finally { await p.close() }
}
async function main() {
  await fs.mkdir(out, { recursive: true })
  const url = require('./cavern-test-helpers.cjs').cavernUrl(process.env.CAVERN_TEST_URL || 'http://127.0.0.1:5197/')
  const browser = await chromium.launch({
    channel: process.env.CAVERN_BROWSER_CHANNEL || 'chrome',
    args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'],
  })
  try {
    for (const mobile of [true,false]) await regressions(browser,url,mobile)
    const results = []
    for (const mobile of [false, true]) results.push(await cavern(browser, url, mobile))
    await layouts(browser, url)
    await inventory(browser, url)
    await focusChecks(browser, url)
    for (const mobile of [false, true]) await reviewChecks(browser, url, mobile)
    for (const r of results) {
      assert(r.peak < 330, r.name + ' peak calls ' + r.peak)
      assert(r.p95 < r.limit, r.name + ' p95 ' + r.p95)
    }
    console.log('Notes 13 checks passed', results)
  } finally {
    await browser.close()
  }
}
main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
