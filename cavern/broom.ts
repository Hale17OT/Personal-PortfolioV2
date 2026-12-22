import * as THREE from 'three'

const { sin, cos, PI } = Math
type Ring = [x: number, y: number, z: number, radius: number]

// Sections run from the bristles towards the crooked grip (+X). Bake the
// sunlit tops and darker undersides into one mesh, including individual twigs.
export function createBroom(scene: THREE.Scene) {
  const vertices: number[] = [], colors: number[] = [], indices: number[] = []
  const tint = new THREE.Color()
  function sweep(rings: Ring[], color: number, sides = 12, depth = 1) {
    const start = vertices.length / 3
    rings.forEach(([x,y,z,r], i) => {
      for (let j=0; j<sides; j++) {
        const angle = j*2*PI/sides
        vertices.push(x,y+r*cos(angle),z+depth*r*sin(angle))
        const sheen = .43+.36*cos(angle)+.42*Math.pow(Math.abs(sin(angle*2)),14)
        tint.set(color).multiplyScalar(sheen*(.84+.16*cos(17*j+i*.51)))
        colors.push(tint.r,tint.g,tint.b)
        if (!i) continue
        const a = start+i*sides+j, b = start+i*sides+(j+1)%sides
        indices.push(a-sides,b-sides,a, a,b-sides,b)
      }
    })
  }

  sweep([[-.45,0,0,.04],[-.14,0,0,.036],[.08,.018,.01,.031],[.37,.009,.03,.028],
    [.62,.052,.02,.03],[.74,.107,0,.037],[.84,.121,0,.041],[.88,.113,0,.001]],0xa65b2b,24)
  sweep([[-.78,-.068,0,.001],[-.71,-.033,0,.116],[-.59,-.006,0,.133],
    [-.4,.007,0,.097],[-.25,0,0,.058],[-.22,0,0,.001]],0x643518)
  const straw = [0xe4a247,0x8b4520,0xb76324,0xf2bf68,0x763818,0x492019,0xb67c47]
  for (let i=0; i<168; i++) {
    const a = i*2.39996, length = .57+.083*cos(i*63.7)
    const fan = (.154+.035*sin(i*27))*(i%3 ? 1 : .6+.45*sin(i*1.4))
    const twig: Ring[] = []
    for (let j=0; j<=8; j++) {
      const u = 1-j/8, spread = .038+fan*sin(u*1.87)
      const bend = a+.56*u+.07*sin(u*7+i)
      twig.push([-.24-length*u,spread*cos(bend)-.085*u**3,spread*sin(bend)*.79,
        .002+.013*sin((u+.19)*2.65)])
    }
    sweep(twig,straw[i%straw.length],4)
  }
  // Ox-blood leather, brass ferrules, and cord wound around the grip.
  function binding(x:number, y:number, z:number, r:number, width:number, color:number) {
    sweep([[x-width,y,z,r*.76],[x-width*.83,y,z,r],[x+width*.83,y,z,r],[x+width,y,z,r*.76]],color)
  }
  binding(-.275,0,0,.095,.076,0x911628)
  for (let i=0;i<9;i++) binding(-.31+i*.009,0,0,.097,.004,0xbe2b33)
  for (const x of [-.344,-.317,-.225,-.204]) binding(x,0,0,.101,.009,0xffbd46)
  for (let i=0; i<8; i++) binding(.44+i*.02,.021+i*.0034,.026,.034,.01,i%7 ? 0x502119 : 0xffb852)
  binding(.8,.114,0,.046,.016,0xffbd46)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3))
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
  geometry.setIndex(indices)
  const broom = new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({vertexColors:true}))
  broom.name = 'The ferryman’s besom'
  broom.scale.setScalar(.87)
  scene.add(broom)

  return (seconds:number, flush:number) => {
    // Bank into the ends of the oval. The handle points along the tangent
    // even as the broom turns away into the mist.
    const t = seconds*PI/6
    const a = t+.17*sin(2*t)
    broom.position.set(.13+1.15*sin(a),2.42+.17*sin(2*a)+.045*sin(5*t)+flush*.8,
      -6.85+.64*cos(a)-flush*1.4)
    broom.rotation.set(-.38*sin(a),Math.atan2(.64*sin(a),1.15*cos(a)),
      .18*cos(2*a)+.041*cos(5*t),'YZX')
  }
}
