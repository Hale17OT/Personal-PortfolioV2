<script setup lang="ts">
import { watch, onBeforeUnmount, computed, ref, nextTick } from "vue";
import type { Project, GalleryGroup, GalleryItem } from "../data/content";
import Arrow from "./icons/Arrow.vue";

const props = defineProps<{ project: Project | null }>();
const emit = defineEmits<{ (e: "close"): void }>();
const modalRef = ref<HTMLElement | null>(null);
const videoFailed = ref(false);
const filmStarted = ref(false);
const filmElement = ref<HTMLVideoElement>();

function playFilm() {
  filmStarted.value = true;
  filmElement.value?.play().catch(() => {
    filmStarted.value = false;
  });
}

const onKey = (e: KeyboardEvent) => {
  if (e.key === "Escape") {
    if (lightboxSrc.value) lightboxSrc.value = null;
    else emit("close");
  }
  if (e.key === "Tab" && modalRef.value) {
    const items = Array.from(
      modalRef.value.querySelectorAll<HTMLElement>(
        'button, a[href], video[controls], [tabindex="0"]',
      ),
    ).filter((el) => el.offsetParent !== null);
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last?.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first?.focus();
    }
  }
};

const lightboxSrc = ref<string | null>(null);

const groupedGallery = computed(() => {
  const g = props.project?.gallery;
  if (!g || g.length === 0) return null;
  const buckets = new Map<GalleryGroup, GalleryItem[]>();
  for (const item of g) {
    if (!buckets.has(item.group)) buckets.set(item.group, []);
    buckets.get(item.group)!.push(item);
  }
  return Array.from(buckets.entries());
});

