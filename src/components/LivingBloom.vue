<script setup lang="ts">
import { ref, watch, onMounted, onBeforeUnmount } from "vue";
import { motion } from "motion-v";

const props = defineProps<{
  index: number;
  paused: boolean;
  lit: boolean;
  projectId?: string;
}>();

const video = ref<HTMLVideoElement>();
const reduced = ref(false);
let media: MediaQueryList;
let observer: IntersectionObserver;
let visible = true;

const projectVideos = [
  '/videos/movn.mp4',
  '/videos/shoptr.mp4',
  '/videos/checklist-app.mp4',
  '/videos/power-platform.mp4',
  '/videos/folder-icon-generator.mp4',
  '/videos/power-canvas.mp4',
  '/videos/ninth.mp4'
];

const videoSrc = props.projectId
  ? `/videos/${props.projectId}.mp4`
  : projectVideos[props.index % projectVideos.length];

const posterSrc = videoSrc.replace('.mp4', '.jpg');

function sync() {
  if (!video.value) return;
  if (props.paused || reduced.value || !visible) {
    video.value.pause();
  } else {
    video.value.play().catch(() => {});
  }
}

function preference() {
  reduced.value = media.matches;
  sync();
}

function ready() {
  if (video.value) {
    video.value.currentTime = (props.index * 2.5 + 2) % 15;
    video.value.playbackRate = 0.85;
    sync();
  }
}

watch(() => props.paused, sync);

onMounted(() => {
  media = matchMedia("(prefers-reduced-motion: reduce)");
  preference();
  media.addEventListener("change", preference);
  observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  if (video.value) observer.observe(video.value);
});

onBeforeUnmount(() => {
  media?.removeEventListener("change", preference);
  observer?.disconnect();
});
</script>

<template>
  <motion.span
    class="studio-showcase-tile"
    :animate="{
      scale: lit && !reduced ? 1.08 : 1,
      y: lit && !reduced ? -4 : 0,
    }"
    :while-hover="reduced ? {} : { scale: 1.04, y: -4 }"
    :transition="{ type: 'spring', stiffness: 160, damping: 20 }"
  >
    <!-- Modern Glass Window Surface -->
    <span class="tile-window">
      <span class="tile-media">
        <video
          ref="video"
          class="bloom-footage"
          :src="videoSrc"
          :poster="posterSrc"
          muted
          loop
          playsinline
          preload="metadata"
          aria-hidden="true"
          @loadedmetadata="ready"
        />
        <span class="tile-sheen" />
      </span>

      <!-- Subtle Studio Indicator -->
      <span class="tile-badge">
        <span class="badge-dot" :class="{ 'is-paused': paused }" />
        <span class="badge-num">{{ String(index + 1).padStart(2, '0') }}</span>
      </span>
    </span>
  </motion.span>
</template>

<style scoped>
.studio-showcase-tile {
  display: block;
  position: absolute;
  inset: -10% -10% -10%;
  pointer-events: auto;
  contain: layout style;
}

.tile-window {
  position: relative;
  width: 100%;
  height: 100%;
  border-radius: 20px;
  background: rgba(34, 27, 22, 0.92);
  border: 1px solid rgba(212, 175, 55, 0.28);
  box-shadow: 
    0 16px 36px -8px rgba(0, 0, 0, 0.75),
    0 0 0 1px rgba(212, 175, 55, 0.1),
    inset 0 1px 0 rgba(212, 175, 55, 0.25);
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: border-color 0.3s ease, box-shadow 0.3s ease;
  backdrop-filter: blur(16px);
}

.tile-media {
  position: absolute;
  inset: 6px;
  border-radius: 14px;
  overflow: hidden;
  background: #14110e;
}

.bloom-footage {
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0.85;
  filter: contrast(1.05) brightness(0.96);
  transition: opacity 0.3s ease, transform 0.4s cubic-bezier(0.16, 1, 0.3, 1);
}

.studio-showcase-tile:hover .bloom-footage {
  opacity: 1;
  transform: scale(1.03);
}

.tile-sheen {
  position: absolute;
  inset: 0;
  background: linear-gradient(135deg, rgba(212, 175, 55, 0.08) 0%, transparent 60%);
  pointer-events: none;
}

.tile-badge {
  position: absolute;
  bottom: 10px;
  right: 10px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 8px;
  border-radius: 999px;
  background: rgba(20, 17, 14, 0.92);
  border: 1px solid rgba(212, 175, 55, 0.24);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
  backdrop-filter: blur(8px);
  z-index: 3;
}

.badge-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--brass);
  box-shadow: 0 0 8px rgba(212, 175, 55, 0.6);
}

.badge-dot.is-paused {
  background: #64748b;
  box-shadow: none;
}

.badge-num {
  font-family: var(--font-mono);
  font-size: 9px;
  font-weight: 600;
  color: var(--brass);
  letter-spacing: 0.05em;
}

/* Hover & Active States */
.studio-showcase-tile:hover .tile-window {
  border-color: rgba(212, 175, 55, 0.6);
  box-shadow: 
    0 22px 48px -10px rgba(0, 0, 0, 0.85),
    0 0 0 1px rgba(212, 175, 55, 0.35),
    inset 0 1px 0 rgba(212, 175, 55, 0.35);
}
</style>
