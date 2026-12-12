<script setup lang="ts">
import { SKILLS } from '../data/content';
import PhysicsPlayground from './PhysicsPlayground.vue';

const onMove = (e: MouseEvent) => {
  const target = (e.currentTarget as HTMLElement);
  if (!target) return;
  const rect = target.getBoundingClientRect();
  const mx = ((e.clientX - rect.left) / rect.width) * 100;
  const my = ((e.clientY - rect.top) / rect.height) * 100;
  target.style.setProperty("--mx", `${mx}%`);
  target.style.setProperty("--my", `${my}%`);
};
</script>

<template>
  <section class="section" id="skills">
    <div class="container">
      <div class="section-head">
        <div class="section-tag">
          <span class="tag-idx">03.</span>
          <span>SYSTEM RUNTIMES &amp; TOOLKIT</span>
        </div>
        <h2 class="section-title">
          Production-hardened <em>toolchains</em> &amp; enterprise infrastructure.
        </h2>
        <p class="section-desc">
          Zero bloat. Only the runtimes, languages, and enterprise frameworks battle-tested across real client engagements and high-reliability systems.
        </p>
      </div>

      <div class="stack-grid">
        <div
          v-for="(s, idx) in SKILLS"
          :key="s.title"
          class="bento-card stack-tier-card"
          @mousemove="onMove"
        >
          <div class="tier-hud">
            <span class="tier-code">TIER 0{{ idx + 1 }}</span>
            <span class="tier-badge">{{ idx === 0 ? 'CUSTOM RUNTIMES' : idx === 1 ? 'ENTERPRISE ECOSYSTEM' : 'SYSTEM ARCHITECTURE' }}</span>
          </div>

          <h3 class="tier-title">{{ s.title }}</h3>

          <ul class="tier-item-list">
            <li v-for="item in s.items" :key="item" class="tier-item">
              <span class="tier-item-dot" />
              <span class="tier-item-name">{{ item }}</span>
            </li>
          </ul>

          <div class="tier-foot">
            <span class="tier-foot-status">READY FOR PRODUCTION</span>
          </div>
        </div>
      </div>

      <!-- Interactive 60fps Physics Playground -->
      <PhysicsPlayground />
    </div>
  </section>
</template>

<style scoped>
.tag-idx {
  color: var(--brass);
}

.stack-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 20px;
}

@media (max-width: 900px) {
  .stack-grid {
    grid-template-columns: 1fr;
  }
}

.stack-tier-card {
  grid-column: span 1 !important;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-height: 380px;
}

.tier-hud {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.tier-code {
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 700;
  color: var(--brass);
  letter-spacing: 0.1em;
}

.tier-badge {
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.08em;
  color: var(--fg-dim);
  padding: 2px 6px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid var(--line);
}

.tier-title {
  font-size: 24px;
  font-weight: 700;
  letter-spacing: -0.025em;
  color: var(--fg);
  margin-bottom: 24px;
}

.tier-item-list {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 30px;
}

.tier-item {
  display: flex;
  align-items: center;
  gap: 12px;
  font-family: var(--font-mono);
  font-size: 13px;
  color: var(--fg-mute);
  padding: 8px 12px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid var(--line);
  transition: all 180ms ease;
}

.tier-item:hover {
  background: rgba(212, 175, 55, 0.08);
  border-color: rgba(212, 175, 55, 0.35);
  color: var(--fg);
  transform: translateX(4px);
}

.tier-item-dot {
  width: 6px;
  height: 6px;
  border-radius: 2px;
  background: var(--brass);
  box-shadow: 0 0 6px rgba(212, 175, 55, 0.5);
}

.tier-foot {
  padding-top: 16px;
  border-top: 1px solid var(--line);
}

.tier-foot-status {
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.1em;
  color: var(--emerald);
}
</style>
