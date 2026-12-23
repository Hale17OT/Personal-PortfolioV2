import { foxUrl, modelUrl, rememberLoadedModel, requestModel, type ModelResponse } from './modelTransfer'

export function startLoad() {
  const controller = new AbortController()
  const transfer = { noteProgress: () => {} }
  const response = requestModel(modelUrl(), controller.signal, () => transfer.noteProgress())
  const foxAbort = new AbortController()
  controller.signal.addEventListener('abort', () => foxAbort.abort(), { once: true })
  const fox = requestModel(foxUrl, foxAbort.signal, () => {})
  const scene = import('./scene')
  // Either may reject before Vue mounts, or after the other one failed.
  void response.catch(() => {})
  void fox.catch(() => {})
  void scene.catch(() => {})
  return { controller, response, scene, transfer, fox, foxAbort }
}

export type CavernLoad = ReturnType<typeof startLoad>

export async function readModel<T>(
  request: Promise<ModelResponse>, noteProgress: () => void, signal: AbortSignal,
  parse: (bytes: ArrayBuffer) => Promise<T>,
  remember = true,
) {
  const { response, discard } = await request
  if (!response.ok) throw new Error(`Cavern export could not load (${response.status})`)
  const stream = response.body?.pipeThrough(new TransformStream({
    transform(chunk, controller) {
      noteProgress()
      controller.enqueue(chunk)
    },
  }))
  const bytes = await (stream ? new Response(stream) : response).arrayBuffer()
  signal.throwIfAborted()
  try {
    const result = await parse(bytes)
    if (remember && !signal.aborted) rememberLoadedModel()
    return result
  } catch (error) {
    if (!signal.aborted && (error as DOMException)?.name !== 'AbortError')
      await discard?.().catch(() => {})
    throw error
  }
}
