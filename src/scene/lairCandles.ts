import * as THREE from 'three';
import { Joinery, brass, iron } from './lairJoinery';
import { canvasMap } from './lairSurfaces';

export const CHANDELIER_CENTER = [-0.66, 2.37, -1.32] as const;
export const SCONCES = [[-2.35, 1.6, -2.79], [3.61, 1.62, -2.795]] as const;
export const DESK_CANDLES = [[-0.462, 1.067, -2.953], [2.339, 0.46, -2.833]] as const;
const tau = Math.PI * 2;

function waxGeometry() {
  const wax = new THREE.CylinderGeometry(0.025, 0.029, 1, 18, 1).translate(0, 0.5, 0);
  const positions = wax.getAttribute('position');
  for (let i = 0; i < positions.count; i++) {
    if (positions.getY(i) < 0.5) continue;
    const angle = Math.atan2(positions.getX(i), positions.getZ(i));
    positions.setY(i, 0.986 + 0.018 * Math.sin(3 * angle) + 0.016 * Math.cos(5 * angle));
  }
  wax.computeVertexNormals();
  return wax;
}

function flameGeometry() {
  const profile = [[0, 0], [0.012, 0.008], [0.014, 0.023], [0.009, 0.043], [0.003, 0.061], [0, 0.074]];
  const flame = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 10);
  const p = flame.getAttribute('position');
  const colors = new Float32Array(p.count * 3);
  const core = new THREE.Color(0xfffbd4).multiplyScalar(3.5);
  const tip = new THREE.Color(0xff6d18).multiplyScalar(2.5);
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / 0.074;
    p.setX(i, p.getX(i) + 0.011 * t ** 3);
    core.clone().lerp(tip, t).toArray(colors, i * 3);
  }
  flame.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return flame;
}

