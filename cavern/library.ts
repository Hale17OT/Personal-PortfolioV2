import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const cycle = 36
type Pose = [x: number, y: number, z: number, pitch: number, yaw: number, roll: number, gesture: number]
type Cue = [seconds: number, pose: Pose]
type Rig = { root: THREE.Group; park: Pose; cues: Cue[]; articulate: (gesture: number, time: number) => void }

const lowerStack: Pose = [2.506, 2.250, -2.481, 0, -.265, 0, 0]
const upperStack: Pose = [2.506, 2.839, -2.481, 0, -.265, 0, 0]
const ink: Pose = [-.674, 1.002, .715, .09, -.12, -.54, 0]
const deskFront: Pose = [-1.025, .943, 1.412, 0, .08, 1.51, 0]
const deskEdge: Pose = [-1.617, .949, 1.548, 0, -.08, 1.52, 0]

const brownFlight: Cue[] = [
  [0, [1.304, 2.137, -1.01, .23, -.68, .04, .23]],
  [2.8, [1.657, 2.384, -1.02, .28, -.37, -.17, .29]],
  [6.4, [1.889, 2.488, -1.12, .37, -.14, .17, 1]],
  [10.3, [2.209, 2.416, -1.49, .18, -.32, .13, .64]],
  [13.2, [2.488, 2.326, -2.064, .05, -.267, .03, 0]],
  [15.8, lowerStack],
  [23.6, lowerStack],
  [25.5, [2.506, 2.319, -2.154, -.045, -.267, 0, 0]],
  [28.6, [2.217, 2.471, -1.524, .12, -.39, -.16, .48]],
  [32.3, [1.777, 2.428, -1.251, .15, -.36, -.24, .41]],
]
const greenFlight: Cue[] = [
  [0, [2.418, 2.942, -1.91, .09, -.36, .12, .15]],
  [2.6, [2.506, 2.909, -2.142, .02, -.265, .04, 0]],
  [4.9, upperStack],
  [10, upperStack],
  [12.3, [2.506, 2.919, -2.149, -.03, -.267, -.04, 0]],
  [15.6, [2.278, 2.674, -1.47, .19, -.38, -.18, .54]],
  [19.8, [1.944, 2.487, -1.065, .37, -.22, -.08, 1]],
  [24, [2.033, 2.493, -1.493, .28, -.1, .17, .72]],
  [29, [2.284, 2.676, -1.73, .11, -.28, .17, .37]],
  [33.2, [2.409, 2.911, -1.944, .08, -.35, .13, .15]],
]
const ivoryQuill: Cue[] = [
  [0, ink], [4.1, ink],
  [6.5, [-.669, 1.18, .748, .06, -.14, -.64, .34]],
  [9.7, [-.708, 1.16, 1.112, -.09, .11, -.85, .5]],
  [12, [-.829, .993, 1.206, -.06, .41, -.83, .28]],
  [16.1, [-.734, 1.015, 1.256, -.04, .44, -.97, .39]],
  [18.6, [-.673, 1.178, 1.062, .08, .22, -.67, .7]],
  [22, [-.674, 1.169, .728, .09, -.12, -.54, .25]],
  [24.2, ink], [25.1, ink],
  [26.6, [-.674, 1.102, .721, .06, -.12, -.61, .48]],
  [28.7, ink],
]
const tawnyQuill: Cue[] = [
  [0, deskFront], [8.1, deskFront],
  [10.5, [-1.041, 1.049, 1.437, -.19, .07, 1.15, .48]],
  [14.5, [-1.135, .997, 1.398, -.06, -.22, 1.35, .68]],
  [17.5, [-1.285, .949, 1.357, .08, -.29, 1.29, .23]],
  [22, [-1.144, .965, 1.369, .13, -.16, 1.22, .5]],
  [25.6, [-1.002, 1.1, 1.444, .21, .02, 1.14, .71]],
  [28.5, deskFront],
]
const grayQuill: Cue[] = [
  [0, deskEdge], [17.9, deskEdge],
  [20.2, [-1.678, 1.067, 1.56, .17, .02, 1.23, .54]],
  [23.3, [-1.733, 1.165, 1.545, .11, .21, .92, .64]],
  [26.1, [-1.715, .965, 1.524, .04, .11, 1.12, .26]],
  [29.5, [-1.616, 1.043, 1.54, -.05, -.08, 1.32, .48]],
  [32.3, deskEdge],
]

