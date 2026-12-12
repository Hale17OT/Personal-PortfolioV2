<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, watch } from 'vue';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Project } from '../data/content';
import { useSound } from '../composables/useSound';

interface Props {
  projects: Project[];
  activeId?: string | null;
  paused?: boolean;
  tvState?: 'OFF' | 'BOOTING' | 'INTRO' | 'TRANSITION' | 'WORLD';
  currentChannel?: number;
}

const props = withDefaults(defineProps<Props>(), {
  activeId: null,
  paused: false,
  tvState: 'OFF',
  currentChannel: 1,
});

const emit = defineEmits<{
  (e: 'power-on'): void;
  (e: 'power-off'): void;
  (e: 'skip-intro'): void;
  (e: 'open-project', id: string): void;
  (e: 'change-channel', ch: number): void;
  (e: 'toggle-pause'): void;
}>();

const { playMechanicalClick, playDialClick, playStaticBurst, playCrtStartup } = useSound();

const containerRef = ref<HTMLDivElement | null>(null);
const roomReady = ref(false);

// --------------------------------------------------------------------------
// THREE.JS CORE HANDLES
// --------------------------------------------------------------------------
let scene: THREE.Scene;
let camera: THREE.PerspectiveCamera;
let renderer: THREE.WebGLRenderer;
let animationFrameId: number;
let pmrem: THREE.PMREMGenerator | null = null;
let environmentTarget: THREE.WebGLRenderTarget | null = null;

let roomRoot: THREE.Object3D | null = null;
let tvRoot: THREE.Group | null = null;
let tvModel: THREE.Object3D | null = null;
let crtScreenMesh: THREE.Mesh | null = null;
let screenLight: THREE.PointLight | null = null;
let pendantLight: THREE.PointLight | null = null;
let pendantBulb: THREE.Mesh | null = null;
let practicalSpotLight: THREE.SpotLight | null = null;
let bulbFilamentMesh: THREE.Mesh | null = null;
let keyLight: THREE.DirectionalLight | null = null;

const interactiveMeshes: THREE.Object3D[] = [];
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2(0, 0);

// TV assembly placement (room is centred at the origin, floor at y=0)
const TV_X = 1.38;
const TV_Z = -2.96;
const CREDENZA_TOP = 0.46;
const CREDENZA_FRONT_Z = 0.37;
const ROOM_WALL_Z = -3.41;

// The CRT GLB is not authored facing +Z. Its Screen mesh normal is rotated
// +34.38° around Y (0.6 rad), so rotation = 0 produces a three-quarter view
// even from a head-on camera. Correct that baked yaw on the model wrapper.
const TV_NATIVE_YAW = 0.6;
// Uniform scale. At 1.0 the corrected model is 2.00w × 1.93h × 1.65d;
// 0.45 gives a 0.90m × 0.87m × 0.74m cabinet, a believable large CRT that
// fits the 0.74m-deep credenza without touching the wall.
const TV_SCALE = 0.45;

// Camera framing
const cameraPos = new THREE.Vector3(2.45, 1.52, 1.5);
const cameraTargetPos = new THREE.Vector3(2.45, 1.52, 1.5);
const cameraLookAt = new THREE.Vector3(1.35, 1.06, -2.68);
const targetLookAt = new THREE.Vector3(1.35, 1.06, -2.68);
let currentFov = 42;

// CRT canvas + video state
let crtCanvas: HTMLCanvasElement | null = null;
let crtCtx: CanvasRenderingContext2D | null = null;
let crtTexture: THREE.CanvasTexture | null = null;
let crtGlassMat: THREE.MeshStandardMaterial | null = null;
let bootStartTime = 0;
let lastChannelSwitchTime = 0;

const projectImages: Record<string, HTMLImageElement> = {};
const projectImagesLoaded: Record<string, boolean> = {};
const projectVideos: Record<string, HTMLVideoElement> = {};

const prefersReducedMotion = ref(false);
let motionQuery: MediaQueryList | null = null;

function preloadProjectAssets() {
  const imageMap: Record<string, string> = {
    movn: '/videos/movn.jpg',
    shoptr: '/videos/shoptr.jpg',
    'checklist-app': '/videos/checklist-app.jpg',
    'power-platform': '/videos/power-platform.jpg',
    'folder-icon-generator': '/videos/folder-icon-generator.jpg',
    'power-canvas': '/videos/power-canvas.jpg',
    ninth: '/videos/ninth.jpg',
  };

  for (const [id, url] of Object.entries(imageMap)) {
    const img = new Image();
    img.src = url;
    img.onload = () => {
      projectImagesLoaded[id] = true;
    };
    projectImages[id] = img;
  }

  for (const p of props.projects) {
    if (!p.video) continue;
    const vid = document.createElement('video');
    vid.src = p.video;
    vid.crossOrigin = 'anonymous';
    vid.loop = true;
    vid.muted = true;
    vid.playsInline = true;
    vid.preload = 'auto';
    vid.setAttribute('playsinline', '');
    vid.setAttribute('webkit-playsinline', '');
    projectVideos[p.id] = vid;
  }
}

function updateActiveVideoPlayback(resetTime = false) {
  if (
    props.tvState !== 'WORLD' ||
    props.paused ||
    prefersReducedMotion.value ||
    props.currentChannel === 8
  ) {
    for (const v of Object.values(projectVideos)) v.pause();
    return;
  }
  const activeProj = props.projects[props.currentChannel - 1];
  for (const [id, vid] of Object.entries(projectVideos)) {
    if (activeProj && id === activeProj.id) {
      if (resetTime) vid.currentTime = 0;
      if (vid.paused) vid.play().catch(() => {});
    } else {
      vid.pause();
    }
  }
}

// --------------------------------------------------------------------------
// CRT CANVAS
// --------------------------------------------------------------------------
function initCrtCanvas() {
  crtCanvas = document.createElement('canvas');
  crtCanvas.width = 1280;
  crtCanvas.height = 960;
  crtCtx = crtCanvas.getContext('2d', { alpha: false })!;
  crtTexture = new THREE.CanvasTexture(crtCanvas);
  crtTexture.wrapS = THREE.ClampToEdgeWrapping;
  crtTexture.wrapT = THREE.ClampToEdgeWrapping;
  crtTexture.minFilter = THREE.LinearFilter;
  crtTexture.magFilter = THREE.LinearFilter;
  crtTexture.anisotropy = 4;

  crtGlassMat = new THREE.MeshStandardMaterial({
    map: crtTexture,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: crtTexture,
    emissiveIntensity: 1.05,
    roughness: 0.1,
    metalness: 0.04,
    envMapIntensity: 0.55,
  });
}

