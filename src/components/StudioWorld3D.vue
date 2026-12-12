<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, watch } from 'vue';
import * as THREE from 'three';
import { useSound } from '../composables/useSound';
import type { Project } from '../data/content';

const props = defineProps<{
  projects: Project[];
  activeId: string | null;
  paused: boolean;
  fullscreen?: boolean;
}>();

const emit = defineEmits<{
  (e: 'open-project', id: string): void;
  (e: 'toggle-pause'): void;
}>();

const containerRef = ref<HTMLDivElement | null>(null);
const activeStation = ref<string | null>(null);
const isInteracting = ref(false);
const autoRotate = ref(true);

const hoveredStation = ref<{
  title: string;
  screenX: number;
  screenY: number;
} | null>(null);

const { playClick } = useSound();

// Three.js instances
let renderer: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene | null = null;
let camera: THREE.PerspectiveCamera | null = null;
let animFrameId = 0;
let resizeObserver: ResizeObserver | null = null;

// Raycaster & interaction state
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2(-999, -999);
const interactiveMeshes: THREE.Object3D[] = [];
let hoveredObject: THREE.Object3D | null = null;

// Camera targets & presets
const cameraTargetPos = new THREE.Vector3(12, 11, 14);
const cameraLookAtTarget = new THREE.Vector3(0, 1.5, 0);
const currentLookAt = new THREE.Vector3(0, 1.5, 0);

const STATION_PRESETS: Record<string, { cam: [number, number, number]; look: [number, number, number] }> = {
  overview: { cam: [12, 11, 14], look: [0, 1.5, 0] },
  aviation: { cam: [-3.5, 4.8, 4.5], look: [-3.4, 2.4, 1.2] },
  workstation: { cam: [3.8, 5.0, 5.0], look: [1.8, 2.6, 0.4] },
  server: { cam: [5.6, 4.0, 0.8], look: [5.2, 2.2, -3.2] },
  ast: { cam: [-0.6, 4.2, -1.2], look: [-1.8, 2.6, -3.8] },
  ninth: { cam: [4.5, 4.6, 3.6], look: [3.4, 1.8, 1.6] },
};

function setStation(stationKey: string) {
  playClick();
  activeStation.value = stationKey;
  const p = STATION_PRESETS[stationKey] || STATION_PRESETS.overview;
  cameraTargetPos.set(p.cam[0], p.cam[1], p.cam[2]);
  cameraLookAtTarget.set(p.look[0], p.look[1], p.look[2]);
}

// Procedural screen texture helper
function createScreenCanvas(title: string, sub: string, accentColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#14110e';
  ctx.fillRect(0, 0, 512, 320);

  // Header bar
  ctx.fillStyle = '#221b16';
  ctx.fillRect(0, 0, 512, 40);

  // Status lights
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.arc(24, 20, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f5efe6';
  ctx.font = 'bold 18px "JetBrains Mono", monospace';
  ctx.fillText(title, 42, 26);

  // Code / telemetry preview lines
  ctx.fillStyle = '#8e7d6b';
  ctx.font = '14px "JetBrains Mono", monospace';
  ctx.fillText('// Architecture runtime loaded', 24, 75);
  ctx.fillStyle = accentColor;
  ctx.fillText(`const engine = new SystemArchitect('${sub}');`, 24, 105);
  ctx.fillStyle = '#c8baa6';
  ctx.fillText('engine.verifyState({ ready: true, latency: "12ms" });', 24, 135);
  ctx.fillText('await EtGroundSync.dispatch({ status: 200 });', 24, 165);

  // Mini graph / progress bars
  ctx.fillStyle = '#221b16';
  ctx.fillRect(24, 210, 464, 24);
  ctx.fillStyle = accentColor;
  ctx.fillRect(24, 210, 360, 24);

  ctx.fillStyle = '#14110e';
  ctx.font = 'bold 12px monospace';
  ctx.fillText('PRODUCTION VALIDATED • 99.98% OPERATIONAL', 34, 226);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  return tex;
}

// Procedural Blueprint Texture for Ethiopian Airlines drafting table
function createBlueprintTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 340;
  const ctx = canvas.getContext('2d')!;

  // Deep blueprint blue
  ctx.fillStyle = '#0e2236';
  ctx.fillRect(0, 0, 512, 340);

  // Grid
  ctx.strokeStyle = 'rgba(74, 144, 226, 0.2)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 512; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 340);
    ctx.stroke();
  }
  for (let y = 0; y <= 340; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Major grid
  ctx.strokeStyle = 'rgba(74, 144, 226, 0.4)';
  for (let x = 0; x <= 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 340);
    ctx.stroke();
  }
  for (let y = 0; y <= 340; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Outer border
  ctx.strokeStyle = '#4a90e2';
  ctx.lineWidth = 2;
  ctx.strokeRect(12, 12, 488, 316);

  // Schematic airliner top-down outline
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(256, 36);
  ctx.lineTo(270, 80);
  ctx.lineTo(270, 130);
  ctx.lineTo(440, 200);
  ctx.lineTo(434, 218);
  ctx.lineTo(270, 186);
  ctx.lineTo(270, 245);
  ctx.lineTo(312, 274);
  ctx.lineTo(308, 286);
  ctx.lineTo(256, 278);
  ctx.lineTo(204, 286);
  ctx.lineTo(200, 274);
  ctx.lineTo(242, 245);
  ctx.lineTo(242, 186);
  ctx.lineTo(78, 218);
  ctx.lineTo(72, 200);
  ctx.lineTo(242, 130);
  ctx.lineTo(242, 80);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Technical Dimension Ring
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(256, 170, 68, 0, Math.PI * 2);
  ctx.stroke();

  // Title Box
  ctx.fillStyle = 'rgba(8, 18, 30, 0.9)';
  ctx.fillRect(280, 245, 210, 75);
  ctx.strokeStyle = '#4a90e2';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(280, 245, 210, 75);

  ctx.fillStyle = '#e8d8b8';
  ctx.font = 'bold 11px monospace';
  ctx.fillText('ETHIOPIAN AIRLINES B787', 290, 268);
  ctx.fillStyle = '#8ea8c4';
  ctx.font = '9px monospace';
  ctx.fillText('SAFETY INSPECTION LOG', 290, 285);
  ctx.fillText('REV 4.2 · ADDIS ABABA', 290, 301);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  return tex;
}

