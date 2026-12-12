<script setup lang="ts">
import { computed, ref } from 'vue';
import type { Project } from '../data/content';
import Arrow from './icons/Arrow.vue';
import { useSound } from '../composables/useSound';

const props = defineProps<{
  p: Project;
  index: number;
  layoutMode: 'mosaic' | 'even' | 'thirds';
}>();

const emit = defineEmits<{ (e: 'open', id: string): void }>();

const cardRef = ref<HTMLElement | null>(null);
const videoRef = ref<HTMLVideoElement | null>(null);
const isHovered = ref(false);
const activeStageView = ref<'toy' | 'video'>('toy');

const { playClick, previewProject, stopPreview } = useSound();

// ---------------------------------------------------------
// 1. FOLIO (Folder Icon Generator) STATE
// ---------------------------------------------------------
const folioStyle = ref<'mac' | 'win'>('mac');
const folioEmblem = ref<'code' | 'term' | 'gear' | 'spark'>('code');
const folioScale = ref(100);
const folioExported = ref(false);

const triggerFolioExport = () => {
  playClick();
  folioExported.value = true;
  setTimeout(() => { folioExported.value = false; }, 1800);
};

// ---------------------------------------------------------
// 2. CHECKLIST (Ethiopian Airlines Ground Safety) STATE
// ---------------------------------------------------------
const checklistItems = ref([
  { id: 1, text: 'Pitot static covers removed & clear', done: true },
  { id: 2, text: 'Hydraulic accumulator 3,000 PSI check', done: true },
  { id: 3, text: 'Landing gear ground safety pins stowed', done: true },
  { id: 4, text: 'EtGround .NET offline packet sync [ADD]', done: false },
]);

const toggleChecklistItem = (item: { id: number; text: string; done: boolean }) => {
  playClick();
  item.done = !item.done;
};

const checklistProgress = computed(() => {
  const doneCount = checklistItems.value.filter(i => i.done).length;
  return Math.round((doneCount / checklistItems.value.length) * 100);
});

// ---------------------------------------------------------
// 3. POWERCANVAS (AST Compiler Toolkit) STATE
// ---------------------------------------------------------
const compilerCmd = ref<'validate' | 'ast' | 'diff' | 'security'>('validate');

const setCompilerCmd = (cmd: 'validate' | 'ast' | 'diff' | 'security') => {
  playClick();
  compilerCmd.value = cmd;
};

// ---------------------------------------------------------
// 4. NINTH (Predictive Sports Analytics) STATE
// ---------------------------------------------------------
const inning = ref(8);
const runDiff = ref(1);
const runnersOn = ref<'empty' | 'on_base'>('on_base');

const setRunners = (val: 'empty' | 'on_base') => {
  playClick();
  runnersOn.value = val;
};

const projectedWinProbability = computed(() => {
  let prob = 50 + runDiff.value * 15;
  if (inning.value >= 7) prob += runDiff.value * 5;
  if (runnersOn.value === 'on_base') {
    prob += runDiff.value >= 0 ? 5 : -5;
  }
  return Math.min(99, Math.max(1, Math.round(prob)));
});

// ---------------------------------------------------------
// 5. MOVN (Logistics Quoting Engine) STATE
// ---------------------------------------------------------
const moveScope = ref<'studio' | '2bed' | 'office'>('2bed');
const moveDistance = ref(35);

const moveQuote = computed(() => {
  const base = moveScope.value === 'studio' ? 340 : moveScope.value === '2bed' ? 720 : 1580;
  const miles = Math.round(moveDistance.value * 2.8);
  const total = base + miles;
  const deposit = Math.round(total * 0.2);
  const crew = moveScope.value === 'studio' ? 2 : moveScope.value === '2bed' ? 3 : 5;
  return { total, deposit, crew };
});

// ---------------------------------------------------------
// 6. SHOPTR (Multi-Tenant Inventory Ledger) STATE
// ---------------------------------------------------------
const stockLevel = ref(24);
const auditLog = ref<string[]>([
  '17:28:10 UTC · DISPENSE -1 · Stk: 25 · Tenant: HQ · Hash: #8f3a',
  '17:24:05 UTC · RECEIVE +5 · Stk: 26 · Tenant: HQ · Hash: #e14b',
]);

const dispenseStock = () => {
  if (stockLevel.value <= 0) return;
  playClick();
  stockLevel.value--;
  const now = new Date().toTimeString().slice(0, 8);
  auditLog.value.unshift(`${now} UTC · DISPENSE -1 · Stk: ${stockLevel.value} · Tenant: HQ · Hash: #${Math.random().toString(16).slice(2, 6)}`);
  if (auditLog.value.length > 3) auditLog.value.pop();
};