// --------------------------------------------------------------------------
// PROCEDURAL TEXTURES / MATERIALS
// --------------------------------------------------------------------------
let walnutTexture: THREE.CanvasTexture | null = null;
function getWalnutTexture(): THREE.CanvasTexture {
  if (walnutTexture) return walnutTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  const baseGrad = ctx.createLinearGradient(0, 0, 1024, 0);
  baseGrad.addColorStop(0, '#2a1810');
  baseGrad.addColorStop(0.32, '#3d2619');
  baseGrad.addColorStop(0.66, '#2c1911');
  baseGrad.addColorStop(1, '#372117');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 1024, 1024);

  for (let y = 0; y < 1024; y += 2) {
    const wave = Math.sin(y * 0.011) * 18 + Math.cos(y * 0.033) * 9;
    ctx.strokeStyle =
      y % 9 === 0
        ? 'rgba(18, 9, 5, 0.72)'
        : y % 4 === 0
          ? 'rgba(91, 58, 36, 0.5)'
          : 'rgba(58, 35, 22, 0.38)';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(0, y + wave);
    ctx.bezierCurveTo(330, y - wave * 0.75, 690, y + wave * 1.15, 1024, y + wave * 0.55);
    ctx.stroke();
  }

  walnutTexture = new THREE.CanvasTexture(canvas);
  walnutTexture.wrapS = THREE.RepeatWrapping;
  walnutTexture.wrapT = THREE.RepeatWrapping;
  walnutTexture.colorSpace = THREE.SRGBColorSpace;
  return walnutTexture;
}

let slatTexture: THREE.CanvasTexture | null = null;
function getSlatTexture(): THREE.CanvasTexture {
  if (slatTexture) return slatTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#120c08';
  ctx.fillRect(0, 0, 512, 512);

  const slat = 26;
  const gap = 12;
  const stride = slat + gap;
  for (let x = 0; x < 512; x += stride) {
    const grad = ctx.createLinearGradient(x + gap, 0, x + stride, 0);
    grad.addColorStop(0, '#3a2415');
    grad.addColorStop(0.4, '#6a442a');
    grad.addColorStop(0.72, '#4c2e1c');
    grad.addColorStop(1, '#22140c');
    ctx.fillStyle = grad;
    ctx.fillRect(x + gap, 0, slat, 512);
    ctx.fillStyle = 'rgba(212, 175, 55, 0.1)';
    ctx.fillRect(x + gap, 0, 1.5, 512);
  }
  slatTexture = new THREE.CanvasTexture(canvas);
  slatTexture.wrapS = THREE.RepeatWrapping;
  slatTexture.wrapT = THREE.RepeatWrapping;
  slatTexture.repeat.set(4, 1);
  slatTexture.colorSpace = THREE.SRGBColorSpace;
  return slatTexture;
}

let shadowTexture: THREE.CanvasTexture | null = null;
function getContactShadowTexture(): THREE.CanvasTexture {
  if (shadowTexture) return shadowTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 128);
  g.addColorStop(0, 'rgba(0,0,0,0.62)');
  g.addColorStop(0.48, 'rgba(0,0,0,0.34)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  shadowTexture = new THREE.CanvasTexture(canvas);
  return shadowTexture;
}

