<script setup lang="ts">
import { PROJECTS } from '../data/content';
import ProjectCard from './ProjectCard.vue';

defineProps<{ layoutMode?: 'mosaic' | 'even' | 'thirds' }>();
const emit = defineEmits<{ (e: 'open', id: string): void }>();
</script>

<template>
  <section class="section drafting-section" id="projects">
    <div class="container">
      <div class="section-head">
        <div class="section-tag">
          <span class="tag-idx">01.</span>
          <span>FOLIO SPECIMENS · COLLECTION 01</span>
          <span class="tag-sep">/</span>
          <span>DRAFTING DESK</span>
        </div>
        <h2 class="section-title">
          Production software, developer tools &amp; <em>enterprise solutions</em>.
        </h2>
        <p class="section-desc">
          Seven systems engineered with deep attention to runtime reliability, architecture, and user experience. Each specimen dossier features a live interactive instrument—interact with it directly, or click the dossier to inspect architectural specifications.
        </p>

        <!-- Drafting Desk Architectural Ruler Bar -->
        <div class="drafting-ruler-bar" aria-hidden="true">
          <div class="ruler-segment">
            <span class="ruler-mark primary">№ 01—07</span>
            <span class="ruler-ticks">||||||||||||||||||||||||||||||||||||||||||||||||||||||||||||</span>
          </div>
          <div class="ruler-meta">
            <span>SPECIMEN ARCHIVE // BOLE · ADDIS ABABA [UTC+3]</span>
            <span class="ruler-sep">·</span>
            <span>HAND-CRAFTED RUNTIMES &amp; SYSTEMS</span>
          </div>
        </div>
      </div>

      <div class="bento-grid drafting-table-grid">
        <ProjectCard
          v-for="(p, i) in PROJECTS"
          :key="p.id"
          :p="p"
          :index="i"
          :layout-mode="layoutMode ?? 'mosaic'"
          @open="(id) => emit('open', id)"
        />
      </div>
    </div>
  </section>
</template>

<style scoped>
.drafting-section {
  position: relative;
}

.tag-idx {
  color: var(--brass);
  font-weight: 700;
  margin-right: 4px;
}

.tag-sep {
  color: var(--line-bright);
}

.drafting-ruler-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 24px;
  padding: 8px 14px;
  border-radius: 6px;
  background: rgba(28, 22, 18, 0.6);
  border: 1px solid var(--line);
  font-family: var(--font-mono);
  font-size: 10px;
  color: var(--fg-dim);
  user-select: none;
}

.ruler-segment {
  display: flex;
  align-items: center;
  gap: 12px;
}

.ruler-mark.primary {
  color: var(--brass);
  font-weight: 700;
  letter-spacing: 0.08em;
}

.ruler-ticks {
  letter-spacing: 2px;
  color: var(--line-bright);
  font-size: 8px;
  opacity: 0.6;
}

.ruler-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  letter-spacing: 0.06em;
}

.ruler-sep {
  color: var(--brass);
}

@media (max-width: 768px) {
  .ruler-ticks,
  .ruler-meta span:last-child,
  .ruler-sep {
    display: none;
  }
}
</style>
