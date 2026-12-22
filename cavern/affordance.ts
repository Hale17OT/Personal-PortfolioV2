import * as T from 'three'
import { destinationNames, hstack, ingredients, relicNames } from './content'

export type Target = 'house' | 'cauldron' | 'grimoire' | 'armillary' | { relic: number } | { ingredient: number }
export function key(target: Target) {
  return typeof target === 'string'
    ? target
    : 'relic' in target
      ? 'relic' + target.relic
      : 'ingredient' + target.ingredient
}
function label(target: Target) {
  if (target === 'armillary') return hstack.object + ' · ' + hstack.name
  if (target === 'grimoire') return 'Grimoire · Contents'
  if (target === 'cauldron') return 'Cauldron · Projects'
  const i = target === 'house' ? 0 : 'relic' in target ? target.relic : target.ingredient
  return (
    (typeof target === 'object' && 'ingredient' in target ? ingredients[i].name : relicNames[i]) +
    ' · ' +
    destinationNames[i]
  )
}

function shimmer(root: T.Object3D) {
  const strength = { value: 0 }
  const pool = new Map<T.Material, T.Material>()
  function finish(original: T.Material) {
    if (!(original instanceof T.MeshStandardMaterial)) return original
    if (pool.has(original)) return pool.get(original)!
    const mat = original.clone()
    mat.onBeforeCompile = (shader, renderer) => {
      original.onBeforeCompile(shader, renderer)
      shader.uniforms.amber = strength
      shader.fragmentShader =
        'uniform float amber;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        float grazing = abs(dot(normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))),normalize(vViewPosition)));
        float rim = 1. - smoothstep(.02,.23,grazing);
        outgoingLight += vec3(1.,.34,.038)*amber*rim;
        #include <opaque_fragment>
      `,
        )
    }
    mat.customProgramCacheKey = () => original.customProgramCacheKey() + '-amber'
    pool.set(original, mat)
    return mat
  }
  root.traverse((part) => {
    if (part.visible && part instanceof T.Mesh)
      part.material = Array.isArray(part.material) ? part.material.map(finish) : finish(part.material)
  })
  return strength
}

export function affordance(
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  canvas: HTMLCanvasElement,
  objects: Map<T.Object3D, Target>,
) {
  const entries = [...objects].map(([object, target]) => {
    const box = new T.Box3().setFromObject(object)
    const center = object.worldToLocal(box.getCenter(new T.Vector3()))
    // The paint extends well beyond the handle and must not drag its hit anchor into empty air.
    if (key(target) === 'relic5') center.set(0, -.05, 0)
    const local = box.clone().applyMatrix4(object.matrixWorld.clone().invert())
    const size = box.getSize(new T.Vector3())
    const strength = shimmer(object)
    const light = new T.Vector3()
    return {
      object,
      target,
      box,
      local,
      center,
      size,
      strength,
      light,
      x: 0,
      y: 0,
      z: 0,
      lift: 0,
      id: key(target),
    }
  })
  const flies = entries.map((entry) => entry.light)
  const ray = new T.Raycaster()
  const ndc = new T.Vector2(),
    point = new T.Vector3()
  const rayObjects: T.Mesh[] = []
  scene.traverseVisible((o) => {
    if (
      o instanceof T.Mesh &&
      !(o instanceof T.InstancedMesh) &&
      (o.material.depthWrite !== false ||
        (o.material.isShaderMaterial && o.parent?.parent && objects.has(o.parent.parent)))
    )
      rayObjects.push(o)
  })
  for (const { object } of entries)
    object.traverse((o) => {
      if (o instanceof T.Mesh && !o.visible) rayObjects.push(o)
    })
  const hits: T.Intersection[] = []
  let width = 1,
    height = 1
  function first(x: number, y: number) {
    ndc.set((2 * x) / width - 1, 1 - (2 * y) / height)
    ray.setFromCamera(ndc, camera)
    hits.length = 0
    if (!entries.some((e) => ray.ray.intersectsBox(e.box))) return
    ray.intersectObjects(rayObjects, false, hits)
    for (const { object } of hits) {
      let part: T.Object3D | null = object
      while (part) {
        const found = objects.get(part)
        if (found) return found
        part = part.parent
      }
      if (object.visible) return
    }
  }
  function pick(x: number, y: number) {
    if (x < 0 || y < 0 || x > width || y > height) return
    const exact = first(x, y)
    if (exact) return exact
    const obstruction = hits[0]?.distance ?? Infinity
    return entries
      .filter(
        (e) =>
          e.z < 1 &&
          e.z > -1 &&
          Math.abs(e.x - x) <= 22 &&
          Math.abs(e.y - y) <= 22 &&
          // Don't expand the lattice's touch area onto a foreground candle.
          (e.target !== 'armillary' || obstruction >= camera.position.distanceTo(e.object.position) - .22) &&
          e.x >= 0 &&
          e.x < width &&
          e.y >= 0 &&
          e.y < height,
      )
      .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))
      .find((e) => first(e.x, e.y) === e.target)?.target
  }
  const tag = document.createElement('span')
  tag.className = 'relic-tag'
  tag.hidden = true
  let chosen = '',
    sequence = 0,
    timer = 0,
    active = false
  function hide() {
    chosen = ''
    tag.hidden = true
  }
  function interrupt() {
    sequence++
    clearTimeout(timer)
    hide()
  }
  function place() {
    const e = entries.find((item) => item.id === chosen)
    tag.hidden = true
    if (!active || !e || e.z >= 1 || e.z <= -1 || e.x < 0 || e.x > width || e.y < 0 || e.y > height) return
    const host = document.querySelector('dialog.roaming') || canvas.parentElement
    if (!host || document.querySelector('.plate')) return
    if (tag.parentElement !== host) host.append(tag)
    tag.textContent = label(e.target)
    tag.hidden = false
    const w = tag.offsetWidth,
      h = tag.offsetHeight,
      margin = 12
    const avoid = [...document.querySelectorAll('.identity,.tools,.bearings,.roam-tools')].map((el) =>
      el.getBoundingClientRect(),
    )
    // Project each mesh before unioning. A world-aligned box can reach behind
    // the camera and falsely block the whole screen on the short landscape view.
    const projection = new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    const transform = new T.Matrix4(), part = new T.Box3()
    const relics = entries.filter(item => Math.abs(item.z) < 1 &&
      (item === e || item.id === 'house' || item.id === 'armillary' || item.id.startsWith('relic'))).map(item => {
      const bounds = new T.Box3()
      item.object.traverseVisible(node => {
        if (!(node instanceof T.Mesh)) return
        if (!node.geometry.boundingBox) node.geometry.computeBoundingBox()
        transform.multiplyMatrices(projection, node.matrixWorld)
        part.copy(node.geometry.boundingBox!).applyMatrix4(transform)
        if (part.min.z > -1 && part.min.z < 1) bounds.union(part)
      })
      const { min, max } = bounds
      return {
        id: item.id,
        left: (1 + min.x) * width / 2, right: (1 + max.x) * width / 2,
        top: (1 - max.y) * height / 2, bottom: (1 - min.y) * height / 2,
      }
    }).filter(r => r.left <= r.right)
    const own = relics.find(item => item.id === e.id)
    const x = e.x - w / 2, y = e.y - h / 2
    const above = (own?.top ?? e.y - 30) - h - 14
    const below = (own?.bottom ?? e.y + 30) + 12
    const candidates = [[x, above], [x, below]]
    const brush = relics.find(item => item.id === 'relic5')
    // Include the boundaries of the free spaces around controls. Clamping
    // keeps a visible focus marker even when no completely clear slot exists.
    const xs = [x, margin, width - w - margin]
    const ys = [above, below, y, margin, height - h - margin]
    for (const r of [...avoid, ...relics]) {
      xs.push(r.left - w - 6, r.right + 6)
      ys.push(r.top - h - 6, r.bottom + 6)
    }
    for (const left of xs) for (const top of ys) candidates.push([left, top])
    let bestControls = Infinity, bestScore = Infinity
    for (const [cx, cy] of candidates) {
      const left = T.MathUtils.clamp(cx, margin, width - w - margin)
      const top = T.MathUtils.clamp(cy, margin, height - h - margin)
      const overlap = (rects: Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom'>[]) =>
        rects.reduce((area, r) => area +
          Math.max(0, Math.min(left + w + 6, r.right) - Math.max(left - 6, r.left)) *
          Math.max(0, Math.min(top + h + 6, r.bottom) - Math.max(top - 6, r.top)), 0)
      const controls = overlap(avoid)
      if (controls > bestControls) continue
      const clearance = Math.hypot(Math.max(0, Math.abs(left - x) - w / 2),
        Math.max(0, Math.abs(top - y) - h / 2))
      const obstruction = overlap(relics) + Math.max(0, 36 - clearance) * w
      const score = Math.hypot(left - x, top - y) + obstruction / h +
        (own ? overlap([own]) : 0) + (brush ? overlap([brush]) : 0)
      if (controls === bestControls && score >= bestScore) continue
      bestControls = controls
      bestScore = score
      tag.style.left = left + 'px'
      tag.style.top = top + 'px'
      if (!controls && !obstruction && cx === x && cy === above && top <= above) break
    }
  }
  function select(id = '') {
    if (chosen === id && id && !tag.hidden) {
      clearTimeout(timer)
      return
    }
    interrupt()
    chosen = id
    place()
  }
  const visited = new Set<number>()
  function arrive(steady: boolean, stop: number) {
    const seen = visited.has(stop)
    visited.add(stop)
    const focus = document.activeElement?.getAttribute('data-object')
    if (focus && document.activeElement?.matches(':focus-visible')) return select(focus)
    if (steady || seen) return
    const current = ++sequence
    const queue = entries.filter(
      (e) => Math.abs(e.z) < 1 && e.x >= 0 && e.x < width && e.y >= 0 && e.y < height,
    )
    function next() {
      if (current !== sequence) return
      hide()
      while (queue.length) {
        const e = queue.shift()!
        if (first(e.x, e.y) !== e.target) continue
        chosen = e.id
        place()
        if (!tag.hidden) {
          timer = window.setTimeout(next, 1170)
          break
        }
      }
    }
    timer = window.setTimeout(next, 250)
  }
  function update(w: number, h: number, t: number, dt: number, room: boolean, steady: boolean) {
    width = w
    height = h
    active = room
    for (const [i, e] of entries.entries()) {
      const { object, center, size, light, strength } = e
      const focused = room && chosen === e.id
      e.lift = steady || !room ? 0 : T.MathUtils.damp(e.lift, focused ? 1 : 0, 13, dt)
      const pulse = steady ? 0.76 : 0.7 + 0.4 * Math.sin(t * 2.1 + i * 3.5)
      strength.value = room ? 0.067 * pulse + e.lift * 0.6 + (focused ? 0.28 : 0) : 0
      if (typeof e.target === 'object' && 'ingredient' in e.target) {
        if (room) object.position.y = 0.115 * e.lift
      } else if (e.id === 'house' || e.id.startsWith('relic'))
        object.position.y += e.lift * (e.id === 'relic5' ? 0.011 : 0.026)
      if (!room) continue
      // Aim just right of the hub from the oblique desktop seat. The candle
      // overlaps the lower-left quadrant there, but sits to the right on phones.
      if (e.target === 'armillary') center.set(width > height ? .063 : 0, 0, 0)
      object.localToWorld(point.copy(center))
      e.box.copy(e.local).applyMatrix4(object.matrixWorld)
      const a = t * 1.3 + i * 2
      light.copy(point)
      const side = e.id === 'grimoire' ? -0.54 : Math.min(0.23, size.x * 0.34)
      light.y += size.y * 0.34 + 0.019 * Math.cos(a)
      light.x += side + 0.027 * Math.sin(a)
      light.lerp(
        camera.position,
        Math.min(0.32, (Math.min(0.47, size.z * 0.5) + 0.042) / light.distanceTo(camera.position)),
      )
      point.project(camera)
      e.x = ((point.x + 1) * width) / 2
      e.y = ((1 - point.y) * height) / 2
      e.z = point.z
      canvas.dataset[e.id] = JSON.stringify([e.x, e.y])
    }
    if (!room) hide()
  }
  return {
    update,
    arrive,
    select,
    flies,
    pick,
    interrupt,
    focused: (id: string) => chosen === id,
    dispose() {
      interrupt()
      tag.remove()
    },
  }
}