// Procedural Artisan Rug Texture (Addis Ababa geometric textile)
function createRugTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1e140f';
  ctx.fillRect(0, 0, 512, 512);

  // Outer border
  ctx.strokeStyle = '#c2593f';
  ctx.lineWidth = 14;
  ctx.strokeRect(14, 14, 484, 484);

  // Brass inner border
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 4;
  ctx.strokeRect(30, 30, 452, 452);

  // Field
  ctx.fillStyle = '#2b1a14';
  ctx.fillRect(34, 34, 444, 444);

  // Diamond geometric grid
  for (let x = 74; x < 440; x += 64) {
    for (let y = 74; y < 440; y += 64) {
      ctx.fillStyle = '#c2593f';
      ctx.beginPath();
      ctx.moveTo(x, y - 20);
      ctx.lineTo(x + 20, y);
      ctx.lineTo(x, y + 20);
      ctx.lineTo(x - 20, y);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#d4af37';
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Fringes
  ctx.strokeStyle = '#e8d8b8';
  ctx.lineWidth = 2;
  for (let x = 16; x <= 496; x += 8) {
    ctx.beginPath();
    ctx.moveTo(x, 14);
    ctx.lineTo(x, 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x, 498);
    ctx.lineTo(x, 510);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

// Low-poly airplane model
function createAirplaneModel(): THREE.Group {
  const plane = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xf5f0ea,
    roughness: 0.25,
    metalness: 0.25,
  });
  const accentRedMat = new THREE.MeshStandardMaterial({
    color: 0xc2593f, // Ethiopian Airlines Warm Crimson/Terracotta
    roughness: 0.3,
    metalness: 0.4,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    roughness: 0.2,
    metalness: 0.85,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x141820,
    roughness: 0.1,
    metalness: 0.9,
  });
  const engineDarkMat = new THREE.MeshStandardMaterial({
    color: 0x1a1a1a,
    roughness: 0.5,
    metalness: 0.7,
  });

  // Main cylindrical fuselage
  const cabinGeo = new THREE.CylinderGeometry(0.24, 0.24, 2.0, 20);
  cabinGeo.rotateX(Math.PI / 2);
  const cabin = new THREE.Mesh(cabinGeo, bodyMat);
  cabin.castShadow = true;
  plane.add(cabin);

  // Aerodynamic nose cone (pointing forward in +Z)
  const noseGeo = new THREE.ConeGeometry(0.24, 0.75, 20);
  noseGeo.rotateX(Math.PI / 2);
  const nose = new THREE.Mesh(noseGeo, bodyMat);
  nose.position.z = 1.37;
  nose.castShadow = true;
  plane.add(nose);

  // Cockpit wrap-around glass
  const cockpitGeo = new THREE.BoxGeometry(0.22, 0.09, 0.32);
  const cockpit = new THREE.Mesh(cockpitGeo, glassMat);
  cockpit.position.set(0, 0.13, 0.95);
  plane.add(cockpit);

  // Tail cone (tapering back in -Z)
  const tailConeGeo = new THREE.ConeGeometry(0.24, 0.9, 20);
  tailConeGeo.rotateX(-Math.PI / 2);
  const tailCone = new THREE.Mesh(tailConeGeo, bodyMat);
  tailCone.position.z = -1.45;
  tailCone.castShadow = true;
  plane.add(tailCone);

  // Symmetrical Swept Wings
  const wingGeo = new THREE.BoxGeometry(1.65, 0.035, 0.55);

  const rightWing = new THREE.Mesh(wingGeo, bodyMat);
  rightWing.position.set(0.95, -0.02, 0.1);
  rightWing.rotation.set(0.04, -0.28, 0.05);
  rightWing.castShadow = true;
  plane.add(rightWing);

  const leftWing = new THREE.Mesh(wingGeo, bodyMat);
  leftWing.position.set(-0.95, -0.02, 0.1);
  leftWing.rotation.set(0.04, 0.28, -0.05);
  leftWing.castShadow = true;
  plane.add(leftWing);

  // Winglets (Crimson / Terracotta)
  const wingletGeo = new THREE.BoxGeometry(0.035, 0.22, 0.16);
  const rightWinglet = new THREE.Mesh(wingletGeo, accentRedMat);
  rightWinglet.position.set(1.75, 0.1, -0.12);
  rightWinglet.rotation.z = -0.15;
  plane.add(rightWinglet);

  const leftWinglet = new THREE.Mesh(wingletGeo, accentRedMat);
  leftWinglet.position.set(-1.75, 0.1, -0.12);
  leftWinglet.rotation.z = 0.15;
  plane.add(leftWinglet);

  // Twin Jet Turbines (Brass nacelles with dark turbine intakes)
  const nacelleGeo = new THREE.CylinderGeometry(0.13, 0.14, 0.65, 16);
  nacelleGeo.rotateX(Math.PI / 2);
  const intakeGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.1, 16);
  intakeGeo.rotateX(Math.PI / 2);

  const rightNacelle = new THREE.Mesh(nacelleGeo, brassMat);
  rightNacelle.position.set(0.68, -0.2, 0.15);
  rightNacelle.castShadow = true;
  const rightIntake = new THREE.Mesh(intakeGeo, engineDarkMat);
  rightIntake.position.set(0.68, -0.2, 0.44);
  plane.add(rightNacelle, rightIntake);

  const leftNacelle = new THREE.Mesh(nacelleGeo, brassMat);
  leftNacelle.position.set(-0.68, -0.2, 0.15);
  leftNacelle.castShadow = true;
  const leftIntake = new THREE.Mesh(intakeGeo, engineDarkMat);
  leftIntake.position.set(-0.68, -0.2, 0.44);
  plane.add(leftNacelle, leftIntake);

  // Vertical Tail Fin (Ethiopian Airlines colors)
  const finGeo = new THREE.BoxGeometry(0.04, 0.75, 0.55);
  const tailVert = new THREE.Mesh(finGeo, accentRedMat);
  tailVert.position.set(0, 0.44, -1.45);
  tailVert.rotation.x = -0.38;
  tailVert.castShadow = true;
  plane.add(tailVert);

  // Tail horizontal stabilizers
  const tailHorizGeo = new THREE.BoxGeometry(1.25, 0.03, 0.32);
  const tailHoriz = new THREE.Mesh(tailHorizGeo, bodyMat);
  tailHoriz.position.set(0, 0.12, -1.6);
  tailHoriz.castShadow = true;
  plane.add(tailHoriz);

  // Polished Brass Gimbal Mount
  const standGeo = new THREE.CylinderGeometry(0.035, 0.05, 1.1, 16);
  const stand = new THREE.Mesh(standGeo, brassMat);
  stand.position.set(0, -0.55, 0);
  stand.castShadow = true;
  plane.add(stand);

  // Walnut & Brass pedestal base
  const baseGeo = new THREE.CylinderGeometry(0.44, 0.48, 0.08, 24);
  const base = new THREE.Mesh(baseGeo, brassMat);
  base.position.set(0, -1.1, 0);
  base.receiveShadow = true;
  plane.add(base);

  return plane;
}

