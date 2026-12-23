// From the repository root: node scripts/build-cavern-models.mjs
// Node 22, meshoptimizer 1.1.1 (installed with @types/three), Python with Pillow 11.1.0.
// Keep the original gltfpack export, cameras, named nodes and material assignments intact.
import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { gzipSync } from 'node:zlib'
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'

const source = readFileSync('assets/cavern/spring.glb')
const length = source.readUInt32LE(12)
const document = JSON.parse(source.subarray(20, 20 + length))
const binary = source.subarray(28 + length)
const bytes = ({ byteOffset = 0, byteLength }) => binary.subarray(byteOffset, byteOffset + byteLength)

function webp(input, limit, normal) {
  return execFileSync(process.env.PYTHON || 'python', ['-c', `
import io, sys
from PIL import Image
image = Image.open(io.BytesIO(sys.stdin.buffer.read())).convert('RGB')
limit = int(sys.argv[1])
if max(image.size) > limit:
    image = image.resize(tuple(n * limit // max(image.size) for n in image.size), Image.Resampling.LANCZOS)
image.save(sys.stdout.buffer, 'WEBP', quality=int(sys.argv[2]), method=6)
`, String(limit), normal ? '90' : '84'], { input, maxBuffer: 16 * 1024 * 1024 })
}

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready])
const geometry = new Map()
for (const [index, view] of document.bufferViews.entries()) {
  const ext = view.extensions?.EXT_meshopt_compression
  if (!ext) continue
  const { count, byteStride, mode } = ext
  // Keep the filtered data in its original representation, without re-quantizing.
  const raw = new Uint8Array(count * byteStride)
  MeshoptDecoder.decodeGltfBuffer(raw, count, byteStride, bytes(ext), mode, 'NONE')
  geometry.set(index, MeshoptEncoder.encodeGltfBuffer(raw, count, byteStride, mode, mode === 'ATTRIBUTES' ? 1 : undefined))
}

const normals = new Set(document.materials.filter(m => m.normalTexture)
  .map(m => document.textures[m.normalTexture.index].source))
function build(name, limit) {
  const gltf = structuredClone(document)
  const images = []
  const imageIndex = gltf.images.map((image, i) => {
    const data = bytes(gltf.bufferViews[image.bufferView])
    const duplicate = images.findIndex(entry => entry.data.equals(data))
    if (duplicate >= 0) return duplicate
    images.push({ image, data, normal: normals.has(i) })
    return images.length - 1
  })
  gltf.images = images.map(({ image }) => ({ ...image, mimeType: 'image/webp' }))
  const textures = []
  const textureIndex = gltf.textures.map(({ sampler, source }) => {
    const index = imageIndex[source]
    const duplicate = textures.findIndex(t => t.sampler === sampler && t.extensions.EXT_texture_webp.source === index)
    if (duplicate >= 0) return duplicate
    textures.push({ sampler, extensions: { EXT_texture_webp: { source: index } } })
    return textures.length - 1
  })
  gltf.textures = textures
  function remap(object) {
    for (const [key, value] of Object.entries(object)) {
      if (key.endsWith('Texture')) value.index = textureIndex[value.index]
      else if (value && typeof value === 'object') remap(value)
    }
  }
  gltf.materials.forEach(remap)
  for (const list of [gltf.extensionsUsed, gltf.extensionsRequired]) {
    list.push('EXT_texture_webp')
    list.sort()
  }

  const chunks = []
  let size = 0
  function append(view, data) {
    view.byteOffset = size
    view.byteLength = data.length
    const padding = Buffer.alloc((-data.length) & 3)
    chunks.push(data, padding)
    size += data.length + padding.length
  }
  const views = []
  const indices = gltf.bufferViews.map((view, i) => {
    const ext = view.extensions?.EXT_meshopt_compression
    if (ext) append(ext, geometry.get(i))
    else {
      const image = images.find(entry => entry.image.bufferView === i)
      if (image) append(view, webp(image.data, limit, image.normal))
      else if (document.images.some(im => im.bufferView === i)) return
      else append(view, bytes(view))
    }
    return views.push(view) - 1
  })
  gltf.bufferViews = views
  for (const item of [...gltf.images, ...gltf.accessors]) {
    if (item.bufferView !== undefined) item.bufferView = indices[item.bufferView]
  }
  gltf.buffers[0].byteLength = size
  const json = Buffer.from(JSON.stringify(gltf))
  const padded = Buffer.concat([json, Buffer.alloc((-json.length) & 3, 32)])
  const header = Buffer.alloc(20)
  const binHeader = Buffer.alloc(8)
  source.copy(header, 0, 0, 20)
  header.writeUInt32LE(28 + padded.length + size, 8)
  header.writeUInt32LE(padded.length, 12)
  binHeader.writeUInt32LE(size)
  binHeader.writeUInt32LE(0x004e4942, 4)
  const glb = Buffer.concat([header, padded, binHeader, ...chunks])
  const packed = gzipSync(glb, { level: 9 })
  writeFileSync('cavern/models/' + name, packed)
  console.log(name, 'images', images.length, 'source', source.length, 'GLB', glb.length, 'gzip', packed.length)
}