watch(
  () => props.project,
  async (p) => {
    if (p) {
      videoFailed.value = false;
      filmStarted.value = false;
      document.addEventListener("keydown", onKey);
      await nextTick();
      modalRef.value?.querySelector<HTMLButtonElement>(".modal-close")?.focus();
    } else {
      document.removeEventListener("keydown", onKey);
      lightboxSrc.value = null;
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  document.removeEventListener("keydown", onKey);
});

const showHrefButton = computed(() => {
  const href = props.project?.href;
  return !!href && href !== "#";
});

const statusLabel = computed(() => {
  if (props.project?.status) return props.project.status;
  if (props.project?.id === "checklist-app") return "Previously Released";
  return "Delivered to Client";
});
</script>

<template>
  <Teleport to="body">
    <div
      :class="['modal-backdrop', { open: !!project }]"
      @click="emit('close')"
    >
      <div
        v-if="project"
        ref="modalRef"
        class="modal inspector-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-dialog-title"
        @click.stop
      >
        <!-- Top HUD Navigation Bar -->
        <div class="inspector-hud-bar">
          <div class="hud-left">
            <span class="hud-pill">// ARCHITECTURAL DOSSIER</span>
            <span class="hud-slash">/</span>
            <span class="hud-project-num">DOSSIER № {{ project.num }}</span>
          </div>

          <div class="hud-right">
            <span class="hud-key-hint">ESC TO EXIT</span>
            <button
              class="modal-close"
              type="button"
              aria-label="Close"
              @click="emit('close')"
            >
              <svg
                viewBox="0 0 24 24"
                width="16"
                height="16"
                fill="none"
                stroke="currentColor"
                stroke-width="2.2"
                stroke-linecap="round"
              >
                <path d="M6 6l12 12M18 6l-12 12" />
              </svg>
            </button>
          </div>
        </div>

        <!-- Video Film Presentation -->
        <div v-if="project.video" class="project-film">
          <div class="film-heading">
            <span class="film-num">№ {{ project.num }} · MOTION SPECIMEN</span>
            <span class="film-title-center">{{ project.title }}</span>
            <small class="film-audio-tag">20 SEC · ORIGINAL SCORE</small>
          </div>

          <div class="film-screen">
            <video
              v-if="!videoFailed"
              ref="filmElement"
              :key="project.id"
              :src="project.video"
              :poster="project.poster"
              :controls="filmStarted"
              playsinline
              preload="none"
              :aria-label="`${project.title} animated overview`"
              @error="videoFailed = true"
            />

            <button
              v-if="!filmStarted && !videoFailed"
              class="film-play"
              type="button"
              @click="playFilm"
            >
              <span class="play-circle">▶</span>
              <span class="play-text-col">
                <span class="play-main-label">Watch project film</span>
                <small class="play-sub-label">Sound on for audio score</small>
              </span>
            </button>

            <p v-if="videoFailed" class="body-copy video-fail-notice">
              The video preview couldn’t load. You can explore the architectural specification below.
            </p>
          </div>
        </div>

        <!-- Modal Header / Title Strip -->
        <div class="modal-cover">
          <div class="modal-cover-top">
            <span class="modal-cover-tag">{{ project.tag.toUpperCase() }}</span>
            <span class="status-badge live">
              <span class="pip" /> {{ statusLabel }}
            </span>
          </div>

          <h3 id="project-dialog-title" class="modal-cover-title">
            {{ project.title }}
          </h3>

          <div class="modal-cover-meta">
            <div class="meta-cell">
              <span class="meta-label">YEAR</span>
              <strong class="meta-val">{{ project.year }}</strong>
            </div>
            <div class="meta-cell">
              <span class="meta-label">ROLE</span>
              <strong class="meta-val">{{ project.role }}</strong>
            </div>
            <div class="meta-cell">
              <span class="meta-label">TIMELINE</span>
              <strong class="meta-val">{{ project.timeline }}</strong>
            </div>
            <div class="meta-cell">
              <span class="meta-label">STATUS</span>
              <strong class="meta-val">{{ statusLabel }}</strong>
            </div>
          </div>
        </div>

        <!-- Architectural Body & Breakdown -->
        <div class="modal-body">
          <div class="modal-section-block">
            <div class="modal-section-label">// SYSTEM OVERVIEW</div>
            <h2 class="modal-lede-heading">{{ project.lede }}</h2>
          </div>

          <div class="modal-section-block">
            <div class="modal-section-label">// ARCHITECTURE &amp; IMPLEMENTATION</div>
            <p class="body-copy">{{ project.body }}</p>
          </div>

          <div class="modal-section-block">
            <div class="modal-section-label">// STACK &amp; DISCIPLINES</div>
            <div class="row">
              <span v-for="s in project.stack" :key="s" class="tech-chip">
                {{ s }}
              </span>
            </div>
          </div>

          <!-- Enterprise Gallery (if applicable) -->
          <template v-if="groupedGallery">
            <div
              v-for="[group, items] in groupedGallery"
              :key="group"
              class="gallery-section"
            >
              <div class="modal-section-label">// SHOWCASE: {{ group.toUpperCase() }}</div>
              <div class="gallery-grid">
                <button
                  v-for="item in items"
                  :key="item.src"
                  type="button"
                  class="gallery-thumb"
                  @click="lightboxSrc = item.src"
                >
                  <img
                    :src="item.src"
                    :alt="`${group} screenshot`"
                    loading="lazy"
                  />
                </button>
              </div>
            </div>
          </template>

          <!-- External Actions -->
          <div v-if="showHrefButton" class="modal-links">
            <a
              class="btn"
              :href="project.href"
              target="_blank"
              rel="noopener"
            >
              Visit {{ project.link }} <Arrow :size="14" />
            </a>
          </div>
        </div>
      </div>
    </div>

    <!-- Lightbox Modal -->
    <Transition name="lightbox">
      <div
        v-if="lightboxSrc"
        class="lightbox"
        role="dialog"
        aria-modal="true"
        @click="lightboxSrc = null"
      >
        <img :src="lightboxSrc" alt="Screenshot high resolution" @click.stop />
        <button
          class="lightbox-close"
          type="button"
          aria-label="Close image"
          @click.stop="lightboxSrc = null"
        >
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
          >
            <path d="M6 6l12 12M18 6l-12 12" />
          </svg>
        </button>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.inspector-modal {
  width: min(1040px, 94vw);
  max-height: 92vh;
  background: #090d15;
  border: 1px solid var(--line-highlight);
  border-radius: 12px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  position: relative;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.95), 0 0 35px rgba(56, 189, 248, 0.12);
  color: var(--fg);
}

.inspector-hud-bar {
  position: sticky;
  top: 0;
  background: rgba(9, 13, 21, 0.96);
  backdrop-filter: blur(16px);
  border-bottom: 1px solid var(--line);
  padding: 14px 24px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  z-index: 20;
}

.hud-left {
  display: flex;
  align-items: center;
  gap: 10px;
  font-family: var(--font-mono);
  font-size: 11px;
}

.hud-pill {
  color: var(--cyan);
  font-weight: 600;
  letter-spacing: 0.1em;
}

.hud-slash {
  color: var(--fg-dim);
}

.hud-project-num {
  color: var(--fg-mute);
  letter-spacing: 0.05em;
}

.hud-right {
  display: flex;
  align-items: center;
  gap: 14px;
}

.hud-key-hint {
  font-family: var(--font-mono);
  font-size: 10px;
  color: var(--fg-dim);
  padding: 2px 6px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid var(--line);
}