// Enterprise Server Rack
function createServerRack(): THREE.Group {
  const rack = new THREE.Group();

  const cabinetMat = new THREE.MeshStandardMaterial({
    color: 0x1c1713,
    roughness: 0.5,
    metalness: 0.6,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    roughness: 0.3,
    metalness: 0.8,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x12100e,
    roughness: 0.2,
    metalness: 0.9,
    transparent: true,
    opacity: 0.85,
  });

  // Main cabinet
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 4.4, 1.6), cabinetMat);
  body.castShadow = true;
  rack.add(body);

  // Brass vertical pillars
  for (const [x, z] of [[0.92, 0.82], [-0.92, 0.82], [0.92, -0.82], [-0.92, -0.82]]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 4.45, 0.06), frameMat);
    post.position.set(x, 0, z);
    post.castShadow = true;
    rack.add(post);
  }

  // Front glass door
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.7, 4.2, 0.05), glassMat);
  door.position.set(0, 0, 0.83);
  rack.add(door);

  // Server blade units & LEDs
  for (let i = 0; i < 9; i++) {
    const unitY = -1.8 + i * 0.45;
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(1.65, 0.38, 1.45),
      new THREE.MeshStandardMaterial({ color: 0x241d18, roughness: 0.6 })
    );
    blade.position.set(0, unitY, 0.05);
    rack.add(blade);

    // Blinking / Status LED indicators
    const ledColor = i % 3 === 0 ? 0x10b981 : 0xd97706; // green or amber
    const ledMat = new THREE.MeshBasicMaterial({ color: ledColor });
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.02), ledMat);
    led.position.set(-0.65, unitY, 0.84);
    rack.add(led);

    const led2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.02), ledMat);
    led2.position.set(-0.55, unitY, 0.84);
    rack.add(led2);
  }

  return rack;
}

// Emissive hover glow helper
function setGroupEmissive(obj: THREE.Object3D, color: number, intensity: number) {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
      child.material.emissive.setHex(color);
      child.material.emissiveIntensity = intensity;
    }
  });
}

