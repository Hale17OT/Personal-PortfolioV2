import * as T from 'three'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'

const bedLevel = .012
const visit = ['wake', 'rise', 'ramble', 'settle'] as const
type Clip = 'sleep' | 'headLiftYawn' | typeof visit[number]
export type FoxVisit = { seconds: number; short: boolean }

// Rasterize just the Bed under the route. No room raycasts, even for the
// contact shadows. Heights are sampled in world space.
function floorUnderRoute(bed: T.Object3D) {
  const x0 = -.85, z0 = -3.45, step = .01, width = 211, depth = 501
  const heights = new Float32Array(width * depth).fill(-Infinity)
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3()
  bed.updateWorldMatrix(true, true)
  bed.traverse(part => {
    if (!(part instanceof T.Mesh)) return
    const { index, attributes } = part.geometry
    const positions = attributes.position
    function vertex(out: T.Vector3, i: number) {
      out.fromBufferAttribute(positions, index ? index.getX(i) : i).applyMatrix4(part.matrixWorld)
      out.x = (out.x - x0) / step
      out.z = (out.z - z0) / step
    }
    for (let i = 0, count = index?.count ?? positions.count; i < count; i += 3) {
      vertex(a, i)
      vertex(b, i + 1)
      vertex(c, i + 2)
      const left = Math.max(0, Math.ceil(Math.min(a.x, b.x, c.x)))
      const right = Math.min(width - 1, Math.floor(Math.max(a.x, b.x, c.x)))
      const near = Math.max(0, Math.ceil(Math.min(a.z, b.z, c.z)))
      const far = Math.min(depth - 1, Math.floor(Math.max(a.z, b.z, c.z)))
      if (left > right || near > far) continue
      const abx = b.x - a.x, abz = b.z - a.z, acx = c.x - a.x, acz = c.z - a.z
      const area = abx * acz - abz * acx
      if (Math.abs(area) < 1e-9) continue
      for (let z = near; z <= far; z++) {
        for (let x = left; x <= right; x++) {
          const u = ((x - a.x) * acz - (z - a.z) * acx) / area
          const v = (abx * (z - a.z) - abz * (x - a.x)) / area
          if (u >= -1e-7 && v >= -1e-7 && u + v <= 1.0000001) {
            const j = z * width + x
            heights[j] = Math.max(heights[j], a.y + u * (b.y - a.y) + v * (c.y - a.y))
          }
        }
      }
    }
  })
  return (x: number, z: number) => {
    const gx = (x - x0) / step, gz = (z - z0) / step
    const i = Math.floor(gx), j = Math.floor(gz)
    if (i < 0 || j < 0 || i + 1 >= width || j + 1 >= depth) return bedLevel
    const k = j * width + i
    const a = heights[k], b = heights[k + 1], c = heights[k + width], d = heights[k + width + 1]
    if (!Number.isFinite(a + b + c + d)) return bedLevel
    return T.MathUtils.lerp(T.MathUtils.lerp(a, b, gx - i), T.MathUtils.lerp(c, d, gx - i), gz - j)
  }
}

