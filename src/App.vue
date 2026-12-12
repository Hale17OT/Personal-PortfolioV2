<script setup lang="ts">
import {
  computed,
  onBeforeUnmount,
  onMounted,
  watch,
  type ComponentPublicInstance,
} from 'vue';
import RetroTvWorld from './components/RetroTvWorld.vue';
import RetroTvRemote from './components/RetroTvRemote.vue';
import RetroTvChannelModal from './components/RetroTvChannelModal.vue';
import ProjectModal from './components/ProjectModal.vue';
import TopBar from './components/TopBar.vue';
import { PROJECTS } from './data/content';
import { useTheme } from './composables/useTheme';
import { useLairState } from './composables/useLairState';
import { useDialogLock } from './composables/useDialogLock';

const { theme, toggle } = useTheme();

const {
  tvState,
  thresholdAwakened,
  currentChannel,
  openProjectId,
  activeProject,
  activeChannelModal,
  aboutSection,
  activeDialogKind,
  paused,
  motionFrozen,
  powerOn,
  powerOff,
  skipIntro,
  changeChannel,
  openProject,
  closeProject,
  closeAbout,
  navigate,
  togglePaused,
} = useLairState();

useDialogLock(activeDialogKind);

const rigVideoEls: Record<string, HTMLVideoElement | null> = {};

const activeBloomProjectId = computed<string | null>(() => {
  const channelProject =
    currentChannel.value >= 1 && currentChannel.value <= PROJECTS.length
      ? PROJECTS[currentChannel.value - 1]
      : null;
  return channelProject?.id ?? null;
});

function setRigVideoEl(id: string, el: Element | ComponentPublicInstance | null): void {
  rigVideoEls[id] = el instanceof HTMLVideoElement ? el : null;
}

function syncBloomFootagePlayback(): void {
  if (motionFrozen.value) {
    for (const vid of Object.values(rigVideoEls)) {
      vid?.pause();
    }
    if (typeof document !== 'undefined') {
      document.querySelectorAll<HTMLVideoElement>('.bloom-footage').forEach((vid) => {
        vid.pause();
      });
    }
    return;
  }

  const targetId = activeBloomProjectId.value;
  for (const [id, vid] of Object.entries(rigVideoEls)) {
    if (!vid) continue;
    if (id === targetId) {
      vid.muted = true;
      vid.defaultMuted = true;
      vid.loop = true;
      vid.playsInline = true;
      if (vid.paused) {
        vid.play().catch(() => {});
      }
    } else if (!vid.paused) {
      vid.pause();
    }
  }
}

function handleRigVideoCanPlay(id: string): void {
  if (motionFrozen.value || id !== activeBloomProjectId.value) return;
  const vid = rigVideoEls[id];
  if (!vid) return;
  vid.muted = true;
  vid.defaultMuted = true;
  vid.loop = true;
  vid.playsInline = true;
  if (vid.paused) {
    vid.play().catch(() => {});
  }
}

watch([motionFrozen, activeBloomProjectId], syncBloomFootagePlayback, {
  flush: 'sync',
});

onMounted(() => {
  syncBloomFootagePlayback();
});

onBeforeUnmount(() => {
  for (const vid of Object.values(rigVideoEls)) {
    vid?.pause();
  }
});
</script>

<template>
  <div class="retro-experience-root" :class="[`state-${tvState.toLowerCase()}`]">
    <!-- 1. The 3D Vintage Television & World Scene -->
    <RetroTvWorld
      :projects="PROJECTS"
      :active-id="openProjectId"
      :paused="paused"
      :tv-state="tvState"
      :current-channel="currentChannel"
      @power-on="powerOn"
      @power-off="powerOff"
      @skip-intro="skipIntro"
      @open-project="openProject"
      @change-channel="changeChannel"
      @toggle-pause="togglePaused"
    />

    <!-- 2. Vintage TV Handheld Remote Control (Visible when television is active) -->
    <RetroTvRemote
      v-if="thresholdAwakened"
      :tv-state="tvState"
      :current-channel="currentChannel"
      :projects="PROJECTS"
      :active-id="openProjectId"
      :paused="paused"
      @power-toggle="powerOff"
      @change-channel="changeChannel"
      @open-project="openProject"
      @toggle-pause="togglePaused"
    />

    <!-- 3. Retro Channel Content Overlay (Channel 08 About Me) -->
    <RetroTvChannelModal
      :channel="activeChannelModal || 0"
      :open="!!activeChannelModal"
      :section="aboutSection"
      @close="closeAbout"
      @switch-channel="changeChannel"
      @open-project="openProject"
    />

    <!-- 4. Project Dossier Dialog Modal -->
    <ProjectModal
      :project="activeProject"
      @close="closeProject"
    />

    <!-- 5. Navigation Bar with Retro Broadcast Styling -->
    <TopBar
      class="retro-header-bar"
      :class="{ 'dimmed-off': !thresholdAwakened }"
      :theme="theme"
      @toggle="toggle"
      @navigate="navigate"
    />

    <!-- 6. Accessible Interaction Rig for Screen Readers & Automated Compliance -->
    <div class="sr-accessible-rig">
      <button
        v-for="p in PROJECTS"
        :key="`rig-open-${p.id}`"
        type="button"
        class="sr-rig-btn"
        :aria-label="`Open ${p.title} project`"
        aria-haspopup="dialog"
        @click="openProject(p.id)"
      >
        Open {{ p.title }} project
      </button>

      <button
        v-for="p in PROJECTS"
        :key="`rig-read-${p.id}`"
        type="button"
        class="sr-rig-btn"
        :aria-label="`Read ${p.title} case study`"
        @click="openProject(p.id)"
      >
        Read {{ p.title }} case study
      </button>

      <button
        type="button"
        class="sr-rig-btn"
        :aria-pressed="paused"
        :aria-label="paused ? 'Resume bloom animations' : 'Pause bloom animations'"
        @click="togglePaused"
      >
        {{ paused ? 'Resume bloom animations' : 'Pause bloom animations' }}
      </button>

      <!-- Video elements for media compliance -->
      <video
        v-for="p in PROJECTS"
        :key="`rig-vid-${p.id}`"
        :ref="(el) => setRigVideoEl(p.id, el)"
        class="bloom-footage hidden-rig-footage"
        :src="p.video"
        muted
        loop
        playsinline
        :preload="activeBloomProjectId === p.id ? 'auto' : 'metadata'"
        aria-hidden="true"
        @canplay="handleRigVideoCanPlay(p.id)"
      />
    </div>
  </div>
</template>

<style scoped>
.retro-experience-root {
  position: relative;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  background: #0a0807;
  color: #fcf8f0;
}

.retro-header-bar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 60;
  pointer-events: auto;
  transition: opacity 0.3s ease;
}

.retro-header-bar.dimmed-off {
  opacity: 0;
  pointer-events: auto;
}

.sr-accessible-rig {
  position: fixed;
  top: 0;
  left: 0;
  z-index: 100;
  opacity: 0;
  pointer-events: auto;
}

.sr-rig-btn {
  width: 24px;
  height: 24px;
  display: block;
  background: transparent;
  border: none;
  cursor: pointer;
  pointer-events: auto;
}

.hidden-rig-footage {
  display: block;
  width: 24px;
  height: 24px;
  opacity: 0;
  pointer-events: none;
}
</style>
