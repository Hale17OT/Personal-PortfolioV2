import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { PlaceCandle } from '../candlelight'
import { bookEntries, studies } from '../content'
import { fondamento, loadLettering, uncial } from '../design/lettering'
import { relicSvg } from '../relicDrawings'
import { fit, paper } from './paper'
import flourishUrl from '../scroll/flourish.svg?url'

const yaw = -2.44
const center = new T.Vector3(2.9, 1.25, 7.59)
const orientation = new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 4, yaw, 0, 'YXZ'))

export function readerPose(width: number, height: number) {
  const { single, w } = fit(width, height)
  const fov = single ? 66 : 42
  const distance = (0.24 * height) / w / Math.tan((fov * Math.PI) / 360)
  const position = new T.Vector3(single ? 0.24 : 0, 0, distance).applyQuaternion(orientation).add(center)
  return { position, rotation: orientation.clone(), fov, shiftX: 0, shiftY: 0 }
}

export function lectern(scene: T.Scene, candle: PlaceCandle) {
  const base = new T.Group()
  base.name = 'Carved reading stand'
  base.position.set(2.9, -0.04, 7.59)
  base.rotation.y = yaw
  scene.add(base)
  const book = new T.Group()
  book.name = 'Grimoire'
  book.position.y = 1.29
  book.rotation.x = -Math.PI / 4
  base.add(book)
  let parts: T.BufferGeometry[] = []
  function put(g: T.BufferGeometry, color: number, x: number, y: number, z: number) {
    g = g.index ? g.toNonIndexed() : g
    g.translate(x, y, z)
    const v = g.attributes.position,
      c = new T.Color(color)
    const tint = new T.Float32BufferAttribute(new Float32Array(v.count * 3), 3)
    for (let i = 0; i < v.count; i++) {
      const grain = 0.89 + 0.09 * Math.sin(152 * v.getX(i) + 25 * v.getZ(i) + 3 * Math.sin(6 * v.getY(i)))
      tint.setXYZ(i, c.r * grain, c.g * grain, c.b * grain)
    }
    g.setAttribute('color', tint)
    parts.push(g)
  }
  const wood = 0x68442b,
    edge = 0x392416,
    brass = 0x966637,
    leather = 0x661f12
  function panel(color: number, x: number, y: number, z: number, w: number, h: number, d: number, r = 0.009) {
    put(new RoundedBoxGeometry(w, h, d, 2, r), color, x, y, z)
  }
  function finish(parent: T.Group) {
    const texture = document.createElement('canvas')
    texture.width = texture.height = 256
    const pen = texture.getContext('2d')!
    pen.fillStyle = '#e8e5df'
    pen.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 1900; i++) {
      const x = (i * 29.3) % 256,
        y = (i * 17.42) % 256
      pen.strokeStyle = i % 3 ? '#51271138' : '#fff3d85a'
      pen.beginPath()
      pen.moveTo(x, y)
      pen.bezierCurveTo(x + 7, y + 1, x + 13, y + Math.sin(i) * 8, x + (i % 90), y)
      pen.stroke()
    }
    const grain = new T.CanvasTexture(texture)
    grain.wrapS = grain.wrapT = T.RepeatWrapping
    grain.repeat.set(1.75, 1)
    grain.colorSpace = T.SRGBColorSpace
    const mat = new T.MeshStandardMaterial({
      vertexColors: true,
      map: grain,
      bumpMap: grain,
      bumpScale: 0.013,
      roughness: 0.85,
      metalness: 0.035,
    })
    // Retain the grain in the unlit underside of the reading lip.
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        outgoingLight += diffuseColor.rgb * .17;
        #include <opaque_fragment>
      `)
    }
    const mesh = new T.Mesh(mergeGeometries(parts), mat)
    mesh.receiveShadow = true
    parent.add(mesh)
    parts = []
  }
  panel(edge, 0, 0.06, 0, 0.66, 0.12, 0.52, 0.027)
  panel(brass, 0, 0.123, 0, 0.61, 0.012, 0.47)
  panel(wood, 0, 0.15, 0, 0.59, 0.05, 0.46)
  const profile = [
    [0.28, 0.17],
    [0.28, 0.19],
    [0.22, 0.216],
    [0.21, 0.24],
    [0.16, 0.27],
    [0.17, 0.31],
    [0.17, 0.33],
    [0.117, 0.38],
    [0.097, 0.72],
    [0.134, 0.76],
    [0.14, 0.78],
    [0.136, 0.81],
    [0.18, 0.84],
    [0.19, 0.9],
    [0.155, 0.94],
    [0.15, 1],
    [0.158, 1.03],
  ]
  put(
    new T.LatheGeometry(
      profile.map(([x, y]) => new T.Vector2(x, y)),
      32,
    ),
    wood,
    0,
    0,
    0,
  )
  for (const [r, y] of [
    [0.27, 0.197],
    [0.165, 0.317],
    [0.117, 0.377],
    [0.13, 0.77],
    [0.19, 0.86],
    [0.153, 0.95],
  ]) {
    put(new T.TorusGeometry(r, 0.011, 8, 40).rotateX(Math.PI / 2), brass, 0, y, 0)
  }
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8
    put(
      new T.CylinderGeometry(0.012, 0.018, 0.344, 8).rotateZ(0.044).translate(0.11, 0.55, 0).rotateY(a),
      edge,
      0,
      0,
      0,
    )
    put(new T.SphereGeometry(0.018, 8, 6), brass, 0.19 * Math.sin(a), 0.89, 0.19 * Math.cos(a))
  }
  for (const side of [-1, 1]) {
    const curve = new T.CatmullRomCurve3(
      [
        [0.09, 0.6],
        [0.16, 0.75],
        [0.39, 0.89],
        [0.415, 1.09],
        [0.34, 1.085],
        [0.36, 1.01],
      ].map(([x, y]) => new T.Vector3(side * x, y, -0.08)),
    )
    put(new T.TubeGeometry(curve, 32, 0.039, 10), wood, 0, 0, 0)
    put(new T.TubeGeometry(curve, 32, 0.007, 7), brass, 0, 0, 0.038)
  }
  panel(wood, -0.31, 1, -0.035, 0.61, 0.06, 0.13)
  put(new T.CylinderGeometry(0.091, 0.065, 0.036, 32), brass, -0.575, 1.045, -0.035)
  candle(base, -0.575, 1.064, -0.035, 0.272, 0.046)
  const lamp = new T.PointLight(0xffaf51, 1.36, 1.7)
  lamp.position.set(-0.56, 1.39, 0.055)
  base.add(lamp)
  finish(base)
  const contact = document.createElement('canvas')
  contact.width = contact.height = 128
  const ctx2 = contact.getContext('2d')!
  const shadow = ctx2.createRadialGradient(64, 64, 22, 64, 64, 64)
  shadow.addColorStop(0, '#100704fa')
  shadow.addColorStop(1, '#10070400')
  ctx2.fillStyle = shadow
  ctx2.fillRect(0, 0, 128, 128)
  const foot = new T.Mesh(
    new T.PlaneGeometry(1.04, 0.89),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(contact), transparent: true, depthWrite: false }),
  )
  foot.rotation.x = -Math.PI / 2
  foot.position.y = 0.055
  base.add(foot)
  panel(wood, 0, 0, -0.134, 1.105, 0.816, 0.082, 0.024)
  panel(brass, 0, 0, -0.094, 1.084, 0.801, 0.01)
  panel(wood, 0, -0.397, -0.074, 1.13, 0.055, 0.165)
  // The long underside faces the visitor when the desk is tipped forward.
  for (const z of [-.143, -.03]) panel(wood, 0, -.426, z, 1.105, .016, .019, .007)
  for (let i = -12; i <= 12; i++) {
    put(new T.TorusGeometry(.025, .005, 5, 4).rotateX(Math.PI/2), brass, i*.043, -.425, -.087)
  }
  panel(brass, 0, -0.397, 0.009, 1.09, 0.006, 0.008)
  for (const side of [-1, 1]) {
    panel(leather, side * 0.259, 0, -0.074, 0.515, 0.748, 0.043, 0.017)
    panel(brass, side * 0.256, 0, -0.052, 0.504, 0.732, 0.006)
    panel(edge, side * 0.25, 0, -0.048, 0.493, 0.721, 0.008)
    for (let i = 0; i < 14; i++)
      panel(
        [0xbe8141, 0xefd7a1, 0xd2a361, 0x7f542e][i % 4],
        side * 0.24,
        0,
        -0.044 + 0.0032 * i,
        0.483 + Math.sin(i * 2) * 0.004,
        0.688 + Math.cos(i * 4) * 0.006,
        0.0034,
        0.001,
      )
    for (const end of [-1, 1]) {
      panel(brass, side * 0.491, end * 0.338, -0.035, 0.039, 0.063, 0.033)
      put(new T.SphereGeometry(0.009, 8, 6), 0xffcf70, side * 0.502, end * 0.35, -0.018)
    }
  }
  const atlas = document.createElement('canvas')
  atlas.width = 1024
  atlas.height = 725
  const ctx = atlas.getContext('2d')!
  const half = document.createElement('canvas')
  half.width = 512
  half.height = 725
  const map = new T.CanvasTexture(atlas)
  map.colorSpace = T.SRGBColorSpace
  const pages = new T.Mesh(
    new T.PlaneGeometry(0.96, 0.68),
    new T.MeshBasicMaterial({ map, toneMapped: false, fog: false }),
  )
  book.add(pages)
  // Burnished reading edge with inset brass and repeated corner pins.
  for (let i = -8; i <= 8; i++) {
    put(new T.SphereGeometry(0.0065, 8, 6), brass, i * 0.062, -0.397, 0.013)
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) panel(brass, side * 0.523, 0, -0.059 + i * 0.005, 0.006, 0.691, 0.006, 0.002)
    for (const end of [-1, 1]) {
      put(new T.TorusGeometry(0.027, 0.003, 6, 32), brass, side * 0.47, end * 0.35, -0.021)
    }
  }
  finish(book)
  let reading: boolean | undefined
  let disposed = false
  let lettered = false
  const illustration = new Image(420, 390)
  illustration.src =
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(relicSvg('movn').replace('<svg ', '<svg width="420" height="390" '))
  const flourish = new Image()
  flourish.src = flourishUrl
  illustration.onload = flourish.onload = () => {
    if (!reading) {
      reading = undefined
      paint(false)
    }
  }
  function paint(open: boolean) {
    if (reading === open) return
    reading = open
    // Only the distant spread sits in candlelight. Match the reader to the turning sheet.
    pages.material.color.set(open ? 0xffffff : 0xdbc59e)
    for (let i = 0; i < 2; i++) {
      const pen = paper(half, !i)
      if (!open) {
        pen.textAlign = 'center'
        pen.fillStyle = '#572818'
        if (lettered) {
          const title = i ? studies[0].name : 'Contents'
          const first = title[0], rest = title.slice(1)
          pen.font = `44px ${uncial}`
          const restWidth = pen.measureText(rest).width
          pen.font = `59px ${uncial}`
          const firstWidth = pen.measureText(first).width
          const x = 256 - (restWidth + firstWidth) / 2
          const y = i ? 406 : 102
          pen.textAlign = 'left'
          pen.fillStyle = '#801f20'
          pen.fillText(first, x, y)
          pen.font = `44px ${uncial}`
          pen.fillStyle = '#572818'
          pen.fillText(rest, x + firstWidth, y)
          pen.textAlign = 'center'
        }
        if (i) {
          if (illustration.naturalWidth) pen.drawImage(illustration, 124, 72, 264, 245)
          if (lettered) {
            pen.font = `italic 27px ${fondamento}`
            pen.fillText('Walking house', 256, 341)
            pen.font = `25px ${fondamento}`
            pen.fillText('The website, CRM and booking', 256, 466)
            pen.fillText('system of a US moving company.', 256, 500)
            pen.fillText('Role    ·    ' + studies[0].role, 256, 564)
          }
        } else if (lettered) {
          pen.textAlign = 'left'
          pen.font = `23px ${fondamento}`
          bookEntries.forEach(({name}, j) => {
            const y = 158 + j * 42
            pen.fillText(name, 54, y)
            pen.fillText(String(j + 2), 423, y)
            pen.fillStyle = '#9e6236'
            for (let x = pen.measureText(name).width + 64; x < 407; x += 6) pen.fillRect(x, y - 4, 2, 2)
            pen.fillStyle = '#572818'
          })
        }
        pen.textAlign = 'center'
        if (flourish.naturalWidth) pen.drawImage(flourish, 202, 652, 108, 24)
        if (i) {
          pen.fillStyle = '#8c221e'
          pen.beginPath()
          pen.moveTo(422, 0)
          pen.lineTo(464, 0)
          pen.lineTo(464, 94)
          pen.lineTo(443, 77)
          pen.lineTo(422, 94)
          pen.fill()
        }
      }
      ctx.drawImage(half, i * 512, 0)
    }
    map.needsUpdate = true
  }
  paint(false)
  void loadLettering().then(loaded => {
    if (!loaded || disposed) return
    lettered = true
    if (!reading) {
      reading = undefined
      paint(false)
    }
  })
  return { book, paint, dispose() {
    disposed = true
    illustration.onload = flourish.onload = null
  } }
}
