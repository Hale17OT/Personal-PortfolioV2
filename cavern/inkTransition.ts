import type { Mode } from './mode'

const key = 'ink-cavern:passage'
const reduce = matchMedia('(prefers-reduced-motion: reduce)')
type Passage = { href: string; x: number; y: number; reduced: boolean; start: number }
let layer: HTMLCanvasElement | undefined
let cancel: (() => void) | undefined

export function clearInk() {
  cancel?.()
  layer?.remove()
  layer = undefined
}

// Paint the same moving boundary on both documents. For a drain, fill its exterior.
function paint(ctx: CanvasRenderingContext2D, point: Passage, radius: number, outside: boolean) {
  const { width, height } = ctx.canvas
  const x = width * point.x,
    y = height * point.y
  const reach = Math.hypot(Math.max(x, width - x), Math.max(y, height - y)) * 1.25
  const r = reach * radius * radius * (3 - 2 * radius)
  const dark = matchMedia('(prefers-color-scheme: dark)').matches
  ctx.clearRect(0, 0, width, height)
  for (const edge of [true, false]) {
    ctx.beginPath()
    if (outside) ctx.rect(0, 0, width, height)
    for (let i = 0; i <= 360; i++) {
      const a = (i * Math.PI) / 180
      const wave =
        0.055 * Math.sin(7 * a + 3 * radius) +
        0.032 * Math.cos(13 * a + 7 * radius) +
        0.017 * Math.sin(26 * a)
      const runs = Math.max(0, Math.cos(5 * a + radius)) ** 36
      const band = Math.min(r * 0.12, dark ? 3 : 9) * (1 + 0.5 * Math.sin(9 * a) + runs)
      const d = r * (1 + wave + 0.085 * runs) + (edge ? (outside ? -band : band) : 0)
      const u = x + d * Math.cos(a),
        v = y + d * Math.sin(a)
      if (i === 0) ctx.moveTo(u, v)
      else ctx.lineTo(u, v)
    }
    ctx.closePath()
    ctx.fillStyle = edge ? (dark ? '#b3d1ff' : '#34547e') : dark ? '#050b16' : '#122545'
    ctx.fill('evenodd')
  }
}

function animate(point: Passage, outside: boolean, duration: number, arriving = false): Promise<void> {
  clearInk()
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx || duration <= 0) return Promise.resolve()
  layer = canvas
  canvas.width = innerWidth
  canvas.height = innerHeight
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.cssText =
    'position:fixed;inset:0;width:100%;height:100%;margin:0;border:0;padding:0;max-width:none;max-height:none;pointer-events:none;background:transparent;z-index:2147483647'
  document.body.append(canvas)
  if (canvas.showPopover) {
    canvas.popover = 'manual'
    canvas.showPopover()
  }
  // The scene can occupy the main thread while the GLB is decoded. Let the
  // compositor retire the last frame independently of the next canvas paint.
  if (arriving)
    canvas.animate?.([{ opacity: 1, offset: 0.87 }, { opacity: 0 }], { duration, fill: 'forwards' })
  return new Promise((resolve) => {
    const start = performance.now()
    let frame = 0
    function finish() {
      clearTimeout(timeout)
      cancelAnimationFrame(frame)
      cancel = undefined
      resolve()
    }
    function draw() {
      const t = Math.min(1, (performance.now() - start) / duration)
      try {
        paint(ctx!, point, outside !== arriving ? 1 - t : t, outside)
      } catch {
        clearInk()
        return
      }
      if (t === 1 || reduce.matches) finish()
      else frame = requestAnimationFrame(draw)
    }
    const timeout = window.setTimeout(finish, duration + 20)
    cancel = finish
    draw()
  })
}

export async function cover(
  to: Mode,
  origin: DOMRectReadOnly,
  reduced: boolean,
  href: string = location.href,
): Promise<void> {
  const point = {
    href,
    reduced: reduced || reduce.matches,
    start: Date.now(),
    x: (origin.left + origin.width / 2) / innerWidth,
    y: (origin.top + origin.height / 2) / innerHeight,
  }
  try {
    sessionStorage.setItem(key, JSON.stringify(point))
    if (!point.reduced) await animate(point, to === 'boring', 330)
    const outgoing = layer
    window.setTimeout(
      () => {
        if (layer === outgoing) clearInk()
      },
      Math.max(0, point.start + 740 - Date.now()),
    )
  } catch {
    clearInk()
  }
}

export async function reveal(mode: Mode): Promise<void> {
  try {
    const point: Passage | null = JSON.parse(sessionStorage.getItem(key) || 'null')
    sessionStorage.removeItem(key)
    if (!point || point.href !== location.href || Date.now() - point.start > 10000) return
    if (!point.reduced && !reduce.matches) {
      const animation = animate(point, mode === 'boring', Math.min(410, point.start + 740 - Date.now()), true)
      const incoming = layer
      await animation
      // A quick return may have started a different transition on this document.
      if (layer === incoming) clearInk()
    }
  } catch {
    // Storage and canvas can be unavailable in private browsing.
    clearInk()
  }
}
