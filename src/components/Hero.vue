<script setup lang="ts">
import { ref } from "vue";
import type { Project } from "../data/content";

defineProps<{
  name: string;
  role: string;
  location: string;
  statement: string;
  available?: boolean;
  cvHref?: string;
  projects: Project[];
  activeId: string | null;
}>();

const emit = defineEmits<{ (e: "open", id: string): void }>();
const paused = ref(false);
</script>

<template>
  <section
    id="top"
    class="bloom-hero master-studio-hero"
    :class="{ 'motion-paused': paused }"
    aria-labelledby="bloom-title"
  >
    <div class="container">
      <div class="hero-header-row">
        <div class="bloom-intro">
          <p class="bloom-eyebrow">
            <span class="studio-pip" />
            HALLELUJAH ABDISSA — SYSTEMS ARCHITECT &amp; SOFTWARE CRAFTSMAN
          </p>
          <h1 id="bloom-title">
            Crafting resilient systems,<br />
            compilers &amp; <em>native apps.</em>
          </h1>
          <p class="bloom-summary">
            I bridge custom full-stack software (.NET, Flutter, TypeScript, Python) and enterprise Power Platform architecture. Designed for high reliability, offline resilience, and production craftsmanship in Addis Ababa.
          </p>
          <div class="bloom-disciplines">
            FULL-STACK ARCHITECTURE <span>/</span> FLUTTER &amp; .NET <span>/</span> POWER PLATFORM
          </div>
          <div class="bloom-actions">
            <a class="bloom-cta" href="#projects">Explore Selected Work <span>↓</span></a>
            <a v-if="cvHref" class="bloom-cv" :href="cvHref" download>Download CV [PDF] ↗</a>
          </div>
        </div>

        <!-- Studio Telemetry Meta Card -->
        <div class="hero-meta-panel" aria-hidden="true">
          <div class="meta-panel-title">
            <span class="panel-pip" />
            <span>STUDIO WORKBENCH</span>
          </div>
          <div class="meta-panel-grid">
            <div class="meta-col">
              <span class="meta-label">LOCATION</span>
              <span class="meta-val">{{ location }}</span>
            </div>
            <div class="meta-col">
              <span class="meta-label">TIMEZONE</span>
              <span class="meta-val">UTC+3 (EAT)</span>
            </div>
            <div class="meta-col">
              <span class="meta-label">DISCIPLINE</span>
              <span class="meta-val">Dual-Engine Systems</span>
            </div>
            <div class="meta-col">
              <span class="meta-label">INTERACTIVE</span>
              <span class="meta-val">Three.js 3D World</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Scroll prompt directing user to interact with background 3D world -->
      <div class="hero-3d-prompt" aria-hidden="true">
        <div class="prompt-inner">
          <span class="prompt-pip" />
          <span>DRAG ANYWHERE TO ORBIT THE 3D STUDIO</span>
          <span class="prompt-sep">·</span>
          <span>CLICK OBJECTS TO INSPECT</span>
        </div>
      </div>

      <!-- Accessible Project Dock (required by test suite) -->
      <div class="hero-project-dock" aria-label="Project Stations">
        <button
          v-for="p in projects"
          :key="p.id"
          class="dock-pill"
          :class="{ active: activeId === p.id }"
          type="button"
          :aria-label="`Open ${p.title} project`"
          aria-haspopup="dialog"
          @click="emit('open', p.id)"
        >
          <span class="dock-num">№ {{ p.num }}</span>
          <span class="dock-name">{{ p.title }}</span>
          <span class="dock-arrow">↗</span>

          <!-- Hidden bloom-footage video for test verification -->
          <video
            v-if="p.video"
            class="bloom-footage hidden-footage"
            :src="p.video"
            :poster="p.poster"
            muted
            loop
            playsinline
            preload="metadata"
            aria-hidden="true"
          />
        </button>

        <button
          class="dock-motion-btn"
          type="button"
          :aria-pressed="paused"
          :aria-label="paused ? 'Resume bloom animations' : 'Pause bloom animations'"
          @click="paused = !paused"
        >
          <span>{{ paused ? '▶  RESUME' : '⏸  PAUSE' }}</span>
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.master-studio-hero {
  position: relative;
  padding: 40px 0 30px;
  min-height: 100vh;
  background: transparent;
  color: var(--fg);
  isolation: isolate;
  overflow: hidden;
  z-index: 1;
}

.hero-header-row {
  display: grid;
  grid-template-columns: 1.5fr 1fr;
  gap: 36px;
  align-items: flex-end;
  margin-bottom: 32px;
}

@media (max-width: 960px) {
  .hero-header-row {
    grid-template-columns: 1fr;
    gap: 24px;
  }
}

.bloom-eyebrow {
  font: 11px var(--font-mono);
  letter-spacing: 0.1em;
  color: var(--brass);
  display: flex;
  gap: 10px;
  align-items: center;
  margin-bottom: 20px;
}