// --------------------------------------------------------------------------
// CRT SCREEN CONTENT (LIVE PROJECT FEEDS + ABOUT ME CHANNEL)
// --------------------------------------------------------------------------
function renderCrtScreen(time: number) {
  if (!crtCtx || !crtCanvas) return;
  const ctx = crtCtx;
  const w = 1280;
  const h = 960;

  if (props.tvState === 'OFF') {
    ctx.fillStyle = '#060709';
    ctx.fillRect(0, 0, w, h);
    const glassReflect = ctx.createLinearGradient(0, 0, w, h);
    glassReflect.addColorStop(0, 'rgba(255, 255, 255, 0.035)');
    glassReflect.addColorStop(0.35, 'rgba(255, 255, 255, 0.012)');
    glassReflect.addColorStop(0.5, 'rgba(0, 0, 0, 0.65)');
    glassReflect.addColorStop(1, 'rgba(0, 0, 0, 0.95)');
    ctx.fillStyle = glassReflect;
    ctx.fillRect(0, 0, w, h);
    if (crtTexture) crtTexture.needsUpdate = true;
    return;
  }

  if (props.tvState === 'BOOTING') {
    const elapsed = time - bootStartTime;
    if (elapsed < 200) {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (elapsed < 600) {
      ctx.fillStyle = '#040405';
      ctx.fillRect(0, 0, w, h);
      const progress = (elapsed - 200) / 400;
      const lineWidth = w * Math.min(1, progress * 1.3);
      const lineHeight = Math.max(3, 8 * (1 - progress));
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#ffe29a';
      ctx.shadowBlur = 24;
      ctx.fillRect((w - lineWidth) / 2, (h - lineHeight) / 2, lineWidth, lineHeight);
      ctx.shadowBlur = 0;
    } else if (elapsed < 1400) {
      const vProgress = (elapsed - 600) / 800;
      const barH = h * vProgress;
      ctx.fillStyle = '#0e1116';
      ctx.fillRect(0, (h - barH) / 2, w, barH);
      const imgData = ctx.getImageData(0, (h - barH) / 2, w, Math.max(1, barH));
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        const val = Math.random() > 0.55 ? 240 : 35;
        d[i] = val;
        d[i + 1] = val;
        d[i + 2] = val;
      }
      ctx.putImageData(imgData, 0, (h - barH) / 2);
    } else {
      ctx.fillStyle = '#0d0f12';
      ctx.fillRect(0, 0, w, h);
    }
    if (crtTexture) crtTexture.needsUpdate = true;
    return;
  }

  const timeSinceSwitch = time - lastChannelSwitchTime;
  if (timeSinceSwitch >= 0 && timeSinceSwitch < 180) {
    ctx.fillStyle = '#101318';
    ctx.fillRect(0, 0, w, h);
    const rollY = Math.floor((timeSinceSwitch / 180) * h);
    const bandH = Math.min(h, 260);
    const imgData = ctx.getImageData(0, Math.max(0, rollY - 130), w, bandH);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const noise = Math.random() > 0.4 ? 220 : 25;
      d[i] = noise;
      d[i + 1] = noise;
      d[i + 2] = noise;
    }
    ctx.putImageData(imgData, 0, Math.max(0, rollY - 130));
    if (crtTexture) crtTexture.needsUpdate = true;
    return;
  }

  // Active raster area on the CRT glass
  const screenPadX = 44;
  const screenPadY = 76;
  const screenW = w - screenPadX * 2;
  const screenH = h - screenPadY * 2;

  // CH 08 — ABOUT ME CHANNEL CARD
  if (props.currentChannel === 8) {
    ctx.fillStyle = '#07100d';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(51, 255, 102, 0.055)';
    ctx.lineWidth = 1;
    for (let gx = screenPadX; gx <= screenPadX + screenW; gx += 48) {
      ctx.beginPath();
      ctx.moveTo(gx, screenPadY);
      ctx.lineTo(gx, screenPadY + screenH);
      ctx.stroke();
    }
    for (let gy = screenPadY; gy <= screenPadY + screenH; gy += 48) {
      ctx.beginPath();
      ctx.moveTo(screenPadX, gy);
      ctx.lineTo(screenPadX + screenW, gy);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(10, 20, 16, 0.96)';
    ctx.fillRect(screenPadX, screenPadY, screenW, 64);
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.65)';
    ctx.lineWidth = 2;
    ctx.strokeRect(screenPadX, screenPadY, screenW, 64);

    const recGlow = Math.sin(time * 0.005) > 0;
    ctx.fillStyle = recGlow ? '#ef4444' : '#7f1d1d';
    ctx.beginPath();
    ctx.arc(screenPadX + 34, screenPadY + 32, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#d4af37';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('REC ● CH-08 // ABOUT HALLELUJAH ABDISSA', screenPadX + 54, screenPadY + 39);
    ctx.fillStyle = '#10b981';
    ctx.font = 'bold 15px monospace';
    ctx.fillText('SIGNAL: LOCKED ●', screenPadX + screenW - 168, screenPadY + 39);

    const padL = screenPadX + 58;
    const bodyY = screenPadY + 118;
    ctx.fillStyle = '#33ff66';
    ctx.font = 'bold 17px monospace';
    ctx.fillText('BROADCAST PROFILE // ADDIS ABABA, ETHIOPIA [UTC+3]', padL, bodyY);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 46px sans-serif';
    ctx.fillText('Hallelujah Abdissa', padL, bodyY + 62);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('Software engineer · Power Platform consultant', padL, bodyY + 104);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '18px sans-serif';
    ctx.fillText(
      'I build production software both ways: custom full-stack apps in .NET, TypeScript,',
      padL,
      bodyY + 144
    );
    ctx.fillText(
      'Vue, Flutter and Python, and enterprise systems on the Microsoft Power Platform.',
      padL,
      bodyY + 170
    );

    const cardW = (screenW - 148) / 2;
    const cardH = 224;
    const cardY = bodyY + 206;

    const drawCard = (x: number, accent: string, heading: string, lines: string[]) => {
      ctx.fillStyle = 'rgba(10, 24, 18, 0.9)';
      ctx.fillRect(x, cardY, cardW, cardH);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, cardY, cardW, cardH);
      ctx.fillStyle = accent;
      ctx.font = 'bold 19px monospace';
      ctx.fillText(heading, x + 22, cardY + 38);
      ctx.fillStyle = '#b6c2cf';
      ctx.font = '16px sans-serif';
      lines.forEach((line, i) => ctx.fillText(line, x + 22, cardY + 78 + i * 31));
    };

    drawCard(padL, '#7dd3fc', 'CUSTOM ENGINEERING', [
      '• TypeScript, Vue, Node & Express APIs',
      '• .NET / C# and Flutter / Dart clients',
      '• PostgreSQL, Docker and typed monorepos',
      '• Three.js and interactive web experiences',
    ]);
    drawCard(padL + cardW + 24, '#d4af37', 'POWER PLATFORM', [
      '• Canvas & model-driven Power Apps',
      '• Power Automate workflows and approvals',
      '• Dataverse, SharePoint and Power BI',
      '• Copilot Studio agents and Power FX',
    ]);

    const footY = screenPadY + screenH - 92;
    ctx.fillStyle = 'rgba(10, 20, 16, 0.98)';
    ctx.fillRect(screenPadX, footY, screenW, 92);
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(screenPadX, footY, screenW, 92);

    ctx.fillStyle = '#d4af37';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('AVAILABLE FOR CONTRACT & CONSULTING  |  ENGLISH · AMHARIC · ARABIC', padL, footY + 32);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('▶ PRESS DOSSIER OR CLICK THE SCREEN FOR THE FULL PROFILE ↗', padL, footY + 64);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
    for (let y = screenPadY; y < screenPadY + screenH; y += 3) {
      ctx.fillRect(screenPadX, y, screenW, 1.5);
    }

    if (timeSinceSwitch >= 0 && timeSinceSwitch < 2500) {
      const alpha = timeSinceSwitch < 1800 ? 1 : Math.max(0, 1 - (timeSinceSwitch - 1800) / 700);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(6, 22, 12, 0.94)';
      ctx.strokeStyle = '#33ff66';
      ctx.lineWidth = 3.5;
      ctx.shadowColor = '#33ff66';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.roundRect(screenPadX + screenW - 390, screenPadY + 14, 370, 75, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#33ff66';
      ctx.font = 'bold 30px monospace';
      ctx.fillText('CH 08  ABOUT ME', screenPadX + screenW - 370, screenPadY + 52);
      ctx.font = 'bold 14px monospace';
      ctx.fillText('STEREO // NTSC-M ● LOCKED', screenPadX + screenW - 370, screenPadY + 74);
      ctx.restore();
    }

    if (crtTexture) crtTexture.needsUpdate = true;
    return;
  }

  // CHANNELS 1–7 — LIVE PROJECT FEEDS
  let activeProject: Project | null = null;
  if (props.activeId) {
    activeProject = props.projects.find((p) => p.id === props.activeId) ?? null;
  }
  if (!activeProject && props.currentChannel >= 1 && props.currentChannel <= props.projects.length) {
    activeProject = props.projects[props.currentChannel - 1];
  }
  if (!activeProject && props.projects.length > 0) activeProject = props.projects[0];

  if (activeProject) {
    ctx.fillStyle = '#08090c';
    ctx.fillRect(0, 0, w, h);

    const vid = projectVideos[activeProject.id];
    const img = projectImages[activeProject.id];
    const isLoaded = projectImagesLoaded[activeProject.id];

    if (vid && vid.readyState >= 2 && (!vid.paused || vid.currentTime > 0)) {
      ctx.drawImage(vid, screenPadX, screenPadY, screenW, screenH);
    } else if (isLoaded && img) {
      ctx.drawImage(img, screenPadX, screenPadY, screenW, screenH);
    } else if (vid && vid.readyState >= 1) {
      ctx.drawImage(vid, screenPadX, screenPadY, screenW, screenH);
    } else {
      ctx.fillStyle = '#14171d';
      ctx.fillRect(screenPadX, screenPadY, screenW, screenH);
      ctx.fillStyle = '#f3f4f6';
      ctx.font = 'bold 42px sans-serif';
      ctx.fillText(activeProject.title, screenPadX + 50, screenPadY + 120);
    }

    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
    for (let y = screenPadY; y < screenPadY + screenH; y += 3) {
      ctx.fillRect(screenPadX, y, screenW, 1.5);
    }

    const vignette = ctx.createRadialGradient(w / 2, h / 2, w * 0.36, w / 2, h / 2, w * 0.68);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(0.8, 'rgba(0, 0, 0, 0.22)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.66)');
    ctx.fillStyle = vignette;
    ctx.fillRect(screenPadX, screenPadY, screenW, screenH);

    ctx.fillStyle = 'rgba(10, 14, 20, 0.95)';
    ctx.fillRect(screenPadX, screenPadY, screenW, 60);
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.65)';
    ctx.lineWidth = 2;
    ctx.strokeRect(screenPadX, screenPadY, screenW, 60);

    const recGlow = Math.sin(time * 0.005) > 0;
    ctx.fillStyle = recGlow ? '#ef4444' : '#7f1d1d';
    ctx.beginPath();
    ctx.arc(screenPadX + 34, screenPadY + 30, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#d4af37';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(
      `REC ● CH-${activeProject.num} // ${activeProject.title.toUpperCase()}`,
      screenPadX + 54,
      screenPadY + 38
    );

    const rawTag = activeProject.tag.toUpperCase();
    const displayTag = rawTag.length > 24 ? rawTag.slice(0, 22) + '…' : rawTag;
    ctx.fillStyle = '#9ca3af';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(`[ ${displayTag} ]`, screenPadX + screenW - 470, screenPadY + 38);
    ctx.fillStyle = '#10b981';
    ctx.fillText('SIGNAL: LOCKED ●', screenPadX + screenW - 166, screenPadY + 38);

    const footY = screenPadY + screenH - 92;
    ctx.fillStyle = 'rgba(10, 14, 20, 0.98)';
    ctx.fillRect(screenPadX, footY, screenW, 92);
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(screenPadX, footY, screenW, 92);

    ctx.fillStyle = '#d4af37';
    ctx.font = 'bold 16px monospace';
    ctx.fillText(
      `ROLE: ${activeProject.role.toUpperCase()}   |   YEAR: ${activeProject.year}   |   TIMELINE: ${activeProject.timeline.toUpperCase()}`,
      screenPadX + 34,
      footY + 28
    );
    ctx.fillStyle = '#9ca3af';
    ctx.font = '15px monospace';
    ctx.fillText(`TECH STACK: ${activeProject.stack.join('  ·  ')}`, screenPadX + 34, footY + 54);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('▶ LIVE PROJECT FEED // CLICK CRT OR PRESS DOSSIER TO INSPECT ↗', screenPadX + 34, footY + 78);

    if (timeSinceSwitch >= 0 && timeSinceSwitch < 2500) {
      const alpha = timeSinceSwitch < 1800 ? 1 : Math.max(0, 1 - (timeSinceSwitch - 1800) / 700);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(6, 22, 12, 0.94)';
      ctx.strokeStyle = '#33ff66';
      ctx.lineWidth = 3.5;
      ctx.shadowColor = '#33ff66';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.roundRect(screenPadX + screenW - 390, screenPadY + 14, 370, 75, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#33ff66';
      ctx.font = 'bold 30px monospace';
      ctx.fillText(
        `CH ${activeProject.num}  ${activeProject.title.toUpperCase().slice(0, 12)}`,
        screenPadX + screenW - 370,
        screenPadY + 52
      );
      ctx.font = 'bold 14px monospace';
      ctx.fillText('STEREO // NTSC-M 54.25 MHz ● LOCKED', screenPadX + screenW - 370, screenPadY + 74);
      ctx.restore();
    }
  }

  if (crtTexture) crtTexture.needsUpdate = true;
}

