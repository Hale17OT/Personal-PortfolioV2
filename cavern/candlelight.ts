import * as THREE from 'three'

type Placement = [x: number, base: number, z: number, height: number, radius: number]
export type PlaceCandle = (parent: THREE.Object3D, ...placement: Placement) => void

// Bases measured on the GLB. The second Archivum reuses these in cabinet space.
export const shelfCandles: Placement[] = [
  [2.759, 1.4465, -2.277, .152, .052], [3.828, .8677, -1.969, .204, .051],
  [3.828, 2.6168, -1.969, .152, .051], [3.191, 2.6158, -1.801, .21, .057],
]
const originals: Placement[] = [
  [-2, 1.178, .97, .182, .055], [-2.714, .88, .54, .118, .052], [-2.831, .88, .58, .209, .055],
  ...shelfCandles,
  // Separate the overlapping stubs in the original Tallow cluster on the stairs.
  [-1.264, 1.23, -6.745, .111, .034], [-1.222, 1.23, -6.81, .134, .036],
  [-1.183, 1.23, -6.71, .097, .036], [-1.144, 1.23, -6.78, .158, .038],
  [-.947, 1.23, -6.694, .114, .039], [-.912, 1.23, -6.768, .125, .039],
]

export function candlelight(scene: THREE.Scene) {
  const candles = originals.slice()
  scene.traverse(node => {
    if (node instanceof THREE.Mesh && ['Beeswax', 'Flame', 'Tallow', 'Wick'].includes(node.material.name)) {
      node.visible = false
    }
  })
  const add: PlaceCandle = (parent, x, base, z, h, r) => {
    const foot = parent.localToWorld(new THREE.Vector3(x, base, z))
    const scale = parent.getWorldScale(new THREE.Vector3())
    candles.push([foot.x, foot.y, foot.z, h * scale.y, r * scale.x])
  }
  function build() {
    const time = { value: 0 }
    const bodies = sculptWax(candles, time)
    const fire = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), flameMaterial(time), candles.length)
    const feet = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: `
        varying vec2 p;
        void main(){
          p = uv - .5;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        varying vec2 p;
        void main(){
          float r = length(p);
          gl_FragColor = vec4(.075, .022, .006, .62 * (1. - smoothstep(.22, .49, r)));
        }`,
    }), candles.length)
    const transform = new THREE.Matrix4()
    candles.forEach(([x, base, z, height, radius], i) => {
      transform.makeRotationX(-Math.PI / 2).scale(new THREE.Vector3(radius * 3.6, radius * 3.6, 1))
      feet.setMatrixAt(i, transform.setPosition(x, base + .001, z))
      const size = .85 + radius * 3
      transform.makeScale(size, size, size)
      fire.setMatrixAt(i, transform.setPosition(x, base + height + .003, z))
    })
    scene.add(bodies, feet, fire)
    return (seconds: number) => { time.value = seconds }
  }
  return { add, build }
}

