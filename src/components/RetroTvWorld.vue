<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, watch } from 'vue';
import * as THREE from 'three';
import { buildCrtCabinet } from '../scene/lairCabinet';
import { Joinery } from '../scene/lairJoinery';
import { StaticSurfaces } from '../scene/lairSurfaces';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { disposeSceneResources, mountLairEnvironment } from '../scene/lairEnvironment';
import {
  LAIR_BREAKPOINT_MOBILE_MAX, LAIR_BREAKPOINT_TABLET_MAX, LAIR_CAMERA_PRESETS,
  resolveCameraPresetFov, type CameraPreset,
} from '../data/lairCatalog';
import { mountLairLighting } from '../scene/lairLighting';
import { mountStudyProps } from '../scene/lairProps';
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

let disposed = false;
let candles: ReturnType<typeof mountStudyProps>;
const detachedMaterials: THREE.Material[] = [];
let tvRoot: THREE.Group | null = null;
let tvModel: THREE.Object3D | null = null;
let crtScreenMesh: THREE.Mesh | null = null;
let screenLight: THREE.PointLight | null = null;
let lighting: ReturnType<typeof mountLairLighting>;
let sceneSeconds = 0;
let lastFrame: number | undefined;

const interactiveMeshes: THREE.Object3D[] = [];
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2(0, 0);

// TV assembly placement in the central window bay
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
let preset: CameraPreset = LAIR_CAMERA_PRESETS.desktop;
const cameraTargetPos = new THREE.Vector3();
const targetLookAt = new THREE.Vector3();
const upAxis = new THREE.Vector3(0, 1, 0);
const screenTint = new THREE.Color();
let yaw = 0;
let drag: { id: number; x: number; y: number; startYaw: number; moved: boolean } | null = null;

// CRT canvas + video state
let crtCanvas: HTMLCanvasElement | null = null;
let crtCtx: CanvasRenderingContext2D | null = null;
let crtTexture: THREE.CanvasTexture | null = null;
let crtGlassMat: THREE.MeshStandardMaterial | null = null;
let offFrameDrawn = false;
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
// CRT SCREEN CONTENT (LIVE PROJECT FEEDS + ABOUT ME CHANNEL)
// --------------------------------------------------------------------------
function renderCrtScreen(time: number) {
  if (!crtCtx || !crtCanvas) return;
  const ctx = crtCtx;
  const w = 1280;
  const h = 960;

  if (props.tvState !== 'OFF') offFrameDrawn = false;
  if (props.tvState === 'OFF') {
    if (offFrameDrawn) return;
    offFrameDrawn = true;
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
// CRT ASSEMBLY
// --------------------------------------------------------------------------
function createCableRoute(): THREE.Group {
  const group = new THREE.Group();
  const wallLocalZ = ROOM_WALL_Z - TV_Z;
  const blackCable = new THREE.MeshStandardMaterial({ color: 0x0d0b0a, roughness: 0.86 });
  const greyCable = new THREE.MeshStandardMaterial({ color: 0x2a2724, roughness: 0.92 });

  const coax = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.44, 0.7, -0.3),
    new THREE.Vector3(-0.78, 0.3, -0.378),
    new THREE.Vector3(-0.92, 0.082, -0.36),
    new THREE.Vector3(-0.55, 0.071, 0.18),
    new THREE.Vector3(0.42, 0.068, 0.3),
    new THREE.Vector3(1.18, 0.068, 0.16),
  ]);
  const coaxMesh = new THREE.Mesh(new THREE.TubeGeometry(coax, 42, 0.014, 6, false), blackCable);
  coaxMesh.castShadow = false;
  group.add(coaxMesh);

  const power = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.42, 0.7, -0.28),
    new THREE.Vector3(0.58, 0.22, -0.378),
    new THREE.Vector3(0.9, 0.092, -0.378),
    new THREE.Vector3(1.18, 0.078, -0.354),
    new THREE.Vector3(1.19, 0.255, -0.416),
  ]);
  const powerMesh = new THREE.Mesh(new THREE.TubeGeometry(power, 32, 0.011, 6, false), greyCable);
  powerMesh.castShadow = false;
  group.add(powerMesh);

  // Wall outlet plate
  const plateMat = new THREE.MeshStandardMaterial({ color: 0x221d18, roughness: 0.5, metalness: 0.25 });
  const plate = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.24, 0.018, 2, 0.006), plateMat);
  plate.position.set(1.19, 0.3, wallLocalZ + 0.02);
  group.add(plate);
  for (const y of [0.255, 0.335]) {
    const socket = new THREE.Mesh(
      new THREE.BoxGeometry(0.044, 0.044, 0.006),
      new THREE.MeshStandardMaterial({ color: 0x0a0908, roughness: 0.8 })
    );
    socket.position.set(1.19, y, wallLocalZ + 0.032);
    group.add(socket);
  }

  return group;
}