// --------------------------------------------------------------------------
// ROOM LOADING / CLEANING / MATERIAL TUNING
// --------------------------------------------------------------------------
function tuneRoomMaterials(root: THREE.Object3D) {
  const seen = new Set<string>();
  root.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh) return;
    const mesh = o as THREE.Mesh;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const raw of mats) {
      const mat = raw as THREE.MeshStandardMaterial;
      if (!mat || seen.has(mat.uuid)) continue;
      seen.add(mat.uuid);
      if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace;
      if (mat.color) mat.color.multiplyScalar(0.52);
      if (typeof mat.roughness === 'number') {
        mat.roughness = THREE.MathUtils.clamp(mat.roughness + 0.12, 0.42, 0.96);
      }
      if (typeof mat.metalness === 'number') mat.metalness = Math.min(mat.metalness, 0.18);
      mat.envMapIntensity = 0.32;
      mat.needsUpdate = true;
    }
  });
}

function mergeStaticRoom(root: THREE.Object3D): THREE.Group {
  root.updateMatrixWorld(true);
  type Bucket = { mat: THREE.Material; geos: THREE.BufferGeometry[]; cast: boolean; receive: boolean };
  const buckets = new Map<string, Bucket>();
  const multi: THREE.Mesh[] = [];

  root.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh) return;
    const mesh = o as THREE.Mesh;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    if (!mats.length || mats.length > 1) {
      multi.push(mesh);
      return;
    }
    const geo = mesh.geometry;
    if (!geo?.attributes?.position) return;
    const signature = [mats[0].uuid, Object.keys(geo.attributes).sort().join('|'), geo.index ? 'i' : 'n'].join('#');
    if (!buckets.has(signature)) {
      buckets.set(signature, { mat: mats[0], geos: [], cast: false, receive: false });
    }
    const bucket = buckets.get(signature)!;
    const clone = geo.clone();
    clone.applyMatrix4(mesh.matrixWorld);
    bucket.geos.push(clone);
    bucket.cast = bucket.cast || mesh.castShadow;
    bucket.receive = bucket.receive || mesh.receiveShadow;
  });

  const output = new THREE.Group();
  output.name = 'LivingRoomStatic';

  for (const bucket of buckets.values()) {
    if (bucket.geos.length === 1) {
      const mesh = new THREE.Mesh(bucket.geos[0], bucket.mat);
      mesh.castShadow = bucket.cast;
      mesh.receiveShadow = bucket.receive;
      output.add(mesh);
      continue;
    }
    const merged = mergeGeometries(bucket.geos, false);
    if (merged) {
      const mesh = new THREE.Mesh(merged, bucket.mat);
      mesh.castShadow = bucket.cast;
      mesh.receiveShadow = bucket.receive;
      output.add(mesh);
      bucket.geos.forEach((g) => g.dispose());
    } else {
      bucket.geos.forEach((g) => {
        const mesh = new THREE.Mesh(g, bucket.mat);
        mesh.castShadow = bucket.cast;
        mesh.receiveShadow = bucket.receive;
        output.add(mesh);
      });
    }
  }

  for (const mesh of multi) {
    const clone = mesh.clone();
    clone.geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    clone.position.set(0, 0, 0);
    clone.quaternion.identity();
    clone.scale.set(1, 1, 1);
    output.add(clone);
  }

  return output;
}

function createLivingRoom(): THREE.Group {
  const roomGroup = new THREE.Group();
  roomGroup.name = 'LivingRoom';

  const loader = new GLTFLoader();
  loader.load(
    '/models/living-room/living-room.glb',
    (gltf) => {
      const root = gltf.scene;
      root.updateMatrixWorld(true);

      // Safety: remove any residual piano assembly / line overlays / imported cameras.
      const removals: THREE.Object3D[] = [];
      root.traverse((o) => {
        const name = (o.name || '').toLowerCase();
        if (
          o.type === 'LineSegments' ||
          o.type === 'Line' ||
          (o as THREE.Camera).isCamera ||
          name.includes('piano') ||
          name.includes('yamaha') ||
          name.includes('banketa') ||
          name.includes('metronomo')
        ) {
          removals.push(o);
        }
      });
      for (const o of removals) o.parent?.remove(o);

      // Centre the room at the origin and put the floor exactly at y = 0.
      const bounds = new THREE.Box3().setFromObject(root);
      root.position.set(
        -(bounds.min.x + bounds.max.x) / 2,
        -bounds.min.y,
        -(bounds.min.z + bounds.max.z) / 2
      );
      root.updateMatrixWorld(true);

      tuneRoomMaterials(root);

      const merged = mergeStaticRoom(root);
      roomRoot = merged;
      roomGroup.add(merged);
      roomReady.value = true;
    },
    undefined,
    (err) => {
      console.warn('Living room model failed to load; using fallback studio.', err);
      roomGroup.add(createFallbackRoom());
      roomReady.value = true;
    }
  );

  return roomGroup;
}

