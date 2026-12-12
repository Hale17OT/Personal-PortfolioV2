<script setup lang="ts">
import { ref } from "vue";
import { useSound } from "../composables/useSound";

const props = defineProps<{
  name: string;
  location: string;
}>();

const firstName = props.name.split(" ")[0];
const { playClick } = useSound();

// Dual Engine Sandbox state
type EngineMode = 'code' | 'power';
const activeEngine = ref<EngineMode>('code');

const compilerFlags = ['validate', 'ast-tree', 'dependency-graph', 'deploy-gates'];
const activeFlag = ref('validate');

const setEngine = (mode: EngineMode) => {
  activeEngine.value = mode;
  playClick();
};

const setFlag = (flag: string) => {
  activeFlag.value = flag;
  playClick();
};

const activePipelineStep = ref(0);
const pipelineSteps = [
  {
    title: '01 / Canvas Frontends',
    tech: 'Power Apps · Power FX',
    summary: 'Responsive, tailored UIs deployed instantly to mobile and desktop without app store review cycles.',
    metric: '16+ Shipped UIs',
  },
  {
    title: '02 / Orchestration Flows',
    tech: 'Power Automate · Connectors',
    summary: 'Cloud workflows that automate cross-system approvals, ERP integrations, and notification pipelines.',
    metric: '99.9% Reliable Flows',
  },
  {
    title: '03 / Data Architecture',
    tech: 'Dataverse · Role-Based Security',
    summary: 'Enterprise relational data modeling with strict table permissions, audit logs, and row-level security.',
    metric: 'Audit-Proof Schemas',
  },
  {
    title: '04 / Executive Telemetry',
    tech: 'Power BI · DAX Modeling',
    summary: 'Actionable executive dashboards providing leadership with real-time operational KPI visibility.',
    metric: 'Real-time Analytics',
  },
];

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
  <section class="section" id="about">
    <div class="container">
      <div class="section-head">
        <div class="section-tag">
          <span class="tag-idx">02.</span>
          <span>THE DUAL-ENGINE APPROACH</span>
        </div>
        <h2 class="section-title">
          Why hire one discipline when you can get <em>both halves of the brain</em>?
        </h2>
        <p class="section-desc">
          Most organizations struggle with a false dilemma: spend 12 months writing custom code from scratch, or settle for brittle low-code templates. I build both ways—choosing the exact right architecture for each problem.
        </p>
      </div>

      <!-- Interactive Dual Engine Sandbox -->
      <div class="sandbox-container">
        <!-- Physical Switch Controls -->
        <div class="sandbox-switch-bar">
          <div class="switch-title">Architecture Explorer:</div>
          <div class="switch-pill">
            <button
              class="switch-btn"
              :class="{ active: activeEngine === 'code' }"
              type="button"
              @click="setEngine('code')"
            >
              <span class="engine-icon">⚡</span>
              <span>Native Software &amp; Systems</span>
              <span class="engine-sub">C# · TS · Flutter</span>
            </button>
            <button
              class="switch-btn"
              :class="{ active: activeEngine === 'power' }"
              type="button"
              @click="setEngine('power')"
            >
              <span class="engine-icon">🏢</span>
              <span>Enterprise Power Platform</span>
              <span class="engine-sub">Apps · Flows · Dataverse</span>
            </button>
          </div>
        </div>

        <!-- Sandbox Display Stage -->
        <div class="sandbox-stage" :class="activeEngine">
          <!-- State A: Custom Code Sandbox -->
          <div v-if="activeEngine === 'code'" class="sandbox-content">
            <div class="sandbox-left">
              <span class="sandbox-kicker">WHEN TO USE THIS ENGINE</span>
              <h3 class="sandbox-heading">Sub-second latency, offline-first mobile, and custom compilers.</h3>
              <p class="sandbox-text">
                When performance cannot be compromised, protocols are bespoke, or an app must work offline on flight lines or factory floors, I write production C#/.NET, TypeScript, and Flutter.
              </p>
              <div class="interactive-flags">
                <span class="flags-label">Click flag to inspect compiler output:</span>
                <div class="flag-buttons">
                  <button
                    v-for="flag in compilerFlags"
                    :key="flag"
                    class="flag-btn"
                    :class="{ active: activeFlag === flag }"
                    type="button"
                    @click="setFlag(flag)"
                  >
                    --{{ flag }}
                  </button>
                </div>
              </div>
            </div>

            <div class="sandbox-right terminal-box">
              <div class="terminal-bar">
                <span class="term-dot" />
                <span class="term-title">powercanvas-cli // v2.4.0</span>
                <span class="term-status">ACTIVE</span>
              </div>
              <div class="terminal-view">
                <div class="cmd-echo">
                  <span class="prompt">$</span> powercanvas compile --project ./solutions/v2 <span class="flag-highlight">--{{ activeFlag }}</span>
                </div>
                <div v-if="activeFlag === 'validate'" class="term-output">
                  <div class="log info">✔ [SCHEMA] Validating 24 Canvas component definitions... OK</div>
                  <div class="log info">✔ [GRAPH] Dependency tree resolved (0 circular refs, 14 nodes)</div>
                  <div class="log success">✔ [SECURITY] Persona permissions verified against Dataverse RBAC</div>
                  <div class="log highlight">→ Status: Ready to stage. 0 errors, 0 warnings. Execution: 28ms</div>
                </div>
                <div v-else-if="activeFlag === 'ast-tree'" class="term-output">
                  <div class="log tree">├── CanvasApp [MobileChecklist]</div>
                  <div class="log tree">│   ├── Screens: 6 (PreFlight, Inspection, Summary)</div>
                  <div class="log tree">│   └── DataContract: EtGroundSyncProvider [Offline-First]</div>
                  <div class="log tree">└── CloudFlow [Trigger: OnChecklistSigned]</div>
                  <div class="log highlight">→ AST Node Cache: 142 tokens indexed</div>
                </div>
                <div v-else-if="activeFlag === 'dependency-graph'" class="term-output">
                  <div class="log info">[DEPS] Computing topological order...</div>
                  <div class="log tree">[1] Dataverse: et_checklist_record</div>
                  <div class="log tree">[2] CustomConnector: EtGround_REST_v2</div>
                  <div class="log tree">[3] Flow: Et_SignOff_Approval</div>
                  <div class="log success">✔ Build artifact graph clean · Parallelism factor: 3x</div>
                </div>
                <div v-else class="term-output">
                  <div class="log info">[GATES] Evaluating staging deployment gates...</div>
                  <div class="log success">✔ Gate 1: Unit contract assertions passed</div>
                  <div class="log success">✔ Gate 2: Connection references mapped to environment variables</div>
                  <div class="log highlight">→ Solution package built: dist/Solution_v2.zip (ready for pipeline)</div>
                </div>
              </div>
            </div>
          </div>

          <!-- State B: Enterprise Power Platform Sandbox -->
          <div v-else class="sandbox-content">
            <div class="sandbox-left">
              <span class="sandbox-kicker">WHEN TO USE THIS ENGINE</span>
              <h3 class="sandbox-heading">Rapid business delivery, enterprise governance, and zero technical debt.</h3>
              <p class="sandbox-text">
                When business stakeholders need robust CRM pipelines, multi-level executive approvals, and relational data architecture shipped in weeks rather than quarters.
              </p>
              <div class="interactive-flags">
                <span class="flags-label">Click pipeline stage to inspect architecture:</span>
                <div class="pipeline-selector">
                  <button
                    v-for="(step, idx) in pipelineSteps"
                    :key="step.title"
                    class="pipe-btn"
                    :class="{ active: activePipelineStep === idx }"
                    type="button"
                    @click="
                      activePipelineStep = idx;
                      playClick();
                    "
                  >
                    <span>{{ step.title.split(' / ')[1] }}</span>
                  </button>
                </div>
              </div>
            </div>

            <div class="sandbox-right pipeline-box">
              <div class="pipe-header">
                <span class="pipe-tech">{{ pipelineSteps[activePipelineStep].tech }}</span>
                <span class="pipe-metric">{{ pipelineSteps[activePipelineStep].metric }}</span>
              </div>
              <h4 class="pipe-step-title">{{ pipelineSteps[activePipelineStep].title }}</h4>
              <p class="pipe-step-desc">{{ pipelineSteps[activePipelineStep].summary }}</p>

              <!-- Interactive Visual Architecture Flow -->
              <div class="visual-flow">
                <div
                  v-for="(s, i) in pipelineSteps"
                  :key="s.title"
                  class="flow-node"
                  :class="{ active: i === activePipelineStep, passed: i < activePipelineStep }"
                  @click="
                    activePipelineStep = i;
                    playClick();
                  "
                >
                  <span class="node-num">{{ i + 1 }}</span>
                  <span class="node-name">{{ s.title.split(' / ')[1] }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Bento Proof Grid -->
      <div class="bento-grid">
        <!-- Aviation Delivery -->
        <div class="bento-card" @mousemove="onMove">
          <div class="card-hud">
            <span class="hud-label">AVIATION OPERATIONS</span>
            <span class="status-badge live"><span class="pip" /> SHIPPED</span>
          </div>
          <div class="card-brand-label">Ethiopian Airlines</div>
          <h4 class="card-title-sm">Ground Safety Checklist</h4>
          <p class="card-desc-sm">
            Engineered and deployed an offline-tolerant pre-flight inspection client for airline ground crews. Built with Flutter, EtGround .NET integration, and Firebase auth. Used by staff for 8 months in production.
          </p>
          <div class="card-foot-metric">
            <span class="metric-val">8 MOS</span>
            <span class="metric-sub">Lived on Google Play Store</span>
          </div>
        </div>

        <!-- Enterprise Power Platform -->
        <div class="bento-card" @mousemove="onMove">
          <div class="card-hud">
            <span class="hud-label">ENTERPRISE DELIVERY</span>
            <span class="status-badge live"><span class="pip" /> PRODUCTION</span>
          </div>
          <div class="card-brand-label">Vision Vertex &amp; Clients</div>
          <h4 class="card-title-sm">Enterprise Delivery Portfolio</h4>
          <p class="card-desc-sm">
            End-to-end architecture across 16+ canvas Power Apps, mission-critical Power Automate integration flows, Dataverse security structures, and leadership Power BI reporting.
          </p>
          <div class="card-foot-metric">
            <span class="metric-val">16+</span>
            <span class="metric-sub">Enterprise Solution Modules Delivered</span>
          </div>
        </div>

        <!-- Developer Tooling -->
        <div class="bento-card" @mousemove="onMove">
          <div class="card-hud">
            <span class="hud-label">DEVELOPER TOOLING</span>
            <span class="status-badge dev"><span class="pip" /> OPEN SOURCE</span>
          </div>
          <div class="card-brand-label">CLI &amp; Compiler Toolkit</div>
          <h4 class="card-title-sm">PowerCanvas Engine</h4>
          <p class="card-desc-sm">
            Author of PowerCanvas, a TypeScript CLI bringing declarative Git-driven workflows, AST schema validation, and dependency graph generation to Power Platform delivery.
          </p>
          <div class="terminal-snippet">
            <code>$ powercanvas plan --target prod</code>
          </div>
        </div>

        <!-- Personal Credibility Telemetry -->
        <div class="bento-card" @mousemove="onMove">
          <div class="card-hud">
            <span class="hud-label">ENGINEERING PROFILE</span>
            <span class="hud-tag">ADDIS ABABA</span>
          </div>
          <div class="telemetry-grid">
            <div class="telemetry-stat">
              <span class="t-num">04+<small>YR</small></span>
              <span class="t-label">Industry Delivery</span>
            </div>
            <div class="telemetry-stat">
              <span class="t-num">04</span>
              <span class="t-label">Companies Shipped To</span>
            </div>
            <div class="telemetry-stat">
              <span class="t-num">03</span>
              <span class="t-label">Languages (EN · AM · AR)</span>
            </div>
            <div class="telemetry-stat">
              <span class="t-num">BSc</span>
              <span class="t-label">Software Eng. (AASTU)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.tag-idx {
  color: var(--brass);
}

/* Sandbox Container */
.sandbox-container {
  margin-bottom: 32px;
  border-radius: 14px;
  background: var(--bg-card);
  border: 1px solid var(--line-highlight);
  overflow: hidden;
  box-shadow: 0 16px 45px rgba(0, 0, 0, 0.7), 0 0 25px rgba(212, 175, 55, 0.08);
}

.sandbox-switch-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px;
  padding: 16px 24px;
  background: rgba(28, 22, 18, 0.95);
  border-bottom: 1px solid var(--line);
}

