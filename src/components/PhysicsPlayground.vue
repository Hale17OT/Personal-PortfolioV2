<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue';
import { useSound } from '../composables/useSound';

const canvasRef = ref<HTMLCanvasElement | null>(null);
const containerRef = ref<HTMLDivElement | null>(null);

const { playClick } = useSound();

const isZeroGravity = ref(true);

interface Pill {
  text: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  glow: string;
  isDragging: boolean;
}

const pillLabels = [
  { text: 'C# / .NET 8', color: '#d4af37', glow: 'rgba(212, 175, 55, 0.45)' },
  { text: 'TypeScript', color: '#e0a96d', glow: 'rgba(224, 169, 109, 0.45)' },
  { text: 'Power Apps', color: '#d97706', glow: 'rgba(217, 119, 6, 0.45)' },
  { text: 'Power Automate', color: '#c2593f', glow: 'rgba(194, 89, 63, 0.45)' },
  { text: 'Flutter & Dart', color: '#4d7c57', glow: 'rgba(77, 124, 87, 0.45)' },
  { text: 'Dataverse', color: '#b45309', glow: 'rgba(180, 83, 9, 0.45)' },
  { text: 'Power BI', color: '#f5efe6', glow: 'rgba(245, 239, 230, 0.35)' },
  { text: 'Vue 3 / Vite', color: '#d4af37', glow: 'rgba(212, 175, 55, 0.45)' },
  { text: 'Docker', color: '#b91c1c', glow: 'rgba(185, 28, 28, 0.45)' },
  { text: 'PostgreSQL', color: '#c2593f', glow: 'rgba(194, 89, 63, 0.45)' },
  { text: 'Python', color: '#fbbf24', glow: 'rgba(251, 191, 36, 0.45)' },
  { text: 'Azure Cloud', color: '#e0a96d', glow: 'rgba(224, 169, 109, 0.45)' },
  { text: 'Turborepo', color: '#cd7f32', glow: 'rgba(205, 127, 50, 0.45)' },
  { text: 'Offline-First Sync', color: '#4d7c57', glow: 'rgba(77, 124, 87, 0.45)' },
  { text: 'PowerCanvas AST', color: '#d4af37', glow: 'rgba(212, 175, 55, 0.45)' },
];

let pills: Pill[] = [];
let animId: number = 0;
let draggedPill: Pill | null = null;
let dragOffsetX = 0;
let dragOffsetY = 0;
let lastMouseX = 0;
let lastMouseY = 0;
let mouseVX = 0;
let mouseVY = 0;

const initPills = (width: number, height: number) => {
  const safeW = Math.max(width, 500);
  pills = pillLabels.map((item, i) => {
    const textWidth = item.text.length * 7.5 + 34;
    const col = i % 4;
    const row = Math.floor(i / 4);
    const startX = 25 + col * (safeW / 4.2) + (Math.random() - 0.5) * 20;
    const startY = 25 + row * 52 + (Math.random() - 0.5) * 10;

    return {
      text: item.text,
      x: Math.max(10, Math.min(safeW - textWidth - 10, startX)),
      y: Math.max(10, Math.min(height - 45, startY)),
      vx: (Math.random() - 0.5) * 2,
      vy: (Math.random() - 0.5) * 1.5,
      w: textWidth,
      h: 34,
      color: item.color,
      glow: item.glow,
      isDragging: false,
    };
  });
};

const updatePhysics = (width: number, height: number) => {
  const gravity = isZeroGravity.value ? 0 : 0.28;
  const bounce = 0.75;
  const friction = isZeroGravity.value ? 0.998 : 0.985;

  for (let i = 0; i < pills.length; i++) {
    const p = pills[i];
    if (p === draggedPill) continue;

    p.vy += gravity;
    p.vx *= friction;
    p.vy *= friction;

    // Gentle drift in zero-gravity so they always float like space asteroids
    if (isZeroGravity.value) {
      if (Math.abs(p.vx) < 0.2) p.vx = (Math.random() - 0.5) * 1.5;
      if (Math.abs(p.vy) < 0.2) p.vy = (Math.random() - 0.5) * 1.5;
    }

    p.x += p.vx;
    p.y += p.vy;

    // Boundary walls
    if (p.x < 10) {
      p.x = 10;
      p.vx = Math.abs(p.vx) * bounce;
    } else if (p.x + p.w > width - 10) {
      p.x = width - 10 - p.w;
      p.vx = -Math.abs(p.vx) * bounce;
    }

    if (p.y < 10) {
      p.y = 10;
      p.vy = Math.abs(p.vy) * bounce;
    } else if (p.y + p.h > height - 10) {
      p.y = height - 10 - p.h;
      p.vy = -Math.abs(p.vy) * bounce;
    }

    // Pill-to-pill soft repulsion
    for (let j = i + 1; j < pills.length; j++) {
      const q = pills[j];
      const dx = (p.x + p.w / 2) - (q.x + q.w / 2);
      const dy = (p.y + p.h / 2) - (q.y + q.h / 2);
      const minDistX = (p.w + q.w) / 2;
      const minDistY = (p.h + q.h) / 2;

      if (Math.abs(dx) < minDistX && Math.abs(dy) < minDistY) {
        const overlapX = minDistX - Math.abs(dx);
        const overlapY = minDistY - Math.abs(dy);

        if (overlapX < overlapY) {
          const shift = overlapX / 2;
          const sign = dx > 0 ? 1 : -1;
          p.x += shift * sign;
          q.x -= shift * sign;
          const temp = p.vx;
          p.vx = q.vx * 0.8;
          q.vx = temp * 0.8;
        } else {
          const shift = overlapY / 2;
          const sign = dy > 0 ? 1 : -1;
          p.y += shift * sign;
          q.y -= shift * sign;
          const temp = p.vy;
          p.vy = q.vy * 0.8;
          q.vy = temp * 0.8;
        }
      }
    }
  }
};

