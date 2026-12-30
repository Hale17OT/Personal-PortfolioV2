<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { HERO, SOCIALS } from '../../src/data/content'
import { asset, hstack, destinationIds, profile, relicNames, studies } from '../content'
import { illuminate } from './lamp'
import { paused, reduced, lightweight, systemReduced, inventorySection, modeHref, switchMode } from '../mode'
import { prewarmOnIntent } from '../prewarm'
import { relicSvg } from '../relicDrawings'
import mouth from './mouth.svg?raw'
import Film from './Film.vue'
import '../design/type.css'
import './inventory.css'

const sections = ['Projects', 'Experience', 'Education', 'Expertise', 'Services', 'Contact']
const name = HERO.name
  .toLowerCase()
  .replace(/\b\w/g, (letter) => letter.toUpperCase())
  .split(' ')
const sentences = profile.intro.split(/(?<=\.)\s+/)
const email = 'mailto:' + HERO.email
const cv = asset(HERO.cvHref.slice(1))
const entries = [...studies, hstack]
const ending = mouth
  .replace('0 0 200 116', '-53 -6 306 127')
  .replace(
    '<g stroke="currentColor"',
    `<g stroke="currentColor" stroke-width="1.05" fill="none">
    <path d="M-50 97L-32 83 -22 81 -8 62 1 60 12 40 35 28 61 30M144 38L162 34 170 40 181 41 204 73 219 77 230 88 251 99" />
    <path d="M-36 94L-8 77 -2 66 11 65 17 52 32 38 42 36M-22 93L5 78 21 68 31 46 42 42M162 45L177 50 185 67 207 82 223 87 237 96M182 76L201 88 221 93M-47 100H-17M-6 100H22M178 100H230M233 101H247M-22 104H34M40 107H57M160 106H203M128 112H172M-4 109H26" />
    <path stroke-width=".65" d="M-17 82L-9 74M-12 81L-4 72M8 58L14 48M12 59L17 51M24 43L31 35M29 44L36 36M186 70L201 79M189 68L201 76M213 82L229 91M-37 90L-31 89M9 89l15 -13M6 94l16 -14M192 91l17 5M188 93l10 4"/>
    ${[-23, -13, 3, 15, 182, 193, 208, 215, 233].map((x, i) => `<g transform="translate(${x} 98) scale(${0.35 + (i % 3) * 0.27})"><path d="M0 0V-36M-5 -26L0 -34 5 -26M-8 -17L0 -29 8 -17M-10 -9L0 -23 10 -9M-12 -5L0 -17 12 -5" fill="var(--wash)"/></g>`).join('')}
    </g><g stroke="currentColor"`,
  )
  .replace(/coal|rock|cavity/g, (k) => 'home-' + k)
const art = Object.fromEntries(
  ([...destinationIds, hstack.id] as const).map((id) => [
    id,
    relicSvg(id, {
      ink: 'var(--art)',
      paper: 'var(--paper)',
      gold: 'var(--brass)',
      wash: 'var(--wash)',
    }),
  ]),
)
const header = ref<HTMLElement>()
const pinned = ref(false)
const target = ref('top')
// The cavern opens on the room, or on a project whose notes are open on screen.
const reading = ref('')
const film = ref('')
let lamp: ReturnType<typeof illuminate> | undefined
watch(paused, (value) => lamp?.settle(value))

function readPosition() {
  pinned.value = (header.value?.getBoundingClientRect().bottom ?? Infinity) <= 68
  const line = Math.min(innerHeight * 0.34, 230)
  const open = [...document.querySelectorAll('article details[open]')]
  const current = open.find((details) => {
    const box = details.getBoundingClientRect()
    return box.top <= line && box.bottom > line
  })
  const visible = current ?? open.find((details) => {
    const box = details.getBoundingClientRect()
    return box.top < innerHeight - 40 && box.bottom > 68
  })
  reading.value = visible?.parentElement?.id ?? ''
  if (current) {
    target.value = current.parentElement!.id
    return
  }
  if (scrollY < 2 && location.hash !== '#projects') {
    target.value = 'top'
    return
  }
  const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 2
  const project = [...document.querySelectorAll('article')].find((el) => {
    const rect = el.getBoundingClientRect()
    return rect.top <= line && rect.bottom > line
  })
  if (project && !atEnd) {
    target.value = project.id
    return
  }
  const last = [...document.querySelectorAll('main section')]
    .reverse()
    .find((section) => section.getBoundingClientRect().top <= line || atEnd)
  target.value = last?.id ?? 'top'
}

