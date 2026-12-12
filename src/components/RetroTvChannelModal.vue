<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { ComponentPublicInstance } from 'vue';
import {
  HERO,
  PROFILE,
  PROJECTS,
  SOCIALS,
  type Project,
  type SelectedWorkNote,
} from '../data/content';
import { useSound } from '../composables/useSound';

const props = defineProps<{
  channel: number;
  open: boolean;
  section?: string | null;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'switch-channel', ch: number): void;
  (e: 'open-project', id: string): void;
}>();

const { playDialClick } = useSound();

interface ProgrammaticScrollLock {
  id: string;
  targetTop: number;
  minDistToTarget: number;
}

const modalRef = ref<HTMLElement | null>(null);
const scrollRef = ref<HTMLElement | null>(null);
const closeButtonRef = ref<HTMLButtonElement | null>(null);
const activeSection = ref('profile');
let programmaticScroll: ProgrammaticScrollLock | null = null;

const sectionEls: Record<string, HTMLElement | null> = {};

const sections = [
  { id: 'profile', num: '01', label: 'Profile' },
  { id: 'expertise', num: '02', label: 'Expertise' },
  { id: 'work', num: '03', label: 'Selected Work' },
  { id: 'approach', num: '04', label: 'Approach' },
  { id: 'background', num: '05', label: 'Background' },
  { id: 'services', num: '06', label: 'Services' },
  { id: 'philosophy', num: '07', label: 'Philosophy' },
];

const sectionHashes: Record<string, string> = {
  profile: 'profile',
  expertise: 'expertise',
  work: 'work',
  approach: 'approach',
  background: 'background',
  services: 'services',
  philosophy: 'philosophy',
};

const selectedWork = computed(() =>
  PROFILE.selectedWork
    .map((note: SelectedWorkNote) => {
      const project = PROJECTS.find((p) => p.id === note.projectId);
      return project ? { note, project } : null;
    })
    .filter((entry): entry is { note: SelectedWorkNote; project: Project } => entry !== null)
);

const secondaryProjects = computed(() =>
  PROJECTS.filter((p) => p.id === 'folder-icon-generator' || p.id === 'power-canvas')
);

const emailLink = computed(() => `mailto:${HERO.email}`);
const cvLink = computed(() => HERO.cvHref);
const github = computed(() => SOCIALS.find((s) => s.href.includes('github')));

function setSectionEl(id: string, el: Element | ComponentPublicInstance | null) {
  sectionEls[id] = el instanceof HTMLElement ? el : null;
}

function focusFirst() {
  closeButtonRef.value?.focus({ preventScroll: true });
}

function close() {
  emit('close');
}

function handleBackdrop(event: MouseEvent) {
  if (event.target === event.currentTarget) close();
}

function clearPinnedSection() {
  programmaticScroll = null;
}

function scrollToSection(id: string, behaviorOverride?: ScrollBehavior) {
  activeSection.value = id;

  const scroller = scrollRef.value;
  const target = sectionEls[id];
  if (!scroller || !target) {
    programmaticScroll = null;
    return;
  }

  const rawTop =
    target.getBoundingClientRect().top -
    scroller.getBoundingClientRect().top +
    scroller.scrollTop -
    16;
  const maxScrollTop = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
  const clampedTop = Math.max(0, Math.min(rawTop, maxScrollTop));
  const behavior =
    behaviorOverride ??
    (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

  programmaticScroll = {
    id,
    targetTop: clampedTop,
    minDistToTarget: Math.abs(scroller.scrollTop - clampedTop),
  };

  scroller.scrollTo({
    top: clampedTop,
    behavior,
  });
}

function onScroll() {
  const scroller = scrollRef.value;
  if (!scroller) return;

  if (programmaticScroll) {
    const dist = Math.abs(scroller.scrollTop - programmaticScroll.targetTop);
    if (dist <= programmaticScroll.minDistToTarget + 2) {
      programmaticScroll.minDistToTarget = Math.min(programmaticScroll.minDistToTarget, dist);
      if (activeSection.value !== programmaticScroll.id) {
        activeSection.value = programmaticScroll.id;
      }
      return;
    }
    programmaticScroll = null;
  }

  const maxScrollTop = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
  if (maxScrollTop > 0 && scroller.scrollTop >= maxScrollTop - 4) {
    const scrollerRect = scroller.getBoundingClientRect();
    const bottomThreshold = scrollerRect.top + scroller.clientHeight * 0.65;
    let bottomCurrent = sections[0].id;
    for (const section of sections) {
      const el = sectionEls[section.id];
      if (el && el.getBoundingClientRect().top <= bottomThreshold) {
        bottomCurrent = section.id;
      }
    }
    if (bottomCurrent !== activeSection.value) {
      activeSection.value = bottomCurrent;
    }
    return;
  }

  const threshold = scroller.getBoundingClientRect().top + 150;
  let current = sections[0].id;
  for (const section of sections) {
    const el = sectionEls[section.id];
    if (el && el.getBoundingClientRect().top <= threshold) current = section.id;
  }
  if (current !== activeSection.value) activeSection.value = current;
}

function tuneTo(project: Project) {
  const index = PROJECTS.findIndex((p) => p.id === project.id);
  if (index < 0) return;
  playDialClick();
  emit('switch-channel', index + 1);
  emit('close');
}

function openCaseStudy(project: Project) {
  playDialClick();
  emit('open-project', project.id);
}

function getFocusable(): HTMLElement[] {
  const root = modalRef.value;
  if (!root) return [];
  return Array.from(
    root.querySelectorAll<HTMLElement>(
      'button, a[href], [tabindex="0"], input, select, textarea'
    )
  ).filter((el) => !el.hasAttribute('disabled') && el.getAttribute('aria-hidden') !== 'true' && el.offsetParent !== null);
}

const MANUAL_SCROLL_KEYS = new Set([
  'ArrowDown',
  'ArrowUp',
  'PageDown',
  'PageUp',
  'Home',
  'End',
  'Tab',
]);

function onKeyDown(event: KeyboardEvent) {
  if (!props.open) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    close();
    return;
  }
  if (MANUAL_SCROLL_KEYS.has(event.key)) {
    clearPinnedSection();
  }
  if (event.key !== 'Tab') return;

  const focusable = getFocusable();
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  const active = document.activeElement as HTMLElement | null;

  if (event.shiftKey && (active === first || !modalRef.value?.contains(active))) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}

