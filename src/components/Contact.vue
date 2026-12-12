<script setup lang="ts">
import { ref } from 'vue';
import type { SocialLink } from '../data/content';
import Arrow from './icons/Arrow.vue';

const props = defineProps<{ email: string; socials: SocialLink[] }>();

const copied = ref(false);

const copyEmail = async () => {
  try {
    await navigator.clipboard.writeText(props.email);
    copied.value = true;
    setTimeout(() => {
      copied.value = false;
    }, 2400);
  } catch {
    // fallback
    window.location.href = `mailto:${props.email}`;
  }
};
</script>

<template>
  <section class="section contact-section" id="contact">
    <div class="container">
      <div class="terminal-contact-card">
        <!-- Terminal Header -->
        <div class="terminal-hud">
          <div class="terminal-dots">
            <span class="dot red" />
            <span class="dot yellow" />
            <span class="dot green" />
          </div>
          <div class="terminal-title">COMMUNICATION DESK // ADDIS ABABA WORKBENCH</div>
          <div class="terminal-status">
            <span class="pip" /> OPEN FOR CONTRACT
          </div>
        </div>

        <!-- Terminal Body -->
        <div class="terminal-body">
          <div class="contact-tag">// GET IN TOUCH</div>
          <h2 class="contact-headline">
            Ready to architect something <em>exceptional</em>.
          </h2>
          <p class="contact-subtext">
            Taking on client contracts, architectural consulting, and full-stack engineering engagements. Let's discuss requirements, architecture, and timeline.
          </p>

          <!-- Interactive Mailbox Shell -->
          <div class="mail-shell">
            <div class="cli-row">
              <span class="cli-prompt">$</span>
              <span class="cli-command">mail --to</span>
              <span class="cli-email">{{ email }}</span>
            </div>

            <div class="mail-actions">
              <button
                class="btn-copy"
                type="button"
                :aria-label="`Copy email ${email} to clipboard`"
                @click="copyEmail"
              >
                <span class="copy-icon">⎘</span>
                <span>{{ copied ? 'COPIED TO CLIPBOARD!' : 'COPY ADDRESS' }}</span>
              </button>

              <a class="btn-send" :href="`mailto:${email}`">
                <span>SEND EMAIL MESSAGE</span>
                <Arrow :size="14" />
              </a>
            </div>
          </div>

          <!-- Socials Telemetry Grid -->
          <div class="socials-telemetry">
            <span class="socials-label">// DIRECT NETWORKS:</span>
            <div class="socials-list">
              <a
                v-for="s in socials"
                :key="s.label"
                class="social-pill"
                :href="s.href"
                :target="s.href.startsWith('http') ? '_blank' : undefined"
                :rel="s.href.startsWith('http') ? 'noopener' : undefined"
              >
                <span class="social-ping" />
                <span class="social-text">{{ s.label }}</span>
                <span class="social-arrow">↗</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.contact-section {
  padding-bottom: 80px;
}

.terminal-contact-card {
  border-radius: 14px;
  background: var(--bg-card);
  border: 1px solid var(--line-highlight);
  backdrop-filter: blur(20px);
  overflow: hidden;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.7), 0 0 30px rgba(212, 175, 55, 0.08);
}

.terminal-hud {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 24px;
  background: rgba(28, 22, 18, 0.95);
  border-bottom: 1px solid var(--line);
  font-family: var(--font-mono);
  font-size: 11px;
}

.terminal-dots {
  display: flex;
  gap: 8px;
}

.terminal-dots .dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
}

.terminal-dots .dot.red { background: #c2593f; }
.terminal-dots .dot.yellow { background: #d97706; }
.terminal-dots .dot.green { background: #4d7c57; }

.terminal-title {
  color: var(--fg-dim);
  letter-spacing: 0.08em;
}

@media (max-width: 600px) {
  .terminal-title {
    display: none;
  }
}

.terminal-status {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #86efac;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.06em;
}

.terminal-status .pip {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #4d7c57;
  box-shadow: 0 0 8px #4d7c57;
  animation: pulse-pip 2s infinite ease-in-out;
}

.terminal-body {
  padding: 56px 48px;
}

@media (max-width: 768px) {
  .terminal-body {
    padding: 36px 24px;
  }
}

.contact-tag {
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.12em;
  color: var(--brass);
  margin-bottom: 16px;
}

.contact-headline {
  font-size: clamp(32px, 4.4vw, 54px);
  font-weight: 800;
  letter-spacing: -0.04em;
  line-height: 1.1;
  color: var(--fg);
  margin-bottom: 16px;
  text-wrap: balance;
}

.contact-headline em {
  font-style: normal;
  color: var(--brass);
}

.contact-subtext {
  font-size: 16px;
  line-height: 1.6;
  color: var(--fg-mute);
  max-width: 600px;
  margin-bottom: 36px;
}

/* Mail Shell */
.mail-shell {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 20px;
  padding: 20px 24px;
  border-radius: 10px;
  background: rgba(18, 14, 11, 0.85);
  border: 1px solid var(--line);
  margin-bottom: 40px;
}

.cli-row {
  display: flex;
  align-items: center;
  gap: 12px;
  font-family: var(--font-mono);
  font-size: 15px;
}

.cli-prompt {
  color: var(--brass);
  font-weight: 700;
}

.cli-command {
  color: var(--fg-dim);
}

.cli-email {
  color: var(--fg);
  font-weight: 600;
}

.mail-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.btn-copy {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid var(--line);
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 600;
  color: var(--fg);
  letter-spacing: 0.05em;
  transition: all 180ms ease;
}

.btn-copy:hover {
  background: rgba(255, 255, 255, 0.1);
  border-color: var(--brass);
  color: var(--brass);
}

.btn-send {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 18px;
  border-radius: 6px;
  background: var(--brass);
  color: #14110e;
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.05em;
  box-shadow: 0 0 16px rgba(212, 175, 55, 0.3);
  transition: all 180ms ease;
}

.btn-send:hover {
  background: #e6c875;
  box-shadow: 0 0 24px rgba(212, 175, 55, 0.5);
  transform: translateY(-2px);
}

/* Socials Telemetry */
.socials-telemetry {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.socials-label {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--fg-dim);
  letter-spacing: 0.08em;
}

.socials-list {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.social-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid var(--line);
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--fg-mute);
  transition: all 180ms ease;
}

.social-pill:hover {
  background: rgba(212, 175, 55, 0.08);
  border-color: var(--brass);
  color: var(--fg);
  transform: translateY(-2px);
}

.social-ping {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--brass);
  box-shadow: 0 0 6px rgba(212, 175, 55, 0.5);
}

.social-arrow {
  color: var(--fg-dim);
  font-size: 11px;
}
</style>
