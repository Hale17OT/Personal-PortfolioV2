import * as THREE from 'three'
import type { createApothecary } from './apothecary'
import { ingredients } from './content'

type Stations = ReturnType<typeof createApothecary>['stations']
const flow = .78, fall = .23, stop = 1.34
const impact = flow + fall
const ease = THREE.MathUtils.smoothstep

// One active dose. The bench continues to own the stands and their hit areas
// while the glass moves independently, even during a room-to-table approach.
export function createPour(scene: THREE.Scene, stations: Stations) {
  const pool = new THREE.Vector3(1.53, 1.213, .38)
  const mouth = new THREE.Vector3()
  const home = new THREE.Vector3()
  const base = new THREE.Vector3()
  const direction = new THREE.Vector3()
  const tint = new THREE.Color()
  const fluid = new THREE.MeshBasicMaterial({ toneMapped: false })
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 12, 24, true),
    new THREE.ShaderMaterial({
      uniforms: { tint: { value: tint }, direction: { value: direction } },
      vertexShader: `
        uniform vec3 direction;
        varying float band;
        void main() {
          band = dot(normal.xz, vec2(-direction.z,direction.x));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        }`,
      fragmentShader: `
        uniform vec3 tint;
        varying float band;
        void main() {
          float shine = exp(-78.*(band+.48)*(band+.48));
          gl_FragColor = vec4(tint * (1.2 - .88*band*band) + .54 * shine, 1.);
          #include <colorspace_fragment>
        }`,
    }))
  stream.frustumCulled = false
  const { position, uv } = stream.geometry.attributes
  const ripple = new THREE.Mesh(new THREE.TorusGeometry(1, .024, 6, 64).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }))
  ripple.position.copy(pool)
  const bead = new THREE.SphereGeometry(.012, 10, 7)
  const drops = Array.from({length: 8}, () => new THREE.Mesh(bead, fluid))
  const splash = new THREE.Group()
  splash.add(ripple, ...drops)
  scene.add(stream, splash)
  let active: Stations[number] | undefined
  let clock = 0
  let onImpact: (() => void) | undefined

  function reset() {
    if (active) {
      const { bottle, stopper, neck, drained } = active
      drained.value = 0
      bottle.position.set(0,0,0)
      bottle.rotation.set(0,0,0)
      bottle.scale.setScalar(1)
      stopper.position.set(0,neck,0)
      stopper.rotation.set(0,0,0)
    }
    stream.visible = splash.visible = false
    active = onImpact = undefined
  }
  reset()

  function start(index: number, approaching: boolean, reveal: () => void) {
    reset()
    active = stations[index]
    clock = approaching ? -.38 : 0
    onImpact = reveal
    tint.set(ingredients[index].color)
    fluid.color.copy(tint)
    ripple.material.color.copy(tint)
    direction.set(index < 4 ? .8 : -.8, 0, .6)
  }

  // Bend the same tube each frame. A parcel has constant horizontal speed
  // and accelerates vertically. The trailing end detaches when flow stops.
  function jet(t: number) {
    const head = Math.min(1, (t-flow)/fall)
    const tail = Math.max(0, (t-stop)/fall)
    for (let i = 0; i < position.count; i++) {
      const u = THREE.MathUtils.lerp(tail,head,1-uv.getY(i))
      const a = uv.getX(i) * Math.PI * 2
      const radius = (.016 - .006*u) * (1 + .08*Math.sin(19*u - 32*t))
      position.setXYZ(i,
        THREE.MathUtils.lerp(mouth.x,pool.x,u) + Math.sin(a)*radius,
        THREE.MathUtils.lerp(mouth.y,pool.y,.22*u + .78*u*u),
        THREE.MathUtils.lerp(mouth.z,pool.z,u) + Math.cos(a)*radius)
    }
    position.needsUpdate = true
  }

  function frame(dt: number) {
    if (!active) return 'idle'
    clock += dt
    const t = Math.max(0,clock)
    const { stand, bottle, stopper, neck, drained } = active
    drained.value = .12*(ease(t,flow,stop) - ease(t,1.76,2.05))
    const travel = ease(t,.11,.62) - ease(t,1.54,2.04)
    const lift = ease(t,0,.38) - ease(t,1.74,2.05)
    const pop = ease(t,.22,.38) - ease(t,1.73,1.91)
    const aside = ease(t,.32,.6) - ease(t,1.5,1.76)
    const tilt = ease(t,.4,flow) - ease(t,stop,1.76)
    // Work in metres, then convert back to the bench's current local scale.
    stand.getWorldPosition(home)
    base.copy(pool).addScaledVector(direction,-.54)
    base.lerpVectors(home,base,travel)
    base.y = home.y + lift*.55 + .055*Math.sin(travel*Math.PI)
    bottle.position.copy(stand.worldToLocal(base))
    bottle.scale.setScalar(THREE.MathUtils.lerp(1,.32/((neck+.099)*stand.scale.x), travel))
    bottle.rotation.set(2.06*tilt, Math.atan2(direction.x,direction.z)*travel, 0, 'YXZ')
    stopper.position.set(Math.sign(direction.x)*.79*aside, neck+.29*pop,-.54*aside)
    stopper.rotation.z = aside*2.6
    stream.visible = t > flow && t < stop+fall
    if (stream.visible) {
      if (t <= stop) bottle.localToWorld(mouth.set(0,neck+.092,0))
      jet(t)
    }
    const age = t-impact
    splash.visible = age >= 0 && age < .64
    if (splash.visible) {
      ripple.scale.setScalar(.025+.63*age)
      ripple.material.opacity = .55*(1-ease(age,.12,.64))
      drops.forEach((drop,i) => {
        const u = (age - i*.042)/.3
        drop.visible = u >= 0 && u <= 1
        const radius = u*(.1 + .055*Math.sin(i))
        drop.position.set(pool.x+radius*Math.cos(i*2.4),pool.y+u*(1-u)*.42,pool.z+radius*Math.sin(i*2.4))
        drop.scale.setScalar(.95-.58*u)
      })
    }
    return t < .22 ? 'lift' : t < .4 ? 'uncork' : t < flow ? 'tip'
      : t < impact ? 'stream' : t < stop ? 'impact' : 'return'
  }

  // Keep the first video upload and parchment paint off the moving frames.
  function afterRender() {
    if (clock < 2.05 || !onImpact) return
    const reveal = onImpact
    reset()
    reveal()
  }
  return { start, reset, frame, afterRender }
}