const receiveStock = () => {
  playClick();
  stockLevel.value += 5;
  const now = new Date().toTimeString().slice(0, 8);
  auditLog.value.unshift(`${now} UTC · RECEIVE +5 · Stk: ${stockLevel.value} · Tenant: HQ · Hash: #${Math.random().toString(16).slice(2, 6)}`);
  if (auditLog.value.length > 3) auditLog.value.pop();
};

// ---------------------------------------------------------
// 7. POWER PLATFORM (Enterprise Architecture Switcher) STATE
// ---------------------------------------------------------
const enterpriseTier = ref<'apps' | 'flows' | 'dataverse' | 'bi'>('apps');

const setEnterpriseTier = (tier: 'apps' | 'flows' | 'dataverse' | 'bi') => {
  playClick();
  enterpriseTier.value = tier;
};

// ---------------------------------------------------------
// Card Layout & 3D Tilt
// ---------------------------------------------------------
const cardSpanClass = computed(() => {
  if (props.layoutMode === 'mosaic') {
    if (props.p.span === 'wide') return 'wide';
    if (props.p.span === 'tall') return 'tall';
  }
  return 'half';
});

const onMove = (e: MouseEvent) => {
  const el = cardRef.value;
  if (!el) return;
  const rect = el.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const mx = (x / rect.width) * 100;
  const my = (y / rect.height) * 100;
  
  const rx = -((y - rect.height / 2) / (rect.height / 2)) * 2;
  const ry = ((x - rect.width / 2) / (rect.width / 2)) * 2;

  el.style.setProperty('--mx', `${mx}%`);
  el.style.setProperty('--my', `${my}%`);
  el.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
  el.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
};

const onMouseEnter = () => {
  isHovered.value = true;
  if (videoRef.value && activeStageView.value === 'video') {
    videoRef.value.play().catch(() => {});
  }
  previewProject(props.p.id);
};

const onMouseLeave = () => {
  isHovered.value = false;
  if (videoRef.value) {
    videoRef.value.pause();
  }
  stopPreview();

  const el = cardRef.value;
  if (el) {
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
  }
};

const statusType = computed(() => {
  if (props.p.status === 'In development') return 'dev';
  return 'live';
});

const statusLabel = computed(() => {
  if (props.p.status) return props.p.status;
  if (props.p.id === 'checklist-app') return 'Play Store Shipped';
  return 'Production Delivered';
});

const dossierStamp = computed(() => {
  switch (props.p.id) {
    case 'checklist-app': return 'ET-AIRLINES // BOLE VERIFIED';
    case 'folder-icon-generator': return 'FOLIO STUDIO // NATIVE ICNS';
    case 'power-canvas': return 'AST ENGINE // COMPILED';
    case 'ninth': return 'MODEL LAB // VALIDATED';
    case 'movn': return 'DISPATCH CORE // DISPATCHED';
    case 'shoptr': return 'AUDIT LEDGER // MULTI-TENANT';
    case 'power-platform': return 'ENTERPRISE ARCH // SHIPPED';
    default: return 'ARCHITECTURAL DOSSIER';
  }
});

const onCardClick = () => {
  playClick();
  emit('open', props.p.id);
};
</script>