function ease(value: number) {
  const t = THREE.MathUtils.clamp(value, 0, 1)
  return t * t * (3 - 2 * t)
}

// Monotone Hermite tangents stop at holds and prevent overshooting the shelf or ink surface.
function tangent(before: number, after: number) {
  return before * after > 0 ? 2 * before * after / (before + after) : 0
}

function sample(cues: Cue[], seconds: number, pose: Float64Array) {
  const count = cues.length
  let index = count - 1
  while (seconds < cues[index][0]) index--
  const from = cues[index]
  const to = cues[(index + 1) % count]
  const previous = cues[(index + count - 1) % count]
  const next = cues[(index + 2) % count]
  const fromTime = from[0]
  const toTime = to[0] + (index === count - 1 ? cycle : 0)
  const previousTime = previous[0] - (index === 0 ? cycle : 0)
  const nextTime = next[0] + (index >= count - 2 ? cycle : 0)
  const length = toTime - fromTime
  const t = (seconds - fromTime) / length
  const t2 = t * t
  const t3 = t2 * t
  for (let axis = 0; axis < pose.length; axis++) {
    const start = from[1][axis]
    const finish = to[1][axis]
    const slope = (finish - start) / length
    const startVelocity = tangent((start - previous[1][axis]) / (fromTime - previousTime), slope)
    const endVelocity = tangent(slope, (next[1][axis] - finish) / (nextTime - toTime))
    pose[axis] = start + (finish - start) * (3 * t2 - 2 * t3)
      + length * (startVelocity * (t3 - 2 * t2 + t) + endVelocity * (t3 - t2))
  }
}

function mountBatch(group: THREE.Group, material: THREE.Material, pieces: THREE.BufferGeometry[]) {
  const geometry = mergeGeometries(pieces)
  for (const piece of pieces) piece.dispose()
  if (!geometry) throw new Error('Could not batch the library rig geometry')
  group.add(new THREE.Mesh(geometry, material))
}

function box(w: number, h: number, d: number, x: number, y: number, z: number) {
  return new THREE.BoxGeometry(w, h, d).toNonIndexed().translate(x, y, z)
}

function board(w: number, h: number, d: number, x: number, y: number, radius: number) {
  return new RoundedBoxGeometry(w, h, d, 2, radius).translate(x, y, 0)
}

function spineBand(radius: number, depth: number, y: number, z: number) {
  return new THREE.CylinderGeometry(radius, radius, depth, 18, 1)
    .toNonIndexed().rotateX(Math.PI / 2).translate(0, y, z)
}

function grain() {
  const size = 128
  const pixels = new Uint8Array(size * size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const hash = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
      const pores = Math.sin(x * .43 + Math.sin(y * .59)) * Math.cos(y * .71 - Math.sin(x * .49))
      pixels[y * size + x] = 128 + pores * 65 + (hash - Math.floor(hash) - .5) * 49
    }
  }
  const texture = new THREE.DataTexture(pixels, size, size, THREE.RedFormat)
  texture.generateMipmaps = true
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.needsUpdate = true
  return texture
}

