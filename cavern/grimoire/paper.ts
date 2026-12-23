import { loadLettering } from '../design/lettering'

export function fit(width: number, height: number) {
  const single = width < 850 && !(height < 510 && width >= Math.max(500, height * 1.35))
  const count = single ? 1 : 2
  const w = Math.min(
    (width - (single ? 38 : 90)) / count,
    ((height - Math.min(150, height * 0.21)) * 12) / 17,
    580,
  )
  return { single, count, w, h: (w * 17) / 12, x: (width - w * count) / 2, y: (height - (w * 17) / 12) / 2 }
}

// The lectern and the two reader layouts use fixed sizes. Keep at most
// both sides of each, never any of the page text or illustrations.
const blanks = new Map<string, HTMLCanvasElement>()
export function paper(canvas: HTMLCanvasElement, left: boolean) {
  const key = canvas.width + 'x' + canvas.height + left
  let blank = blanks.get(key)
  if (!blank) {
    blank = document.createElement('canvas')
    blank.width = canvas.width
    blank.height = canvas.height
    paintBlank(blank, left)
    if (blanks.size === 6) blanks.delete(blanks.keys().next().value!)
    blanks.set(key, blank)
  }
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(blank, 0, 0)
  return ctx
}

function paintBlank(canvas: HTMLCanvasElement, left: boolean) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!,
    w = canvas.width,
    h = canvas.height
  const wash = ctx.createRadialGradient(0.42 * w, 0.37 * h, w * 0.07, 0.45 * w, 0.44 * h, w * 0.94)
  wash.addColorStop(0, '#ffedc3')
  wash.addColorStop(0.67, '#efd09a')
  wash.addColorStop(1, '#bb8048')
  ctx.fillStyle = wash
  ctx.fillRect(0, 0, w, h)
  const grain = ctx.getImageData(0, 0, w, h)
  let seed = 342
  for (let i = 0; i < grain.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647
    const n = 17 * (seed / 2147483647 - 0.5)
    for (let k = 0; k < 3; k++) grain.data[i + k] += n
  }
  ctx.putImageData(grain, 0, 0)
  const shade = ctx.createLinearGradient(left ? w : 0, 0, left ? 0 : w, 0)
  for (const [offset, color] of [
    [0, '#491d0dc9'],
    [0.026, '#60361f66'],
    [0.09, '#92492012'],
    [0.22, '#fff1c800'],
    [0.88, '#8b481000'],
    [0.985, '#682a1030'],
    [1, '#522a1c8a'],
  ] as const)
    shade.addColorStop(offset, color)
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#85441d66'
  for (const y of [0.037, 0.962]) ctx.fillRect(0.065 * w, y * h, 0.87 * w, 1.4)
  return ctx
}

// Use the browser's actual line breaks, including the current native scroll offset.
export async function imprint(canvas: HTMLCanvasElement, el: HTMLElement, left: boolean) {
  if (!await loadLettering()) throw new Error('Cavern lettering failed to load')
  const svg = el.querySelector('svg')
  const image = new Image()
  if (svg) {
    const copy = svg.cloneNode(true) as SVGElement
    copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    copy.setAttribute('width', '420')
    copy.setAttribute('height', '390')
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(copy.outerHTML)
    await image.decode()
  }
  if (!el.isConnected || !el.offsetWidth) return false
  const ctx = paper(canvas, left)
  const box = el.getBoundingClientRect()
  ctx.save()
  ctx.scale(canvas.width / box.width, canvas.height / box.height)
  if (svg) {
    const r = svg.getBoundingClientRect()
    ctx.drawImage(image, r.x - box.x, r.y - box.y, r.width, r.height)
  }
  const nodes = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  const range = new Range()
  for (let node = nodes.nextNode(); node; node = nodes.nextNode()) {
    const text = node.textContent || '',
      parent = node.parentElement!
    if (!text.trim() || parent.closest('svg')) continue
    const style = getComputedStyle(parent)
    ctx.font = [style.fontStyle, '400', style.fontSize, style.fontFamily].join(' ')
    if ('letterSpacing' in ctx) ctx.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing
    ctx.fillStyle = style.color
    ctx.textBaseline = 'alphabetic'
    function ink(word: string, rect: DOMRect) {
      if (!rect.width) return
      const metrics = ctx.measureText(word)
      const baseline = Number.isFinite(metrics.fontBoundingBoxAscent)
        ? (rect.height + metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2
        : rect.height * .8
      ctx.save()
      ctx.translate(rect.left - box.x, rect.top - box.top + baseline)
      // Match the DOM advance even on engines without canvas tracking.
      if (metrics.width) ctx.scale(rect.width / metrics.width, 1)
      ctx.fillText(word, 0, 0)
      ctx.restore()
    }
    for (const match of text.matchAll(/\S+/g)) {
      const word = match[0]
      const start = match.index!
      range.setStart(node, start)
      range.setEnd(node, start + word.length)
      const rects = range.getClientRects()
      if (rects.length === 1) {
        ink(word, rects[0])
        continue
      }
      // An address or an identifier can wrap inside a word on a narrow leaf.
      for (let offset = 0; offset < word.length;) {
        const glyph = String.fromCodePoint(word.codePointAt(offset)!)
        range.setStart(node, start + offset)
        offset += glyph.length
        range.setEnd(node, start + offset)
        ink(glyph, range.getBoundingClientRect())
      }
    }
    if (parent.closest('.entry-actions')) {
      range.selectNodeContents(node)
      for (const r of range.getClientRects()) ctx.fillRect(r.left - box.left, r.bottom - box.top, r.width, 1.25)
    }
  }
  for (const dot of el.querySelectorAll('i')) {
    const r = dot.getBoundingClientRect()
    ctx.fillStyle = '#895d39'
    for (let x = r.left; x < r.right; x += 4) ctx.fillRect(x - box.left, r.top - box.top, 1.5, 1.5)
  }
  ctx.restore()
  return true
}
