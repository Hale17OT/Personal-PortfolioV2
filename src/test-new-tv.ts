import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const canvas = document.getElementById('canvas') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1a24);

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0, 3.8);

const ambLight = new THREE.AmbientLight(0xffffff, 1.4);
scene.add(ambLight);

const dirLight1 = new THREE.DirectionalLight(0xffeedd, 2.5);
dirLight1.position.set(4, 5, 4);
scene.add(dirLight1);

const dirLight2 = new THREE.DirectionalLight(0x99bbff, 1.2);
dirLight2.position.set(-4, -2, -3);
scene.add(dirLight2);

// Create video element
const video = document.createElement('video');
video.src = '/videos/movn.mp4';
video.crossOrigin = 'anonymous';
video.loop = true;
video.muted = true;
video.playsInline = true;
video.preload = 'auto';

const testCrtCanvas = document.createElement('canvas');
testCrtCanvas.width = 1280;
testCrtCanvas.height = 960;
const ctx = testCrtCanvas.getContext('2d')!;

function renderScreen() {
  ctx.fillStyle = '#080a0f';
  ctx.fillRect(0, 0, 1280, 960);

  // Active video area: X 40 to 1160 (W = 1120), Y 140 to 800 (H = 660)
  const vidX = 40;
  const vidY = 140;
  const vidW = 1120;
  const vidH = 660;

  if (video.readyState >= 2) {
    ctx.drawImage(video, vidX, vidY, vidW, vidH);
  } else {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(vidX, vidY, vidW, vidH);
  }

  // CRT scanlines
  ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
  for (let y = vidY; y < vidY + vidH; y += 3) {
    ctx.fillRect(vidX, y, vidW, 1.5);
  }

  // Top broadcast bar (Y = 140 to 200)
  ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
  ctx.fillRect(vidX, vidY, vidW, 60);
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.6)';
  ctx.lineWidth = 2;
  ctx.strokeRect(vidX, vidY, vidW, 60);

  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(vidX + 25, vidY + 30, 8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#d4af37';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('REC ● CH-01 // MOVN PLATFORM', vidX + 45, vidY + 38);

  // Bottom telemetry bar
  ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
  ctx.fillRect(vidX, vidY + vidH - 70, vidW, 70);
  ctx.strokeRect(vidX, vidY + vidH - 70, vidW, 70);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('▶ LIVE DEMO VIDEO TRANSMISSION // CLICK TO OPEN CASE STUDY ↗', vidX + 25, vidY + vidH - 28);

  // Glowing Green Phosphor OSD
  ctx.fillStyle = 'rgba(6, 22, 12, 0.94)';
  ctx.strokeStyle = '#33ff66';
  ctx.lineWidth = 3;
  ctx.shadowColor = '#33ff66';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.roundRect(vidX + vidW - 380, vidY + 10, 360, 70, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#33ff66';
  ctx.font = 'bold 26px monospace';
  ctx.fillText('CH 01  MOVN', vidX + vidW - 360, vidY + 44);
  ctx.font = 'bold 13px monospace';
  ctx.fillText('STEREO // NTSC-M ● LOCKED', vidX + vidW - 360, vidY + 66);
  ctx.shadowBlur = 0;
}

const crtTexture = new THREE.CanvasTexture(testCrtCanvas);
const crtMat = new THREE.MeshStandardMaterial({
  map: crtTexture,
  emissive: 0xffffff,
  emissiveMap: crtTexture,
  emissiveIntensity: 0.95,
  roughness: 0.12,
  metalness: 0.05,
});

const tvGroup = new THREE.Group();
scene.add(tvGroup);

const loader = new GLTFLoader();
loader.load('/models/crt_tv_1990.glb', (gltf) => {
  const model = gltf.scene;

  model.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      if (mesh.name === 'Screen') {
        mesh.material = crtMat;
      }
    }
  });

  tvGroup.add(model);
  (window as any).__modelLoaded = true;

  video.play().then(() => {
    (window as any).__videoPlaying = true;
  }).catch(() => {});
});

function animate() {
  requestAnimationFrame(animate);
  renderScreen();
  crtTexture.needsUpdate = true;
  renderer.render(scene, camera);
}
animate();

(window as any).__rotate = (ry: number) => {
  tvGroup.rotation.y = ry;
};