if (!process.argv.includes('--fox')) {
  build('spring.glb.gz', 4096)
  build('spring-phone.glb.gz', 1024)
}

function buildFox() {
  const input = readFileSync('assets/cavern/fox/fox.glb')
  const length = input.readUInt32LE(12)
  const gltf = JSON.parse(input.subarray(20, 20 + length))
  const binary = input.subarray(28 + length)
  const precision = new Map()
  const indices = new Set()
  for (const { attributes, indices: index } of gltf.meshes[0].primitives) {
    precision.set(attributes.POSITION, 20)
    precision.set(attributes.NORMAL, 16)
    // Colour, joint indices and weights are already byte attributes.
    indices.add(index)
  }
  for (const { samplers, channels } of gltf.animations) {
    for (const { sampler, target } of channels) {
      const { input, output } = samplers[sampler]
      precision.set(input, 21)
      precision.set(output, target.path === 'rotation' ? 19 : 21)
    }
  }
  const chunks = []
  let size = 0
  const packedViews = new Map()
  function append(data) {
    const offset = size
    const padding = Buffer.alloc((-data.length) & 3)
    chunks.push(Buffer.from(data), padding)
    size += data.length + padding.length
    return offset
  }
  for (const [i, { bufferView, count, type, componentType }] of gltf.accessors.entries()) {
    const view = gltf.bufferViews[bufferView]
    const offset = view.byteOffset ?? 0
    const raw = binary.subarray(offset, offset + view.byteLength)
    const bits = componentType === 5126 ? precision.get(i) : undefined
    const mode = indices.has(i) ? 'TRIANGLES' : 'ATTRIBUTES'
    const byteStride = view.byteLength / count
    // Store the inverse bind matrices and attributes without four-byte alignment as-is.
    if (type === 'MAT4' || byteStride % 4 && mode === 'ATTRIBUTES') {
      view.byteOffset = append(raw)
      continue
    }
    const filtered = bits ? MeshoptEncoder.encodeFilterExp(
      new Float32Array(Uint8Array.from(raw).buffer), count, byteStride, bits, 'SharedComponent',
    ) : raw
    const packed = MeshoptEncoder.encodeGltfBuffer(filtered, count, byteStride, mode, mode === 'ATTRIBUTES' ? 1 : undefined)
    const id = Buffer.from(packed).toString('base64')
    if (!packedViews.has(id)) packedViews.set(id, append(packed))
    view.buffer = 1
    view.extensions = { EXT_meshopt_compression: {
      buffer: 0, byteOffset: packedViews.get(id), byteLength: packed.length, byteStride, count, mode,
      filter: bits ? 'EXPONENTIAL' : 'NONE',
    } }
  }
  gltf.extensionsUsed.push('EXT_meshopt_compression')
  gltf.extensionsRequired = [...(gltf.extensionsRequired ?? []), 'EXT_meshopt_compression']
  gltf.buffers = [
    { byteLength: size },
    { byteLength: binary.length, extensions: { EXT_meshopt_compression: { fallback: true } } },
  ]
  const json = Buffer.from(JSON.stringify(gltf))
  const padded = Buffer.concat([json, Buffer.alloc((-json.length) & 3, 32)])
  const header = Buffer.from(input.subarray(0, 20))
  header.writeUInt32LE(28 + padded.length + size, 8)
  header.writeUInt32LE(padded.length, 12)
  const binHeader = Buffer.alloc(8)
  binHeader.writeUInt32LE(size, 0)
  binHeader.writeUInt32LE(0x004e4942, 4)
  const glb = Buffer.concat([header, padded, binHeader, ...chunks])
  const packed = gzipSync(glb, { level: 9 })
  writeFileSync('cavern/models/fox.glb.gz', packed)
  console.log('fox.glb.gz', 'source', input.length, 'GLB', glb.length, 'gzip', packed.length)
}

buildFox()
