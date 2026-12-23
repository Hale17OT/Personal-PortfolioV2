import full from './models/spring.glb.gz?url'
import phone from './models/spring-phone.glb.gz?url'
export { default as foxUrl } from './models/fox.glb.gz?url'

// Raise the version when the worker accepts new files or messages. A browser can
// keep an older worker for days, and that one silently ignores what it does not know.
const workerUrl = '/cavern-warm-worker.js?v=2'
const scope = '/cavern-warm/'
const cacheName = 'ink-cavern-models-v1'
const loadedKey = 'ink-cavern:model-loaded'

export function hasLoadedModel() {
  try {
    return sessionStorage.getItem(loadedKey) === 'true'
  } catch {
    return false
  }
}

export function rememberLoadedModel() {
  try {
    sessionStorage.setItem(loadedKey, 'true')
  } catch {
    // Navigation still works when storage is unavailable.
  }
}

export function modelUrl() {
  // A phone opened sideways can be wider than the portrait breakpoint.
  const sideways = matchMedia('(pointer: coarse) and (orientation: landscape) and (max-height: 480px)')
  return innerWidth <= 760 || sideways.matches ? phone : full
}

async function activeWorker() {
  const registration = await navigator.serviceWorker.register(workerUrl, { scope })
  const worker = registration.installing ?? registration.waiting ?? registration.active
  if (!worker) return
  await new Promise<void>((resolve) => {
    const check = () => {
      if (worker.state !== 'activated' && worker.state !== 'redundant') return
      worker.removeEventListener('statechange', check)
      resolve()
    }
    worker.addEventListener('statechange', check)
    check()
  })
  return registration.active
}

export async function warmModel(url: string) {
  // The worker owns the transfer across navigation without controlling any app page.
  if (!navigator.serviceWorker || !window.caches) return
  const worker = await activeWorker()
  worker?.postMessage({ type: 'warm', url })
}

function join(worker: ServiceWorker, url: string, signal: AbortSignal, noteProgress: () => void) {
  return new Promise<void>((resolve) => {
    const { port1, port2 } = new MessageChannel()
    // Recover if registration survived but the worker never handles the message.
    let timeout = window.setTimeout(finish, 2000)
    function finish() {
      clearTimeout(timeout)
      signal.removeEventListener('abort', finish)
      port1.close()
      resolve()
    }
    signal.addEventListener('abort', finish, { once: true })
    port1.onmessage = ({ data }) => {
      if (data === 'progress') {
        clearTimeout(timeout)
        timeout = window.setTimeout(finish, 10000)
        noteProgress()
      } else finish()
    }
    if (signal.aborted) finish()
    else {
      try {
        worker.postMessage({ type: 'join', url }, [port2])
      } catch {
        finish()
      }
    }
  })
}

export type ModelResponse = { response: Response; discard?: () => Promise<boolean> }

export async function requestModel(url: string, signal: AbortSignal, noteProgress: () => void): Promise<ModelResponse> {
  try {
    if (import.meta.env.PROD && navigator.serviceWorker && window.caches) {
      // An untouched direct entrance simply uses the original streaming fetch.
      const cached = async (): Promise<ModelResponse | undefined> => {
        if (!(await caches.has(cacheName))) return
        const cache = await caches.open(cacheName)
        const response = await cache.match(url)
        if (response && !signal.aborted) return { response, discard: () => cache.delete(url) }
      }
      const hit = await cached()
      if (hit) return hit
      const worker = (await navigator.serviceWorker.getRegistration(scope))?.active
      if (worker?.scriptURL === new URL(workerUrl, location.href).href) {
        await join(worker, url, signal, noteProgress)
        // The write may have completed just as the worker stopped responding.
        const ready = await cached()
        if (ready) return ready
      }
    }
  } catch {
    // Storage/worker restrictions or eviction fall back to the normal request.
  }
  return { response: await fetch(url, { signal }) }
}