<template>
  <article
    ref="cardRef"
    class="project-bento-card tangible-dossier"
    :class="cardSpanClass"
    role="button"
    tabindex="0"
    :aria-label="`Read ${p.title} case study`"
    aria-haspopup="dialog"
    @keydown.enter="onCardClick"
    @keydown.space.prevent="onCardClick"
    @mousemove="onMove"
    @mouseenter="onMouseEnter"
    @mouseleave="onMouseLeave"
    @click="onCardClick"
  >
    <!-- Physical Dossier Brass Grommet -->
    <span class="dossier-grommet" aria-hidden="true">
      <span class="grommet-inner" />
    </span>

    <!-- Dossier Leather Header Tab -->
    <div class="dossier-tab-header" aria-hidden="true">
      <span class="dossier-tab-pill">
        <span class="dossier-brass-pip" />
        DOSSIER № {{ p.num }}
      </span>
      <span class="dossier-stamp-watermark">{{ dossierStamp }}</span>
    </div>

    <!-- Media / Interactive Micro-Tool Stage -->
    <div class="project-media-stage">
      
      <!-- Video Mode View -->
      <template v-if="activeStageView === 'video'">
        <video
          v-if="p.video"
          ref="videoRef"
          class="project-video-preview"
          :src="p.video"
          :poster="p.poster"
          muted
          loop
          playsinline
          preload="metadata"
          aria-hidden="true"
        />
        <img
          v-else-if="p.poster"
          class="project-poster-img"
          :src="p.poster"
          :alt="`${p.title} interface preview`"
          loading="lazy"
        />
      </template>

      <!-- ⚡ PLAYABLE MICRO-TOOL ENGINES ⚡ -->
      <div v-else class="playable-engine-container">
        
        <!-- 1. FOLIO (Folder Icon Generator) -->
        <div v-if="p.id === 'folder-icon-generator'" class="toy-stage folio-stage">
          <div class="toy-toolbar">
            <span class="toy-title">Folio · Live Icon Studio</span>
            <div class="toy-segmented">
              <button
                class="seg-btn"
                :class="{ active: folioStyle === 'mac' }"
                type="button"
                @click="folioStyle = 'mac'; playClick()"
              >
                macOS
              </button>
              <button
                class="seg-btn"
                :class="{ active: folioStyle === 'win' }"
                type="button"
                @click="folioStyle = 'win'; playClick()"
              >
                Windows 11
              </button>
            </div>
          </div>

          <div class="folio-preview-deck">
            <!-- Simulated Folder Graphics -->
            <div class="folio-folder-graphic" :class="folioStyle" :style="{ transform: `scale(${folioScale / 100})` }">
              <template v-if="folioStyle === 'mac'">
                <div class="mac-folder-tab" />
                <div class="mac-folder-front">
                  <span class="folder-emblem-glyph">
                    <span v-if="folioEmblem === 'code'">&lt;/&gt;</span>
                    <span v-else-if="folioEmblem === 'term'">&gt;_</span>
                    <span v-else-if="folioEmblem === 'gear'">⚙</span>
                    <span v-else>✦</span>
                  </span>
                </div>
              </template>
              <template v-else>
                <div class="win-folder-back" />
                <div class="win-folder-sheet" />
                <div class="win-folder-front">
                  <span class="folder-emblem-glyph win-glyph">
                    <span v-if="folioEmblem === 'code'">&lt;/&gt;</span>
                    <span v-else-if="folioEmblem === 'term'">&gt;_</span>
                    <span v-else-if="folioEmblem === 'gear'">⚙</span>
                    <span v-else>✦</span>
                  </span>
                </div>
              </template>
            </div>

            <!-- Emblem Controls -->
            <div class="folio-controls">
              <div class="emblem-group">
                <span class="ctrl-label">EMBLEM:</span>
                <button
                  v-for="emb in (['code', 'term', 'gear', 'spark'] as const)"
                  :key="emb"
                  class="emblem-btn"
                  :class="{ active: folioEmblem === emb }"
                  type="button"
                  @click="folioEmblem = emb; playClick()"
                >
                  {{ emb === 'code' ? '</>' : emb === 'term' ? '>_' : emb === 'gear' ? '⚙' : '✦' }}
                </button>
              </div>
              <div class="scale-group">
                <span class="ctrl-label">SCALE: {{ folioScale }}%</span>
                <input v-model.number="folioScale" type="range" min="80" max="120" step="5" class="toy-slider" @input="playClick" />
              </div>
              <button class="folio-export-action" type="button" @click="triggerFolioExport">
                {{ folioExported ? '✓ 512px ICO Rendered' : 'Simulate Export' }}
              </button>
            </div>
          </div>
        </div>

        <!-- 2. CHECKLIST (Ethiopian Airlines Pre-Flight Tarmac Inspection) -->
        <div v-else-if="p.id === 'checklist-app'" class="toy-stage checklist-stage">
          <div class="toy-toolbar">
            <span class="toy-title">Ethiopian Airlines · Pre-Flight Safety Verification</span>
            <span class="flight-pill" :class="{ ready: checklistProgress === 100 }">
              {{ checklistProgress === 100 ? 'Verified · Pushback Ready' : 'Pending Verification' }}
            </span>
          </div>

          <div class="checklist-interactive-grid">
            <div
              v-for="item in checklistItems"
              :key="item.id"
              class="check-row"
              :class="{ 'is-checked': item.done }"
              @click="toggleChecklistItem(item)"
            >
              <span class="check-box">{{ item.done ? '✓' : '' }}</span>
              <span class="check-text">{{ item.text }}</span>
            </div>
          </div>

          <div class="checklist-progress-bar">
            <div class="checklist-fill" :style="{ width: `${checklistProgress}%` }" />
            <span class="checklist-pct">{{ checklistProgress }}% Verified · EtGround .NET Sync Active</span>
          </div>
        </div>

        <!-- 3. POWERCANVAS (AST Solution Compiler CLI) -->
        <div v-else-if="p.id === 'power-canvas'" class="toy-stage compiler-stage">
          <div class="toy-toolbar">
            <span class="toy-title">PowerCanvas · Architecture Compiler</span>
            <div class="toy-segmented">
              <button
                v-for="cmd in (['validate', 'ast', 'diff', 'security'] as const)"
                :key="cmd"
                class="seg-btn"
                :class="{ active: compilerCmd === cmd }"
                type="button"
                @click="setCompilerCmd(cmd)"
              >
                {{ cmd }}
              </button>
            </div>
          </div>

          <div class="terminal-body-toy">
            <template v-if="compilerCmd === 'validate'">
              <div class="t-line"><span class="t-prompt">$</span> powercanvas compile --validate</div>
              <div class="t-line t-cyan">✓ Schema validation: 24 Canvas screens &amp; 8 Dataverse tables verified</div>
              <div class="t-line t-emerald">✓ 0 circular dependencies. Ready in 18ms.</div>
            </template>
            <template v-else-if="compilerCmd === 'ast'">
              <div class="t-line"><span class="t-prompt">$</span> powercanvas dump-ast --tree</div>
              <div class="t-line t-purple">[AST] Root(SolutionPackage)</div>
              <div class="t-line">  ├── Screen(SLOT_Dispatch) ➔ Dataverse(Flights)</div>
              <div class="t-line">  └── Flow(Approval_v3) ➔ Persona(GroundSupervisor)</div>
            </template>
            <template v-else-if="compilerCmd === 'diff'">
              <div class="t-line"><span class="t-prompt">$</span> powercanvas diff --env prod</div>
              <div class="t-line t-yellow">~ Modified: 2 Power Automate trigger policies</div>
              <div class="t-line t-cyan">+ Added: 1 Dataverse audit log column</div>
              <div class="t-line t-emerald">✓ 0 breaking schema changes detected.</div>
            </template>
            <template v-else>
              <div class="t-line"><span class="t-prompt">$</span> powercanvas audit --rbac</div>
              <div class="t-line t-emerald">✓ Persona RBAC verified across 4 security roles.</div>
              <div class="t-line">✓ 0 unauthorized Dataverse write paths found.</div>
            </template>
          </div>
        </div>

        <!-- 4. NINTH (Predictive Sports Analytics Lab) -->
        <div v-else-if="p.id === 'ninth'" class="toy-stage ninth-stage">
          <div class="toy-toolbar">
            <span class="toy-title">NINTH · Predictive Model Lab</span>
            <span class="prob-badge">{{ projectedWinProbability }}% Win Expectancy</span>
          </div>

          <div class="ninth-controls-deck">
            <div class="ninth-ctrl-row">
              <span class="ctrl-label">INNING:</span>
              <div class="toy-segmented">
                <button
                  v-for="inn in [5, 7, 8, 9]"
                  :key="inn"
                  class="seg-btn"
                  :class="{ active: inning === inn }"
                  type="button"
                  @click="inning = inn; playClick()"
                >
                  {{ inn }}th
                </button>
              </div>
            </div>

            <div class="ninth-ctrl-row">
              <span class="ctrl-label">RUN DIFF: {{ runDiff > 0 ? `+${runDiff}` : runDiff }}</span>
              <input v-model.number="runDiff" type="range" min="-3" max="3" step="1" class="toy-slider" @input="playClick" />
            </div>

            <div class="ninth-ctrl-row">
              <span class="ctrl-label">RUNNERS:</span>
              <div class="toy-segmented">
                <button class="seg-btn" :class="{ active: runnersOn === 'empty' }" type="button" @click="setRunners('empty')">Empty</button>
                <button class="seg-btn" :class="{ active: runnersOn === 'on_base' }" type="button" @click="setRunners('on_base')">On Base</button>
              </div>
            </div>
          </div>

          <div class="ninth-metrics-bar">
            <div class="prob-progress-bar">
              <div class="prob-fill" :style="{ width: `${projectedWinProbability}%` }" />
            </div>
            <div class="ninth-feature-weights">
              <span>Run Differential: 45%</span>
              <span>Inning Leverage: 35%</span>
              <span>Bullpen FIP: 20%</span>
            </div>
          </div>
        </div>

        <!-- 5. MOVN (Logistics Quoting & Dispatch Engine) -->
        <div v-else-if="p.id === 'movn'" class="toy-stage movn-stage">
          <div class="toy-toolbar">
            <span class="toy-title">Movn · Quote &amp; Dispatch Engine</span>
            <span class="quote-pill">${{ moveQuote.total }} Est. Total</span>
          </div>

          <div class="movn-controls-grid">
            <div class="movn-ctrl-col">
              <span class="ctrl-label">PROPERTY SCOPE:</span>
              <div class="toy-segmented">
                <button class="seg-btn" :class="{ active: moveScope === 'studio' }" type="button" @click="moveScope = 'studio'; playClick()">Studio</button>
                <button class="seg-btn" :class="{ active: moveScope === '2bed' }" type="button" @click="moveScope = '2bed'; playClick()">2-Bed</button>
                <button class="seg-btn" :class="{ active: moveScope === 'office' }" type="button" @click="moveScope = 'office'; playClick()">Office</button>
              </div>
            </div>

            <div class="movn-ctrl-col">
              <span class="ctrl-label">DISTANCE: {{ moveDistance }} MILES</span>
              <input v-model.number="moveDistance" type="range" min="10" max="80" step="5" class="toy-slider" @input="playClick" />
            </div>
          </div>

          <div class="movn-dispatch-status">
            <div class="movn-stat-item"><span>Crew:</span> <strong>{{ moveQuote.crew }} Movers</strong></div>
            <div class="movn-stat-item"><span>Deposit (20%):</span> <strong>${{ moveQuote.deposit }}</strong></div>
            <div class="movn-stat-item"><span>Status:</span> <strong>Auto-Quoted · Deposit Pending</strong></div>
          </div>
        </div>

        <!-- 6. SHOPTR (Multi-Tenant Inventory & Immutable Ledger) -->
        <div v-else-if="p.id === 'shoptr'" class="toy-stage shoptr-stage">
          <div class="toy-toolbar">
            <span class="toy-title">ShopTR · Stock Ledger &amp; Audit Log</span>
            <span class="stock-pill" :class="{ warn: stockLevel < 10 }">
              {{ stockLevel }} Units In Stock
            </span>
          </div>

          <div class="shoptr-action-row">
            <button class="stock-action-btn" type="button" @click="dispenseStock">
              - 1 Dispense
            </button>
            <button class="stock-action-btn restock" type="button" @click="receiveStock">
              + 5 Restock
            </button>
            <span class="tenant-tag">Tenant: HQ_East</span>
          </div>

          <div class="shoptr-log-window">
            <div v-for="(log, li) in auditLog" :key="li" class="log-row">
              {{ log }}
            </div>
          </div>
        </div>

        <!-- 7. POWER PLATFORM (Enterprise Architecture Switcher) -->
        <div v-else class="toy-stage pp-stage">
          <div class="toy-toolbar">
            <span class="toy-title">Enterprise Architecture · Solution Blueprint</span>
            <div class="toy-segmented">
              <button
                v-for="tier in (['apps', 'flows', 'dataverse', 'bi'] as const)"
                :key="tier"
                class="seg-btn"
                :class="{ active: enterpriseTier === tier }"
                type="button"
                @click="setEnterpriseTier(tier)"
              >
                {{ tier === 'apps' ? 'Apps' : tier === 'flows' ? 'Flows' : tier === 'dataverse' ? 'Dataverse' : 'BI' }}
              </button>
            </div>
          </div>

          <div class="pp-tier-display">
            <template v-if="enterpriseTier === 'apps'">
              <div class="pp-headline">16+ Production Canvas Solutions</div>
              <div class="pp-sub">Bespoke interfaces designed for enterprise frontline operators, warehouse staff, and management.</div>
            </template>
            <template v-else-if="enterpriseTier === 'flows'">
              <div class="pp-headline">Enterprise Cloud Orchestration</div>
              <div class="pp-sub">Mission-critical Power Automate flows executing multi-step approvals, automated routing, and third-party sync.</div>
            </template>
            <template v-else-if="enterpriseTier === 'dataverse'">
              <div class="pp-headline">Relational Dataverse Architecture</div>
              <div class="pp-sub">Enterprise-grade security models, normalized business tables, and role-based access control policies.</div>
            </template>
            <template v-else>
              <div class="pp-headline">Executive Leadership Telemetry</div>
              <div class="pp-sub">Power BI interactive dashboards aggregating operational records into real-time KPI intelligence.</div>
            </template>
          </div>

          <div class="pp-footer-badges">
            <span>✓ 16+ Solution Modules</span>
            <span>✓ 100+ Enterprise Users</span>
            <span>✓ 99.9% Uptime</span>
          </div>
        </div>

      </div>

      <!-- HUD Top Bar with View Switcher -->
      <div class="project-media-hud">
        <span class="project-hud-id">{{ p.num }}</span>
        <div class="view-switcher" @click.stop>
          <button
            class="switch-view-btn"
            :class="{ active: activeStageView === 'toy' }"
            type="button"
            @click="activeStageView = 'toy'; playClick()"
          >
            Interactive Tool
          </button>
          <button
            class="switch-view-btn"
            :class="{ active: activeStageView === 'video' }"
            type="button"
            @click="activeStageView = 'video'; playClick()"
          >
            Video Preview
          </button>
        </div>
      </div>
    </div>

    <!-- Content Details Block -->
    <div class="project-info-block">
      <div>
        <div class="project-meta-row">
          <span class="project-tag-mono">{{ p.tag }}</span>
          <span class="project-year-mono">{{ p.year }}</span>
        </div>

        <h3 class="project-headline">{{ p.title }}</h3>
        <p class="project-summary">{{ p.lede }}</p>
      </div>

      <div>
        <div class="project-stack-row">
          <span v-for="tech in p.stack.slice(0, 5)" :key="tech" class="tech-chip">
            {{ tech }}
          </span>
          <span v-if="p.stack.length > 5" class="tech-chip tech-chip-more">
            +{{ p.stack.length - 5 }}
          </span>
        </div>

        <div class="project-card-footer">
          <div class="project-role-status">
            <span :class="['status-badge', statusType]">
              <span class="pip" /> {{ statusLabel }}
            </span>
          </div>

          <span class="project-action-link">
            Explore Architectural Spec <Arrow :size="12" />
          </span>
        </div>
      </div>
    </div>
  </article>
