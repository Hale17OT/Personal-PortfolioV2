// Node 22.18+. Run against a production build with CAVERN_TEST_URL set.
import assert from 'node:assert/strict'
import { gzipSync } from 'node:zlib'
import { chromium } from 'playwright'
import { Group, PointLight, Scene, ShaderChunk } from 'three'
import { decodeModel } from '../cavern/decodeModel.ts'
import { prepareLighting } from '../cavern/lighting.ts'
import { shadowUpdates } from '../cavern/shadows.ts'
import { cavernUrl } from './cavern-test-helpers.cjs'

const raw = new TextEncoder().encode('glTF test data').buffer
const compressed = new Uint8Array(gzipSync(new Uint8Array(raw))).buffer
assert.equal(await decodeModel(raw), raw)
assert.deepEqual(await decodeModel(compressed), raw)
await assert.rejects(decodeModel(new ArrayBuffer(0)), /signature/)
const native = globalThis.DecompressionStream
try {
  globalThis.DecompressionStream = undefined
  assert.deepEqual(await decodeModel(compressed), raw)
  await assert.rejects(decodeModel(new Uint8Array(gzipSync('not glTF')).buffer), /signature/)
} finally {
  globalThis.DecompressionStream = native
}

const scene = new Scene()
const point = new PointLight()
scene.add(point)
const original = ShaderChunk.lights_fragment_begin
ShaderChunk.lights_fragment_begin = ''
assert.throws(() => prepareLighting(scene), /shader loop/)
ShaderChunk.lights_fragment_begin = original
prepareLighting(scene)
assert.match(ShaderChunk.lights_fragment_begin, /distance == 0\.0/)
point.castShadow = true
assert.throws(() => prepareLighting(scene), /point light shadows/)
ShaderChunk.lights_fragment_begin = original

const brush = new Group(), rotor = new Group()
scene.add(brush, rotor)
const refresh = shadowUpdates([brush], [rotor])
assert(refresh(false, false, false))
assert(!refresh(true, false, false))
scene.position.x += .001
assert(!refresh(true, false, false))
scene.position.x += .001
assert(refresh(true, false, false), 'Accumulate world movement since the last map')
brush.visible = false
assert(refresh(true, false, false))
rotor.rotateY(.1)
assert(refresh(true, false, false))
assert(!refresh(true, false, false))
assert(refresh(false, true, false))
assert(!refresh(false, false, false))
assert(refresh(false, false, true))

assert(process.env.CAVERN_TEST_URL, 'Set CAVERN_TEST_URL to the built cavern')
const url = cavernUrl(process.env.CAVERN_TEST_URL)
const browser = await chromium.launch({ channel: process.env.CAVERN_BROWSER_CHANNEL || 'chrome',
  args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] })
const errors = []
const model = /\/spring(?:-phone)?\.glb(?:-[\w-]+)?\.gz/
const boring = new URL(url)
boring.searchParams.delete('mode')
const cacheName = 'ink-cavern-models-v1'

async function stoppedJoin() {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  try {
    await page.addInitScript(() => {
      const send = ServiceWorker.prototype.postMessage
      ServiceWorker.prototype.postMessage = function (message, ports) {
        if (message.type === 'warm') return
        if (message.type !== 'join') return send.apply(this, arguments)
        const [port] = ports
        port.postMessage('progress')
        setTimeout(() => {
          window.lastWorkerProgress = performance.now()
          port.postMessage('progress')
          // The worker stops before sending ready or miss.
        }, 3500)
      }
    })
    await page.goto(boring.href)
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.register('/cavern-warm-worker.js?v=2', { scope: '/cavern-warm/' })
      await new Promise(resolve => {
        const worker = registration.installing ?? registration.waiting ?? registration.active
        const check = () => { if (worker.state === 'activated') resolve() }
        worker.addEventListener('statechange', check)
        check()
      })
    })
    await page.addInitScript(() => {
      if (location.search.includes('mode=cavern')) {
        const fetch = window.fetch
        window.fetch = function (input) {
          if (/spring.*\.glb.*\.gz/.test(String(input))) window.fallbackAt = performance.now()
          return fetch.apply(this, arguments)
        }
      }
    })
    await page.goto(url)
    await page.waitForFunction(() => window.lastWorkerProgress, undefined, { timeout: 6000 })
    await page.waitForFunction(() => window.fallbackAt, undefined, {
      timeout: 13000,
    }).catch(() => assert.fail('The model must fall back to fetch about 10 s after worker progress stops'))
    const idle = await page.evaluate(() => Math.round(fallbackAt - lastWorkerProgress))
    assert(idle >= 9800 && idle < 13000, `Fallback came ${idle} ms after the last progress`)
    await page.locator('canvas[data-camera=room]').waitFor()
    console.log(`Stopped worker recovered via ordinary fetch after ${idle} ms.`)
  } finally {
    await page.close()
  }
}

