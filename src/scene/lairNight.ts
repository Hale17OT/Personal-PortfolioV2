import * as THREE from 'three';
import { canvasMap, seededRandom } from './lairSurfaces';

type Paint = CanvasRenderingContext2D;
const size = 1024;
const tau = Math.PI * 2;

function sky(ctx: Paint) {
  const random = seededRandom(834);
  const gradient = ctx.createLinearGradient(0, 0, 0, 815);
  ['#080f32', '#172766', '#4159a2', '#76c5e3', '#fed2aa'].forEach((c, i) => gradient.addColorStop(i / 4, c));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  // Several octaves of translucent cloud banks, sampled once at startup.
  const noise = document.createElement('canvas');
  const n = noise.getContext('2d')!;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let cells = 8; cells <= 256; cells *= 2) {
    noise.width = noise.height = cells;
    for (let i = 0; i < cells * cells; i++) {
      n.fillStyle = random() < 0.53 ? '#101427' : '#8162ab';
      n.fillRect(i % cells, Math.floor(i / cells), 1, 1);
    }
    ctx.globalAlpha = 0.55 / Math.sqrt(cells);
    ctx.drawImage(noise, 0, 0, size, size * 0.73);
  }
  ctx.restore();
  for (let i = 0; i < 1650; i++) {
    const x = random() * size, y = random() * 684;
    const r = 0.4 + random() ** 6 * 1.7;
    ctx.fillStyle = random() > 0.15 ? '#e0f5ff' : '#ffe5b0';
    ctx.globalAlpha = (0.3 + random() * 0.7) * (1 - y / 800);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    ctx.fill();
    if (r > 1.96) {
      ctx.fillRect(x - 6, y - 0.6, 12, 1.2);
      ctx.fillRect(x - 0.6, y - 9, 1.2, 18);
    }
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(565, 378);
  const glow = ctx.createRadialGradient(0, 0, 62, 0, 0, 266);
  glow.addColorStop(0, '#d7ffffee');
  glow.addColorStop(0.22, '#8bdbff92');
  glow.addColorStop(1, '#76d8ff00');
  ctx.fillStyle = glow;
  ctx.fillRect(-270, -270, 540, 540);
  ctx.beginPath();
  ctx.arc(0, 0, 71, 0, tau);
  ctx.fillStyle = '#fffff0';
  ctx.fill();
  ctx.clip();
  for (let i = 0; i < 180; i++) {
    const radius = random() ** 3 * 16 + 1;
    ctx.beginPath();
    ctx.arc(random() * 140 - 70, random() * 140 - 70, radius, 0, tau);
    ctx.fillStyle = '#60a3c520';
    ctx.fill();
  }
  ctx.restore();
  for (let layer = 0; layer < 4; layer++) {
    const horizon = 565 + layer * 46;
    const fade = ctx.createLinearGradient(0, horizon - 60, 0, horizon + 96);
    fade.addColorStop(0, ['#748bc3', '#4868a4', '#28457d', '#1a3262'][layer]);
    fade.addColorStop(1, '#9fcbe1');
    ctx.fillStyle = fade;
    ctx.beginPath();
    ctx.moveTo(0, size);
    let jitter = 0;
    for (let x = 0; x <= size; x += 2) {
      jitter = jitter * 0.92 + (random() - 0.5) * 9;
      const peak = Math.abs(Math.sin(x / 96 + layer * 2.4));
      const y = horizon + 42 * Math.cos(x / 171 + layer) + (peak - 0.6) * 81 + 11 * Math.sin(x / 19 + layer) + jitter;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(size, size);
    ctx.fill();
  }
}

function forest(ctx: Paint) {
  const random = seededRandom(3839);
  for (let layer = 0; layer < 3; layer++) {
    ctx.fillStyle = ['#22386cee', '#142650', '#0c1536'][layer];
    for (let x = 0; x < size; x += 3) {
      const y = 700 - 0.00089 * (x - 535) ** 2 + layer * 56 + 19 * Math.sin(x / 82 + layer);
      const height = (26 + random() ** 3 * 56) * (1 + layer * 0.52);
      ctx.fillRect(x, y, 4, size - y);
      ctx.beginPath();
      ctx.moveTo(x, y - height);
      for (let i = 1; i <= 11; i++) {
        const w = height * i / 66;
        const base = y - height + height * i / 10;
        ctx.lineTo(x - w, base);
        ctx.lineTo(x - w / 3, base - 3);
      }
      for (let i = 11; i >= 1; i--) {
        const w = height * i / 66;
        const base = y - height + height * i / 10;
        ctx.lineTo(x + w, base);
        ctx.lineTo(x + w / 3, base - 5);
      }
      ctx.fill();
    }
  }
}

export function mountNightSky(scene: THREE.Scene, x: number, z: number) {
  function layer(name: string, paint: (ctx: Paint) => void, depth: number, width: number) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, width), new THREE.MeshBasicMaterial({
      map: canvasMap(size, paint), toneMapped: false, fog: false, transparent: paint === forest,
      depthWrite: paint !== forest,
    }));
    mesh.name = name;
    mesh.position.set(x, 2.5, z - depth);
    scene.add(mesh);
  }
  layer('Moon over the mountain pass', sky, 1.46, 3.78);
  layer('Fir tree silhouettes', forest, 0.59, 3.24);
}