</template>

<style scoped>
.project-bento-card {
  transform: perspective(1000px) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg));
  transition: transform 180ms ease, border-color 220ms ease, box-shadow 220ms ease;
  transform-style: preserve-3d;
}

/* Dossier Brass Grommet / Eyelet */
.dossier-grommet {
  position: absolute;
  top: 10px;
  right: 12px;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: radial-gradient(circle, #e6c875 0%, #b8972e 60%, #5a4816 100%);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.7), inset 0 1px 1px rgba(255, 255, 255, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 5;
  pointer-events: none;
}

.grommet-inner {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #14110e;
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.9);
}

/* Dossier Header Tab */
.dossier-tab-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 16px;
  background: linear-gradient(90deg, rgba(34, 27, 22, 0.95) 0%, rgba(24, 19, 15, 0.9) 100%);
  border-bottom: 1px solid var(--line);
  position: relative;
  z-index: 4;
}

.dossier-tab-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--brass);
}

.dossier-brass-pip {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--brass);
  box-shadow: 0 0 6px rgba(212, 175, 55, 0.6);
}

.dossier-stamp-watermark {
  font-family: var(--font-mono);
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: var(--fg-dim);
  padding: 2px 7px;
  border-radius: 3px;
  border: 1px dashed var(--line-bright);
  background: rgba(212, 175, 55, 0.05);
}