async function applyOpenState(open: boolean) {
  if (open) {
    const target = sectionHashes[props.section || 'profile'] || 'profile';
    activeSection.value = target;
    programmaticScroll = null;

    await nextTick();
    if (target !== 'profile') {
      requestAnimationFrame(() => scrollToSection(target, 'auto'));
    } else {
      scrollRef.value?.scrollTo({ top: 0, behavior: 'auto' });
    }
    requestAnimationFrame(focusFirst);
  } else {
    programmaticScroll = null;
  }
}

watch(
  () => props.open,
  (open) => {
    void applyOpenState(open);
  },
  { immediate: true }
);

watch(
  () => props.section,
  (section) => {
    if (!props.open) return;
    const target = sectionHashes[section || 'profile'] || 'profile';
    activeSection.value = target;
    nextTick(() => scrollToSection(target));
  }
);

onMounted(() => {
  window.addEventListener('keydown', onKeyDown);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeyDown);
  programmaticScroll = null;
});
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="about-backdrop" @mousedown="handleBackdrop">
      <section
        ref="modalRef"
        class="about-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="about-dialog-title"
        tabindex="-1"
      >
        <header class="about-topbar">
          <div class="about-station">
            <span class="about-onair" aria-hidden="true">
              <span class="about-onair-dot" />
              ON AIR
            </span>
            <span class="about-channel">CH 08</span>
            <span class="about-band">ABOUT ME / SYSTEMS DOSSIER</span>
          </div>
          <div class="about-topbar-right">
            <span class="about-signal">NTSC-M · SIGNAL LOCKED</span>
            <button
              ref="closeButtonRef"
              class="about-close"
              type="button"
              aria-label="Close About Me profile"
              @click="close"
            >
              ✕
            </button>
          </div>
        </header>

        <nav class="about-nav" aria-label="Profile sections">
          <button
            v-for="section in sections"
            :key="section.id"
            type="button"
            class="about-nav-item"
            :class="{ 'is-active': activeSection === section.id }"
            :aria-current="activeSection === section.id ? 'true' : undefined"
            @click="scrollToSection(section.id)"
          >
            <span class="about-nav-num">{{ section.num }}</span>
            {{ section.label }}
          </button>
        </nav>

        <div
          ref="scrollRef"
          class="about-scroll"
          @scroll.passive="onScroll"
          @wheel.passive="clearPinnedSection"
          @touchmove.passive="clearPinnedSection"
        >
          <div class="dossier">
            <!-- 01 — PROFILE -->
            <section
              :ref="(el) => setSectionEl('profile', el)"
              class="about-section hero-section"
              aria-labelledby="about-dialog-title"
            >
              <div class="hero-grid">
                <div class="hero-copy">
                  <p class="hero-kicker">BROADCAST PROFILE // ADDIS ABABA [UTC+3]</p>
                  <h1 id="about-dialog-title" class="hero-title">
                    Hallelujah<br /><span>Abdissa</span>
                  </h1>
                  <p class="hero-role">Software engineer · Power Platform consultant</p>
                  <p class="hero-intro">{{ PROFILE.intro }}</p>
                  <p class="hero-intro hero-intro-secondary">{{ PROFILE.introDetail }}</p>

                  <div class="hero-actions">
                    <a class="btn btn-primary" :href="emailLink">Start a conversation <span aria-hidden="true">↗</span></a>
                    <button class="btn btn-secondary" type="button" @click="scrollToSection('work')">
                      See selected work <span aria-hidden="true">↓</span>
                    </button>
                    <a class="btn btn-quiet" :href="cvLink" download>Download CV</a>
                  </div>

                  <div class="hero-meta">
                    <span><b>BASED</b> {{ PROFILE.based }}</span>
                    <span><b>STATUS</b> {{ PROFILE.availability }}</span>
                  </div>
                </div>

                <aside class="profile-card" aria-label="Profile summary">
                  <div class="profile-card-head">
                    <div class="profile-monogram" aria-hidden="true">HA</div>
                    <div>
                      <p class="profile-name">Hallelujah Abdissa</p>
                      <p class="profile-role">Software Engineer</p>
                    </div>
                  </div>
                  <p class="profile-summary">{{ PROFILE.summary }}</p>

                  <dl class="profile-facts">
                    <div v-for="fact in PROFILE.quickFacts" :key="fact.label">
                      <dt>{{ fact.label }}</dt>
                      <dd>{{ fact.value }}</dd>
                    </div>
                  </dl>

                  <div class="profile-languages">
                    <span class="mini-label">Languages</span>
                    <div class="language-chips">
                      <span v-for="language in PROFILE.languages" :key="language.name">
                        {{ language.name }} <small>{{ language.level }}</small>
                      </span>
                    </div>
                  </div>

                  <a class="profile-cv" :href="cvLink" download>
                    <span>PDF / CURRICULUM VITAE</span>
                    <strong>Download the full CV ↗</strong>
                  </a>
                </aside>
              </div>
            </section>

            <!-- 02 — EXPERTISE -->
            <section
              :ref="(el) => setSectionEl('expertise', el)"
              class="about-section"
              aria-labelledby="expertise-title"
            >
              <div class="section-head">
                <p class="section-kicker">02 / TECHNICAL EXPERTISE</p>
                <h2 id="expertise-title" class="section-title">Two stacks, one engineering practice.</h2>
                <p class="section-lede">
                  The same discipline applies whether the system is a canvas Power App, a typed API, or a
                  Three.js scene: understand the workflow, model the data, make the interface honest, and leave
                  the next person a way to verify it.
                </p>
              </div>

              <div class="expertise-grid">
                <article
                  v-for="group in PROFILE.expertise"
                  :key="group.title"
                  class="expertise-card"
                >
                  <p class="card-kicker">{{ group.kicker }}</p>
                  <h3>{{ group.title }}</h3>
                  <ul class="expertise-list">
                    <li v-for="item in group.items" :key="item">{{ item }}</li>
                  </ul>
                  <p class="card-evidence">{{ group.evidence }}</p>
                </article>
              </div>
            </section>

            <!-- 03 — SELECTED WORK -->
            <section
              :ref="(el) => setSectionEl('work', el)"
              class="about-section"
              aria-labelledby="work-title"
            >
              <div class="section-head">
                <p class="section-kicker">03 / SELECTED WORK</p>
                <h2 id="work-title" class="section-title">Systems with real constraints.</h2>
                <p class="section-lede">
                  Five projects from the portfolio, chosen because they show a different part of the job:
                  multi-app architecture, enterprise low-code delivery, inspectable analytics, tenant isolation,
                  and field software.
                </p>
              </div>

              <div class="work-grid">
                <article
                  v-for="entry in selectedWork"
                  :key="entry.project.id"
                  class="work-card"
                >
                  <div class="work-media">
                    <img
                      :src="entry.project.poster"
                      :alt="`${entry.project.title} interface preview`"
                      loading="lazy"
                      width="1280"
                      height="720"
                    />
                    <span class="work-channel">CH {{ entry.project.num }}</span>
                    <span v-if="entry.project.status" class="work-status">{{ entry.project.status }}</span>
                  </div>

                  <div class="work-body">
                    <div class="work-head">
                      <h3>{{ entry.project.title }}</h3>
                      <span>{{ entry.project.year }}</span>
                    </div>
                    <p class="work-role">{{ entry.project.role }} · {{ entry.project.timeline }}</p>
                    <p class="work-lede">{{ entry.project.lede }}</p>

                    <div class="work-problem">
                      <span class="mini-label">The need</span>
                      <p>{{ entry.note.problem }}</p>
                    </div>

                    <div class="work-decisions">
                      <span class="mini-label">Engineering decisions</span>
                      <ul>
                        <li v-for="decision in entry.note.decisions" :key="decision">{{ decision }}</li>
                      </ul>
                    </div>

                    <p class="work-stack">{{ entry.project.stack.slice(0, 6).join(' · ') }}</p>

                    <div class="work-actions">
                      <button class="btn btn-small btn-primary" type="button" @click="tuneTo(entry.project)">
                        Tune CH {{ entry.project.num }} <span aria-hidden="true">→</span>
                      </button>
                      <button class="btn btn-small btn-secondary" type="button" @click="openCaseStudy(entry.project)">
                        Open case study <span aria-hidden="true">↗</span>
                      </button>
                    </div>
                  </div>
                </article>
              </div>

              <div class="secondary-work">
                <span class="mini-label">Also on the reel</span>
                <div class="secondary-links">
                  <button
                    v-for="project in secondaryProjects"
                    :key="project.id"
                    type="button"
                    @click="tuneTo(project)"
                  >
                    CH {{ project.num }} / {{ project.title }} <span aria-hidden="true">↗</span>
                  </button>
                </div>
              </div>
            </section>

            <!-- 04 — APPROACH -->
            <section
              :ref="(el) => setSectionEl('approach', el)"
              class="about-section"
              aria-labelledby="approach-title"
            >
              <div class="section-head">
                <p class="section-kicker">04 / ENGINEERING APPROACH</p>
                <h2 id="approach-title" class="section-title">What the work looks like before the demo.</h2>
                <p class="section-lede">
                  A practical approach built from client delivery, production support, AI-training work, and
                  independent products — not a methodology invented for a portfolio page.
                </p>
              </div>

              <div class="approach-grid">
                <article
                  v-for="(item, index) in PROFILE.approach"
                  :key="item.title"
                  class="approach-card"
                >
                  <span class="approach-index" aria-hidden="true">{{ String(index + 1).padStart(2, '0') }}</span>
                  <h3>{{ item.title }}</h3>
                  <p>{{ item.body }}</p>
                  <p class="card-evidence">{{ item.proof }}</p>
                </article>
              </div>
            </section>

            <!-- 05 — BACKGROUND -->
            <section
              :ref="(el) => setSectionEl('background', el)"
              class="about-section"
              aria-labelledby="background-title"
            >
              <div class="section-head">
                <p class="section-kicker">05 / BACKGROUND &amp; CREDENTIALS</p>
                <h2 id="background-title" class="section-title">The record, in order.</h2>
                <p class="section-lede">
                  Roles, education, and languages as documented in the CV. No dates or titles are rounded up
                  for effect.
                </p>
              </div>

              <div class="background-grid">
                <div class="timeline" aria-label="Professional experience">
                  <article
                    v-for="job in PROFILE.experience"
                    :key="`${job.org}-${job.period}`"
                    class="timeline-item"
                    :class="{ 'is-current': job.current }"
                  >
                    <div class="timeline-marker" aria-hidden="true" />
                    <div class="timeline-period">
                      {{ job.period }}
                      <span v-if="job.current" class="current-badge">CURRENT</span>
                    </div>
                    <h3>{{ job.role }}</h3>
                    <p class="timeline-org">{{ job.org }}</p>
                    <p class="timeline-summary">{{ job.summary }}</p>
                    <ul class="timeline-bullets">
                      <li v-for="bullet in job.bullets" :key="bullet">{{ bullet }}</li>
                    </ul>
                  </article>
                </div>

                <aside class="background-aside">
                  <div class="info-card">
                    <span class="mini-label">Education</span>
                    <div v-for="item in PROFILE.education" :key="item.degree" class="education-item">
                      <p class="education-period">{{ item.period }}</p>
                      <h3>{{ item.degree }}</h3>
                      <p>{{ item.school }}</p>
                      <p v-if="item.note" class="education-note">{{ item.note }}</p>
                    </div>
                  </div>

                  <div class="info-card">
                    <span class="mini-label">Languages</span>
                    <ul class="language-list">
                      <li v-for="language in PROFILE.languages" :key="language.name">
                        <span>{{ language.name }}</span>
                        <b>{{ language.level }}</b>
                      </li>
                    </ul>
                  </div>

                  <div v-if="PROFILE.credentials.length" class="info-card">
                    <span class="mini-label">Certifications</span>
                    <ul class="credential-list">
                      <li v-for="credential in PROFILE.credentials" :key="credential.title">
                        <b>{{ credential.title }}</b>
                        <span>{{ credential.issuer }} · {{ credential.year }}</span>
                      </li>
                    </ul>
                  </div>

                  <div class="info-card info-card--cv">
                    <span class="mini-label">Full record</span>
                    <p>The downloadable CV includes the complete contact details and role history.</p>
                    <a class="btn btn-small btn-secondary" :href="cvLink" download>Download CV <span aria-hidden="true">↗</span></a>
                  </div>
                </aside>
              </div>
            </section>

            <!-- 06 — SERVICES -->
            <section
              :ref="(el) => setSectionEl('services', el)"
              class="about-section"
              aria-labelledby="services-title"
            >
              <div class="section-head">
                <p class="section-kicker">06 / SERVICES &amp; COLLABORATION</p>
                <h2 id="services-title" class="section-title">Where I can be useful.</h2>
                <p class="section-lede">
                  Engagements that match the work already in this portfolio. If the problem sits between these
                  categories, that is usually the interesting part.
                </p>
              </div>

              <div class="services-grid">
                <article v-for="service in PROFILE.services" :key="service.title" class="service-card">
                  <h3>{{ service.title }}</h3>
                  <p>{{ service.description }}</p>
                  <div class="service-tags">
                    <span v-for="tag in service.tags" :key="tag">{{ tag }}</span>
                  </div>
                </article>
              </div>

              <div class="contact-panel" id="about-contact">
                <div>
                  <p class="section-kicker">START A CONVERSATION</p>
                  <h3>Tell me what the workflow actually does.</h3>
                  <p>{{ PROFILE.contactNote }}</p>
                </div>
                <div class="contact-actions">
                  <a class="btn btn-primary contact-email" :href="emailLink">{{ HERO.email }} <span aria-hidden="true">↗</span></a>
                  <a class="btn btn-secondary" :href="github?.href || 'https://github.com/Hale17OT'" target="_blank" rel="noopener noreferrer">
                    GitHub / Hale17OT <span aria-hidden="true">↗</span>
                  </a>
                </div>
              </div>
            </section>

            <!-- 07 — PHILOSOPHY -->
            <section
              :ref="(el) => setSectionEl('philosophy', el)"
              class="about-section"
              aria-labelledby="philosophy-title"
            >
              <div class="philosophy-panel">
                <p class="section-kicker">07 / PROFESSIONAL PHILOSOPHY</p>
                <h2 id="philosophy-title" class="section-title">{{ PROFILE.philosophy.title }}</h2>
                <p class="philosophy-body">{{ PROFILE.philosophy.body }}</p>
                <ul class="philosophy-values">
                  <li v-for="value in PROFILE.philosophy.values" :key="value">{{ value }}</li>
                </ul>
                <div class="philosophy-signature">
                  <span>Hallelujah Abdissa</span>
                  <span>Addis Ababa, Ethiopia · UTC+3</span>
                </div>
              </div>
            </section>

            <footer class="dossier-footer">
              <div>
                <span class="mini-label">END OF TRANSMISSION</span>
                <p>CH 08 / ABOUT ME · {{ PROFILE.languages.map((l) => l.name.toUpperCase()).join(' / ') }}</p>
              </div>
              <div class="dossier-footer-links">
                <a :href="emailLink">EMAIL</a>
                <a :href="github?.href || 'https://github.com/Hale17OT'" target="_blank" rel="noopener noreferrer">GITHUB</a>
                <a :href="cvLink" download>CV</a>
                <button type="button" @click="close">BACK TO CHANNEL</button>
              </div>
            </footer>
          </div>
        </div>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.about-backdrop {
  position: fixed;
  inset: 0;
  z-index: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 22px;
  background:
    radial-gradient(ellipse at 50% 30%, rgba(70, 46, 26, 0.28), rgba(5, 4, 3, 0.9) 72%),
    rgba(5, 4, 3, 0.82);
  backdrop-filter: blur(12px) saturate(0.8);
  -webkit-backdrop-filter: blur(12px) saturate(0.8);
}

