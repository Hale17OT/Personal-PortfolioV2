import { createApp } from 'vue'
import { startLoad } from './model'
import { reveal } from './inkTransition'
import { prewarmOnIdle } from './prewarm'

async function start() {
  const boring = new URLSearchParams(location.search).get('mode') !== 'cavern'
  if (boring) {
    const description =
      'Hallelujah Abdissa is a Full-Stack Software Engineer in Addis Ababa, Ethiopia (UTC+3), working in AI integration and automation.'
    document
      .querySelectorAll<HTMLMetaElement>(
        'meta[name="description"],meta[property="og:description"],meta[name="twitter:description"]',
      )
      .forEach((meta) => (meta.content = description))
    const scheme = matchMedia('(prefers-color-scheme: dark)')
    const theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!
    const update = () => {
      theme.content = scheme.matches ? '#142339' : '#f0f5f8'
    }
    update()
    scheme.addEventListener('change', update)
    const { default: Inventory } = await import('./boring/Inventory.vue')
    createApp(Inventory).mount('#app')
    await reveal('boring')
    prewarmOnIdle()
  } else {
    const title = 'Hallelujah Abdissa · Full-Stack Software Engineer · The Ink Cavern'
    document.title = title
    document
      .querySelectorAll<HTMLMetaElement>('meta[property="og:title"],meta[name="twitter:title"]')
      .forEach((meta) => (meta.content = title))
    const load = startLoad()
    const [{ default: App }] = await Promise.all([
      import('./App.vue'),
      import('./cavern.css'),
      import('./scroll.css'),
    ]).catch(error => {
      load.controller.abort()
      throw error
    })
    createApp(App, { initialLoad: load }).mount('#app')
    await reveal('cavern')
  }
}

void start()
