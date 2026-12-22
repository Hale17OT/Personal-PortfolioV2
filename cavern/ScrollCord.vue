<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps<{ still: boolean }>()
const emit = defineEmits<{ close: [] }>()
const button = ref<HTMLButtonElement>()
const silk = ref<SVGSVGElement>()
const fringe = ref<SVGGElement>()
const hint = ref(false)
let paper: HTMLElement
let active = false
let hintTimer = 0
let frame = 0
let last = 0
let hover = false
let focus = false
let drag: { id: number; x: number; y: number; scale: number; moved: boolean } | undefined
let suppressClick = false
let winding: { start: number; pull: number; href: string } | undefined

function showHint() {
  if (drag || winding) return
  hint.value = true
  clearTimeout(hintTimer)
  hintTimer = window.setTimeout(hideHint, 1250)
}
function hideHint() {
  clearTimeout(hintTimer)
  hint.value = false
}

// Silk displacement is measured in the mockup's 60-unit coordinate system.
// The bead tracks the hand. The heavier fringe trails on a second spring.
let pull = 0, speed = 0, tilt = 0, swing = 0
function pose() {
  silk.value!.style.transform = 'translateY(' + pull / 190 * 100 + '%)'
  const fan = 1 + Math.min(.15, Math.abs(speed) * .00045 + Math.abs(swing) * .001)
  fringe.value!.setAttribute('transform', 'translate(30 112) rotate(' + tilt + ') scale(' + fan + ' 1) translate(-30 -112)')
}
function wake() {
  if (!active || props.still || frame) return
  last = performance.now()
  frame = requestAnimationFrame(step)
}
function step(now: number) {
  frame = 0
  const dt = Math.max(0, Math.min(.032, (now - last) / 1000))
  last = now
  let target = hover || focus ? -10 : 0
  if (winding) {
    const elapsed = Math.max(0, now - winding.start)
    if (elapsed >= 610) {
      finish()
      return
    }
    // A quick tug, then the growing cylinder takes up the sheet.
    target = elapsed < 104 ? Math.max(24, winding.pull) : 0
    const t = Math.max(0, (elapsed - 110) / 500)
    const wound = t * t * (3 - 2 * t)
    paper.style.setProperty('--wind', String(wound))
    // Draw the loose silk back behind the upper roll before the rolls meet.
    silk.value!.style.translate = '0 ' + (-108 * wound ** 2) + '%'
  }
  if (!drag) {
    speed += ((target - pull) * 600 - speed * 32) * dt
    pull += speed * dt
  }
  const lean = drag ? -3 : (hover || focus) && !winding ? 5 : 0
  swing += ((lean - tilt) * 200 - swing * 15 + speed * 6) * dt
  tilt += swing * dt
  const moving = (!drag && Math.abs(target - pull) + Math.abs(speed) > .05)
    || Math.abs(lean - tilt) + Math.abs(swing) > .05
  if (moving || winding) frame = requestAnimationFrame(step)
  else {
    if (!drag) pull = target
    tilt = lean
    speed = swing = 0
  }
  pose()
}
function attention(engaged: boolean, keyboard: boolean) {
  if (!active) return
  if (keyboard) focus = engaged
  else hover = engaged
  if (engaged) showHint()
  else if (!hover && !focus) hideHint()
  wake()
}
function press(e: PointerEvent) {
  if (!e.isPrimary || e.button !== 0) return
  suppressClick = false
  hideHint()
  button.value!.setPointerCapture(e.pointerId)
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, scale: 60 / silk.value!.getBoundingClientRect().width, moved: false }
  speed = 0
}
function move(e: PointerEvent) {
  if (!drag || e.pointerId !== drag.id) return
  const dy = e.clientY - drag.y
  drag.moved ||= Math.hypot(e.clientX - drag.x, dy) > 6
  if (!drag.moved || props.still || winding) return
  const next = 51 * Math.tanh(Math.max(0, dy) * drag.scale / 51)
  swing += (next - pull) * 5
  pull = next
  pose()
  wake()
}
function release(e: PointerEvent) {
  if (!drag || e.pointerId !== drag.id) return
  move(e)
  // A browser can omit the compatibility click after another touch drag.
  // Handle taps here and consume any following click from this same press.
  const tap = e.pointerType === 'touch' && !drag.moved
  suppressClick = drag.moved || tap
  const drawn = e.clientY - drag.y >= 32
  drag = undefined
  if (drawn || tap) close()
  else wake()
}
function cancel(e: PointerEvent) {
  if (drag?.id !== e.pointerId) return
  drag = undefined
  suppressClick = true
  wake()
}
function close(e?: MouseEvent) {
  if (e?.detail && suppressClick) return
  if (winding || props.still) return finish()
  hideHint()
  drag = undefined
  winding = { start: performance.now(), pull, href: location.href }
  paper.dataset.winding = ''
  wake()
}
function finish() {
  if (winding && winding.href !== location.href) return reset()
  if (!active) return
  active = false
  cancelAnimationFrame(frame)
  frame = 0
  emit('close')
}
function reset() {
  hideHint()
  cancelAnimationFrame(frame)
  frame = 0
  drag = winding = undefined
  pull = speed = tilt = swing = 0
  silk.value!.style.translate = ''
  pose()
  delete paper.dataset.winding
  paper.style.removeProperty('--wind')
}
function interrupt() {
  if (winding && active) reset()
}
watch(() => props.still, still => {
  if (still && winding) finish()
  else if (still) reset()
})
onMounted(() => {
  active = true
  paper = button.value!.parentElement!
  if (navigator.maxTouchPoints) showHint()
  // Back and alias hashes can retain the same canonical scroll.
  window.addEventListener('popstate', interrupt)
  window.addEventListener('hashchange', interrupt)
})
onBeforeUnmount(() => {
  // Detaching a focused button may dispatch blur after this hook.
  active = false
  window.removeEventListener('popstate', interrupt)
  window.removeEventListener('hashchange', interrupt)
  reset()
})
</script>

