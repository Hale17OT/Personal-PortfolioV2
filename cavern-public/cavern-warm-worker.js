const cacheName = 'ink-cavern-models-v1'
const downloads = new Map()
const modelPath = /^\/assets\/((?:spring(?:-phone)?|fox)\.glb)-[\w-]+\.gz$/

self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()))

async function download(url, variant, watchers) {
  const cache = await caches.open(cacheName)
  if (await cache.match(url)) return
  const response = await fetch(url, { priority: 'low' })
  if (response.status !== 200 || !response.body || response.headers.get('content-type')?.startsWith('text/html'))
    throw new Error('Model unavailable')
  let lastUpdate = 0
  const stream = response.body.pipeThrough(new TransformStream({
    transform(chunk, controller) {
      controller.enqueue(chunk)
      // Keep an arriving reader's existing stall timer alive on slow links.
      const now = performance.now()
      if (watchers.size && now - lastUpdate >= 1000) {
        lastUpdate = now
        for (const port of watchers) port.postMessage('progress')
      }
    },
    flush() {
      // Give the cache write a full idle window after the final bytes.
      for (const port of watchers) port.postMessage('progress')
    },
  }))
  await cache.put(url, new Response(stream, { headers: response.headers }))
  // Retain the current phone and desktop variants without collecting old builds.
  for (const request of await cache.keys()) {
    if (request.url !== url && modelPath.exec(new URL(request.url).pathname)?.[1] === variant) {
      if (!downloads.has(request.url)) await cache.delete(request)
    }
  }
}

self.addEventListener('message', (event) => {
  const { type, url } = event.data ?? {}
  if (typeof url !== 'string') return
  const model = new URL(url, self.location.origin)
  const variant = modelPath.exec(model.pathname)?.[1]
  if (model.origin !== self.location.origin || !variant || model.search || model.hash) return
  let job = downloads.get(model.href)
  if (type === 'warm') {
    if (!job) {
      const watchers = new Set()
      const done = download(model.href, variant, watchers).then(() => true, () => false)
        .finally(() => downloads.delete(model.href))
      job = { done, watchers }
      downloads.set(model.href, job)
    }
    event.waitUntil(job.done)
  } else if (type === 'join' && event.ports[0]) {
    const port = event.ports[0]
    if (job) {
      job.watchers.add(port)
      port.postMessage('progress')
    }
    event.waitUntil((job?.done ?? caches.match(model.href, { cacheName }).catch(() => undefined))
      .then((ready) => {
        port.postMessage(ready ? 'ready' : 'miss')
        port.close()
      }))
  }
})
