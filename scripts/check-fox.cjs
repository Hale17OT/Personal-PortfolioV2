const assert = require('node:assert/strict')
const { readFile } = require('node:fs/promises')
const { gunzipSync } = require('node:zlib')
const { chromium } = require('playwright')
const { cavernUrl } = require('./cavern-test-helpers.cjs')

assert(process.env.CAVERN_TEST_URL, 'Set CAVERN_TEST_URL to the built cavern')
const url = cavernUrl(process.env.CAVERN_TEST_URL)
const foxAsset = /\/fox\.glb(?:-[\w-]+)?\.gz$/
const ready = page => page.locator('canvas[data-camera=room]').waitFor({ timeout: 60000 })
const phase = page => page.locator('canvas').getAttribute('data-fox-phase')
const seconds = page => page.locator('canvas').getAttribute('data-fox-seconds').then(Number)
const anchor = (page, id) => page.locator('canvas').getAttribute('data-' + id).then(JSON.parse)
const active = page => page.locator('#fox').getAttribute('aria-disabled')
async function reach(page, at) {
  await page.waitForFunction(t => Number(document.querySelector('canvas')?.dataset.foxSeconds) >= t, at,
    { timeout: 65000 })
}
async function inspect(page) {
  const dialog = page.locator('dialog')
  assert(await dialog.evaluate(el => el.open), 'Expected an open dialog')
  assert.equal(await page.locator('#fox').count(), 0)
}
async function open(page, id, camera) {
  await page.locator('#' + id).press('Enter')
  await page.locator('canvas[data-camera="' + camera + '"]').waitFor()
  await inspect(page)
}
async function close(page) {
  await page.keyboard.press('Escape')
  await ready(page)
}
async function observe(page) {
  await page.addInitScript(() => {
    window.__THREE_DEVTOOLS__ = new EventTarget()
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
      if (!detail.isWebGLRenderer) return
      const render = detail.render
      detail.render = function (scene, camera) {
        const result = render.apply(this, arguments)
        if (scene.fog && camera.isPerspectiveCamera) {
          window.foxRoom = scene
          window.sampleFox?.(scene)
        }
        return result
      }
    })
  })
}
const transform = page => page.evaluate(() => {
  const fox = window.foxRoom.getObjectByName('Blind fox')
  return { root: fox.matrixWorld.toArray(), pelvis: fox.getObjectByName('Pelvis').matrixWorld.toArray() }
})

