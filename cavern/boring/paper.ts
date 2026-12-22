import { clamp, ease, arc } from './perform'

// Uncial Antiqua at 100 units/em. The readable name stays in the DOM;
// a fresh, darker impression follows these pen strokes over the dry one.
const strokes = [
  'M11 0L16 97M12 58Q58 -6 78 49Q84 81 48 103',
  'M145 41C90 5 75 104 130 87L146 36L154 96',
  'M172 4L176 96',
  'M204 5L207 97',
  'M232 60H275C251 -4 197 86 254 89L286 75',
  'M301 3L303 97',
  'M330 31Q321 120 369 77L374 29V98',
  'M401 26V92Q400 119 372 109',
  'M468 39C404 5 411 117 463 80L474 33L480 98',
  'M510 4V95M510 61Q548 5 552 51L555 96',
  'M3 203L37 119L73 204M13 176Q46 137 59 168',
  'M90 112L96 186Q150 227 143 161Q130 130 93 166',
  'M152 119L210 150Q156 129 162 178Q167 217 215 177L205 132',
  'M237 127V198',
  'M301 149Q224 136 286 173Q318 202 254 197',
  'M357 144Q281 139 345 175Q366 203 313 198',
  'M420 149Q355 117 374 191Q403 219 420 141L431 205',
]
export function sign() {
  const name = document.querySelector<HTMLElement>('.signature')!
  name.insertAdjacentHTML(
    'beforeend',
    `<svg width="0" height="0" aria-hidden="true"><mask id="writing" maskContentUnits="objectBoundingBox"><g transform="scale(${1 / 565} ${1 / 220})" fill="none" stroke="white" stroke-width="39" stroke-linecap="round">${strokes.map((d) => `<path d="${d}" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>`).join('')}</g></mask></svg>`,
  )
  const ink = [...name.querySelectorAll('path')]
  let done = false
  return (t: number) => {
    if (done) return
    name.classList.toggle('writing', t < 1)
    const progress = t * 18
    const i = Math.min(ink.length - 1, Math.floor(progress))
    for (let n = Math.max(0, i - 2); n <= i; n++)
      ink[n].style.strokeDashoffset = String(1 - clamp(progress - n))
    if (t > 0 && progress < 17) {
      const nib = ink[i].getPointAtLength(ink[i].getTotalLength() * (progress - i))
      name.style.setProperty('--nib-x', nib.x / 100 + 'em')
      name.style.setProperty('--nib-y', nib.y / 100 + 'em')
      name.style.setProperty('--pen', '1')
    } else name.style.setProperty('--pen', '0')
    done = t === 1
  }
}

// Build one Range per printed line while the disclosure has its real width.
// Highlighting the current line keeps selection and the accessibility tree intact.
function baselines(body: HTMLElement) {
  const rows = new Map<number, Range>()
  const top = body.getBoundingClientRect().top
  const words = document.createTreeWalker(body, NodeFilter.SHOW_TEXT)
  for (let text = words.nextNode(); text; text = words.nextNode()) {
    for (const match of text.textContent!.matchAll(/\S+/g)) {
      const word = document.createRange()
      word.setStart(text, match.index!)
      word.setEnd(text, match.index! + match[0].length)
      const y = Math.round(word.getBoundingClientRect().bottom - top)
      const row = rows.get(y)
      if (row) row.setEnd(text, word.endOffset)
      else rows.set(y, word)
    }
  }
  return [...rows]
}

