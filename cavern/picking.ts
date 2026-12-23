import { Box3, BufferAttribute, Matrix4, Mesh, Ray, SkinnedMesh, Sphere, Vector3, type Intersection } from 'three'

// The export groups nearby triangles. Cull runs in local space, then let Three
// handle material side, UVs, depth, face indices and hit order exactly as usual.
const run = 192 // vertex/index entries, always whole triangles
const plain = Mesh.prototype.raycast

// Halve a group across its longest side until few faces need exact skinning.
function patches(faces: number[], centers: Float32Array, limit = 48): number[][] {
  if (faces.length <= limit) return [faces]
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity]
  for (const face of faces) for (let axis = 0; axis < 3; axis++) {
    low[axis] = Math.min(low[axis], centers[face * 3 + axis])
    high[axis] = Math.max(high[axis], centers[face * 3 + axis])
  }
  const spread = high.map((v, axis) => v - low[axis])
  const axis = spread.indexOf(Math.max(...spread))
  faces.sort((a, b) => centers[a * 3 + axis] - centers[b * 3 + axis])
  const half = faces.length >> 1
  return [...patches(faces.slice(0, half), centers, limit), ...patches(faces.slice(half), centers, limit)]
}

function indexSkin(mesh: SkinnedMesh) {
  const geometry = mesh.geometry
  const { position, skinIndex, skinWeight } = geometry.attributes
  const index = geometry.index
  if (!index || !skinIndex || !skinWeight || Array.isArray(mesh.material) ||
      mesh.raycast !== SkinnedMesh.prototype.raycast || geometry.morphAttributes.position) return
  const { bones, boneInverses } = mesh.skeleton
  const groups = bones.map(() => [] as number[])
  const centers = new Float32Array(index.count)
  const ids = new Vector3(), vertex = new Vector3()
  for (let i = 0; i < index.count; i += 3) {
    ids.set(index.getX(i), index.getX(i + 1), index.getX(i + 2))
    let primary = 0, largest = 0
    for (let k = 0; k < 4; k++) {
      const weight = skinWeight.getComponent(ids.x, k)
      if (weight <= largest) continue
      primary = skinIndex.getComponent(ids.x, k)
      largest = weight
    }
    groups[primary].push(i / 3)
    for (let j = 0; j < 3; j++) for (let axis = 0; axis < 3; axis++) {
      centers[i + axis] += position.getComponent(ids.getComponent(j), axis) / 3
    }
  }
  const packed = new Uint32Array(index.count)
  const originalFaces = new Uint32Array(index.count / 3)
  let offset = 0
  const spans = groups.filter(faces => faces.length).flatMap(faces => patches(faces, centers)).map(faces => {
    const start = offset
    const byBone = new Map<number, Box3>()
    for (const face of faces) {
      originalFaces[offset / 3] = face
      for (let j = 0; j < 3; j++) {
        const id = packed[offset++] = index.getX(face * 3 + j)
        for (let k = 0; k < 4; k++) {
          if (!skinWeight.getComponent(id, k)) continue
          const bone = skinIndex.getComponent(id, k)
          let box = byBone.get(bone)
          if (!box) byBone.set(bone, box = new Box3())
          box.expandByPoint(vertex.fromBufferAttribute(position, id)
            .applyMatrix4(mesh.bindMatrix).applyMatrix4(boneInverses[bone]))
        }
      }
    }
    return { start, count: offset - start, byBone }
  })
  // The render index stays as exported. Each span encloses all the weighted
  // vertex contributions, so the exact triangle test still decides the hit.
  const pickIndex = new BufferAttribute(packed, 1)
  const bounds = new Box3(), box = new Box3(), transform = new Matrix4(), sphere = new Sphere()
  const found: Intersection[] = []
  const raycast = mesh.raycast
  mesh.raycast = function (ray, hits) {
    const { start, count } = geometry.drawRange
    if (!this.boundingSphere || this.geometry !== geometry || geometry.index !== index ||
        start !== 0 || count < index.count) return raycast.call(this, ray, hits)
    if (!ray.ray.intersectsSphere(sphere.copy(this.boundingSphere).applyMatrix4(this.matrixWorld))) return
    transform.multiplyMatrices(this.matrixWorld, this.bindMatrixInverse)
    geometry.setIndex(pickIndex)
    try {
      for (const span of spans) {
        bounds.makeEmpty()
        for (const [id, boneBox] of span.byBone) {
          bounds.union(box.copy(boneBox).applyMatrix4(bones[id].matrixWorld))
        }
        if (!ray.ray.intersectsBox(bounds.applyMatrix4(transform).expandByScalar(.001))) continue
        geometry.setDrawRange(span.start, span.count)
        raycast.call(this, ray, found)
      }
      for (const hit of found) if (hit.faceIndex != null) hit.faceIndex = originalFaces[hit.faceIndex]
      found.sort((a, b) => a.faceIndex! - b.faceIndex!)
      for (const hit of found) hits.push(hit)
    } finally {
      found.length = 0
      geometry.setDrawRange(start, count)
      geometry.setIndex(index)
    }
  }
}

export function indexMesh(mesh: Mesh) {
  if (mesh instanceof SkinnedMesh) return indexSkin(mesh)
  const geometry = mesh.geometry
  const position = geometry.attributes.position
  const index = geometry.index
  const count = index?.count ?? position.count
  if (count < 1500 || mesh.raycast !== plain || geometry.morphAttributes.position ||
      Array.isArray(mesh.material) || geometry.drawRange.start !== 0 || geometry.drawRange.count < count) return

  const buffer = position instanceof BufferAttribute ? position : position.data
  const version = buffer.version
  const indexVersion = index?.version
  const bounds: Box3[] = []
  const vertex = new Vector3()
  for (let start = 0; start < count; start += run) {
    const box = new Box3()
    const end = Math.min(start + run, count)
    for (let i = start; i < end; i++) {
      box.expandByPoint(vertex.fromBufferAttribute(position, index ? index.getX(i) : i))
    }
    bounds.push(box)
  }

  const local = new Ray()
  const inverse = new Matrix4()
  mesh.raycast = function (ray, hits) {
    const { start, count: length } = geometry.drawRange
    if (this.geometry !== geometry || geometry.attributes.position !== position || geometry.index !== index ||
        buffer.version !== version || index?.version !== indexVersion || start !== 0 || length < count) {
      return plain.call(this, ray, hits)
    }
    local.copy(ray.ray).applyMatrix4(inverse.copy(this.matrixWorld).invert())
    if (!geometry.boundingSphere) geometry.computeBoundingSphere()
    if (!local.intersectsSphere(geometry.boundingSphere!)) return
    try {
      for (let i = 0; i < bounds.length; i++) {
        if (!local.intersectsBox(bounds[i])) continue
        geometry.setDrawRange(i * run, run)
        plain.call(this, ray, hits)
      }
    } finally {
      geometry.setDrawRange(start, length)
    }
  }
}

export function indexWhenIdle(meshes: Mesh[]) {
  let next = 0
  let handle: number
  const idle = typeof requestIdleCallback === 'function'
  function schedule() {
    handle = idle ? requestIdleCallback(build, { timeout: 250 }) : window.setTimeout(build, 16)
  }
  function build(deadline?: IdleDeadline) {
    const end = performance.now() + 6
    do {
      indexMesh(meshes[next++])
    } while (next < meshes.length && performance.now() < end && (!deadline || deadline.timeRemaining() > 1))
    if (next < meshes.length) schedule()
  }
  if (meshes.length) schedule()
  return () => idle ? cancelIdleCallback(handle) : clearTimeout(handle)
}
