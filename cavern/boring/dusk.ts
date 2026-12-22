import { ease } from './perform'

type Point = { x: number; y: number }

// Capture only the dry day side of the moving edge. Native page transitions
// temporarily remove the captured elements from hit-testing, so a quick click
// on the lamp would miss. This short-lived, inert sheet leaves the live DOM in
// charge of every hit, focus, scroll and drawing throughout the crossing.
export function twilight(signal: AbortSignal) {
  const root = document.documentElement
  const dark = matchMedia('(prefers-color-scheme: dark)')
  const sheet = document.createElement('div')
  sheet.className = 'daylight'
  sheet.inert = true
  sheet.setAttribute('aria-hidden', 'true')
  sheet.style.cssText =
    'position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:10;background:#f0f5f8'
  const shadow = sheet.attachShadow({ mode: 'closed' })
  let ready = false
  let scroll = 0
  function snapshot() {
    if (!ready) {
      const css = new CSSStyleSheet()
      // Same-origin Vite stylesheet (inline in development, linked in the build).
      for (const style of document.styleSheets) {
        if (style.href && new URL(style.href).origin !== location.origin) continue
        const rules = Array.from(style.cssRules, (r) => r.cssText).join('\n')
        if (!rules.includes('.specimen')) continue
        css.replaceSync(rules.replace(/:root/g, ':host').replace(/\bhtml\s*\{/g, ':host {'))
        shadow.adoptedStyleSheets = [css]
        ready = true
        break
      }
    }
    if (!ready) return
    // Let the live palette switch directly while a film is playing. Cloning
    // video could download it twice or cover it with a frozen frame.
    const app = document.getElementById('app')!
    if (app.querySelector('video')) return
    const copy = app.cloneNode(true) as HTMLElement
    copy.querySelector<HTMLElement>('.sky')!.style.opacity = '0'
    copy.querySelector<HTMLElement>('.warmth')!.style.opacity = '0'
    shadow.replaceChildren(copy)
    document.body.appendChild(sheet)
    sheet.scrollTop = scroll = scrollY
  }
  function clear() {
    if (sheet.isConnected) {
      sheet.remove()
      shadow.replaceChildren()
    }
  }
  signal.addEventListener(
    'abort',
    () => {
      clear()
      root.classList.remove('night')
    },
    { once: true },
  )
  return (progress: number, point: Point) => {
    if (progress === 0 || progress === 1 || dark.matches) {
      clear()
      root.classList.toggle('night', progress > 0)
      return
    }
    if (
      !sheet.isConnected &&
      typeof CSSStyleSheet !== 'undefined' &&
      typeof CSSStyleSheet.prototype.replaceSync === 'function' &&
      CSS.supports('mask-image', 'radial-gradient(white,transparent)')
    )
      snapshot()
    if (!sheet.isConnected) {
      root.classList.toggle('night', progress > 0.38)
      return
    }
    if (!root.classList.contains('night')) root.classList.add('night')
    if (scroll !== scrollY) sheet.scrollTop = scroll = scrollY
    const { x, y } = point
    const w = innerWidth,
      h = innerHeight
    const r = (Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) + 5) * ease(progress)
    // Coincident stops give a binary edge. An antialiased clip would mix
    // the dark and light letterforms along the rim and erase their contrast.
    sheet.style.maskImage = `radial-gradient(circle at ${x}px ${y}px,transparent ${r}px,#000 ${r}px)`
  }
}
