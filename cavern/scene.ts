import { prepareLighting } from './lighting'
import { readModel, type CavernLoad } from './model'
import { foxUrl, warmModel } from './modelTransfer'
import { decodeModel } from './decodeModel'
import { shadowUpdates } from './shadows'
import { yieldTask } from './yieldTask'
import { loadLettering } from './design/lettering'
import { lectern, readerPose } from './grimoire/lectern'
import { createTurn, type Turn } from './grimoire/turn'
import { candlelight } from './candlelight'
import { createTray } from './tray'
import { createPour } from './pour'
import { ingredients } from './content'
import { createLibrary } from './library'
import { createFireflies, createNewt } from './familiars'
import { createFox, type FoxVisit } from './fox'
import * as THREE from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { SceneIntent } from './journey'
import { simmer } from './firelight'
import { batchCasters, finishCavern } from './scene-art'
import { createReverse } from './reverse'
import { createRelics } from './relics'
import { createArmillary } from './armillary'

import { affordance, key, type Target } from './affordance'
type Pose = { position: THREE.Vector3; rotation: THREE.Quaternion; fov: number; shiftX: number; shiftY: number }
type Press = { id: number; x: number; y: number; target?: Target; moved: boolean }
export interface CavernScene {
  hasFox: boolean
  wakeFox(): void
  foxVisit(): FoxVisit | undefined
  restoreFox(visit: FoxVisit): void
  highlight(id?:string):void
  turn(state?:Turn):void
  dragPage(active: boolean): void
  face(degrees: number, pitch?: number): void
  setView(intent: SceneIntent, reduced: boolean, lightweight: boolean, stop: number, selection: number, brewing: boolean, onImpact?: () => void): void
  pick(event: MouseEvent): void
  setFilm(element: HTMLVideoElement | null): void
  hoverBottle(index: number): void
  rotateRelic(yaw: number, pitch: number): void
  repaint(): void
  dispose(): void
}

const point = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

const smooth = (value: number) => value * value * (3 - 2 * value)
const progress = (time: number, duration: number) => THREE.MathUtils.clamp(time / duration, 0, 1)
const tapSlop = 9

// Keep the loader, parser caches and input buffers out of the frame closures.
function parseModel(response: CavernLoad['response'], noteProgress: () => void, signal: AbortSignal) {
  return readModel(response, noteProgress, signal, async (bytes) => {
    const binary = await decodeModel(bytes)
    signal.throwIfAborted()
    const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(binary, '')
    return { model: scene, modelBytes: binary.byteLength }
  })
}

async function parseFox(load: CavernLoad) {
  const signal = load.foxAbort.signal
  const parse = async (bytes: ArrayBuffer) => {
    const binary = await decodeModel(bytes)
    signal.throwIfAborted()
    const { scene, animations } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(binary, '')
    if (signal.aborted) {
      disposeScene(scene)
      signal.throwIfAborted()
    }
    return { scene, animations }
  }
  const reply = await load.fox
  try {
    return await readModel(Promise.resolve(reply), () => {}, signal, parse, false)
  } catch (error) {
    if (!reply.discard || signal.aborted) throw error
    // A damaged warm-cache entry has been evicted. Try its network copy once.
    const response = await fetch(foxUrl, { signal })
    return readModel(Promise.resolve({ response }), () => {}, signal, parse, false)
  }
}

