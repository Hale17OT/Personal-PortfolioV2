import * as THREE from 'three'

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const color = (hex: number) => new THREE.Color(hex)
const smooth = THREE.MathUtils.smoothstep
const tau = Math.PI * 2
const cream = color(0xffe6bd)
const soot = color(0x281d1d)
type Section = [x: number, y: number, z: number, width: number, height: number]
type Sample = (t: number, angle: number) => [THREE.Vector3, THREE.Color]

// Cross sections follow the spine in plan. All sculpting dimensions are in mm.
function loft(sections: Section[]) {
  const spine = new THREE.CatmullRomCurve3(sections.map(([x, y, z]) => v(x, y, z)))
  const radii = new THREE.CatmullRomCurve3(sections.map(([, , , w, h], i) => v(w, h, i)), false, 'catmullrom')
  return (t: number) => {
    const center = spine.getPoint(t)
    const direction = spine.getTangent(t)
    const side = v(direction.z, 0, -direction.x).normalize()
    const { x: w, y: h } = radii.getPoint(t)
    return (x: number, y: number) => {
      const p = center.clone().addScaledVector(side, x * w)
      p.y += y * h
      return p
    }
  }
}

// One indexed surface per moving part, including the tapered guard hairs.
class Coat {
  private positions: number[] = []
  private colors: number[] = []
  private faces: number[] = []
  private locks: [number, number, number][] = []
  private seed = 237

  private random() {
    this.seed = (1664525 * this.seed + 1013904223) >>> 0
    return this.seed / 4294967296
  }

  private vertex(p: THREE.Vector3, c: THREE.Color) {
    this.positions.push(p.x, p.y, p.z)
    this.colors.push(c.r, c.g, c.b)
  }

  surface(rows: number, sides: number, sample: Sample, fur = 0) {
    const start = this.positions.length / 3
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j < sides; j++) {
        const [p, c] = sample(i / rows, tau * j / sides)
        this.vertex(p, fur ? c.clone().multiplyScalar(.83 + .34 * this.random()) : c)
        if (i === rows) continue
        const a = start + i * sides + j
        const b = start + i * sides + (j + 1) % sides
        this.faces.push(a, b, a + sides, b, b + sides, a + sides)
        if (fur && i > 0 && p.y > 22) this.locks.push([a, a + sides, fur])
      }
    }
    const end = start + rows * sides
    for (let j = 1; j < sides - 1; j++) {
      this.faces.push(start, start + j + 1, start + j, end, end + j, end + j + 1)
    }
  }

  mesh(material: THREE.Material) {
    const geometry = new THREE.BufferGeometry()
    geometry.setIndex(this.faces)
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    geometry.computeVertexNormals()
    const normals = Array.from(geometry.getAttribute('normal').array)
    // Comb along the surface, retaining the undercoat normals for soft lighting.
    for (const [a, b, length] of this.locks) {
      const root = new THREE.Vector3().fromArray(this.positions, a * 3)
      const normal = new THREE.Vector3().fromArray(normals, a * 3)
      const tangent = new THREE.Vector3().fromArray(this.positions, b * 3).sub(root).normalize()
      const across = tangent.clone().cross(normal).normalize()
      const dye = new THREE.Color().fromArray(this.colors, a * 3)
      for (let i = 0; i < 2; i++) {
        const base = root.clone().addScaledVector(across, (this.random() - .5) * 9)
          .addScaledVector(normal, -.8).addScaledVector(tangent, -this.random() * 4)
        const size = length * (.46 + this.random() * .68)
        const tip = base.clone().addScaledVector(tangent, size)
          .addScaledVector(normal, size * (.16 + this.random() * .27))
          .addScaledVector(across, size * (this.random() - .5) * .43)
        const index = this.positions.length / 3
        this.vertex(base, dye)
        this.vertex(base.clone().addScaledVector(across, size * .19), dye)
        this.vertex(tip, dye.clone().multiplyScalar(.66 + this.random() * .95))
        for (let k = 0; k < 3; k++) normals.push(normal.x, normal.y, normal.z)
        this.faces.push(index, index + 1, index + 2)
      }
    }
    geometry.setIndex(this.faces)
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    return new THREE.Mesh(geometry, material)
  }
}