function createFallbackRoom(): THREE.Group {
  const group = new THREE.Group();
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x231812, roughness: 0.62, metalness: 0.05 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x1c1410, roughness: 0.8 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(14, 6), wallMat);
  wall.position.set(0, 3, -3.56);
  wall.receiveShadow = true;
  group.add(wall);
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(10, 6), wallMat);
  backWall.position.set(-3.58, 3, 0);
  backWall.rotation.y = Math.PI / 2;
  backWall.receiveShadow = true;
  group.add(backWall);
  return group;
}

// --------------------------------------------------------------------------
// TV ASSEMBLY: CREDENZA + TELEVISION + MEDIA WALL + CABLE + LIGHTS
// --------------------------------------------------------------------------
function createCredenza(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'WalnutCredenza';

  const walnut = new THREE.MeshStandardMaterial({
    map: getWalnutTexture(),
    roughness: 0.36,
    metalness: 0.04,
    envMapIntensity: 0.4,
  });
  const walnutDark = new THREE.MeshStandardMaterial({
    color: 0x3a2418,
    roughness: 0.42,
    metalness: 0.04,
  });
  const brass = new THREE.MeshStandardMaterial({
    color: 0xc9a544,
    roughness: 0.26,
    metalness: 0.9,
    envMapIntensity: 0.7,
  });
  const shadowMat = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(),
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });

  const width = 2.22;
  const depth = 0.74;
  const bodyH = 0.295;
  const legH = 0.135;

  // Contact shadow
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(width + 0.7, depth + 1.15), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, 0.006, 0.04);
  shadow.renderOrder = 1;
  group.add(shadow);

  // Tapered legs with brass ferrules
  const legGeo = new THREE.CylinderGeometry(0.036, 0.022, legH, 10);
  const ferruleGeo = new THREE.CylinderGeometry(0.024, 0.019, 0.03, 10);
  for (const [x, z] of [
    [-width / 2 + 0.16, -depth / 2 + 0.12],
    [width / 2 - 0.16, -depth / 2 + 0.12],
    [-width / 2 + 0.16, depth / 2 - 0.12],
    [width / 2 - 0.16, depth / 2 - 0.12],
  ]) {
    const leg = new THREE.Mesh(legGeo, walnutDark);
    leg.position.set(x, legH / 2, z);
    leg.castShadow = true;
    group.add(leg);
    const ferrule = new THREE.Mesh(ferruleGeo, brass);
    ferrule.position.set(x, 0.015, z);
    ferrule.castShadow = true;
    group.add(ferrule);
  }

  const body = new THREE.Mesh(new RoundedBoxGeometry(width, bodyH, depth, 4, 0.014), walnut);
  body.position.y = legH + bodyH / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const top = new THREE.Mesh(new RoundedBoxGeometry(width + 0.07, 0.03, depth + 0.05, 4, 0.009), walnut);
  top.position.y = legH + bodyH + 0.015;
  top.castShadow = true;
  top.receiveShadow = true;
  group.add(top);

  // Two recessed sliding doors with brass pulls
  const doorMat = new THREE.MeshStandardMaterial({
    color: 0x2b1a11,
    roughness: 0.46,
    metalness: 0.03,
  });
  const doorGeo = new THREE.BoxGeometry(width / 2 - 0.12, bodyH - 0.075, 0.018);
  for (const x of [-width / 4 + 0.01, width / 4 - 0.01]) {
    const door = new THREE.Mesh(doorGeo, doorMat);
    door.position.set(x, legH + bodyH / 2, depth / 2 + 0.012);
    door.castShadow = true;
    group.add(door);
    const pull = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.11, 8), brass);
    pull.rotation.z = Math.PI / 2;
    pull.position.set(x + (x < 0 ? 0.31 : -0.31), legH + bodyH / 2, depth / 2 + 0.032);
    group.add(pull);
  }

  // Thin brass reveal under the top slab
  const reveal = new THREE.Mesh(new THREE.BoxGeometry(width - 0.05, 0.008, 0.012), brass);
  reveal.position.set(0, legH + bodyH + 0.002, depth / 2 + 0.005);
  group.add(reveal);

  group.position.y = 0;
  return group;
}

function createMediaWall(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'MediaWall';

  const slatMat = new THREE.MeshStandardMaterial({
    map: getSlatTexture(),
    roughness: 0.6,
    metalness: 0.04,
    color: 0xc9a17a,
  });

  const width = 2.26;
  const height = 2.02;
  const cx = 0;
  const wallLocalZ = ROOM_WALL_Z - TV_Z;
  const panel = new THREE.Mesh(new RoundedBoxGeometry(width, height, 0.055, 3, 0.012), slatMat);
  panel.position.set(cx, height / 2, wallLocalZ + 0.045);
  panel.castShadow = true;
  panel.receiveShadow = true;
  group.add(panel);

  return group;
}

function createCableRoute(): THREE.Group {
  const group = new THREE.Group();
  const wallLocalZ = ROOM_WALL_Z - TV_Z;
  const blackCable = new THREE.MeshStandardMaterial({ color: 0x0d0b0a, roughness: 0.86 });
  const greyCable = new THREE.MeshStandardMaterial({ color: 0x2a2724, roughness: 0.92 });

  const coax = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.44, 0.7, -0.3),
    new THREE.Vector3(-0.78, 0.3, -0.34),
    new THREE.Vector3(-0.92, 0.06, -0.18),
    new THREE.Vector3(-0.55, 0.018, 0.18),
    new THREE.Vector3(0.42, 0.016, 0.3),
    new THREE.Vector3(1.18, 0.014, 0.16),
  ]);
  const coaxMesh = new THREE.Mesh(new THREE.TubeGeometry(coax, 42, 0.014, 6, false), blackCable);
  coaxMesh.castShadow = true;
  group.add(coaxMesh);

  const power = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.42, 0.7, -0.28),
    new THREE.Vector3(0.58, 0.22, -0.33),
    new THREE.Vector3(0.9, 0.02, -0.1),
    new THREE.Vector3(1.48, 0.018, -0.3),
  ]);
  const powerMesh = new THREE.Mesh(new THREE.TubeGeometry(power, 32, 0.011, 6, false), greyCable);
  powerMesh.castShadow = true;
  group.add(powerMesh);

  // Wall outlet plate
  const plateMat = new THREE.MeshStandardMaterial({ color: 0x221d18, roughness: 0.5, metalness: 0.25 });
  const plate = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.24, 0.018, 2, 0.006), plateMat);
  plate.position.set(1.48, 0.3, wallLocalZ + 0.02);
  group.add(plate);
  for (const y of [0.255, 0.335]) {
    const socket = new THREE.Mesh(
      new THREE.BoxGeometry(0.044, 0.044, 0.006),
      new THREE.MeshStandardMaterial({ color: 0x0a0908, roughness: 0.8 })
    );
    socket.position.set(1.48, y, wallLocalZ + 0.032);
    group.add(socket);
  }

  return group;
}

