import * as T from 'three'
import { fit } from './paper'

export type Turn = {
  faces: HTMLCanvasElement[]
  p: number
  direction: number
  tilt: number
  grab: number
  grabY: number
  retract: number
}

// Distance along the sheet measured from the spine, in page widths.
// Unroll one half-cylinder between the fixed and reflected portions.
function strip(u: number, fold: number, r: number) {
  const a = Math.max(0, Math.min(Math.PI, (u - fold) / r))
  const tail = Math.max(0, u - fold - r * Math.PI)
  return { x: Math.min(u, fold) + r * Math.sin(a) - tail, z: r * (1 - Math.cos(a)), a }
}
export function bend(geometry: T.PlaneGeometry, turn: Turn, single: boolean) {
  const { p, direction, tilt, grab } = turn
  const pos = geometry.attributes.position,
    uv = geometry.attributes.uv,
    shades = geometry.attributes.color
  const radius = 0.08 * Math.min(1, 0.001 + p * 7, 0.001 + (1 - p) * 7)
  // The fold moves half as far as the edge. Solve through the rounded section too.
  const target = grab - p * (single ? 1 : 2)
  let lo = -1,
    hi = 1
  for (let i = 0; i < 16; i++) {
    const mid = (lo + hi) * 0.5
    if (strip(grab, mid, radius).x < target) lo = mid
    else hi = mid
  }
  const weight = Math.sin(p * Math.PI)
  const fold = lo + (1 - grab) * Math.max(0, 1 - p * 10) + (1 - grab) * Math.max(0, 10 * p - 9)
  const slope = tilt * weight
  for (let i = 0; i < pos.count; i++) {
    const u = direction > 0 ? uv.getX(i) : 1 - uv.getX(i)
    const y = ((uv.getY(i) - 0.5) * 17) / 12
    const { x, z, a } = strip(u, fold + slope * (y - turn.grabY), radius)
    const X = (p === 0 ? u : p === 1 ? -u : x) - (single ? turn.retract : 0)
    pos.setXYZ(i, direction * (X - (single ? 0.5 : 0)), y + slope * (u - X), 0.002 + z)
    const brightness = 1 - 0.38 * Math.sin(a) + 0.1 * Math.sin(2 * a)
    shades.setXYZ(i, brightness, brightness, brightness)
  }
  pos.needsUpdate = shades.needsUpdate = true
  return { fold: fold + radius, slope }
}

// Render on the same context, orthographically in the settled sheet's coordinates.
// This keeps text aligned to CSS pixels even above the surface of the paper.
export function createTurn() {
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 10)
  camera.position.z = 2
  const flat = new T.PlaneGeometry(1, 17 / 12)
  const leaf = new T.PlaneGeometry(1, 17 / 12, 48, 8)
  leaf.setAttribute(
    'color',
    new T.Float32BufferAttribute(new Float32Array(leaf.attributes.position.count * 3), 3),
  )
  const materials = Array.from(
    { length: 4 },
    (_, i) =>
      new T.MeshBasicMaterial({
        toneMapped: false,
        vertexColors: i > 1,
        side: i === 3 ? T.BackSide : T.FrontSide,
      }),
  )
  // Shade the exposed paper underneath the moving lip and free edge.
  const contact = { value: new T.Vector4() }
  for (const mat of materials.slice(0, 2)) {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.contact = contact
      shader.vertexShader =
        'varying vec2 sheet;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        sheet=(modelMatrix * vec4(position,1.)).xy;
      `,
        )
      shader.fragmentShader =
        'varying vec2 sheet; uniform vec4 contact;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        float x=sheet.x*contact.z-contact.y*sheet.y;
        float shade=exp(-22.*abs(x-contact.x))*.32+exp(-10.*abs(x-contact.w))*.24;
        outgoingLight*=1.-shade;
        #include <opaque_fragment>
      `,
        )
    }
  }
  materials[3].onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <uv_vertex>',
      '#include <uv_vertex>\nvMapUv.x=1.0-vMapUv.x;',
    )
  }
  const meshes = materials.map((mat, i) => new T.Mesh(i > 1 ? leaf : flat, mat))
  scene.add(...meshes)
  const textures = new Map<HTMLCanvasElement, T.CanvasTexture>()
  let active: Turn | undefined
  function clear() {
    textures.forEach((t) => t.dispose())
    textures.clear()
    active = undefined
    materials.forEach((m) => (m.map = null))
  }
  return {
    async compile(renderer: T.WebGLRenderer) {
      // Warm the mapped variants, including the mirrored back of the sheet.
      const placeholder = new T.Texture()
      placeholder.colorSpace = T.SRGBColorSpace
      materials.forEach(m => { m.map = placeholder })
      try {
        await renderer.compileAsync(scene, camera)
      } finally {
        materials.forEach(m => { m.map = null })
        placeholder.dispose()
      }
    },
    turning: () => !!active,
    progress: () => active?.p ?? 0,
    set(state?: Turn) {
      if (!state) {
        clear()
        return
      }
      if (active !== state) {
        active = state
        state.faces.forEach((canvas, i) => {
          let t = textures.get(canvas)
          if (!t) {
            t = new T.CanvasTexture(canvas)
            t.colorSpace = T.SRGBColorSpace
            t.generateMipmaps = false
            t.minFilter = T.LinearFilter
            textures.set(canvas, t)
          }
          t.needsUpdate = true
          materials[i].map = t
        })
      }
    },
    draw(renderer: T.WebGLRenderer, width: number, height: number) {
      if (!active) return
      const { w, single } = fit(width, height)
      camera.right = width / (2 * w)
      camera.left = -camera.right
      camera.top = height / (2 * w)
      camera.bottom = -camera.top
      camera.updateProjectionMatrix()
      meshes[0].position.x = single ? 0 : -0.5
      meshes[1].position.x = 0.5
      meshes[1].visible = !single
      const { fold, slope } = bend(leaf, active, single)
      const offset = (single ? 0.5 + active.retract : 0) + slope * active.grabY
      contact.value.set(fold - offset, slope, active.direction, 2 * fold - 1 - offset)
      renderer.autoClear = false
      renderer.clearDepth()
      renderer.render(scene, camera)
      renderer.autoClear = true
    },
    dispose() {
      clear()
      flat.dispose()
      leaf.dispose()
      materials.forEach((m) => m.dispose())
    },
  }
}