function watchClearance() {
  const { foxRoom: room } = window
  const fox = room.getObjectByName('Blind fox')
  const purse = room.getObjectByName('Relic 1')
  const skins = []
  fox.traverse(part => { if (part.isSkinnedMesh) skins.push(part) })
  // Top-down occupancy of the actual desk and hearth triangles at 15 mm.
  const width = 134, depth = 300, step = .015, x0 = -1, z0 = -3.2
  const obstacles = new Uint8Array(width * depth)
  const points = Array.from({ length: 3 }, () => fox.position.clone())
  function raster(part, bit) {
    if (!part.isMesh) return
    const { index, attributes: { position } } = part.geometry
    for (let i = 0, count = index?.count ?? position.count; i < count; i += 3) {
      for (let j = 0; j < 3; j++) {
        const p = points[j].fromBufferAttribute(position, index ? index.getX(i + j) : i + j).applyMatrix4(part.matrixWorld)
        p.x = (p.x - x0) / step
        p.z = (p.z - z0) / step
      }
      const [a,b,c] = points
      if (Math.min(a.y,b.y,c.y) > .65) continue
      const left = Math.max(0, Math.ceil(Math.min(a.x,b.x,c.x)))
      const right = Math.min(width - 1, Math.floor(Math.max(a.x,b.x,c.x)))
      const near = Math.max(0, Math.ceil(Math.min(a.z,b.z,c.z)))
      const far = Math.min(depth - 1, Math.floor(Math.max(a.z,b.z,c.z)))
      const abx = b.x-a.x, abz = b.z-a.z, acx = c.x-a.x, acz = c.z-a.z
      const area = abx * acz - abz * acx
      if (Math.abs(area) < 1e-8) continue
      for (let z = near; z <= far; z++) for (let x = left; x <= right; x++) {
        const u = ((x-a.x)*acz-(z-a.z)*acx) / area
        const v = (abx*(z-a.z)-abz*(x-a.x)) / area
        if (u >= 0 && v >= 0 && u + v <= 1) obstacles[z * width + x] |= bit
      }
    }
  }
  room.getObjectByName('Scriptorium_|_Stone').traverse(part => raster(part, 1))
  room.getObjectByName('Cinder_hearth').traverse(part => raster(part, 2))
  const inverse = purse.matrixWorld.clone(), p = fox.position.clone()
  const paws = ['F-1Paw', 'F1Paw', 'H-1Paw', 'H1Paw'].map(name => fox.getObjectByName(name))
  const contacts = fox.getObjectByName('Fox contact shadows').geometry.attributes.position
  const lastPaw = paws.map(() => ({ position: fox.position.clone(), height: 1 }))
  const found = { samples: 0, flight: 0, hit: null, nearest: Infinity, planted: 0, drift: 0 }
  window.foxClearance = found
  let last = -1, lastStep = -1
  window.sampleFox = () => {
    if (!fox.visible || found.hit) return
    const time = Number(document.querySelector('canvas').dataset.foxSeconds)
    if (!time) return
    if (time - lastStep >= .027) {
      for (const [i, paw] of paws.entries()) {
        paw.getWorldPosition(p)
        const centerY = (contacts.getY(i * 4) + contacts.getY(i * 4 + 3)) / 2
        const height = p.y - fox.position.y - centerY + .006 - .017
        const before = lastPaw[i]
        if (time - lastStep < .051 && Math.abs(height) < .00055 && Math.abs(before.height) < .00055) {
          found.drift = Math.max(found.drift, p.distanceTo(before.position))
          found.planted++
        }
        before.position.copy(p)
        before.height = height
      }
      lastStep = time
    }
    const airborne = Math.abs(purse.position.y + .009) > .015
    if (!airborne && time - last < .12) return
    last = time
    found.samples++
    if (airborne) found.flight++
    inverse.copy(purse.matrixWorld).invert()
    for (const mesh of skins) for (let i = 0; i < mesh.geometry.attributes.position.count; i += 7) {
      mesh.getVertexPosition(i, p).applyMatrix4(mesh.matrixWorld)
      const x = Math.round((p.x - x0) / step), z = Math.round((p.z - z0) / step)
      const object = (p.z < -4.12 && 'water') ||
        (x >= 0 && x < width && z >= 0 && z < depth && obstacles[z * width + x])
      if (object) { found.hit = { object, time, point: p.toArray() }; return }
      p.applyMatrix4(inverse)
      const radial = Math.hypot(p.x / .28, (p.y - .21) / .2128, p.z / .1568)
      found.nearest = Math.min(found.nearest, radial)
      if (radial < .97) {
        found.hit = { object: 'purse', time, airborne, point: p.toArray() }
        return
      }
    }
  }
}