.about-dialog {
  position: relative;
  display: flex;
  flex-direction: column;
  width: min(1180px, 100%);
  height: min(92vh, 980px);
  max-height: 100%;
  overflow: hidden;
  color: var(--fg);
  background:
    radial-gradient(ellipse at 12% 0%, rgba(88, 58, 31, 0.2), transparent 44%),
    linear-gradient(180deg, #17110d 0%, #110d0a 60%, #0d0a08 100%);
  border: 1px solid rgba(212, 175, 55, 0.32);
  border-radius: 14px;
  box-shadow:
    0 40px 100px rgba(0, 0, 0, 0.86),
    0 0 0 1px rgba(0, 0, 0, 0.7) inset,
    0 0 80px rgba(212, 175, 55, 0.06);
  font-family: var(--font-sans);
}

.about-dialog::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 2px;
  background: linear-gradient(90deg, transparent, var(--brass), transparent);
  opacity: 0.7;
  pointer-events: none;
}

.about-topbar {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 58px;
  padding: 0 20px;
  background: rgba(13, 10, 8, 0.88);
  border-bottom: 1px solid var(--line);
}

.about-station {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.about-onair {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-family: var(--font-mono);
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.16em;
  color: #f0b7a1;
  white-space: nowrap;
}

.about-onair-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #ef4444;
  box-shadow: 0 0 9px rgba(239, 68, 68, 0.8);
  animation: about-pulse 2s ease-in-out infinite;
}