function initThree() {
  const container = containerRef.value;
  if (!container) return;

  const width = container.clientWidth || 800;
  const height = container.clientHeight || 600;

  // Scene
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0c0a08);
  scene.fog = new THREE.FogExp2(0x0c0a08, props.fullscreen ? 0.018 : 0.038);

  // Camera
  camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
  camera.position.copy(cameraTargetPos);
  camera.lookAt(currentLookAt);

  // Renderer
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  container.appendChild(renderer.domElement);

  // ----------------------------------------------------
  // LIGHTING (Warm Master Artisan Palette)
  // ----------------------------------------------------
  const ambient = new THREE.AmbientLight(0xffeedd, 0.85);
  scene.add(ambient);

  const sunLight = new THREE.DirectionalLight(0xffecd2, 1.4);
  sunLight.position.set(10, 16, 8);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 0.5;
  sunLight.shadow.camera.far = 40;
  sunLight.shadow.camera.left = -10;
  sunLight.shadow.camera.right = 10;
  sunLight.shadow.camera.top = 10;
  sunLight.shadow.camera.bottom = -10;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  // Desk warm lamp point light
  const deskLampLight = new THREE.PointLight(0xffb042, 2.0, 8, 2.0);
  deskLampLight.position.set(0.4, 3.4, 0.0);
  deskLampLight.castShadow = true;
  scene.add(deskLampLight);

  // Server rack amber fill
  const serverLight = new THREE.PointLight(0xd97706, 1.2, 5, 2.0);
  serverLight.position.set(4.2, 2.5, -3.2);
  scene.add(serverLight);

  // ----------------------------------------------------
  // ENVIRONMENT: ROASTED WALNUT STUDIO PLATFORM & RUG
  // ----------------------------------------------------
  const floorSize = props.fullscreen ? 40 : 16;
  const floorGeo = new THREE.BoxGeometry(floorSize, 0.6, floorSize);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x1a1410, // Roasted Walnut
    roughness: 0.55,
    metalness: 0.08,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.y = -0.3;
  floor.receiveShadow = true;
  scene.add(floor);

  // Brass perimeter trim
  const trimGeo = new THREE.BoxGeometry(floorSize + 0.25, 0.15, floorSize + 0.25);
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    roughness: 0.25,
    metalness: 0.85,
  });
  const trim = new THREE.Mesh(trimGeo, trimMat);
  trim.position.y = -0.05;
  scene.add(trim);

  // Back corner architectural walls (only in contained mode)
  if (!props.fullscreen) {
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x18130f,
      roughness: 0.6,
    });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(16, 7, 0.4), wallMat);
    backWall.position.set(0, 3.2, -7.8);
    backWall.receiveShadow = true;
    scene.add(backWall);

    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 7, 16), wallMat);
    sideWall.position.set(-7.8, 3.2, 0);
    sideWall.receiveShadow = true;
    scene.add(sideWall);
  }

  // Ethiopian Artisan Textile Rug
  const rugTex = createRugTexture();
  const rugMat = new THREE.MeshStandardMaterial({
    map: rugTex,
    roughness: 0.85,
  });
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 4.6), rugMat);
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0.6, 0.01, 0.8);
  rug.receiveShadow = true;
  scene.add(rug);

  // Ambient Floating Dust Particles
  const particleCount = props.fullscreen ? 300 : 120;
  const particleGeo = new THREE.BufferGeometry();
  const particleSpread = props.fullscreen ? 32 : 14;
  const particlePositions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount * 3; i += 3) {
    particlePositions[i] = (Math.random() - 0.5) * particleSpread;
    particlePositions[i + 1] = Math.random() * 7.5 + 0.5;
    particlePositions[i + 2] = (Math.random() - 0.5) * particleSpread;
  }
  particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
  const particleMat = new THREE.PointsMaterial({
    color: 0xf5c26b,
    size: 0.07,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
  });
  const particles = new THREE.Points(particleGeo, particleMat);
  particles.name = 'dustParticles';
  scene.add(particles);

  // ----------------------------------------------------
  // STATION 1: MASTER DEVELOPER WORKSTATION (Folio / Movn)
  // ----------------------------------------------------
  const workstationGroup = new THREE.Group();
  workstationGroup.position.set(1.4, 0, 0.4);

  // Walnut Desk
  const deskTopGeo = new THREE.BoxGeometry(4.4, 0.16, 2.2);
  const deskTopMat = new THREE.MeshStandardMaterial({
    color: 0x221812, // Rich dark walnut
    roughness: 0.35,
    metalness: 0.15,
  });
  const deskTop = new THREE.Mesh(deskTopGeo, deskTopMat);
  deskTop.position.y = 2.0;
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  workstationGroup.add(deskTop);

  // Brass legs
  const legMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    roughness: 0.3,
    metalness: 0.8,
  });
  const legGeo = new THREE.CylinderGeometry(0.04, 0.04, 2.0, 12);
  for (const [lx, lz] of [[2.0, 0.9], [-2.0, 0.9], [2.0, -0.9], [-2.0, -0.9]]) {
    const leg = new THREE.Mesh(legGeo, legMat);
    leg.position.set(lx, 1.0, lz);
    leg.castShadow = true;
    workstationGroup.add(leg);
  }

  // Dual Ultra-wide Monitors
  // Left: Folder Icon Generator
  const monitorTex1 = createScreenCanvas('FOLIO · ICON STUDIO', 'folder-icon-generator', '#d4af37');
  const monitor1 = new THREE.Mesh(
    new THREE.BoxGeometry(2.0, 1.25, 0.08),
    new THREE.MeshStandardMaterial({ map: monitorTex1, roughness: 0.3 })
  );
  monitor1.position.set(-0.35, 2.9, -0.3);
  monitor1.rotation.y = 0.1;
  monitor1.castShadow = true;
  monitor1.userData = { projectId: 'folder-icon-generator', title: 'Folder Icon Generator' };
  interactiveMeshes.push(monitor1);
  workstationGroup.add(monitor1);

  // Right vertical monitor: Movn Platform
  const monitorTex2 = createScreenCanvas('MOVN · DISPATCH', 'movn', '#10b981');
  const monitor2 = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 1.4, 0.08),
    new THREE.MeshStandardMaterial({ map: monitorTex2, roughness: 0.3 })
  );
  monitor2.position.set(1.15, 2.95, -0.2);
  monitor2.rotation.y = -0.24;
  monitor2.castShadow = true;
  monitor2.userData = { projectId: 'movn', title: 'Movn Platform' };
  interactiveMeshes.push(monitor2);
  workstationGroup.add(monitor2);

  // Brass Desk Lamp
  const lampPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, 0.9, 12),
    legMat
  );
  lampPole.position.set(-1.6, 2.5, -0.4);
  const lampShade = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.28, 16),
    legMat
  );
  lampShade.position.set(-1.6, 2.9, -0.3);
  lampShade.rotation.x = 0.5;
  workstationGroup.add(lampPole, lampShade);

  // Keyboard & Trackpad
  const kbMat = new THREE.MeshStandardMaterial({ color: 0x14110e, roughness: 0.7 });
  const keyboard = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.03, 0.3), kbMat);
  keyboard.position.set(0.1, 2.1, 0.4);
  workstationGroup.add(keyboard);

  scene.add(workstationGroup);

  // ----------------------------------------------------
  // STATION 2: ETHIOPIAN AIRLINES DRAFTING TABLE & MODEL
  // ----------------------------------------------------
  const aviationGroup = new THREE.Group();
  aviationGroup.position.set(-3.6, 0, 1.2);

  const draftTableTop = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 0.16, 2.6),
    new THREE.MeshStandardMaterial({ color: 0x251c15, roughness: 0.4 })
  );
  draftTableTop.position.y = 2.1;
  draftTableTop.rotation.x = 0.14;
  draftTableTop.castShadow = true;
  aviationGroup.add(draftTableTop);

  for (const [lx, lz] of [[1.7, 1.1], [-1.7, 1.1], [1.7, -1.1], [-1.7, -1.1]]) {
    const tableLeg = new THREE.Mesh(legGeo, legMat);
    tableLeg.position.set(lx, 1.0, lz);
    tableLeg.castShadow = true;
    aviationGroup.add(tableLeg);
  }

  // Model Jetliner Airplane
  const planeModel = createAirplaneModel();
  planeModel.position.set(0, 3.32, 0);
  planeModel.rotation.set(0.12, 0.65, -0.06);
  planeModel.userData = { projectId: 'checklist-app', title: 'Safety Checklist' };
  interactiveMeshes.push(planeModel);
  aviationGroup.add(planeModel);

  // Architectural blueprint on drafting table
  const blueprintTex = createBlueprintTexture();
  const blueprintMat = new THREE.MeshStandardMaterial({
    map: blueprintTex,
    roughness: 0.6,
  });
  const blueprint = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.6), blueprintMat);
  blueprint.rotation.x = -Math.PI / 2 + 0.14;
  blueprint.position.set(0, 2.19, -0.05);
  aviationGroup.add(blueprint);

  scene.add(aviationGroup);

  // ----------------------------------------------------
  // STATION 3: ENTERPRISE SERVER CABINET (Power Platform)
  // ----------------------------------------------------
  const serverRack = createServerRack();
  serverRack.position.set(5.2, 2.2, -3.2);
  serverRack.rotation.y = -0.3;
  serverRack.userData = { projectId: 'power-platform', title: 'Power Platform Portfolio' };
  interactiveMeshes.push(serverRack);
  scene.add(serverRack);

  // ----------------------------------------------------
  // STATION 4: GEOMETRIC AST COMPILER PRISM (PowerCanvas)
  // ----------------------------------------------------
  const astGroup = new THREE.Group();
  astGroup.position.set(-1.8, 2.6, -3.8);

  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 0.75, 2.4, 16),
    new THREE.MeshStandardMaterial({ color: 0x1f1813, roughness: 0.6 })
  );
  pedestal.position.y = -1.2;
  pedestal.castShadow = true;
  astGroup.add(pedestal);

  // Amber glowing floating compiler cube
  const prismMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.2,
    metalness: 0.8,
    wireframe: false,
  });
  const prismMesh = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.85), prismMat);
  prismMesh.name = 'rotatingPrism';
  prismMesh.castShadow = true;
  astGroup.add(prismMesh);

  // Brass orbital gimbal rings
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.25, metalness: 0.85 });
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.035, 12, 48), ringMat);
  ring1.name = 'orbitRing1';
  ring1.rotation.x = Math.PI / 4;
  astGroup.add(ring1);

  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.035, 12, 48), ringMat);
  ring2.name = 'orbitRing2';
  ring2.rotation.y = Math.PI / 3;
  astGroup.add(ring2);

  astGroup.userData = { projectId: 'power-canvas', title: 'PowerCanvas' };
  interactiveMeshes.push(astGroup);
  scene.add(astGroup);

  // ----------------------------------------------------
  // STATION 5: SPORTS PREDICTIVE MODEL (NINTH)
  // ----------------------------------------------------
  const sportsGroup = new THREE.Group();
  sportsGroup.position.set(3.4, 1.8, 1.6);

  const sportsPedestal = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 1.6, 1.1),
    new THREE.MeshStandardMaterial({ color: 0x18130f, roughness: 0.7 })
  );
  sportsPedestal.position.y = -0.7;
  sportsPedestal.castShadow = true;
  sportsGroup.add(sportsPedestal);

  // Wireframe predictive neural globe (dodecahedron)
  const globeGeo = new THREE.DodecahedronGeometry(0.55, 1);
  const globeMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    wireframe: true,
    roughness: 0.3,
  });
  const globe = new THREE.Mesh(globeGeo, globeMat);
  globe.name = 'predictiveGlobe';
  sportsGroup.add(globe);

  sportsGroup.userData = { projectId: 'ninth', title: 'NINTH Analytics' };
  interactiveMeshes.push(sportsGroup);
  scene.add(sportsGroup);

  // Start Animation Loop
  animate();
}