function createHeroTelevision(surfaces: StaticSurfaces): THREE.Group {
  const tv = new THREE.Group();
  tv.name = 'HeroTelevisionAssembly';
  tv.position.set(TV_X, 0, TV_Z);

  // Bake the stationary cabinetry into the room batches. Keep the CRT raycastable.
  buildCrtCabinet(new Joinery(surfaces).at(TV_X, 0, TV_Z));
  tv.add(createCableRoute());

  // Screen bounce light
  screenLight = new THREE.PointLight(0x9dc7ff, 0.65, 4.6, 1.7);
  screenLight.position.set(0, 1.5, 0.55);
  tv.add(screenLight);

  const loader = new GLTFLoader();
  loader.load(
    '/models/crt_tv_1990.glb',
    (gltf) => {
      const model = gltf.scene;
      if (disposed) {
        disposeSceneResources(model);
        return;
      }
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
            if (crtGlassMat) {
              detachedMaterials.push(...mats);
              mesh.material = crtGlassMat;
            }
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
      renderer.shadowMap.needsUpdate = true;
    },
    undefined,
    (err) => {
      console.warn('CRT television model failed to load.', err);
    }
  );

  return tv;
}

function setCameraPreset(width: number) {
  preset = width <= LAIR_BREAKPOINT_MOBILE_MAX ? LAIR_CAMERA_PRESETS.mobile
    : width <= LAIR_BREAKPOINT_TABLET_MAX ? LAIR_CAMERA_PRESETS.tablet : LAIR_CAMERA_PRESETS.desktop;
  camera.position.set(...preset.position);
  targetLookAt.set(...preset.lookAt);
  camera.fov = resolveCameraPresetFov(preset, camera.aspect);
  camera.updateProjectionMatrix();
  yaw = THREE.MathUtils.clamp(yaw, -(preset.maxYawRad ?? 0), preset.maxYawRad ?? 0);
  camera.lookAt(targetLookAt);
  camera.rotateOnWorldAxis(upAxis, yaw);
}

function updateCameraFraming(frozen: boolean) {
  if (preset.pointerParallaxMeters && !frozen) {
    cameraTargetPos.set(...preset.position);
    cameraTargetPos.x += mouse.x * preset.pointerParallaxMeters;
    cameraTargetPos.y += mouse.y * preset.pointerParallaxMeters * 0.75;
    camera.position.lerp(cameraTargetPos, 0.055);
  }
  camera.lookAt(targetLookAt);
  if (yaw) camera.rotateOnWorldAxis(upAxis, yaw);
}

// --------------------------------------------------------------------------
// ANIMATION LOOP
// --------------------------------------------------------------------------
function animate(time: number) {
  animationFrameId = requestAnimationFrame(animate);
  const frozen = props.paused || prefersReducedMotion.value;
  const delta = Math.min(0.05, (time - (lastFrame ?? time)) / 1000);
  lastFrame = time;
  if (!frozen) {
    sceneSeconds += delta;
    candles.update(sceneSeconds);
    lighting.update(sceneSeconds);
  }
  renderCrtScreen(time);
  updateCameraFraming(frozen);

  if (screenLight) {
    const target =
      props.tvState === 'OFF' ? 0.02 : props.tvState === 'BOOTING' ? 1.35 : props.currentChannel === 8 ? 0.55 : 0.78;
    screenLight.intensity += (target - screenLight.intensity) * (frozen ? 1 : 0.08);
    const ch = props.currentChannel;
    const tint = ch === 8 ? 0x8fffc2 : ch === 7 ? 0xa8d8ff : 0x9dc7ff;
    screenLight.color.lerp(screenTint.setHex(tint), frozen ? 1 : 0.05);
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

  if (drag && drag.id === e.pointerId) {
    const dx = e.clientX - drag.x;
    if (Math.hypot(dx, e.clientY - drag.y) > 6) drag.moved = true;
    if (drag.moved && preset.maxYawRad) {
      yaw = THREE.MathUtils.clamp(drag.startYaw + dx / rect.width * preset.maxYawRad * 2,
        -preset.maxYawRad, preset.maxYawRad);
      containerRef.value.style.cursor = 'grabbing';
      return;
    }
  }
  if (camera) {
    raycaster.setFromCamera(mouse, camera);
    const hits = raycaster.intersectObjects(interactiveMeshes, true);
    containerRef.value.style.cursor = hits.length > 0 ? 'pointer' : 'default';
  }
}

function onPointerDown(e: PointerEvent) {
  if (!e.isPrimary || e.button !== 0 || !containerRef.value || document.querySelector('[role="dialog"]')) return;
  if (!preset.maxYawRad) {
    activateTelevision(e);
    return;
  }
  // On pannable presets the same gesture can start over the CRT. Commit a
  // tap only on release so a drag never powers on or opens a dossier.
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, startYaw: yaw, moved: false };
  containerRef.value.setPointerCapture(e.pointerId);
}