@keyframes about-pulse {
  0%, 100% { opacity: 0.5; transform: scale(0.9); }
  50% { opacity: 1; transform: scale(1.08); }
}

.about-channel {
  padding: 5px 9px;
  border-radius: 4px;
  background: var(--brass);
  color: #171008;
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.1em;
  white-space: nowrap;
}

.about-band {
  overflow: hidden;
  color: var(--fg-dim);
  font-family: var(--font-mono);
  font-size: 9.5px;
  letter-spacing: 0.14em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.about-topbar-right {
  display: flex;
  align-items: center;
  gap: 14px;
  flex: 0 0 auto;
}

.about-signal {
  color: #5f8b73;
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.12em;
  white-space: nowrap;
}

.about-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border: 1px solid var(--line-bright);
  border-radius: 6px;
  background: transparent;
  color: var(--fg-mute);
  font-size: 15px;
  line-height: 1;
  cursor: pointer;
  transition: background 0.18s ease, border-color 0.18s ease, color 0.18s ease;
}

.about-close:hover,
.about-close:focus-visible {
  border-color: var(--brass);
  background: rgba(212, 175, 55, 0.12);
  color: var(--fg);
  outline: none;
}

.about-nav {
  flex: 0 0 auto;
  display: flex;
  align-items: stretch;
  gap: 2px;
  padding: 0 14px;
  overflow-x: auto;
  background: rgba(18, 14, 11, 0.92);
  border-bottom: 1px solid var(--line);
  scrollbar-width: none;
}

