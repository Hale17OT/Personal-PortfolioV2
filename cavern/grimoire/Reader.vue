<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { asset, bookEntries, destinationIds, hstack, profile, relicNames, studies } from '../content'
import { relicRoute, brewRoute, type Destination, type Route } from '../journey'
import { fit, imprint, paper } from './paper'
import { relicSvg } from '../relicDrawings'
import LetteredTitle from '../LetteredTitle.vue'
import type { Turn } from './turn'

const drawings = new Map([...destinationIds, hstack.id].map(id => [id, relicSvg(id)]))
const relicById = new Map(destinationIds.map((id, index) => [id, relicNames[index]]))
const studyById = new Map(studies.map(study => [study.id, study]))
const props = defineProps<{ page: string; paused: boolean; failed: boolean; settled: boolean }>()
const emit = defineEmits<{ navigate: [route: Route]; curl: [state?: Turn]; cue: []; close: [] }>()
const entries = [{ id: 'contents', name: 'Contents' } as const, ...bookEntries].map(entry => {
  const relic = entry.id as Destination
  const study = studyById.get(relic as (typeof studies)[number]['id'])
  const object = relicById.get(relic)
  const archive = entry.id === 'cv' || entry.id === 'experience'
  return {
    ...entry, study, object, archive, drawing: entry.id === hstack.id ? drawings.get(hstack.id) : drawings.get(relic),
    fetch: object ? relicRoute(relic) : undefined,
    pour: object ? brewRoute(relic) : undefined,
  }
})
const ids = entries.map(entry => entry.id) as string[]
const routeFor = (i: number): Route => (i ? (('grimoire/' + ids[i]) as Route) : 'grimoire')
const layout = ref(fit(document.documentElement.clientWidth, document.documentElement.clientHeight))
const count = computed(() => layout.value.count)
const start = computed(() => Math.floor(ids.indexOf(props.page) / count.value) * count.value)
const visible = (i: number) => props.failed || (i >= start.value && i < start.value + count.value)
const root = ref<HTMLElement>()
const turning = ref(false)
const cached = ref(false)
const surfaces = new Map<number, HTMLCanvasElement>()
let blankBack: HTMLCanvasElement | undefined
const pool: HTMLCanvasElement[] = []
function releaseFaces() {
  pool.push(...surfaces.values())
  surfaces.clear()
}
let revision = 0,
  frame = 0,
  scrollDelay = 0
let drag:
  | { id: number; x: number; y: number; last: number; time: number; speed: number; dir: number; p: number }
  | undefined
