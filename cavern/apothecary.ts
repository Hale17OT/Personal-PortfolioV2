import { fondamento, loadLettering } from './design/lettering'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { ingredients } from './content'

type Section = [radius: number, height: number]
type Design = {
  neck: number
  foot: number
  fill: number
  seal: number
  body: Section[]
}

// Profiles in shelf units, from the heel up to the start of the neck.
const designs: Design[] = [
  { // an onion flask
    neck: .106, foot: .201, fill: .59, seal: .37,
    body: [[.255,.085],[.325,.16],[.372,.255],[.39,.37],[.372,.48],[.326,.57],
      [.245,.65],[.154,.715],[.115,.79],[.106,.88],[.106,1.03]],
  },
  { // a tall taper
    neck: .09, foot: .184, fill: .71, seal: .43,
    body: [[.237,.09],[.275,.155],[.29,.29],[.286,.43],[.256,.6],[.207,.754],
      [.148,.867],[.104,.966],[.09,1.063],[.09,1.164]],
  },
  { // a broad shouldered tincture
    neck: .146, foot: .288, fill: .566, seal: .346,
    body: [[.325,.077],[.349,.11],[.354,.172],[.354,.346],[.354,.584],[.34,.669],
      [.298,.72],[.209,.756],[.155,.802],[.146,.92]],
  },
  { // a footed diamond decanter
    neck: .112, foot: .216, fill: .726, seal: .464,
    body: [[.177,.1],[.183,.156],[.236,.214],[.385,.404],[.405,.464],[.394,.526],
      [.302,.674],[.181,.813],[.127,.903],[.112,.978],[.112,1.19]],
  },
  { // a squat pear
    neck: .122, foot: .236, fill: .495, seal: .299,
    body: [[.311,.083],[.364,.139],[.388,.219],[.392,.299],[.368,.401],[.318,.49],
      [.233,.568],[.157,.672],[.122,.793],[.122,.94]],
  },
  { // a waisted phial
    neck: .084, foot: .21, fill: .725, seal: .364,
    body: [[.272,.103],[.313,.19],[.324,.272],[.32,.364],[.291,.47],[.229,.594],
      [.185,.703],[.179,.755],[.198,.824],[.195,.875],[.15,.945],[.093,1.005],[.084,1.124]],
  },
  { // a bell jar
    neck: .119, foot: .304, fill: .613, seal: .362,
    body: [[.35,.092],[.37,.152],[.366,.234],[.342,.362],[.3,.548],[.289,.641],
      [.263,.722],[.195,.801],[.138,.848],[.119,.904],[.119,1.01]],
  },
  { // squat gold archive bottle with a square rim
    neck: .144, foot: .289, fill: .45, seal: .28,
    body: [[.33,.088],[.367,.117],[.368,.395],[.341,.496],[.24,.576],[.144,.629],[.144,.8]],
  },
  { // elongated copper resin ampoule
    neck: .077, foot: .127, fill: .846, seal: .505,
    body: [[.17,.085],[.228,.154],[.257,.33],[.253,.61],[.209,.81],[.149,.94],[.096,1.043],[.077,1.161],[.077,1.264]],
  },
]

function turned(points: Section[], sides = 40) {
  return new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), sides)
}

function radiusAt(profile: Section[], y: number) {
  const i = profile.findIndex(point => point[1] >= y)
  if (i <= 0) return profile[0][0]
  const [a, bottom] = profile[i - 1]
  const [b, top] = profile[i]
  return THREE.MathUtils.lerp(a, b, (y - bottom) / (top - bottom))
}