.about-nav::-webkit-scrollbar {
  display: none;
}

.about-nav-item {
  flex: 0 0 auto;
  padding: 0 13px;
  min-height: 44px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--fg-dim);
  font-family: var(--font-mono);
  font-size: 9.5px;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.18s ease, border-color 0.18s ease;
}

.about-nav-item:hover,
.about-nav-item:focus-visible {
  color: var(--fg);
  outline: none;
}

.about-nav-item.is-active {
  color: var(--brass);
  border-bottom-color: var(--brass);
}

.about-nav-num {
  margin-right: 5px;
  opacity: 0.55;
}

.about-scroll {
  flex: 1 1 auto;
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: rgba(212, 175, 55, 0.35) transparent;
}

.about-scroll::-webkit-scrollbar {
  width: 9px;
}

.about-scroll::-webkit-scrollbar-thumb {
  border: 2px solid #110d0a;
  border-radius: 8px;
  background: rgba(212, 175, 55, 0.32);
}

.dossier {
  width: 100%;
  max-width: 1040px;
  margin: 0 auto;
  padding: 44px 46px 64px;
}

.about-section {
  scroll-margin-top: 18px;
}

.about-section + .about-section {
  margin-top: 68px;
  padding-top: 38px;
  border-top: 1px solid var(--line);
}

.hero-section {
  margin-top: 0;
}

.hero-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.42fr) minmax(290px, 0.78fr);
  gap: 34px;
  align-items: start;
}

.hero-kicker,
.section-kicker {
  margin: 0;
  color: var(--brass);
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
}

.hero-title {
  margin: 16px 0 0;
  color: var(--fg);
  font-size: clamp(46px, 5.4vw, 70px);
  font-weight: 800;
  line-height: 0.92;
  letter-spacing: -0.055em;
}

.hero-title span {
  color: var(--brass);
}

.hero-role {
  margin: 14px 0 0;
  color: var(--fg-mute);
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 0.01em;
}

.hero-intro {
  max-width: 64ch;
  margin: 22px 0 0;
  color: #d9cfc1;
  font-size: 15.5px;
  line-height: 1.72;
}

.hero-intro-secondary {
  margin-top: 12px;
  color: #c8bcae;
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 26px;
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 42px;
  padding: 0 16px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  box-shadow: none;
  color: var(--fg);
  font-family: var(--font-mono);
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.09em;
  text-decoration: none;
  text-transform: uppercase;
  cursor: pointer;
  transition: background 0.18s ease, border-color 0.18s ease, color 0.18s ease, transform 0.18s ease;
}

.btn:hover {
  background: transparent;
  box-shadow: none;
  transform: translateY(-1px);
}

.btn:focus-visible {
  outline: 2px solid var(--brass);
  outline-offset: 3px;
}

.btn-primary {
  background: var(--brass);
  border-color: var(--brass);
  color: #171008;
}

.btn-primary:hover {
  background: #e7c44c;
  border-color: #e7c44c;
}

.btn-secondary {
  border-color: var(--line-bright);
  background: rgba(212, 175, 55, 0.04);
  color: var(--fg);
}

.btn-secondary:hover {
  border-color: var(--brass);
  background: rgba(212, 175, 55, 0.1);
}

.btn-quiet {
  border-color: transparent;
  color: var(--fg-mute);
}

.btn-quiet:hover {
  color: var(--fg);
  background: rgba(255, 255, 255, 0.04);
}

.btn-small {
  min-height: 36px;
  padding: 0 12px;
  font-size: 9.5px;
}

.hero-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 22px;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--line);
  color: var(--fg-dim);
  font-family: var(--font-mono);
  font-size: 9.5px;
  letter-spacing: 0.06em;
}

.hero-meta b {
  margin-right: 5px;
  color: var(--brass);
  font-weight: 700;
}

.profile-card {
  position: relative;
  padding: 24px;
  border: 1px solid var(--line-bright);
  border-radius: 12px;
  background:
    radial-gradient(circle at 100% 0%, rgba(212, 175, 55, 0.12), transparent 40%),
    linear-gradient(160deg, #211812, #15100c);
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.32);
}

.profile-card-head {
  display: flex;
  align-items: center;
  gap: 14px;
}

.profile-monogram {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 58px;
  height: 58px;
  flex: 0 0 auto;
  border: 1px solid rgba(212, 175, 55, 0.55);
  border-radius: 50%;
  background: rgba(212, 175, 55, 0.06);
  color: var(--brass);
  font-family: var(--font-mono);
  font-size: 18px;
  font-weight: 800;
  letter-spacing: 0.04em;
}

.profile-name {
  margin: 0;
  color: var(--fg);
  font-size: 16px;
  font-weight: 800;
  letter-spacing: -0.01em;
}

.profile-role {
  margin: 3px 0 0;
  color: var(--brass);
  font-family: var(--font-mono);
  font-size: 9.5px;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}

.profile-summary {
  margin: 18px 0 0;
  padding-top: 16px;
  border-top: 1px solid var(--line);
  color: var(--fg-mute);
  font-size: 13px;
  line-height: 1.62;
}

.profile-facts {
  display: grid;
  gap: 11px;
  margin: 18px 0 0;
}

.profile-facts div {
  display: grid;
  grid-template-columns: 62px minmax(0, 1fr);
  gap: 10px;
  align-items: baseline;
}

