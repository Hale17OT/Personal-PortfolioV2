import type { BufferGeometry, Matrix4 } from 'three'

// Once the transform is baked, the renderer can no longer detect mirrored
// parts. Reverse their triangles here, leaving any shared source index alone.
export function bake(geometry: BufferGeometry, transform: Matrix4) {
  geometry.applyMatrix4(transform)
  const { index } = geometry
  const mirrored = transform.determinant() < 0
  if (!index || mirrored) {
    const indices = Array.from({ length: index?.count ?? geometry.attributes.position.count },
      (_, i) => index ? index.getX(i) : i)
    if (mirrored) {
      for (let i = 0; i < indices.length; i += 3) {
        const a = indices[i]
        indices[i] = indices[i + 1]
        indices[i + 1] = a
      }
    }
    geometry.setIndex(indices)
  }
  return geometry
}