.project-media-stage {
  min-height: 250px;
}

.project-bento-card.wide .project-media-stage {
  min-height: 280px;
}

/* View Switcher in HUD */
.view-switcher {
  display: flex;
  gap: 3px;
  background: rgba(20, 17, 14, 0.92);
  padding: 3px;
  border-radius: 6px;
  border: 1px solid var(--line-bright);
  backdrop-filter: blur(8px);
}

.switch-view-btn {
  padding: 3px 9px;
  border-radius: 4px;
  font-family: var(--font-sans);
  font-size: 10px;
  font-weight: 500;
  letter-spacing: 0.02em;
  background: transparent;
  border: none;
  color: var(--fg-mute);
  cursor: pointer;
  transition: all 140ms ease;
}

.switch-view-btn:hover {
  color: #fff;
}

.switch-view-btn.active {
  background: var(--brass);
  color: #14110e;
  font-weight: 700;
}

/* Playable Engine Container */
.playable-engine-container {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  background: radial-gradient(circle at top right, rgba(34, 27, 22, 0.98), rgba(20, 17, 14, 0.98));
  padding: 44px 18px 14px;
  z-index: 2;
  overflow: hidden;
}

.toy-stage {
  display: flex;
  flex-direction: column;
  height: 100%;
  justify-content: space-between;
}