async function desktop(browser) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  try {
    await observe(page)
    await page.goto(url)
    await ready(page)
    await page.evaluate(watchClearance)
    const home = await transform(page)
    await page.waitForTimeout(700)
    assert.equal(await phase(page), 'sleep', 'Idle fox started unaided')
    const xy = await anchor(page, 'fox')
    const pointing = await page.evaluate(async ([x, y]) => {
      const canvas = document.querySelector('canvas'), times = []
      const raf = window.requestAnimationFrame
      window.requestAnimationFrame = tick => raf(now => {
        const start = performance.now()
        tick(now)
        times.push(performance.now() - start)
      })
      const sweep = async inside => {
        times.length = 0
        for (let i = 0; i < 90; i++) {
          if (inside) canvas.dispatchEvent(new PointerEvent('pointermove', { isPrimary: true, pointerType: 'mouse', bubbles: true,
            clientX: x + 14 * Math.sin(i * .7), clientY: y + 7 * Math.cos(i * .9) }))
          await new Promise(resolve => raf(resolve))
        }
        return times.filter(t => t > .3).sort((a, b) => a - b).at(Math.floor(times.filter(t => t > .3).length / 2))
      }
      const still = await sweep(false), over = await sweep(true)
      window.requestAnimationFrame = raf
      return { still, over }
    }, xy)
    console.log('Frame work in ms, pointer still and over the fox', pointing)
    assert(pointing.over - pointing.still < 5, 'Pointing at the fox costs too much: ' + JSON.stringify(pointing))
    await page.mouse.move(...xy)
    await page.waitForFunction(() => document.querySelector('canvas').style.cursor === 'pointer')
    await page.locator('.relic-tag', { hasText: /^Fox$/ }).waitFor()
    await page.mouse.down()
    await page.mouse.move(xy[0] + 70, xy[1] + 10, { steps: 6 })
    await page.mouse.up()
    assert.notEqual(await page.locator('canvas').getAttribute('data-heading'), '0', 'Dragging from the fox must turn the view')
    assert.equal(await phase(page), 'sleep', 'Dragging woke the fox')
    await page.keyboard.press('Home')
    // Clicks are ignored while the camera turns. Let that turn begin before waiting for its end.
    await page.waitForTimeout(100)
    await ready(page)
    await page.mouse.click(...await anchor(page, 'fox'))
    await reach(page, .3)
    assert.equal(await phase(page), 'wake')
    assert.equal(page.url(), url)
    assert.equal(await active(page), 'true')
    await page.mouse.move(...(await anchor(page, 'fox')).map(v => v + 1))
    await page.waitForTimeout(200)
    assert.notEqual(await page.locator('canvas').evaluate(c => c.style.cursor), 'pointer', 'A walking fox still offered a click')
    assert(!await page.locator('.relic-tag', { hasText: /^Fox$/ }).isVisible(), 'The hover label followed the walking fox')
    await page.locator('#fox').press('Enter')
    assert.equal(await page.locator('#fox').evaluate(e => document.activeElement === e), true)
    assert(await seconds(page) >= .3, 'A second activation restarted the visit')
    await reach(page, 8)
    await open(page, 'entry-1', 'relic')
    assert.equal(new URL(page.url()).hash, '#relic/shoptr')
    const lift = await seconds(page)
    await page.waitForTimeout(280)
    assert(await seconds(page) > lift, 'The walk paused behind a relic')
    const state = await page.evaluate(() => JSON.parse(document.querySelector('.scene-host').dataset.metrics))
    assert.equal(state.alert, 1)
    await close(page)
    for (const [id, camera] of [['cauldron', 'brew'], ['grimoire', 'book']]) {
      await open(page, id, camera)
      const hidden = await seconds(page)
      const pose = await transform(page)
      await page.waitForTimeout(340)
      assert.equal(await seconds(page), hidden, id + ' advanced the hidden fox clock')
      assert.deepEqual(await transform(page), pose, id + ' changed the hidden pose')
      await close(page)
      await reach(page, hidden + .1)
    }
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    const tabHidden = await seconds(page)
    await page.waitForTimeout(230)
    assert.equal(await seconds(page), tabHidden, 'A hidden tab advanced the fox')
    await page.evaluate(() => {
      delete document.hidden
      document.dispatchEvent(new Event('visibilitychange'))
    })
    const beforeMode = await seconds(page)
    const firstSweep = await page.evaluate(() => window.foxClearance)
    assert.equal(firstSweep.hit, null, JSON.stringify(firstSweep))
    const exit = page.locator('main a[href*="mode=boring"]').first()
    await Promise.all([page.waitForURL(u => u.searchParams.get('mode') === 'boring'), exit.click()])
    await page.waitForTimeout(500)
    await page.goBack()
    await ready(page)
    const afterMode = await seconds(page)
    assert(afterMode >= beforeMode && afterMode < beforeMode + 2, 'Boring mode lost the fox visit or advanced it while away')
    if (!await page.evaluate(() => window.foxClearance)) await page.evaluate(watchClearance)
    for (const at of [16, 30, 34]) {
      await reach(page, at)
      await open(page, 'entry-1', 'relic')
      await close(page)
    }
    await reach(page, 43)
    await page.waitForFunction(() => document.querySelector('canvas').dataset.foxPhase === 'sleep')
    assert.equal(await active(page), null)
    const end = await transform(page)
    assert.deepEqual(end.root, home.root)
    assert(end.pelvis.every((v,i) => Math.abs(v - home.pelvis[i]) < .003), 'The fox did not settle at its starting transform')
    await page.waitForTimeout(350)
    assert.equal(await phase(page), 'sleep', 'Ignored activation was queued')
    const clearance = await page.evaluate(() => window.foxClearance)
    assert(clearance.samples > 100 && clearance.flight > 8, 'Clearance sweep must include the walk and purse flight')
    assert.equal(clearance.hit, null, JSON.stringify(clearance))
    assert(clearance.planted > 20 && clearance.drift < .003, 'Live planted-paw drift exceeds 3 mm: ' + JSON.stringify(clearance))
    console.log('Live clearance sweep', clearance)
    console.log('Desktop click, drag, repeat input, relic, hidden views, motion preference, boring mode and return to sleep')
  } finally { await page.close() }
}
async function phone(browser) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  try {
    await page.goto(url)
    await ready(page)
    await page.touchscreen.tap(...await anchor(page, 'relic1'))
    await page.waitForURL(u => u.hash === '#relic/shoptr')
    await close(page)
    await page.touchscreen.tap(...await anchor(page, 'fox'))
    await reach(page, .18)
    await page.touchscreen.tap(...await anchor(page, 'fox'))
    assert(await seconds(page) >= .18, 'Second tap restarted the fox')
    assert.equal(page.url(), url)
    assert.equal(await active(page), 'true')
    console.log('Phone tap and purse surface')
  } finally { await page.close() }
}
async function keyboard(browser) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  try {
    await observe(page)
    await page.goto(url)
    await ready(page)
    // Arrive from a view that faces away from the fox.
    await page.locator('#stop-3').click()
    await page.locator('canvas[data-camera=room][data-stop="3"]').waitFor()
    await page.locator('#entry-1').focus()
    await page.keyboard.press('Tab')
    assert.equal(await page.evaluate(() => document.activeElement.id), 'fox', 'The fox should follow the purse in the tab order')
    await page.locator('canvas[data-camera=room][data-stop="0"]').waitFor()
    await page.locator('.relic-tag', { hasText: /^Fox$/ }).waitFor()
    await page.keyboard.press('Enter')
    await reach(page, .4)
    assert(await page.locator('.relic-tag', { hasText: /^Fox$/ }).isVisible(), 'Waking by key lost the visible focus label')
    // It is stepping in place here: one diagonal pair of pads is down and the other is raised.
    await reach(page, 5.5)
    const gaps = await page.evaluate(() => {
      const fox = window.foxRoom.getObjectByName('Blind fox')
      const contacts = fox.getObjectByName('Fox contact shadows').geometry.attributes.position
      return ['F-1Paw', 'F1Paw', 'H-1Paw', 'H1Paw'].map((name, i) => {
        const y = fox.getObjectByName(name).getWorldPosition(fox.position.clone()).y
        const ground = fox.position.y + (contacts.getY(i * 4) + contacts.getY(i * 4 + 3)) / 2 - .006
        return y - ground - .017
      })
    })
    console.log('Hearth paw heights in mm', gaps.map(v => +(v * 1000).toFixed(2)))
    assert(gaps.filter(v => Math.abs(v) < .001).length >= 2 && Math.min(...gaps) > -.002, 'Paws do not meet the hearth stone: ' + gaps)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.waitForFunction(() => document.querySelector('canvas').dataset.foxPhase === 'sleep', undefined, { timeout: 5000 })
    assert.equal(await active(page), null)
    await page.locator('#fox').press('Enter')
    await reach(page, .2)
    assert.equal(await phase(page), 'headLiftYawn')
    console.log('Keyboard travel, visible focus, hearth contact and motion turned off mid-walk')
  } finally { await page.close() }
}
async function reducedAndFailed(browser) {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  try {
    await page.goto(url)
    await ready(page)
    await page.locator('#fox').press('Space')
    await reach(page, .2)
    assert.equal(await phase(page), 'headLiftYawn')
    assert.equal(page.url(), url)
    await page.locator('#fox').press('Enter')
    assert(await seconds(page) >= .2, 'Second keyboard activation restarted the yawn')
    await page.waitForFunction(() => document.querySelector('canvas').dataset.foxPhase === 'sleep', undefined, { timeout: 10000 })
    assert.equal(await active(page), null)
    await page.route(foxAsset, route => route.abort())
    await page.reload()
    await ready(page)
    assert.equal(await page.locator('#fox').count(), 0)
    assert.equal(await page.locator('canvas').getAttribute('data-fox'), null)
    console.log('Reduced-motion keyboard yawn and failed load')
  } finally { await page.close() }
}