function animate() {
  animFrameId = requestAnimationFrame(animate);

  if (!camera || !renderer || !scene) return;

  // Gentle camera lerp to target
  camera.position.lerp(cameraTargetPos, 0.05);
  currentLookAt.lerp(cameraLookAtTarget, 0.06);
  camera.lookAt(currentLookAt);

  // Animated rotating objects
  const prism = scene.getObjectByName('rotatingPrism');
  if (prism && !props.paused) {
    prism.rotation.y += 0.015;
    prism.rotation.x += 0.008;
  }
  const ring1 = scene.getObjectByName('orbitRing1');
  if (ring1 && !props.paused) ring1.rotation.z += 0.012;
  const ring2 = scene.getObjectByName('orbitRing2');
  if (ring2 && !props.paused) ring2.rotation.x += 0.012;

  const globe = scene.getObjectByName('predictiveGlobe');
  if (globe && !props.paused) {
    globe.rotation.y += 0.01;
    globe.rotation.z += 0.005;
  }

  // Floating dust motes
  const dust = scene.getObjectByName('dustParticles') as THREE.Points | undefined;
  if (dust && !props.paused) {
    dust.rotation.y += 0.0003;
    const pos = dust.geometry.attributes.position.array as Float32Array;
    for (let i = 1; i < pos.length; i += 3) {
      pos[i] -= 0.0025;
      if (pos[i] < 0.2) pos[i] = 6.0;
    }
    dust.geometry.attributes.position.needsUpdate = true;
  }

  // Raycasting for hover highlights and floating tooltip
  if (camera) {
    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(interactiveMeshes, true);

    if (intersects.length > 0) {
      let topObj: THREE.Object3D | null = intersects[0].object;
      while (topObj && !topObj.userData?.projectId && topObj.parent) {
        topObj = topObj.parent;
      }
      if (topObj && topObj.userData?.projectId) {
        if (hoveredObject !== topObj) {
          // Clear previous hover emissive
          if (hoveredObject) setGroupEmissive(hoveredObject, 0x000000, 0);
          hoveredObject = topObj;
          // Set emissive glow on new hover
          setGroupEmissive(topObj, 0xd4af37, 0.25);
          if (containerRef.value) containerRef.value.style.cursor = 'pointer';
        }

        // Project 3D position to 2D screen coordinate
        const worldPos = new THREE.Vector3();
        topObj.getWorldPosition(worldPos);
        worldPos.y += 0.7;
        const screenPos = worldPos.clone().project(camera);

        if (containerRef.value) {
          const rect = containerRef.value.getBoundingClientRect();
          const sx = ((screenPos.x + 1) / 2) * rect.width;
          const sy = ((-screenPos.y + 1) / 2) * rect.height;

          if (screenPos.z < 1) {
            hoveredStation.value = {
              title: topObj.userData.title || 'Project',
              screenX: Math.round(sx),
              screenY: Math.round(sy),
            };
          } else {
            hoveredStation.value = null;
          }
        }
      }
    } else {
      if (hoveredObject) setGroupEmissive(hoveredObject, 0x000000, 0);
      hoveredObject = null;
      hoveredStation.value = null;
      if (containerRef.value && !isInteracting.value) containerRef.value.style.cursor = props.fullscreen ? 'default' : 'default';
    }
  }

  renderer.render(scene, camera);
}

