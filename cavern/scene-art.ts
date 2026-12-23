import { createSpring } from './spring'
import { bake } from './bake'
import { kindle } from './firelight'
import { addVapour } from './atmosphere'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// The spotlight sees the same silhouette across material seams. Use one
// position-only caster per rigid assembly, retaining the actual mesh outlines.
// Each proxy travels with its parent and only participates on shadow frames.
export function batchCasters(scene:THREE.Scene,roots:THREE.Object3D[]){
  const batches=new Map<THREE.Object3D,THREE.BufferGeometry[]>()
  const anchors=new Set(roots)
  const material=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false,depthTest:false})
  const proxies:THREE.Mesh[]=[]
  scene.updateMatrixWorld(true)
  scene.traverseVisible(part=>{
    if(!(part instanceof THREE.Mesh) || !part.castShadow || part instanceof THREE.InstancedMesh || part instanceof THREE.SkinnedMesh)return
    // A single-mesh rotor already is its own moving caster. Baking it into
    // its parent's batch would leave the shadow at the initial angle.
    if(anchors.has(part))return
    const geo=part.geometry as THREE.BufferGeometry
    if(!geo.attributes.position || geo.morphAttributes.position)return
    let root=part.parent
    while(root && root!==scene && !anchors.has(root))root=root.parent
    if(!root)return
    const transform=root.matrixWorld.clone().invert().multiply(part.matrixWorld)
    const vertices=geo.attributes.position
    const positions=new THREE.Float32BufferAttribute(new Float32Array(3*vertices.count),3)
    for(let i=0;i<vertices.count;i++)positions.setXYZ(i,vertices.getX(i),vertices.getY(i),vertices.getZ(i))
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',positions)
    if(geo.index)g.setIndex(geo.index)
    if(!batches.has(root))batches.set(root,[])
    batches.get(root)!.push(bake(g,transform))
    part.castShadow=false
  })
  for(const [parent,parts] of batches){
    const proxy=new THREE.Mesh(mergeGeometries(parts),material)
    proxy.visible=false
    proxy.raycast=()=>{}
    proxy.castShadow=true
    // The renderer also queues visible proxies for its color pass. Only
    // submit their triangles inside Three's shadow render callbacks.
    proxy.geometry.setDrawRange(0,0)
    proxy.onBeforeShadow=()=>proxy.geometry.setDrawRange(0,Infinity)
    proxy.onAfterShadow=()=>proxy.geometry.setDrawRange(0,0)
    parent.add(proxy)
    proxies.push(proxy)
  }
  return (needed:boolean)=>{for(const proxy of proxies)proxy.visible=needed}
}