.switch-title {
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.1em;
  color: var(--fg-dim);
}

.switch-pill {
  display: flex;
  background: rgba(0, 0, 0, 0.4);
  padding: 4px;
  border-radius: 8px;
  border: 1px solid var(--line);
  gap: 4px;
}

.switch-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  border-radius: 6px;
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 600;
  color: var(--fg-dim);
  cursor: pointer;
  transition: all 200ms ease;
}

.switch-btn:hover {
  color: var(--fg);
}

.switch-btn.active {
  background: var(--brass);
  color: #14110e;
  font-weight: 700;
  box-shadow: 0 0 16px rgba(212, 175, 55, 0.35);
}

.engine-sub {
  font-size: 9px;
  opacity: 0.8;
  padding-left: 4px;
  border-left: 1px solid currentColor;
}

@media (max-width: 600px) {
  .engine-sub {
    display: none;
  }
}

/* Sandbox Stage */
.sandbox-stage {
  padding: 36px 32px;
}

.sandbox-content {
  display: grid;
  grid-template-columns: 1.1fr 1fr;
  gap: 36px;
  align-items: center;
}

@media (max-width: 900px) {
  .sandbox-content {
    grid-template-columns: 1fr;
    gap: 24px;
  }
}

.sandbox-kicker {
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: var(--brass);
  display: block;
  margin-bottom: 10px;
}