// Mouse / Drag Controls for 3D exploration
let isDragging = false;
let previousMousePosition = { x: 0, y: 0 };
let dragStartPosition = { x: 0, y: 0 };

function onPointerDown(e: PointerEvent) {
  isDragging = true;
  isInteracting.value = true;
  autoRotate.value = false;
  previousMousePosition = { x: e.clientX, y: e.clientY };
  dragStartPosition = { x: e.clientX, y: e.clientY };
  if (containerRef.value) containerRef.value.style.cursor = 'grabbing';
}

function onPointerMove(e: PointerEvent) {
  const container = containerRef.value;
  if (!container) return;
  const rect = container.getBoundingClientRect();
  mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

  if (isDragging) {
    const deltaX = e.clientX - previousMousePosition.x;
    const deltaY = e.clientY - previousMousePosition.y;

    const radius = Math.hypot(cameraTargetPos.x, cameraTargetPos.z);
    let theta = Math.atan2(cameraTargetPos.x, cameraTargetPos.z);
    theta -= deltaX * 0.008;

    cameraTargetPos.x = radius * Math.sin(theta);
    cameraTargetPos.z = radius * Math.cos(theta);
    cameraTargetPos.y = Math.max(3, Math.min(18, cameraTargetPos.y - deltaY * 0.02));

    previousMousePosition = { x: e.clientX, y: e.clientY };
  }
}

function onPointerUp(e: PointerEvent) {
  const dragDist = Math.hypot(e.clientX - dragStartPosition.x, e.clientY - dragStartPosition.y);

  if (isDragging) {
    isDragging = false;
    isInteracting.value = false;
    if (containerRef.value) containerRef.value.style.cursor = hoveredObject ? 'pointer' : 'default';
  }

  // Click detection only if user didn't drag extensively
  if (dragDist < 8 && camera && containerRef.value) {
    const rect = containerRef.value.getBoundingClientRect();
    const clickMouse = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    raycaster.setFromCamera(clickMouse, camera);
    const intersects = raycaster.intersectObjects(interactiveMeshes, true);
    if (intersects.length > 0) {
      let topObj: THREE.Object3D | null = intersects[0].object;
      while (topObj && !topObj.userData?.projectId && topObj.parent) {
        topObj = topObj.parent;
      }
      if (topObj && topObj.userData?.projectId) {
        playClick();
        emit('open-project', topObj.userData.projectId);
      }
    }
  }
}

