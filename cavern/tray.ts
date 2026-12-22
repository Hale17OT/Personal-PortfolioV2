import * as THREE from 'three'
import { createApothecary } from './apothecary'
import type { SceneIntent } from './journey'

// The Index camera is 2.79 m above the brew. Fit the joinery once on entry
// and resize, then let the same perspective camera see it from every angle.
export function createTray(scene: THREE.Scene, bench: THREE.Object3D) {
  const { root, frame, layout, roomLayout, stations } = createApothecary(bench)
  scene.add(root)
  const point = new THREE.Vector3()
  const projection = new THREE.Matrix4()
  const view = new THREE.Matrix4()
  const overhead = new THREE.Vector3(1.53,4,.38)
  let fitted: [number,number,number,number] | undefined
  let lastBlend = 0
  let mounted: HTMLElement | null = null
  let lastIdle = false
  let lastWidth = 0
  let lastHeight = 0

  function fit(group: HTMLElement) {
    const pool = document.getElementById('pool-frame')!.getBoundingClientRect()
    const box = group.getBoundingClientRect()
    const size = Math.min(pool.width,pool.height)
    if (!size || !box.width || !box.height) return false
    const metres = 2 * .604 * (4 - root.position.y) / (2.79 * size)
    const rows = Number(getComputedStyle(group).getPropertyValue('--rows'))
    fitted = [box.width * metres, box.height * metres, rows,
      overhead.z + (box.top + box.height/2 - pool.top - pool.height/2) * metres]
    return true
  }

  function update(camera: THREE.PerspectiveCamera, width: number, height: number, time: number,
    selected: number, hover: number, steady: boolean, intent: SceneIntent) {
    const group = intent === 'brew' ? document.getElementById('ingredients') : null
    const changed = lastIdle !== (selected < 0) || group !== mounted || width !== lastWidth || height !== lastHeight
    if (group !== mounted) mounted?.classList.remove('at-table')
    if (changed && group && !fit(group)) return
    if (changed) {
      lastIdle = selected < 0
      mounted = group
      lastWidth = width
      lastHeight = height
    }
    // Use the camera's actual approach on both legs of the journey, even
    // when the dialog unmounts or the user reverses direction mid-flight.
    if (fitted) {
      const approach = THREE.MathUtils.clamp((2.75-camera.position.distanceTo(overhead))/2.68,0,1)
      const blend = approach*approach*(3-2*approach)
      if (!group && !blend) {
        roomLayout()
        fitted = undefined
      } else if (changed || blend !== lastBlend) layout(...fitted,blend)
      lastBlend = blend
    }
    frame(camera, time, selected, hover, steady)
    if (!group) return
    // Suppress labels during the flight across the room. The projected bounds
    // include the stopper, the glass and its label.
    if (camera.position.y < 3.97 || lastBlend < 1) {
      group.classList.remove('at-table')
      return
    }
    // A new film frame or hovering a cork does not move the hit areas.
    if (!changed && group.classList.contains('at-table') &&
      projection.equals(camera.projectionMatrix) && view.equals(camera.matrixWorldInverse)) return
    projection.copy(camera.projectionMatrix)
    view.copy(camera.matrixWorldInverse)
    group.classList.add('at-table')
    root.updateWorldMatrix(true,false)
    for (const [i, station] of stations.entries()) {
      const button = group.children[i] as HTMLElement
      point.copy(station.start).applyMatrix4(root.matrixWorld).project(camera)
      const left = (1 + point.x) * width / 2
      const top = (1 - point.y) * height / 2
      point.copy(station.end).applyMatrix4(root.matrixWorld).project(camera)
      button.style.left = left.toFixed(2) + 'px'
      button.style.top = top.toFixed(2) + 'px'
      button.style.width = ((1 + point.x) * width / 2 - left).toFixed(2) + 'px'
      button.style.height = ((1 - point.y) * height / 2 - top).toFixed(2) + 'px'
    }
  }
  return {root, update, stations}
}