function createHeroTelevision(): THREE.Group {
  const tv = new THREE.Group();
  tv.name = 'HeroTelevisionAssembly';
  tv.position.set(TV_X, 0, TV_Z);

  // Credenza + media wall + cable route all share the assembly transform.
  tv.add(createCredenza());
  tv.add(createMediaWall());
  tv.add(createCableRoute());

  // Screen bounce light
  screenLight = new THREE.PointLight(0x9dc7ff, 0.65, 4.6, 1.7);
  screenLight.position.set(0, 1.5, 0.55);
  tv.add(screenLight);

  // Pendant practical above the viewing area
  const pendant = createPendantLamp();
  pendant.position.set(0.9, 0, 2.45);
  tv.add(pendant);

  const loader = new GLTFLoader();
  loader.load(
    '/models/crt_tv_1990.glb',
    (gltf) => {
      const model = gltf.scene;
      model.name = 'PanasonicCRT';
      model.scale.setScalar(TV_SCALE);
      model.rotation.set(0, -TV_NATIVE_YAW, 0);

      model.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const raw of mats) {
            const mat = raw as THREE.MeshStandardMaterial;
            if (!mat) continue;
            mat.envMapIntensity = 0.55;
            if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace;
            if (mesh.name !== 'Screen' && typeof mat.roughness === 'number') {
              mat.roughness = THREE.MathUtils.clamp(mat.roughness * 0.9 + 0.08, 0.26, 0.68);
            }
          }
          if (mesh.name === 'Screen') {
            if (crtGlassMat) mesh.material = crtGlassMat;
            mesh.userData = { isCrtScreen: true };
            crtScreenMesh = mesh;
            interactiveMeshes.push(mesh);
          } else if (mesh.name === 'Front_buttons') {
            mesh.userData = { isDial: true };
            interactiveMeshes.push(mesh);
          }
        }
      });

      // Measure the corrected model and seat it precisely on the credenza.
      // Center the whole cabinet (not the curved screen mesh), align its front
      // face with the credenza front, and rest its base on the top slab.
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const centerX = (box.min.x + box.max.x) / 2;
      const bottom = box.min.y;
      const front = box.max.z;

      model.position.x -= centerX;
      model.position.y += CREDENZA_TOP - bottom + 0.004;
      model.position.z += CREDENZA_FRONT_Z - front;

      tv.add(model);
      tvModel = model;
    },
    undefined,
    (err) => {
      console.warn('CRT television model failed to load.', err);
    }
  );

  return tv;
}

function createPendantLamp(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'BroadcastPendant';

  const conduit = new THREE.MeshStandardMaterial({ color: 0x191512, roughness: 0.46, metalness: 0.55 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a544, roughness: 0.26, metalness: 0.9 });
  const enamel = new THREE.MeshStandardMaterial({
    color: 0x1f2b23,
    roughness: 0.34,
    metalness: 0.35,
    side: THREE.DoubleSide,
  });

  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.06, 18), conduit);
  canopy.position.y = 3.86;
  group.add(canopy);

  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.56, 10), conduit);
  rod.position.y = 3.56;
  group.add(rod);

  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.24, 28, 1, true), enamel);
  shade.position.y = 3.23;
  group.add(shade);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.014, 10, 30), brass);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 3.11;
  group.add(rim);

  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.072, 16, 16),
    new THREE.MeshStandardMaterial({
      color: 0xffd9a0,
      emissive: 0xffb45e,
      emissiveIntensity: 2.4,
      roughness: 0.18,
    })
  );
  bulb.position.y = 3.16;
  group.add(bulb);
  pendantBulb = bulb;

  pendantLight = new THREE.PointLight(0xffb870, 4.2, 8.5, 1.65);
  pendantLight.position.set(0, 3.13, 0);
  group.add(pendantLight);

  return group;
}

// --------------------------------------------------------------------------
// LIGHTING
// --------------------------------------------------------------------------
function setupLighting() {
  const isMobile = window.innerWidth <= 768;

  const ambient = new THREE.AmbientLight(0x2a2018, 0.62);
  scene.add(ambient);

  const hemi = new THREE.HemisphereLight(0xffd6a4, 0x17110d, 0.82);
  scene.add(hemi);

  keyLight = new THREE.DirectionalLight(0xffd7a3, 2.15);
  keyLight.position.set(4.4, 4.6, 3.4);
  keyLight.target.position.set(1.1, 0.9, -2.6);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
  keyLight.shadow.camera.left = -5.5;
  keyLight.shadow.camera.right = 5.5;
  keyLight.shadow.camera.top = 5.0;
  keyLight.shadow.camera.bottom = -2.0;
  keyLight.shadow.camera.near = 0.4;
  keyLight.shadow.camera.far = 16;
  keyLight.shadow.bias = -0.0006;
  keyLight.shadow.normalBias = 0.025;
  scene.add(keyLight);
  scene.add(keyLight.target);

  const rim = new THREE.DirectionalLight(0xffb45e, 0.95);
  rim.position.set(-4.2, 3.4, -1.2);
  rim.target.position.set(1.0, 0.9, -3.0);
  scene.add(rim);
  scene.add(rim.target);

  // Soft warm fill from the open side of the room.
  const fill = new THREE.PointLight(0xffc58a, 1.8, 7.5, 1.8);
  fill.position.set(3.1, 2.4, 2.2);
  scene.add(fill);

  // Practical spot washing the media wall
  practicalSpotLight = new THREE.SpotLight(0xffc489, 2.8, 7.2, Math.PI * 0.28, 0.5, 1.4);
  practicalSpotLight.position.set(1.05, 2.75, -1.9);
  practicalSpotLight.target.position.set(TV_X, 1.0, ROOM_WALL_Z);
  practicalSpotLight.castShadow = isMobile ? false : true;
  practicalSpotLight.shadow.bias = -0.0007;
  practicalSpotLight.shadow.mapSize.set(isMobile ? 512 : 1024, isMobile ? 512 : 1024);
  scene.add(practicalSpotLight);
  scene.add(practicalSpotLight.target);

  // Fine dust motes in the projector beam (very subtle, static geometry)
  const dustGeo = new THREE.BufferGeometry();
  const count = 160;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = 0.2 + Math.random() * 2.4;
    positions[i * 3 + 1] = 0.35 + Math.random() * 2.4;
    positions[i * 3 + 2] = -3.4 + Math.random() * 3.0;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const dust = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({ color: 0xffd9a0, size: 0.008, transparent: true, opacity: 0.35, depthWrite: false })
  );
  dust.name = 'DustMotes';
  scene.add(dust);
}

// --------------------------------------------------------------------------
// VOLTAGE SAG
// --------------------------------------------------------------------------
let lastSagTime = 0;
let sagActive = false;
let sagStart = 0;
let nextSag = 4500;