function torso(coat: Coat) {
  const spine = loft([
    [-134, 120, -5, 4, 6], [-178, 117, -35, 88, 94], [-171, 108, -97, 108, 111],
    [-84, 103, -130, 111, 121], [12, 98, -110, 104, 111], [78, 103, -47, 95, 116],
    [121, 97, 45, 107, 114], [125, 76, 110, 97, 85], [89, 58, 153, 5, 6],
  ])
  coat.surface(44, 32, (t, a) => {
    const y = Math.sin(a)
    const x = Math.cos(a)
    const p = spine(t)(x, y)
    p.y = Math.max(-10, p.y)
    const c = color(0x9a411f).lerp(color(0xdf7630), smooth(y, -.55, .82))
      .lerp(color(0x713c31), smooth(y, .67, 1) * (.42 + .15 * Math.cos(t * 25)))
      .lerp(cream, (1 - smooth(t, .09, .32)) * smooth(-x, .1, .86))
    return [p, c.multiplyScalar(.32 + .68 * smooth(p.y, 0, 100))]
  }, 19)
}

function brush(coat: Coat) {
  const tail = loft([
    [159, 88, 25, 3, 3], [190, 79, 102, 40, 45], [161, 79, 164, 61, 61],
    [85, 79, 196, 74, 65], [-4, 69, 193, 69, 61], [-79, 57, 160, 61, 53],
    [-144, 48, 127, 44, 43], [-199, 35, 123, 24, 27], [-237, 24, 140, 1, 1],
  ])
  coat.surface(46, 30, (t, a) => {
    const y = Math.sin(a)
    const p = tail(t)(Math.cos(a), y)
    const streak = t + .023 * Math.sin(a * 9 + 3 * t) + .017 * Math.cos(17 * a)
    const c = color(0x8a3720).lerp(color(0xdf792e), smooth(y, -.55, .76))
      .lerp(soot, .76 * smooth(streak, .34, .61))
      .lerp(cream, smooth(streak, .58, .73))
    return [p, c.multiplyScalar(.35 + .65 * smooth(p.y, 14, 88))]
  }, 22)
}

function forepaws(coat: Coat) {
  for (const x of [-258, -210]) {
    const end = x === -258 ? 94 : 118
    const paw = loft([
      [x + 44, 87, -63, 7, 6], [x + 11, 52, -12, 31, 35], [x, 28, 40, 21, 25],
      [x, 20, end - 16, 25, 21], [x + 3, 17, end, 18, 15], [x + 5, 16, end + 6, 1, 1],
    ])
    coat.surface(20, 24, (t, a) => {
      const x = Math.cos(a)
      const groove = Math.pow(Math.cos(x * 6.3), 8) * smooth(t, .59, .77)
      const p = paw(t)(x, Math.sin(a) * (1 - groove * .18))
      p.z -= groove * 4
      return [p, color(0x9d4226).lerp(soot, smooth(t, .1, .57))
        .lerp(color(0x694a3a), smooth(t, .5, .93)).multiplyScalar(1 - groove * .6)]
    })
  }
}

const skull = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(.07, .37, -.14, 'YXZ'))
  .setPosition(-143, 150, -6)

function face(coat: Coat) {
  const profile = loft([
    [0, 1, -88, 2, 3], [0, 0, -55, 78, 65], [0, -1, -11, 98, 79],
    [0, -5, 26, 86, 72], [0, -13, 53, 63, 56], [0, -27, 74, 42, 37],
    [0, -38, 104, 30, 25], [0, -43, 132, 21, 18], [0, -42, 144, 3, 4],
  ])
  function contour(t: number, a: number, lift = 0) {
    const x = Math.cos(a)
    const y = Math.sin(a)
    const cheek = Math.exp(-((t - .36) ** 2 + (y + .24) ** 2) * 13)
    const orbit = Math.exp(-((t - .5) ** 2 * 155 + (y - .36) ** 2 * 15))
    const p = profile(t)(x * (1 + .12 * cheek - .085 * orbit), y)
    p.x += x * lift
    p.y += y * lift
    return p.applyMatrix4(skull)
  }
  coat.surface(40, 48, (u, a) => {
    // Hair fans away from the bridge towards the ruff.
    const t = 1 - u
    const y = -Math.sin(a)
    const band = Math.exp(-((t - .52) ** 2 * 85 + (y - .31) ** 2 * 16))
    const brow = Math.exp(-((t - .46) ** 2 * 152 + (y - .66) ** 2 * 38))
    const c = color(0xd76421).lerp(color(0xf49039), Math.max(0, y))
      .lerp(cream, 1 - smooth(y + .075 * Math.cos(t * 16), -.26, .14))
      .lerp(soot, band * .81).lerp(cream, brow * .74)
    return [contour(t, -a), c.multiplyScalar(.56 + .44 * smooth(y, -.68, .2))]
  }, 9)

  for (const side of [-1, 1]) {
    // Taper both ends of the closed lid into the orbital hollow.
    coat.surface(16, 8, (u, a) => {
      const width = .005 + .055 * Math.sin(Math.PI * u)
      const angle = .55 - .33 * u - .1 * Math.sin(Math.PI * u) + width * Math.cos(a)
      return [contour(.425 + .159 * u, side === 1 ? angle : Math.PI - angle,
        1.7 - side * Math.sin(a) * width * 42), color(0x170f11)]
    })
    for (let i = 0; i < 5; i++) {
      const root = contour(.72 + .024 * i, side === 1 ? -.11 : Math.PI + .11)
      coat.surface(6, 4, (t, a) => {
        const r = .68 - .63 * t
        const p = root.clone().add(v(side * t * (55 + 4 * i),
          (i - 1) * 7 * t - 14 * t * t + r * Math.cos(a),
          -t * t * (42 - 8 * i) + side * r * Math.sin(a)))
        return [p, color(0xccaa81)]
      })
    }
  }
  const nose = loft([[0, -39, 127, 5, 4], [0, -38, 135, 20, 14],
    [0, -38, 146, 18, 12], [0, -39, 151, 8, 7], [0, -40, 152, 1, 1]])
  coat.surface(12, 24, (t, a) => {
    const y = Math.sin(a)
    const p = nose(t)(Math.cos(a) * (1 + y * .28), y)
    const nostril = Math.exp(-((Math.abs(p.x) - 12) ** 2 + (p.y + 36) ** 2) / 14)
    p.z -= nostril * 4
    return [p.applyMatrix4(skull), color(0x191619).lerp(color(0x685655), smooth(y, .67, 1))
      .multiplyScalar(1 - nostril)]
  })
}

