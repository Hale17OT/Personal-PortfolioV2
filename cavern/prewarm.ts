import { foxUrl, hasLoadedModel, modelUrl, warmModel } from './modelTransfer'

type ManifestChunk = { file: string; css?: string[]; assets?: string[]; imports?: string[] }
type Connection = EventTarget & { saveData?: boolean; effectiveType?: string }
const connection = (navigator as Navigator & { connection?: Connection }).connection
const ready = () => (document.readyState === 'complete'
  ? Promise.resolve()
  : new Promise<void>((resolve) => window.addEventListener('load', () => resolve(), { once: true }))
).then(() => document.fonts.ready)

let scheduled = false
let filesStarted = false
let modelStarted = false

function restricted() {
  return connection?.saveData || ['slow-2g', '2g', '3g'].includes(connection?.effectiveType ?? '')
}

async function warmFiles() {
  const options: RequestInit = { priority: 'low' }
  const response = await fetch('/cavern-warm.json', options)
  if (!response.ok) return
  const manifest: Record<string, ManifestChunk> = await response.json()
  const files = new Set([
    '/fonts/source-sans-3.woff2', '/fonts/uncial-antiqua.woff2',
    '/fonts/fondamento.woff2', '/fonts/fondamento-italic.woff2',
  ])
  const visited = new Set<string>()
  function collect(key: string) {
    const chunk = manifest[key]
    if (!chunk || visited.has(key)) return
    visited.add(key)
    for (const file of [chunk.file, ...(chunk.css ?? []), ...(chunk.assets ?? [])]) {
      // Model transfers belong to the worker, including Vite's hashed asset names.
      if (file.startsWith('assets/') && !/\.glb(?:-[\w-]+)?\.gz$/.test(file)) files.add('/' + file)
    }
    for (const dependency of chunk.imports ?? []) collect(dependency)
  }
  for (const entry of ['cavern/App.vue', 'cavern/scene.ts', 'cavern/cavern.css', 'cavern/scroll.css']) collect(entry)
  if (!window.DecompressionStream) {
    const gunzip = Object.keys(manifest).find((key) => key.endsWith('/fflate.module.js'))
    if (gunzip) collect(gunzip)
  }
  // Fetch the bytes into the HTTP cache without evaluating JS or applying CSS.
  await Promise.allSettled([...files].map(async (url) => {
    if (!performance.getEntriesByName(new URL(url, location.href).href).length) {
      await (await fetch(url, options)).blob()
    }
  }))
}

function start(intent = false) {
  if (!filesStarted) {
    filesStarted = true
    void warmFiles().catch(() => {})
  }
  if (modelStarted || (!intent && hasLoadedModel())) return
  modelStarted = true
  void warmModel(modelUrl()).catch(() => {})
  void warmModel(foxUrl).catch(() => {})
}

export function prewarmOnIdle() {
  if (!import.meta.env.PROD || scheduled || restricted()) return
  scheduled = true
  void ready().then(() => {
    const idle = () => { if (!restricted()) start() }
    if (window.requestIdleCallback) window.requestIdleCallback(idle)
    else window.setTimeout(idle, 0)
  })
}

export function prewarmOnIntent() {
  if (import.meta.env.PROD && !modelStarted) void ready().then(() => start(true))
}