const render = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
  ctx.clearRect(0, 0, width, height);

  for (const p of pills) {
    ctx.save();

    // Pill shadow / glow
    ctx.shadowColor = p.isDragging ? p.glow : 'rgba(0, 0, 0, 0.4)';
    ctx.shadowBlur = p.isDragging ? 20 : 8;
    ctx.shadowOffsetY = p.isDragging ? 8 : 3;

    // Pill background
    ctx.beginPath();
    const r = p.h / 2;
    ctx.roundRect(p.x, p.y, p.w, p.h, r);
    ctx.fillStyle = p.isDragging ? 'rgba(24, 34, 52, 0.95)' : 'rgba(13, 18, 28, 0.85)';
    ctx.fill();

    // Pill border
    ctx.lineWidth = p.isDragging ? 2 : 1;
    ctx.strokeStyle = p.isDragging ? p.color : 'rgba(255, 255, 255, 0.14)';
    ctx.stroke();

    // Dot indicator
    ctx.beginPath();
    ctx.arc(p.x + 14, p.y + p.h / 2, 4, 0, Math.PI * 2);
    ctx.fillStyle = p.color;
    ctx.fill();

    // Text label
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillStyle = p.isDragging ? '#ffffff' : '#cbd5e1';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.text, p.x + 26, p.y + p.h / 2);

    ctx.restore();
  }
};

const loop = () => {
  const canvas = canvasRef.value;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width / (window.devicePixelRatio || 1);
  const h = canvas.height / (window.devicePixelRatio || 1);

  if (w > 100) {
    updatePhysics(w, h);
    render(ctx, w, h);
  }

  animId = requestAnimationFrame(loop);
};

const resizeCanvas = () => {
  const canvas = canvasRef.value;
  const container = containerRef.value;
  if (!canvas || !container) return;

  const rect = container.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(300, Math.floor(rect.width || container.clientWidth || 1000));
  const h = 320;

  canvas.width = w * dpr;
  canvas.height = h * dpr;
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;

  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(dpr, dpr);
  }

  if (pills.length === 0) {
    initPills(w, h);
  } else {
    for (const p of pills) {
      p.x = Math.max(10, Math.min(w - p.w - 10, p.x));
      p.y = Math.max(10, Math.min(h - p.h - 10, p.y));
    }
  }
};

const getCanvasCoords = (e: MouseEvent | Touch) => {
  const canvas = canvasRef.value;
  if (!canvas) return { x: 0, y: 0 };
  const rect = canvas.getBoundingClientRect();
  return {
    x: e.clientX - rect.left,
    y: e.clientY - rect.top,
  };
};

const onPointerDown = (e: MouseEvent) => {
  const { x, y } = getCanvasCoords(e);
  lastMouseX = x;
  lastMouseY = y;

  for (let i = pills.length - 1; i >= 0; i--) {
    const p = pills[i];
    if (x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h) {
      draggedPill = p;
      p.isDragging = true;
      dragOffsetX = x - p.x;
      dragOffsetY = y - p.y;
      p.vx = 0;
      p.vy = 0;
      playClick();
      // Bring to front
      pills.splice(i, 1);
      pills.push(p);
      break;
    }
  }
};

