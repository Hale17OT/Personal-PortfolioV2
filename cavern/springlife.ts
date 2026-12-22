import * as THREE from 'three'

const smooth = THREE.MathUtils.smoothstep

// Two passes over the bank. Both the swarm and the frog sample the same
// ambient clock, so a pause holds even a partly extended tongue in place.
export function fleeingLantern(time:number, point:THREE.Vector3, tracking = false) {
  const t = time % 9
  const strike = t - (t < 4 ? 1.65 : 6.05)
  const a = time * Math.PI * 2 / 9
  // The beetle breaks upward at full extension. The frog follows late.
  const escape = (smooth(strike,.11,.32)-smooth(strike,.42,1.23))
    * (tracking ? smooth(strike,.37,.76) : 1)
  point.set(
    .665 + .093*Math.sin(3*a) + .036*Math.cos(7*a) - .16*escape,
    1.275 + .069*Math.cos(2*a) + .044*Math.sin(5*a) + .19*escape,
    -6.42 + .105*Math.sin(2*a) - .12*escape,
  )
  return strike
}

// Local +Z faces out over the spring. Match the bedding plane beneath the
// four feet once. All of the motion is above the shoulders.
export function bankFrog(scene: THREE.Scene, perch: THREE.Vector3) {
  const frog = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10),
    new THREE.MeshStandardMaterial({roughness:.48}), 64)
  frog.name = 'Red-eyed tree frog'
  frog.position.copy(perch)
  frog.position.x += .06
  frog.position.y -= .007
  frog.position.z -= .074
  frog.rotation.set(-.07,-.94,.16,'ZXY')
  frog.scale.setScalar(1.22)

  const pivot = new THREE.Object3D()
  const tone = new THREE.Color()
  const moss = 0x769b3c, shadow = 0x263a32, toes = 0xe88734
  let count = 0
  function part(color:number, x:number,y:number,z:number, w:number,h:number,d:number, pitch=0, yaw=0) {
    pivot.position.set(x,y,z)
    pivot.rotation.set(pitch,yaw,0,'YXZ')
    pivot.scale.set(w,h,d)
    pivot.updateMatrix()
    frog.setColorAt(count,tone.set(color))
    frog.setMatrixAt(count,pivot.matrix)
    return count++
  }
  part(shadow,0,.053,-.018,.075,.05,.115,-.27)
  part(moss,0,.072,-.024,.071,.051,.11,-.28)
  for (const s of [-1,1]) {
    // Folded haunch, shin, bent elbow and wrist.
    part(moss,s*.077,.061,-.044,.039,.042,.084,-.4,s*.22)
    part(0x496243,s*.093,.031,-.059,.025,.026,.083,.19,s*.22)
    part(shadow,s*.065,.07,.037,.022,.021,.058,-.63,-s*.47)
    part(moss,s*.087,.031,.066,.018,.019,.064,.48,-s*.14)
    const heel = s < 0 ? .008 : .003
    for (let i=-1; i<=1; i++) {
      const x = s*(.085+i*.019), z = .151-.01*Math.abs(i)
      part(toes,(x+s*.082)*.5,.007,.128,.005,.005,.029,0,s*i*.48)
      part(toes,x,.006,z,.009,.006,.009)
      part(toes,s*(.125+i*.013),heel,-.007,.006,.005,.038,0,s*(.37+i*.3))
      part(toes,s*(.138+i*.023),heel,.021,.009,.006,.01)
    }
    for (let i=0;i<8;i++) {
      part(0x9a984f,s*(.044+.006*Math.cos(i)),.107-.006*i,-.019*i,.009,.004,.01)
    }
  }

  const throat = part(0xc4b989,0,.072,.074,.053,.034,.053)
  const jaw = part(0xc0b078,0,.093,.079,.083,.028,.069)
  part(0x371622,0,.105,.085,.085,.017,.069)
  part(0x92b54b,0,.122,.073,.089,.042,.082)
  const eyes = new Set<number>()
  for (const s of [-1,1]) {
    part(moss,s*.055,.148,.082,.039,.039,.04)
    eyes.add(part(0xd9521f,s*.065,.152,.104,.032,.032,.032))
    eyes.add(part(0x140a07,s*.078,.153,.131,.008,.023,.008))
    eyes.add(part(0xfffde5,s*.08,.165,.132,.005,.005,.006))
    part(shadow,s*.028,.133,.151,.005,.004,.004)
  }
  frog.count = count
  scene.add(frog)

  // A single glossy shaft with a rounded adhesive pad, stretched along +Y.
  const profile = [[.013,0],[.009,.15],[.007,.72],[.008,.88],[.014,.94],[.014,.975],[.01,.992],[0,1]]
  const tongue = new THREE.Mesh(
    new THREE.LatheGeometry(profile.map(([r,y]) => new THREE.Vector2(r,y)),12),
    new THREE.MeshStandardMaterial({color:0xff8194,roughness:.23,emissive:0x742237}),
  )
  tongue.name = 'Tree frog tongue'
  tongue.visible = false
  frog.add(tongue)
  const up = new THREE.Vector3(0,1,0)
  const target = new THREE.Vector3()
  const neck = new THREE.Vector3(0,.102,.034)
  const head = new THREE.Object3D()
  const center = new THREE.Matrix4().makeTranslation(0,-neck.y,-neck.z)
  const rest = Array.from({length:count-throat},(_,i) => {
    const index = i+throat
    const matrix = new THREE.Matrix4()
    frog.getMatrixAt(index,matrix)
    return {index,matrix}
  })
  return (time:number) => {
    const strike = fleeingLantern(time,target,true)
    const aim = smooth(strike,-.95,-.11)-smooth(strike,.51,1.24)
    const open = smooth(strike,-.085,.035)-smooth(strike,.36,.46)
    const reach = smooth(strike,0,.14)-smooth(strike,.19,.39)
    const breath = .5+.5*Math.sin(time*3.1+.47*Math.sin(time*1.4))
    const blink = smooth(Math.cos(time*1.28+2),.994,1)

    frog.worldToLocal(target)
    target.sub(neck)
    const pitch = Math.atan2(target.y,Math.hypot(target.x,target.z))
    const yaw = Math.atan2(target.x,target.z)
    head.rotation.set(-pitch*(.42+.58*aim),yaw*(.54+.46*aim),0,'YXZ')
    head.position.copy(neck)
    head.position.y += .004*breath*(1-aim)
    head.updateMatrix()
    head.matrix.multiply(center)
    for (const {index,matrix} of rest) {
      pivot.matrix.copy(matrix)
      const m = pivot.matrix.elements
      if (index === throat) {
        m[5] *= 1+.34*breath
        m[14] += .012*breath
      } else if (index === jaw) {
        m[13] -= .018*open
        m[6] += .006*open
        m[9] -= .018*open
      } else if (eyes.has(index)) {
        m[5] *= 1-.96*blink
        m[13] += (.15-m[13])*blink
      }
      pivot.matrix.premultiply(head.matrix)
      frog.setMatrixAt(index,pivot.matrix)
    }
    frog.instanceMatrix.needsUpdate = true

    tongue.visible = reach > .01
    if (tongue.visible) {
      tongue.position.set(0,.101,.145).applyMatrix4(head.matrix)
      target.add(neck).sub(tongue.position)
      tongue.scale.y = target.length()*reach
      tongue.quaternion.setFromUnitVectors(up,target.normalize())
    }
  }
}