function manuscript(motif: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 384
  const pen = canvas.getContext('2d')
  if (pen) {
    const wash = pen.createRadialGradient(116, 169, 30, 130, 192, 210)
    wash.addColorStop(0, '#dfc699')
    wash.addColorStop(.65, '#cdb183')
    wash.addColorStop(1, '#8b6744')
    pen.fillStyle = wash
    pen.fillRect(0, 0, 256, 384)
    pen.lineWidth = 1.1
    pen.strokeStyle = '#866649'
    pen.strokeRect(25, 24, 206, 335)
    pen.strokeRect(29, 28, 198, 327)
    pen.strokeStyle = '#775439'
    for (const radius of [32, 37, 43]) {
      pen.beginPath()
      pen.arc(128, 101, radius, 0, Math.PI * 2)
      pen.stroke()
    }
    for (let i = 0; i < 12; i++) {
      const angle = i * Math.PI / 6 + motif * .21
      pen.beginPath()
      pen.moveTo(128 + Math.cos(angle) * 47, 101 + Math.sin(angle) * 47)
      pen.lineTo(128 + Math.cos(angle + .5) * 26, 101 + Math.sin(angle + .5) * 26)
      pen.lineTo(128, 101)
      pen.stroke()
    }
    // Broken strokes suggest tiny manuscript hands without stamping legible copy on the spread.
    for (let row = 0; row < 13; row++) {
      let x = 40
      for (let word = 0; word < 8; word++) {
        const length = 7 + Math.floor(12 * Math.abs(Math.sin(row * 3.21 + word * 8.47 + motif)))
        const y = 168 + row * 13
        pen.beginPath()
        pen.moveTo(x, y)
        for (let stroke = 1; stroke <= length; stroke += 2) {
          pen.lineTo(x + stroke, y - 1 - 3.5 * Math.abs(Math.sin(stroke * 1.17 + word + row)))
        }
        pen.lineTo(x + length, y)
        pen.stroke()
        x += length + 5
      }
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function tooling(width: number, depth: number, y: number, motif: number) {
  const pieces: THREE.BufferGeometry[] = []
  for (const inset of [.022, .034]) {
    for (const z of [-depth / 2 + inset, depth / 2 - inset]) {
      pieces.push(box(width - 2 * inset, .0014, .0018, width / 2, y, z))
    }
    for (const x of [inset, width - inset]) {
      pieces.push(box(.0018, .0014, depth - 2 * inset, x, y, 0))
    }
  }
  for (const x of [.046, width - .046]) {
    for (const z of [-depth / 2 + .046, depth / 2 - .046]) {
      pieces.push(new THREE.TorusGeometry(.0103, .00135, 5, 10)
        .toNonIndexed().rotateX(-Math.PI / 2).translate(x, y, z))
    }
  }
  for (const radius of [.033, .047, .052]) {
    pieces.push(new THREE.TorusGeometry(radius, .00135, 5, motif === 0 ? 24 : 8)
      .toNonIndexed().rotateX(-Math.PI / 2).translate(width / 2, y, 0))
  }
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4
    pieces.push(new THREE.BoxGeometry(.017, .0015, .0023).toNonIndexed()
      .translate(.021, 0, 0).rotateY(angle).translate(width / 2, y, 0))
  }
  return pieces
}

function book(name: string, width: number, depth: number, color: number, motif: number,
  bumpMap: THREE.Texture, gilt: THREE.MeshStandardMaterial, cues: Cue[], park: Pose): Rig {
  const root = new THREE.Group()
  root.name = name
  const binding = new THREE.Group()
  binding.position.x = -width / 2
  const cover = new THREE.Group()
  cover.position.y = .088
  root.add(binding)
  binding.add(cover)
  const leather = new THREE.MeshStandardMaterial({ color, roughness: .69, bumpMap, bumpScale: .004 })
  const paper = new THREE.MeshStandardMaterial({ color: 0xb7a181, roughness: .88 })
  const edge = new THREE.MeshStandardMaterial({ color: 0x796144, roughness: .9 })
  const writing = new THREE.MeshStandardMaterial({ map: manuscript(motif), roughness: .85, side: THREE.DoubleSide })
  const back = [board(width, .016, depth, width / 2, .008, .007), spineBand(.045, depth, .045, 0)]
  const bands: THREE.BufferGeometry[] = []
  for (const z of [-.41, -.29, .29, .41]) {
    back.push(spineBand(.048, .012, .045, z * depth))
    bands.push(new THREE.TorusGeometry(.0484, .00165, 5, 18)
      .toNonIndexed().translate(0, .045, z * depth + .003))
  }
  mountBatch(binding, leather, back)
  mountBatch(binding, gilt, bands)
  mountBatch(cover, leather, [board(width, .016, depth, width / 2, .003, .007)])
  mountBatch(cover, gilt, tooling(width, depth, .0115, motif))

  const pageWidth = width - .032
  const pageDepth = depth - .037
  for (const [hinge, sign] of [[binding, 1], [cover, -1]] as const) {
    const middle = sign === 1 ? .035 : -.020
    const sheets: THREE.BufferGeometry[] = []
    mountBatch(hinge, paper, [board(pageWidth, .028, pageDepth, width / 2, middle, .004)])
    for (let i = 0; i < 13; i++) {
      const y = middle - .012 + i * .002
      const reach = pageWidth + .0014 + .0014 * Math.sin(i * 12.73)
      sheets.push(box(.0015, .00062, pageDepth - .004, (width + reach) / 2, y, 0))
      for (const z of [-1, 1]) sheets.push(box(reach - .004, .00062, .0015, width / 2, y, z * pageDepth / 2))
    }
    mountBatch(hinge, edge, sheets)
    const face = new THREE.PlaneGeometry(pageWidth - .004, pageDepth - .004)
      .rotateX(-sign * Math.PI / 2).translate(width / 2, middle + sign * .0141, 0)
    hinge.add(new THREE.Mesh(face, writing))
  }

  const sheet = new THREE.PlaneGeometry(pageWidth, pageDepth, 14, 8)
  const vertices = sheet.getAttribute('position')
  const uv = sheet.getAttribute('uv')
  const normals = sheet.getAttribute('normal')
  if (vertices instanceof THREE.BufferAttribute) vertices.setUsage(THREE.DynamicDrawUsage)
  if (normals instanceof THREE.BufferAttribute) normals.setUsage(THREE.DynamicDrawUsage)
  sheet.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .10, 0), Math.hypot(width, depth / 2) + .08)
  const leaf = new THREE.Mesh(sheet, writing)
  binding.add(leaf)
  let previousOpen = -1
  let previousTurn = -1
  return {
    root, park, cues,
    articulate(gesture, time) {
      const open = 2.73 * ease(gesture)
      cover.rotation.z = open
      leaf.visible = open > .22
      if (!leaf.visible) return
      const start = motif === 0 ? 5 : 18
      const turn = ease((time - start) / 3.5)
      if (previousOpen === open && previousTurn === turn) return
      previousOpen = open
      previousTurn = turn
      const bow = Math.sin(Math.PI * turn) * ease(open / 1.5)
      const angle = .012 + (open - .012) * turn
      const sine = Math.sin(angle)
      const cosine = Math.cos(angle)
      const hingeX = .037 * Math.sin(open) * turn
      const hingeY = THREE.MathUtils.lerp(.051, .088 - .037 * Math.cos(open), turn)
      for (let i = 0; i < vertices.count; i++) {
        const u = uv.getX(i)
        const v = uv.getY(i)
        const span = .018 + u * pageWidth
        const curl = Math.sin(Math.PI * u) * (.003 * (1 - turn) + .068 * bow)
          + .017 * bow * u * u * (v - .36)
        vertices.setXYZ(i, hingeX + span * cosine - curl * sine, hingeY + span * sine + curl * cosine,
          (v - .5) * pageDepth + .010 * bow * u * Math.sin(Math.PI * v))
      }
      vertices.needsUpdate = true
      sheet.computeVertexNormals()
    },
  }
}

