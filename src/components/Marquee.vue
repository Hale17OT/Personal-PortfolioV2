<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{ words: string[]; reverse?: boolean }>();

const items = computed(() => [
  ...props.words,
  ...props.words,
  ...props.words,
  ...props.words,
]);
</script>

<template>
  <div :class="['telemetry-stream', { reverse }]" aria-hidden="true">
    <div class="telemetry-track">
      <span
        v-for="(w, i) in items"
        :key="i"
        class="telemetry-item"
      >
        <span class="telemetry-bracket">//</span>
        <span class="telemetry-word">{{ w }}</span>
        <span class="telemetry-dot">✳</span>
      </span>
    </div>
  </div>
</template>

<style scoped>
.telemetry-stream {
  position: relative;
  width: 100%;
  overflow: hidden;
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
  padding: 11px 0;
  background: rgba(7, 9, 14, 0.82);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  user-select: none;
}

[data-theme="light"] .telemetry-stream {
  background: rgba(241, 245, 249, 0.85);
}

.telemetry-track {
  display: flex;
  width: max-content;
  animation: stream-scroll 42s linear infinite;
  gap: 32px;
  align-items: center;
}

.telemetry-stream.reverse .telemetry-track {
  animation-direction: reverse;
}

@keyframes stream-scroll {
  to {
    transform: translateX(-50%);
  }
}

.telemetry-item {
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--fg-mute);
  display: inline-flex;
  align-items: center;
  gap: 12px;
  white-space: nowrap;
}

.telemetry-bracket {
  color: var(--cyan);
  opacity: 0.8;
}

.telemetry-word {
  color: var(--fg);
  transition: color 180ms ease;
}

.telemetry-item:hover .telemetry-word {
  color: var(--cyan);
}

.telemetry-dot {
  color: var(--fg-dim);
  font-size: 10px;
}
</style>