// Clip the entire inset vessel against gravity. The far wall visible through
// the cut shades the free surface, even when the neck points down.
const vesselVertex = `
  varying vec3 p, n, eye;
  varying float depth;
  uniform float level;
  uniform float drained;
  void main() {
    p = position;
    vec3 up = normalize(vec3(modelMatrix[0].y, modelMatrix[1].y, modelMatrix[2].y));
    depth = dot(vec3(0.,level,0.) - p, up) - drained;
    n = normalMatrix * normal;
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    eye = -view.xyz;
    gl_Position = projectionMatrix * view;
  }
`
const vesselFragment = `
  varying vec3 p, n, eye;
  varying float depth;
  uniform vec3 tint;
  uniform float focus;
  void main() {
    vec3 N = normalize(n);
    vec3 V = normalize(eye);
    float edge = 1.0 - clamp(dot(N, V), 0.0, 1.0);
    float fresnel = edge * edge;
    #ifdef SKIN
      // Long hearth and waterfall reflections. Distort the reflection just
      // enough to break the perfectly machine-turned edges of the lathe.
      vec3 R = reflect(-V, N);
      R.x += 0.026 * sin(p.y * 20.0 + p.x * 8.0) + 0.012 * sin(p.y * 53.0);
      float flame = exp(-45.0 * abs(R.x + .81)) * smoothstep(-.45, .22, R.y);
      float window = exp(-15.0 * abs(R.x - .923)) * smoothstep(-.7, .0, R.y);
      float glint = pow(max(dot(R, normalize(vec3(-.52,.73,.44))), 0.0), 95.0);
      float rim = smoothstep(.52,.97,edge);
      vec3 light = vec3(1.0,.67,.32) * (flame * 1.6 + focus * rim * .47)
        + vec3(.52,.82,1.0) * window * .56 + vec3(2.6,2.0,1.25) * glint;
      vec3 glass = mix(vec3(.038,.04,.036), tint * .21, .6)
        + (.09 + tint * .18) * fresnel + vec3(.42,.36,.29) * rim;
      float alpha = .105 + .64 * fresnel + .17 * smoothstep(0.,.025,-depth);
      gl_FragColor = vec4(glass + light, min(1.0, alpha + flame + window + glint));
    #else
      if (depth < 0.) discard;
      float h = clamp(1. - depth * 1.65, 0., 1.);
      float caustic = exp(-11.0 * abs(h - .28 - .09 * sin(p.x * 9.0)));
      float pool = gl_FrontFacing ? smoothstep(.97, 1.0, h) : 1.;
      float curl = .5 + .5 * sin(28.0 * p.y + sin(15.0 * p.x) + p.z * 7.0);
      float density = .16 + .46 * (1.0-h) + .36 * caustic + .05 * curl;
      vec3 brew = tint * (density * (1.0 - .88 * fresnel) + .25 * focus);
      float lens = abs(dot(N,V));
      float glow = .28 + .68*lens*lens + .12*curl + .27*caustic;
      brew += pool * (tint * glow + vec3(.018,.015,.011));
      gl_FragColor = vec4(brew, 1.0);
    #endif
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

function ring(r: number, wire: number, y: number) {
  return new THREE.TorusGeometry(r, wire, 6, 32).rotateX(Math.PI / 2).translate(0,y,0)
}

function fittings(bottle: THREE.Group, design: Design, metal: THREE.Material, cork: THREE.Material) {
  const { body, neck: r, foot } = design
  const y = body[body.length - 1][1]
  const stopper = new THREE.Group()
  stopper.position.y = y
  stopper.add(new THREE.Mesh(turned([[0,.025],[r*.74,.025],[r*.95,.184],[r*.87,.201],[0,.201]], 16), cork))
  stopper.add(new THREE.Mesh(mergeGeometries([
    ring(r*.92,.008,.168),
    turned([[r*.95,.189],[r*.94,.202],[r*.8,.212],[r*.49,.212],[r*.41,.224],[0,.224]],20),
  ]), metal))
  bottle.add(stopper)
  const trim: THREE.BufferGeometry[] = [
    turned([[0,0],[foot+.012,.005],[foot+.022,.018],[foot,.042],[foot+.004,.057]], 32),
    ring(foot+.008,.012,.052), ring(r+.009,.012,y-.05),
    turned([[r+.009,y-.027],[r+.009,y+.012],[r+.039,y+.027],[r+.039,y+.05]],32),
    ring(r+.039,.011,y+.05), ring(r+.039,.009,y+.027),
  ]
  bottle.add(new THREE.Mesh(mergeGeometries(trim), metal))
  return stopper
}

function falloff() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createRadialGradient(64,64,0,64,64,64)
  gradient.addColorStop(0,'white')
  gradient.addColorStop(.45,'rgba(255,255,255,.52)')
  gradient.addColorStop(1,'rgba(255,255,255,0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0,0,128,128)
  return new THREE.CanvasTexture(canvas)
}

function contact(softness: THREE.Texture) {
  const stand = new THREE.Group()
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.6,1.7).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({map:softness,color:0x120804,transparent:true,opacity:.97,depthWrite:false}))
  shadow.position.y = .006
  shadow.renderOrder = -2
  stand.add(shadow)
  return stand
}

// The paper follows the front arc of each vessel.
function nameSlip(name: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 384
  canvas.height = 104
  const ctx = canvas.getContext('2d')!
  const paper = ctx.createLinearGradient(0,0,0,104)
  paper.addColorStop(0,'#8c4f23')
  paper.addColorStop(.18,'#ffe3a3')
  paper.addColorStop(.7,'#efc689')
  paper.addColorStop(1,'#945022')
  ctx.fillStyle = paper
  ctx.fillRect(12,8,360,88)
  ctx.strokeStyle = '#995422'
  ctx.lineWidth = 2
  ctx.strokeRect(24,15,336,74)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  void loadLettering().then(loaded => {
    if (!loaded) return
    ctx.fillStyle = '#311606'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const split = name.lastIndexOf(' ')
    ctx.font = `${split < 0 ? 54 : 36}px ${fondamento}`
    if (split < 0) ctx.fillText(name, 192, 52, 304)
    else {
      ctx.fillText(name.slice(0, split), 192, 33, 304)
      ctx.fillText(name.slice(split + 1), 192, 69, 304)
    }
    map.needsUpdate = true
  })
  const slip = new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,28,1,true,-1.13,2.26),
    new THREE.MeshBasicMaterial({map, transparent:true, toneMapped:false}))
  slip.name = name

  return slip
}

export function createApothecary(bench: THREE.Object3D) {
  const root = new THREE.Group()
  root.name = 'Apothecary'
  // The GLB batches the mortar and decorative bottles with the drawer
  // fittings by material. Keep the joinery and hardware below the oak top.
  for (const mesh of bench.children) {
    if (!(mesh instanceof THREE.Mesh) || mesh.name.endsWith('trestle_boards')) continue
    const geometry = mesh.geometry
    const index = geometry.getIndex()
    const positions = geometry.getAttribute('position')
    if (!index) continue
    const hardware: number[] = []
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i), b = index.getX(i+1), c = index.getX(i+2)
      if (Math.min(positions.getY(a), positions.getY(b), positions.getY(c)) <= .0005)
        hardware.push(a,b,c)
    }
    geometry.setIndex(hardware)
  }
  // Bring the front lip above the cauldron rim from the entrance.
  const room = bench.position.clone()
  room.x = 2.20
  room.y = 1.32
  bench.scale.y = room.y / bench.position.y
  const widthAtRest = 1.80, depthAtRest = .758
  root.position.copy(room)
  const metal = new THREE.MeshStandardMaterial({
    color: 0xd7a150, emissive: 0x422106, metalness: .55, roughness: .31,
  })
  const cork = new THREE.MeshStandardMaterial({ color: 0x75371e, roughness: .89 })
  const softness = falloff()
  const support = contact(softness)

  const stations = designs.map((design,i) => {
    const { body, neck: r, foot, fill } = design
    const y = body[body.length-1][1]
    const bottle = new THREE.Group()
    const stand = support.clone()
    stand.add(bottle)
    root.add(stand)

    const skin: Section[] = [[0,.022],[foot-.01,.022],[foot,.049],...body,
      [r+.036,y+.037],[r+.046,y+.065],[r+.044,y+.086],[r+.025,y+.099],[r*.73,y+.099],[r*.73,y+.02]]
    const liquid: Section[] = [[0,.057],[foot-.025,.057]]
    for (const [radius,h] of body) liquid.push([radius-.018,h])
    liquid.push([r*.71,y+.097],[0,y+.097])
    const focus = { value: 0 }
    const level = { value: fill }
    const drained = { value: 0 }
    const optics = {
      vertexShader: vesselVertex, fragmentShader: vesselFragment,
    }
    const sides=i===7 ? 8 : i===8 ? 16 : 40
    bottle.add(new THREE.Mesh(turned(liquid,sides),new THREE.ShaderMaterial({
      ...optics, side: THREE.DoubleSide,
      uniforms: { tint: { value: new THREE.Color(ingredients[i].color) }, level, drained, focus },
    })))
    bottle.add(new THREE.Mesh(turned(skin,sides),new THREE.ShaderMaterial({
      ...optics, defines: { SKIN: 1 }, transparent: true, depthWrite: false,
      uniforms: { tint: { value: new THREE.Color('#c28542') }, level, drained, focus },
    })))
    const stopper = fittings(bottle,design,metal,cork)

    // Glow and contact shadows spill into adjacent stations. They must never
    // intercept a pointer aimed at another bottle in the room view.
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.42,1.94),new THREE.MeshBasicMaterial({
      color: 0xffb04c, map: softness, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    }))
    halo.rotation.x = -Math.PI/2
    halo.position.set(0,.022,0)
    halo.renderOrder = -1
    halo.visible = false
    stand.add(halo)
    for (const child of stand.children) {
      if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshBasicMaterial) {
        child.raycast = () => {}
      }
    }
    // Only the spill meshes above are excluded from raycasting.
    const slip = nameSlip(ingredients[i].name)
    const radius = radiusAt(body,design.seal)+.012
    slip.scale.set(radius,.27,radius)
    slip.position.y = design.seal
    slip.renderOrder = 2
    bottle.add(slip)
    return { bottle, stopper, neck: y, drained, focus, halo, stand, slip, start: new THREE.Vector3(), end: new THREE.Vector3() }
  })

  // Shallow stagger keeps all nine silhouettes separate along the Workshop sightline.
  const positions = [
    [-.80,.04,.235],[-.60,-.025,.24],[-.425,.04,.23],[-.21,-.025,.25],
    [-.03,.04,.23],[.19,-.025,.25],[.375,.04,.23],[.61,-.025,.23],[.80,.04,.235],
  ]
  const upperCount = Math.ceil(stations.length/2)
  function layout(width:number, depth:number, rows:number, z:number, blend = 1) {
    const mix = THREE.MathUtils.lerp
    root.position.set(mix(room.x,1.53,blend),room.y,mix(room.z,z,blend))
    bench.position.copy(root.position)
    bench.scale.set(mix(1,width/widthAtRest,blend),bench.scale.y,mix(1,depth/depthAtRest,blend))
    const rowHeight = depth*.91 / rows
    stations.forEach(({stand,slip,start,end},i) => {
      const [restX,restZ,restScale] = positions[i]
      const back = rows === 2 && i < upperCount
      const count = rows === 1 ? stations.length : back ? upperCount : stations.length-upperCount
      const pitch = width*.948 / count
      const x = ((rows===1 || back ? i : i-upperCount) - (count-1)/2) * pitch
      const centre = rows === 1 ? 0 : (back ? -.5 : .5)*rowHeight
      const scale = Math.min(pitch*1.07,rowHeight*.97)
      stand.scale.setScalar(mix(restScale,scale,blend))
      stand.position.set(mix(restX,x,blend),0,mix(restZ,centre+rowHeight*.055,blend))
      slip.visible = blend < .96
      start.set(x-pitch*.49,0,centre-rowHeight*.5)
      end.set(x+pitch*.49,0,centre+rowHeight*(back ? .46 : .5))
    })
  }
  function roomLayout() {
    layout(widthAtRest,depthAtRest,1,room.z,0)
  }
  roomLayout()

  let previous = 0
  function frame(camera: THREE.PerspectiveCamera, time: number, selected: number, hovered: number, steady: boolean) {
    const dt = THREE.MathUtils.clamp(time-previous,0,.1)
    previous = time
    for (const [i, { focus, halo, slip, stand }] of stations.entries()) {
      // Turn the inscription around the upright glass without tilting the vessel.
      if (slip.visible) slip.rotation.y = Math.atan2(
        camera.position.x - root.position.x - stand.position.x,
        camera.position.z - root.position.z - stand.position.z)
      const target = selected === i ? 1 : hovered === i ? .72 : 0
      focus.value = steady ? target : THREE.MathUtils.damp(focus.value,target,15,dt)
      halo.visible = focus.value > .006
      halo.material.opacity = .48*focus.value
    }
  }
  return { root, frame, layout, roomLayout, stations }
}
