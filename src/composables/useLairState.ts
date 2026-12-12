import {
  computed,
  onBeforeUnmount,
  onMounted,
  readonly,
  shallowRef,
} from 'vue';
import { PROJECTS, type Project } from '../data/content';
import {
  isProjectRelicId,
  type LairTargetId,
  type ProjectRelicId,
  type RelicId,
} from '../data/lairCatalog';

export type TvState = 'OFF' | 'BOOTING' | 'INTRO' | 'TRANSITION' | 'WORLD';

export type ActiveModalState =
  | {
      readonly kind: 'relic';
      readonly relicId: RelicId;
      readonly section?: string | null;
    }
  | {
      readonly kind: 'cauldron';
      readonly tab?: string;
    }
  | null;

export type Phase1DialogKind = 'project' | 'about' | null;

export interface TurntableOffset {
  readonly yaw: number;
  readonly pitch: number;
}

const ABOUT_HASHES: Readonly<Record<string, string>> = {
  about: 'profile',
  architecture: 'profile',
  skills: 'expertise',
  contact: 'services',
  philosophy: 'philosophy',
};

const ZERO_TURNTABLE_OFFSET: TurntableOffset = Object.freeze({
  yaw: 0,
  pitch: 0,
});

function readInitialReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Single state machine orchestrating threshold power state, 8-channel/relic selection,
 * active dialogs, turntable inspection offsets, pause state, and reduced-motion compliance.
 */