export async function createCavernScene(
  host: HTMLElement,
  load: CavernLoad,
  select: (target: Target) => void,
  onLost: () => void,
  noteProgress: () => void,
  coveredByProfile: () => boolean,
  onCue: (cue: 'page' | 'nib' | 'bubble') => void,
  bookSettled: (settled:boolean)=>void,
  foxActive: (visit?: FoxVisit) => void,
): Promise<CavernScene> {
  const signal = load.controller.signal
  const started = performance.now()
  const renderer = new THREE.WebGLRenderer({ alpha: false, antialias: true, powerPreference: 'high-performance' })
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.04
  renderer.shadowMap.enabled = true
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.type = THREE.PCFShadowMap
  const canvas = renderer.domElement
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x090807)
  scene.fog = new THREE.FogExp2(0x14222a, .043)
  canvas.addEventListener('webglcontextlost', contextLost)

  const cleanup: Array<() => void> = []
  let disposed = false
  function dispose() {
    if (disposed) return
    disposed = true
    canvas.removeEventListener('webglcontextlost', contextLost)
    for (const release of cleanup.reverse()) release()
    disposeScene(scene)
    renderer.dispose()
    renderer.forceContextLoss()
  }
  async function breathe() {
    await yieldTask()
    signal.throwIfAborted()
  }

  let model: THREE.Group
  signal.addEventListener('abort', dispose, { once: true })
  try {
    signal.throwIfAborted()
    const parsed = await parseModel(load.response, noteProgress, signal)
    model = parsed.model
    // GLTFLoader cannot cancel an in-flight parse. Release a late result
    // separately if the renderer and its scene were already torn down.
    if (signal.aborted) {
      disposeScene(model)
      signal.throwIfAborted()
    }
    scene.add(model)
    return await mount(parsed.modelBytes)
  } catch (error) {
    dispose()
    throw error
  } finally {
    signal.removeEventListener('abort', dispose)
  }

  function requireObject(name: string) {
    const object = model.getObjectByName(name)
    if (!object) throw new Error(`Spring export is missing ${name}`)
    return object
  }
  function requireCamera(name: string) {
    const camera = requireObject(name)
    if (!(camera instanceof THREE.PerspectiveCamera)) throw new Error(`${name} must be a perspective camera`)
    return camera
  }
  function contextLost(event: Event) {
    event.preventDefault()
    onLost()
  }

  async function mount(modelBytes: number): Promise<CavernScene> {
    const foxAsset = parseFox(load).then(asset => {
      if (disposed) disposeScene(asset.scene)
      else {
        // Keep ownership with the room while the rest of mounting can still fail.
        scene.add(asset.scene)
        asset.scene.visible = false
        return asset
      }
    }, () => undefined)
    await breathe()
    for(const child of model.children){
      if(child.name==='Sap' || child.name==='Foliage'){
        child.visible=false
        child.traverse(o=>{o.raycast=()=>{}})
      }
    }
    const house = requireObject('House')
    // The first playable flask replaces the decorative Wayroot landmark.
    const original = requireObject('Wayroot')
    original.visible = false
    original.traverse(part => { part.raycast = () => {} })
    const cauldron = requireObject('Cauldron')
    const brew = requireObject('Brew')

    const desktop = requireCamera('Desktop')
    const portrait = requireCamera('Portrait')
    const index = requireCamera('Index')
    const tray = createTray(scene, requireObject('Distiller_workbench'))
    const pour = createPour(scene, tray.stations)
    await breathe()
    let stop = 0
    let heading = 0, elevation = 0
    const incline = new THREE.Quaternion()
    const right = point(1,0,0)
    const upright = point(0, 1, 0)
    const turn = new THREE.Quaternion()
    const forward = new THREE.Quaternion()
    let brewing = false
    let selection = -1
    let hover = -1
    let changeTime = 0
    let arrivedAt = 0
    let film: HTMLVideoElement | null = null
    const art = finishCavern(scene, model)
    await breathe()
    const candles = candlelight(scene)
    createReverse(scene, candles.add)
    await breathe()
    const volume=lectern(scene,candles.add)
    cleanup.push(volume.dispose)
    await breathe()
    const leaf=createTurn()
    cleanup.push(leaf.dispose)
    const flicker = candles.build()
    await breathe()
    const library = createLibrary(scene, model)
    house.rotateY(-.32)
    const relics = createRelics(scene, house)
    await breathe()
    const armillary = createArmillary(requireObject('Scriptorium_|_Brass'))
    const newt = createNewt(scene)
    // The optional model has been transferring alongside the room. Give it a
    // short grace period before mounting the room without it.
    let timeout = 0
    const asset = await Promise.race([foxAsset, new Promise<undefined>(resolve => {
      timeout = window.setTimeout(() => {
        load.foxAbort.abort()
        // Have it ready for the next visit.
        if (import.meta.env.PROD) void warmModel(foxUrl).catch(() => {})
        resolve(undefined)
      }, 1200)
    })])
    window.clearTimeout(timeout)
    let fox: ReturnType<typeof createFox> | undefined
    if (asset) {
      try {
        fox = createFox(asset, requireObject('Bed'), art.contactTexture, foxActive)
        asset.scene.visible = true
        scene.add(fox.root)
      } catch {
        asset.scene.removeFromParent()
        disposeScene(asset.scene)
      }
    }
    await breathe()
    let activity = 1
    let alert = 0
    let curious = 0
    let startActivity = 1
    let startAlert = 0
    let startCurious = 0
    const readingLight = new THREE.PointLight(0xffdab4, 0, 4)
    scene.add(readingLight)
    const targetObjects = new Map<THREE.Object3D, Target>([[volume.book,'grimoire'],[house, 'house'], [cauldron, 'cauldron']])
    relics.objects.slice(1).forEach((object,i)=>targetObjects.set(object,{relic:i+1}))
    tray.stations.forEach(({bottle},ingredient)=>targetObjects.set(bottle,{ingredient}))
    targetObjects.set(armillary.root, 'armillary')
    if (fox) targetObjects.set(fox.root, 'fox')
    const fireflies = createFireflies(scene, targetObjects.size - (fox ? 1 : 0))
    scene.updateMatrixWorld(true)
    const brewMaterial = brew instanceof THREE.Mesh && brew.material instanceof THREE.MeshStandardMaterial ? brew.material : null
    if (!brewMaterial || !(brew instanceof THREE.Mesh)) throw new Error('Brew requires a single standard material')
    const liquid = simmer()
    brew.material = liquid.material
    if (!hasMaterial(model, brewMaterial)) brewMaterial.dispose()
    const poses = relics.objects.map(object=>{
      const bounds = new THREE.Box3().setFromObject(object)
      const center = object.worldToLocal(bounds.getCenter(point(0,0,0)))
      const span = bounds.getSize(point(0,0,0)).length()
      return {object,center,span,home:object.position.clone(),angle:object.quaternion.clone(),scale:object.scale.clone(),
        start:object.position.clone(),rotation:object.quaternion.clone(),sizing:object.scale.clone()}
    })
    const focusPlane = point(0, 0, 0)
    const roomPose = (source: THREE.PerspectiveCamera, fov: number, shiftX = 0, shiftY = 0): Pose => ({
      position: source.getWorldPosition(point(0, 0, 0)), rotation: source.getWorldQuaternion(new THREE.Quaternion()), fov, shiftX, shiftY,
    })
    function directedPose(position: THREE.Vector3, target: THREE.Vector3, fov: number, shiftX: number, shiftY: number): Pose {
      const cameraToAim = new THREE.PerspectiveCamera()
      cameraToAim.position.copy(position)
      cameraToAim.lookAt(target)
      return { position, rotation: cameraToAim.quaternion, fov, shiftX, shiftY }
    }
    const camera = new THREE.PerspectiveCamera(42, 1, .08, 65)
    const markers=affordance(scene,camera,canvas,targetObjects,fox)
    cleanup.push(markers.dispose)
    await breathe()
    let draggingPage = false
    let hovering = false
    let arrival=true
    const shadows=batchCasters(scene,[...relics.objects, ...armillary.rotors])
    const refreshShadows = shadowUpdates(relics.objects, armillary.rotors)
    await breathe()
    prepareLighting(scene)
    // The book turn renders a separate orthographic scene. Compile both
    // before attaching the canvas, observers or any input handlers.
    await Promise.all([renderer.compileAsync(scene, camera), leaf.compile(renderer)])
    signal.throwIfAborted()
    const geometryBytes = countGeometryBytes(scene)
    const gpu = graphicsName(renderer)
    const times: number[] = []
    let dirty = true
    let shadowInFlight = false
    let showing = true
    let reduced = false
    let lightweight = false
    let intent: SceneIntent = 'room'
    let transitionStart = 0
    let lastTick = 0
    let ambientTime = 0
    let lastFrame = 0
    let firstFrameMs = 0
    let frame = 0
    let peakCalls=0
    let sample = 0
    let width = 1
    let height = 1
    let shiftX = 0
    let shiftY = 0
    let from = roomPose(desktop, 42)
    let to = from
    let inspectYaw = 0, inspectPitch = 0
    let tint = 0
    let startTint = 0
    const look = new THREE.Vector2()
    const lookGoal = new THREE.Vector2()
    const lookRotation = new THREE.Quaternion()
    const lookAngles = new THREE.Euler(0, 0, 0, 'YXZ')
    let hoverEvent: PointerEvent | undefined
    let press: Press | undefined
    let pendingTap: { x: number; y: number; target: Target } | undefined

    // Preserve the horizontal framing of the calibrated portrait poses on taller screens.
    function portraitFov(fov: number, referenceAspect: number, maximum: number) {
      const scale = Math.max(1, referenceAspect * height / width)
      const halfAngle = THREE.MathUtils.degToRad(fov / 2)
      return Math.min(maximum, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(halfAngle) * scale)))
    }

    // Keep the canvas pose in sync with the parchment, including tall tablets.
    const stacked = window.matchMedia('(max-aspect-ratio: 6/5) and (min-height: 481px), (max-width: 600px) and (orientation: portrait)')
    function getPose(): Pose {
      if(intent==='book')return readerPose(width,height)
      const phone = stacked.matches
      if (intent === 'armillary') {
        const eye = point(-2.18, 1.59, 1.64)
        return phone
          ? directedPose(eye, armillary.root.position, 69, 0, .34)
          : directedPose(eye, armillary.root.position, 38, .22, .045)
      }
      if (intent === 'relic') return phone
        ? directedPose(point(-.35, 3.55, 7.7), point(-.68, .42, -.15), portraitFov(56, .45, 68), 0, -.06)
        : directedPose(point(.02, 2.43, 6.6), point(1.03, 1.47, -.2), 42, 0, 0)
      if (intent === 'brew') {
        const box = document.getElementById('pool-frame')?.getBoundingClientRect()
        const size = box?.height ? Math.min(box.width, box.height) : Math.min(width,height)*.51
        const fov = THREE.MathUtils.radToDeg(2*Math.atan(.604*height/(2.79*size)))
        const x = box?.width ? (box.left+box.width/2)/width : .29
        const y = box?.height ? (box.top+box.height/2)/height : .37
        return roomPose(index, fov, .5-x, .5-y)
      }
      if (stop === 5) return directedPose(point(.92,1.68,5.25),point(2.90,.78,7.59),phone?78:53,0,0)
      if (stop === 1) return phone
        ? directedPose(point(-.4,2.02,4.26),point(-1.24,1.5,.58),portraitFov(85,.46,95),0,.05)
        : directedPose(point(-.46,1.71,3.03),point(-1.24,1.5,.58),51,0,-.035)
      if (stop === 2) return directedPose(point(-.2,1.18,1.96),point(.32,1.94,-5.8),phone ? 78 : 62,0,0)
      if (stop === 3) return directedPose(point(-.21,1.42,-3.1),point(.06,1.73,-9),phone ? 79 : 55,0,0)
      if (stop === 4) return directedPose(point(.53,2.36,3.76),point(1.51,.94,.25),
        phone ? portraitFov(56,.77,94) : 50,phone ? -.042 : 0,phone ? .055 : .027)
      if (!phone) return roomPose(desktop, portraitFov(43.5, 1.76, 59), 0, height < 410 ? .055 : 0)
      if (width > height * 1.45) return roomPose(desktop, 51, 0, .085)
      const roomFov = 44
      return roomPose(portrait, portraitFov(roomFov, .85, 98), .032, -.004)
    }

    function restart(now: number) {
      transitionStart = now
      // A snapped pose needs one pass too. Video frames and bottle hovers
      // only change surfaces, so they can reuse the last shadow map.
      shadowInFlight = true
      lastFrame = 0
      from = { position: camera.position.clone(), rotation: camera.quaternion.clone(), fov: camera.fov, shiftX, shiftY }
      to = getPose()
      forward.copy(to.rotation)
      if (intent === 'room') orient()
      for (const pose of poses) {
        pose.start.copy(pose.object.position)
        pose.rotation.copy(pose.object.quaternion)
        pose.sizing.copy(pose.object.scale)
      }
      startTint = tint
      startActivity = activity
      startAlert = alert
      startCurious = curious
      bookSettled(false)
      canvas.dataset.camera = 'moving'
      hoverEvent = undefined
      press = undefined
      pendingTap = undefined
      look.set(0, 0)
      lookGoal.set(0, 0)
      canvas.style.cursor = ''
      markers.interrupt()
      hovering=false
      arrival=true
      camera.aspect = width / height
      if (intent === 'relic') {
        const phone = stacked.matches
        const depth = phone ? (height < 780 || width < 370 ? 5.65 : 4.78) : 3.15
        const vertical = Math.tan(THREE.MathUtils.degToRad(to.fov / 2)) * depth
        focusPlane.set((phone ? 0 : -.40) * vertical * camera.aspect, (phone ? (height < 780 || width < 370 ? .744 : .713) : .03) * vertical, -depth)
        focusPlane.applyQuaternion(to.rotation).add(to.position)
      }
      dirty = true
      queueFrame()
    }

    // Turn about world up so the horizon stays level even at the inclined desk.
    function orient() {
      // The portrait entrance sits right against the reverse stacks. Back
      // into the central aisle as the reader turns toward the lectern.
      if(stop===0 && stacked.matches){
        const reverse=smooth(THREE.MathUtils.clamp(-Math.cos(heading*Math.PI/180)*1.25,0,1))
        to.position.lerpVectors(portrait.position,desktop.position,reverse)
        to.position.x+=.32*reverse
      }
      turn.setFromAxisAngle(upright, -heading * Math.PI / 180)
      incline.setFromAxisAngle(right, elevation * Math.PI / 180)
      to.rotation.multiplyQuaternions(turn, forward).multiply(incline)
    }

    function resize() {
      const bounds = host.getBoundingClientRect()
      width = Math.max(1, Math.round(bounds.width))
      height = Math.max(1, Math.round(bounds.height))
      const ratio = Math.min(window.devicePixelRatio, lightweight ? .8 : width <= 760 ? 1.3 : 1.6)
      renderer.setPixelRatio(ratio)
      renderer.setSize(width, height, false)
      restart(performance.now())
    }

    function queueFrame() {
      if (frame || disposed || !showing || document.hidden) return
      frame = requestAnimationFrame(render)
    }

    const stash = point(0, 0, 0)
    const follow = point(0, 0, 0)
    const yaw = new THREE.Quaternion()
    const facing = new THREE.Quaternion()
    const localCenter = point(0,0,0)
    const destination = point(0,0,0)
    const goalScale = point(1,1,1)
    const tilt = new THREE.Euler()
    function render(now: number) {
      frame = 0
      if (disposed || !showing || document.hidden) return
      const elapsed = now - transitionStart
      const instant = reduced || lightweight
      const duration = intent === 'room' && from.position.distanceTo(to.position) > 3 ? 1400 : intent === 'brew' ? 930 : 650
      const travel = instant ? 1 : smooth(progress(elapsed, duration))
      const moving = !instant && elapsed < duration
      const covered = !moving && !shadowInFlight && coveredByProfile()
      const reading = !moving && !shadowInFlight && intent === 'book' && !draggingPage && !leaf.turning()
      const interval = covered ? 50 : reading ? 1000 / 30 : lightweight ? 31 : 12
      if (lastTick && now - lastTick < interval - .1 && !dirty) {
        queueFrame()
        return
      }
      if (hoverEvent) {
        updateHover(hoverEvent)
        hoverEvent = undefined
      }
      canvas.dataset.camera = moving ? 'moving' : intent
      const ambient = !reduced && !lightweight
      const dt = lastTick ? Math.min((now - lastTick) / 1000, .06) : 0
      const previousTime = ambientTime
      if (ambient) ambientTime += dt
      lastTick = now
      camera.position.lerpVectors(from.position, to.position, travel)
      // Follow the open center aisle before banking toward a station.
      if (Math.min(from.position.z,to.position.z) < 0 && Math.max(from.position.z,to.position.z) > 0) {
        camera.position.x *= 1 - .89 * Math.sin(Math.PI * travel)
      }
      camera.quaternion.slerpQuaternions(from.rotation, to.rotation, travel)
      if (intent === 'room' && ambient && !moving) {
        look.lerp(lookGoal, 1 - Math.exp(-12 * dt))
        const yawLimit = width <= 760 ? .024 : .038
        lookRotation.setFromEuler(lookAngles.set(look.y * .018, -look.x * yawLimit, 0))
        camera.quaternion.multiply(lookRotation)
        camera.position.x += look.x * .046
        camera.position.y -= look.y * .022
      }
      camera.fov = THREE.MathUtils.lerp(from.fov, to.fov, travel)
      shiftX = THREE.MathUtils.lerp(from.shiftX, to.shiftX, travel)
      shiftY = THREE.MathUtils.lerp(from.shiftY, to.shiftY, travel)
      camera.setViewOffset(width, height, shiftX * width, shiftY * height, width, height)
      camera.updateMatrixWorld()

      const selectedRelic = intent === 'relic' ? selection : -1
      for (const [i,pose] of poses.entries()) {
        const {object,home,angle,start,rotation,sizing,scale,center,span} = pose
        const inspecting = i === selectedRelic
        destination.copy(home)
        facing.copy(angle)
        goalScale.copy(scale)
        if (inspecting) {
          const compact = stacked.matches
          const size = compact ? (height < 780 || width < 370 ? 1.20 : 1.30) : 1.48
          if (i!==0) goalScale.multiplyScalar(size/span)
          if (i!==0) facing.copy(to.rotation)
          yaw.setFromEuler(tilt.set(inspectPitch,inspectYaw+(i===0?.18:-.31),i===0?0:.04,'YXZ'))
          facing.multiply(yaw)
          // The brush is modelled bristles down. Present it upright, as it rests in the pot.
          if (i === 5) facing.multiply(yaw.setFromEuler(tilt.set(0, 0, Math.PI)))
          // The folio rests flat. Bring its +Y cover forward before the visitor's rotation.
          if (i === 7) facing.multiply(yaw.setFromEuler(tilt.set(Math.PI / 2, 0, 0)))
          if (object.parent && i!==0) {
            object.parent.getWorldQuaternion(yaw).invert()
            facing.premultiply(yaw)
          }
          destination.copy(focusPlane)
          if (object.parent) object.parent.worldToLocal(destination)
          if (i!==0) destination.sub(localCenter.copy(center).multiply(goalScale).applyQuaternion(facing))
        }
        // Lift the brush straight through the pot opening and the purse
        // clear of the fox's route before rotating or growing either.
        const rise = i === 5 ? .17 : i === 1 && fox ? .36 : 0
        const vertical = i === 5 ? .24 : .22
        const homeDistance = start.distanceToSquared(home)
        const leaving = rise > 0 && inspecting && homeDistance < .001
        const returning = rise > 0 && !inspecting && homeDistance > .001
        const flight = leaving ? smooth(progress(travel - vertical, 1 - vertical))
          : returning ? smooth(progress(travel, 1 - vertical)) : travel
        const docking = leaving ? smooth(progress(travel, vertical)) * (1 - flight)
          : returning ? flight * smooth(progress(1 - travel, vertical)) : 0
        const lift = start.distanceToSquared(destination) > .001 ? Math.sin(Math.PI * flight) : 0
        object.position.lerpVectors(start,destination,flight)
        object.position.y += lift * .27 + docking * rise
        // Bank the house away from the pot so its brass legs clear the seated brush.
        if (i === 0) object.position.x -= .36 * lift
        // The purse joins the open aisle earlier, clearing the hearth as it rises.
        const aisleEntry = i === 1 ? -.65 : -1.8
        if (i!==0 && Math.min(start.z,destination.z)<aisleEntry && Math.max(start.z,destination.z)>0) {
          object.position.x *= 1-.58*lift
        }
        object.scale.lerpVectors(sizing,goalScale,flight)
        yaw.setFromEuler(tilt.set(0,0,lift*(inspecting?-.13:.1)))
        object.quaternion.slerpQuaternions(rotation,facing,flight).multiply(yaw)
        if (inspecting) {
          object.localToWorld(readingLight.position.copy(center))
          readingLight.position.add(stash.set(-.53,.78,1.38))
        }
      }
      relics.frame(ambientTime,relics.objects[1].position.distanceToSquared(poses[1].home) < .000001)
      canvas.dataset.relic = String(selectedRelic)
      canvas.dataset.rotation = `${inspectYaw},${inspectPitch}`

      tray.update(camera, width, height, ambientTime, brewing ? selection : -1, hover, instant, intent)
      if(intent==='room')tray.stations.forEach(({focus},i)=>{
        focus.value=markers.focused('ingredient'+i)?.78:instant?.09:.08+.05*Math.cos(ambientTime*2+i)
      })
      const phase = pour.frame(dt)
      // During the steep approach the bench passes above the camera's normal
      // framing. Follow the lifted glass until the overhead pose takes over.
      if (moving && phase !== 'idle' && camera.position.y < 3.97) {
        tray.stations[selection].bottle.localToWorld(follow.set(0,.58,0)).project(camera)
        const weight = smooth(progress(travel,.14)) * smooth(progress(1-travel,.18))
        const dx = THREE.MathUtils.clamp(follow.x,-.72,.72) - follow.x
        const dy = THREE.MathUtils.clamp(follow.y,-.48,.48) - follow.y
        if (follow.z < 1 && (dx || dy)) {
          camera.setViewOffset(width,height,(shiftX-dx*.5*weight)*width,(shiftY+dy*.5*weight)*height,width,height)
        }
      }
      const waiting = phase !== 'idle' && phase !== 'impact' && phase !== 'return'
      if (waiting) changeTime = now
      const dose = instant ? 1 : smooth(progress(now-changeTime,840))
      tint = brewing ? smooth(progress(dose,.35)) : THREE.MathUtils.lerp(startTint, 0, travel)
      const showingFilm = instant ? 1 : smooth(progress(now-arrivedAt,470))
      liquid.time.value = ambientTime
      liquid.amber.value = tint
      liquid.recipe.value = selection
      liquid.elixir.value.set(ingredients[selection]?.color ?? '#86988c').multiplyScalar(1+1.7*Math.sin(dose*Math.PI))
      liquid.reveal.value = film && brewing ? Math.min(smooth(progress(dose-.32,.68)), showingFilm) : 0
      // Withdraw the desk props early in a lift. Ease from the last pose on interrupted travel.
      activity = THREE.MathUtils.lerp(startActivity, intent === 'room' ? 1 : 0,
        intent === 'room' ? travel : Math.min(1, travel * 2))
      alert = THREE.MathUtils.lerp(startAlert, intent === 'relic' ? 1 : 0,
        intent === 'relic' && !instant ? smooth(progress(elapsed, 155)) : travel)
      curious = THREE.MathUtils.lerp(startCurious, intent === 'brew' ? 1 : 0, travel)
      const foxInRoom = intent !== 'brew' && intent !== 'book'
      if (fox) {
        fox.update(dt, instant, alert, camera, foxInRoom, foxInRoom || moving)
        canvas.dataset.foxPhase = fox.phase
        canvas.dataset.foxSeconds = String(fox.seconds)
      }
      flicker(ambientTime)
      library(ambientTime, activity)
      markers.update(width,height,ambientTime,dt,intent==='room' && !moving,instant)
      const ringShadow = armillary.update(dt, markers.focused('armillary'), intent === 'armillary' ? travel : null, instant)
      fireflies(ambientTime, 1 - activity,intent==='room' && !moving?markers.flies:[])
      if(arrival && !moving && intent==='room'){
        arrival=false
        markers.arrive(instant,stop)
      }
      newt(ambientTime, curious, camera)
      if (ambient && !moving) {
        const cycle = ambientTime % 36
        const before = cycle - (ambientTime - previousTime)
        if (intent === 'room') {
          if ((before < 6.4 && cycle >= 6.4) || (before < 19.8 && cycle >= 19.8)) onCue('page')
          if ((before < 12 && cycle >= 12) || (before < 24.2 && cycle >= 24.2)) onCue('nib')
        }
        if (Math.floor(ambientTime / 4.3) !== Math.floor(previousTime / 4.3)) onCue('bubble')
      }
      readingLight.intensity = intent === 'relic' ? 20 * travel : 0
      art.frame(ambientTime, instant, lightweight, tint, liquid.elixir.value)
      const settled = shadowInFlight && !moving
      renderer.shadowMap.needsUpdate = refreshShadows(moving, settled, ringShadow && intent === 'room' && stop <= 1)
      shadows(renderer.shadowMap.needsUpdate)
      shadowInFlight = moving
      renderer.info.autoReset = false
      renderer.info.reset()
      volume.paint(intent==='book')
      renderer.render(scene, camera)
      leaf.draw(renderer,width,height)
      peakCalls=Math.max(peakCalls,renderer.info.render.calls)
      if(intent==='book'){
        if(settled)bookSettled(true)
        canvas.dataset.curl=String(leaf.progress())
      }
      canvas.dataset.pour = phase
      pour.afterRender()
      if (!firstFrameMs) firstFrameMs = performance.now() - started
      dirty = false

      if (lastFrame) {
        times.push(now - lastFrame)
        if (times.length > 180) times.shift()
      }
      lastFrame = now
      if (sample++ % 20 === 0 || !moving && !ambient || settled) {
        const sorted = [...times].sort((a, b) => a - b)
        const heap = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize
        host.dataset.metrics = JSON.stringify({
          ambientTime, activity, alert, curious,
          gpu, logicalProcessors: navigator.hardwareConcurrency, modelBytes, geometryBytes,
          loadToFirstFrameMs: Math.round(firstFrameMs), samples: sorted.length,
          frameP50Ms: sorted[Math.floor(sorted.length * .5)] ?? null,
          frameP95Ms: sorted[Math.floor(sorted.length * .95)] ?? null,
          peakCalls, drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
          textureCount: renderer.info.memory.textures, jsHeapBytes: heap ?? null,
          width, height, pixelRatio: renderer.getPixelRatio(), lightweight,
        })
      }
      canvas.dataset.stop = String(stop)
      canvas.dataset.heading = String(heading)
      canvas.dataset.project = String(selection)
      canvas.dataset.film = String(liquid.reveal.value)
      if(intent==='room')canvas.dataset.wayroot=canvas.dataset.ingredient0 || ''
      if (moving || ambient || (foxInRoom && fox?.short)) queueFrame()
    }

    function hit(event:MouseEvent){
      if(intent!=='room'||canvas.dataset.camera!=='room')return
      return markers.pick(event.clientX,event.clientY)
    }
    function pointerDown(event: PointerEvent) {
      hoverEvent = undefined
      pendingTap = undefined
      if (!event.isPrimary) {
        press = undefined
        lookGoal.set(0, 0)
        return
      }
      if (event.button !== 0 || canvas.dataset.camera !== 'room') return
      press = {
        id: event.pointerId, x: event.clientX, y: event.clientY,
        target: hit(event), moved: false,
      }
      if (press.target) markers.interrupt()
      // Freeze the current ray during a press so camera easing cannot move the object away.
      lookGoal.copy(look)
    }
    function pointerUp(event: PointerEvent) {
      if (!press || press.id !== event.pointerId) return
      const { x, y, target, moved } = press
      press = undefined
      if (event.pointerType === 'touch') lookGoal.set(0, 0)
      if (!moved && target && Math.hypot(event.clientX - x, event.clientY - y) <= tapSlop && hit(event) === target) {
        pendingTap = { x: event.clientX, y: event.clientY, target }
      }
    }
    // Let the browser finish dispatching the tap before mounting a dialog under it.
    function activate(event: MouseEvent) {
      const tap = pendingTap
      pendingTap = undefined
      if (tap && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) <= tapSlop && hit(event) === tap.target) {
        select(tap.target)
      }
    }
    function pointerMove(event: PointerEvent) {
      if (!event.isPrimary || canvas.dataset.camera !== 'room') return
      if (press?.id === event.pointerId) {
        const dx = event.clientX - press.x
        const dy = event.clientY - press.y
        press.moved ||= Math.hypot(dx, dy) > tapSlop
        return
      }
      if (event.pointerType !== 'mouse') return
      hoverEvent = event
      if (reduced || lightweight) dirty = true
      queueFrame()
    }
    function updateHover(event: PointerEvent) {
      const canLook = !reduced && !lightweight
      const rect = canvas.getBoundingClientRect()
      const found = hit(event)
      // A fox already on its visit has nothing to click. It still covers what is behind it.
      const target = found === 'fox' && fox?.active ? undefined : found
      if (target) {
        lookGoal.copy(look)
      } else if (canLook) {
        lookGoal.set(
          THREE.MathUtils.clamp(2 * (event.clientX - rect.left) / rect.width - 1, -1, 1),
          THREE.MathUtils.clamp(2 * (event.clientY - rect.top) / rect.height - 1, -1, 1),
        )
      }
      canvas.style.cursor = target ? 'pointer' : ''
      if(target || hovering) markers.select(target ? key(target) : '')
      hovering = !!target
    }
    function clearPointer(event: PointerEvent) {
      if (!event.isPrimary) return
      hoverEvent = undefined
      if (press?.id === event.pointerId) press = undefined
      if (event.type === 'pointercancel') pendingTap = undefined
      lookGoal.set(0, 0)
      canvas.style.cursor = ''
      markers.interrupt()
    }
    function visibilityChanged() {
      times.length = 0
      lastFrame = 0
      lastTick = 0
      dirty = true
      queueFrame()
    }
    const observer = new ResizeObserver(resize)
    const visibility = new IntersectionObserver(([entry]) => {
      showing = entry.isIntersecting
      visibilityChanged()
    })
    cleanup.push(() => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      visibility.disconnect()
      document.removeEventListener('visibilitychange', visibilityChanged)
      canvas.removeEventListener('pointerdown', pointerDown)
      canvas.removeEventListener('pointerup', pointerUp)
      canvas.removeEventListener('click', activate)
      canvas.removeEventListener('pointermove', pointerMove)
      canvas.removeEventListener('pointerleave', clearPointer)
      canvas.removeEventListener('pointercancel', clearPointer)
      canvas.remove()
      delete host.dataset.metrics
      liquid.film.value?.dispose()
    })
    host.append(canvas)
    observer.observe(host)
    visibility.observe(host)
    canvas.addEventListener('pointerdown', pointerDown)
    canvas.addEventListener('pointerup', pointerUp)
    canvas.addEventListener('click', activate)
    canvas.addEventListener('pointermove', pointerMove)
    canvas.addEventListener('pointerleave', clearPointer)
    canvas.addEventListener('pointercancel', clearPointer)
    document.addEventListener('visibilitychange', visibilityChanged)
    resize()
    camera.position.copy(to.position)
    camera.quaternion.copy(to.rotation)
    camera.fov = to.fov
    restart(performance.now() - 650)

    void loadLettering().then(loaded => {
      if (!loaded || disposed) return
      dirty = true
      queueFrame()
    })
    return {
      hasFox: !!fox,
      wakeFox() {
        if (!fox || intent !== 'room') return
        fox.wake(reduced || lightweight)
        canvas.style.cursor = ''
        if (hovering) markers.interrupt()
        hovering = false
        dirty = true
        queueFrame()
      },
      foxVisit: () => fox?.snapshot(),
      restoreFox(visit) {
        fox?.restore(visit)
        dirty = true
        queueFrame()
      },
      highlight(id){markers.select(id);dirty=true;queueFrame()},
      turn(state){leaf.set(state);dirty=true;queueFrame()},
      dragPage(active) {
        draggingPage = active
        dirty = true
        queueFrame()
      },
      face(degrees, pitch = 0) {
        markers.interrupt()
        if (degrees || pitch) arrival = false
        elevation = pitch
        heading = degrees
        if (intent !== 'room') return
        orient()
        dirty = true
        queueFrame()
      },
      repaint() {
        dirty = true
        queueFrame()
      },
      setFilm(element) {
        if (element === film) return
        liquid.film.value?.dispose()
        film = element
        liquid.film.value = element ? new THREE.VideoTexture(element) : null
        // A paused video may already have presented its only frame before
        // VideoTexture subscribed. Upload the decoded image on this draw.
        if (liquid.film.value) liquid.film.value.needsUpdate = true
        arrivedAt = performance.now()
        dirty = true
        queueFrame()
      },
      hoverBottle(i) {
        hover = i
        dirty = true
        queueFrame()
      },
      rotateRelic(yaw,pitch) {
        inspectYaw = yaw
        inspectPitch = pitch
        dirty = true
        shadowInFlight = true
        queueFrame()
      },
      pick(event) {
        const target = hit(event)
        if (target) select(target)
      },
      setView(next, reduce, lite, place, project, activeBrew, onImpact) {
        const layoutChanged = activeBrew !== brewing
        const changed = project !== selection || layoutChanged
        if (next !== intent || changed) inspectYaw = inspectPitch = 0
        brewing = activeBrew
        if (stop !== place) elevation = heading = 0
        stop = place
        selection = project
        if (changed) changeTime = performance.now()
        if (reduce || lite || next !== 'brew' || !activeBrew) pour.reset()
        else if (onImpact) pour.start(project, intent !== 'brew', onImpact)
        else if (changed) pour.reset()
        if (intent === next && next === 'brew' && reduced === reduce && lightweight === lite) {
          // The manuscript changes the available space instantly. Reframe the
          // settled overhead camera with it, keeping rapid taps on the glass.
          if (layoutChanged) {
            to = getPose()
            shadowInFlight = true
          }
          dirty = true
          queueFrame()
          return
        }
        const qualityChanged = lite !== lightweight || reduce !== reduced
        if(next!=='room')for(const {bottle} of tray.stations){
          // Do not carry a transient hover lift into the overhead tray.
          if(!activeBrew)bottle.position.y=0
        }
        intent = next
        reduced = reduce
        if (qualityChanged) times.length = 0
        if (lite !== lightweight) {
          lightweight = lite
          resize()
        } else restart(performance.now())
      },
      dispose,
    }
  }
}