.sandbox-heading {
  font-size: clamp(22px, 2.2vw, 28px);
  font-weight: 700;
  letter-spacing: -0.03em;
  line-height: 1.25;
  color: var(--fg);
  margin-bottom: 14px;
}

.sandbox-text {
  font-size: 14px;
  line-height: 1.65;
  color: var(--fg-mute);
  margin-bottom: 24px;
}

.flags-label {
  display: block;
  font-family: var(--font-mono);
  font-size: 10px;
  color: var(--fg-dim);
  letter-spacing: 0.08em;
  margin-bottom: 8px;
}

.flag-buttons,
.pipeline-selector {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.flag-btn,
.pipe-btn {
  padding: 6px 12px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid var(--line);
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--fg-mute);
  cursor: pointer;
  transition: all 160ms ease;
}

.flag-btn:hover,
.pipe-btn:hover {
  border-color: var(--brass);
  color: var(--fg);
}

.flag-btn.active,
.pipe-btn.active {
  background: rgba(212, 175, 55, 0.16);
  border-color: var(--brass);
  color: var(--brass);
}

/* Terminal Box */
.terminal-box,
.pipeline-box {
  border-radius: 8px;
  background: #120e0b;
  border: 1px solid var(--line);
  overflow: hidden;
  box-shadow: inset 0 0 20px rgba(0, 0, 0, 0.8);
}