.profile-facts dt {
  color: var(--fg-dim);
  font-family: var(--font-mono);
  font-size: 8.5px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.profile-facts dd {
  margin: 0;
  color: var(--fg-mute);
  font-size: 12px;
  line-height: 1.45;
}

.profile-languages {
  margin-top: 18px;
  padding-top: 15px;
  border-top: 1px solid var(--line);
}

.mini-label {
  display: block;
  color: var(--fg-dim);
  font-family: var(--font-mono);
  font-size: 8.5px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.language-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 9px;
}

.language-chips span {
  padding: 4px 7px;
  border: 1px solid var(--line);
  border-radius: 4px;
  color: var(--fg-mute);
  font-size: 10.5px;
}

.language-chips small {
  margin-left: 3px;
  color: var(--fg-dim);
  font-family: var(--font-mono);
  font-size: 8px;
  text-transform: uppercase;
}

.profile-cv {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 18px;
  padding: 12px;
  border: 1px solid rgba(212, 175, 55, 0.25);
  border-radius: 7px;
  background: rgba(212, 175, 55, 0.045);
  color: var(--fg-mute);
  font-family: var(--font-mono);
  font-size: 8.5px;
  letter-spacing: 0.08em;
  text-decoration: none;
  transition: border-color 0.18s ease, background 0.18s ease;
}

.profile-cv strong {
  color: var(--brass);
  font-size: 10px;
  letter-spacing: 0.06em;
}

.profile-cv:hover,
.profile-cv:focus-visible {
  border-color: var(--brass);
  background: rgba(212, 175, 55, 0.09);
  outline: none;
}

.section-head {
  max-width: 760px;
  margin-bottom: 0;
  padding-bottom: 0;
  border-bottom: 0;
  position: static;
}

.section-head::after {
  content: none;
}

.section-title {
  margin: 12px 0 0;
  color: var(--fg);
  font-size: clamp(28px, 3.1vw, 38px);
  font-weight: 800;
  line-height: 1.08;
  letter-spacing: -0.035em;
}

.section-lede {
  max-width: 72ch;
  margin: 14px 0 0;
  color: var(--fg-mute);
  font-size: 14px;
  line-height: 1.66;
}

.expertise-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  margin-top: 28px;
}

.expertise-card {
  min-width: 0;
  padding: 20px;
  border: 1px solid var(--line);
  border-radius: 9px;
  background: linear-gradient(155deg, rgba(38, 28, 21, 0.72), rgba(22, 17, 13, 0.8));
}

.expertise-card:last-child:nth-child(odd) {
  grid-column: 1 / -1;
}

.card-kicker {
  margin: 0;
  color: var(--brass);
  font-family: var(--font-mono);
  font-size: 8.5px;
  font-weight: 700;
  letter-spacing: 0.13em;
}

.expertise-card h3 {
  margin: 8px 0 0;
  color: var(--fg);
  font-size: 18px;
  font-weight: 750;
  letter-spacing: -0.01em;
}

.expertise-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px 14px;
  margin: 15px 0 0;
  padding: 0;
  list-style: none;
}

.expertise-list li {
  position: relative;
  padding-left: 12px;
  color: var(--fg-mute);
  font-size: 12px;
  line-height: 1.4;
}

.expertise-list li::before {
  content: '';
  position: absolute;
  top: 0.58em;
  left: 0;
  width: 5px;
  height: 1px;
  background: var(--brass);
}

.card-evidence {
  margin: 15px 0 0;
  padding-top: 11px;
  border-top: 1px solid var(--line);
  color: var(--fg-dim);
  font-family: var(--font-mono);
  font-size: 8.5px;
  line-height: 1.5;
  letter-spacing: 0.02em;
}

.work-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
  margin-top: 30px;
}

.work-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #17120e;
  transition: border-color 0.2s ease, transform 0.2s ease;
}

.work-card:hover {
  border-color: var(--line-bright);
  transform: translateY(-2px);
}

.work-media {
  position: relative;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  background: #0b0907;
  border-bottom: 1px solid var(--line);
}

.work-media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  filter: brightness(0.86) saturate(0.92);
  transition: filter 0.25s ease, transform 0.4s ease;
}

.work-card:hover .work-media img {
  filter: brightness(0.96) saturate(1);
  transform: scale(1.025);
}

.work-channel {
  position: absolute;
  top: 10px;
  left: 10px;
  padding: 4px 7px;
  border: 1px solid rgba(212, 175, 55, 0.6);
  border-radius: 3px;
  background: rgba(9, 8, 6, 0.82);
  color: var(--brass);
  font-family: var(--font-mono);
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.1em;
}

.work-status {
  position: absolute;
  top: 10px;
  right: 10px;
  padding: 4px 7px;
  border-radius: 3px;
  background: rgba(9, 8, 6, 0.82);
  color: var(--fg-mute);
  font-family: var(--font-mono);
  font-size: 8px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.work-body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  padding: 18px;
}

.work-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}

.work-head h3 {
  margin: 0;
  color: var(--fg);
  font-size: 21px;
  font-weight: 780;
  letter-spacing: -0.02em;
}

.work-head span {
  color: var(--brass);
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.08em;
}

.work-role {
  margin: 5px 0 0;
  color: var(--fg-dim);
  font-family: var(--font-mono);
  font-size: 8.5px;
  letter-spacing: 0.04em;
}

.work-lede {
  margin: 12px 0 0;
  color: var(--fg-mute);
  font-size: 12.5px;
  line-height: 1.58;
}

.work-problem {
  margin-top: 15px;
  padding-left: 11px;
  border-left: 2px solid rgba(212, 175, 55, 0.5);
}

.work-problem p {
  margin: 4px 0 0;
  color: #d6cabc;
  font-size: 12px;
  line-height: 1.55;
}

.work-decisions {
  margin-top: 15px;
}

.work-decisions ul {
  margin: 7px 0 0;
  padding: 0;
  list-style: none;
}

.work-decisions li {
  position: relative;
  margin-top: 4px;
  padding-left: 12px;
  color: var(--fg-dim);
  font-size: 11.5px;
  line-height: 1.45;
}

.work-decisions li::before {
  content: '↳';
  position: absolute;
  left: 0;
  color: var(--brass);
  font-size: 9px;
}

.work-stack {
  margin: 15px 0 0;
  color: #9e8a75;
  font-family: var(--font-mono);
  font-size: 8px;
  line-height: 1.5;
  letter-spacing: 0.02em;
}

.work-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: auto;
  padding-top: 16px;
}

.secondary-work {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-top: 18px;
  padding: 14px 16px;
  border: 1px dashed var(--line-bright);
  border-radius: 8px;
}

