import { bankFrog, koi } from './springlife'
import * as THREE from 'three'

const surface = .095
const tau = Math.PI * 2
const { sin, cos } = Math

// Only the distant end of the exported vault changes. Its near arch, roots,
// foreground shadows, stairs and all interactive objects stay in room space.
function openVault(model: THREE.Object3D) {
  for (const name of ['Limestone', 'Schist', 'Shore', 'Column']) {
    const mesh = model.getObjectByName(name)
    if (!(mesh instanceof THREE.Mesh)) continue
    const geometry: THREE.BufferGeometry = mesh.geometry
    const p = geometry.getAttribute('position')
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), depth = -p.getZ(i)
      if (depth < 3.75) continue
      const flare = THREE.MathUtils.smoothstep(depth, 3.75, 7.9)
      if (name === 'Column') {
        // The steps are part of this mesh and lead to the votives at 6.76 m.
        const spread = THREE.MathUtils.smoothstep(depth, 7.5, 12)
        p.setX(i, x + (x - .23) * .68 * spread)
      } else {
        const vault = THREE.MathUtils.smoothstep(y, 1.3, 3.5)
        const abyss = name === 'Schist' ? Math.max(0, depth - 7.15) : 0
        p.setXYZ(i, x + (x - .23) * (.23 + .35 * vault) * flare,
          y + flare * vault * (y - 1.3) * .86, -depth - 2.65 * abyss)
      }
    }
    p.needsUpdate = true
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
  }
}

// Indexed grids for the weathered courses, water ribbons and airborne spray.
// Each batch stays one mesh, also covered by the room's resource traversal.
type Vertex = [number, number, number, number, number, number, number]
class Batch {
  private points: number[] = []
  private data: number[] = []
  private indices: number[] = []

  patch(w: number, h: number, vertex: (u: number, v: number) => Vertex) {
    const start = this.points.length / 3
    for (let j = 0; j <= h; j++) {
      for (let i = 0; i <= w; i++) {
        const [x, y, z, a, b, c, d] = vertex(i / w, j / h)
        this.points.push(x, y, z)
        this.data.push(a, b, c, d)
        if (!i || !j) continue
        const k = start + j * (w + 1) + i
        this.indices.push(k - w - 2, k - w - 1, k, k, k - 1, k - w - 2)
      }
    }
  }

  build() {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.points, 3))
    geometry.setAttribute('params', new THREE.Float32BufferAttribute(this.data, 4))
    geometry.setIndex(this.indices)
    return geometry
  }
}