.terminal-bar,
.pipe-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  background: rgba(28, 22, 18, 0.85);
  border-bottom: 1px solid var(--line);
  font-family: var(--font-mono);
  font-size: 11px;
}

.term-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--brass);
  box-shadow: 0 0 6px var(--brass);
}

.term-title {
  color: var(--fg-dim);
}

.term-status {
  font-size: 9px;
  color: var(--emerald);
  font-weight: 600;
}

.terminal-view {
  padding: 18px 20px;
  font-family: var(--font-mono);
  font-size: 12px;
  line-height: 1.6;
}

.cmd-echo {
  color: #fff;
  margin-bottom: 14px;
  padding-bottom: 8px;
  border-bottom: 1px dashed rgba(255, 255, 255, 0.1);
}

.prompt {
  color: var(--brass);
  font-weight: 700;
  margin-right: 6px;
}

.flag-highlight {
  color: var(--brass);
}

.term-output {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.log.info { color: #c8baa6; }
.log.success { color: #86efac; }
.log.tree { color: #e0a96d; }
.log.highlight { color: var(--brass); font-weight: 600; margin-top: 6px; }

/* Pipeline Box */
.pipeline-box {
  padding: 24px;
}

.pipe-tech {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--brass);
  font-weight: 600;
}

.pipe-metric {
  font-family: var(--font-mono);
  font-size: 10px;
  color: var(--emerald);
  padding: 2px 6px;
  border-radius: 3px;
  background: rgba(77, 124, 87, 0.15);
  border: 1px solid rgba(77, 124, 87, 0.4);
}

.pipe-step-title {
  font-size: 20px;
  font-weight: 700;
  color: #fff;
  margin: 14px 0 8px;
}

.pipe-step-desc {
  font-size: 14px;
  line-height: 1.6;
  color: var(--fg-mute);
  margin-bottom: 24px;
}

.visual-flow {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
  padding-top: 16px;
  border-top: 1px solid var(--line);
}

.flow-node {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 10px 6px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid var(--line);
  cursor: pointer;
  transition: all 180ms ease;
  text-align: center;
}

.flow-node.active {
  border-color: var(--brass);
  background: rgba(212, 175, 55, 0.14);
}

.node-num {
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 700;
  color: var(--brass);
}

.node-name {
  font-size: 10px;
  color: var(--fg-dim);
  margin-top: 4px;
}

.flow-node.active .node-name {
  color: #fff;
  font-weight: 600;
}

/* Bento card styles */
.bento-card {
  grid-column: span 6;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

@media (max-width: 900px) {
  .bento-card {
    grid-column: span 12;
  }
}

.card-hud {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.hud-label {
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.1em;
  color: var(--brass);
}

.hud-tag {
  font-family: var(--font-mono);
  font-size: 10px;
  color: var(--fg-dim);
}

.card-brand-label {
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: var(--brass);
  text-transform: uppercase;
  margin-bottom: 6px;
}

.card-title-sm {
  font-size: 20px;
  font-weight: 700;
  letter-spacing: -0.025em;
  color: var(--fg);
  margin-bottom: 12px;
}

.card-desc-sm {
  font-size: 14px;
  line-height: 1.6;
  color: var(--fg-mute);
  margin-bottom: 20px;
}

.card-foot-metric {
  padding-top: 14px;
  border-top: 1px solid var(--line);
  display: flex;
  flex-direction: column;
}

.metric-val {
  font-family: var(--font-mono);
  font-size: 24px;
  font-weight: 700;
  color: var(--fg);
}

.metric-sub {
  font-size: 12px;
  color: var(--fg-dim);
  margin-top: 2px;
}

.terminal-snippet {
  margin-top: 14px;
  padding: 10px 14px;
  border-radius: 6px;
  background: rgba(20, 17, 14, 0.85);
  border: 1px solid var(--line);
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--brass);
}

.telemetry-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.telemetry-stat {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.t-num {
  font-family: var(--font-mono);
  font-size: 24px;
  font-weight: 800;
  color: var(--fg);
}

.t-num small {
  font-size: 12px;
  color: var(--brass);
  margin-left: 2px;
}

.t-label {
  font-size: 11px;
  color: var(--fg-dim);
}
</style>