async function warmLoad(browser) {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  const inventory = new URL(url)
  inventory.searchParams.set('mode', 'boring')
  const requests = []
  page.on('request', request => { if (foxAsset.test(new URL(request.url()).pathname)) requests.push(request.url()) })
  try {
    await page.goto(inventory.href)
    const fox = await page.evaluate(async () => {
      const end = performance.now() + 30000
      while (performance.now() < end) {
        if (await caches.has('ink-cavern-models-v1')) {
          const cache = await caches.open('ink-cavern-models-v1')
          const request = (await cache.keys()).find(request => /\/fox\.glb-[\w-]+\.gz$/.test(request.url))
          if (request) return request.url
        }
        await new Promise(resolve => setTimeout(resolve, 120))
      }
      throw new Error('Boring mode did not cache the fox')
    })
    assert.deepEqual(requests, [], 'The inventory page fetched the fox in addition to the warm worker')
    const urlPath = new URL(fox).pathname
    await page.goto(url)
    await ready(page)
    assert.equal(await page.locator('#fox').count(), 1)
    assert.equal(await page.evaluate(path => performance.getEntriesByName(location.origin + path).length, urlPath), 0,
      'Opening the warmed room fetched the fox a second time')
    await page.evaluate(async model => {
      const cache = await caches.open('ink-cavern-models-v1')
      await cache.put(model, new Response('damaged warm fox'))
    }, fox)
    const before = requests.length
    await page.reload()
    await ready(page)
    assert.equal(await page.locator('#fox').count(), 1)
    assert.equal(requests.length - before, 1, 'Damaged cache recovery should fetch the fox once')
    console.log('Boring-mode transfer reuse and damaged fox recovery')
  } finally { await page.close() }
}

