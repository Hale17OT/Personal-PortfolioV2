import { createApp } from 'vue'
import { reveal } from './inkTransition'

async function start() {
  const boring = new URLSearchParams(location.search).get('mode') === 'boring'
  if (boring) {
    const title = 'Hallelujah Abdissa · Software Engineer'
    const description =
      'Hallelujah Abdissa is a Software Engineer in Addis Ababa, Ethiopia (UTC+3), looking for a full-time remote position from January 2027.'
    document.title = title
    document
      .querySelectorAll<HTMLMetaElement>('meta[property="og:title"],meta[name="twitter:title"]')
      .forEach((meta) => (meta.content = title))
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
  } else {
    const [{ default: App }] = await Promise.all([
      import('./App.vue'),
      import('./cavern.css'),
      import('./scroll.css'),
    ])
    createApp(App).mount('#app')
    await reveal('cavern')
  }
}

void start()
