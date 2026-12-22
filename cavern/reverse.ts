import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { shelfCandles, type PlaceCandle } from './candlelight'

const { PI, sin, cos } = Math
const tau = PI * 2

// Build in room coordinates once. Each bay can be culled independently, and
// the normal scene teardown owns all meshes, lamps and shared texture maps.
export function createReverse(scene: THREE.Scene, candle: PlaceCandle): void {
  const surfaces = new Map<string, THREE.MeshStandardMaterial>()
  const shelves: THREE.Mesh[] = []
  scene.traverse(part => {
    if (!(part instanceof THREE.Mesh) || !(part.material instanceof THREE.MeshStandardMaterial)) return
    surfaces.set(part.material.name, part.material)
    if (part.visible && part.name.startsWith('Archivum_')) shelves.push(part)
  })
  // The GLB bakes stain and occlusion into COLOR_0. New pieces use their
  // own finish instead of inheriting a missing vertex attribute.
  function finish(name: string, tint = 0xffffff) {
    const mat = surfaces.get(name)!.clone()
    mat.vertexColors = false
    mat.color.multiply(new THREE.Color(tint))
    return mat
  }
  const limestone = finish('Limestone', 0xaca3a2)
  const schist = finish('Schist', 0xd3d2d1)
  const ashlar = finish('Column', 0xc3c1be)
  const timber = finish('Oak', 0x62351e)
  const iron = finish('Iron | hammered bloom and oxide')
  const bronze = finish('Brass', 0x935527)
  bronze.emissive.set(0x2a1406)
  const gold = finish('Brass | fire gilding')
  gold.emissive.set(0x492308)
  const wick = finish('Wick')
  const root = new THREE.Group()
  root.name = 'Archivist • observatory and stacks'
  scene.add(root)
  let seed = 1839
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296

  // The scans have atlas transforms baked into the GLB. Compensate in
  // generated UVs so existing meshes and texture samplers remain untouched.
  const batches = new Map<THREE.Material, THREE.BufferGeometry[]>()
  let bay = root
  function add(mat: THREE.Material, geo: THREE.BufferGeometry, x: number, y: number, z: number,
    tiles = 1, rotation = 0) {
    if (mat instanceof THREE.MeshStandardMaterial && mat.map) {
      const repeat = mat.map.repeat
      const uv = geo.getAttribute('uv')
      const u = random(), v = random()
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, (uv.getX(i) * tiles + u) / repeat.x, (uv.getY(i) * tiles + v) / repeat.y)
      }
    }
    geo.rotateZ(rotation).translate(x, y, z)
    if (!batches.has(mat)) batches.set(mat, [])
    batches.get(mat)!.push(geo.index ? geo.toNonIndexed() : geo)
  }

  function flush() {
    for (const [material, parts] of batches) {
      if(!parts.length)continue
      const mesh = new THREE.Mesh(mergeGeometries(parts), material)
      mesh.receiveShadow = true
      bay.add(mesh)
    }
    batches.clear()
  }
  function alcove(name: string, x: number, z: number, yaw: number) {
    flush()
    bay = new THREE.Group()
    bay.name = name
    bay.position.set(x, 0, z)
    bay.rotation.y = yaw
    root.add(bay)
  }
  function box(mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, angle = 0) {
    add(mat, new THREE.BoxGeometry(w, h, d), x, y, z, Math.max(w, h, d) * .65, angle)
  }
  function drum(mat: THREE.Material, x: number, y: number, z: number, radius: number, h: number, top = radius) {
    add(mat, new THREE.CylinderGeometry(top, radius, h, radius > .25 ? 48 : 12), x, y, z, radius * 2)
  }
  function ring(mat: THREE.Material, x: number, y: number, z: number, radius: number, tube: number,
    tilt = 0, spin = 0, arc = tau) {
    add(mat, new THREE.TorusGeometry(radius, tube, 7, radius > .4 ? 72 : 24, arc)
      .rotateX(tilt), x, y, z, radius * 2, spin)
  }
  function ball(mat: THREE.Material, x: number, y: number, z: number, r: number, height = r) {
    add(mat, new THREE.SphereGeometry(r, r > .1 ? 24 : 10, r > .1 ? 16 : 6).scale(1, height / r, 1), x, y, z)
  }
  function light(x: number, y: number, z: number, color: number, intensity: number, range: number) {
    const lamp = new THREE.PointLight(color, intensity, range)
    lamp.position.set(x, y, z)
    bay.add(lamp)
  }
  const glow = document.createElement('canvas')
  glow.width = glow.height = 64
  const ctx = glow.getContext('2d')!
  const halo = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  halo.addColorStop(0, '#fff')
  halo.addColorStop(.22, '#ffffff66')
  halo.addColorStop(.58, '#ffffff14')
  halo.addColorStop(1, '#ffffff00')
  ctx.fillStyle = halo
  ctx.fillRect(0, 0, 64, 64)
  const bloom = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(glow), color: 0xff9728,
    transparent: true, opacity: .79, blending: THREE.AdditiveBlending, depthWrite: false })
  function glowAt(x: number, y: number, z: number, size: number) {
    const sprite = new THREE.Sprite(bloom)
    sprite.position.set(x, y, z)
    sprite.scale.setScalar(size)
    bay.add(sprite)
  }
  function candles(x: number, y: number, z: number) {
    drum(bronze, x, y, z, .176, .055, .198)
    for (let i = 0; i < 3; i++) {
      const h = .14 + random() * .22
      const cx = x + (i - 1) * .1, cz = z + (i === 1 ? -.065 : .046)
      candle(bay, cx, y + .0275, cz, h, .043 + .004 * i)
    }
  }

  // Overlapping fractured strata hide the ends of the exported walls. Keep
  // the original spring tunnel open all the way through the first arch.
  function rock(x: number, y: number, z: number, w: number, h: number, d: number) {
    const phase = random() * tau
    const geo = new THREE.IcosahedronGeometry(1, 2)
    const p = geo.getAttribute('position')
    const flatten = (n: number) => Math.sign(n) * Math.abs(n) ** .62
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i), b = p.getY(i), c = p.getZ(i)
      const scale = 1 + .095 * sin(7 * a + 4 * c + phase) * cos(5 * b + phase)
      p.setXYZ(i, w * (flatten(a) * scale + .18 * b), h * (flatten(b) * scale - .16 * a + .09 * c), d * flatten(c) * scale)
    }
    geo.computeVertexNormals()
    const face = random() > .56 ? limestone : schist
    if (h < .15) {
      const uv = geo.getAttribute('uv')
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), -p.getZ(i))
    }
      const material=h < .15 ? limestone : face
      if(y===-.07 && Math.abs(x-2.9)<.46+w*1.2 && Math.abs(z-7.59)<.46+d*1.1){
        // Preserve the subsequent random UV offsets in the surrounding bays.
        if(material.map){random();random()}
        geo.dispose()
        return
      }
      add(material, geo, x, y, z, h < .15 ? .44 : Math.max(w, h, d) * 2.3)
  }
  box(schist, 0, -.34, 5, 15, .36, 15)
  box(schist, 0, 7.1, 3, 15, 1, 19)
  box(schist, 0, 3, 12.48, 15, 9, 1)
  // Seal the fine cracks at the far lip of the spring vault visible only
  // above the falls at the widest vertical fields of view.
  box(schist, 0, 15, -16, 38, 1, 29)
  for (const side of [-1, 1]) {
    box(schist, 6.18 * side, 3, 3, 1, 9, 19)
    for (let z = -4; z <= 11; z += 1.62) {
      for (let j = 0; j < 4; j++) {
        const setback = z > 2 && z < 8 && j < 3
        rock(side * (setback ? 5.63 : 4.78 + random() * .5), j * 1.71, z,
          setback ? .88 : 1.23 + random() * .48, 1.3 + random() * .4, 1.18 + random() * .43)
      }
    }
    for (let i = 0; i < 42; i++) {
      const z = .5 + random() * 9.7
      const r = .07 + random() * .38
      rock(side * (z > 3.25 && z < 6.82 ? 4.96 + random() * .18 : 3.08 + random() * .72), -.07, z, r, r * 1.25, r * 1.6)
    }
    for (let i = 0; i < 6; i++) {
      rock(side * 2.96, 5.4 + random() * .38, .24 + i * 1.91, 2.32, 1.21, 2)
      rock(side * 1.18, 6.34, .24 + i * 1.91, 2.47, 1.01, 2)
    }
  }
  // A suspended, brass-caged reading lamp picks up the existing warm
  // practical on the return wall next to the apothecary.
  const lx = 2.91, ly = 1.99, lz = 2.39
  drum(bronze, lx, ly + .265, lz, .225, .154, .057)
  drum(bronze, lx, ly - .245, lz, .069, .107, .19)
  for (const y of [ly - .19, ly - .155, ly + .159, ly + .19]) {
    ring(gold, lx, y, lz, .181, .012, PI / 2)
  }
  for (let i = 0; i < 8; i++) {
    const a = tau * i / 8
    drum(bronze, lx + .18 * cos(a), ly, lz + .18 * sin(a), .012, .39)
  }
  for (let i = 0; i < 38; i++) {
    const link = new THREE.TorusGeometry(.028, .007, 5, 12).scale(1, 1.75, 1).rotateY(i % 2 * PI / 2)
    add(bronze, link, lx, ly + .38 + i * .077, lz)
  }
  candle(bay, lx, ly - .1915, lz, .235, .061)
  ball(bronze, lx, ly - .339, lz, .038, .062)

  // Continue the worn paving across the flat backing of the old camera bay.
  // Feather the near edge into the original Bed under the Grotto waymarks.
  const paving = schist.clone()
  paving.transparent = paving.vertexColors = true
  const slab = new THREE.BoxGeometry(11, .115, 8.2, 1, 1, 10)
  const positions = slab.attributes.position
  const colors = new THREE.Float32BufferAttribute(new Float32Array(positions.count * 4), 4)
  for (let i = 0; i < positions.count; i++) {
    colors.setXYZW(i, 1, 1, 1, THREE.MathUtils.clamp((positions.getZ(i) + 4.1) / .82, 0, 1))
  }
  slab.setAttribute('color', colors)
  add(paving, slab, 0, -.124, 7.6, 8.2 * .65)
  for (let row = 0; row < 13; row++) {
    for (let col = -5; col <= 5; col++) {
      const x = col * .83 + (row % 2) * .415
      const z = 3.18 + row * .69
      if (z < 4 && Math.abs(x) < 2.8) continue
      rock(x, -.151 + random() * .035, z, .49, .128, .42)
    }
  }

  // Radial voussoirs and paired shafts with stepped bases and capitals.
  function arch(r: number, spring: number) {
    for (const side of [-1, 1]) {
      const x = side * (r + .18)
      box(ashlar, x, spring / 2, 0, .41, spring, .57)
      drum(ashlar, x, spring / 2, .29, .15, spring)
      for (const [y, radius, h] of [[.2,.32,.5],[.5,.25,.1],[.6,.19,.13],
        [spring-.33,.18,.09],[spring-.2,.24,.15],[spring-.07,.32,.13]]) {
        drum(ashlar, x, y, .29, radius, h)
      }
    }
    for (let i = 0; i < 21; i++) {
      const a = i * PI / 21, b = a + .978 * PI / 21
      const outside = r + (i === 10 ? .55 : .41)
      const shape = new THREE.Shape()
      shape.absarc(0, 0, outside, a, b, false)
      shape.absarc(0, 0, r, b, a, true)
      shape.closePath()
      add(ashlar, new THREE.ExtrudeGeometry(shape, { depth: i === 10 ? .76 : .64,
        curveSegments: 2, bevelSegments: 1, bevelSize: .003, bevelThickness: .015 }), 0, spring, -.275)
    }
    ring(ashlar, 0, spring, .364, r + .18, .084, 0, 0, PI)
    ring(bronze, 0, spring, .37, r + .066, .023, 0, 0, PI)
  }
  alcove('The west door', -4.38, 5.05, PI / 2)
  arch(1.04, 2.04)
  box(iron, 0, 1.5, -.13, 2.13, 3.22, .13)
  for (let i = -5; i <= 5; i++) {
    const x = i * .189
    const h = 2.04 + Math.sqrt(1.12 - Math.max(0, Math.abs(x) - .09) ** 2)
    box(timber, x, h / 2, 0, .183, h, .14)
  }
  for (const y of [.41, 1.86, 2.14]) {
    box(iron, 0, y, .091, 2.08, .092, .06)
    for (let i = -5; i <= 5; i++) ball(bronze, i * .189, y, .127, .021)
  }
  ring(bronze, 0, 1.27, .14, .253, .028)
  ring(gold, 0, 1.27, .142, .195, .012)
  for (let i = 0; i < 8; i++) {
    const a = i * PI / 4
    box(bronze, -.34 * sin(a), 1.27 + .34 * cos(a), .114, .072, .072, .05, a + PI / 4)
  }
  ball(bronze, 0, 1.27, .174, .104)
  ring(gold, 0, 1.14, .262, .139, .022)
  for (const side of [-1, 1]) {
    box(ashlar, side * 1.48, .34, .67, .54, .82, .61)
    candles(side * 1.48, .76, .67)
  }
  light(-1.15, 1.35, 1.12, 0xffa453, 4.6, 4.8)
  light(1.35, 1.36, 1.11, 0xffad54, 4.8, 4)
  box(ashlar, 0, .027, .46, 2.38, .19, 1.04)

  alcove('Ladder and upper stacks', 4.28, 4.93, -PI / 2)
  // The shelf is exported as material groups in world space, turned 17°
  // toward the brewing table. Share its geometry, undo that turn locally.
  const cabinet = new THREE.Group()
  cabinet.rotation.y = .296
  cabinet.scale.set(.99, .89, .99)
  const pivot = new THREE.Group()
  pivot.position.set(-3.29, -.04, 2.27)
  for (const shelf of shelves) pivot.add(new THREE.Mesh(shelf.geometry, shelf.material))
  cabinet.add(pivot)
  bay.add(cabinet)
  for (const [x, y, z, h, r] of shelfCandles) candle(pivot, x, y, z, h, r)
  for (const x of [-.81, -.38]) {
    const stile = new THREE.CylinderGeometry(.041, .05, 3.69, 12).rotateX(-.248)
    add(timber, stile, x, 1.74, .835)
  }
  for (let i = 0; i < 11; i++) {
    const y = .18 + i * .314
    add(timber, new THREE.CylinderGeometry(.031, .031, .49, 12).rotateZ(PI / 2),
      -.595, y, .835 + (1.74 - y) * .253)
  }
  light(.4, 2.07, 1.08, 0xffb766, 6.8, 4.75)

  alcove('Meridian chamber', 0, 11.33, PI)
  for (const side of [-1, 1]) {
    for (let j = 0; j < 4; j++) rock(side * 3.36, j * 1.55, .15, 1.42, 1.5, 1.33)
  }
  arch(1.76, 2.85)
  const sky = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x8ad8ff).multiplyScalar(5.8), map: schist.map })
  const window = new THREE.Shape()
  window.moveTo(-1.8, 0)
  window.lineTo(1.8, 0)
  window.absarc(0, 2.85, 1.8, 0, PI, false)
  window.closePath()
  const glass = new THREE.ShapeGeometry(window)
  const uv = glass.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / (schist.map!.repeat.x * 4), uv.getY(i) / (schist.map!.repeat.y * 4.5))
  add(sky, glass, 0, 0, -.12)
  for (let i = -3; i <= 3; i++) {
    const x = i * .47, h = 2.85 + Math.sqrt(3.16 - x * x)
    box(iron, x, h / 2, -.02, .038, h, .06)
  }
  for (let i = 0; i < 8; i++) {
    const a = i * PI / 4
    ring(iron, .99 * cos(a), 2.85 + .99 * sin(a), .055, .373, .033)
  }
  ring(iron, 0, 2.85, .05, 1.37, .058)
  ring(iron, 0, 2.85, .05, .62, .038)
  box(ashlar, 0, .53, .03, 3.64, 1.13, .44)
  box(ashlar, 0, 1.12, .05, 3.68, .13, .62)
  light(0, 3.27, .56, 0x8fcaff, 8, 5.1)

  const axis = 1.56
  for (const [y, radius, height] of [[.01,1.88,.18],[.169,1.57,.15],[.313,1.25,.14]]) {
    drum(ashlar, 0, y, axis, radius, height)
    ring(bronze, 0, y + height * .41, axis, radius, .012, PI / 2)
  }
  for (const side of [-1, 1]) {
    candles(side * 1.39, 1.19, .14)
    candles(side * 1.21, .247, axis + .66)
  }
  // Turned pedestal, ecliptic, meridians and graduated bronze horizon.
  const profile = [[.54,.38],[.54,.45],[.48,.46],[.48,.5],[.36,.53],[.37,.59],
    [.27,.61],[.18,.8],[.17,.9],[.28,.94],[.32,1.01],[.32,1.07],[.15,1.12]]
  add(bronze, new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 40), 0, 0, axis)
  for (const radius of [.61, 1.046, 1.12]) ring(bronze, 0, .386, axis, radius, .009, PI / 2)
  for (let i = 0; i < 32; i++) {
    const a = i * tau / 32
    const ray = new THREE.ConeGeometry(.033, i % 4 ? .14 : .42, 4).rotateX(PI / 2).rotateY(a)
    add(bronze, ray, .836 * sin(a), .381, axis + .836 * cos(a))
  }
  const center = 2
  for (const tilt of [-.85, 0, .85, PI / 2]) ring(gold, 0, center, axis, .78, .017, tilt, .42)
  ring(bronze, 0, center, axis, .964, .047)
  ring(gold, 0, center, axis, .894, .014)
  ring(bronze, 0, center, axis, 1.06, .039, PI / 2)
  for (let i = 0; i < 72; i++) {
    const a = i * tau / 72
    box(gold, .923 * cos(a), center + .923 * sin(a), axis, i % 6 ? .054 : .181, .018, .027, a)
    if (i % 6 === 0) ball(bronze, .964 * cos(a), center + .964 * sin(a), axis + .047, .047)
  }
  add(bronze, new THREE.CylinderGeometry(.022, .022, 2.33, 12), 0, center, axis, 1, .42)
  for (let i = 0; i < 5; i++) {
    const a = i * tau / 5 + .32
    ball(i % 2 ? gold : bronze, .78 * cos(a), center + .78 * sin(a), axis, .056 + i * .01)
  }
  ball(wick, 0, center, axis, .159)
  ring(bronze, 0, center, axis, .225, .013)
  glowAt(0, center, axis + .172, 1.48)
  light(0, center, axis, 0xffa846, 5.3, 4.9)
  light(-1.38, 1.25, 2.77, 0xffb465, 7.4, 4.8)
  light(1.54, 1.39, 2.54, 0xffb862, 6.2, 5.5)
  // Each journal station faces the path. Keep the fittings in local space
  // so the backboards meet the irregular stone at both ends of the passage.
  function station(name: string, x: number, z: number, yaw: number, y: number, dial: boolean) {
    alcove(name, x, z, yaw)
    for (let i = -3; i <= 3; i++) {
      box(timber, i * .162, y, -.086, .158, 1.62 - i*i*.031, .21)
    }
    for (const side of [-1, 1]) {
      box(bronze, side * .52, y, .042, .032, 1.34, .036)
      for (const dy of [-.62, 0, .62]) ball(gold, side * .52, y + dy, .067, .026)
      box(timber, side * .41, y - .79, .157, .076, .45, .076, 0)
    }
    box(timber, 0, y - .61, .081, 1.36, .106, .64)
    box(bronze, 0, y - .61, .41, 1.37, .021, .02)
    if (dial) {
      // Hammered solar calendar with a crescent and graduated outer rim.
      for (const r of [.43, .36, .153]) ring(r === .36 ? gold : bronze, 0, y+.14, .071, r, .016)
      for (let i = 0; i < 24; i++) {
        const a = tau * i / 24
        box(i % 3 ? bronze : gold, .305*cos(a), y+.14+.305*sin(a), .077,
          i % 3 ? .055 : .17, .019, .025, a)
      }
      ring(gold, .052, y+.16, .093, .116, .028, 0, PI*.54, PI*1.17)
      ball(gold, .06, y+.17, .092, .032)
    } else {
      for (const dy of [-.04, .46]) {
        box(timber, 0, y+dy, .128, 1.17, .065, .31)
        for (let i = -2; i <= 2; i++) {
          const h = .105 + random()*.126
          const jar = i % 2 ? bronze : iron
          drum(jar, i*.205, y+dy+.033+h/2, .153, .083, h)
          drum(jar, i*.205, y+dy+.057+h, .153, .084, .05, .038)
          drum(gold, i*.205, y+dy+.09+h, .153, .046, .025)
          drum(timber, i*.205, y+dy+.12+h, .153, .032, .04)
          ring(gold, i*.205, y+dy+.067, .153, .083, .005, PI/2)
        }
      }
    }
    candles(-.29, y-.53, .21)
    // Clear both arch shelves for the actual relics. Generate the same UV
    // sequence for the other stations, then omit these stacks from their batch.
    const archShelf=name==='Tide calendar'||name==='Archivum end panel'
    const lengths=new Map([...batches].map(([material,parts])=>[material,parts.length]))
    for (let j=0; j<3; j++) {
      box(j===1 ? iron : timber, .281+j*.019, y-.506+j*.096, .218, .39, .094, .33)
      for (const dx of [-.12,.12]) box(gold, .281+j*.019+dx, y-.506+j*.096, .387, .014, .079, .012)
    }
    if(archShelf)for(const [mat,parts] of batches)parts.splice(lengths.get(mat)??0).forEach(g=>g.dispose())
    light(-.23, y-.12, .55, 0xffb56a, 1.48, 2.92)
  }

  station('Tide calendar', -1.26, -3.26, PI/2, 1.49, true)
  station('Spring salts', 1.98, -5.04, -PI/2, 1.62, false)
  station('Archivum end panel', 1.77, -2.77, -PI/2, 1.51, true)
  station('Ink cupboard', -2.62, -.49, PI/2, 1.59, false)
  station('Observatory calendar', 2.47, 8.97, -PI*.72, 1.8, true)
  station('Bindings and dyes', 3.88, 6.7, -PI/2, 1.72, false)
  flush()
}