let leaf: Turn | undefined
let wheelTime = -Infinity
function cancel() {
  drag = undefined
  cancelAnimationFrame(frame)
  if (leaf) emit('curl')
  leaf = undefined
  frame = 0
  turning.value = false
}
async function cache() {
  cached.value = false
  const version = ++revision
  releaseFaces()
  if (props.paused || props.failed || !props.settled) return
  await nextTick()
  const pages = root.value?.querySelectorAll<HTMLElement>('.book-page')
  if (!pages) return
  const width = layout.value.single ? 384 : 768
  for (
    let i = Math.max(0, start.value - count.value);
    i < Math.min(ids.length, start.value + count.value * 2);
    i++
  ) {
    if (version !== revision) return
    const canvas = pool.pop() ?? document.createElement('canvas')
    canvas.width = width
    canvas.height = (width * 17) / 12
    try {
      await imprint(canvas, pages[i], count.value === 2 && i % 2 === 0)
    } catch {
      return
    }
    if (version === revision) surfaces.set(i, canvas)
  }
  if (version === revision) cached.value = true
}
function scrolled() {
  if (turning.value) return
  revision++
  cached.value = false
  releaseFaces()
  clearTimeout(scrollDelay)
  scrollDelay = window.setTimeout(cache, 110)
}
function resize() {
  cancel()
  layout.value = fit(document.documentElement.clientWidth, document.documentElement.clientHeight)
  void cache()
}
function focusPage(action = false) {
  const target = action && history.state?.action && document.getElementById(history.state.action)
  const heading = root.value?.querySelector<HTMLElement>('[data-id="' + props.page + '"] h2')
  const focus = target && !target.closest('[inert]') ? target : heading
  if (!props.failed && focus === heading) heading?.closest('section')?.scrollTo(0, 0)
  focus?.focus({ preventScroll: !props.failed })
  if (props.failed) focus?.scrollIntoView({ block: 'center' })
}
watch(
  () => [props.page, props.failed, props.settled, props.paused],
  async () => {
    cancel()
    await nextTick()
    focusPage(true)
    void cache()
  },
)
function allowed(dir: number) {
  const next = start.value + dir * count.value
  return !props.failed && props.settled && next >= 0 && next < ids.length
}
function prepare(dir: number, grab = 1, grabY = 0) {
  if (props.paused || !allowed(dir)) return
  const i = start.value
  const slots =
    count.value === 1
      ? [i + dir, i + dir, i, i + dir]
      : dir > 0
        ? [i, i + 3, i + 1, i + 2]
        : [i - 2, i + 1, i, i - 1]
  const current = surfaces.get(i)
  if (!current || !slots.every(n => n >= ids.length || surfaces.has(n))) return
  if (!blankBack || blankBack.width !== current.width) {
    blankBack = document.createElement('canvas')
    blankBack.width = current.width
    blankBack.height = current.height
    paper(blankBack, count.value === 1)
  }
  const faces = slots.map(n => surfaces.get(n) ?? blankBack!)
  if (count.value === 1) faces[3] = blankBack
  leaf = { faces, p: 0, direction: dir, tilt: 0, grab, grabY, retract: 0 }
  turning.value = true
}
function finish(dir: number, commit: boolean) {
  const next = start.value + dir * count.value
  function end() {
    cancel()
    if (commit && allowed(dir)) {
      emit('navigate', routeFor(next))
      if (!props.paused) emit('cue')
    }
  }
  if (!leaf) return end()
  const from = leaf.p,
    to = Number(commit),
    time = performance.now()
  function tick(now: number) {
    if (!leaf) return
    const t = Math.min(1, (now - time) / (130 + 380 * Math.abs(to - from)))
    const ease = t * t * (3 - 2 * t)
    leaf.p = from + (to - from) * ease
    leaf.retract = commit ? ease * ease : 0
    if (t === 1) return end()
    emit('curl', leaf)
    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
}
function step(dir: number) {
  if (frame || drag || !allowed(dir)) return
  prepare(dir)
  finish(dir, true)
}
let swiped = false
function guardClick(e: MouseEvent) {
  if (!swiped || !e.detail) return
  e.preventDefault()
  e.stopPropagation()
}
function touchMove(e: TouchEvent) {
  // A fast horizontal flick can otherwise consume the next tap as a fling stop.
  if (drag?.dir && e.touches.length === 1 && e.cancelable) e.preventDefault()
}
function down(e: PointerEvent) {
  if (e.isPrimary) swiped = false
  if (
    frame ||
    !props.settled ||
    props.failed ||
    !e.isPrimary ||
    e.button ||
    (e.target as Element).closest('.book-tools, .silk, .corner')
  )
    return
  drag = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    last: e.clientX,
    time: e.timeStamp,
    speed: 0,
    dir: 0,
    p: 0,
  }
}
function move(e: PointerEvent) {
  if (!drag || e.pointerId !== drag.id) return
  const dx = drag.x - e.clientX,
    dy = e.clientY - drag.y
  const { w, h, x, single } = layout.value
  if (!drag.dir) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return
    if (Math.abs(dx) <= Math.abs(dy)) return cancel()
    swiped = true
    const dir = Math.sign(dx)
    if (!allowed(dir)) return cancel()
    drag.dir = dir
    root.value?.setPointerCapture(e.pointerId)
    const grip = single ? (dir > 0 ? drag.x - x : x + w - drag.x) : dir * (drag.x - x - w)
    prepare(dir, Math.min(1, Math.max(0.06, grip / w)), (layout.value.y + h / 2 - drag.y) / w)
  }
  const dt = e.timeStamp - drag.time
  if (dt > 0) drag.speed = ((drag.last - e.clientX) * drag.dir) / dt
  drag.last = e.clientX
  drag.time = e.timeStamp
  drag.p = Math.max(0, Math.min(1, (dx * drag.dir) / (w * count.value)))
  if (leaf) {
    leaf.p = drag.p
    leaf.tilt = Math.min(0.13, Math.max(-0.13, dy / h))
    emit('curl', leaf)
  }
}
function up(e: PointerEvent) {
  if (!drag || drag.id !== e.pointerId) return
  const { dir, p, time, speed } = drag
  drag = undefined
  if (dir) finish(dir, p > 0.5 || (p > 0.025 && e.timeStamp - time < 105 && speed > 0.55))
}
function keys(e: KeyboardEvent) {
  if (e.metaKey || e.ctrlKey || e.altKey || props.failed) return
  if (e.key === 'Escape' && (drag || leaf)) {
    e.preventDefault()
    cancel()
  }
  if (['ArrowRight', 'ArrowLeft'].includes(e.key)) {
    e.preventDefault()
    step(e.key === 'ArrowRight' ? 1 : -1)
  }
}
function wheel(e: WheelEvent) {
  if (e.ctrlKey || props.failed) return
  const page = (e.target as Element).closest('.book-page')
  const vertical = Math.abs(e.deltaY) >= Math.abs(e.deltaX)
  if (
    vertical &&
    page &&
    (e.deltaY < 0 ? page.scrollTop > 1 : page.scrollTop + page.clientHeight < page.scrollHeight - 1)
  )
    return
  e.preventDefault()
  if (performance.now() - wheelTime < 580) return
  wheelTime = performance.now()
  step(Math.sign(vertical ? e.deltaY : e.deltaX))
}
function follow(e: MouseEvent, to: Route) {
  if (e.metaKey || e.altKey || e.ctrlKey || e.shiftKey) return
  e.preventDefault()
  cancel()
  if (!to.startsWith('grimoire') && e.currentTarget instanceof HTMLElement)
    e.currentTarget.focus({ preventScroll: true })
  emit('navigate', to)
  if (to.startsWith('grimoire')) nextTick(() => focusPage())
}
onMounted(() => {
  window.addEventListener('resize', resize)
  window.addEventListener('keydown', keys)
  nextTick(() => focusPage(true))
  void cache()
})
onBeforeUnmount(() => {
  revision++
  clearTimeout(scrollDelay)
  cancel()
  window.removeEventListener('resize', resize)
  window.removeEventListener('keydown', keys)
})
</script>