@media (max-width: 640px) {
  .hud-key-hint {
    display: none;
  }
}

.modal-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 6px;
  border: 1px solid var(--line-bright);
  background: rgba(255, 255, 255, 0.05);
  color: var(--fg);
  cursor: pointer;
  transition: all 180ms ease;
}

.modal-close:hover {
  background: rgba(255, 255, 255, 0.12);
  border-color: var(--brass);
  color: var(--brass);
}

/* Film Stage */
.project-film {
  background: #120e0b;
  border-bottom: 1px solid var(--line);
}

.film-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 24px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  font-family: var(--font-mono);
  font-size: 10px;
  color: var(--fg-dim);
}

.film-num {
  color: var(--brass);
}

.film-title-center {
  color: var(--fg);
  font-weight: 600;
  letter-spacing: 0.05em;
}

.film-audio-tag {
  color: var(--emerald);
  font-size: 9px;
  letter-spacing: 0.08em;
}

.film-screen {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  max-height: 480px;
  background: #000;
  display: flex;
  align-items: center;
  justify-content: center;
}

.film-screen video {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.film-play {
  position: absolute;
  bottom: 24px;
  left: 24px;
  display: flex;
  align-items: center;
  gap: 14px;
  background: rgba(28, 22, 18, 0.92);
  border: 1px solid var(--line-highlight);
  border-radius: 999px;
  padding: 8px 20px 8px 8px;
  backdrop-filter: blur(12px);
  cursor: pointer;
  transition: all 200ms ease;
}

.film-play:hover {
  background: rgba(38, 29, 23, 0.98);
  border-color: var(--brass);
  transform: translateY(-2px);
}

.play-circle {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--brass);
  color: #14110e;
  display: grid;
  place-items: center;
  font-size: 14px;
  padding-left: 2px;
  box-shadow: 0 0 16px rgba(212, 175, 55, 0.4);
}

.play-text-col {
  display: flex;
  flex-direction: column;
  text-align: left;
}

.play-main-label {
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.06em;
  color: #fff;
  text-transform: uppercase;
}

.play-sub-label {
  font-size: 9px;
  color: var(--brass);
  margin-top: 2px;
}

.video-fail-notice {
  padding: 24px;
  color: var(--fg-dim);
}

/* Modal Cover / Metadata */
.modal-cover {
  padding: 32px 36px;
  border-bottom: 1px solid var(--line);
  background: rgba(28, 22, 18, 0.7);
}

.modal-cover-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.modal-cover-tag {
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.1em;
  color: var(--brass);
}

.modal-cover-title {
  font-size: clamp(28px, 3.4vw, 42px);
  font-weight: 800;
  letter-spacing: -0.035em;
  color: #f8fafc;
  line-height: 1.1;
  margin-bottom: 24px;
}

.modal-cover-meta {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 20px;
  padding-top: 20px;
  border-top: 1px solid var(--line);
}

@media (max-width: 768px) {
  .modal-cover-meta {
    grid-template-columns: 1fr 1fr;
    gap: 14px;
  }
}

.meta-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.meta-label {
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.1em;
  color: var(--fg-dim);
}

.meta-val {
  font-size: 14px;
  font-weight: 600;
  color: var(--fg);
}

/* Modal Body */
.modal-body {
  padding: 36px;
  display: flex;
  flex-direction: column;
  gap: 32px;
}

.modal-section-label {
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.12em;
  color: var(--brass);
  text-transform: uppercase;
  margin-bottom: 12px;
}

.modal-lede-heading {
  font-size: clamp(20px, 2.2vw, 26px);
  font-weight: 700;
  letter-spacing: -0.025em;
  line-height: 1.3;
  color: #f8fafc;
}

.body-copy {
  font-size: 15px;
  line-height: 1.7;
  color: #cbd5e1;
}

.row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

/* Gallery Section */
.gallery-section {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.gallery-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 12px;
}

.gallery-thumb {
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid var(--line);
  background: #000;
  aspect-ratio: 16 / 10;
  cursor: pointer;
  transition: all 180ms ease;
}

.gallery-thumb:hover {
  border-color: var(--brass);
  transform: scale(1.02);
}

.gallery-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.modal-links {
  margin-top: 8px;
}

/* Lightbox */
.lightbox {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.94);
  z-index: 1100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}

.lightbox img {
  max-width: 90vw;
  max-height: 88vh;
  object-fit: contain;
  border-radius: 8px;
  border: 1px solid var(--line);
}

.lightbox-close {
  position: absolute;
  top: 24px;
  right: 24px;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
  display: grid;
  place-items: center;
  cursor: pointer;
}
</style>
