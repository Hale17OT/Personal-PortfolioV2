import { Matrix4, type Object3D } from 'three'

// Compare to the last rendered map, so small changes accumulate. At the
// armillary's radius the existing .035 radian step is about one shadow texel.
export function shadowUpdates(relics: Object3D[], rotors: Object3D[]) {
  const casters = [...relics, ...rotors].map((object, index) => ({
    object, matrix: new Matrix4(), visible: false,
    basisTolerance: index < relics.length ? .006 : .035,
  }))
  let first = true
  return (moving: boolean, settled: boolean, ringShadow: boolean) => {
    if (!first && !moving && !settled && !ringShadow) return false
    let refresh = first || settled || ringShadow
    for (const { object, matrix, visible, basisTolerance } of casters) {
      object.updateWorldMatrix(true, false)
      if (object.visible !== visible) refresh = true
      for (let i = 0; !refresh && i < 15; i++) {
        const tolerance = i < 12 ? basisTolerance : .0015
        if (Math.abs(object.matrixWorld.elements[i] - matrix.elements[i]) > tolerance) refresh = true
      }
    }
    if (refresh) {
      first = false
      for (const caster of casters) {
        caster.matrix.copy(caster.object.matrixWorld)
        caster.visible = caster.object.visible
      }
    }
    return refresh
  }
}