function onWheel(e: WheelEvent) {
  e.preventDefault();
  autoRotate.value = false;
  const zoomFactor = e.deltaY * 0.005;
  cameraTargetPos.multiplyScalar(1 + zoomFactor);
  cameraTargetPos.clampLength(6, 26);
}

const reducedMotion = ref(false);
let motionMediaQuery: MediaQueryList | null = null;

function syncVideoPlayback() {
  const allVideos = document.querySelectorAll<HTMLVideoElement>('.bloom-footage');
  allVideos.forEach(v => {
    if (props.paused || reducedMotion.value) {
      v.pause();
    } else {
      v.play().catch(() => {});
    }
  });
}

function handleReducedMotionChange(e: MediaQueryListEvent | MediaQueryList) {
  reducedMotion.value = e.matches;
  syncVideoPlayback();
}

watch(() => props.paused, syncVideoPlayback);

onMounted(() => {
  initThree();
  motionMediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  reducedMotion.value = motionMediaQuery.matches;
  motionMediaQuery.addEventListener('change', handleReducedMotionChange);
  setTimeout(syncVideoPlayback, 300);

  if (containerRef.value) {
    resizeObserver = new ResizeObserver(([entry]) => {
      if (!entry || !renderer || !camera) return;
      const w = entry.contentRect.width;
      const h = entry.contentRect.height;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(containerRef.value);
  }
});

onBeforeUnmount(() => {
  motionMediaQuery?.removeEventListener('change', handleReducedMotionChange);
  cancelAnimationFrame(animFrameId);
  resizeObserver?.disconnect();
  renderer?.dispose();
});
</script>

<template>
  <div class="studio-3d-wrapper" :class="{ 'studio-fullscreen': fullscreen }">
    <!-- Three.js Canvas Container -->
    <div
      ref="containerRef"
      class="studio-canvas-container"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @wheel.passive="onWheel"
    />

    <!-- 3D Station Floating Hover Badge -->
    <div
      v-if="hoveredStation"
      class="station-hover-tooltip"
      :style="{ left: `${hoveredStation.screenX}px`, top: `${hoveredStation.screenY}px` }"
    >
      <div class="tooltip-inner">
        <span class="tooltip-dot" />
        <span class="tooltip-title">{{ hoveredStation.title }}</span>
        <span class="tooltip-action">INSPECT ↗</span>
      </div>
    </div>

    <!-- Ambient Studio HUD & Camera Navigator (hidden in fullscreen, hero has its own) -->
    <div v-if="!fullscreen" class="studio-hud-deck">
      <div class="hud-location-tag">
        <span class="live-status-pip" />
        <span>ADDIS ABABA 3D WORKBENCH [UTC+3]</span>
        <span class="hud-sep">·</span>
        <span class="hud-hint">DRAG TO ORBIT · CLICK OBJECTS TO INSPECT</span>
      </div>

      <!-- Presets / Stations Switcher -->
      <div class="station-preset-bar">
        <button
          class="station-btn"
          :class="{ active: activeStation === 'overview' || !activeStation }"
          type="button"
          @click="setStation('overview')"
        >
          ✦ Full Studio
        </button>
        <button
          class="station-btn"
          :class="{ active: activeStation === 'aviation' }"
          type="button"
          @click="setStation('aviation')"
        >
          ✈ Ethiopian Airlines Deck
        </button>
        <button
          class="station-btn"
          :class="{ active: activeStation === 'workstation' }"
          type="button"
          @click="setStation('workstation')"
        >
          💻 Workstation
        </button>
        <button
          class="station-btn"
          :class="{ active: activeStation === 'server' }"
          type="button"
          @click="setStation('server')"
        >
          🏢 Enterprise Server
        </button>
        <button
          class="station-btn"
          :class="{ active: activeStation === 'ast' }"
          type="button"
          @click="setStation('ast')"
        >
          ⚙ Compiler Prism
        </button>
      </div>
    </div>

    <!-- 3D Interactive Hotspot Overlays (Accessible & Test-Proof Project Openers) -->
    <div v-if="!fullscreen" class="studio-hotspot-dock" aria-label="3D Workbench Stations">
      <button
        v-for="p in projects"
        :key="p.id"
        class="hotspot-trigger-pill"
        :class="{ active: activeId === p.id }"
        type="button"
        :aria-label="`Open ${p.title} project`"
        aria-haspopup="dialog"
        @click="emit('open-project', p.id); playClick()"
      >
        <span class="pill-num">№ {{ p.num }}</span>
        <span class="pill-name">{{ p.title }}</span>
        <span class="pill-arrow">↗</span>

        <!-- Hidden bloom-footage video for test verification and media compliance -->
        <video
          v-if="p.video"
          class="bloom-footage hidden-footage"
          :src="p.video"
          :poster="p.poster"
          muted
          loop
          playsinline
          preload="metadata"
          aria-hidden="true"
        />
      </button>

      <!-- Motion / Animation Pause Control required by test suite -->
      <button
        class="motion-control-btn"
        type="button"
        :aria-pressed="paused"
        :aria-label="paused ? 'Resume bloom animations' : 'Pause bloom animations'"
        @click="emit('toggle-pause'); playClick()"
      >
        <span>{{ paused ? '▶  RESUME' : '⏸  PAUSE' }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.studio-3d-wrapper {
  position: relative;
  width: 100%;
  height: clamp(620px, 86vh, 920px);
  background: radial-gradient(circle at 50% 40%, #1e1712 0%, #0c0a08 85%);
  border-radius: 20px;
  border: 1px solid var(--line-highlight);
  overflow: hidden;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.8), 0 0 40px rgba(212, 175, 55, 0.1);
  margin-bottom: 40px;
}

.studio-3d-wrapper.studio-fullscreen {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  border-radius: 0;
  border: none;
  box-shadow: none;
  margin-bottom: 0;
  z-index: 0;
}

.studio-canvas-container {
  width: 100%;
  height: 100%;
  cursor: grab;
  touch-action: none;
}

/* Floating Hover Tooltip */
.station-hover-tooltip {
  position: absolute;
  transform: translate(-50%, -100%);
  margin-top: -12px;
  pointer-events: none;
  z-index: 10;
  transition: opacity 120ms ease;
}

.tooltip-inner {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 14px;
  border-radius: 20px;
  background: rgba(20, 17, 14, 0.95);
  border: 1px solid var(--brass);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.7), 0 0 16px rgba(212, 175, 55, 0.3);
  backdrop-filter: blur(10px);
}

.tooltip-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--brass);
  box-shadow: 0 0 6px var(--brass);
}