.toy-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.toy-title {
  font-family: var(--font-sans);
  font-size: 11px;
  font-weight: 600;
  color: #ffffff;
  letter-spacing: 0.01em;
}

.toy-segmented {
  display: flex;
  gap: 3px;
  background: rgba(0, 0, 0, 0.4);
  padding: 2px;
  border-radius: 5px;
  border: 1px solid var(--line);
}

.seg-btn {
  padding: 3px 8px;
  border-radius: 4px;
  font-family: var(--font-sans);
  font-size: 9.5px;
  font-weight: 500;
  background: transparent;
  border: none;
  color: var(--fg-mute);
  cursor: pointer;
  transition: all 120ms ease;
}

.seg-btn:hover {
  color: #fff;
}

.seg-btn.active {
  background: rgba(212, 175, 55, 0.18);
  color: var(--brass);
  border: 1px solid rgba(212, 175, 55, 0.35);
  font-weight: 600;
}

.ctrl-label {
  font-family: var(--font-sans);
  font-size: 9.5px;
  color: var(--fg-dim);
  font-weight: 500;
}

.toy-slider {
  accent-color: var(--brass);
  cursor: pointer;
  height: 4px;
}

/* FOLIO TOY */
.folio-preview-deck {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 8px 0;
}

.folio-folder-graphic {
  position: relative;
  width: 90px;
  height: 70px;
  flex-shrink: 0;
  transition: transform 0.2s ease;
}

