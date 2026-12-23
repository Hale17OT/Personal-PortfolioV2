import * as THREE from 'three'
import { createBroom } from './broom'
import { fleeingLantern } from './springlife'

const tau = Math.PI * 2
const { sin, cos } = Math

// Each beetle carries its own pulse in the
// instance colour, with two close lights reaching the steps and bank.
export function createFireflies(scene: THREE.Scene, anchorCount: number) {
  const broom = createBroom(scene)
  const count = 49
  const swarm = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 disk;
      varying vec3 glow;
      void main() {
        disk = position.xy * 2. * mat2(instanceMatrix) / length(instanceMatrix[0].xyz);
        vec4 view = modelViewMatrix * instanceMatrix[3];
        glow = instanceColor * smoothstep(.65, 1.45, -view.z);
        view.xy += position.xy * max(length(instanceMatrix[0].xyz), -.025 * view.z);
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 disk;
      varying vec3 glow;
      void main() {
        float r = length(disk);
        vec2 body = disk * vec2(1.32, .89);
        float core = 1. - smoothstep(.039, .082, length(body));
        vec2 wing = vec2(abs(disk.x),disk.y);
        wing.y -= .048 + .47*wing.x;
        float wings = 1.-smoothstep(.58,1.,length((wing-vec2(.091,0.))/vec2(.092,.037)));
        float halo = .91 * exp(-9. * r) + .16 * exp(-6. * r*r);
        gl_FragColor = vec4(glow*(1.+1.8*core), min(1.,halo+core+.56*wings));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }), count+anchorCount)
  swarm.name = 'Fireflies - lanterns by the spring'
  swarm.frustumCulled = false
  swarm.renderOrder = 5
  const lamps = [new THREE.PointLight(0xe2ffcc, 0, 1.18), new THREE.PointLight(0xc8ffe2, 0, 1.2)]
  scene.add(swarm, ...lamps)
  const transform = new THREE.Object3D(), tint = new THREE.Color()
  const pulses = Array.from({length: count}, (_, i) => {
    // Small clusters along the damp edges leave the cataract open.
    const a = i * 2.39996
    if (i === 1) return [-.95,1.18,-5.89]
    if (i < 16) return [1.21*cos(a),1.38+.72*sin(a*2),-4.9+.86*sin(a)]
    if (i < 34) return [.29+1.51*cos(a),.79+1.26*sin(a*.63)**2,-7.91+1.48*sin(a)]
    if (i < 43) return [1.54*cos(a),1.23+.84*sin(a*2),-1.33+.82*sin(a)]
    return [i%2 ? -.42 : .88,.91+.19*(i-43),.52+.57*cos(a)]
  })
  return (seconds:number, flush:number, anchors:THREE.Vector3[]) => {
    broom(seconds,flush)
    const t = seconds*tau/36
    for (let i=0;i<count;i++) {
      const [x,y,z] = pulses[i]
      const a = i*4.57+t*(3+i%4)
      const beat = .5 + .5*cos((9+i%6)*t + i*1.716 + .68*sin(3*t+i))
      const light = i===0 ? .76+.38*beat : .026 + 1.23*beat**3
      if (i===0) fleeingLantern(seconds,transform.position)
      else transform.position.set(x+.28*cos(a)+.084*sin(11*t+i),
        y+.19*sin(a*2)+.063*sin(17*t+i)+flush*.45, z+.34*sin(a)-flush)
      transform.rotation.z = .59*sin(a)+.13*sin(t*117+i)
      transform.scale.setScalar(i===0 ? .44 : (.22+.031*(i%5)) * (.56+.66*light) * (i>=43 ? .53 : 1))
      transform.updateMatrix()
      swarm.setMatrixAt(i,transform.matrix)
      tint.set(i%3 ? 0xcdf9c5 : 0xd4ffec).multiplyScalar(light)
      swarm.setColorAt(i,tint)
      if (i < lamps.length) {
        lamps[i].position.copy(transform.position)
        lamps[i].intensity = (i===0 ? .115 : .29)*light
      }
    }
    swarm.count=count+anchors.length
    anchors.forEach((anchor,i)=>{
      transform.position.copy(anchor)
      transform.scale.setScalar(.44)
      transform.rotation.z=.32*sin(t*8+i)
      transform.updateMatrix()
      swarm.setMatrixAt(count+i,transform.matrix)
      swarm.setColorAt(count+i,tint.set(0xff5500).multiplyScalar(1.25+.3*cos(t*9+i)))
    })
    swarm.instanceMatrix.needsUpdate = true
    swarm.instanceColor!.needsUpdate = true
  }
}

// Arc length along the drawer, over its rounded lip, and onto the bench top.
function edge(s: number, out: THREE.Vector3) {
  const angle = THREE.MathUtils.clamp(s/.04,0,Math.PI*.5)
  out.set(2.467-Math.max(0,s-.05),1.09+Math.min(0,s)+.04*sin(angle),
    -.55+.04*cos(angle)-Math.max(0,s-.063)*.12)
  return angle
}

