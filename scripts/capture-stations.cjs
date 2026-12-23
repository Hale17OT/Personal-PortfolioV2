const fs = require('node:fs/promises')
const path = require('node:path')
const { chromium } = require('playwright')

const root = path.resolve(__dirname, '..')
const output = process.env.CAVERN_EVIDENCE_DIR ?? path.join(root, 'output', 'scry', 'stations')
const viewports = [
  { name: 'wide', width: 1440, height: 900, touch: false },
  { name: 'tablet', width: 768, height: 1024, touch: true },
  { name: 'tall', width: 761, height: 1100, touch: true },
  { name: 'portrait', width: 390, height: 844, touch: true },
  { name: 'small', width: 320, height: 568, touch: true },
]

async function captureStations(browser, url, { name, width, height, touch }) {
  const context = await browser.newContext({
    viewport: { width, height }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? (width===390 ? 3 : 2) : 1, reducedMotion: 'reduce',
  })
  try {
    const page = await context.newPage()
    page.setDefaultTimeout(16000)
    await page.goto(url)
    async function capture(stop, camera = 'room') {
      await page.locator('canvas[data-camera='+camera+']').waitFor()
      if (camera === 'brew') await page.waitForFunction(() => document.querySelector('canvas').dataset.film === '1')
      await page.screenshot({path:path.join(output, name+'-'+stop+'.png')})
    }
    await capture('grotto')
    for (const [i,stop] of ['desk','arch','spring','workshop','grimoire','return'].entries()) {
      await page.locator('#stop-'+((i+1)%6)).click()
      await page.waitForTimeout(150)
      await capture(stop)
    }
    await page.locator('#house').focus()
    await page.keyboard.press('Enter')
    await capture('house','relic')
    await page.getByText('Watch in the cauldron').click()
    await capture('movn','brew')
    await page.locator('#bottle-1').click()
    await capture('shoptr','brew')
    await page.keyboard.press('Escape')
    await page.locator('canvas[data-camera="relic"]').waitFor()
    await page.keyboard.press('Escape')
    await page.locator('#entry-8').press('Enter')
    await capture('experience','relic')
  } finally {
    await context.close()
  }
}

async function run() {
  let server
  let browser
  let url = process.env.CAVERN_TEST_URL
  try {
    await fs.mkdir(output, { recursive: true })
    if (!url) {
      const { createServer } = await import('vite')
      server = await createServer({ root, server: { host: '127.0.0.1', port: 0, open: false } })
      await server.listen()
      url = `http://127.0.0.1:${server.httpServer.address().port}/`
    }
    browser = await chromium.launch(process.env.CAVERN_BROWSER_CHANNEL
      ? { channel: process.env.CAVERN_BROWSER_CHANNEL, args: ['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist'] } : {})
    url = require('./cavern-test-helpers.cjs').cavernUrl(url)
    for (const viewport of viewports) await captureStations(browser, url, viewport)
    console.log(`Station screenshots saved in ${path.resolve(output)}`)
  } finally {
    try {
      await browser?.close()
    } finally {
      await server?.close()
    }
  }
}

run().catch(error => {
  console.error(error)
  process.exitCode = 1
})