.secondary-links {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.secondary-links button {
  padding: 4px 7px;
  border: 0;
  border-radius: 3px;
  background: transparent;
  color: var(--fg-mute);
  font-family: var(--font-mono);
  font-size: 8.5px;
  letter-spacing: 0.05em;
  cursor: pointer;
}

.secondary-links button:hover,
.secondary-links button:focus-visible {
  background: rgba(212, 175, 55, 0.1);
  color: var(--brass);
  outline: none;
}

.approach-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  margin-top: 28px;
}

.approach-card {
  position: relative;
  min-width: 0;
  overflow: hidden;
  padding: 22px 20px 18px;
  border: 1px solid var(--line);
  border-radius: 9px;
  background: linear-gradient(155deg, rgba(34, 26, 20, 0.7), rgba(20, 16, 12, 0.85));
}

.approach-index {
  position: absolute;
  top: 8px;
  right: 14px;
  color: rgba(212, 175, 55, 0.18);
  font-family: var(--font-mono);
  font-size: 42px;
  font-weight: 800;
  line-height: 1;
}

.approach-card h3 {
  position: relative;
  max-width: 85%;
  margin: 0;
  color: var(--fg);
  font-size: 17px;
  font-weight: 750;
  letter-spacing: -0.01em;
}

.approach-card > p:not(.card-evidence) {
  margin: 10px 0 0;
  color: var(--fg-mute);
  font-size: 12.5px;
  line-height: 1.6;
}

.background-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(250px, 0.75fr);
  gap: 26px;
  margin-top: 30px;
}

.timeline {
  position: relative;
  padding-left: 22px;
}

.timeline::before {
  content: '';
  position: absolute;
  top: 6px;
  bottom: 8px;
  left: 5px;
  width: 1px;
  background: linear-gradient(180deg, var(--brass), rgba(212, 175, 55, 0.1));
}

.timeline-item {
  position: relative;
  padding-bottom: 26px;
}

.timeline-item:last-child {
  padding-bottom: 0;
}

.timeline-marker {
  position: absolute;
  top: 5px;
  left: -22px;
  width: 9px;
  height: 9px;
  border: 1px solid var(--brass);
  border-radius: 50%;
  background: #14100c;
}

.timeline-item.is-current .timeline-marker {
  background: var(--brass);
  box-shadow: 0 0 10px rgba(212, 175, 55, 0.5);
}

.timeline-period {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  color: var(--brass);
  font-family: var(--font-mono);
  font-size: 8.5px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.current-badge {
  padding: 2px 5px;
  border-radius: 2px;
  background: rgba(16, 185, 129, 0.12);
  color: #6ee7b7;
  font-size: 7px;
  letter-spacing: 0.08em;
}

.timeline-item h3 {
  margin: 6px 0 0;
  color: var(--fg);
  font-size: 17px;
  font-weight: 750;
}

.timeline-org {
  margin: 2px 0 0;
  color: var(--fg-mute);
  font-size: 12px;
  font-weight: 600;
}

.timeline-summary {
  margin: 9px 0 0;
  color: #c9beb0;
  font-size: 12px;
  line-height: 1.58;
}

.timeline-bullets {
  margin: 9px 0 0;
  padding: 0;
  list-style: none;
}

.timeline-bullets li {
  position: relative;
  margin-top: 5px;
  padding-left: 12px;
  color: var(--fg-dim);
  font-size: 11.5px;
  line-height: 1.5;
}

.timeline-bullets li::before {
  content: '';
  position: absolute;
  top: 0.58em;
  left: 0;
  width: 4px;
  height: 1px;
  background: var(--brass);
}

.background-aside {
  display: grid;
  gap: 12px;
  align-content: start;
}

.info-card {
  padding: 17px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: rgba(28, 22, 17, 0.55);
}

.education-item {
  margin-top: 9px;
}

.education-period {
  margin: 0;
  color: var(--brass);
  font-family: var(--font-mono);
  font-size: 8.5px;
  letter-spacing: 0.08em;
}

.education-item h3 {
  margin: 5px 0 0;
  color: var(--fg);
  font-size: 15px;
  font-weight: 750;
}

.education-item p {
  margin: 4px 0 0;
  color: var(--fg-mute);
  font-size: 11.5px;
  line-height: 1.5;
}

.education-item .education-note {
  color: var(--fg-dim);
  font-family: var(--font-mono);
  font-size: 8.5px;
}

.language-list {
  margin: 10px 0 0;
  padding: 0;
  list-style: none;
}

.language-list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 6px 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
  color: var(--fg-mute);
  font-size: 11.5px;
}

.language-list li:last-child {
  border-bottom: 0;
}

.language-list b {
  color: var(--brass);
  font-family: var(--font-mono);
  font-size: 8px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.credential-list {
  margin: 10px 0 0;
  padding: 0;
  list-style: none;
}

.credential-list li {
  display: grid;
  gap: 3px;
  padding: 6px 0;
  color: var(--fg-mute);
  font-size: 11.5px;
}

.credential-list b {
  color: var(--fg);
}

.credential-list span {
  color: var(--fg-dim);
  font-family: var(--font-mono);
  font-size: 8.5px;
}

.info-card--cv p {
  margin: 8px 0 12px;
  color: var(--fg-dim);
  font-size: 11.5px;
  line-height: 1.55;
}

.services-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 13px;
  margin-top: 28px;
}

.service-card {
  min-width: 0;
  padding: 19px;
  border: 1px solid var(--line);
  border-radius: 9px;
  background: rgba(28, 22, 17, 0.55);
  transition: border-color 0.18s ease, background 0.18s ease;
}

.service-card:hover {
  border-color: var(--line-bright);
  background: rgba(34, 27, 21, 0.7);
}

.service-card h3 {
  margin: 0;
  color: var(--fg);
  font-size: 15px;
  font-weight: 750;
  letter-spacing: -0.01em;
}

.service-card p {
  margin: 9px 0 0;
  color: var(--fg-mute);
  font-size: 11.5px;
  line-height: 1.58;
}

.service-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 13px;
}

.service-tags span {
  padding: 3px 5px;
  border: 1px solid var(--line);
  border-radius: 3px;
  color: var(--fg-dim);
  font-family: var(--font-mono);
  font-size: 7.5px;
  letter-spacing: 0.04em;
}

.contact-panel {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(250px, 0.7fr);
  gap: 26px;
  align-items: center;
  margin-top: 22px;
  padding: 26px;
  border: 1px solid rgba(212, 175, 55, 0.3);
  border-radius: 10px;
  background:
    radial-gradient(circle at 0% 0%, rgba(212, 175, 55, 0.14), transparent 46%),
    #1a140f;
}