const noise = /* glsl */ `
  float hash(vec2 p) {
    vec3 q = fract(p.xyx * vec3(.1031, .1030, .0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float grain(vec2 p) {
    vec2 i = floor(p), t = fract(p);
    t = t * t * (3. - 2. * t);
    return mix(mix(hash(i), hash(i + vec2(1,0)), t.x),
               mix(hash(i + vec2(0,1)), hash(i + 1.), t.x), t.y);
  }
  float bell(float x) { return exp(-x*x); }
`
const output = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`

function cloister(scene: THREE.Scene, model: THREE.Object3D, random: () => number) {
  const masonry = new Batch()
  // Rough superellipsoids with slanted bedding planes and dark undersides.
  function crag(x: number, y: number, z: number, rx: number, ry: number, rz: number) {
    const seed = 11 * random(), tint = .43 + .54 * random()
    const flat = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), .51)
    masonry.patch(16, 8, (u, v) => {
      const a = tau * u
      const level = flat(sin((v - .5) * Math.PI))
      const rim = v === 0 || v === 1 ? 0 : flat(sin(Math.PI * v))
      const r = rim * (1 + .12 * sin(a * 3 + seed) + .051 * cos(a * 7 + v * 11))
      const dx = r * flat(cos(a)), dz = r * flat(-sin(a))
      return [x + rx * (dx + .13 * level), y + ry * (level + .109 * dx + .083 * dz),
        z + rz * dz, tint * (.59 + .41 * level), 0, 0, 0]
    })
  }

  // Recessed abaci, bundled shafts, pointed arches with stepped archivolts.
  function pillar(x: number, z: number, h: number, s: number) {
    const profile = [[-.3,.47],[.41,.47],[.47,.37],[.53,.38],[.58,.29],
      [.65,.29],[.71,.24],[h-.51,.207],[h-.47,.24],[h-.42,.224],
      [h-.27,.27],[h-.21,.34],[h-.15,.32],[h-.11,.39],[h,.39],[h,.01]]
    masonry.patch(48, profile.length - 1, (u, v) => {
      const [y, r] = profile[Math.round(v * (profile.length - 1))]
      const a = tau * u
      const radius = s * (r + (r < .26 ? .021 * cos(12 * a) : .004 * sin(7 * a + y)))
      return [x + radius * cos(a), y, z - radius * sin(a), .76 + .22 * cos(12 * a), 1, 0, 0]
    })
  }
  function arch(x: number, z: number, h: number, s: number, side: number) {
    const span = 2.24 * s, offsetZ = -1.1 * s
    pillar(x, z, h, s)
    pillar(x + side * span, z + offsetZ, h, s)
    const moulding = [[-.24,-.27],[.25,-.27],[.25,.24],[.19,.27],[.14,.24],
      [.1,.31],[.05,.29],[.02,.24],[-.06,.24],[-.11,.28],[-.16,.264],[-.24,.19],[-.24,-.27]]
    for (const end of [0, 1]) {
      for (let i = 0; i < 13; i++) {
        const shade = .67 + random() * .46
        masonry.patch(moulding.length - 1, 2, (u, v) => {
          const [r, face] = moulding[Math.round(u * (moulding.length - 1))]
          const a = (i + .984 * v) / 13 * Math.PI / 3
          const t = 1 - (1 - r * .46) * cos(a)
          const along = end ? 1 - t : t
          return [x + side * span * along, h + (span - r * s) * sin(a),
            z + offsetZ * along + face * s, shade * (.7 + face), 1, 0, 0]
        })
      }
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const z = -9.65 - 4.22 * i + side * .61
      const x = .38 + side * (1.66 + .55 * i)
      arch(x, z, 3.17 + 1.64 * i + side * .34, .89 + .21 * i, side)
      for (let j = 0; j < 9; j++) {
        const radius = .27 + random() * .58
        crag(x + side * random() * 2.2, random() * .64 - .22, z + random() * 2 - 1,
          radius, radius * (1 + random()), radius * 1.46)
      }
      for (let j = 0; j < 7; j++) {
        crag(x + side * (2.47 + random() * 1.75), j * 1.83, z - random() * 3,
          .68 + random() * 1.22, 1.33 + random() * 2, 1.72)
      }
    }
  }
  // A hanging shelf catches the high feeder before the main fall.
  for (let i = 0; i < 11; i++) {
    const x = .46 + (i - 5) * .33
    crag(x, 2.03, -14.28 + random() * .39, .55, 2.42 + .39 * random(), 1.26)
    crag(x, 4.64 - random() * .11, -13.74, .48, .36, 1.05)
  }
  for (let i = 0; i < 7; i++) {
    crag(1.92 + random() * .83, .96, -10.86 - random(), .66, 1.49 + .39 * random(), .98)
  }
  // Offset the strikes so water can tumble around both shoulders.
  for (let i=0; i<6; i++) {
    const x = (i-2)*.42
    crag(x,7.56,-16.45,.74,.97,1.42)
    crag(x,5.9,-16.4,.92,1.52,1.28)
  }
  crag(-.97,7.78,-15.92,.72,1.64,1.29)
  crag(1.74,7.64,-15.44,.56,1.81,1.19)
  crag(.31,9.12,-17.03,1.52,1.32,1.21)
  crag(.79,8.34,-15.04,.23,.38,.33)
  crag(-.93,1.07,-12.23,.81,1.34,1.02)
  crag(-.69,2.14,-11.93,.61,.28,.68)
  crag(-.91,2.46,-12.06,.25,.28,.33)
  crag(1.74,2.32,-11.82,.64,.34,.98)
  crag(1.49,2.57,-11.61,.19,.23,.36)
  crag(.99,4.86,-12.73,.24,.28,.32)
  crag(-.25,4.89,-12.79,.18,.23,.31)
  crag(1.16,.39,-6.79,.43,.54,.46)
  crag(1.51,.09,-6.57,.31,.23,.45)
  crag(1.26,.06,-6.31,.27,.15,.18)
  crag(.88,.04,-6.53,.24,.13,.21)
  // Recess the uppermost spring in a fissure that carries on into the
  // ceiling. The portrait camera sees several metres above the source.
  for (let i=0;i<13;i++) {
    const x = (i-6)*.62
    crag(x,9.28,-18.36+random()*.66,.78,2.65+random()*2,1.12)
    if (Math.abs(x-.32)>1.32) {
      crag(x,8.26+random()*.96,-16.4+random()*.67,.49+random()*.41,2.57+random()*2,1.32)
    }
  }
  crag(-.64,9.73,-15.23,.92,1.07,.74)
  crag(1.37,9.99,-15.62,1.18,1.23,1.13)
  const original = model.getObjectByName('Schist')
  if (!(original instanceof THREE.Mesh)) return
  const stone = original.material as THREE.MeshStandardMaterial
  const geometry = masonry.build()
  geometry.computeVertexNormals()
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { rock: { value: stone.map }, relief: { value: stone.normalMap } },
    vertexShader: /* glsl */ `
      attribute vec4 params;
      varying vec3 P, N;
      varying vec2 detail;
      void main() {
        P = position;
        N = normal;
        detail = params.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(P, 1.);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 P, N;
      varying vec2 detail;
      uniform sampler2D rock, relief;
      ${noise}
      void main() {
        vec3 n = normalize(gl_FrontFacing ? N : -N);
        vec2 tex = vec2(P.x + P.z * .71, P.y + P.z * .32) * .61;
        vec3 strata = texture2D(rock, tex).rgb;
        n = normalize(n + (texture2D(relief, tex).xyz - vec3(.5,.5,1.)) * .95);
        vec3 light = normalize(vec3(.35,8.7,-12.) - P);
        float high = max(dot(n, light), 0.);
        float wet = pow(max(dot(reflect(-light,n), normalize(cameraPosition-P)),0.), 21.);
        float aged = grain(tex * 2. + 3. * grain(tex * 5.1));
        vec3 hue = mix(vec3(.12,.25,.32), vec3(.55,.61,.57), detail.y);
        vec3 color = (strata + .048) * hue * detail.x * (.12 + 1.52 * high) * (.42 + aged);
        float damp = bell((P.x-.46)*.59)*smoothstep(8.,11.,-P.z);
        color += vec3(.18,.35,.39) * wet * detail.x * (1. + damp*2.);
        color += vec3(.05,.19,.23) * damp * high * high * (.35+aged);
        float bank = bell((P.z+6.63)*1.86);
        color += (strata+.054) * bank * vec3(.09,.34,.39) * (.21+aged) * (.57+.41*n.y);
        // Hairline mineral seams on the submerged cliff, interrupted by erosion.
        float vein = abs(fract(P.x * .74 + .52 * grain(P.xy * vec2(1.3, .83)) +
          .078 * grain(P.xy * 5.2) + .14 * P.z) - .5);
        float glow = .61 * bell(vein * 107.) + .061 * bell(vein * 17.);
        color += vec3(.13,.75,.98) * glow * (1.-detail.y) * smoothstep(.46,.79,aged);
        float distanceFog = smoothstep(5.,23.,distance(P,cameraPosition));
        color = mix(color, vec3(.043,.105,.134), .72 * distanceFog);
        float overhang = smoothstep(8.1,10.4,P.y);
        color *= 1.-.83*overhang;
        float source = bell((P.x-.35)*1.49)*bell((P.y-8.51)*2.45);
        color += vec3(.12,.47,.56)*source*(.28+aged);
        gl_FragColor = vec4(color,1.);
        ${output}
      }`,
  })
  scene.add(new THREE.Mesh(geometry, material))
}

type Clock = { value: number }
type Fall = [x: number, z: number, height: number, base: number, width: number, reach: number, drift: number, density: number]
// Drop heights are measured from the receiving shelf. Split the feeder on
// the high ledge, then redirect both shoulders around lower outcrops.
const falls: Fall[] = [
  [.26,-15.28,3.54,5.05,1.36,2.22,.08,.87],
  [1.13,-15.1,3.5,5.05,.41,2.13,-.16,.61],
  [-.32,-15.1,3.5,5.05,.34,2.14,-.26,.56],
  [-.33,-13.16,2.62,2.47,.85,1.47,-.26,.85],
  [.61,-13.19,5.01,surface,1.49,1.97,.19,.83],
  [1.21,-13.14,2.37,2.71,.49,1.76,.53,.82],
  [.23,-13.08,5.02,surface,.91,2.57,-.14,.89],
  [.89,-13.03,4.98,surface,.4,2.76,-.23,.65],
  [-.82,-11.62,2.36,surface,.34,1.43,-.23,.62],
  [-.47,-11.62,2.39,surface,.64,1.57,.34,.91],
  [-.31,-11.54,2.34,surface,.19,1.81,.38,.55],
  [1.77,-11.23,2.65,surface,.68,1.8,-.34,.78],
  [1.53,-11.18,2.62,surface,.22,2.17,-.42,.58],
]

function cataracts(scene: THREE.Scene, clock: Clock, random: () => number) {
  const flow = new Batch(), spray = new Batch(), foam = new Batch()
  const rates: number[] = [], droplets: number[] = []
  for (const [x, z, h, base, width, reach, drift, density] of falls) {
    const duration = Math.sqrt(h / 4.905)
    const seed = 19 * random()
    // A corrugated, contracting tongue and detached jets. Each follows
    // a different ballistic arc so openings reveal moving water behind.
    for (let k=0; k<=Math.ceil(width*6); k++) {
      const span = k ? .035 + random()*.134 : width
      const offset = k ? random()-.5 : 0
      const throwZ = reach * (k ? 1.02 + random()*.25 : 1)
      const bias = k ? (random()-.5)*.42 : 0
      const phase = seed+k*11.37
      flow.patch(Math.ceil(30*span)+2, k ? 25 : 42, (u, age) => {
        const side = (u-.5)*span + offset*width
        const fold = sin(side*12+seed) + .44*sin(side*27+seed) + .18*cos(side*51)
        const swell = (1-.16*sin(Math.PI*age)+.24*age*age)
        rates.push(span,k ? density*.66 : density)
        return [x + side*swell + (drift+bias)*age + .053*age*fold,
          base+h*(1-age*age)+.043*fold*(1-age) - .03*age,
          z + throwZ*age + (.051+.113*age)*fold, u,age,duration,phase]
      })
    }

    // Breakers rise from the impact line, roll out and disappear under
    // the pool. Nonconcentric fronts give the churn actual depth.
    for (let k=0; width>.4 && k<2; k++) {
      const size = Math.min(.84,width+.16)*(base===surface ? 1 : .69)
      const salt = seed+17*k
      foam.patch(52,7,(u,v) => {
        const a = u*tau
        const radius = .11+(.41+.09*k)*v
        const r = radius*size*(1+.14*sin(6*a+salt)+.11*cos(9*a))
        return [x+drift+cos(a)*(r+.36*width), base-.04, z+reach+sin(a)*r+.11*k,
          cos(a),sin(a),v,salt]
      })
    }
    for (let i=0; i<205*width+29; i++) {
      const cross = (random()-.5)*width
      const speed = reach*(.94+.27*random())
      const side = drift+(random()-.5)*.52
      const leap = .83+random()*2.31
      const heading = random()*tau
      const kick = .44+random()*1.76
      const offset = random(), radius = random()
      spray.patch(1,1,(u,v) => [x+cross,base+h,z, u,v,side/duration,speed/duration])
      spray.patch(1,1,(u,v) => [x+cross+drift,base,z+reach, u,v,kick*cos(heading),kick*sin(heading)])
      for (let j=0;j<4;j++) droplets.push(duration,0,offset,radius)
      for (let j=0;j<4;j++) droplets.push(leap/4.905,leap,offset,radius)
    }
  }
  const geo = flow.build()
  geo.setAttribute('rates', new THREE.Float32BufferAttribute(rates,2))
  const sheet = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: { clock }, side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      attribute vec4 params;
      attribute vec2 rates;
      uniform float clock;
      varying vec4 stream;
      varying vec2 jet;
      varying vec3 P;
      void main() {
        stream = params;
        jet = rates;
        float age = params.y;
        float release = age * params.z - clock;
        float w = params.x * rates.x * 14. + params.w;
        P = position;
        P.xz += (.011 + .036 * age) * vec2(sin(w + release * 6.7), cos(w * 2.7 + release * 11.));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(P,1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform float clock;
      varying vec4 stream;
      varying vec2 jet;
      varying vec3 P;
      ${noise}
      void main() {
        float age = stream.y;
        float t = age*stream.z-clock;
        float across = stream.x*jet.x+stream.w;
        float surge = grain(vec2(across*5.1,t*6.3));
        float grooves = grain(vec2(across*13.,stream.w+t*.77));
        float x = across+(surge-.5)*(.036+.116*age);
        vec2 slip = vec2(x*10.,t*15.+grooves*1.31);
        float curl = grain(slip);
        float spray = grain(slip*2.93 + 1.4*curl);
        float threads = grain(vec2(x*74.+curl+spray,t*31.));
        float beads = grain(slip*9.1+spray*2.3);
        float rim = abs(stream.x*2.-1.) + (curl-.5)*.46 + (spray-.5)*.23;
        float edge = 1.-smoothstep(.6,1.07,rim);
        float strength = .31*grooves+.22*surge+.2*curl+.15*spray+.12*threads;
        float froth = smoothstep(.36,.73,strength+age*.09);
        float glitter = smoothstep(.62,.91,.36*beads+.34*threads+.3*spray);
        float crest = bell((age-.15)*8.);
        float toe = smoothstep(.77,.99,age);
        vec3 normal = normalize(cross(dFdx(P),dFdy(P)));
        vec3 eye = normalize(cameraPosition-P);
        float sheen = pow(1.-min(1.,abs(dot(normal,eye))),2.);
        float broken = smoothstep(.2,.53,strength+(.16-.34*age)*(1.-spray));
        float loose = 1.-smoothstep(.12,.22,jet.x);
        broken *= 1.-loose*(1.-smoothstep(.34,.68,.69*spray+.31*beads));
        float opacity = (.37+.56*froth+.3*glitter)*edge*jet.y;
        opacity *= smoothstep(0.,.075,age)*(.085+.915*broken);
        vec3 water = mix(vec3(.013,.068,.09),vec3(.48,.76,.84),froth*froth);
        water += vec3(.54,.81,.92)*(glitter*1.72+sheen*.15+toe*.23+crest*.14);
        water *= .61+.36*bell((P.x-.35)*1.45)+.26*bell((P.y-5.)*.94);
        gl_FragColor = vec4(water,min(opacity,.96));
        ${output}
      }`,
  }))
  sheet.name = 'Spring - split cataracts'
  scene.add(sheet)

  const breakers = new THREE.Mesh(foam.build(), new THREE.ShaderMaterial({
    uniforms:{ clock }, side:THREE.DoubleSide, transparent:true, forceSinglePass:true, depthWrite:false,
    vertexShader: /* glsl */ `
      attribute vec4 params;
      uniform float clock;
      varying vec3 froth, world;
      ${noise}
      void main() {
        float t = params.z;
        vec2 q = params.xy*4.2+params.w;
        float swell = grain(q+t*1.7-clock*2.8);
        float foam = grain(q*2.7+clock*4.1+2.*swell);
        float rise = sin(3.14159*pow(t,.68));
        vec3 p = position;
        p.y += rise*(.036+.136*swell*swell+.041*foam);
        p.xz += params.xy*(swell-.5)*.22;
        world = p;
        froth = vec3(swell,foam,rise);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 froth, world;
      uniform float clock;
      ${noise}
      void main() {
        vec2 p = vec2(world.x+.28*world.z,world.y+.41*world.z);
        float patchiness = grain(p*9.1+clock*.91+froth.x);
        float bubble = grain(p*73.+3.4*patchiness+clock*2.);
        float rim = smoothstep(.27,.83,.47*patchiness+.35*bubble+.18*froth.y);
        float weight = world.y<1. ? .48 : .29;
        float amount = froth.z*rim*weight*(1.-.63*froth.x);
        vec3 dye = mix(vec3(.06,.21,.25),vec3(.54,.88,.94),bubble);
        gl_FragColor = vec4(dye,amount);
        ${output}
      }`,
  }))
  breakers.name = 'Spring - rolling whitewater'
  breakers.renderOrder = 1
  scene.add(breakers)

  const sprayGeo = spray.build()
  sprayGeo.setAttribute('flight',new THREE.Float32BufferAttribute(droplets,4))
  const drops = new THREE.Mesh(sprayGeo, new THREE.ShaderMaterial({
    uniforms: { clock }, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float clock;
      attribute vec4 params, flight;
      varying vec2 disk;
      varying float fade;
      void main() {
        disk = params.xy*2.-1.;
        float age = fract(clock/flight.x+flight.z);
        float t = age*flight.x;
        vec3 velocity = vec3(params.z,flight.y,params.w);
        vec3 p = position+velocity*t;
        p.y -= 4.905*t*t;
        velocity.y -= 9.81*t;
        vec4 view = modelViewMatrix*vec4(p,1.);
        vec2 speed = (modelViewMatrix*vec4(velocity,0.)).xy;
        vec2 axis = normalize(speed+vec2(.0001));
        float r = .002+.009*flight.w;
        view.xy += vec2(axis.y,-axis.x)*disk.x*r + disk.y*(r*axis+.0022*speed);
        fade = sin(age*3.14159)*(.24+.59*flight.w);
        gl_Position = projectionMatrix*view;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 disk;
      varying float fade;
      void main() {
        gl_FragColor = vec4(.62,.86,.97,fade * (1. - smoothstep(.08,1.,dot(disk,disk))));
        ${output}
      }`,
  }))
  drops.renderOrder = 3
  drops.name = 'Spring - airborne spray'
  scene.add(drops)
  return drops
}

function basin(scene: THREE.Scene, clock: Clock) {
  const water = new THREE.Mesh(new THREE.PlaneGeometry(14, 24), new THREE.ShaderMaterial({
    uniforms: { clock },
    vertexShader: /* glsl */ `
      varying vec3 P;
      void main() {
        vec4 world = modelMatrix * vec4(position,1.);
        P = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 P;
      uniform float clock;
      ${noise}
      ${koi}
      void main() {
        vec2 p = P.xz;
        vec2 delta = p - vec2(.46,-11.05);
        float r = length(delta);
        float branch = distance(p,vec2(1.41,-9.43));
        vec2 drift = vec2(.18,-.51) * clock;
        float chop = grain(p * vec2(3.,7.) + drift);
        float eddy = grain(p * vec2(6.,17.) - drift.yx * 2. + 2.7 * chop);
        float small = grain(p * vec2(18.,42.) + 2.4 * eddy + drift * 3.);
        float roll = sin(21.*r - 7.1*clock + chop*4.) / (1. + r);
        roll += sin(29.*branch - 6.*clock + eddy*2.) * .36 / (1. + branch);
        vec2 slope = vec2(.086*(eddy-.5) + .038*(chop-.5), .14*(small-.5) + .21*(eddy-.5));
        slope += .12 * roll * delta/max(.1,r);
        vec3 eye = normalize(cameraPosition-P);
        vec3 ray = reflect(-eye,normalize(vec3(slope.x,1.,slope.y)));
        // Intersect the reflected view ray with the landing and votive planes.
        // Distortion shortens at contact and widens towards the viewer.
        vec2 reflected = P.xy + ray.xy * max(0.,P.z+11.06)/max(.12,-ray.z);
        float streak = bell((reflected.x-.43)*1.56) + .24*bell((reflected.x-1.65)*3.7);
        float light = smoothstep(.4,.84,grain(reflected * vec2(11.,4.) + .94 * eddy));
        float gleam = pow(max(0.,1.-abs(ray.y-.31)*2.),5.);
        float dusk = .35 + .65 * bell((P.x-.34)*.74);
        vec3 water = vec3(.002,.024,.028) * dusk * (.8+.64*chop);
        water += vec3(.003,.047,.056) * bell((r-1.)*.39) * dusk;
        water = shallows(water,p,eye,slope);
        water += vec3(.13,.34,.39) * streak * (.11 + light * (.17 + 2.5*gleam))
                 * smoothstep(-.16,.45,reflected.y) * smoothstep(-12.,-10.,P.z);
        float flame = P.x + ray.x * max(0.,P.z+6.72)/max(.1,-ray.z);
        water += vec3(.55,.21,.047) * bell((flame+1.16)*5.2) * light * smoothstep(-7.,-5.9,P.z);
        float shoulder = distance(p,vec2(-.32,-10.05));
        float impact = min(min(length(delta*vec2(.84,1.24)),branch*1.57),shoulder*1.33);
        float lace = grain(vec2(p.x*11.4,impact*9.-clock*2.4) + vec2(chop,eddy)*2.9);
        float foam = 1. - smoothstep(.28,1.12,impact + .73*(eddy-.5) + .46*(lace-.5));
        float fringe = bell((impact-1.05 - .29*roll)*3.) * smoothstep(.59,.85,lace);
        water = mix(water,vec3(.37,.66,.72) * (.52 + small), .92*foam + .43*fringe);
        water *= 1. - .78 * smoothstep(2.,6.,-P.z-11.);
        gl_FragColor = vec4(water,1.);
        ${output}
      }`,
  }))
  water.rotation.x = -Math.PI / 2
  water.position.set(.2, surface, -16.12)
  scene.add(water)
}

function spindrift(scene: THREE.Scene, clock: Clock, random: () => number) {
  const wisps = new Batch()
  function plume(x: number, y: number, z: number, width: number, height: number, strength: number) {
    const seed = random() * 83
    wisps.patch(1, 1, (u, v) => [x + (u-.5) * width, y + v * height, z, u, v, seed, strength])
  }
  plume(.64, .1, -12.24, 4.3, 9.7, .23)
  plume(.3, 8.12, -14.48, 2.62, 1.65, .41)
  plume(.31, 4.87, -12.35, 3.24, 1.36, .38)
  plume(-.65, 2.31, -11.08, 2.02, .94, .51)
  plume(1.73, 2.52, -10.51, 1.96, .84, .44)
  plume(.33, .06, -10.73, 4.12, 1.48, .55)
  plume(.61, .06, -10.22, 3.87, .73, .71)
  plume(1.57, .06, -8.87, 1.83, .87, .62)
  plume(.34, .04, -8.18, 5.7, .83, .29)
  const fog = new THREE.Mesh(wisps.build(), new THREE.ShaderMaterial({
    uniforms: { clock }, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      attribute vec4 params;
      varying vec4 mist;
      void main() {
        mist = params;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform float clock;
      varying vec4 mist;
      ${noise}
      void main() {
        vec2 p = mist.xy * vec2(5.,2.4) + vec2(mist.z, -.67*clock);
        float curl = grain(p + grain(p * .62 - clock * .17) * 1.86);
        float mass = grain(p * 2.41 + curl * 2.1);
        float torn = grain(p * 5.7 + mass + clock * .47);
        float height = 1. - smoothstep(.04,.93,mist.y + .26*(curl-.5));
        float rim = 1. - smoothstep(.09,.49,abs(mist.x-.5) + .09*(mass-.5));
        float alpha = height * rim * mist.w * (.1 + .84*mass + .44*torn);
        gl_FragColor = vec4(.28,.54,.64,alpha * smoothstep(.0,.11,mist.y));
        ${output}
      }`,
  }))
  fog.renderOrder = 2
  scene.add(fog)
}

export function createSpring(scene: THREE.Scene, model: THREE.Object3D) {
  let seed = 26317
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const clock = { value: 0 }
  openVault(model)
  cloister(scene, model, random)
  // Adding a rock should not reseed the water or spray.
  seed = 78136
  const frog = bankFrog(scene,new THREE.Vector3(1.14,.927,-6.64))
  basin(scene, clock)
  const drops = cataracts(scene, clock, random)
  spindrift(scene, clock, random)
  return (time: number, steady: boolean, lightweight: boolean) => {
    if (!steady) clock.value = time
    frog(clock.value)
    drops.visible = !lightweight
  }
}
