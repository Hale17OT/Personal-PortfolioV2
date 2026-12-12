<script setup lang="ts">
import { ref } from "vue";
import type { ThemeMode } from "../composables/useTheme";
import { useSound } from "../composables/useSound";

defineProps<{ theme: ThemeMode }>();
const emit = defineEmits<{
  (e: "toggle"): void;
  (e: "open-palette"): void;
  (e: "navigate", target: string): void;
}>();

const menuOpen = ref(false);
const { soundEnabled, toggleSound } = useSound();
</script>

<template>
  <header class="topbar">
    <a
      class="topbar-mark"
      href="#top"
      aria-label="Hallelujah Abdissa — home"
      @click.prevent="emit('navigate', 'top')"
    >
      <span class="mark-initials">HA</span>
      <span class="topbar-name">Hallelujah Abdissa</span>
      <span class="topbar-sub-role">Systems &amp; Architecture</span>
    </a>

    <nav class="topbar-nav" aria-label="Main navigation">
      <a href="#projects" @click.prevent="emit('navigate', 'projects')">Work</a>
      <a href="#about" @click.prevent="emit('navigate', 'about')">Architecture</a>
      <a href="#skills" @click.prevent="emit('navigate', 'skills')">Toolkit</a>
      <a href="#contact" @click.prevent="emit('navigate', 'contact')">Contact</a>
    </nav>

    <div class="topbar-right">
      <!-- Quick Command Launcher Pill -->
      <button
        class="cmd-k-trigger"
        type="button"
        aria-label="Open Command Palette"
        @click="emit('open-palette')"
      >
        <span class="cmd-icon">⌘</span>
        <span class="cmd-key">K</span>
        <span class="cmd-label">Search</span>
      </button>

      <!-- Audio Score Toggle with EQ Bars -->
      <button
        class="sound-toggle"
        :class="{ active: soundEnabled }"
        type="button"
        :aria-label="soundEnabled ? 'Mute sound score' : 'Enable sound score'"
        @click="toggleSound"
      >
        <span class="eq-bars">
          <i class="bar b1" />
          <i class="bar b2" />
          <i class="bar b3" />
        </span>
        <span class="sound-text">{{ soundEnabled ? 'Audio On' : 'Audio Off' }}</span>
      </button>

      <div class="topbar-status">
        <span class="pip" /> Available for Work
      </div>

      <button
        class="theme-toggle"
        type="button"
        aria-label="Toggle theme"
        :aria-pressed="theme === 'light'"
        @click="emit('toggle')"
      >
        <span class="puck" />
      </button>

      <button
        class="mobile-menu-toggle"
        :aria-expanded="menuOpen"
        aria-controls="mobile-nav"
        aria-label="Toggle navigation"
        @click="menuOpen = !menuOpen"
      >
        {{ menuOpen ? "✕" : "☰" }}
      </button>
    </div>

    <nav
      v-if="menuOpen"
      id="mobile-nav"
      class="mobile-navigation"
      aria-label="Mobile navigation"
      @keydown.esc="menuOpen = false"
    >
      <a
        v-for="item in ['projects', 'about', 'skills', 'contact']"
        :key="item"
        :href="`#${item}`"
        @click.prevent="
          menuOpen = false;
          emit('navigate', item);
        "
      >
        {{ item === "projects" ? "Work" : item === "about" ? "About" : item === "skills" ? "Toolkit" : "Contact" }}
      </a>
      <button
        class="mobile-cmd-btn"
        type="button"
        @click="
          menuOpen = false;
          emit('open-palette');
        "
      >
        Open Command Palette (⌘K)
      </button>
    </nav>
  </header>
</template>

<style scoped>
.topbar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 100;
  padding: 14px 32px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: rgba(20, 17, 14, 0.9);
  border-bottom: 1px solid var(--line);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  transition: background-color 300ms ease, border-color 300ms ease;
}

[data-theme="light"] .topbar {
  background: rgba(245, 239, 230, 0.92);
}

.topbar-mark {
  font-size: 13.5px;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--fg);
  cursor: pointer;
}

.mark-initials {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 6px;
  background: rgba(212, 175, 55, 0.16);
  border: 1px solid rgba(212, 175, 55, 0.38);
  color: var(--brass);
  font-family: var(--font-mono);
  font-size: 10.5px;
  font-weight: 700;
}

.topbar-name {
  font-family: var(--font-sans);
  letter-spacing: -0.01em;
}

.topbar-sub-role {
  font-family: var(--font-mono);
  font-size: 9px;
  padding: 2px 7px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid var(--line);
  border-radius: 999px;
  color: var(--fg-mute);
  letter-spacing: 0.04em;
}

@media (max-width: 1160px) {
  .topbar-sub-role {
    display: none;
  }
}

