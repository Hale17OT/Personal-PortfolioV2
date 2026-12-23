<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { asset, bookEntries, destinationIds, hstack, profile, relicNames, studies } from '../content'
import { relicRoute, brewRoute, type Destination, type Route } from '../journey'
import { yieldTask } from '../yieldTask'
import { fit, imprint, paper } from './paper'
import { relicSvg } from '../relicDrawings'
import LetteredTitle from '../LetteredTitle.vue'
import type { Turn } from './turn'

const drawings = new Map([...destinationIds, hstack.id].map(id => [id, relicSvg(id)]))
const relicById = new Map(destinationIds.map((id, index) => [id, relicNames[index]]))
const studyById = new Map(studies.map(study => [study.id, study]))
const props = defineProps<{ page: string; paused: boolean; failed: boolean; settled: boolean }>()
const emit = defineEmits<{ navigate: [route: Route]; curl: [state?: Turn]; dragPage: [active: boolean]; cue: []; close: [] }>()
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
const surfaces = new Map<number, { canvas: HTMLCanvasElement; scrollTop: number }>()
let blankBack: HTMLCanvasElement | undefined
const pool: HTMLCanvasElement[] = []
function releaseFace(index: number) {
  const surface = surfaces.get(index)
  if (!surface) return
  pool.push(surface.canvas)
  surfaces.delete(index)
}
let revision = 0,
  frame = 0,
  scrollDelay = 0
let caching = false
let pending = 0
let turnDelay = 0
// Give a healthy cache time to paint several faces on a slower device.
const faceWait = 1200
let drag:
  | { id: number; x: number; y: number; last: number; time: number; speed: number; dir: number; p: number }
  | undefined