function feather(color: number, length: number) {
  const positions: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  const base = new THREE.Color(color)
  const tint = new THREE.Color()
  const shaft = new THREE.Color(0xc7ad7e)
  function vertex(x: number, y: number, z: number, ink: THREE.Color, light: number) {
    positions.push(x, y, z)
    tint.copy(ink).multiplyScalar(light)
    colors.push(tint.r, tint.g, tint.b)
  }
  const shaftX = (t: number) => .066 * t * t - .009 * t
  const shaftZ = (t: number) => .022 * t * t
  const sides = 8
  for (let j = 0; j <= 24; j++) {
    const t = j / 24
    const radius = j === 0 || j === 24 ? .00055 : .0054 * (1 - t * .87)
    for (let k = 0; k < sides; k++) {
      const a = Math.PI * 2 * k / sides
      vertex(shaftX(t) + radius * Math.cos(a), length * t, shaftZ(t) + radius * Math.sin(a), shaft, j <= 1 ? .25 : .91)
      if (j === 0) continue
      const left = (j - 1) * sides + k
      const right = (j - 1) * sides + (k + 1) % sides
      indices.push(left, left + sides, right, right, left + sides, right + sides)
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 58; i++) {
      const u = i / 58
      const root = .195 + .773 * u
      const split = i === 13 || i === 31 || i === 44 || i === 51
      const naturalWidth = .055 * Math.pow(Math.sin(Math.PI * u), .64) + .002
      const width = naturalWidth * (side === 1 ? 1 : .68) * (split ? .73 : 1)
      const start = positions.length / 3
      for (let edge = 0; edge < 2; edge++) {
        for (let column = 0; column <= 3; column++) {
          const v = column / 3
          const t = root + edge * (split ? .010 : .016) + v * (.143 - .115 * u) * (1 - u ** 6)
          const shade = .90 + .13 * Math.sin(i * 7.133) + .09 * Math.sin(i * .53)
          vertex(shaftX(t) + width * v * side, length * t,
            shaftZ(t) + .012 * v * v - .009 * v + edge * .0005,
            base, shade * (side === 1 ? 1 : .82) * (.71 + v * .33))
        }
      }
      for (let column = 0; column < 3; column++) {
        const a = start + column
        if (side === 1) indices.push(a, a + 1, a + 4, a + 1, a + 5, a + 4)
        else indices.push(a, a + 4, a + 1, a + 1, a + 4, a + 5)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  const flexed = positions.slice()
  for (let i = 0; i < flexed.length; i += 3) {
    const bend = (flexed[i + 1] / length) ** 2
    flexed[i] += .023 * bend
    flexed[i + 2] -= .048 * bend
  }
  geometry.morphAttributes.position = [new THREE.Float32BufferAttribute(flexed, 3)]
  geometry.computeVertexNormals()
  return geometry
}

function quill(name: string, color: number, length: number, cues: Cue[], park: Pose): Rig {
  const root = new THREE.Group()
  root.name = name
  const featherMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .77 })
  const mesh = new THREE.Mesh(feather(color, length), featherMaterial)
  root.add(mesh)
  const flex = mesh.morphTargetInfluences!
  return {
    root, park, cues,
    articulate(gesture, time) {
      flex[0] = gesture * (.67 + .26 * Math.sin(time * 4.2 + length * 11))
    },
  }
}

function removeBakedFeather(model: THREE.Object3D) {
  model.traverse(part => {
    // The Phase 3 export merged the shaft and vanes into the writing desk's vellum batch.
    if (!(part instanceof THREE.Mesh) || !part.name.startsWith('Scriptorium') || !part.name.endsWith('Vellum')) return
    const geometry = part.geometry
    const positions = geometry.getAttribute('position')
    const index = geometry.getIndex()
    if (!index) return
    const featherVertex = new Uint8Array(positions.count)
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i)
      const y = positions.getY(i)
      const z = positions.getZ(i)
      featherVertex[i] = Number(x > -.69 && x < -.33 && y > .965 && y < 1.38 && z > .58 && z < .755)
    }
    const remaining: number[] = []
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2)
      if (!(featherVertex[a] && featherVertex[b] && featherVertex[c])) remaining.push(a, b, c)
    }
    if (remaining.length !== index.count) geometry.setIndex(remaining)
  })
}