function followHash() {
  const id = inventorySection(location.hash)
  const section = document.getElementById(id)
  if (!section) return
  const entry = section.querySelector<HTMLDetailsElement>(':scope:is(article) > details')
  if (entry) entry.open = true
  if (id === 'top') window.scrollTo(0, 0)
  else section.scrollIntoView()
  readPosition()
  target.value = id
  if (entry) reading.value = id
}

function toggle(event: Event, id: string) {
  const entry = event.currentTarget as HTMLDetailsElement
  if (printing || entry.open === restored.get(entry)) return
  if (!entry.open && film.value === id) film.value = ''
  if (entry.open) {
    target.value = reading.value = id
    if (inventorySection(location.hash) !== id) history.replaceState(history.state, '', '#' + id)
  } else {
    readPosition()
    if (inventorySection(location.hash) === id) {
      const section = target.value === 'top' || target.value === id ? 'projects' : target.value
      history.replaceState(history.state, '', '#' + section)
    }
  }
}

function enter(event: MouseEvent) {
  prewarmOnIntent()
  if (event.button || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  event.preventDefault()
  const link = event.currentTarget as HTMLAnchorElement
  // Chrome automation and some browsers evict the document from bfcache.
  // Remember the actual reading position, even if the last hash is elsewhere.
  const expanded = [...document.querySelectorAll('details')].map((entry) => entry.open)
  history.replaceState(
    { ...history.state, inventory: { expanded, y: scrollY, ending: link.classList.contains('ending') } },
    '',
  )
  link.href = modeHref('cavern', reading.value)
  lamp?.suspend(true)
  void switchMode('cavern', link).finally(() => lamp?.suspend(false))
}

let printing = false
const restored = new Map<HTMLDetailsElement, boolean>()
function beforePrint() {
  printing = true
  lamp?.settle(true)
  document.querySelectorAll('details').forEach((entry) => {
    restored.set(entry, entry.open)
    entry.open = true
  })
}
function afterPrint() {
  restored.forEach((open, entry) => {
    entry.open = open
  })
  printing = false
  lamp?.settle(paused.value)
  window.setTimeout(() => restored.clear(), 0)
}

function restoreFocus(ending: boolean) {
  document.querySelector<HTMLAnchorElement>(ending ? '.ending' : '.mouth')?.focus({ preventScroll: true })
}
function returned(event: PageTransitionEvent) {
  if (event.persisted && history.state?.inventory) {
    lamp?.suspend(false)
    restoreFocus(history.state.inventory.ending)
  }
}
onMounted(() => {
  window.addEventListener('pageshow', returned)
  const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming
  const saved = navigation?.type === 'back_forward' && history.state?.inventory
  if (saved) {
    document.querySelectorAll('details').forEach((entry, i) => {
      entry.open = Boolean(saved.expanded[i])
      restored.set(entry, entry.open)
    })
    window.scrollTo(0, saved.y)
    readPosition()
    void document.fonts.ready.then(() => {
      window.scrollTo(0, saved.y)
      readPosition()
      restoreFocus(saved.ending)
      restored.clear()
    })
  } else if (location.hash) {
    followHash()
    const hash = location.hash
    const position = scrollY
    void document.fonts.ready.then(() => {
      if (hash === location.hash && Math.abs(scrollY - position) < 60) followHash()
    })
  }
  window.addEventListener('hashchange', followHash)
  lamp = illuminate(readPosition)
  lamp.settle(paused.value)
  window.addEventListener('beforeprint', beforePrint)
  window.addEventListener('afterprint', afterPrint)
})
onBeforeUnmount(() => {
  window.removeEventListener('pageshow', returned)
  lamp?.destroy()
  window.removeEventListener('hashchange', followHash)
  window.removeEventListener('beforeprint', beforePrint)
  window.removeEventListener('afterprint', afterPrint)
})
</script>

<template>
  <div class="sky" aria-hidden="true"></div>
  <div class="spill" aria-hidden="true"><div class="warmth"></div></div>
  <div class="spark-trail" aria-hidden="true"><i v-for="i in 7" :key="i"></i></div>
  <div class="ember" aria-hidden="true"></div>
  <div class="masthead">
    <header id="top" ref="header">
      <h1 id="about" :aria-label="name.join(' ')">
        <span class="signature" :data-ink="name.join('\n')">{{ name[0] }}<br />{{ name[1] }}</span>
      </h1>
      <p class="role">{{ HERO.role }}<span>{{ HERO.focus }}</span></p>
      <div class="intro">
        <p v-for="sentence in sentences" :key="sentence">{{ sentence }}</p>
      </div>
      <p class="location">{{ profile.based }}</p>
      <div class="lead">
        <a :href="email">{{ HERO.email }}</a>
        <a download :href="cv" aria-label="Download CV"
          ><span>Download</span> CV
          <svg aria-hidden="true" width="17" height="17" viewBox="0 0 20 20">
            <path
              d="M10 1V13M5 8L10 13 15 8M2 13V17H18V13"
              stroke="currentColor"
              stroke-width="1.75"
              fill="none"
            />
          </svg>
        </a>
      </div>
      <nav aria-label="Sections">
        <a v-for="title in sections" :key="title" :href="'#' + title.toLowerCase()">{{ title }}</a>
      </nav>
      <div class="travel" :class="{ pinned }">
        <a data-lamp class="mouth" :href="modeHref('cavern', reading)" @click="enter"
          @pointerenter="prewarmOnIntent" @focus="prewarmOnIntent" @pointerdown="prewarmOnIntent">
          <span v-html="mouth"></span><span>Enter the cavern</span>
        </a>
        <button
          class="still"
          role="switch"
          :aria-checked="paused"
          :disabled="systemReduced || lightweight"
          @click="reduced = !reduced"
        >
          Still the drawings
        </button>
        <a :href="email">Email</a><a download :href="cv">CV</a>
      </div>
    </header>
  </div>
  <main>
    <div class="thread" aria-hidden="true"></div>
    <div class="thread wet" aria-hidden="true"></div>
    <section id="projects">
      <h2>Project inventory</h2>
      <p class="filing">
        Each project is filed under its object in the cavern. <span>All eight accounted for.</span>
      </p>
      <article v-for="(study, i) in entries" :id="study.id" :key="study.id">
        <details @toggle="toggle($event, study.id)">
          <summary>
            <span class="specimen">
              <span v-html="art[study.id]"></span>
              <span class="caption">{{ study.id === hstack.id ? hstack.object : relicNames[i] }}</span>
            </span>
            <h3 class="item" :aria-labelledby="study.id + '-name'">
              <span :id="study.id + '-name'">{{ study.name }}</span>
              <span class="description">{{ study.detail }}</span>
            </h3>
            <span class="cross" aria-hidden="true"></span>
          </summary>
          <div class="notes">
            <strong
              >{{ study.role
              }}{{ 'status' in study && study.status ? ', ' + study.status.toLowerCase() : '' }}</strong
            >
            <h4>Problem</h4>
            <p>{{ study.problem }}</p>
            <h4>Decisions</h4>
            <ul>
              <li v-for="decision in study.decisions" :key="decision">{{ decision }}</li>
            </ul>
            <h4>Delivery</h4>
            <p>{{ study.delivery }}</p>
            <h4>Stack</h4>
            <p>{{ study.stack.join(', ') }}</p>
            <div class="links">
              <a v-if="study.href" :href="study.href">{{
                study.id === 'movn' ? 'Visit Movn' : 'Source on GitHub'
              }}</a>
              <button
                v-if="'recording' in study"
                :aria-expanded="film === study.id"
                @click="film = film === study.id ? '' : study.id"
              >
                {{ film === study.id ? 'Hide' : 'Watch' }}
                {{ study.recording ? 'screen recording' : 'animated overview' }} (silent)
              </button>
              <a :href="'#' + study.id">Permalink</a>
            </div>
            <Film v-if="'recording' in study && film === study.id" :study="study" />
          </div>
        </details>
      </article>
    </section>

    <section id="experience" class="chapter">
      <figure tabindex="0" role="button" aria-label="Swing guild tokens">
        <span v-html="art.experience"></span>
        <figcaption>{{ relicNames[8] }}</figcaption>
      </figure>
      <div>
        <h2>Experience</h2>
        <div v-for="(job, i) in profile.experience" :key="job.org" class="job">
          <i class="medal" aria-hidden="true">{{ ['I', 'II', 'III', 'IV'][i] }}</i>
          <h3>{{ job.org }}</h3>
          <strong>{{ job.role }}</strong
          ><span>{{ job.period }}</span>
          <p>{{ job.summary }}</p>
          <ul>
            <li v-for="bullet in job.bullets" :key="bullet">{{ bullet }}</li>
          </ul>
        </div>
      </div>
    </section>
    <section id="education" class="chapter">
      <figure id="cv" tabindex="0" role="button" aria-label="Open the wax-sealed folio">
        <span v-html="art.cv"></span>
        <figcaption>{{ relicNames[7] }}</figcaption>
      </figure>
      <div>
        <h2>Education</h2>
        <div v-for="item in profile.education" :key="item.degree" class="job">
          <h3>{{ item.degree }}</h3>
          <strong>{{ item.school }}</strong
          ><span>{{ item.period }}</span>
          <p>{{ item.note }}</p>
        </div>
        <div class="job" v-for="credential in profile.credentials" :key="credential.id">
          <i class="wax" aria-hidden="true"
            ><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6">
              <circle cx="16" cy="16" r="13" />
              <path d="M7 16L13 22 25 10M11 6l1 2M21 25l1 2M26 19l2 1M5 11l2 1" /></svg
          ></i>
          <h3>
            {{ credential.title.replace(/\s*\(PL-200\)$/, '') }}
            <span class="exam">{{ credential.title.match(/\(PL-200\)$/)?.[0] }}</span>
          </h3>
          <p>{{ credential.year }} · ID {{ credential.id }}</p>
        </div>
        <h3>Languages</h3>
        <p>{{ profile.languages.map((l) => l.name + ' (' + l.level.toLowerCase() + ')').join(', ') }}</p>
        <a :href="cv" download>Download CV</a>
      </div>
    </section>
    <section id="expertise" class="chapter">
      <div>
        <h2>
          Expertise
          <svg class="mark tools" aria-hidden="true" viewBox="0 0 48 48">
            <path d="M24 8L9 43 19 30M24 8L39 43 29 30M7 27Q24 34 41 27" />
            <circle cx="24" cy="8" r="5" />
          </svg>
        </h2>
        <details v-for="group in profile.expertise" :key="group.title">
          <summary>
            <h3>{{ group.title }}</h3>
            <span class="cross" aria-hidden="true"></span>
          </summary>
          <ul>
            <li v-for="item in group.items" :key="item">{{ item }}</li>
          </ul>
        </details>
      </div>
    </section>
    <section id="services" class="chapter">
      <div>
        <h2>
          Services
          <svg class="mark stars" aria-hidden="true" viewBox="0 0 48 48">
            <path d="M24 2L28 19 44 24 28 28 24 45 20 28 4 24 20 19Z M37 5V15 M32 10H42 M10 35V43 M6 39H14" />
          </svg>
        </h2>
        <div v-for="service in profile.services" :key="service.title" class="service">
          <h3>{{ service.title }}</h3>
          <p>{{ service.description }}</p>
        </div>
      </div>
    </section>
    <section id="contact" class="chapter">
      <div>
        <h2>
          Contact
          <svg class="mark letter" aria-hidden="true" viewBox="0 0 48 48">
            <path d="M3 14H45V42H3Z M3 14L24 3 45 14 24 30Z M3 42L19 26M45 42L29 26" />
          </svg>
        </h2>
        <p>{{ profile.based }}</p>
        <div class="links">
          <a :href="email">{{ HERO.email }}</a>
          <a v-for="(social, i) in SOCIALS.slice(0, 3)" :key="social.href" :href="social.href">{{
            ['GitHub', 'X', 'Instagram'][i]
          }}</a>
        </div>
      </div>
    </section>
  </main>
  <footer>
    <a class="ending" data-lamp :href="modeHref('cavern', reading)" @click="enter"
      @pointerenter="prewarmOnIntent" @focus="prewarmOnIntent" @pointerdown="prewarmOnIntent">
      <span v-html="ending"></span>Enter the cavern
    </a>
    <a href="#top">Back to top</a>
  </footer>
</template>