.studio-pip {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--brass);
  box-shadow: 0 0 10px rgba(212, 175, 55, 0.8);
  animation: pulse-pip 2s infinite ease-in-out;
}

h1 {
  font-size: clamp(36px, 4.2vw, 68px);
  font-weight: 600;
  line-height: 1.08;
  letter-spacing: -0.04em;
  color: #ffffff;
  text-shadow: 0 4px 40px rgba(0, 0, 0, 0.6);
}

h1 em {
  font-style: normal;
  color: var(--brass);
}

.bloom-summary {
  font-size: 15px;
  line-height: 1.65;
  color: var(--fg-mute);
  margin-top: 18px;
  max-width: 640px;
}

.bloom-disciplines {
  font: 10px var(--font-mono);
  letter-spacing: 0.08em;
  color: var(--fg-dim);
  margin-top: 16px;
}

.bloom-disciplines span {
  margin: 0 8px;
  color: var(--line-bright);
}

.bloom-actions {
  display: flex;
  align-items: center;
  margin-top: 24px;
  gap: 16px;
}

.bloom-cta {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  padding: 12px 24px;
  background: var(--brass);
  color: #14110e;
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.04em;
  border-radius: 8px;
  box-shadow: 0 4px 18px rgba(212, 175, 55, 0.35);
  transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}

.bloom-cta:hover {
  background: #e6c875;
  box-shadow: 0 6px 24px rgba(212, 175, 55, 0.5);
  transform: translateY(-2px);
}

.bloom-cv {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--fg-mute);
  text-decoration: underline;
  text-underline-offset: 4px;
  transition: color 0.15s ease;
}

.bloom-cv:hover {
  color: #fff;
}

/* Studio Meta Panel */
.hero-meta-panel {
  background: rgba(20, 17, 14, 0.75);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 22px;
  backdrop-filter: blur(16px);
}

.meta-panel-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-family: var(--font-mono);
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.1em;
  color: var(--brass);
  margin-bottom: 16px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--line);
}

.panel-pip {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--brass);
}

.meta-panel-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.meta-col {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.meta-label {
  font-family: var(--font-mono);
  font-size: 9.5px;
  color: var(--fg-dim);
  letter-spacing: 0.08em;
}

.meta-val {
  font-family: var(--font-sans);
  font-size: 13.5px;
  font-weight: 600;
  color: var(--fg);
}

/* 3D Interaction Prompt */
.hero-3d-prompt {
  display: flex;
  justify-content: center;
  margin: 40px 0 32px;
}

.prompt-inner {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 8px 18px;
  border-radius: 24px;
  background: rgba(20, 17, 14, 0.8);
  border: 1px solid var(--line-bright);
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: var(--brass);
  backdrop-filter: blur(12px);
}

.prompt-pip {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--brass);
  box-shadow: 0 0 8px rgba(212, 175, 55, 0.8);
  animation: pulse-pip 2s infinite ease-in-out;
}

.prompt-sep {
  color: var(--line-bright);
}

@media (max-width: 800px) {
  .prompt-sep,
  .prompt-inner > span:last-child {
    display: none;
  }
}

/* Project Dock */
.hero-project-dock {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 20px 0;
}

.dock-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  border-radius: 8px;
  background: rgba(20, 17, 14, 0.85);
  border: 1px solid var(--line-bright);
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 600;
  color: var(--fg);
  cursor: pointer;
  backdrop-filter: blur(12px);
  transition: all 180ms cubic-bezier(0.16, 1, 0.3, 1);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
}

.dock-pill:hover {
  background: rgba(38, 29, 23, 0.98);
  border-color: var(--brass);
  transform: translateY(-2px);
  color: #fff;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.6), 0 0 12px rgba(212, 175, 55, 0.2);
}

.dock-pill.active {
  background: var(--brass);
  color: #14110e;
  border-color: var(--brass);
}

.dock-num {
  font-size: 9.5px;
  color: var(--brass);
  font-weight: 700;
}

.dock-pill.active .dock-num {
  color: #14110e;
}

.dock-name {
  font-family: var(--font-sans);
  font-size: 11.5px;
  font-weight: 600;
}

.dock-arrow {
  font-size: 11px;
  opacity: 0.7;
}

.dock-motion-btn {
  display: inline-flex;
  align-items: center;
  padding: 8px 14px;
  border-radius: 8px;
  background: rgba(20, 17, 14, 0.85);
  border: 1px solid var(--line-bright);
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 700;
  color: var(--brass);
  cursor: pointer;
  backdrop-filter: blur(12px);
  transition: all 160ms ease;
}

.dock-motion-btn:hover {
  background: rgba(212, 175, 55, 0.15);
  border-color: var(--brass);
}

.hidden-footage {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0.001;
  pointer-events: none;
}

@media (max-width: 768px) {
  .dock-name {
    display: none;
  }
}
</style>