<template>
  <div
    ref="root"
    class="reader"
    :data-cached="cached"
    :class="{ plain: failed, single: layout.single, turning, short: !failed && layout.h < 620, unsettled: !settled && !failed }"
    @wheel.stop="wheel"
    @click.capture="guardClick"
    @touchmove="touchMove"
    @dragstart.prevent
    @pointerdown.stop="down"
    @pointermove.stop="move"
    @pointerup.stop="up"
    @lostpointercapture.self="drag && cancel()"
    @pointercancel="cancel"
  >
    <div class="book-tools">
      <strong>Grimoire</strong><slot /><button @click="emit('close')">Close book</button>
    </div>
    <div
      class="spread"
      :style="{ '--page': layout.w + 'px', width: layout.w * count + 'px', height: layout.h + 'px' }"
    >
      <section
        v-for="({ id, name, drawing, object, study, archive, fetch, pour }, i) in entries"
        :key="id"
        class="book-page"
        :data-id="id"
        :aria-label="name"
        :inert="!visible(i)"
        :style="{ left: (i % count) * layout.w + 'px' }"
        @scroll="scrolled"
      >
        <div>
          <figure v-if="drawing">
            <div v-html="drawing"></div>
            <figcaption>{{ id === hstack.id ? hstack.object : object }}</figcaption>
          </figure>
          <LetteredTitle tabindex="-1" :text="name" />
          <div v-if="!drawing" class="flourish" aria-hidden="true"></div>
          <ol v-if="id === 'contents'">
            <li v-for="(entry, j) in bookEntries" :key="entry.id">
              <a :href="'#' + routeFor(j + 1)" @click="follow($event, routeFor(j + 1))"
                >{{ entry.name }}<i></i><span>{{ j + 2 }}</span></a
              >
            </li>
          </ol>
          <template v-else-if="study">
            <p>{{ study.detail }}</p>
            <dl>
              <dt>Role</dt><dd>{{ study.role }}</dd>
              <template v-if="study.status"><dt>Status</dt><dd>{{ study.status }}</dd></template>
              <dt>Tools</dt><dd>{{ study.stack.join(', ') }}</dd>
            </dl>
          </template>
          <template v-else-if="id === hstack.id">
            <p>{{ hstack.detail }}</p>
            <dl>
              <dt>Role</dt><dd>{{ hstack.role }}</dd>
              <dt>Tools</dt><dd>{{ hstack.stack.join(', ') }}</dd>
            </dl>
            <a id="read-hstack" :href="'#' + relicRoute(hstack.id)" @click="follow($event, relicRoute(hstack.id))">Read the scroll</a>
          </template>
          <template v-else-if="id === 'cv'">
            <p>{{ profile.summary }}</p>
            <p><template v-if="!failed">{{ profile.availability }}<br /></template>{{ profile.based }}<br />Fluent English</p>
            <h3>Schooling</h3>
            <p v-for="entry in profile.education" :key="entry.school">{{ entry.degree }}<br />{{ entry.school }} · {{ entry.period }}</p>
            <h3>Certification</h3>
            <p v-for="entry in profile.credentials" :key="entry.id">{{ entry.title }}<br />{{ entry.year }} · ID {{ entry.id }}</p>
            <h3>Skills of the hand</h3>
            <dl v-for="group in profile.expertise" :key="group.title">
              <dt>{{ group.title }}</dt><dd>{{ group.items.join(', ') }}</dd>
            </dl>
            <a :href="asset('Hallelujah-Abdissa-CV.pdf')" download>Download CV</a>
          </template>
          <div v-else-if="id === 'experience'" class="book-experience">
            <section v-for="job in profile.experience" :key="job.org">
              <h3>{{ job.org }}</h3>
              <p>{{ job.role }}<br />{{ job.period }}</p>
              <ul><li v-for="bullet in job.bullets" :key="bullet">{{ bullet }}</li></ul>
            </section>
          </div>
          <template v-else-if="id === 'about'">
            <p>Hallelujah Abdissa<br />Software Engineer<br />{{ profile.based }}</p>
            <p>{{ profile.summary }}</p>
          </template>
          <template v-else>
            <p>{{ profile.availability }}</p>
            <address>
              <a href="mailto:haleabdissa17@gmail.com">haleabdissa17@gmail.com</a>
              <a href="https://github.com/Hale17OT">github.com/Hale17OT</a>
            </address>
          </template>
          <div v-if="fetch && pour && (study || failed)" class="entry-actions">
            <a :id="'fetch-' + id" :href="'#' + fetch" @click="follow($event, fetch)">Fetch the object</a>
            <a :id="'pour-' + id" :href="'#' + pour" @click="follow($event, pour)">Pour it</a>
          </div>
          <a v-if="id !== 'contents' && (archive || id === 'about' || id === 'contact')" :id="'read-' + id" :href="'#' + id" @click="follow($event, id)">Read the scroll</a>
          <footer>{{ i + 1 }}</footer>
        </div>
      </section>
      <div v-if="!failed && count === 2 && start + 1 === ids.length" class="book-page blank-page" aria-hidden="true"></div>
      <template v-if="!failed">
        <button class="silk" title="Contents" aria-label="Contents" @click="follow($event, 'grimoire')">
          <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
            <path d="M8 0q1 7 8 8-7 1-8 8-1-7-8-8 7-1 8-8z"/>
          </svg>
        </button>
        <button v-if="start > 0" class="corner previous" aria-label="Previous page" @click="step(-1)">
          <span>Previous</span>
        </button>
        <button v-if="start + count < ids.length" class="corner next" aria-label="Next page" @click="step(1)">
          <span>Next</span>
        </button>
      </template>
    </div>
  </div>
</template>
<style src="./reader.css"></style>