// A shared indexed surface runs up the pillar, over the lobed rim and down
// into the liquid pool. The height of the lower lip varies along each runnel.
function sculptWax(candles: Placement[], time: { value: number }) {
  const positions: number[] = [], colors: number[] = [], heat: number[] = [], indices: number[] = []
  const { sin, cos, PI } = Math
  candles.forEach(([x, base, z, h, radius], i) => {
    const seed = i * 2.39996 + .74
    const n = 24
    function join(start: number, rings: number, sides: number) {
      for (let row = 0; row < rings - 1; row++) {
        for (let j = 0; j < sides; j++) {
          const a = start + row * sides + j, b = start + row * sides + (j + 1) % sides
          indices.push(a, a + sides, b, b, a + sides, b + sides)
        }
      }
    }
    const first = positions.length / 3
    const rows = 13
    for (let j = 0; j < n; j++) {
      const a = j * 2 * PI / n
      const r = radius * (1 + .023 * sin(3*a + seed) + .014 * sin(7*a - seed))
      const crest = h + .005 * sin(2*a + seed) + .003 * sin(5*a - seed) + .0015 * sin(9*a)
      const lip = crest - .015 - .005 * sin(6*a + seed) - .003 * cos(3*a - seed)
      const grain = .94 + .04 * cos(a * 13 + seed) + .035 * sin(seed)
      function vertex(row: number, width: number, y: number, shade: number, glow: number) {
        const k = first + row * n + j
        positions[k*3] = x + width * cos(a)
        positions[k*3+1] = base + y
        positions[k*3+2] = z + width * sin(a)
        colors[k*3] = .57 * shade * grain
        colors[k*3+1] = .385 * shade * grain
        colors[k*3+2] = .205 * shade * grain
        heat[k*2] = glow
        heat[k*2+1] = seed
      }
      vertex(0, r * 1.045, 0, .26, 0)
      vertex(1, r, .005, .68, 0)
      vertex(2, r * .99, lip * .55, .94, .015)
      vertex(3, r * .978, lip - .006, .92, .08)
      vertex(4, r * .988, lip, .93, .10)
      vertex(5, r + .001, lip + .002, .98, .14)
      vertex(6, r + .002, lip + .004, 1.07, .18)
      vertex(7, r + .001, (lip + crest) * .5 + .002, 1, .32)
      vertex(8, r, crest - .002, 1.06, .62)
      vertex(9, r * .91, crest + .001, 1, .91)
      vertex(10, r * .72, crest - .002, .9, 1)
      vertex(11, r * .57, h - .008, .72, .57)
      vertex(12, 0, h - .008, .45, .18)
    }
    join(first, rows, n)

    // Rounded drops thicken at the bottom, with a thinner trail back to the rim.
    for (let d = 0; d < 4; d++) {
      const a = seed + d * 2.4
      const depth = Math.min(h * .58, .115) * (.6 + .36 * sin(a * 3.3))
      const width = .0058 + .0016 * cos(a * 4.1)
      const drop = positions.length / 3
      const path = [[0, 0], [.003, .88], [.008, 1], [depth * .65, .62], [depth, 1.25], [depth + .004, 0]]
      for (const [rise, size] of path) {
        const t = rise / depth
        const angle = a + .045 * sin(5*t + seed)
        const r = radius * (.984 + .023 * sin(3*angle + seed) + .014 * sin(7*angle - seed))
        for (let j = 0; j < 6; j++) {
          const b = j * PI / 3
          positions.push(x + r*cos(angle) + width*size*cos(b), base + h - depth - .009 + rise,
            z + r*sin(angle) + width*size*sin(b))
          colors.push(.6, .405, .227)
          heat.push(.035 + .24*t*t, seed)
        }
      }
      join(drop, path.length, 6)
    }

    // Charred cotton bends slightly at its glowing end, inside the blue foot.
    const wick = positions.length / 3
    for (let row = 0; row < 4; row++) {
      const t = row / 3
      for (let j = 0; j < 6; j++) {
        const a = j * PI / 3
        const r = .0026 - .001 * t
        positions.push(x + r*cos(a) + .003*t*t*cos(seed), base + h - .009 + .029*t,
          z + r*sin(a) + .003*t*t*sin(seed))
        colors.push(.012, .006, .003)
        heat.push(row === 3 ? .3 : 0, seed)
      }
    }
    join(wick, 4, 6)
  })
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setAttribute('heat', new THREE.Float32BufferAttribute(heat, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const wax = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .54 })
  // The writing desk practical is just centimetres away. Compress its highlights
  // before adding the light transmitted through the thinner upper wax.
  wax.onBeforeCompile = shader => {
    shader.uniforms.time = time
    shader.vertexShader = 'uniform float time; attribute vec2 heat; varying float warmth;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        warmth = heat.x * (1. + .072*sin(time*7.1 + heat.y) + .038*sin(time*15.3 - heat.y));
      `)
    shader.fragmentShader = 'varying float warmth;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      outgoingLight /= 1. + .87 * outgoingLight.r;
      outgoingLight += vec3(1.65, .54, .083) * warmth;
      #include <opaque_fragment>
    `)
  }
  const mesh = new THREE.Mesh(geometry, wax)
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}

function flameMaterial(time: { value: number }) {
  return new THREE.ShaderMaterial({
    uniforms: { time }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      uniform float time;
      varying vec2 p;
      varying vec3 motion;
      varying float bloom;
      void main(){
        float seed = float(gl_InstanceID)*2.39996 + .74;
        // The original desk and shelf have their own soft light sprites.
        bloom = gl_InstanceID < 7 ? .08 : (gl_InstanceID < 13 ? .45 : 1.);
        float draft = sin(time*2.31 + seed) + .48*sin(time*5.47 - seed*3.);
        float flutter = sin(time*7.1 + seed) + .53*sin(time*15.3 - seed);
        motion = vec3(.13*draft + .047*flutter, .044*sin(time*9.87 + seed*2.), 1. + .075*flutter);
        float height = .088 * (motion.z + .105*sin(seed*1.7));
        p = (uv - .5)*.38 + vec2(0., .036);
        vec4 anchor = modelViewMatrix * instanceMatrix * vec4(0.,0.,0.,1.);
        // Keep the root at the wick when the camera pitches up or down.
        anchor.xyz += (vec3(p.x,0.,0.) + modelViewMatrix[1].xyz*p.y) * instanceMatrix[0].x;
        p /= height;
        gl_Position = projectionMatrix * anchor;
      }`,
    fragmentShader: `
      varying vec2 p;
      varying vec3 motion;
      varying float bloom;
      void main(){
        float t = clamp(p.y, 0., 1.);
        float x = p.x - motion.x*t*t - motion.y*sin(t*5.)*t;
        float width = .235 * sqrt(max(0., 4.*t*(1.-t))) * pow(1.-t, 1.28);
        float aa = max(.009, fwidth(x)*.62);
        float d = abs(x);
        float edge = (1.-smoothstep(width-aa, width+aa, d)) * smoothstep(0., .075, t)
          * (1.-smoothstep(.86, 1., t));
        float core = 1.-smoothstep(.16*width, .86*width + aa, d);
        float hollow = (1.-smoothstep(.02, .24, t))*core;
        vec3 gold = mix(vec3(1.,.245,.018), vec3(1.,.92,.53), core);
        vec3 flame = mix(vec3(.12,.27,.65), gold, smoothstep(.036,.158,t));
        float radius = length(vec2(p.x, (p.y-.32)*.88));
        float glow = .43*exp(-5.8*radius) + .082*exp(-1.9*radius);
        vec3 light = flame*edge*(1.-.85*hollow) + vec3(1.,.34,.048)*glow*motion.z*bloom;
        gl_FragColor = vec4(light, 1.-smoothstep(1.05,1.42,radius));
        #include <colorspace_fragment>
      }`,
  })
}
