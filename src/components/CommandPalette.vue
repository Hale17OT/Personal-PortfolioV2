<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, nextTick } from 'vue';
import { PROJECTS } from '../data/content';
import { useSound } from '../composables/useSound';

const props = defineProps<{
  theme: 'dark' | 'light';
}>();

const emit = defineEmits<{
  (e: 'open-project', id: string): void;
  (e: 'toggle-theme'): void;
}>();

const isOpen = ref(false);
const query = ref('');
const selectedIndex = ref(0);
const inputRef = ref<HTMLInputElement | null>(null);

const { soundEnabled, toggleSound, playClick } = useSound();

interface CommandItem {
  id: string;
  title: string;
  subtitle: string;
  category: 'Projects' | 'Actions' | 'Navigation';
  icon: string;
  badge?: string;
  action: () => void;
}

const copySuccess = ref(false);

const allCommands = computed<CommandItem[]>(() => {
  const projectItems: CommandItem[] = PROJECTS.map((p) => ({
    id: `project-${p.id}`,
    title: p.title,
    subtitle: p.lede,
    category: 'Projects',
    icon: '⚡',
    badge: p.year,
    action: () => {
      close();
      emit('open-project', p.id);
    },
  }));

  const actionItems: CommandItem[] = [
    {
      id: 'action-sound',
      title: soundEnabled.value ? 'Mute Sound Effects' : 'Enable Audio Score & UI Clicks',
      subtitle: soundEnabled.value ? 'Sound is currently active' : 'Play bespoke film scores & tactile feedback',
      category: 'Actions',
      icon: soundEnabled.value ? '🔊' : '🔇',
      badge: soundEnabled.value ? 'ON' : 'OFF',
      action: () => {
        toggleSound();
      },
    },
    {
      id: 'action-cv',
      title: 'Download Curriculum Vitae (PDF)',
      subtitle: 'Hallelujah-Abdissa-CV.pdf · Full-Stack & Power Platform',
      category: 'Actions',
      icon: '📄',
      badge: 'PDF',
      action: () => {
        close();
        window.open('/Hallelujah-Abdissa-CV.pdf', '_blank');
      },
    },
    {
      id: 'action-email',
      title: copySuccess.value ? 'Copied to Clipboard!' : 'Copy Direct Email Address',
      subtitle: 'haleabdissa17@gmail.com',
      category: 'Actions',
      icon: '✉',
      badge: copySuccess.value ? 'COPIED' : 'COPY',
      action: async () => {
        try {
          await navigator.clipboard.writeText('haleabdissa17@gmail.com');
          copySuccess.value = true;
          setTimeout(() => {
            copySuccess.value = false;
            close();
          }, 1200);
        } catch {
          window.location.href = 'mailto:haleabdissa17@gmail.com';
        }
      },
    },
    {
      id: 'action-theme',
      title: `Switch to ${props.theme === 'dark' ? 'Light' : 'Dark'} Mode`,
      subtitle: 'Toggle theme display',
      category: 'Actions',
      icon: props.theme === 'dark' ? '☀️' : '🌙',
      badge: 'THEME',
      action: () => {
        emit('toggle-theme');
      },
    },
  ];

  const navItems: CommandItem[] = [
    {
      id: 'nav-projects',
      title: 'Jump to Selected Work',
      subtitle: 'Seven production deployments',
      category: 'Navigation',
      icon: '↗',
      badge: '#01',
      action: () => {
        close();
        window.location.hash = '#projects';
      },
    },
    {
      id: 'nav-about',
      title: 'Jump to Dual-Engine Architecture',
      subtitle: 'Custom code vs. Power Platform thesis',
      category: 'Navigation',
      icon: '↗',
      badge: '#02',
      action: () => {
        close();
        window.location.hash = '#about';
      },
    },
    {
      id: 'nav-skills',
      title: 'Jump to Systems & Toolkit',
      subtitle: '.NET, TypeScript, Flutter, Power Platform, Azure',
      category: 'Navigation',
      icon: '↗',
      badge: '#03',
      action: () => {
        close();
        window.location.hash = '#skills';
      },
    },
    {
      id: 'nav-contact',
      title: 'Jump to Contact & Transmission',
      subtitle: 'Direct inquiry channel',
      category: 'Navigation',
      icon: '↗',
      badge: '#04',
      action: () => {
        close();
        window.location.hash = '#contact';
      },
    },
  ];

  return [...actionItems, ...projectItems, ...navItems];
});

const filteredCommands = computed(() => {
  const q = query.value.trim().toLowerCase();
  if (!q) return allCommands.value;
  return allCommands.value.filter(
    (item) =>
      item.title.toLowerCase().includes(q) ||
      item.subtitle.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
  );
});

const open = () => {
  isOpen.value = true;
  query.value = '';
  selectedIndex.value = 0;
  playClick();
  nextTick(() => {
    inputRef.value?.focus();
  });
};

const close = () => {
  isOpen.value = false;
  query.value = '';
};