// A returning browser can still run a worker from before the fox. It never answers for files it does not know.
async function outdatedWorker(browser) {
  const page = await browser.newPage()
  try {
    await page.addInitScript(() => {
      navigator.serviceWorker.getRegistration = async () => ({ active: {
        scriptURL: location.origin + '/cavern-warm-worker.js',
        postMessage({ url }, [port]) { if (!url.includes('/fox.')) port.postMessage('miss') },
      } })
    })
    await page.goto(url)
    await ready(page)
    assert.equal(await page.locator('#fox').count(), 1, 'An outdated warm worker hid the fox')
    console.log('Fox present beside an outdated warm worker')
  } finally { await page.close() }
}

async function packedMotion() {
  const { AnimationMixer, LoopOnce, Vector3, GLTFLoader, MeshoptDecoder } = {
    ...await import('three'),
    ...await import('three/addons/loaders/GLTFLoader.js'),
    ...await import('three/addons/libs/meshopt_decoder.module.js'),
  }
  const packed = gunzipSync(await readFile('cavern/models/fox.glb.gz'))
  const original = await readFile('assets/cavern/fox/fox.glb')
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const [raw, compressed] = await Promise.all([original, packed].map(bytes =>
    loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')))
  const collect = root => {
    const skins = []
    root.traverse(o => { if (o.isSkinnedMesh) skins.push(o) })
    return skins
  }
  const rawMeshes = collect(raw.scene), packedMeshes = collect(compressed.scene)
  const vertex = new Vector3(), control = new Vector3()
  let vertexError = 0, footError = 0, drift = 0, planted = 0
  for (const [i, mesh] of rawMeshes.entries()) {
    const source = mesh.geometry.attributes.position
    const shipped = packedMeshes[i].geometry.attributes.position
    assert.equal(shipped.count, source.count)
    for (let j = 0; j < source.count; j++) vertexError = Math.max(vertexError,
      vertex.fromBufferAttribute(source, j).distanceTo(control.fromBufferAttribute(shipped, j)))
  }
  for (const name of ['wake', 'rise', 'ramble', 'settle', 'headLiftYawn']) {
    const sample = [raw, compressed].map(({ scene, animations }) => {
      const clip = animations.find(c => c.name === name)
      const mixer = new AnimationMixer(scene)
      const action = mixer.clipAction(clip).setLoop(LoopOnce, 1).play()
      action.paused = true
      const paws = ['F-1Paw', 'F1Paw', 'H-1Paw', 'H1Paw'].map(n => scene.getObjectByName(n))
      return t => {
        action.time = t
        mixer.update(0)
        return paws.map(paw => paw.getWorldPosition(new Vector3()))
      }
    })
    const duration = raw.animations.find(c => c.name === name).duration
    let last, prior
    for (let f = 0; f <= Math.round(duration * 30); f++) {
      const [authored, shipped] = sample.map(read => read(f / 30))
      shipped.forEach((paw, i) => {
        footError = Math.max(footError, paw.distanceTo(authored[i]))
        if (prior && authored[i].distanceTo(prior[i]) < .001) {
          drift = Math.max(drift, paw.distanceTo(last[i]))
          planted++
        }
      })
      prior = authored
      last = shipped
    }
  }
  assert(vertexError < .0001, 'Visible geometry changed on packing')
  assert(footError < .0001, 'Packing shifted an animated paw')
  assert(drift < .003 && planted > 300, 'Planted-paw drift exceeds 3 mm')
  console.log('Packed positional error and planted drift in mm', {vertexError: vertexError * 1000, footError: footError * 1000, drift: drift * 1000, planted})
}

async function run() {
  await packedMotion()
  const browser = await chromium.launch({ channel: process.env.CAVERN_BROWSER_CHANNEL || 'chrome',
    args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] })
  try {
    await desktop(browser)
    await phone(browser)
    await keyboard(browser)
    await reducedAndFailed(browser)
    await warmLoad(browser)
    await outdatedWorker(browser)
  } finally { await browser.close() }
}
run().catch(error => { console.error(error); process.exitCode = 1 })