.contact-panel h3 {
  margin: 10px 0 0;
  color: var(--fg);
  font-size: 24px;
  font-weight: 800;
  line-height: 1.12;
  letter-spacing: -0.025em;
}

.contact-panel p:not(.section-kicker) {
  margin: 10px 0 0;
  color: var(--fg-mute);
  font-size: 12.5px;
  line-height: 1.6;
}

.contact-actions {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.contact-actions .btn {
  width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.contact-email {
  font-size: 10px;
  letter-spacing: 0.02em;
  text-transform: none;
}

.philosophy-panel {
  position: relative;
  overflow: hidden;
  padding: 34px;
  border: 1px solid rgba(212, 175, 55, 0.24);
  border-radius: 12px;
  background:
    radial-gradient(circle at 100% 0%, rgba(212, 175, 55, 0.12), transparent 38%),
    linear-gradient(160deg, #1d1610, #120e0b);
}

.philosophy-panel::before {
  content: '“';
  position: absolute;
  top: -20px;
  right: 22px;
  color: rgba(212, 175, 55, 0.1);
  font-family: Georgia, serif;
  font-size: 190px;
  line-height: 1;
  pointer-events: none;
}

.philosophy-panel .section-title {
  max-width: 620px;
}

.philosophy-body {
  position: relative;
  max-width: 74ch;
  margin: 18px 0 0;
  color: #d5cabc;
  font-size: 15px;
  line-height: 1.7;
}

.philosophy-values {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px 20px;
  margin: 24px 0 0;
  padding: 0;
  list-style: none;
}

.philosophy-values li {
  position: relative;
  padding-left: 15px;
  color: var(--fg-mute);
  font-size: 12px;
  line-height: 1.45;
}

.philosophy-values li::before {
  content: '✓';
  position: absolute;
  left: 0;
  color: var(--brass);
  font-size: 10px;
}

.philosophy-signature {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
  margin-top: 26px;
  padding-top: 16px;
  border-top: 1px solid var(--line);
  color: var(--fg-dim);
  font-family: var(--font-mono);
  font-size: 8.5px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.philosophy-signature span:first-child {
  color: var(--brass);
}

.dossier-footer {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  margin-top: 54px;
  padding-top: 20px;
  border-top: 1px solid var(--line-bright);
}

.dossier-footer p {
  margin: 5px 0 0;
  color: var(--fg-dim);
  font-family: var(--font-mono);
  font-size: 8.5px;
  letter-spacing: 0.06em;
}

.dossier-footer-links {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}

.dossier-footer-links a,
.dossier-footer-links button {
  padding: 5px 7px;
  border: 1px solid var(--line);
  border-radius: 3px;
  background: transparent;
  color: var(--fg-mute);
  font-family: var(--font-mono);
  font-size: 8px;
  letter-spacing: 0.08em;
  text-decoration: none;
  cursor: pointer;
}

.dossier-footer-links a:hover,
.dossier-footer-links button:hover,
.dossier-footer-links a:focus-visible,
.dossier-footer-links button:focus-visible {
  border-color: var(--brass);
  color: var(--brass);
  outline: none;
}

@media (max-width: 980px) {
  .dossier {
    padding: 36px 30px 54px;
  }

  .hero-grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 26px;
  }

  .profile-card {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 0 24px;
  }

  .profile-card-head,
  .profile-summary {
    grid-column: 1 / -1;
  }

  .profile-languages,
  .profile-cv {
    margin-top: 14px;
  }

  .background-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .services-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .contact-panel {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 760px) {
  .expertise-grid,
  .work-grid,
  .approach-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .expertise-card:last-child:nth-child(odd) {
    grid-column: auto;
  }

  .about-signal {
    display: none;
  }

  .about-band {
    display: none;
  }
}

@media (max-width: 640px) {
  .about-backdrop {
    padding: 0;
  }

  .about-dialog {
    width: 100%;
    height: 100dvh;
    max-height: none;
    border-radius: 0;
    border-left: 0;
    border-right: 0;
  }

  .about-topbar {
    min-height: 52px;
    padding: 0 12px;
  }

  .about-station {
    gap: 8px;
  }

  .about-channel {
    font-size: 9px;
  }

  .about-nav {
    padding: 0 6px;
  }

  .about-nav-item {
    min-height: 40px;
    padding: 0 9px;
    font-size: 8.5px;
  }

  .dossier {
    padding: 28px 16px 46px;
  }

  .hero-title {
    font-size: clamp(40px, 12vw, 54px);
  }

  .hero-role {
    font-size: 14px;
  }

  .hero-intro {
    font-size: 14px;
    line-height: 1.68;
  }

  .hero-actions {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
  }

  .hero-actions .btn {
    width: 100%;
  }

  .hero-meta {
    display: grid;
    gap: 8px;
    font-size: 8.5px;
  }

  .profile-card {
    display: block;
    padding: 18px;
  }

  .about-section + .about-section {
    margin-top: 48px;
    padding-top: 28px;
  }

  .section-title {
    font-size: clamp(25px, 7.4vw, 31px);
  }

  .section-lede {
    font-size: 12.5px;
  }

  .expertise-list {
    grid-template-columns: minmax(0, 1fr);
  }

  .work-head h3 {
    font-size: 19px;
  }

  .work-actions {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
  }

  .work-actions .btn {
    width: 100%;
  }

  .secondary-work {
    display: block;
  }

  .secondary-links {
    margin-top: 8px;
  }

  .services-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .contact-panel {
    padding: 20px;
  }

  .contact-panel h3 {
    font-size: 21px;
  }

  .philosophy-panel {
    padding: 24px 18px;
  }

  .philosophy-body {
    font-size: 13.5px;
  }

  .philosophy-values {
    grid-template-columns: minmax(0, 1fr);
  }

  .dossier-footer {
    display: block;
  }

  .dossier-footer-links {
    justify-content: flex-start;
    margin-top: 12px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .about-dialog *,
  .about-dialog *::before,
  .about-dialog *::after {
    animation-duration: 0.001ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.001ms !important;
    scroll-behavior: auto !important;
  }
}
</style>