export function finishCavern(scene: THREE.Scene, model: THREE.Object3D) {
  const paint = new Set<THREE.Material>()
  model.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return
    object.castShadow = object.receiveShadow = true
    for (const material of (Array.isArray(object.material) ? object.material : [object.material])) {
      if (material instanceof THREE.MeshStandardMaterial && !paint.has(material)) {
        paint.add(material)
        finishMaterial(material)
      }
    }
  })

  scene.add(new THREE.HemisphereLight(0xb4c8e4, 0x695039, .44))
  function practical(color: number, intensity: number, x: number, y: number, z: number, distance: number) {
    const light = new THREE.PointLight(color, intensity, distance)
    light.position.set(x, y, z)
    scene.add(light)
    return light
  }
  const key = new THREE.SpotLight(0xffdda6, 23, 9, 1.01, .72)
  key.position.set(-1.92, 3.02, 2.32)
  key.target.position.set(-1.23, 1.24, .15)
  key.castShadow = true
  key.shadow.mapSize.set(1536, 1536)
  key.shadow.camera.near = .23
  key.shadow.bias = -.00024
  key.shadow.normalBias = .007
  key.shadow.radius = 2
  scene.add(key, key.target)
  const deskLight = practical(0xffa457, 3.6, -1.96, 1.46, .99, 2.35)
  practical(0xffbc79, 2.7, 2.51, 2, -1.64, 4.8)
  practical(0x8ecded, 57, .87, 4.45, -8.9, 10)
  practical(0x50b4db, 7.5, .3, .83, -7.3, 4.7)
  practical(0xff9940, 2.9, -1.05, 1.78, -6.38, 3)
  practical(0xffb770, 6.6, -.52, 2.41, -.65, 5.88)
  practical(0xffddbb, 8, 2.42, 2.46, 2.83, 5.8)
  const shelfLight = practical(0xffaa56, 2.9, 3.09, 2.91, -1.65, 2.4)
  practical(0xaccbff, 3.9, -1.54, 2.82, -.63, 3.8)
  const hearth = practical(0xff6016, 3.8, 1.54, .178, .51, 2.33)
  hearth.decay = 1.38
  const brewLight = practical(0xeecb96, .58, 1.53, 1.82, .38, 2.45)

  const texture = shadowTexture()
  const house = model.getObjectByName('House')!
  const tether = house.position.clone()
  const contact = new THREE.Group()
  scene.add(contact)
  for (const x of [-.343, .343]) {
    for (const z of [-.196, .196]) {
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(.22, .154), new THREE.MeshBasicMaterial({
        map: texture, color: 0x160700, transparent: true, opacity: .84, depthWrite: false,
      }))
      pad.rotation.x = -Math.PI / 2
      pad.position.set(x, 0, z)
      contact.add(pad)
    }
  }
  contact.position.set(tether.x, .886, tether.z)
  contact.quaternion.copy(house.quaternion)
  function glow(x: number, y: number, z: number, size: number, color: number, opacity: number) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: texture, color, opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    }))
    sprite.position.set(x, y, z)
    sprite.scale.setScalar(size)
    scene.add(sprite)
  }
  for (const [x,y,z] of [[-2,1.392,.97],[-2.714,1.034,.54],[-2.831,1.118,.58],
    [2.758,1.63,-2.27],[3.827,1.105,-1.97],[3.827,2.802,-1.97],[3.19,2.866,-1.8]]) {
    glow(x, y, z + .025, .43, 0xff8c28, .34)
    glow(x, y, z + .021, .135, 0xffcd74, .82)
  }
  glow(-1.2, 1.56, -6.1, .94, 0xffac4d, .28)
  glow(.41, .26, -8.87, 2.7, 0x5eb6cd, .31)
  glow(1.51, .28, .94, 1.31, 0xff4907, .34)
  glow(1.57, .24, .99, .89, 0xff850e, .23)
  for (const [x, y, z, width, depth, opacity] of [
    [-1.29, .884, .61, 1.17, .91, .6],
    [1.53, .038, .38, 2.38, 2.14, .89],
    [2.63, .042, -.86, 2.55, 1.8, .71],
  ]) {
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(width, depth),
      new THREE.MeshBasicMaterial({ map: texture, color: 0x05080a, transparent: true, opacity, depthWrite: false }))
    shadow.position.set(x, y, z)
    shadow.rotation.x = -Math.PI / 2
    scene.add(shadow)
  }
  const spring = createSpring(scene, model)
  const flow = { value: 0 }
  kindle(scene, flow)
  const vapour = addVapour(scene, flow)
  const sparks = Array.from({ length: 12 }, (_, i) => {
    const point = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, color: i % 3 ? 0xffa04a : 0xf6d09d,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
    point.scale.setScalar(.035 + i % 3 * .018)
    scene.add(point)
    return point
  })

  return {
    contactTexture: texture,
    frame(time: number, steady: boolean, lightweight: boolean, brewTint: number, brewColor: THREE.Color) {
      deskLight.intensity = steady ? 3.6 : 3.6 + .18*Math.sin(time*7.1) + .09*Math.sin(time*16.7)
      shelfLight.intensity = steady ? 2.9 : 2.9 + .14*Math.sin(time*6.8+2) + .08*Math.sin(time*13.2)
      hearth.intensity = steady ? 3.8 : 3.8 + Math.sin(time * 8.1) * .61 + Math.sin(time * 13.7) * .34
      contact.visible = house.position.distanceToSquared(tether) < .002
      flow.value = time
      vapour(lightweight, brewTint)
      brewLight.intensity = .58 + brewTint * 2
      brewLight.color.set(0xeecb96).lerp(brewColor, brewTint)
      spring(time, steady, lightweight)
      sparks.forEach((spark, i) => {
        const age = (time * (.44 + i % 4 * .045) + i * .173) % 1
        spark.visible = !steady && !lightweight
        spark.position.set(1.53 + Math.cos(i * 2.4 + age) * (.55 + age * .12), .17 + age * 1.1,
          .38 + Math.sin(i * 2.4 + age) * .56)
        spark.material.opacity = Math.sin(Math.PI * age) * .7
      })
    },
  }
}



function shadowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const context = canvas.getContext('2d')
  if (context) {
    const radial = context.createRadialGradient(32, 32, 0, 32, 32, 32)
    radial.addColorStop(0, 'rgba(255,255,255,.94)')
    radial.addColorStop(.43, 'rgba(255,255,255,.66)')
    radial.addColorStop(1, 'rgba(255,255,255,0)')
    context.fillStyle = radial
    context.fillRect(0, 0, 64, 64)
  }
  return new THREE.CanvasTexture(canvas)
}