.topbar-nav {
  display: flex;
  gap: 32px;
  font-family: var(--font-sans);
  font-size: 13px;
  font-weight: 500;
  color: var(--fg-mute);
}

.topbar-nav a {
  display: inline-flex;
  align-items: center;
  transition: color 150ms ease;
}

.topbar-nav a:hover {
  color: #fff;
}

.topbar-right {
  display: flex;
  align-items: center;
  gap: 16px;
}

/* Cmd+K Quick Launcher Button */
.cmd-k-trigger {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 5px 10px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid var(--line);
  font-family: var(--font-sans);
  font-size: 11.5px;
  color: var(--fg-mute);
  cursor: pointer;
  transition: all 160ms ease;
}

.cmd-k-trigger:hover {
  background: rgba(255, 255, 255, 0.09);
  border-color: rgba(255, 255, 255, 0.2);
  color: #fff;
}

.cmd-icon {
  font-size: 12px;
  color: var(--fg-dim);
}

.cmd-label {
  font-size: 11px;
  color: var(--fg-mute);
  margin-left: 2px;
}

@media (max-width: 700px) {
  .cmd-label {
    display: none;
  }
}

/* Sound Toggle with Equalizer bars */
.sound-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 10px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid var(--line);
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.06em;
  color: var(--fg-dim);
  cursor: pointer;
  transition: all 180ms ease;
}

.sound-toggle:hover {
  border-color: var(--line-bright);
  color: var(--fg);
}

.sound-toggle.active {
  background: rgba(212, 175, 55, 0.16);
  border-color: rgba(212, 175, 55, 0.45);
  color: var(--brass);
}

.eq-bars {
  display: flex;
  align-items: flex-end;
  gap: 2px;
  height: 12px;
}

.bar {
  width: 2px;
  height: 4px;
  background: currentColor;
  border-radius: 1px;
  transition: height 180ms ease;
}

.sound-toggle.active .b1 {
  animation: eq-bounce 1s infinite alternate ease-in-out;
}
.sound-toggle.active .b2 {
  animation: eq-bounce 0.7s infinite alternate 0.2s ease-in-out;
}
.sound-toggle.active .b3 {
  animation: eq-bounce 1.2s infinite alternate 0.4s ease-in-out;
}

@keyframes eq-bounce {
  0% { height: 3px; }
  100% { height: 12px; }
}

@media (max-width: 900px) {
  .sound-toggle {
    display: none;
  }
}

.topbar-status {
  display: flex;
  align-items: center;
  gap: 8px;
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.06em;
  color: #34d399;
  background: rgba(16, 185, 129, 0.1);
  padding: 4px 10px;
  border-radius: 4px;
  border: 1px solid rgba(16, 185, 129, 0.3);
}

.topbar-status .pip {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #10b981;
  box-shadow: 0 0 8px #10b981;
  animation: pulse-pip 2s var(--ease-in-out) infinite;
}

.theme-toggle {
  width: 38px;
  height: 22px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid var(--line-bright);
  display: flex;
  align-items: center;
  padding: 2px;
  cursor: pointer;
  transition: all 200ms ease;
}

.theme-toggle:hover {
  border-color: var(--cyan);
}

.theme-toggle .puck {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--cyan);
  box-shadow: 0 0 10px var(--cyan-glow);
  transition: transform 220ms var(--ease-out), background 220ms;
}

[data-theme="light"] .theme-toggle .puck {
  transform: translateX(16px);
  background: #0284c7;
}

.mobile-menu-toggle {
  display: none;
  padding: 6px 10px;
  border-radius: 4px;
  border: 1px solid var(--line);
  font-size: 16px;
  color: var(--cyan);
  cursor: pointer;
}

.mobile-navigation {
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  padding: 24px;
  background: rgba(7, 9, 14, 0.98);
  backdrop-filter: blur(20px);
  display: grid;
  gap: 20px;
  text-transform: uppercase;
  font-family: var(--font-mono);
  font-size: 13px;
  letter-spacing: 0.1em;
  color: var(--fg);
  border-bottom: 1px solid var(--line-highlight);
}

.mobile-navigation a {
  padding: 8px 0;
  border-bottom: 1px solid var(--line);
}

.mobile-navigation a:hover {
  color: var(--cyan);
}

.mobile-cmd-btn {
  text-align: left;
  padding: 10px 14px;
  border-radius: 6px;
  background: rgba(56, 189, 248, 0.1);
  border: 1px solid rgba(56, 189, 248, 0.3);
  color: var(--cyan);
  font-family: var(--font-mono);
  font-size: 11px;
}

@media (max-width: 980px) {
  .topbar-nav {
    display: none;
  }
  .mobile-menu-toggle {
    display: block;
  }
  .topbar {
    padding: 12px 20px;
  }
  .topbar-status {
    display: none;
  }
}
</style>
