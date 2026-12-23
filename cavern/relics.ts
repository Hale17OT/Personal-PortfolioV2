import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import * as T from 'three'
import { bake } from './bake'

type XYZ = [number, number, number]
const vec = ([x,y,z]: XYZ) => new T.Vector3(x,y,z)

export function createRelics(scene: T.Scene, house: T.Object3D) {
  // Small bump variation catches the existing lamps at grazing angles.
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const noise = ctx.createImageData(128,128)
  for (let i = 0; i < noise.data.length; i += 4) {
    const x = (i / 4) % 128, y = Math.floor(i / 512)
    const wave = Math.sin(x * .8 + Math.sin(y * .44) * .4)
    const fleck = Math.sin(x * 191.7 + y * 873.1)
    noise.data[i] = noise.data[i+1] = noise.data[i+2] = 126 + 24 * wave + 42 * fleck
    noise.data[i+3] = 255
  }
  ctx.putImageData(noise,0,0)
  const bumpMap = new T.CanvasTexture(canvas)
  const finish = (color: number, roughness: number, metalness = 0, bumpScale = .015) =>
    new T.MeshStandardMaterial({color,roughness,metalness,bumpMap,bumpScale})
  const leather = finish(0x713e28,.83), edge = finish(0x2b1b14,.85)
  const brass = finish(0xad7943,.39,.76,.011), gold = finish(0xe2b26b,.32,.69,.008)
  const walnut = finish(0x42251a,.72), grain = finish(0x765033,.74)
  const linen = finish(0xcaad7b,.94), paper = finish(0xd4b986,.93)
  const wax = finish(0x8f3023,.48), slate = finish(0x4a454c,.77,.16,.04)
  const enamel = [0x9f422d,0xbf7445,0xa99a46,0x3f7770].map(c=>finish(c,.32,.25))
  const gem = [0x363362,0x484789,0x64649e,0x303353,0x48496a].map(c=>finish(c,.35,.29,.023))

  function mesh(parent:T.Object3D, geometry:T.BufferGeometry, material:T.Material | T.Material[], at:XYZ = [0,0,0]) {
    const part = new T.Mesh(geometry,material)
    part.position.copy(vec(at))
    part.castShadow = part.receiveShadow = true
    parent.add(part)
    return part
  }
  const box = (p:T.Object3D,m:T.Material,at:XYZ,size:XYZ) => mesh(p,new T.BoxGeometry(...size),m,at)
  const bead = (p:T.Object3D,m:T.Material,at:XYZ,r:number) => mesh(p,new T.SphereGeometry(r,10,8),m,at)
  const disc = (p:T.Object3D,m:T.Material,at:XYZ,r:number,d:number,sides=28) =>
    mesh(p,new T.CylinderGeometry(r,r,d,sides),m,at)
  const rim = (p:T.Object3D,m:T.Material,at:XYZ,r:number,d:number) =>
    mesh(p,new T.TorusGeometry(r,d,7,30),m,at)
  function rail(p:T.Object3D,m:T.Material,r:number,...points:XYZ[]) {
    return mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(vec)),Math.max(6,points.length*4),r,6,false),m)
  }
  function cut(p:T.Object3D,m:T.Material,points:number[][],depth:number,bevel=.016) {
    const path = new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
    return mesh(p,new T.ExtrudeGeometry(path,{depth,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2}),m)
  }

  function dock(at:XYZ, yaw:number, build:(root:T.Group)=>void) {
    const root = new T.Group()
    root.position.copy(vec(at))
    root.rotation.y = yaw
    scene.add(root)
    build(root)
    return root
  }
  // Keep the soft floor contact in place when the purse leaves the hearth.
  const shade = document.createElement('canvas')
  shade.width = shade.height = 64
  const pen = shade.getContext('2d')!
  const shadow = pen.createRadialGradient(32,32,3,32,32,31)
  shadow.addColorStop(0,'#160804b3')
  shadow.addColorStop(1,'#16080400')
  pen.fillStyle = shadow
  pen.fillRect(0,0,64,64)
  // The shell base meets the bed at y = -.012 here.
  const purse = dock([.723,-.009,-.85],-.25,p=>{
    const hide=finish(0xb35e2c,.68)
    hide.emissive.set(0x451809)
    const shell=bead(p,hide,[0,.21,0],.28)
    shell.scale.set(1,.76,.56)
    const flap = cut(p,edge,[[-.23,.33],[-.15,.435],[.15,.435],[.23,.33],[.16,.24],[0,.195],[-.16,.24]],.048,.026)
    flap.position.z = .115
    rail(p,leather,.022,[-.16,.38,-.03],[-.12,.445,0],[.12,.445,.004],[.17,.38,-.03])
    rail(p,brass,.005,[-.2,.32,.188],[-.14,.238,.189],[0,.194,.188],[.14,.238,.189],[.2,.32,.188])
    for (let i=0;i<13;i++) {
      const a = Math.PI+.126+i*.24
      const x = .202*Math.cos(a), y = .227+.147*Math.sin(a)
      const z = .28*.56*Math.sqrt(1-(x/.28)**2-((y-.21)/(.28*.76))**2)
      box(p,linen,[x,y,z-.006],[.019,.009,.019]).rotation.z=a+Math.PI/2
    }
    rim(p,brass,[0,.273,.199],.083,.011)
    const coin = new T.Group()
    disc(coin,finish(0xffd66c,.39,.37),[0,0,0],.069,.019).rotation.x=Math.PI/2
    rim(coin,brass,[0,0,.013],.052,.005)
    box(coin,edge,[0,0,.018],[.008,.058,.008]).rotation.z=.58
    coin.position.set(0,.273,.2)
    p.add(coin)
  })
  purse.scale.setScalar(.9)
  const clasp = purse.children[purse.children.length-1]
  const contact = mesh(scene,new T.PlaneGeometry(.47,.31),new T.MeshBasicMaterial({
    map:new T.CanvasTexture(shade), transparent:true, depthWrite:false,
  }),[purse.position.x,.017,purse.position.z])
  contact.rotation.set(-Math.PI/2,0,-purse.rotation.y)
  contact.name = 'Purse floor contact'
  contact.castShadow = contact.receiveShadow = false

  const rack = new T.Group()
  rack.position.set(2.88,1.94,-1.53)
  scene.add(rack)
  box(rack,walnut,[0,0,0],[.84,.07,.37])
  for(const x of [-.33,.33]) rail(rack,brass,.013,[x,-.25,-.14],[x,-.09,-.026],[x,0,.13])
  const bird = dock([2.88,2,-1.45],-.34,p=>{
    const wing = [[0,.034],[.34,.15],[.196,.235],[0,.105]]
    for (const sign of [-1,1]) {
      const leaf = cut(p,sign<0?brass:gold,wing,.014,.004)
      leaf.scale.x=sign
      leaf.rotation.x=.63
      // Keep the spar on the bevelled upper face in the wing's own plane.
      const spar = rail(p,brass,.006,[sign*.025,.068,.018],[sign*.17,.133,.018],[sign*.311,.151,.018])
      spar.rotation.x = leaf.rotation.x
    }
    const body = cut(p,brass,[[-.19,.006],[-.02,.086],[.09,.19],[.19,.115],[.1,.095],[.033,.02]],.061,.007)
    body.rotation.y=-.45
    bead(p,edge,[0,0,0],.009).position.set(.111,.141,.068).applyEuler(body.rotation)
  })

  const tiles = dock([-.965,.938,-3.165],.65,p=>{
    const symbols = [[[-.055,-.053],[0,.056],[.055,-.053]], [[-.052,.044],[.053,.018],[-.043,-.051]], [[-.048,-.046],[.051,.052],[.05,-.043]]]
    for(let i=0;i<3;i++) {
      const tile=new T.Group()
      p.add(tile)
      tile.position.set((i-1)*.227,.104+(.013*(i%2)),.012)
      tile.rotation.z=(i-1)*.24
      cut(tile,slate,[[-.077,-.079],[.066,-.079],[.08,-.047],[.069,.077],[-.063,.077],[-.081,.044]],.051,.01)
      rail(tile,gold,.006,...symbols[i].map(([x,y]):XYZ=>[x,y,.057]))
      if(i<2) rim(p,brass,[(i-.5)*.227,.117,.038],.051,.009).rotation.x=.56
    }
  })

  const cabinet = dock([1.47,.955,-2.744],-.93,p=>{
    box(p,walnut,[0,.209,0],[.43,.398,.266])
    for (const y of [.036,.4]) box(p,grain,[0,y,0],[.471,.04,.292])
    for (const x of [-.15,.15]) for (const z of [-.089,.089]) box(p,walnut,[x,.012,z],[.049,.045,.047])
    for(let i=0;i<4;i++) {
      const y=.106+i*.074
      box(p,grain,[0,y,.143],[.378,.064,.046])
      box(p,enamel[i],[-.105+i*.043,y,.172],[.083,.039,.012])
      box(p,brass,[.104,y+.016,.172],[.017,.012,.022])
      rim(p,brass,[.104,y,.179],.018,.005)
      for(const x of [-.164,.164]) bead(p,gold,[x,y,.165],.008)
    }
  })

  // The long brush is removable. Its two companions belong to the desk.
  const brush = dock([-.737,1.2,.71],0,()=>{})
  brush.rotation.set(-.06,0,-2.95)
  brush.scale.setScalar(.6)
  const shaft = new T.Group()
  shaft.name = 'Brush shaft'
  shaft.rotation.z = .025
  brush.add(shaft)
  const wood = finish(0x6b3f22,.55,.02,.02)
  wood.emissive.set(0x1c0d05)
  const ferrule = finish(0xa9773c,.42,.7,.012)
  ferrule.emissive.set(0x1a0f04)
  const pigment = finish(0xa3174f,.7,.05,.009)
  const hairs = finish(0x3a1a22,.78)
  function turned(parent:T.Group, m:T.Material, profile:number[][], sides=24) {
    return mesh(parent,new T.LatheGeometry(profile.map(([y,r])=>new T.Vector2(r,y)),sides),m)
  }
  turned(shaft,wood,[[-.115,.031],[-.055,.035],[.05,.033],[.34,.016],[.35,.012],[.357,0]])
  for (const y of [.28,.303,-.07]) disc(shaft,brass,[0,y,0],y<0?.036:.022,.009)
  disc(shaft,ferrule,[0,-.163,0],.038,.114)
  for (const y of [-.108,-.123,-.196,-.215]) disc(shaft,brass,[0,y,0],.041,.008)
  turned(shaft,pigment,[[-.364,0],[-.322,.024],[-.283,.046],[-.249,.052],[-.218,.036]])
  for (let i=0;i<14;i++) {
    const a=2*Math.PI*i/14
    const hair=(y:number,r:number):XYZ=>[r*Math.cos(a),y,r*Math.sin(a)]
    rail(shaft,hairs,.0022,hair(-.218,.036),hair(-.25,.052),hair(-.284,.046),hair(-.322,.023))
  }

  const companions = new T.Group()
  companions.name = 'Desk brush companions'
  scene.add(companions)
  for (const [i,[x,z,roll,pitch,scale]] of [[-.655,.735,.1,-.12,.8],[-.7,.735,.26,.05,.72]].entries()) {
    const rest = new T.Group()
    companions.add(rest)
    rest.position.set(x,1,z)
    rest.rotation.set(pitch,0,roll)
    rest.scale.setScalar(scale)
    turned(rest,i?walnut:grain,[[-.055,0],[-.05,.01],[.02,.011],[.1,.008],[.247,.011]],12)
    turned(rest,ferrule,[[.242,.012],[.25,.014],[.286,.013],[.297,.015]],12)
    disc(rest,brass,[0,.251,0],.014,.006,12)
    const tip = turned(rest,finish(i?0x2f7d78:0xc98a2b,.86),i
      ? [[.292,.012],[.313,.016],[.346,.014],[.357,.009],[.36,0]]
      : [[.292,.013],[.317,.019],[.344,.018],[.353,.013],[.354,0]],12)
    if (!i) tip.scale.z=.45
  }

  const plinth = new T.Group()
  plinth.position.set(-.64,.31,-6.18)
  scene.add(plinth)
  const cobble=disc(plinth,slate,[0,.02,0],.22,.16,7)
  cobble.scale.z=.75
  const star = dock([-.64,.411,-6.18],.2,p=>{
    // Seven ground side planes and two caps make the nine-faced stone.
    const u=(r:number,y:number,a:number):XYZ=>[Math.cos(a)*r,y,Math.sin(a)*r]
    const low = Array.from({length:7},(_,i)=>u(.19,.01,i*Math.PI*2/7))
    const high = low.map(([x,,z])=>[x*.72-.052,.32+x*.42,z*.72] as XYZ)
    const vertices:number[]=[]
    const rock=new T.BufferGeometry()
    function face(points:XYZ[],index:number) {
      const start=vertices.length/3
      for(let i=1;i<points.length-1;i++) vertices.push(...points[0],...points[i],...points[i+1])
      rock.addGroup(start,vertices.length/3-start,index%gem.length)
    }
    for(let i=0;i<7;i++) {
      const next=(i+1)%7
      face([low[next],low[i],high[i],high[next]],i)
    }
    face([...high].reverse(),4)
    face(low,1)
    rock.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    const uv:number[]=[]
    for(let i=0;i<vertices.length;i+=3) uv.push(vertices[i]*2.5+.5,vertices[i+1]*2.2+vertices[i+2]*.8)
    rock.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    rock.computeVertexNormals()
    mesh(p,rock,gem)
    // Interpolate on the same triangles as face(), including the sloping cap.
    for (const [i,side] of [0,1,2,2,1,0].entries()) {
      const t = .16 + i*.13
      const a = vec(low[side+1]), b = vec(low[side]), c = vec(high[side]), d = vec(high[side+1])
      const at = t <= .5
        ? a.multiplyScalar(.5).addScaledVector(b,.5-t).addScaledVector(c,t)
        : a.multiplyScalar(1-t).addScaledVector(c,.5).addScaledVector(d,t-.5)
      bead(p,gold,at.toArray(),.009)
    }
  })

  const folio = dock([-1.9,.897,1.06],.23,p=>{
    box(p,leather,[0,.027,0],[.43,.055,.57])
    box(p,paper,[0,.061,0],[.397,.052,.536])
    for(let i=0;i<6;i++) box(p,i%2?paper:linen,[0,.04+.007*i,.269],[.391,.002,.008])
    box(p,leather,[0,.092,0],[.436,.025,.576])
    for(const x of [-.201,.201]) for(const z of [-.267,.267]) bead(p,brass,[x,.105,z],.018).scale.y=.25
    for(const x of [-.114,.121]) box(p,linen,[x,.107,0],[.016,.007,.585])
    disc(p,wax,[.028,.116,.053],.061,.027,13)
    rim(p,brass,[.028,.132,.053],.042,.004).rotation.x=-Math.PI/2
    box(p,gold,[.028,.135,.053],[.01,.006,.05]).rotation.y=.52
  })

  const hook = new T.Group()
  hook.name='Shelf hook'
  hook.position.set(-2.25,2.32,.41)
  hook.rotation.y=.49
  scene.add(hook)
  const iron=finish(0x291c19,.64,.64)
  box(hook,iron,[0,-.146,-.19],[.071,.38,.032])
  rail(hook,iron,.022,[0,-.28,-.19],[0,-.305,-.29],[0,-.306,-.58])
  for(const y of [.017,-.096])bead(hook,brass,[0,y,-.17],.012)
  rail(hook,iron,.014,[0,0,-.19],[0,.012,-.055],[0,-.036,.021],[0,-.041,.056],[0,.011,.075])
  const thread=finish(0x452715,.86)
  const bronze=finish(0xb67939,.58,.66)
  const cord = dock([-2.25,2.32,.41],.49,p=>{
    rail(p,thread,.009,[0,-.03,.044],[-.10,-.11,.021],[-.11,-.245,.029],[-.027,-.451,.019],[0,-.47,0],[.115,-.31,.031],[.093,-.115,.022],[0,-.03,.044])
    rail(p,edge,.009,[-.027,-.409,.012],[.009,-.48,.018],[.028,-.559,-.007])
    for(const [i,at] of ([[-.097,-.245,.042],[.101,-.31,.044],[-.027,-.451,.032]] as XYZ[]).entries()) {
      const token=disc(p,i===0?bronze:i===1?brass:slate,at,.059,.017,6+i*2)
      token.rotation.x=Math.PI/2
      rim(p,gold,[at[0],at[1],at[2]+.012],.037,.004)
      box(p,edge,[at[0],at[1],at[2]+.018],[.01,.04,.020]).rotation.z=.28*i
    }
  })

  rack.name='Bird shelf'
  plinth.name='Stone plinth'
  const objects=[house,purse,bird,tiles,cabinet,brush,star,folio,cord]
  objects.forEach((object,i)=>{ if(i) object.name='Relic '+i })
  // Fill the gap between the cord strands. The brush uses its visible
  // ferrule and the screen-space touch target, so the pot still occludes it.
  const proxy = box(cord,edge,[.006,-.288,.015],[.239,.51,.083])
  proxy.visible = proxy.castShadow = false
  // Batch rigid siblings, keeping the clasp and tap proxy independent.
  function batch(group:T.Object3D){
    const sets=new Map<T.Material,T.Mesh[]>()
    for(const part of group.children){
      if(!(part instanceof T.Mesh) || Array.isArray(part.material) || !part.visible)continue
      if(!sets.has(part.material))sets.set(part.material,[])
      sets.get(part.material)!.push(part)
    }
    for(const [material,parts] of sets){
      if(parts.length<2)continue
      const geometries=parts.map(part=>{
        part.updateMatrix()
        return bake(part.geometry,part.matrix)
      })
      mesh(group,mergeGeometries(geometries),material)
      group.remove(...parts)
      geometries.forEach(g=>g.dispose())
    }
  }
  for (const root of [...objects.slice(1),shaft,hook,rack,...companions.children]) batch(root)
  return {objects, frame(time:number, purseAtHome:boolean) {
    clasp.rotation.y=.43*Math.sin(time*1.35)
    contact.visible=purseAtHome
  }}
}
