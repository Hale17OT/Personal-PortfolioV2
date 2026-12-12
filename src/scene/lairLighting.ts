import * as THREE from 'three';
import { CHANDELIER_CENTER, DESK_CANDLES, SCONCES } from './lairCandles';
import { canvasMap, seededRandom } from './lairSurfaces';

const moonlight = 0x8ab4f8;
const beeswax = 0xffb35c;

function moonShafts(scene: THREE.Scene) {
  // A feathered fan follows the window's diagonal through the room. The
  // intervening solids depth-test against the fan without a post process.
  const stripes = canvasMap(256, ctx => {
    const cross = ctx.createLinearGradient(0, 0, 256, 0);
    for (const [u, alpha] of [
      [0, 0], [0.12, 0.4], [0.18, 0.15], [0.25, 0.7], [0.29, 0.35], [0.39, 0.52],
      [0.53, 0.12], [0.61, 0.75], [0.63, 0.35], [0.76, 0.55], [0.84, 0.06], [0.9, 0.24], [1, 0],
    ]) cross.addColorStop(u, 'rgba(255,255,255,' + alpha + ')');
    ctx.fillStyle = cross;
    ctx.fillRect(0, 0, 256, 256);
    const falloff = ctx.createLinearGradient(0, 0, 0, 256);
    falloff.addColorStop(0, '#fff0');
    falloff.addColorStop(0.12, '#ffff');
    falloff.addColorStop(0.63, '#fff6');
    falloff.addColorStop(1, '#fff0');
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = falloff;
    ctx.fillRect(0, 0, 256, 256);
  });
  const geometry = new THREE.PlaneGeometry();
  const p = geometry.getAttribute('position');
  p.setXYZ(0, 0.58, 2.99, -3.31);
  p.setXYZ(1, 2.16, 2.63, -3.31);
  p.setXYZ(2, -1.49, 0.77, -1.02);
  p.setXYZ(3, 0.39, 0.08, -1.02);
  const beams = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    map: stripes, color: moonlight, transparent: true, opacity: 0.13, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthWrite: false, forceSinglePass: true,
  }));
  beams.name = 'Moonlight through tracery';
  scene.add(beams);

  const random = seededRandom(775);
  const motes = new THREE.BufferGeometry();
  const positions = new Float32Array(170 * 3);
  for (let i = 0; i < positions.length; i += 3) {
    const t = random();
    positions[i] = 1.36 - 2.06 * t + (random() - 0.5) * (1 + t);
    positions[i + 1] = 2.57 - 2.08 * t + (random() - 0.5) * 0.8;
    positions[i + 2] = -3.02 + 2.14 * t + (random() - 0.5) * 0.55;
  }
  motes.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const dust = new THREE.Points(motes, new THREE.PointsMaterial({
    color: 0xd1e6ff, size: 0.009, transparent: true, opacity: 0.52, depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  dust.name = 'Suspended dust';
  scene.add(dust);
  return dust;
}

export function mountLairLighting(scene: THREE.Scene, mobile: boolean) {
  scene.background = new THREE.Color(0x07060b);
  scene.fog = new THREE.FogExp2(0x100e21, 0.044);
  scene.add(new THREE.HemisphereLight(0xb1c4ff, 0x8e6270, 0.83));

  const moon = new THREE.DirectionalLight(moonlight, 4.8);
  moon.position.set(3.41, 4.97, -6.31);
  moon.target.position.set(0.13, 1.08, -1.79);
  moon.castShadow = true;
  const size = mobile ? 1024 : 2048;
  moon.shadow.mapSize.set(size, size);
  Object.assign(moon.shadow.camera, { left: -4.2, right: 4.2, top: 3, bottom: -3, near: 0.1, far: 13 });
  moon.shadow.camera.updateProjectionMatrix();
  moon.shadow.bias = -0.0004;
  moon.shadow.normalBias = 0.012;
  scene.add(moon, moon.target);

  const gold = new THREE.DirectionalLight(0xffd2ab, 0.88);
  gold.position.set(-2.4, 3.1, 1.5);
  gold.target.position.set(0.41, 0.75, -2.7);
  scene.add(gold, gold.target);
  // The moon uses one cached shadow map. Nearby practicals share a light
  // per fixture, including the twelve individual cups of the hanging crown.
  const practicals = [
    { at: CHANDELIER_CENTER, gain: 4.1, range: 4.4, rise: 0.22 },
    ...SCONCES.map(at => ({ at, gain: 1.9, range: 2.67, rise: 0.19 })),
    ...DESK_CANDLES.map(at => ({ at, gain: 1.16, range: 1.94, rise: 0.49 })),
  ].map(({ at: [x, y, z], gain, range, rise }) => {
    const light = new THREE.PointLight(beeswax, gain, range, 1.82);
    light.position.set(x, y + rise, z + 0.095);
    scene.add(light);
    return { light, base: gain };
  });
  const hearth = new THREE.PointLight(0x68d8bd, 0.34, 1.42, 1.85);
  hearth.position.set(0.582, 0.755, -2.59);
  scene.add(hearth);
  const dust = moonShafts(scene);
  function update(t: number) {
    practicals.forEach(({ light, base }, i) => {
      light.intensity = base * (1 + 0.043 * Math.sin(6.8 * t + i) + 0.031 * Math.sin(11.6 * t + 3 * i));
    });
    dust.position.y = 0.045 * Math.sin(t * 0.38);
    dust.position.x = 0.037 * Math.sin(t * 0.49);
  }
  return { update };
}