export function createNewt(scene: THREE.Scene) {
  const skin = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.35})
  const count = 46, sides = 16
  const positions = new THREE.BufferAttribute(new Float32Array((count+1)*sides*3),3)
  const colors:number[] = [], indices:number[] = []
  const color = new THREE.Color()
  for (let i=0;i<=count;i++) for (let j=0;j<sides;j++) {
    const spot = i%5===2 && (j===2 || j===6)
    color.set(i>24 ? 0x14182b : spot ? 0xf3a342 : j>8 ? 0x966037 : 0x39796c)
    color.multiplyScalar(.78+.21*cos(i*89+j))
    colors.push(color.r,color.g,color.b)
    const a=i*sides+j, b=i*sides+(j+1)%sides
    if (i) indices.push(a-sides,b-sides,a,a,b-sides,b)
  }
  const mesh = new THREE.BufferGeometry()
  mesh.setAttribute('position',positions)
  mesh.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
  mesh.setIndex(indices)
  const body = new THREE.Mesh(mesh,skin)
  body.name = 'Ink-tailed newt'
  const limbs = new THREE.InstancedMesh(new THREE.SphereGeometry(1,10,8),
    new THREE.MeshStandardMaterial({color:0x31413c,roughness:.48}),20)
  const eyes = new THREE.InstancedMesh(new THREE.SphereGeometry(.005,12,8),
    new THREE.MeshStandardMaterial({color:0x412609,emissive:0xe18b29,roughness:.13}),2)
  body.frustumCulled = limbs.frustumCulled = eyes.frustumCulled = false
  scene.add(body,limbs,eyes)
  const pivot = new THREE.Object3D(), axis = new THREE.Vector3(0,1,0)
  const p = new THREE.Vector3(), joint = new THREE.Vector3(), foot = new THREE.Vector3(), toe = new THREE.Vector3()
  function link(a:THREE.Vector3,b:THREE.Vector3,r:number,index:number) {
    pivot.position.lerpVectors(a,b,.5)
    pivot.scale.set(r,a.distanceTo(b)*.6,r)
    pivot.quaternion.setFromUnitVectors(axis,toeDirection.subVectors(b,a).normalize())
    pivot.updateMatrix()
    limbs.setMatrixAt(index,pivot.matrix)
  }
  const toeDirection = new THREE.Vector3()
  // Enclose the full climb, tail sway and toes. The pose is a function
  // of absolute time, so the first visible frame can sample it directly.
  const path = new THREE.Box3(new THREE.Vector3(2.15,.60,-.66), new THREE.Vector3(2.57,1.21,-.40))
  const frustum = new THREE.Frustum()
  const projection = new THREE.Matrix4()
  return (seconds:number, alert:number, camera: THREE.Camera) => {
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(projection)
    body.visible = limbs.visible = eyes.visible = frustum.intersectsBox(path)
    if (!body.visible) return
    const t = seconds*tau/36
    const climb = THREE.MathUtils.smoothstep(.5-.5*cos(t),.16,.78)
    const head = -.045 + .28*climb + alert*.061*(1-climb)
    const stride = climb*tau*5
    for (let i=0;i<=count;i++) {
      const u=i/count
      const angle=edge(head-u*.39,p)
      const w = i<7 ? .031*Math.sqrt(1-((i-3)/3.5)**2) :
        i<19 ? .019+.008*sin((i-7)*Math.PI/12) : .019*(1-u)/.59
      const sway = sin(stride-u*10+sin(3*t))* (.004 + .048*u*u)
      const lift = i<7 ? alert*.02*(1-i/7) : 0
      p.x+=sway*cos(angle)
      p.z-=sway*sin(angle)
      p.y+=lift*sin(angle)
      p.z+=lift*cos(angle)
      for (let j=0;j<sides;j++) {
        const lateral = w*cos(j*tau/sides), dorsal=w*.69*sin(j*tau/sides)
        positions.setXYZ(i*sides+j,p.x+lateral*cos(angle),p.y+dorsal*sin(angle),p.z+dorsal*cos(angle)-lateral*sin(angle))
      }
      if (i===3) for(let side=0;side<2;side++) {
        const d=side ? .022 : -.022
        pivot.position.set(p.x+d*cos(angle),p.y+.016*sin(angle),p.z+.016*cos(angle)-d*sin(angle))
        pivot.scale.setScalar(1)
        pivot.quaternion.identity()
        pivot.updateMatrix()
        eyes.setMatrixAt(side,pivot.matrix)
      }
      if (i!==8 && i!==18) continue
      for (let side=0;side<2;side++) {
        const sign=side ? 1 : -1
        const step=sin(stride)*sign*(i===8 ? 1 : -1)
        const advance=head-u*.39+step*.024
        const bend=edge(advance,foot)
        foot.x+=sign*.048*cos(bend)
        foot.y-=.026*sin(bend)
        foot.z-=.026*cos(bend)+sign*.048*sin(bend)
        joint.lerpVectors(p,foot,.61)
        joint.y+=.017*sin(angle)
        joint.z+=.017*cos(angle)
        joint.x+=sign*.013*cos(angle)
        joint.y-=.02*cos(angle)
        const k=(i===8 ? 0 : 10)+side*5
        link(p,joint,.008,k)
        link(joint,foot,.006,k+1)
        for(let finger=-1;finger<=1;finger++) {
          toe.copy(foot)
          toe.x+=finger*.008*cos(bend)-.012*sin(bend)
          toe.y+=.012*cos(bend)
          toe.z-=finger*.008*sin(bend)
          link(foot,toe,.002,k+3+finger)
        }
      }
    }
    positions.needsUpdate=true
    mesh.computeVertexNormals()
    limbs.instanceMatrix.needsUpdate=eyes.instanceMatrix.needsUpdate=true
  }
}