.folio-folder-graphic.mac .mac-folder-tab {
  position: absolute;
  top: 0;
  left: 6px;
  width: 32px;
  height: 14px;
  background: #0066cc;
  border-radius: 4px 4px 0 0;
}

.folio-folder-graphic.mac .mac-folder-front {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 58px;
  background: linear-gradient(180deg, #1e88e5 0%, #1565c0 100%);
  border-radius: 6px;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.6), inset 0 1px 1px rgba(255, 255, 255, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
}

.folio-folder-graphic.win .win-folder-back {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 60px;
  background: #e6a817;
  border-radius: 4px;
}

.folio-folder-graphic.win .win-folder-sheet {
  position: absolute;
  top: 6px;
  left: 10px;
  right: 10px;
  height: 40px;
  background: #f8fafc;
  border-radius: 2px;
}

.folio-folder-graphic.win .win-folder-front {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 52px;
  background: linear-gradient(180deg, #ffc83b 0%, #f4b400 100%);
  border-radius: 4px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
}

.folder-emblem-glyph {
  font-family: var(--font-mono);
  font-size: 18px;
  font-weight: 800;
  color: rgba(255, 255, 255, 0.85);
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.5);
}

.win-glyph {
  color: #1e293b;
  text-shadow: none;
}

.folio-controls {
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1;
}

.emblem-group {
  display: flex;
  align-items: center;
  gap: 6px;
}

.emblem-btn {
  width: 24px;
  height: 20px;
  border-radius: 3px;
  font-family: var(--font-mono);
  font-size: 10px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid var(--line);
  color: #fff;
  cursor: pointer;
}

.emblem-btn.active {
  background: var(--brass);
  color: #14110e;
  font-weight: 700;
}

.scale-group {
  display: flex;
  align-items: center;
  gap: 10px;
}

.scale-group .toy-slider {
  width: 80px;
}

.folio-export-action {
  align-self: flex-start;
  padding: 4px 10px;
  border-radius: 4px;
  background: rgba(212, 175, 55, 0.16);
  border: 1px solid rgba(212, 175, 55, 0.4);
  font-family: var(--font-mono);
  font-size: 9px;
  font-weight: 700;
  color: var(--brass);
  cursor: pointer;
  transition: all 120ms ease;
}

.folio-export-action:hover {
  background: var(--brass);
  color: #14110e;
}

/* CHECKLIST TOY */
.flight-pill {
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 8px;
  font-weight: 700;
  letter-spacing: 0.05em;
  background: rgba(217, 119, 6, 0.22);
  border: 1px solid rgba(217, 119, 6, 0.45);
  color: #fbbf24;
}

.flight-pill.ready {
  background: rgba(77, 124, 87, 0.25);
  border-color: rgba(77, 124, 87, 0.5);
  color: #86efac;
}

.checklist-interactive-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  margin: 6px 0;
}

.check-row {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 6px 8px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid var(--line);
  cursor: pointer;
  transition: all 120ms ease;
}

.check-row:hover {
  background: rgba(255, 255, 255, 0.06);
}

.check-row.is-checked {
  border-color: rgba(77, 124, 87, 0.4);
  background: rgba(77, 124, 87, 0.08);
}

.check-box {
  width: 14px;
  height: 14px;
  border-radius: 3px;
  border: 1px solid var(--line-bright);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 9px;
  font-weight: 800;
  color: #86efac;
}

.check-row.is-checked .check-box {
  background: #4d7c57;
  color: #fff;
  border-color: #4d7c57;
}

.check-text {
  font-family: var(--font-mono);
  font-size: 9px;
  color: var(--fg);
  line-height: 1.2;
}