async function poisonedCache() {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  try {
    const requested = page.waitForRequest(model)
    await page.goto(url)
    const asset = (await requested).url()
    await page.locator('canvas[data-camera=room]').waitFor()
    for (const bytes of ['bad signature', 'glTF bad header']) {
      await page.evaluate(async ({ cacheName, asset, bytes }) => {
        await (await caches.open(cacheName)).put(asset, new Response(bytes))
      }, { cacheName, asset, bytes })
      await page.reload()
      await page.locator('[data-scene-state=failed]').waitFor()
      assert.equal(await page.evaluate(async ({ cacheName, asset }) =>
        !!await caches.match(asset, { cacheName }), { cacheName, asset }), false,
      `The invalid cached model (${bytes}) must be evicted before Retry`)
      const requestedAgain = page.waitForRequest(model)
      if (bytes === 'bad signature') await page.getByRole('button', { name: 'Retry 3D' }).click()
      else await page.reload()
      await requestedAgain
      await page.locator('canvas[data-camera=room]').waitFor()
    }
    console.log('Bad signatures and invalid glTF headers were evicted. Retry and reload fetched the model.')
  } finally {
    await page.close()
  }
}

async function returnToBoring() {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  try {
    await page.addInitScript(() => {
      window.warmRequests = []
      const send = ServiceWorker.prototype.postMessage
      ServiceWorker.prototype.postMessage = function (message) {
        if (message.type === 'warm') window.warmRequests.push(message.url)
        return send.apply(this, arguments)
      }
    })
    await page.goto(url)
    await page.locator('canvas[data-camera=room]').waitFor()
    await page.locator('a.boring').click()
    await page.waitForURL('**/*mode=boring*')
    const entrance = page.getByRole('link', { name: 'Enter the cavern' }).first()
    await entrance.waitFor()
    // Wait for the idle warm-up to run. A direct cavern visit used no worker.
    await page.waitForFunction(() => performance.getEntriesByName(location.origin + '/cavern-warm.json').length > 0)
    await page.waitForTimeout(1000)
    assert.deepEqual(await page.evaluate(() => window.warmRequests), [],
      'Returning in the same private tab must not warm the model on idle')
    await entrance.focus()
    await page.waitForFunction(() => window.warmRequests.length === 2)
    const warms = await page.evaluate(() => window.warmRequests)
    assert.equal(warms.filter(url => model.test(url)).length, 1)
    assert.equal(warms.filter(url => /\/fox\.glb-[\w-]+\.gz$/.test(url)).length, 1)
    console.log('Returning private tab skipped idle model transfers and warmed the room and fox on focus.')
  } finally {
    await page.close()
  }
}