// Look through the rippling surface into the shallows. The lateral wave
// increases towards the tail. Sweep the fins independently of the spine.
export const koi = /* glsl */ `
  float oval(vec2 p, vec2 radii) {
    float d = length(p/radii);
    return 1. - smoothstep(.92,1.05,d);
  }
  vec3 carp(vec3 pool, vec2 point, float a, float scale, float phase, vec3 pigment) {
    vec2 center = vec2(-.14+.55*cos(a), -7.81+.57*sin(a));
    vec2 forward = vec2(-sin(a),cos(a));
    vec2 d = (point-center)/scale;
    vec2 p = vec2(dot(d,forward),dot(d,vec2(-forward.y,forward.x)));
    if (abs(p.x)>.55 || abs(p.y)>.33) return pool;
    float beat = 4.6*clock + phase;
    p.y += (.01+.12*pow(max(0.,.29-p.x),2.))*sin(beat+8.*p.x);
    float side = abs(p.y);
    float w = .095+.067*p.x;
    float body = oval(p-vec2(.041,0.),vec2(.314,w));
    float fin = oval(vec2(p.x-.19+.93*side, side-.123),vec2(.065,.072+.018*cos(beat)));
    float fork = oval(vec2(p.x+.29+.93*side,side-.043),vec2(.116,.057));
    float rays = .76+.22*sin(47.*atan(side,.20-p.x));
    float red = smoothstep(.45,.51,grain(p*vec2(9.,14.)+phase)+.26*bell((p.x-.22)*19.));
    vec3 skin = mix(vec3(.61,.73,.61),pigment,red);
    skin *= (.97-.54*side/w)*(.82+.26*grain(p*93.));
    skin *= 1.-.9*oval(vec2(p.x-.243,side-.064),vec2(.014,.012));
    float sheen = grain(point*vec2(19.,32.) + clock*.53);
    vec3 fish = mix(pigment*rays,skin,body)*(.55+.69*sheen);
    float mask = max(body,.62*max(fin,fork));
    return mix(pool, fish+pool*.46,mask*.81);
  }
  vec3 shallows(vec3 pool, vec2 p, vec3 eye, vec2 slope) {
    if (p.y < -9.4 || p.y > -6.1 || abs(p.x)>1.69) return pool;
    vec3 ray = refract(-eye,normalize(vec3(slope.x,1.,slope.y)),.75);
    vec2 q = p + ray.xz * .14/(-ray.y);
    pool = carp(pool,q,clock*.31+1.88,.91,.8,vec3(.98,.122,.014));
    return carp(pool,q,clock*.31+.48,.68,17.1,vec3(.98,.51,.057));
  }
`