const PENDANT_BASE = 4.2;
const SPOT_BASE = 2.8;
const BULB_BASE = 2.4;

function updatePracticalFlicker(time: number) {
  if (!pendantLight || !pendantBulb || !practicalSpotLight) return;

  const steady = props.paused || prefersReducedMotion.value;
  if (steady) {
    pendantLight.intensity = PENDANT_BASE;
    practicalSpotLight.intensity = SPOT_BASE;
    (pendantBulb.material as THREE.MeshStandardMaterial).emissiveIntensity = BULB_BASE;
    return;
  }

  if (!sagActive && time - lastSagTime > nextSag) {
    sagActive = true;
    sagStart = time;
  }

  if (sagActive) {
    const elapsed = time - sagStart;
    if (elapsed < 210) {
      const dip = 0.5 + Math.sin(elapsed * 0.085) * 0.18;
      pendantLight.intensity = PENDANT_BASE * dip;
      practicalSpotLight.intensity = SPOT_BASE * dip;
      (pendantBulb.material as THREE.MeshStandardMaterial).emissiveIntensity = BULB_BASE * dip;
    } else {
      sagActive = false;
      lastSagTime = time;
      nextSag = 3800 + Math.random() * 2800;
      pendantLight.intensity = PENDANT_BASE;
      practicalSpotLight.intensity = SPOT_BASE;
      (pendantBulb.material as THREE.MeshStandardMaterial).emissiveIntensity = BULB_BASE;
    }
  } else {
    pendantLight.intensity = PENDANT_BASE;
    practicalSpotLight.intensity = SPOT_BASE;
    (pendantBulb.material as THREE.MeshStandardMaterial).emissiveIntensity = BULB_BASE;
  }
}

// --------------------------------------------------------------------------
// CAMERA FRAMING
// --------------------------------------------------------------------------
function updateCameraFraming(_now: number) {
  if (!camera) return;
  const aspect = camera.aspect;
  const portrait = aspect < 0.82;
  const tablet = aspect >= 0.82 && aspect < 1.38;

  let px = 2.45;
  let py = 1.52;
  let pz = 1.5;
  let lx = 1.35;
  let ly = 1.06;
  let lz = -2.68;
  let fov = 42;

  if (portrait) {
    px = 2.05;
    py = 1.72;
    pz = 3.15;
    lx = 1.35;
    ly = 1.04;
    lz = -2.62;
    fov = 52;
  } else if (tablet) {
    px = 2.45;
    py = 1.62;
    pz = 2.5;
    lx = 1.35;
    ly = 1.04;
    lz = -2.66;
    fov = 47;
  }

  if (props.activeId) {
    px = portrait ? 2.55 : 1.95;
    py = portrait ? 1.55 : 1.36;
    pz = portrait ? 1.2 : 0.2;
    lx = 1.38;
    ly = 1.12;
    lz = -2.76;
    fov = portrait ? 50 : 41;
  } else if (props.tvState === 'OFF') {
    pz += portrait ? 0.1 : 0.2;
  }

  if (!portrait && !tablet && !prefersReducedMotion.value) {
    px += mouse.x * 0.07;
    py += mouse.y * 0.045;
  }

  cameraTargetPos.set(px, py, pz);
  targetLookAt.set(lx, ly, lz);

  camera.position.lerp(cameraTargetPos, 0.055);
  cameraLookAt.lerp(targetLookAt, 0.065);
  camera.lookAt(cameraLookAt);

  if (Math.abs(camera.fov - fov) > 0.02) {
    camera.fov += (fov - camera.fov) * 0.06;
    camera.updateProjectionMatrix();
    currentFov = camera.fov;
  }
}

// --------------------------------------------------------------------------
// ANIMATION LOOP
// --------------------------------------------------------------------------
function animate(time: number) {
  animationFrameId = requestAnimationFrame(animate);
  renderCrtScreen(time);
  updatePracticalFlicker(time);
  updateCameraFraming(time);

  if (screenLight) {
    const target =
      props.tvState === 'OFF' ? 0.02 : props.tvState === 'BOOTING' ? 1.35 : props.currentChannel === 8 ? 0.55 : 0.78;
    screenLight.intensity += (target - screenLight.intensity) * 0.08;
    const ch = props.currentChannel;
    const tint = ch === 8 ? 0x8fffc2 : ch === 7 ? 0xa8d8ff : 0x9dc7ff;
    screenLight.color.lerp(new THREE.Color(tint), 0.05);
  }

  renderer.render(scene, camera);
}

// --------------------------------------------------------------------------
// POINTER / KEYBOARD INTERACTIONS
// --------------------------------------------------------------------------
function onPointerMove(e: PointerEvent) {
  if (!containerRef.value) return;
  const rect = containerRef.value.getBoundingClientRect();
  mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

  if (camera) {
    raycaster.setFromCamera(mouse, camera);
    const hits = raycaster.intersectObjects(interactiveMeshes, true);
    containerRef.value.style.cursor = hits.length > 0 ? 'pointer' : 'default';
  }
}

function onPointerDown(e: PointerEvent) {
  if (!camera || !containerRef.value) return;
  const rect = containerRef.value.getBoundingClientRect();
  const clickMouse = new THREE.Vector2(
    ((e.clientX - rect.left) / rect.width) * 2 - 1,
    -((e.clientY - rect.top) / rect.height) * 2 + 1
  );
  raycaster.setFromCamera(clickMouse, camera);
  const hits = raycaster.intersectObjects(interactiveMeshes, true);

  if (hits.length > 0) {
    let obj: THREE.Object3D | null = hits[0].object;
    while (obj && !obj.userData?.isCrtScreen && !obj.userData?.isDial && obj.parent) {
      obj = obj.parent;
    }

    if (obj?.userData?.isDial) {
      triggerChannelCycle();
    } else if (obj?.userData?.isCrtScreen) {
      if (props.tvState === 'OFF') {
        triggerPowerToggle();
      } else if (props.currentChannel === 8) {
        playDialClick();
        emit('open-project', 'about');
      } else {
        const activeProj = props.projects[props.currentChannel - 1] || props.projects[0];
        if (activeProj) {
          playDialClick();
          emit('open-project', activeProj.id);
        }
      }
    }
  } else if (props.tvState === 'OFF') {
    triggerPowerToggle();
  }
}

function triggerPowerToggle() {
  playMechanicalClick();
  if (props.tvState === 'OFF') {
    bootStartTime = performance.now();
    playCrtStartup();
    emit('power-on');
  } else {
    emit('power-off');
  }
}

function triggerChannelCycle() {
  playDialClick();
  const nextCh = props.currentChannel >= 8 ? 1 : props.currentChannel + 1;
  emit('change-channel', nextCh);
}

function onKeyDown(e: KeyboardEvent) {
  if (document.querySelector('[role="dialog"]')) return;
  if (
    e.target instanceof Element &&
    e.target.closest('input, textarea, select, button, a, [role="button"]')
  ) {
    return;
  }
}