function graphicsName(renderer: THREE.WebGLRenderer) {
  const gl = renderer.getContext()
  const extension = gl.getExtension('WEBGL_debug_renderer_info')
  return extension ? String(gl.getParameter(extension.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER))
}

function countGeometryBytes(scene: THREE.Scene) {
  const buffers = new Set<ArrayBufferLike>()
  scene.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return
    const geometry: THREE.BufferGeometry = object.geometry
    for (const attribute of [...Object.values(geometry.attributes), geometry.index]) {
      if (attribute) buffers.add(attribute.array.buffer)
    }
    if (object instanceof THREE.InstancedMesh) {
      buffers.add(object.instanceMatrix.array.buffer)
      if (object.instanceColor) buffers.add(object.instanceColor.array.buffer)
    }
  })
  return [...buffers].reduce((bytes, buffer) => bytes + buffer.byteLength, 0)
}

function hasMaterial(model: THREE.Object3D, material: THREE.Material) {
  let found = false
  model.traverse(object => {
    if (object instanceof THREE.Mesh && (object.material === material ||
      Array.isArray(object.material) && object.material.includes(material))) found = true
  })
  return found
}

function disposeScene(scene: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>()
  const materials = new Set<THREE.Material>()
  const textures = new Set<THREE.Texture>()
  const skins = new Set<THREE.Skeleton>()
  scene.traverse(object => {
    if (object instanceof THREE.SpotLight) object.shadow.dispose()
    if (object instanceof THREE.Mesh) {
      geometries.add(object.geometry)
      if (object instanceof THREE.InstancedMesh) object.dispose()
      if (object instanceof THREE.SkinnedMesh) skins.add(object.skeleton)
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material)
    }
    if (object instanceof THREE.Sprite) materials.add(object.material)
  })
  materials.forEach(material => {
    for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value)
    material.dispose()
  })
  geometries.forEach(geometry => geometry.dispose())
  skins.forEach(skin => skin.dispose())
  const images = new Set<ImageBitmap>()
  textures.forEach(texture => {
    if (typeof ImageBitmap !== 'undefined' && texture.image instanceof ImageBitmap) images.add(texture.image)
    texture.dispose()
  })
  images.forEach(image => image.close())
}
