<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps<{ active: boolean; waiting: boolean }>()
const emit = defineEmits<{ finished: [] }>()
const sheet = ref<HTMLElement>()
const nib = ref<HTMLElement>()
const approach = 340
const departure = 380
const lineLift = 190
type Line = { left: number; right: number; top: number; bottom: number; baseline: number; length: number }
let frame = 0
let resize: ResizeObserver | undefined
let lines: Line[] = []
let totalLength = 0
let featherHeight = 0

function measure() {
  const page = sheet.value
  if (!page || !props.active) return
  const bounds = page.getBoundingClientRect()
  if (!bounds.width || !bounds.height) return
  // Account for a parent transform during the scroll's entrance.
  const sx = page.offsetWidth / bounds.width
  const sy = page.offsetHeight / bounds.height
  featherHeight = nib.value?.firstElementChild?.clientHeight || 0
  lines = []
  for (const block of page.querySelectorAll('h2, h3, p, li')) {
    // Timeline list items contain their own independently measured blocks.
    if (block.matches('li') && block.querySelector('h3,p,li')) continue
    const range = document.createRange()
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      range.selectNodeContents(node)
      for (const rect of range.getClientRects()) {
        if (rect.width < 1) continue
        const left = (rect.left - bounds.left) * sx
        const right = (rect.right - bounds.left) * sx
        const top = (rect.top - bounds.top) * sy
        const bottom = (rect.bottom - bounds.top) * sy
        const baseline = bottom - rect.height * sy * .21
        const previous = lines[lines.length - 1]
        // A versal and the rest of its word overlap vertically but have different font boxes.
        const overlap = previous ? Math.min(previous.bottom, bottom) - Math.max(previous.top, top) : 0
        if (previous && overlap > 0.65 * Math.min(previous.bottom - previous.top, bottom - top)) {
          previous.left = Math.min(previous.left, left)
          previous.right = Math.max(previous.right, right)
          previous.top = Math.min(previous.top, top)
          previous.bottom = Math.max(previous.bottom, bottom)
          continue
        }
        const length = Math.sqrt(rect.height * sy / 20)
        lines.push({ left, right, top, bottom, baseline, length })
      }
    }
  }
  totalLength = 0
  for (const [index, line] of lines.entries()) {
    // Spend proportionally more time on display lettering and long lines.
    line.length *= line.right - line.left
    totalLength += line.length
    const next = lines[index + 1]
    if (next) line.bottom = next.top = (line.bottom + next.top) / 2
  }
}

function write() {
  cancelAnimationFrame(frame)
  const page = sheet.value
  const pen = nib.value
  page?.style.removeProperty('--written-area')
  if (!props.active || !page || !pen) return
  const body = page.closest<HTMLElement>('.scroll-body')
  measure()
  // Long pages stay skippable, and extra wrapping adds time for the quill to lift.
  const duration = Math.max(5500, Math.min(16000,
    approach + totalLength / .21 + (lines.length - 1) * lineLift + departure))
  const start = performance.now()
  const trace = (now: number) => {
    if (!props.active) return
    const elapsed = Math.max(0, now - start)
    if (elapsed >= duration) {
      emit('finished')
      return
    }
    frame = requestAnimationFrame(trace)
    if (!lines.length) return

    const writingTime = duration - approach - departure
    const liftTime = Math.min(lineLift, writingTime / lines.length / 2)
    const strokeTime = writingTime - (lines.length - 1) * liftTime
    const timeFor = (line: Line) => line.length / totalLength * strokeTime
    let remaining = Math.min(writingTime, Math.max(0, elapsed - approach))
    let index = 0
    while (index < lines.length - 1 && remaining >= timeFor(lines[index]) + liftTime) {
      remaining -= timeFor(lines[index]) + liftTime
      index++
    }
    const line = lines[index]
    const next = lines[index + 1]
    const stroke = Math.min(1, remaining / timeFor(line))
    const travel = stroke - .1 * Math.sin(2 * Math.PI * stroke)
    const lift = next ? Math.max(0, (remaining - timeFor(line)) / liftTime) : 0
    const arc = Math.sin(Math.PI * lift)
    const edge = line.left + (line.right - line.left) * travel
    const entering = Math.max(0, 1 - elapsed / approach)
    const leaving = Math.min(1, Math.max(0, (elapsed - duration + departure) / departure))
    const air = entering ** 2 + leaving ** 2
    const sweep = (1 - Math.cos(Math.PI * lift)) / 2
    const x = Math.min(page.offsetWidth, edge + ((next?.left ?? edge) - edge) * sweep + 28 * air)
    const y = line.baseline + ((next?.baseline ?? line.baseline) - line.baseline) * sweep
      - 14 * arc - 38 * air + .9 * Math.sin(elapsed * .054) * (1 - air)

    // Only clip the selectable ink. The pen is positioned on the outer paper
    // so that the feather can reach beyond the scrollable reading surface.
    const penX = page.offsetLeft + x
    const penY = page.offsetTop - (body?.scrollTop ?? 0) + y
    const visible = !body || (penY >= body.offsetTop - 2 && penY <= body.offsetTop + body.clientHeight)
    // Angle relative to the upright feather box in scroll.css. The gutter
    // accommodates the last 14 units between the nib and the right edge.
    const room = (page.offsetWidth - x) / (featherHeight || 1)
    const limit = Math.asin(Math.min(1, room)) * 180 / Math.PI
    const angle = Math.min(limit, 45 - 22 * x / page.offsetWidth + 3 * Math.sin(elapsed * .036) - 10 * arc)
    const reveal = stroke >= 1 ? '100%' : `${edge}px`
    page.style.setProperty('--written-area', elapsed >= duration - departure ? 'none'
      : `polygon(0 0,100% 0,100% ${line.top}px,${reveal} ${line.top}px,${reveal} ${line.bottom}px,0 ${line.bottom}px)`)
    pen.style.visibility = visible ? 'visible' : 'hidden'
    pen.style.opacity = String(1 - air)
    pen.style.transform = `translate3d(${penX}px, ${penY}px, 0) rotate(${angle}deg)`
  }
  frame = requestAnimationFrame(trace)
}

watch(() => props.active, write, { flush: 'post' })
onMounted(() => {
  resize = new ResizeObserver(measure)
  if (sheet.value) resize.observe(sheet.value)
  document.fonts.addEventListener('loadingdone', measure)
  write()
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  resize?.disconnect()
  document.fonts.removeEventListener('loadingdone', measure)
})
</script>

<template>
  <div ref="sheet" class="writing-sheet" :class="{ 'writing-sheet--waiting': waiting, 'writing-sheet--active': active }">
    <div class="ink-copy"><slot /></div>
    <span v-if="active" ref="nib" class="quill" aria-hidden="true"><i></i></span>
  </div>
</template>