export function createFox({ scene: rig, animations }: Pick<GLTF, 'scene' | 'animations'>, bed: T.Object3D,
  shade: T.Texture, notify: (visit?: FoxVisit) => void,
) {
  const root = new T.Group()
  root.name = 'Blind fox'
  root.position.set(.39, bedLevel, -.32)
  root.add(rig)
  const mixer = new T.AnimationMixer(rig)
  const names: Clip[] = ['sleep', 'headLiftYawn', ...visit]
  const actions = new Map(names.map(name => {
    const clip = T.AnimationClip.findByName(animations, name)
    if (!clip) throw new Error('Fox export is missing ' + name)
    const action = mixer.clipAction(clip).setLoop(T.LoopOnce, 1)
    return [name, action] as const
  }))
  const duration = (name: Clip) => actions.get(name)!.getClip().duration
  const walkLength = visit.reduce((total, name) => total + duration(name), 0)
  const floor = floorUnderRoute(bed)

  function joint(name: string) {
    const node = rig.getObjectByName(name)
    if (!node || !node.parent || !node.parent.parent) throw new Error('Fox export is missing ' + name)
    return node
  }
  const paws = ['F-1Paw', 'F1Paw', 'H-1Paw', 'H1Paw'].map(name => {
    const toe = joint(name)
    return { toe, chain: [toe.parent!.parent!, toe.parent!, toe].map((node, i) => ({
      node, weight: [.29, .53, .18][i], rest: new T.Vector3(),
    })) }
  })
  const ears = ['Ear-1', 'Ear1'].map((name, i) => ({
    node: joint(name), side: i ? 1 : -1, rest: new T.Quaternion(),
  }))
  const center = new T.Vector3(), bounds = new T.Box3(), sample = new T.Vector3()
  const view = new T.Frustum(), projection = new T.Matrix4(), inverse = new T.Matrix4()
  const worldSphere = new T.Sphere()
  const q = new T.Quaternion(), ear = new T.Euler()
  const bones: T.Object3D[] = [], skins: T.SkinnedMesh[] = []
  rig.traverse(part => {
    if (part instanceof T.Bone) bones.push(part)
    if (part instanceof T.SkinnedMesh) {
      part.boundingSphere = new T.Sphere()
      skins.push(part)
    }
  })
  const ribs = joint('Ribs'), pelvis = joint('Pelvis')
  const shadowBones = [...paws.map(p => p.toe), ribs, joint('Chest'), pelvis,
    joint('Brush4'), joint('Brush7'), joint('Mask')]
  const geometry = new T.BufferGeometry()
  const vertices = new T.BufferAttribute(new Float32Array(shadowBones.length * 12), 3).setUsage(T.DynamicDrawUsage)
  const colours = new T.BufferAttribute(new Float32Array(shadowBones.length * 16).fill(1), 4).setUsage(T.DynamicDrawUsage)
  const corners = [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]]
  geometry.setAttribute('position', vertices)
  geometry.setAttribute('color', colours)
  geometry.setAttribute('uv', new T.Float32BufferAttribute(shadowBones.flatMap(() => [0, 1, 1, 1, 0, 0, 1, 0]), 2))
  geometry.setIndex(shadowBones.flatMap((_, i) => [0, 2, 1, 2, 3, 1].map(index => i * 4 + index)))
  const shadows = new T.Mesh(geometry, new T.MeshBasicMaterial({
    map: shade, color: 0x160700, transparent: true, depthWrite: false, vertexColors: true,
  }))
  shadows.name = 'Fox contact shadows'
  shadows.frustumCulled = false // The fox's root controls visibility for the whole batch.
  root.add(shadows)
  const corner = new T.Vector3(), slope = new T.Euler()

  let state: FoxVisit | undefined
  let idle = 0, entryBreath = 0
  let current: Clip | undefined, sampledTime = -1, sampledAlert = -1
  let fitted = false
  const smooth = T.MathUtils.smoothstep
  function pose(clip: Clip, t: number, alert: number) {
    if (current === clip && t === sampledTime && alert === sampledAlert) return
    if (fitted) for (const { chain } of paws) for (const item of chain) item.node.position.copy(item.rest)
    for (const { node, rest } of ears) if (current) node.quaternion.copy(rest)

    const weight = (clip === 'wake' || clip === 'headLiftYawn') && entryBreath > 0
      ? 1 - smooth(t, 0, .15) : 0
    const sleep = actions.get('sleep')!, action = actions.get(clip)!
    if (current !== clip) {
      mixer.stopAllAction()
      action.play()
    }
    if (weight > 0) {
      sleep.play()
      sleep.paused = true
      sleep.time = entryBreath
      sleep.setEffectiveWeight(weight)
    } else if (clip !== 'sleep') sleep.stop()
    action.paused = true
    action.time = t
    action.setEffectiveWeight(1 - weight)
    mixer.update(0)

    for (const { node, side, rest } of ears) {
      rest.copy(node.quaternion)
      node.quaternion.multiply(q.setFromEuler(ear.set(-.29 * alert, side * .13 * alert, side * .25 * alert)))
    }
    rig.updateMatrixWorld(true)
    const fit = clip === 'ramble'
      ? 1 - smooth(t, 0, .65) + smooth(t, duration(clip) - .65, duration(clip)) : 1
    fitted = fit > 0
    if (fitted) {
      for (const { toe, chain } of paws) {
        toe.getWorldPosition(sample)
        const correction = (floor(sample.x, sample.z) - bedLevel) * fit
        for (const { node, rest, weight } of chain) {
          rest.copy(node.position)
          node.parent!.getWorldQuaternion(q).invert()
          node.position.add(sample.set(0, correction * weight, 0).applyQuaternion(q))
        }
      }
      rig.updateMatrixWorld(true)
    }
    current = clip
    sampledTime = t
    sampledAlert = alert
    bounds.makeEmpty()
    for (const bone of bones) bounds.expandByPoint(sample.setFromMatrixPosition(bone.matrixWorld))
    // Include fur, whiskers and pads beyond the joints at every sampled pose.
    bounds.expandByScalar(.13).getBoundingSphere(worldSphere)
    for (const skin of skins) {
      inverse.copy(skin.matrixWorld).invert()
      skin.boundingSphere!.copy(worldSphere).applyMatrix4(inverse)
    }
    center.setFromMatrixPosition(ribs.matrixWorld).lerp(sample.setFromMatrixPosition(pelvis.matrixWorld), .34)
  }

  function settleShadows() {
    for (const [i, bone] of shadowBones.entries()) {
      const paw = i < 4
      sample.setFromMatrixPosition(bone.matrixWorld)
      const ground = floor(sample.x, sample.z)
      const height = sample.y - ground
      const opacity = paw ? Math.max(0, .79 - height * 10) : Math.max(.10, .62 - height * 1.55)
      const dx = (floor(sample.x + .035, sample.z) - floor(sample.x - .035, sample.z)) / .07
      const dz = (floor(sample.x, sample.z + .035) - floor(sample.x, sample.z - .035)) / .07
      q.setFromEuler(slope.set(-Math.atan(dz), 0, Math.atan(dx)))
      sample.setY(ground + .006).sub(root.position)
      const size = paw ? .108 : .39
      for (const [j, [x, z]] of corners.entries()) {
        corner.set(x * size, 0, z * size).applyQuaternion(q).add(sample)
        vertices.setXYZ(i * 4 + j, corner.x, corner.y, corner.z)
        colours.setW(i * 4 + j, opacity)
      }
    }
    vertices.needsUpdate = colours.needsUpdate = true
  }

  function update(dt: number, steady: boolean, alert: number, camera: T.Camera, advance: boolean, show: boolean) {
    if (!show) {
      root.visible = false
      return
    }
    // Turning motion off ends a walk at rest. The in-place yawn stays available.
    if (steady && state && !state.short) {
      state = undefined
      idle = 0
      notify()
    }
    if (advance && state) {
      state.seconds += dt
      if (state.seconds >= (state.short ? duration('headLiftYawn') : walkLength)) {
        state = undefined
        idle = 0
        notify()
      }
    } else if (advance && !state && !steady) idle = (idle + dt) % duration('sleep')
    let clip: Clip = 'sleep', elapsed = steady ? 0 : idle
    if (state) {
      elapsed = state.seconds
      clip = 'headLiftYawn'
      if (!state.short) for (const name of visit) {
        clip = name
        if (elapsed < duration(name)) break
        elapsed -= duration(name)
      }
    }
    if (current !== clip || elapsed !== sampledTime || alert !== sampledAlert) {
      pose(clip, elapsed, alert)
      settleShadows()
    }
    view.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    root.visible = view.intersectsBox(bounds)
  }

  root.updateMatrixWorld(true)
  pose('sleep', 0, 0)
  settleShadows()
  return {
    root, center, bounds, update,
    get active() { return !!state },
    get short() { return state?.short === true },
    get phase() { return current },
    get seconds() { return state?.seconds ?? 0 },
    snapshot: () => state && { ...state },
    restore(saved: FoxVisit) {
      if (typeof saved.short !== 'boolean' || !Number.isFinite(saved.seconds) || saved.seconds < 0 ||
          saved.seconds >= (saved.short ? duration('headLiftYawn') : walkLength)) return
      state = { ...saved }
      notify(state)
    },
    wake(steady: boolean) {
      if (state) return
      entryBreath = steady ? 0 : idle
      state = { seconds: 0, short: steady }
      notify(state)
    },
  }
}