export function useLairState() {
  const tvState = shallowRef<TvState>('OFF');
  const currentChannel = shallowRef<number>(1);
  const openProjectId = shallowRef<ProjectRelicId | null>(null);
  const activeChannelModal = shallowRef<number | null>(null);
  const aboutSection = shallowRef<string | null>(null);

  const hoveredRelicId = shallowRef<LairTargetId | null>(null);
  const turntableOffset = shallowRef<TurntableOffset>(ZERO_TURNTABLE_OFFSET);
  const paused = shallowRef<boolean>(false);
  const prefersReducedMotion = shallowRef<boolean>(readInitialReducedMotion());

  let bootTimer: ReturnType<typeof setTimeout> | null = null;
  let motionMediaQuery: MediaQueryList | null = null;

  const thresholdAwakened = computed<boolean>(() => tvState.value !== 'OFF');
  const motionFrozen = computed<boolean>(
    () => paused.value || prefersReducedMotion.value
  );

  const activeProject = computed<Project | null>(() => {
    const id = openProjectId.value;
    if (!id) return null;
    return PROJECTS.find((p) => p.id === id) ?? null;
  });

  const activeModal = computed<ActiveModalState>(() => {
    if (openProjectId.value !== null) {
      return {
        kind: 'relic',
        relicId: openProjectId.value,
      };
    }
    if (activeChannelModal.value === 8) {
      return {
        kind: 'relic',
        relicId: 'experience',
        section: aboutSection.value,
      };
    }
    return null;
  });

  const activeDialogKind = computed<Phase1DialogKind>(() => {
    if (openProjectId.value !== null) return 'project';
    if (activeChannelModal.value !== null) return 'about';
    return null;
  });

  function clearBootTimer(): void {
    if (bootTimer !== null) {
      clearTimeout(bootTimer);
      bootTimer = null;
    }
  }

  function ensureWorld(): void {
    clearBootTimer();
    if (
      tvState.value === 'OFF' ||
      tvState.value === 'BOOTING' ||
      tvState.value === 'INTRO'
    ) {
      tvState.value = 'WORLD';
    }
  }

  function closeOverlays(): void {
    activeChannelModal.value = null;
    openProjectId.value = null;
    aboutSection.value = null;
    resetTurntableOffset();
  }

  function resolveBootedChannel(): number {
    if (activeChannelModal.value === 8) return 8;
    if (openProjectId.value !== null) {
      const idx = PROJECTS.findIndex((p) => p.id === openProjectId.value);
      if (idx !== -1) return idx + 1;
    }
    return currentChannel.value >= 1 && currentChannel.value <= 8 ? currentChannel.value : 1;
  }

  function powerOn(): void {
    clearBootTimer();
    tvState.value = 'BOOTING';
    bootTimer = setTimeout(() => {
      bootTimer = null;
      tvState.value = 'WORLD';
      currentChannel.value = resolveBootedChannel();
    }, 1400);
  }

  function powerOff(): void {
    clearBootTimer();
    tvState.value = 'OFF';
    currentChannel.value = 1;
    closeOverlays();
  }

  function skipIntro(): void {
    clearBootTimer();
    tvState.value = 'WORLD';
    currentChannel.value = resolveBootedChannel();
  }

  function changeChannel(ch: number): void {
    if (ch >= 1 && ch <= 8) {
      currentChannel.value = ch;
      ensureWorld();
      if (activeChannelModal.value === 8 && ch !== 8) {
        activeChannelModal.value = null;
        aboutSection.value = null;
      }
    }
  }

  function openAbout(section: string | null = null): void {
    // Set incoming modal before clearing outgoing project modal so activeDialogKind
    // transitions atomically without dipping to null.
    activeChannelModal.value = 8;
    currentChannel.value = 8;
    aboutSection.value = section;
    openProjectId.value = null;
    resetTurntableOffset();
    ensureWorld();
  }

  function closeAbout(): void {
    activeChannelModal.value = null;
    aboutSection.value = null;
  }

  function openProject(id: string): void {
    if (id === 'about' || id === 'experience' || id === 'resume') {
      openAbout(null);
      return;
    }
    if (!isProjectRelicId(id)) return;

    // Set incoming project id before clearing outgoing About modal so activeDialogKind
    // transitions atomically ('about' -> 'project') without unlocking #app.inert.
    resetTurntableOffset();
    openProjectId.value = id;
    activeChannelModal.value = null;
    aboutSection.value = null;

    const idx = PROJECTS.findIndex((p) => p.id === id);
    if (idx !== -1) {
      currentChannel.value = idx + 1;
    }
  }

  function closeProject(): void {
    openProjectId.value = null;
    resetTurntableOffset();
  }

  function openWork(): void {
    closeOverlays();
    currentChannel.value = 1;
    ensureWorld();
  }

  function navigate(target: string): void {
    const normalized = target.toLowerCase().replace(/^#/, '');
    if (Object.prototype.hasOwnProperty.call(ABOUT_HASHES, normalized)) {
      openAbout(ABOUT_HASHES[normalized]);
      if (typeof window !== 'undefined' && window.location.hash !== `#${normalized}`) {
        window.history.pushState(null, '', `#${normalized}`);
      }
      return;
    }
    if (
      normalized === 'projects' ||
      normalized === 'work' ||
      normalized === 'top'
    ) {
      openWork();
      if (typeof window !== 'undefined' && window.location.hash !== `#${normalized}`) {
        window.history.pushState(null, '', `#${normalized}`);
      }
    }
  }

  function syncFromHash(): void {
    if (typeof window === 'undefined') return;
    const hash = window.location.hash.toLowerCase().replace(/^#/, '');
    if (Object.prototype.hasOwnProperty.call(ABOUT_HASHES, hash)) {
      openAbout(ABOUT_HASHES[hash]);
    } else if (hash === 'projects' || hash === 'work' || hash === 'top') {
      openWork();
    }
  }

  function setHoveredRelic(id: LairTargetId | null): void {
    hoveredRelicId.value = id;
  }

  function togglePaused(): void {
    paused.value = !paused.value;
  }

  function setPaused(nextPaused: boolean): void {
    paused.value = nextPaused;
  }

  function setTurntableOffset(offset: TurntableOffset): void {
    turntableOffset.value = {
      yaw: offset.yaw,
      pitch: offset.pitch,
    };
  }

  function resetTurntableOffset(): void {
    if (
      turntableOffset.value.yaw !== 0 ||
      turntableOffset.value.pitch !== 0
    ) {
      turntableOffset.value = ZERO_TURNTABLE_OFFSET;
    }
  }

  function onMotionPreferenceChange(event: MediaQueryListEvent | MediaQueryList): void {
    prefersReducedMotion.value = event.matches;
  }

  onMounted(() => {
    if (typeof window === 'undefined') return;
    if (typeof window.matchMedia === 'function') {
      motionMediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      onMotionPreferenceChange(motionMediaQuery);
      motionMediaQuery.addEventListener('change', onMotionPreferenceChange);
    }
    window.addEventListener('hashchange', syncFromHash);
    syncFromHash();
  });

  onBeforeUnmount(() => {
    clearBootTimer();
    if (typeof window !== 'undefined') {
      window.removeEventListener('hashchange', syncFromHash);
    }
    motionMediaQuery?.removeEventListener('change', onMotionPreferenceChange);
    motionMediaQuery = null;
  });

  return {
    // Reactive state & computed selectors
    tvState: readonly(tvState),
    thresholdAwakened,
    currentChannel: readonly(currentChannel),
    openProjectId: readonly(openProjectId),
    activeProject,
    activeChannelModal: readonly(activeChannelModal),
    aboutSection: readonly(aboutSection),
    activeModal,
    activeDialogKind,
    hoveredRelicId: readonly(hoveredRelicId),
    turntableOffset: readonly(turntableOffset),
    paused,
    prefersReducedMotion: readonly(prefersReducedMotion),
    motionFrozen,

    // Actions
    powerOn,
    powerOff,
    skipIntro,
    changeChannel,
    openProject,
    closeProject,
    openAbout,
    closeAbout,
    openWork,
    navigate,
    syncFromHash,
    setHoveredRelic,
    togglePaused,
    setPaused,
    setTurntableOffset,
    resetTurntableOffset,
  };
}