function onResize() {
  if (!containerRef.value || !camera || !renderer) return;
  const width = containerRef.value.clientWidth;
  const height = containerRef.value.clientHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, window.innerWidth <= 768 ? 1.6 : 2));
}

function onMotionPreference(e: MediaQueryListEvent | MediaQueryList) {
  prefersReducedMotion.value = e.matches;
}

// --------------------------------------------------------------------------
// LIFECYCLE
// --------------------------------------------------------------------------
onMounted(() => {
  if (!containerRef.value) return;

  motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  onMotionPreference(motionQuery);
  motionQuery.addEventListener('change', onMotionPreference);

  preloadProjectAssets();
  initCrtCanvas();

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x080706);
  scene.fog = new THREE.FogExp2(0x080706, 0.026);

  const width = containerRef.value.clientWidth;
  const height = containerRef.value.clientHeight;
  camera = new THREE.PerspectiveCamera(44, width / height, 0.05, 60);
  camera.position.copy(cameraPos);
  camera.lookAt(cameraLookAt);

  renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, window.innerWidth <= 768 ? 1.6 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.94;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  containerRef.value.appendChild(renderer.domElement);

  pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();
  environmentTarget = pmrem.fromScene(envScene, 0.04);
  scene.environment = environmentTarget.texture;
  scene.environmentIntensity = 0.22;
  envScene.dispose?.();

  setupLighting();

  const room = createLivingRoom();
  scene.add(room);

  tvRoot = createHeroTelevision();
  scene.add(tvRoot);

  window.addEventListener('resize', onResize);
  window.addEventListener('keydown', onKeyDown);

  animationFrameId = requestAnimationFrame(animate);
  lastChannelSwitchTime = performance.now() - 5000;
});

onBeforeUnmount(() => {
  cancelAnimationFrame(animationFrameId);
  window.removeEventListener('resize', onResize);
  window.removeEventListener('keydown', onKeyDown);
  motionQuery?.removeEventListener('change', onMotionPreference);

  for (const v of Object.values(projectVideos)) {
    v.pause();
    v.src = '';
  }

  if (scene) {
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();
    scene.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh) return;
      const mesh = o as THREE.Mesh;
      if (mesh.geometry) geos.add(mesh.geometry);
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of list) {
        if (!m) continue;
        mats.add(m);
        for (const key of Object.keys(m)) {
          const val = (m as unknown as Record<string, unknown>)[key];
          if (val instanceof THREE.Texture) textures.add(val);
        }
      }
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
  }

  environmentTarget?.dispose();
  pmrem?.dispose();

  if (renderer) {
    renderer.dispose();
    if (renderer.domElement.parentElement) {
      renderer.domElement.parentElement.removeChild(renderer.domElement);
    }
  }

  roomRoot = null;
  tvRoot = null;
  tvModel = null;
  crtScreenMesh = null;
});

watch(
  () => props.currentChannel,
  (newCh, oldCh) => {
    if (newCh !== oldCh && props.tvState !== 'OFF') {
      lastChannelSwitchTime = performance.now();
      playStaticBurst(0.18);
      updateActiveVideoPlayback(true);
    }
  }
);

watch(
  () => props.paused,
  () => updateActiveVideoPlayback(false)
);

watch(
  () => props.tvState,
  (st) => {
    if (st === 'BOOTING') bootStartTime = performance.now();
    else if (st === 'WORLD') updateActiveVideoPlayback(true);
    else if (st === 'OFF') updateActiveVideoPlayback(false);
  }
);

watch(
  () => prefersReducedMotion.value,
  () => updateActiveVideoPlayback(false)
);
</script>

<template>
  <div class="retro-world-viewport">
    <div
      ref="containerRef"
      class="retro-canvas-container"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
    />

    <transition name="room-fade">
      <div v-if="!roomReady" class="room-loading" aria-live="polite">
        <span class="room-loading-dot" />
        <span class="room-loading-label">TUNING RECEIVER ROOM</span>
        <span class="room-loading-sub">LIVING ROOM // 1990 PANASONIC</span>
      </div>
    </transition>

    <button
      v-if="tvState === 'OFF'"
      type="button"
      class="tv-off-prompt"
      aria-label="Turn on vintage television"
      @click="triggerPowerToggle"
    >
      <span class="prompt-led" />
      <span class="prompt-text">PRESS POWER TO ENTER</span>
      <span class="prompt-key">[ SPACE / ENTER ]</span>
    </button>
  </div>
</template>

<style scoped>
.retro-world-viewport {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  background: #080706;
}

.retro-canvas-container {
  width: 100%;
  height: 100%;
  touch-action: none;
}

.room-loading {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  background:
    radial-gradient(ellipse at center, rgba(40, 28, 20, 0.55), rgba(8, 7, 6, 0.96) 70%),
    #080706;
  color: #f6ede0;
  font-family: var(--font-mono, monospace);
  pointer-events: none;
  z-index: 4;
}

.room-loading-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #10b981;
  box-shadow: 0 0 14px #10b981;
  animation: room-pulse 1.4s ease-in-out infinite;
}

.room-loading-label {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.22em;
  color: #d4af37;
}

.room-loading-sub {
  font-size: 10px;
  letter-spacing: 0.14em;
  color: #8e7d6b;
}

@keyframes room-pulse {
  0%, 100% { opacity: 0.45; transform: scale(0.9); }
  50% { opacity: 1; transform: scale(1.12); }
}

.room-fade-leave-active {
  transition: opacity 0.6s ease;
}

.room-fade-leave-to {
  opacity: 0;
}

.tv-off-prompt {
  appearance: none;
  position: absolute;
  bottom: 11%;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 10px;
  background: rgba(20, 16, 13, 0.9);
  border: 1px solid rgba(212, 175, 55, 0.45);
  border-radius: 999px;
  padding: 10px 22px;
  color: #f6ede0;
  font-family: var(--font-mono, monospace);
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.08em;
  cursor: pointer;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.8), 0 0 16px rgba(212, 175, 55, 0.25);
  backdrop-filter: blur(8px);
  transition: all 0.2s ease;
  user-select: none;
  z-index: 5;
}

.tv-off-prompt:hover,
.tv-off-prompt:focus-visible {
  background: rgba(35, 27, 21, 0.95);
  border-color: var(--brass, #d4af37);
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.9), 0 0 24px rgba(212, 175, 55, 0.45);
  transform: translateX(-50%) translateY(-2px);
  outline: none;
}

.prompt-led {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #ef4444;
  box-shadow: 0 0 8px #ef4444;
  animation: pulse-red 2s infinite ease-in-out;
}

@keyframes pulse-red {
  0%, 100% { opacity: 0.6; transform: scale(0.95); }
  50% { opacity: 1; transform: scale(1.1); }
}

.prompt-key {
  color: #d4af37;
  font-size: 11px;
  opacity: 0.85;
}

@media (max-width: 768px) {
  .tv-off-prompt {
    bottom: 8.5%;
    font-size: 10.5px;
    padding: 8px 15px;
    gap: 7px;
    max-width: calc(100vw - 32px);
  }
  .prompt-key {
    display: none;
  }
}
</style>