.checklist-progress-bar {
  position: relative;
  height: 18px;
  border-radius: 3px;
  background: rgba(0, 0, 0, 0.6);
  border: 1px solid var(--line);
  overflow: hidden;
  display: flex;
  align-items: center;
}

.checklist-fill {
  height: 100%;
  background: linear-gradient(90deg, #d97706, #4d7c57);
  transition: width 0.3s ease;
}

.checklist-pct {
  position: absolute;
  left: 8px;
  font-family: var(--font-mono);
  font-size: 8px;
  font-weight: 700;
  color: #fff;
}

/* COMPILER TOY */
.terminal-body-toy {
  padding: 8px 10px;
  border-radius: 4px;
  background: rgba(18, 14, 11, 0.95);
  border: 1px solid var(--line);
  font-family: var(--font-mono);
  font-size: 9.5px;
  line-height: 1.5;
}

.t-line { color: var(--fg-dim); }
.t-prompt { color: var(--brass); font-weight: 700; }
.t-cyan { color: #e5b869; }
.t-emerald { color: #86efac; }
.t-purple { color: #e0a96d; }
.t-yellow { color: #fbbf24; }

/* NINTH TOY */
.prob-badge {
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 9px;
  font-weight: 800;
  background: rgba(77, 124, 87, 0.2);
  border: 1px solid rgba(77, 124, 87, 0.45);
  color: #86efac;
}

.ninth-controls-deck {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 6px 0;
}

.ninth-ctrl-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.ninth-ctrl-row .toy-slider {
  width: 60px;
}

.ninth-metrics-bar {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.prob-progress-bar {
  height: 6px;
  border-radius: 3px;
  background: rgba(0, 0, 0, 0.6);
  border: 1px solid var(--line);
  overflow: hidden;
}

.prob-fill {
  height: 100%;
  background: linear-gradient(90deg, #d97706, #4d7c57);
  transition: width 0.25s ease;
}

.ninth-feature-weights {
  display: flex;
  justify-content: space-between;
  font-family: var(--font-mono);
  font-size: 8px;
  color: var(--fg-dim);
}

/* MOVN TOY */
.quote-pill {
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 9px;
  font-weight: 800;
  background: rgba(212, 175, 55, 0.18);
  color: var(--brass);
  border: 1px solid rgba(212, 175, 55, 0.4);
}

.movn-controls-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin: 6px 0;
}

.movn-ctrl-col {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.movn-dispatch-status {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 10px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.4);
  border: 1px solid var(--line);
  font-family: var(--font-mono);
  font-size: 8.5px;
}

.movn-stat-item span { color: var(--fg-dim); }
.movn-stat-item strong { color: #fff; margin-left: 4px; }

/* SHOPTR TOY */
.stock-pill {
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 9px;
  font-weight: 800;
  background: rgba(77, 124, 87, 0.2);
  color: #86efac;
  border: 1px solid rgba(77, 124, 87, 0.4);
}

.stock-pill.warn {
  background: rgba(239, 68, 68, 0.2);
  color: #f87171;
  border-color: rgba(239, 68, 68, 0.4);
}

.shoptr-action-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 4px 0;
}

.stock-action-btn {
  padding: 4px 10px;
  border-radius: 3px;
  font-family: var(--font-mono);
  font-size: 9px;
  font-weight: 700;
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid var(--line);
  color: #fff;
  cursor: pointer;
  transition: all 120ms ease;
}

.stock-action-btn:hover {
  background: rgba(255, 255, 255, 0.15);
}

.stock-action-btn.restock {
  background: rgba(77, 124, 87, 0.25);
  color: #86efac;
  border-color: rgba(77, 124, 87, 0.5);
}

.tenant-tag {
  font-family: var(--font-mono);
  font-size: 8.5px;
  color: var(--fg-dim);
  margin-left: auto;
}

.shoptr-log-window {
  padding: 6px 8px;
  border-radius: 3px;
  background: rgba(18, 14, 11, 0.9);
  border: 1px solid var(--line);
  font-family: var(--font-mono);
  font-size: 8px;
  color: var(--fg-mute);
  display: flex;
  flex-direction: column;
  gap: 3px;
}

/* POWER PLATFORM TOY */
.pp-tier-display {
  padding: 8px 10px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.4);
  border: 1px solid var(--line);
}

.pp-headline {
  font-size: 11px;
  font-weight: 700;
  color: #fff;
  margin-bottom: 2px;
}

.pp-sub {
  font-size: 9px;
  color: var(--fg-dim);
  line-height: 1.4;
}

.pp-footer-badges {
  display: flex;
  gap: 12px;
  font-family: var(--font-mono);
  font-size: 8.5px;
  color: var(--brass);
}
</style>
