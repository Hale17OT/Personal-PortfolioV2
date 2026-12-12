<script setup lang="ts">
const year = new Date().getFullYear();
</script>

<template>
  <footer class="cyber-footer">
    <div class="container footer-container">
      <div class="footer-left">
        <span class="footer-copy">© {{ year }} HALLELUJAH ABDISSA</span>
        <span class="footer-dot">/</span>
        <span class="footer-license">INDEPENDENT SYSTEMS CONSULTANT</span>
      </div>

      <div class="footer-center">
        <span class="footer-status-pip" />
        <span>SYSTEM OPERATIONAL // ADDIS ABABA [UTC+3]</span>
      </div>

      <div class="footer-right">
        <a class="footer-back-to-top" href="#top">
          <span>RETURN_TO_TOP</span>
          <span class="top-arrow">↑</span>
        </a>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.cyber-footer {
  border-top: 1px solid var(--line);
  padding: 32px 0 40px;
  background: rgba(5, 7, 10, 0.95);
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--fg-dim);
}

.footer-container {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
}

.footer-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.footer-copy {
  color: var(--fg-mute);
  font-weight: 600;
  letter-spacing: 0.05em;
}

.footer-dot {
  color: var(--fg-faint);
}

.footer-center {
  display: flex;
  align-items: center;
  gap: 8px;
  letter-spacing: 0.08em;
}

.footer-status-pip {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--emerald);
  box-shadow: 0 0 6px var(--emerald);
}

.footer-back-to-top {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--cyan);
  letter-spacing: 0.08em;
  padding: 6px 12px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid var(--line);
  transition: all 180ms ease;
}

.footer-back-to-top:hover {
  background: rgba(56, 189, 248, 0.1);
  border-color: var(--cyan);
  transform: translateY(-2px);
}

.top-arrow {
  font-size: 12px;
}

@media (max-width: 768px) {
  .footer-container {
    flex-direction: column;
    align-items: flex-start;
    gap: 14px;
  }
}
</style>