export function buildChandelier(world: Joinery, root: THREE.Group) {
  const hoop = world.at(...CHANDELIER_CENTER);
  const candles: { x: number; y: number; z: number; h: number }[] = [];
  for (const [radius, y, tube, tint] of [[0.485, 0, 0.021, iron], [0.482, -0.051, 0.009, brass], [0.342, 0.022, 0.009, iron]]) {
    hoop.ring(0, y, 0, radius, tube, tint, true);
  }
  for (let i = 0; i < 12; i++) {
    const a = i * tau / 12;
    const spoke = hoop.at(0, 0, 0, a);
    spoke.rod([0, 0.022, 0.342], [0, -0.05, 0.482], 0.009, iron);
    spoke.ring(0, -0.053, 0.485, 0.046, 0.006);
    if (i % 3 === 0) spoke.rod([0, 0.014, 0.465], [0, 0.745, 0.031], 0.008, iron);
    if (i % 2 === 0) {
      spoke.rod([0, -0.085, 0.485], [0, -0.162, 0.485], 0.003);
      spoke.shape(new THREE.OctahedronGeometry(0.034).scale(0.73, 1.62, 0.73), 'glass', 0x56b39b, 0, -0.196, 0.485);
    }
    spoke.turned(0, 0, 0.485, [[0.022, 0], [0.035, 0.022], [0.052, 0.028], [0.054, 0.038], [0, 0.038]], 'bronze', brass);
    candles.push({
      x: CHANDELIER_CENTER[0] + 0.485 * Math.sin(a),
      y: CHANDELIER_CENTER[1] + 0.038,
      z: CHANDELIER_CENTER[2] + 0.485 * Math.cos(a),
      h: 0.132 + (i % 4) * 0.029,
    });
  }
  hoop.rod([0, 0.73, 0], [0, 2.56, 0], 0.017, iron);
  hoop.ring(0, 0.748, 0, 0.053, 0.012);
  for (const [x, y, z] of SCONCES) {
    const arm = world.at(x, y, z);
    const wall = -3.085 - z;
    arm.trim(0, -0.144, wall + 0.012, 0.066, 0.227, 0.024, iron);
    arm.rod([0, -0.19, wall + 0.018], [0, -0.032, 0], 0.011, iron);
    arm.rod([0, -0.032, wall + 0.018], [0, -0.032, 0], 0.008, brass);
    arm.ring(0, -0.11, -0.105, 0.063, 0.01, brass);
    arm.turned(0, 0, 0, [[0.012, -0.059], [0.02, -0.026], [0.067, -0.008], [0.069, 0], [0, 0]], 'bronze', brass);
    candles.push({ x, y, z, h: 0.174 });
  }

  for (const [x, y, z] of DESK_CANDLES) {
    const lamp = world.at(x, y, z);
    lamp.turned(0, 0, 0, [[0.092, 0], [0.092, 0.021], [0.062, 0.032], [0.049, 0.067],
      [0.022, 0.092], [0.022, 0.172], [0.036, 0.195], [0.018, 0.217],
      [0.018, 0.25], [0.052, 0.267], [0.052, 0.277], [0, 0.277]], 'bronze', brass);
    candles.push({ x, y: y + 0.277, z, h: 0.235 });
    for (const sign of [-1, 1]) {
      const arm = new THREE.CubicBezierCurve3(new THREE.Vector3(0, 0.159, 0),
        new THREE.Vector3(0.075 * sign, 0.116, 0), new THREE.Vector3(0.106 * sign, 0.134, 0),
        new THREE.Vector3(0.106 * sign, 0.213, 0));
      lamp.shape(new THREE.TubeGeometry(arm, 12, 0.009, 6), 'bronze', brass, 0, 0, 0);
      lamp.turned(0.106 * sign, 0.213, 0, [[0.009, -0.006], [0.042, 0.014], [0.042, 0.024], [0, 0.024]], 'bronze', brass);
      candles.push({ x: x + 0.106 * sign, y: y + 0.237, z, h: sign > 0 ? 0.156 : 0.193 });
    }
  }
  const glow = canvasMap(128, ctx => {
    const halo = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    halo.addColorStop(0, '#fffbc9ff');
    halo.addColorStop(0.12, '#ffb35cc4');
    halo.addColorStop(0.38, '#ff812b52');
    halo.addColorStop(1, '#ff6c1700');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, 128, 128);
  });
  const wax = new THREE.InstancedMesh(waxGeometry(), new THREE.MeshStandardMaterial({
    color: 0xffdc9b, roughness: 0.65, emissive: 0x9e4915, emissiveIntensity: 0.54,
  }), candles.length);
  const flames = new THREE.InstancedMesh(flameGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true }), candles.length);
  const halos = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.57, 0.57), new THREE.MeshBasicMaterial({
    map: glow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.72,
  }), candles.length);
  wax.name = 'Socketed beeswax tapers';
  flames.name = 'Candle flames';
  halos.name = 'Candle light scattering';
  const batches = [flames, halos];
  root.add(wax);
  for (const mesh of batches) {
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // Only the flame and its halo change size.
    mesh.frustumCulled = false;
    root.add(mesh);
  }

  const matrix = new THREE.Matrix4();
  candles.forEach(({ x, y, z, h }, i) => wax.setMatrixAt(i, matrix.makeScale(1, h, 1).setPosition(x, y, z)));
  wax.instanceMatrix.needsUpdate = true;
  function update(t: number) {
    candles.forEach(({ x, y, z, h }, i) => {
      const phase = i * 2.398;
      const flicker = Math.sin(t * 11 + phase) * 0.13 + Math.cos(t * 17 + phase * 2) * 0.095;
      flames.setMatrixAt(i, matrix.makeScale(1, 1 + flicker, 1).setPosition(x + flicker * 0.016, y + h, z));
      halos.setMatrixAt(i, matrix.makeScale(1 + flicker, 1 + flicker, 1).setPosition(x, y + h + 0.029, z + 0.005));
    });
    for (const mesh of batches) mesh.instanceMatrix.needsUpdate = true;
  }
  update(0);
  return { update };
}