<template>
  <button ref="button" type="button" class="scroll-cord" aria-label="Close" :class="{ still }"
    @pointerenter="$event.pointerType !== 'touch' && attention(true, false)" @pointerleave="attention(false, false)"
    @focus="button?.matches(':focus-visible') && attention(true, true)" @blur="attention(false, true)"
    @pointerdown="press" @pointermove="move" @pointerup="release" @pointercancel="cancel" @lostpointercapture="cancel"
    @click.stop="close">
    <span class="cord-pin" aria-hidden="true">
      <svg ref="silk" viewBox="0 0 60 190" width="60" height="190">
        <defs>
          <linearGradient id="cord-silk">
            <stop stop-color="#5d1118"/><stop offset=".45" stop-color="#c23a3c"/><stop offset="1" stop-color="#560d15"/>
          </linearGradient>
          <linearGradient id="cord-brass">
            <stop stop-color="#7d5320"/><stop offset=".4" stop-color="#f6d58b"/><stop offset="1" stop-color="#7a4b1b"/>
          </linearGradient>
          <pattern id="cord-twist" width="6" height="7" patternUnits="userSpaceOnUse">
            <path d="M0 7 6 0" stroke="#4b0c12" stroke-width="1.6"/>
          </pattern>
          <path id="cord-strand" d="M30 -60Q32 -26 30 0C27 30 33 60 30 96" stroke-width="7" fill="none"/>
        </defs>
        <use href="#cord-strand" stroke="url(#cord-silk)"/>
        <use href="#cord-strand" stroke="url(#cord-twist)"/>
        <circle cx="30" cy="102" r="10" fill="url(#cord-brass)" stroke="#54320f"/>
        <g ref="fringe">
          <path d="M22 112h16l2 9H20z" fill="url(#cord-brass)" stroke="#54320f"/>
          <path d="M20 121C18 140 15 160 12 180q4 5 7 0 3 6 7 1 4 6 8 0 4 5 7 0 4 4 7-1C45 160 42 140 40 121z" fill="url(#cord-silk)"/>
          <path d="M24 123 19 178M28 123l-2 56M32 123l2 56M36 123l6 55" stroke="#4b0c12" stroke-width="1.2"/>
        </g>
      </svg>
    </span>
    <span v-if="hint" aria-hidden="true" class="relic-tag">Roll up</span>
  </button>
</template>