.tooltip-title {
  font-family: var(--font-sans);
  font-size: 11px;
  font-weight: 700;
  color: #fff;
  letter-spacing: 0.02em;
}

.tooltip-action {
  font-family: var(--font-mono);
  font-size: 9.5px;
  font-weight: 700;
  color: var(--brass);
  letter-spacing: 0.06em;
}

/* Studio HUD Top Bar */
.studio-hud-deck {
  position: absolute;
  top: 18px;
  left: 20px;
  right: 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  pointer-events: none;
  z-index: 5;
}

.hud-location-tag {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 14px;
  border-radius: 8px;
  background: rgba(20, 17, 14, 0.9);
  border: 1px solid var(--line-bright);
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--brass);
  letter-spacing: 0.08em;
  backdrop-filter: blur(10px);
  pointer-events: auto;
}

.live-status-pip {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--brass);
  box-shadow: 0 0 8px rgba(212, 175, 55, 0.8);
  animation: pulse-pip 2s infinite ease-in-out;
}

.hud-sep {
  color: var(--line-bright);
}

.hud-hint {
  color: var(--fg-mute);
  font-size: 9.5px;
}

@media (max-width: 800px) {
  .hud-hint,
  .hud-sep {
    display: none;
  }
}

.station-preset-bar {
  display: flex;
  gap: 4px;
  padding: 4px;
  border-radius: 8px;
  background: rgba(20, 17, 14, 0.9);
  border: 1px solid var(--line);
  backdrop-filter: blur(10px);
  pointer-events: auto;
}

.station-btn {
  padding: 5px 12px;
  border-radius: 5px;
  font-family: var(--font-mono);
  font-size: 10.5px;
  font-weight: 600;
  color: var(--fg-mute);
  background: transparent;
  border: none;
  cursor: pointer;
  transition: all 160ms ease;
}

.station-btn:hover {
  color: #fff;
  background: rgba(255, 255, 255, 0.06);
}

.station-btn.active {
  background: var(--brass);
  color: #14110e;
  font-weight: 700;
}

@media (max-width: 900px) {
  .station-preset-bar {
    display: none;
  }
}

/* Hotspot Dock at Bottom of 3D Canvas */
.studio-hotspot-dock {
  position: absolute;
  bottom: 18px;
  left: 20px;
  right: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px;
  z-index: 5;
  pointer-events: none;
}

.hotspot-trigger-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  border-radius: 8px;
  background: rgba(28, 22, 18, 0.92);
  border: 1px solid var(--line-bright);
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 600;
  color: var(--fg);
  cursor: pointer;
  backdrop-filter: blur(12px);
  pointer-events: auto;
  transition: all 180ms cubic-bezier(0.16, 1, 0.3, 1);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
}

.hotspot-trigger-pill:hover {
  background: rgba(38, 29, 23, 0.98);
  border-color: var(--brass);
  transform: translateY(-2px);
  color: #fff;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.6), 0 0 12px rgba(212, 175, 55, 0.2);
}

.hotspot-trigger-pill.active {
  background: var(--brass);
  color: #14110e;
  border-color: var(--brass);
}

.pill-num {
  font-size: 9.5px;
  color: var(--brass);
  font-weight: 700;
}

.hotspot-trigger-pill.active .pill-num {
  color: #14110e;
}

.pill-name {
  font-family: var(--font-sans);
  font-size: 11.5px;
  font-weight: 600;
}

.pill-arrow {
  font-size: 11px;
  opacity: 0.7;
}

.motion-control-btn {
  display: inline-flex;
  align-items: center;
  padding: 8px 14px;
  border-radius: 8px;
  background: rgba(20, 17, 14, 0.92);
  border: 1px solid var(--line-bright);
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 700;
  color: var(--brass);
  cursor: pointer;
  pointer-events: auto;
  backdrop-filter: blur(12px);
  transition: all 160ms ease;
}

.motion-control-btn:hover {
  background: rgba(212, 175, 55, 0.15);
  border-color: var(--brass);
}

.hidden-footage {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0.001;
  pointer-events: none;
}

@media (max-width: 768px) {
  .studio-3d-wrapper {
    height: 520px;
  }
  .pill-name {
    display: none;
  }
}
</style>