function onPointerUp(e: PointerEvent) {
  if (!drag || drag.id !== e.pointerId) return;
  const tap = !drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) <= 6;
  cancelDrag(e);
  if (tap && !document.querySelector('[role="dialog"]')) activateTelevision(e);
}

function cancelDrag(e: PointerEvent) {
  if (drag?.id !== e.pointerId) return;
  drag = null;
  if (containerRef.value) containerRef.value.style.cursor = 'default';
}

function activateTelevision(e: PointerEvent) {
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
  setCameraPreset(width);
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, preset.id === 'mobile' ? 1.4 : 1.75));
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

  const width = containerRef.value.clientWidth;
  const height = containerRef.value.clientHeight;
  camera = new THREE.PerspectiveCamera(44, width / height, 0.05, 60);
  setCameraPreset(width);

  renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, preset.id === 'mobile' ? 1.4 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.13;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // All moon-shadow casters are static. Refresh when the CRT arrives.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  containerRef.value.appendChild(renderer.domElement);

  pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();
  environmentTarget = pmrem.fromScene(envScene, 0.04);
  scene.environment = environmentTarget.texture;
  scene.environmentIntensity = 0.29;
  envScene.dispose?.();

  lighting = mountLairLighting(scene, preset.id === 'mobile');

  const surfaces = new StaticSurfaces();
  mountLairEnvironment(scene, surfaces);
  candles = mountStudyProps(scene, surfaces);
  tvRoot = createHeroTelevision(surfaces);
  scene.add(tvRoot);
  const manager = new THREE.LoadingManager(() => {
    if (!disposed) roomReady.value = true;
  });
  surfaces.mount(scene, manager);
  window.addEventListener('resize', onResize);
  window.addEventListener('keydown', onKeyDown);

  animationFrameId = requestAnimationFrame(animate);
  lastChannelSwitchTime = performance.now() - 5000;
});

onBeforeUnmount(() => {
  disposed = true;
  cancelAnimationFrame(animationFrameId);
  window.removeEventListener('resize', onResize);
  window.removeEventListener('keydown', onKeyDown);
  motionQuery?.removeEventListener('change', onMotionPreference);

  for (const v of Object.values(projectVideos)) {
    v.pause();
    v.src = '';
  }

  if (crtGlassMat) detachedMaterials.push(crtGlassMat);
  if (scene) disposeSceneResources(scene, detachedMaterials);
  detachedMaterials.length = 0;
  interactiveMeshes.length = 0;

  environmentTarget?.dispose();
  pmrem?.dispose();

  if (renderer) {
    renderer.dispose();
    if (renderer.domElement.parentElement) {
      renderer.domElement.parentElement.removeChild(renderer.domElement);
    }
  }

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
      @pointerup="onPointerUp"
      @pointercancel="cancelDrag"
      @lostpointercapture="cancelDrag"
    />

    <transition name="room-fade">
      <div v-if="!roomReady" class="room-loading" aria-live="polite">
        <span class="room-loading-dot" />
        <span class="room-loading-label">TUNING THE STUDY</span>
        <span class="room-loading-sub">ARCHMAGE STUDY // 1990 PANASONIC</span>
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

.retro-canvas-container::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(ellipse at 51% 49%, transparent 49%, rgba(7, 3, 16, 0.19) 78%, rgba(5, 3, 13, 0.54));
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