const onPointerMove = (e: MouseEvent) => {
  const { x, y } = getCanvasCoords(e);
  mouseVX = x - lastMouseX;
  mouseVY = y - lastMouseY;
  lastMouseX = x;
  lastMouseY = y;

  if (draggedPill) {
    const canvas = canvasRef.value;
    const w = canvas ? canvas.width / (window.devicePixelRatio || 1) : 800;
    const h = canvas ? canvas.height / (window.devicePixelRatio || 1) : 320;

    draggedPill.x = Math.max(0, Math.min(w - draggedPill.w, x - dragOffsetX));
    draggedPill.y = Math.max(0, Math.min(h - draggedPill.h, y - dragOffsetY));
  }
};

const onPointerUp = () => {
  if (draggedPill) {
    draggedPill.isDragging = false;
    draggedPill.vx = Math.max(-15, Math.min(15, mouseVX * 0.9));
    draggedPill.vy = Math.max(-15, Math.min(15, mouseVY * 0.9));
    draggedPill = null;
    playClick();
  }
};

const scatterAll = () => {
  playClick();
  for (const p of pills) {
    p.vx = (Math.random() - 0.5) * 18;
    p.vy = -Math.random() * 12 - 4;
  }
};

const resetPositions = () => {
  playClick();
  const canvas = canvasRef.value;
  const w = canvas ? canvas.width / (window.devicePixelRatio || 1) : 800;
  const h = canvas ? canvas.height / (window.devicePixelRatio || 1) : 320;
  initPills(w, h);
};

onMounted(() => {
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
  loop();
});

onBeforeUnmount(() => {
  cancelAnimationFrame(animId);
  window.removeEventListener('resize', resizeCanvas);
});
</script>

<template>
  <div ref="containerRef" class="physics-playground-card">
    <div class="playground-header">
      <div class="header-left">
        <span class="toy-pill-badge">Interactive Stack Canvas</span>
        <span class="header-subtitle">Drag, fling, and bounce the production toolkit:</span>
      </div>

      <div class="header-controls">
        <button
          class="ctrl-btn"
          :class="{ active: isZeroGravity }"
          type="button"
          @click="
            isZeroGravity = !isZeroGravity;
            playClick();
          "
        >
          <span>{{ isZeroGravity ? '✦ Zero Gravity (On)' : '✦ Zero Gravity' }}</span>
        </button>

        <button class="ctrl-btn" type="button" @click="scatterAll">
          <span>⚡ Scatter</span>
        </button>

        <button class="ctrl-btn" type="button" @click="resetPositions">
          <span>⟲ Reset</span>
        </button>
      </div>
    </div>

    <canvas
      ref="canvasRef"
      class="physics-canvas"
      @mousedown="onPointerDown"
      @mousemove="onPointerMove"
      @mouseup="onPointerUp"
      @mouseleave="onPointerUp"
    />

    <div class="playground-footer">
      <span>Drag and fling any technology badge against the walls.</span>
      <span class="status-live">● 60 FPS Physics</span>
    </div>
  </div>
</template>

<style scoped>
.physics-playground-card {
  margin-top: 36px;
  border-radius: 14px;
  background: var(--bg-card);
  border: 1px solid var(--line-highlight);
  backdrop-filter: blur(20px);
  overflow: hidden;
  box-shadow: 0 16px 45px rgba(0, 0, 0, 0.7), 0 0 25px rgba(212, 175, 55, 0.08);
}

.playground-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px;
  padding: 14px 22px;
  background: rgba(28, 22, 18, 0.95);
  border-bottom: 1px solid var(--line);
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.toy-pill-badge {
  font-family: var(--font-sans);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--brass);
  padding: 3px 9px;
  border-radius: 6px;
  background: rgba(212, 175, 55, 0.14);
  border: 1px solid rgba(212, 175, 55, 0.35);
}

.header-subtitle {
  font-size: 13px;
  color: var(--fg-mute);
}

.header-controls {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ctrl-btn {
  padding: 5px 12px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid var(--line);
  font-family: var(--font-sans);
  font-size: 11px;
  font-weight: 500;
  color: var(--fg-mute);
  cursor: pointer;
  transition: all 160ms ease;
}

.ctrl-btn:hover {
  background: rgba(255, 255, 255, 0.1);
  border-color: rgba(212, 175, 55, 0.3);
  color: #fff;
}

.ctrl-btn.active {
  background: var(--brass);
  color: #14110e;
  border-color: var(--brass);
  font-weight: 700;
}

.physics-canvas {
  display: block;
  width: 100%;
  height: 320px;
  background: radial-gradient(circle at 50% 50%, rgba(34, 27, 22, 0.7) 0%, rgba(20, 17, 14, 0.98) 100%);
  cursor: grab;
}

.physics-canvas:active {
  cursor: grabbing;
}

.playground-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 22px;
  background: rgba(20, 17, 14, 0.95);
  border-top: 1px solid var(--line);
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.08em;
  color: var(--fg-dim);
}

.status-live {
  color: #86efac;
}
</style>
