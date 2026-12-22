import * as T from 'three'

// spring.glb, Scriptorium | Brass. Welding coincident vertices in the decoded
// index gives contiguous components. Keep all the original UVs, vertex colours,
// normals and the desk finish. Only the triangle index of the desk changes.
export function createArmillary(brass: T.Object3D) {
  if (!(brass instanceof T.Mesh)) throw new Error('Missing brass desk mesh')
  const source: T.BufferGeometry = brass.geometry
  const material = brass.material
  const index = source.index
  if (!index || source.attributes.position.count !== 25119)
    throw new Error('Recalibrate the armillary components for the new desk mesh')

  const root = new T.Group()
  root.name = 'Brass armillary'
  root.position.set(-2.265, 1.301, .393)
  brass.add(root)
  const desk: number[] = [], frame: number[] = [], cage: number[] = [], band: number[] = []
  function assembly(i: number) {
    if (i < 17968 || i >= 22823) return desk
    if (i >= 21640 && i < 22285) return cage
    if (i >= 22285 && i < 22579) return band
    return frame
  }
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i), b = index.getX(i+1), c = index.getX(i+2)
    const group = assembly(a)
    if (group !== assembly(b) || group !== assembly(c))
      throw new Error('Armillary split crosses a triangle')
    group.push(a, b, c)
  }
  source.setIndex(desk)

  function part(name: string, triangles: number[]) {
    const vertices = [...new Set(triangles)]
    const local = new Map(vertices.map((original, i) => [original, i]))
    const geometry = new T.BufferGeometry()
    geometry.setIndex(triangles.map(i => local.get(i)!))
    for (const [key, attribute] of Object.entries(source.attributes)) {
      const data: number[] = []
      for (const i of vertices) {
        data.push(attribute.getX(i), attribute.getY(i))
        if (attribute.itemSize >= 3) data.push(attribute.getZ(i))
        if (attribute.itemSize === 4) data.push(attribute.getW(i))
      }
      geometry.setAttribute(key, new T.Float32BufferAttribute(data, attribute.itemSize))
    }
    geometry.translate(-root.position.x, -root.position.y, -root.position.z)
    const object = new T.Mesh(geometry, material)
    object.name = name
    object.castShadow = object.receiveShadow = true
    root.add(object)
    return object
  }
  part('Stand, scale, parallels and axles', frame)
  const meridians = part('Meridians', cage)
  const ecliptic = part('Ecliptic', band)
  // A ray through the open lattice still hits the instrument. Nearer objects
  // (notably the candle) retain priority in the room's depth-sorted picker.
  const body = new T.Mesh(new T.SphereGeometry(.196, 16, 12), material)
  body.visible = false
  root.add(body)

  // Directions between the two polar finials and along the green planet's
  // crossbar respectively. The three intersecting meridians form one cage.
  const spindle = new T.Vector3(.2101, .40871, .02031).normalize()
  const crossbar = new T.Vector3(.34316, -.17314, -.06599).normalize()
  function rotor(mesh: T.Mesh, axis: T.Vector3, rate: number) {
    let angle = 0, start = 0, sweep = 0, opening = false
    return (step: number, travel: number | null) => {
      if (travel === null) {
        opening = false
        angle += step * rate
      } else {
        if (!opening) {
          opening = true
          start = angle
          // Land at the next authored alignment, in the direction of travel.
          const halfTurn = Math.PI * Math.sign(rate)
          sweep = Math.ceil((angle + .85 * rate) / halfTurn) * halfTurn - angle
        }
        angle = start + sweep * travel
        if (travel === 1) {
          start = angle
          sweep = 0
        }
      }
      mesh.quaternion.setFromAxisAngle(axis, angle)
    }
  }
  const spin = rotor(meridians, spindle, 1.08)
  const tilt = rotor(ecliptic, crossbar, -.73)
  let speed = 0, shadowTravel = 0
  return {
    root,
    rotors: [meridians, ecliptic],
    update(dt: number, focused: boolean, travel: number | null, steady: boolean) {
      if (steady) return false
      speed = T.MathUtils.damp(speed, focused ? 1 : .023, focused ? 5 : 3, dt)
      spin(speed * dt, travel)
      tilt(speed * dt, travel)
      // A few degrees at this scale move a shadow by about one pixel.
      // Camera travel already refreshes the light on every frame.
      shadowTravel += speed * dt
      if (travel !== null || shadowTravel < .035) return false
      shadowTravel = 0
      return true
    },
  }
}