function finishMaterial(material: THREE.MeshStandardMaterial) {
  const stone = /^(Basalt|Shale|Wet|Moss)/.test(material.name)
  const wood = /^(Oak|Roots|Calf|Ebony|Cordovan|Vellum)/.test(material.name)
  const pool = material.name.startsWith('Pool')
  if (material.map) material.map.anisotropy = 8
  if (material.normalMap) material.normalMap.anisotropy = 4
  if (/^Parchment/.test(material.name)) material.color.multiplyScalar(.68)
  if (/^Honey/.test(material.name)) material.emissiveIntensity *= 1.05
  if (/^Cinders/.test(material.name)) {
    material.emissiveIntensity *= .27
    material.emissive.g *= .43
    material.color.g *= .45
    material.roughness = 1
  }
  if (/^Ochre/.test(material.name)) material.color.multiplyScalar(.45)
  if (/^Shore/.test(material.name)) material.roughness = .57
  if (/^(Limestone|Schist|Calcite)/.test(material.name)) material.color.multiplyScalar(.74)
  if (/^(Oak|Leather|Bark|Smoked|Iron)/.test(material.name) && material.map) {
    material.color.multiplyScalar(.69)
    return
  }
  const metal = /^(Iron|Brass)/.test(material.name)
  const paper = /^(Wax|Ivory)/.test(material.name)
  if (!stone && !wood && !pool && !metal && !paper) return
  if (!metal) material.roughness = pool ? .23 : material.name.startsWith('Wet') ? .56 : .82
  if (!metal) material.metalness = pool ? .2 : .02
  const grains = metal || paper
    ? `float patina = cavernNoise(vCavernPoint * 19.) * .64 + cavernNoise(vCavernPoint * 156.) * .36;
       diffuseColor.rgb *= .6 + patina * .79;
       float relief = patina * .00085;`
    : stone
      ? `vec3 p = vCavernPoint * 5.7;
      float broad = cavernNoise(p * .37);
      float grain = cavernNoise(p + broad * 2.3);
      float grit = cavernNoise(p * 4.2);
      diffuseColor.rgb *= .32 + broad * .45 + grain * .5 + grit * .35;
      float relief = grain * .013 + grit * .003;`
    : wood
      ? `vec3 p = vCavernPoint * vec3(4.0, 38.0, 19.0);
        float grain = cavernNoise(p) * .75 + cavernNoise(p * 5.0) * .25;
        diffuseColor.rgb *= .67 + grain * .63; float relief = grain * .004;`
      : `vec3 p = vCavernPoint * vec3(15.0, 1.0, 14.0);
        float poolVeins = pow(1.0 - abs(sin(p.x * .33 + p.z * .65 + cavernNoise(p * .44) * 4.0)), 11.0);
        diffuseColor.rgb *= .66 + poolVeins * .89 + cavernNoise(p) * .3; float relief = poolVeins * .006;`
  material.onBeforeCompile = shader => {
    if (charcoal) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `
        #include <emissivemap_fragment>
        vec3 coal = vCavernPoint*56.;
        float fissure = abs(cavernNoise(coal) - .5);
        totalEmissiveRadiance += vec3(.84,.048,.001)*(1.-smoothstep(.0,.044,fissure))
          *smoothstep(.35,.76,cavernNoise(coal*.37));
      `)
    }
    shader.vertexShader = 'varying vec3 vCavernPoint;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvCavernPoint = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    shader.fragmentShader = `
      varying vec3 vCavernPoint;
      float cavernHash(vec3 p) {
        return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
      }
      float cavernNoise(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(cavernHash(i), cavernHash(i + vec3(1,0,0)), f.x),
              mix(cavernHash(i + vec3(0,1,0)), cavernHash(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(cavernHash(i + vec3(0,0,1)), cavernHash(i + vec3(1,0,1)), f.x),
              mix(cavernHash(i + vec3(0,1,1)), cavernHash(i + vec3(1,1,1)), f.x), f.y), f.z);
      }
    ` + shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + grains)
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', `
      #include <normal_fragment_begin>
      vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
      vec3 s = cross(dy, normal), t = cross(normal, dx);
      float det = dot(dx, s);
      vec3 slope = dFdx(relief) * s + dFdy(relief) * t;
      normal = normalize(normal - sign(det) * slope / max(abs(det), 1.e-8));
    `)
  }
  const charcoal = material.name.startsWith('Basalt | carbon')
  material.customProgramCacheKey = () => charcoal ? 'cavern-coals' : pool ? 'cavern-pool' : stone ? 'cavern-stone' : wood ? 'cavern-wood' : 'cavern-patina'
}
