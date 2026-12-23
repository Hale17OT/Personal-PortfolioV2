const assert = require('node:assert/strict')

function cavernUrl(input) {
  const url = new URL(input)
  url.searchParams.set('mode', 'cavern')
  return url.href
}

async function observeInventory(page) {
  await page.addInitScript(() => {
    window.earlyModels = []
    window.webglContexts = []
    const model = /spring(?:-phone)?\.glb/
    function check(url) {
      if (model.test(url) && (document.readyState !== 'complete' || document.fonts.status !== 'loaded'))
        window.earlyModels.push(url)
    }
    const fetch = window.fetch
    window.fetch = function (input) {
      check(String(input))
      return fetch.apply(this, arguments)
    }
    if (window.ServiceWorker) {
      const send = ServiceWorker.prototype.postMessage
      ServiceWorker.prototype.postMessage = function (message) {
        if (message?.type === 'warm') check(message.url)
        return send.apply(this, arguments)
      }
    }
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (kind) {
      if (/webgl/i.test(kind)) window.webglContexts.push(kind)
      return getContext.apply(this, arguments)
    }
  })
}

async function verifyInventoryIsolation(page) {
  const observed = await page.evaluate(() => [window.earlyModels, window.webglContexts, window.__THREE__])
  assert.deepEqual(observed, [[], [], undefined], 'Inventory gates the model and never executes Three.js or creates WebGL')
}

module.exports = { cavernUrl, observeInventory, verifyInventoryIsolation }