const onKeyDown = (e: KeyboardEvent) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (isOpen.value) close();
    else open();
    return;
  }

  if (!isOpen.value) return;

  if (e.key === 'Escape') {
    e.preventDefault();
    close();
  } else if (e.key === 'ArrowDown') {
    e.preventDefault();
    selectedIndex.value = (selectedIndex.value + 1) % filteredCommands.value.length;
    playClick();
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    selectedIndex.value =
      (selectedIndex.value - 1 + filteredCommands.value.length) % filteredCommands.value.length;
    playClick();
  } else if (e.key === 'Enter') {
    e.preventDefault();
    const item = filteredCommands.value[selectedIndex.value];
    if (item) {
      playClick();
      item.action();
    }
  }
};

onMounted(() => {
  window.addEventListener('keydown', onKeyDown);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeyDown);
});

defineExpose({ open, close });
</script>

<template>
  <Teleport to="body">
    <Transition name="palette-fade">
      <div v-if="isOpen" class="palette-backdrop" @click="close">
        <div class="palette-modal" @click.stop>
          <!-- Search Header -->
          <div class="palette-input-wrap">
            <span class="palette-search-icon">⌘</span>
            <input
              ref="inputRef"
              v-model="query"
              class="palette-input"
              type="text"
              placeholder="Search deployments, commands, or navigation..."
              @input="selectedIndex = 0"
            />
            <span class="palette-esc-badge" @click="close">ESC</span>
          </div>

          <!-- Command List -->
          <div class="palette-list" role="listbox">
            <div
              v-if="filteredCommands.length === 0"
              class="palette-empty"
            >
              No matching commands or projects found.
            </div>

            <div
              v-for="(cmd, i) in filteredCommands"
              :key="cmd.id"
              class="palette-item"
              :class="{ active: i === selectedIndex }"
              role="option"
              :aria-selected="i === selectedIndex"
              @mouseenter="selectedIndex = i"
              @click="cmd.action"
            >
              <div class="item-left">
                <span class="item-icon">{{ cmd.icon }}</span>
                <div class="item-text">
                  <div class="item-title">{{ cmd.title }}</div>
                  <div class="item-subtitle">{{ cmd.subtitle }}</div>
                </div>
              </div>

              <div class="item-right">
                <span v-if="cmd.badge" class="item-badge">{{ cmd.badge }}</span>
                <span class="item-enter-hint">↵</span>
              </div>
            </div>
          </div>

          <!-- Footer Hints -->
          <div class="palette-footer">
            <div class="footer-hint">
              <span class="hint-key">↑</span>
              <span class="hint-key">↓</span>
              <span>Navigate</span>
            </div>
            <div class="footer-hint">
              <span class="hint-key">↵</span>
              <span>Execute</span>
            </div>
            <div class="footer-hint">
              <span class="hint-key">ESC</span>
              <span>Close</span>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.palette-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(14, 11, 9, 0.88);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  z-index: 1000;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 14vh;
  padding-left: 16px;
  padding-right: 16px;
}

.palette-modal {
  width: 100%;
  max-width: 640px;
  background: #1c1612;
  border: 1px solid rgba(212, 175, 55, 0.25);
  border-radius: 14px;
  box-shadow: 0 25px 60px rgba(0, 0, 0, 0.9), 0 0 0 1px rgba(212, 175, 55, 0.1);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.palette-input-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 20px;
  border-bottom: 1px solid var(--line);
  background: rgba(28, 22, 18, 0.8);
}

.palette-search-icon {
  font-size: 16px;
  color: var(--brass);
}

.palette-input {
  flex: 1;
  background: none;
  border: none;
  outline: none;
  color: #fff;
  font-family: var(--font-sans);
  font-size: 15px;
}

.palette-input::placeholder {
  color: var(--fg-dim);
}

.palette-esc-badge {
  font-family: var(--font-mono);
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid var(--line);
  color: var(--fg-mute);
  cursor: pointer;
}

.palette-list {
  max-height: 380px;
  overflow-y: auto;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.palette-empty {
  padding: 32px 20px;
  text-align: center;
  font-size: 14px;
  color: var(--fg-dim);
  font-family: var(--font-mono);
}

.palette-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  border-radius: 8px;
  cursor: pointer;
  transition: all 140ms ease;
}

.palette-item.active {
  background: rgba(212, 175, 55, 0.14);
  border: 1px solid rgba(212, 175, 55, 0.35);
}

.item-left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.item-icon {
  font-size: 14px;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid var(--line);
  color: var(--brass);
}

.item-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.item-title {
  font-size: 14px;
  font-weight: 600;
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.item-subtitle {
  font-size: 12px;
  color: var(--fg-mute);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.item-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.item-badge {
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 600;
  padding: 2px 6px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.06);
  color: #cbd5e1;
}

.item-enter-hint {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--fg-dim);
  opacity: 0;
  transition: opacity 140ms ease;
}

.palette-item.active .item-enter-hint {
  opacity: 1;
  color: var(--brass);
}

.palette-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 16px;
  padding: 10px 16px;
  border-top: 1px solid var(--line);
  background: rgba(20, 17, 14, 0.95);
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--fg-dim);
}

.footer-hint {
  display: flex;
  align-items: center;
  gap: 4px;
}

.hint-key {
  padding: 1px 5px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid var(--line);
  color: #94a3b8;
  font-size: 10px;
}

/* Transitions */
.palette-fade-enter-active,
.palette-fade-leave-active {
  transition: opacity 180ms ease, transform 180ms ease;
}

.palette-fade-enter-from,
.palette-fade-leave-to {
  opacity: 0;
  transform: scale(0.97);
}
</style>
