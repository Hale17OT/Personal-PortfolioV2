// Fetch may already have decoded the transport. The body is authoritative.
export async function decodeModel(data: ArrayBuffer): Promise<ArrayBuffer> {
  const bytes = new Uint8Array(data)
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
    if (typeof DecompressionStream === 'function') {
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
      data = await new Response(stream).arrayBuffer()
    } else {
      const { gunzipSync } = await import('three/addons/libs/fflate.module.js')
      data = new Uint8Array(gunzipSync(bytes)).buffer
    }
  }
  if (data.byteLength < 4 || new DataView(data).getUint32(0) !== 0x676c5446) {
    throw new Error('Invalid cavern GLB signature')
  }
  return data
}