export function createLibrary(scene: THREE.Scene, model: THREE.Object3D): (seconds: number, activity: number) => void {
  const oldBook = model.getObjectByName('FlyingBook')
  if (oldBook) oldBook.visible = false
  removeBakedFeather(model)
  const leatherGrain = grain()
  const gilt = new THREE.MeshStandardMaterial({ color: 0xb58348, roughness: .48, metalness: .58 })
  const group = new THREE.Group()
  group.name = 'Animated library and writing quills'
  const rigs = [
    book('Cordovan folio', .329, .398, 0x643720, 0, leatherGrain, gilt, brownFlight, lowerStack),
    book('Moss calfskin folio', .245, .322, 0x414437, 1, leatherGrain, gilt, greenFlight, upperStack),
    quill('Ivory inkwell quill', 0xe1ca9f, .466, ivoryQuill, ink),
    quill('Tawny desk quill', 0xa77a4e, .345, tawnyQuill, deskFront),
    quill('Gray desk quill', 0x9d9280, .293, grayQuill, deskEdge),
  ]
  for (const rig of rigs) group.add(rig.root)
  scene.add(group)
  const pose = new Float64Array(7)
  function frame(seconds: number, activity: number) {
    const time = ((seconds % cycle) + cycle) % cycle
    const weight = THREE.MathUtils.clamp(activity, 0, 1)
    const gestureWeight = ease((weight - .26) / .74)
    for (const rig of rigs) {
      sample(rig.cues, time, pose)
      for (let axis = 0; axis < 6; axis++) {
        pose[axis] = THREE.MathUtils.lerp(rig.park[axis], pose[axis], weight)
      }
      rig.root.position.set(pose[0], pose[1], pose[2])
      rig.root.rotation.set(pose[3], pose[4], pose[5], 'YXZ')
      rig.articulate(pose[6] * gestureWeight, time)
    }
  }
  frame(0, 1)
  return frame
}