function pinna(side: number, material: THREE.Material) {
  const ear = new Coat()
  // A folded rim encloses a hollow, backlit concha. The color falloff is baked
  // into the cup so it stays luminous without another light in the chamber.
  ear.surface(20, 32, (t, a) => {
    const x = Math.cos(a)
    const front = -Math.sin(a)
    const width = 44 * Math.pow(1 - t, .75) * (.84 + .35 * Math.sin(t * Math.PI))
      * (.48 + .52 * smooth(t, 0, .18)) + .6
    const inner = smooth(front, .32, .72) * smooth(t, .06, .23) * (1 - smooth(t, .64, .95))
    const rim = smooth(front, .05, .4) * (1 - smooth(front, .4, .8))
    const z = width * (.52 * front - .81 * Math.max(front, 0) ** 3)
    const p = v(x * width + side * t * t * 11, t * 110, z - t * t * 10)
    const c = color(0x633123).lerp(soot, smooth(t, .25, .94))
      .lerp(color(0xf7b776), .77 * rim * (1 - t ** 3))
      .lerp(color(0xff6733), inner).lerp(color(0xffd579), inner * (1 - t) ** 2)
    return [p, c]
  })
  const mesh = ear.mesh(material)
  mesh.position.set(56 * side, 39, -6).applyMatrix4(skull)
  return mesh
}

function contact() {
  const geometry = new THREE.PlaneGeometry(720, 594, 24, 20)
  geometry.rotateX(-Math.PI / 2)
  const positions = geometry.getAttribute('position')
  const colors = []
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i)
    const z = positions.getZ(i)
    // Follow the fall of the hearth-side stone towards the camera.
    positions.setY(i, 11 + .032 * x - .08 * z)
    const radius = Math.hypot((x + 23) / 342, (z - .25 * x) / 278)
    colors.push(.009, .004, .003, .86 * (1 - smooth(radius, .55, 1)))
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4))
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    transparent: true, vertexColors: true, depthWrite: false,
  }))
}

export function createFox(scene: THREE.Scene): (seconds: number, alert: number, visible: boolean) => void {
  const fox = new THREE.Group()
  fox.name = 'Blind fox'
  // Center on the flat stone beside the hearth, clear of the bottom controls.
  fox.position.set(.39, .012, -.32)
  fox.scale.set(.00109, .001, .001)
  const fur = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92 })
  const resting = new Coat()
  brush(resting)
  forepaws(resting)
  face(resting)
  const back = new Coat()
  torso(back)
  const ribs = back.mesh(fur)
  const amber = new THREE.MeshBasicMaterial({ vertexColors: true })
  const left = pinna(-1, amber)
  const right = pinna(1, amber)
  fox.add(resting.mesh(fur), ribs, left, right, contact())
  scene.add(fox)

  function pose(seconds: number, alert: number, visible = true) {
    fox.visible = visible
    const phase = seconds * 1.87
    const breath = Math.sin(phase) - .16 * Math.sin(phase * 2)
    ribs.scale.set(1, 1 + .026 * breath, 1 + .012 * breath)
    left.rotation.set(-.52 + .46 * alert, -.08 + .34 * alert, .57 - .44 * alert, 'YXZ')
    right.rotation.set(-.42 + .38 * alert, .56 - .27 * alert, -.76 + .49 * alert, 'YXZ')
  }
  pose(0, 0)
  return pose
}