let leaf: Turn | undefined
let wheelTime = -Infinity
function clearPending() {
  clearTimeout(turnDelay)
  turnDelay = 0
  pending = 0
}
function cancel() {
  clearPending()
  if (drag?.dir) emit('dragPage', false)
  drag = undefined
  cancelAnimationFrame(frame)
  if (leaf) emit('curl')
  leaf = undefined
  frame = 0
  turning.value = false
}
async function cache() {
  clearTimeout(scrollDelay)
  scrollDelay = 0
  cached.value = false
  const version = ++revision
  caching = false
  try {
    if (props.paused || props.failed || !props.settled) return
    caching = true
    await nextTick()
    if (version !== revision) return
    const pages = root.value?.querySelectorAll<HTMLElement>('.book-page')
    if (!pages) return
    const width = layout.value.single ? 384 : 768
    const first = Math.max(0, start.value - count.value)
    const end = Math.min(ids.length, start.value + count.value * 2)
    for (const i of surfaces.keys()) {
      if (i < first || i >= end || surfaces.get(i)?.scrollTop !== pages[i].scrollTop) releaseFace(i)
    }
    for (let i = first; i < end; i++) {
      if (surfaces.has(i)) continue
      await yieldTask()
      if (version !== revision) return
      const canvas = pool.pop() ?? document.createElement('canvas')
      canvas.width = width
      canvas.height = (width * 17) / 12
      try {
        const painted = await imprint(canvas, pages[i], count.value === 2 && i % 2 === 0)
        if (version !== revision || !painted) return
        surfaces.set(i, { canvas, scrollTop: pages[i].scrollTop })
      } finally {
        if (surfaces.get(i)?.canvas !== canvas) pool.push(canvas)
      }
      if (pending && prepare(pending)) finish(pending, true)
    }
    if (pending && prepare(pending)) finish(pending, true)
    cached.value = true
  } catch {
    // The DOM pages are still readable if their canvas faces cannot be painted.
  } finally {
    if (version === revision) {
      caching = false
      // A scheduled repaint after scrolling will finish the turn with its curl.
      if (pending && !scrollDelay) finish(pending, true)
    }
  }
}
function invalidateCache() {
  revision++
  caching = false
  cached.value = false
  for (const i of surfaces.keys()) releaseFace(i)
}
// A gliding page repaints its face, but must not drop a turn already asked for.
function scrolled(event: Event) {
  if (turning.value) return
  const page = event.currentTarget as HTMLElement
  const index = ids.indexOf(page.dataset.id!)
  if (surfaces.get(index)?.scrollTop === page.scrollTop) return
  releaseFace(index)
  cached.value = false
  clearTimeout(scrollDelay)
  scrollDelay = window.setTimeout(cache, 110)
}
function resize() {
  cancel()
  invalidateCache()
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
  () => [props.page, props.failed, props.settled, props.paused] as const,
  ([, failed, settled, paused], [, wasFailed]) => {
    cancel()
    clearTimeout(scrollDelay)
    scrollDelay = 0
    if (failed !== wasFailed || failed || paused || !settled) invalidateCache()
    const version = ++revision
    void nextTick(() => {
      if (version !== revision) return
      focusPage(true)
      void cache()
    })
  },
)
function allowed(dir: number) {
  const next = start.value + dir * count.value
  return !props.failed && props.settled && next >= 0 && next < ids.length
}
function prepare(dir: number, grab = 1, grabY = 0) {
  if (props.paused || !allowed(dir)) return false
  const i = start.value
  const slots =
    count.value === 1
      ? [i + dir, i + dir, i, i + dir]
      : dir > 0
        ? [i, i + 3, i + 1, i + 2]
        : [i - 2, i + 1, i, i - 1]
  const pages = root.value?.querySelectorAll<HTMLElement>('.book-page')
  const faces = slots.map(n => {
    const surface = surfaces.get(n)
    return surface && surface.scrollTop === pages?.[n]?.scrollTop ? surface.canvas : undefined
  })
  if (!faces.every((face, j) => face || slots[j] >= ids.length)) return false
  const current = count.value === 1 ? faces[2]! : faces[dir > 0 ? 0 : 2]!
  if (!blankBack || blankBack.width !== current.width) {
    const back = document.createElement('canvas')
    back.width = current.width
    back.height = current.height
    try {
      paper(back, count.value === 1)
    } catch {
      return false
    }
    blankBack = back
  }
  if (count.value === 1) faces[3] = blankBack
  leaf = { faces: faces.map(face => face ?? blankBack!), p: 0, direction: dir, tilt: 0, grab, grabY, retract: 0 }
  turning.value = true
  return true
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
  clearPending()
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
  if (frame || drag || pending || !allowed(dir)) return
  if (props.paused || prepare(dir)) finish(dir, true)
  else {
    pending = dir
    turnDelay = window.setTimeout(() => {
      if (pending) finish(pending, true)
    }, faceWait)
    if (!caching && !scrollDelay) void cache()
  }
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
    frame || pending ||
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
    emit('dragPage', true)
    root.value?.setPointerCapture(e.pointerId)
  }
  if (!leaf) {
    const grip = single ? (drag.dir > 0 ? drag.x - x : x + w - drag.x) : drag.dir * (drag.x - x - w)
    prepare(drag.dir, Math.min(1, Math.max(0.06, grip / w)), (layout.value.y + h / 2 - drag.y) / w)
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
  if (dir) {
    emit('dragPage', false)
    const commit = p > 0.5 || (p > 0.025 && e.timeStamp - time < 105 && speed > 0.55)
    if (leaf) finish(dir, commit)
    else if (commit) step(dir)
  }
}
function keys(e: KeyboardEvent) {
  if (e.metaKey || e.ctrlKey || e.altKey || props.failed) return
  if (e.key === 'Escape' && (drag || leaf || pending)) {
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
  window.addEventListener('pagehide', cancel)
  nextTick(() => focusPage(true))
  void cache()
})
onBeforeUnmount(() => {
  revision++
  clearTimeout(scrollDelay)
  cancel()
  window.removeEventListener('resize', resize)
  window.removeEventListener('keydown', keys)
  window.removeEventListener('pagehide', cancel)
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