export function papers(signal: AbortSignal, wake: () => void) {
  let staticPage = false
  const ink = typeof Highlight === 'function' && CSS.highlights ? new Highlight() : undefined
  if (ink) {
    CSS.highlights.set('wet-ink', ink)
    signal.addEventListener('abort', () => CSS.highlights.delete('wet-ink'), { once: true })
  }
  const folds = [...document.querySelectorAll('details')].map((entry) => {
    const summary = entry.querySelector('summary')!
    const cross = summary.querySelector<HTMLElement>('.cross')!
    const body = entry.lastElementChild as HTMLElement
    let lines: [number, Range][] = []
    let writing: Range | undefined
    let playing = false,
      opening = false,
      progress = 0
    summary.addEventListener(
      'click',
      (event) => {
        if (staticPage || event.defaultPrevented) return
        event.preventDefault()
        if (!playing) progress = entry.open ? 1 : 0
        opening = playing ? !opening : !entry.open
        playing = true
        entry.open = true
        if (ink) lines = baselines(body)
        body.style.overflow = 'clip'
        body.style.height = body.scrollHeight * ease(progress) + 'px'
        wake()
      },
      { signal },
    )
    return (dt: number) => {
      if (!playing) return false
      const rect = entry.getBoundingClientRect()
      const skip = staticPage || rect.bottom < 0 || rect.top > innerHeight
      progress = skip ? +opening : clamp(progress + ((opening ? 1 : -1) * dt) / 510)
      const f = ease(progress)
      const full = body.scrollHeight
      body.style.height = full * f + 'px'
      // As the paper unrolls the newly exposed baseline takes the fresh
      // blue ink. Never fade the notes or split text into inaccessible spans.
      const current = progress === +opening ? undefined : lines.find(([y]) => y >= full * f - 40)?.[1]
      if (current !== writing) {
        if (writing) ink?.delete(writing)
        if (current) ink?.add(current)
        writing = current
      }
      const row = parseFloat(getComputedStyle(body).lineHeight)
      body.style.backgroundPositionY = (Math.floor((full * f) / row) - 1) * row + 'px'
      cross.style.transform = 'rotate(' + (-90 + 90 * f) + 'deg)'
      cross.style.setProperty('--turn', 90 * (1 - f) + 'deg')
      if (progress === +opening) {
        playing = false
        lines = []
        entry.open = opening
        body.style.removeProperty('overflow')
        body.style.removeProperty('height')
        body.style.removeProperty('background-position-y')
        cross.style.removeProperty('transform')
        cross.style.removeProperty('--turn')
      }
      return playing
    }
  })
  const marks = [...document.querySelectorAll<HTMLElement>('.medal,.wax,.mark')].map((el) => {
    let t = 0
    return (dt: number, y: number) => {
      if (t === 1) return
      const rect = el.parentElement!.getBoundingClientRect()
      const badge = el.matches('.wax,.medal')
      if (
        !staticPage &&
        (rect.top > innerHeight || rect.top + 64 < 0 || (!badge && y < rect.top - 24 && t === 0))
      )
        return
      t = staticPage ? 1 : clamp(t + dt / 940)
      const amount = 1 - ease(t, 0, 0.68)
      const wobble = arc(t, 0.56, 1)
      el.style.transform = el.matches('.medal')
        ? `translateY(${-50 * amount}px) rotate(${amount * 88 - 19 * wobble}deg)`
        : el.matches('.wax')
          ? `translateY(${-24 * amount}px) scale(${1 + amount * 0.78 - 0.27 * arc(t, 0.45, 0.67) + wobble * 0.12}) rotate(${amount * -36}deg)`
          : el.matches('.tools')
            ? `rotate(${amount * -70}deg) scaleX(${1 - amount * 0.76})`
            : el.matches('.stars')
              ? `rotate(${amount * 180}deg) scale(${1 + 0.4 * wobble})`
              : `translate(${amount * 40}px,${-28 * arc(t, 0, 0.9)}px) rotate(${-amount * 25}deg)`
      el.style.opacity = String(badge ? 0.76 + 0.24 * ease(t, 0, 0.3) : ease(t, 0, 0.45))
      return t < 1
    }
  })
  return {
    tick(dt: number, y: number, still: boolean) {
      staticPage = still
      let moving = false
      for (const draw of folds) if (draw(dt)) moving = true
      for (const draw of marks) if (draw(dt, y)) moving = true
      return moving
    },
  }
}