async function existingCoverage() {
  const p = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } })
  p.on('pageerror', error => errors.push(error.message))
  await p.addInitScript(() => {
    window.__THREE_DEVTOOLS__ = new EventTarget()
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
      if (!detail.isWebGLRenderer) return
      const render = detail.render
      detail.render = function (scene, camera) {
        if (scene.fog) window.roomScene = scene
        return render.call(this, scene, camera)
      }
    })
  })
  await p.goto(url)
  await p.locator('canvas[data-camera=room]').waitFor()
  await p.waitForFunction(() => {
    let indexed = 0
    roomScene.traverse(o => {
      if (o.isMesh && Object.hasOwn(o, 'raycast') && o.raycast.length === 2) indexed++
    })
    return indexed > 10
  })
  // Compare full ordered hit lists for the actual rays at each projected
  // target. This checks occlusion, including non-interactive foreground rock.
  const compared = new Set()
  for (const stop of [0, 1, 2, 3, 4, 5]) {
    if (stop) await p.locator('#stop-' + stop).click()
    const canvas = p.locator('canvas[data-camera=room][data-stop="' + stop + '"]')
    const checked = await canvas.evaluate(el => {
      const targets = []
      let calls = 0
      const restore = []
      roomScene.traverse(mesh => {
        if (!mesh.isMesh || !Object.hasOwn(mesh, 'raycast') || mesh.raycast.length !== 2) return
        const indexed = mesh.raycast
        restore.push(() => { mesh.raycast = indexed })
        mesh.raycast = function (ray, hits) {
          const expected = []
          const offset = hits.length
          Object.getPrototypeOf(mesh).raycast.call(mesh, ray, expected)
          indexed.call(mesh, ray, hits)
          if (hits.length - offset !== expected.length || expected.some((hit, i) =>
            hit.faceIndex !== hits[offset+i].faceIndex || hit.distance !== hits[offset+i].distance)) {
            throw new Error('Raycast differs on ' + mesh.name)
          }
          calls++
        }
      })
      for (const [id, value] of Object.entries(el.dataset)) {
        if (!/^(grimoire|armillary|cauldron|house|fox|ingredient\d+|relic\d+)$/.test(id)) continue
        const [clientX, clientY] = JSON.parse(value)
        if (clientX < 0 || clientX >= innerWidth || clientY < 0 || clientY >= innerHeight) continue
        const before = calls
        for (const type of ['pointerdown', 'pointercancel']) {
          el.dispatchEvent(new PointerEvent(type, { clientX, clientY, isPrimary: true, pointerId: 1 }))
        }
        if (calls > before) targets.push(id)
      }
      restore.forEach(fn => fn())
      return targets
    })
    checked.forEach(id => compared.add(id))
  }
  assert.equal(compared.size, 22, [...compared].join(', '))
  await p.close()

  const mobile = await browser.newPage({ isMobile: true, hasTouch: true, reducedMotion: 'reduce',
    viewport: { width: 390, height: 844 } })
  mobile.on('pageerror', error => errors.push(error.message))
  const requests = []
  mobile.on('request', req => { if (model.test(req.url())) requests.push(req.url()) })
  await mobile.addInitScript(() => { window.DecompressionStream = undefined })
  await mobile.goto(url)
  await mobile.locator('canvas[data-camera=room]').waitFor()
  await mobile.setViewportSize({ width: 844, height: 390 })
  await mobile.waitForFunction(() => JSON.parse(document.querySelector('.scene-host').dataset.metrics).width === 844)
  assert.equal(requests.length, 1)
  assert.match(requests[0], /spring-phone/)
  await mobile.close()

  // Simulate a cached navigation exactly while both shader batches are
  // pending. The aborted mount must not attach a canvas or leak its context.
  const loading = await browser.newPage({ reducedMotion: 'reduce' })
  loading.on('pageerror', error => errors.push(error.message))
  await loading.addInitScript(() => {
    window.__THREE_DEVTOOLS__ = new EventTarget()
    window.released = 0
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
      if (!detail.isWebGLRenderer || window.released) return
      const dispose = detail.dispose
      detail.dispose = function () {
        window.released++
        return dispose.call(this)
      }
      const compile = detail.compileAsync
      detail.compileAsync = function (scene, camera) {
        const result = compile.call(this, scene, camera)
        if (scene.fog) queueMicrotask(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })))
        return result
      }
    })
  })
  await loading.goto(url)
  await loading.waitForFunction(() => window.released > 0)
  assert.equal(await loading.locator('.scene-host canvas').count(), 0)
  await loading.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })))
  await loading.locator('canvas[data-camera=room]').waitFor()
  assert.equal(await loading.evaluate(() => window.released), 1)
  assert.equal(await loading.locator('.scene-host canvas').count(), 1)
  await loading.close()

  const switching = await browser.newPage({ reducedMotion: 'reduce' })
  switching.on('pageerror', error => errors.push(error.message))
  await switching.addInitScript(() => {
    const fetch = window.fetch
    window.fetch = function (url, options) {
      if (String(url).includes('spring')) {
        options.signal.addEventListener('abort', () => sessionStorage.setItem('cancelledModel', 'true'))
      }
      return fetch.apply(this, arguments)
    }
  })
  let release
  const pending = new Promise(resolve => { release = resolve })
  await switching.route(model, async route => {
    await pending
    await route.abort()
  })
  const started = switching.waitForRequest(model)
  await switching.goto(url, { waitUntil: 'domcontentloaded' })
  await started
  await switching.locator('a.boring').click()
  await switching.waitForURL('**/*mode=boring*')
  release()
  assert.equal(await switching.evaluate(() => sessionStorage.getItem('cancelledModel')), 'true')
  assert.equal(await switching.locator('.scene-host').count(), 0)
  await switching.unrouteAll({ behavior: 'wait' })
  await switching.goBack()
  await switching.locator('canvas[data-camera=room]').waitFor()
  assert.equal(await switching.locator('.scene-host canvas').count(), 1)
  assert.deepEqual(errors, [])
  console.log('Model bytes and fallback, shader guards, shadows, 22 target rays, rotation and interrupted mode switch passed.')
}

try {
  const checks = { stoppedJoin, poisonedCache, returnToBoring }
  const only = process.argv[2]
  if (only) {
    assert(Object.hasOwn(checks, only), 'Unknown performance check: ' + only)
    await checks[only]()
  } else {
    await existingCoverage()
    for (const check of Object.values(checks)) await check()
  }
} finally {
  await browser.close()
}
