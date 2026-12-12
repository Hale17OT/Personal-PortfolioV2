import * as THREE from 'three';
import { LAIR_FLOOR_Y } from '../data/lairCatalog';
import { brass, Joinery } from './lairJoinery';
import { canvasMap, seededRandom } from './lairSurfaces';

const tau = Math.PI * 2;

function carpet(ctx: CanvasRenderingContext2D) {
  const gold = '#d7a65c', navy = '#172437', crimson = '#812236', sage = '#48837b';
  ctx.translate(512, 512);
  function circle(radius: number, fill: string, outline = gold, thickness = 3) {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, tau);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = thickness;
    ctx.strokeStyle = outline;
    ctx.stroke();
  }
  function star(points: number, outer: number, inner: number, color: string, edge = gold) {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const a = i * Math.PI / points;
      const r = i % 2 ? inner : outer;
      ctx.lineTo(Math.sin(a) * r, Math.cos(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = edge;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  circle(506, navy, '#d4bc8b', 8);
  circle(491, crimson);
  circle(466, navy);
  circle(399, crimson);
  circle(383, '#732035');
  for (let i = 0; i < 96; i++) {
    ctx.rotate(tau / 96);
    ctx.save();
    ctx.translate(0, 477);
    star(4, 10, 5, gold);
    ctx.restore();
    if (i % 2) continue;
    ctx.save();
    ctx.translate(0, 433);
    star(8, 27, 17, i % 4 ? crimson : sage);
    circle(7, navy);
    ctx.restore();
  }
  for (let i = 0; i < 24; i++) {
    ctx.rotate(tau / 24);
    ctx.save();
    ctx.translate(0, 331);
    star(6, 36, 20, i % 2 ? navy : sage);
    circle(8, crimson);
    for (const sign of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.bezierCurveTo(sign * 98, -77, sign * 26, -84, 0, -42);
      ctx.lineTo(sign * 11, -105);
      ctx.fillStyle = i % 2 ? '#36223c' : navy;
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
  star(12, 310, 222, navy);
  star(12, 275, 199, sage);
  circle(202, navy, gold, 6);
  circle(186, '#592034');
  for (let i = 0; i < 96; i++) {
    ctx.rotate(tau / 96);
    ctx.fillStyle = gold;
    ctx.fillRect(-1.5, 185, 3, i % 4 ? 7 : 15);
    if (i % 8 === 0) {
      ctx.save();
      ctx.translate(0, 154);
      circle(13, navy);
      ctx.restore();
    }
  }
  star(8, 174, 79, gold, navy);
  star(8, 139, 66, navy);
  circle(56, crimson);
  star(8, 49, 23, gold);
  const pixels = ctx.getImageData(0, 0, 1024, 1024);
  const random = seededRandom(181);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const grain = random() * 41 - 23 + Math.sin(Math.floor(i / 4096) * 2.8) * 15;
    for (let j = 0; j < 3; j++) pixels.data[i + j] += grain;
  }
  ctx.putImageData(pixels, 0, 0);
}

export function buildRug(root: THREE.Group) {
  const map = canvasMap(1024, carpet);
  map.anisotropy = 8;
  const rug = new THREE.Mesh(new THREE.CircleGeometry(1.052, 128), new THREE.MeshStandardMaterial({
    map, roughness: 0.96, envMapIntensity: 0.1,
  }));
  rug.name = 'Woven astrolabe carpet';
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0.99, LAIR_FLOOR_Y + 0.001, -1.50);
  rug.receiveShadow = true;
  root.add(rug);
}

export function buildDrapery(world: Joinery) {
  // Each gathered portiere hangs from the stonework and flares at the hem.
  for (const side of [-1, 1]) {
    const x = 1.29 + side * 1.235;
    const panel = new THREE.PlaneGeometry(1, 1, 44, 32);
    const p = panel.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const t = p.getY(i) + 0.5;
      const u = p.getX(i);
      const fold = Math.cos(u * tau * 5 + t * 1.3);
      const spread = (t - 0.28) ** 2;
      const width = 0.16 + spread * 0.76 + Math.max(0, 0.28 - t) * 0.55;
      p.setXYZ(i, u * width - side * spread * 0.32, t * 2.25 + 0.026 * fold * (1 - t),
        (0.025 + spread * 0.061) * fold + 0.048 * Math.sin(t * Math.PI));
    }
    panel.computeVertexNormals();
    world.shape(panel, 'velvet', 0x772337, x, 1.425, -3.027);
    world.rod([x - 0.445, 3.688, -3.03], [x + 0.445, 3.688, -3.03], 0.024);
    for (const sign of [-1, 1]) {
      const end = x + sign * 0.445;
      world.rod([end, 3.688, -3.03], [end, 3.688, -3.41], 0.015);
      world.shape(new THREE.SphereGeometry(0.049, 12, 8), 'bronze', brass, end, 3.688, -3.03);
    }
    for (const y of [2.025, 2.062]) world.ring(x, y, -2.997, 0.093, 0.012, brass, true);
    world.rod([x, 2.036, -2.907], [x, 1.847, -2.907], 0.009);
    world.turned(x, 1.748, -2.907, [[0.036, 0], [0.018, 0.081], [0.028, 0.099], [0.01, 0.12]], 'bronze', brass);
  }
}
