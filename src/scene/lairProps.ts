import * as THREE from 'three';
import { LAIR_FLOOR_Y, RELIC_IDS, type RelicId } from '../data/lairCatalog';
import { brass, ebony, iron, Joinery, oak, verdigris } from './lairJoinery';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildAtlas } from './lairManuscript';
import { buildDrapery, buildRug } from './lairTextiles';
import { canvasMap, StaticSurfaces } from './lairSurfaces';
import { buildLibrary } from './lairLibrary';
import { buildChandelier } from './lairCandles';

const floor = LAIR_FLOOR_Y;

function buildReadingLectern(world: Joinery) {
  const desk = world.at(0.36, floor, -1.92, 0.18);
  const h = 1.06 - floor;
  desk.plank(0, 0.033, 0, 0.45, 0.066, 0.4, ebony, 0.014);
  desk.plank(0, 0.083, 0, 0.4, 0.034, 0.36, oak, 0.01);
  desk.turned(0, 0, 0, [
    [0.18, 0.1], [0.18, 0.136], [0.109, 0.17], [0.13, 0.205], [0.109, 0.25],
    [0.087, 0.65], [0.11, 0.7], [0.11, 0.75], [0.168, h - 0.112], [0.18, h - 0.08],
  ], 'oak', oak, 8);
  for (const [y, r] of [[0.128, 0.175], [0.202, 0.128], [0.254, 0.108], [0.7, 0.11], [0.738, 0.11]]) {
    desk.ring(0, y, 0, r, 0.007, brass, true);
  }
  for (let i = 0; i < 8; i++) {
    const flute = desk.at(0, 0, 0, i * Math.PI / 4);
    flute.rod([0, 0.245, 0.109], [0, 0.66, 0.088], 0.006, brass);
    flute.shape(new THREE.OctahedronGeometry(0.033).scale(0.56, 1.7, 0.42), 'glass', verdigris, 0, 0.79, 0.126);
  }
  for (const side of [-1, 1]) {
    desk.ring(side * 0.158, h - 0.168, 0, 0.086, 0.012);
    desk.rod([side * 0.07, h - 0.3, 0], [side * 0.26, h - 0.073, 0], 0.016, iron);
    desk.plank(side * 0.22, h - 0.061, 0, 0.067, 0.03, 0.386, ebony, 0.006);
  }
  desk.plank(0, h - 0.088, 0, 0.52, 0.048, 0.368, ebony, 0.009);
  desk.trim(0, h - 0.061, 0, 0.54, 0.007, 0.39);
  desk.plank(0, h - 0.031, 0, 0.58, 0.054, 0.434, oak, 0.01);
  desk.shape(new THREE.BoxGeometry(0.5, 0.004, 0.375), 'velvet', 0x832334, 0, h - 0.002, 0);
  for (const s of [-1, 1]) {
    desk.trim(0, h - 0.002, s * 0.191, 0.516, 0.004, 0.007);
    desk.trim(s * 0.255, h - 0.002, 0, 0.007, 0.004, 0.38);
  }
  desk.star(0, h - 0.07, 0.222, 0.12);
}

function buildHearth(world: Joinery) {
  const hearth = world.at(1.18, floor, -2.68);
  const h = 0.16 - floor;
  hearth.turned(0, 0, 0, [[0.42, 0], [0.42, 0.043], [0.395, 0.06], [0.41, h], [0, h]], 'ashlar', 0x625664, 24);
  hearth.ring(0, 0.054, 0, 0.405, 0.007, brass, true);
  // Relief projects only 50 mm from the back wall. All stonework stays
  // behind the kettle, including the keystone and stepped jambs.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      hearth.shape(new THREE.BoxGeometry(0.136, 0.192, 0.048), 'ashlar', 0x827384, side * 0.58, 0.1 + i * 0.2, -0.708);
    }
  }
  const count = 15;
  for (let i = 0; i < count; i++) {
    const a = i * Math.PI / count;
    const geo = new THREE.RingGeometry(0.51, i === 7 ? 0.71 : 0.65, 4, 1, a, Math.PI / count - 0.011);
    hearth.shape(geo, 'ashlar', i === 7 ? 0xb68861 : 0x87798a, 0, 1.2, -0.685);
  }
  hearth.star(0, 1.79, -0.69, 0.12);
}

function buildDivinationPedestal(world: Joinery) {
  const stand = world.at(0.58, floor, -2.76);
  const h = 0.88 - floor;
  stand.turned(0, 0, 0, [
    [0.159, 0], [0.159, 0.06], [0.119, 0.09], [0.093, 0.18], [0.075, h - 0.18],
    [0.151, h - 0.08], [0.156, h - 0.05], [0.169, h], [0, h],
  ], 'glass', 0x312447, 10);
  for (const [y, r] of [[0.06, 0.153], [0.155, 0.102], [h - 0.075, 0.15], [h - 0.024, 0.16]]) {
    stand.ring(0, y, 0, r, 0.007, brass, true);
  }
  for (let i = 0; i < 10; i++) {
    const rail = stand.at(0, 0, 0, i * Math.PI / 5);
    rail.rod([0, 0.15, 0.1], [0, h - 0.17, 0.08], 0.004);
    rail.star(0, h - 0.09, 0.146, 0.06);
  }
}

function buildWorkbench(world: Joinery, root: THREE.Group) {
  const bench = world.at(2.02, floor, -2.62);
  const h = 0.96 - floor;
  for (const x of [-0.324, 0.284]) {
    for (const z of [-0.28, 0.32]) {
      bench.turned(x, 0, z, [[0.048, 0], [0.048, 0.08], [0.032, 0.12], [0.05, 0.65], [0.05, h - 0.08]], 'oak', oak, 8);
      bench.ring(x, 0.086, z, 0.045, 0.006, brass, true);
    }
    bench.plank(x, h + 0.19, -0.337, 0.042, 0.38, 0.044, ebony);
  }
  bench.plank(-0.02, h - 0.04, 0.02, 0.76, 0.08, 0.76, oak, 0.012);
  bench.plank(-0.02, h - 0.15, 0.02, 0.68, 0.14, 0.68, ebony);
  for (const x of [-0.18, 0.14]) {
    bench.plank(x, h - 0.15, 0.37, 0.303, 0.112, 0.026, oak, 0.006);
    bench.ring(x, h - 0.15, 0.398, 0.026, 0.006);
  }
  bench.plank(-0.02, h + 0.396, -0.24, 0.75, 0.048, 0.24, oak, 0.008);
  bench.trim(-0.02, h + 0.4, -0.118, 0.738, 0.008, 0.004);

  // Front-left 3 x 3 stepped rack. Each anchor is the bottom centre of a
  // future vial (up to 66 mm diameter). Order reads left to right, back to front.
  const slots = new Map<RelicId, THREE.Group>();
  RELIC_IDS.forEach((id, index) => {
    const row = Math.floor(index / 3);
    const x = -0.32 + index % 3 * 0.11;
    const z = 0.144 + row * 0.087;
    const rise = 0.035 + (2 - row) * 0.07;
    if (index % 3 === 0) bench.plank(-0.21, h + rise / 2, z, 0.33, rise, 0.086, ebony, 0.003);
    bench.ring(x, h + rise + 0.003, z, 0.037, 0.003, brass, true);
    const anchor = new THREE.Group();
    anchor.name = 'ingredient-' + id;
    anchor.userData.relicId = id;
    anchor.position.set(2.02 + x, 0.96 + rise, -2.62 + z);
    root.add(anchor);
    slots.set(id, anchor);
  });
  return slots;
}

// Phase 3 owns this single cutover. No geometry for these supports is allocated
// until the caller has retired the entire CRT assembly.
export function mountCredenzaReplacementSupports(scene: THREE.Scene) {
  const root = new THREE.Group();
  root.name = 'Hearth and apothecary';
  const surfaces = new StaticSurfaces();
  const world = new Joinery(surfaces);
  buildHearth(world);
  buildDivinationPedestal(world);
  const ingredientSlots = buildWorkbench(world, root);
  surfaces.mount(root);
  scene.add(root);
  return { root, ingredientSlots };
}

function contactShadows(parent: THREE.Group) {
  const map = canvasMap(128, ctx => {
    const falloff = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    falloff.addColorStop(0, '#09030dfc');
    falloff.addColorStop(0.48, '#09030da8');
    falloff.addColorStop(0.78, '#09030d48');
    falloff.addColorStop(1, '#09030d00');
    ctx.fillStyle = falloff;
    ctx.fillRect(0, 0, 128, 128);
  });
  const planes: THREE.PlaneGeometry[] = [];
  function contact(x: number, y: number, z: number, w: number, d: number) {
    planes.push(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y + 0.003, z));
  }
  contact(0.36, floor, -1.92, 0.87, 0.71);
  contact(0.36, floor, -1.92, 0.63, 0.55);
  contact(1.38, floor, -2.91, 3.34, 1.51);
  for (const x of [0.398, 2.362]) contact(x, floor, -2.693, 0.32, 0.28);
  for (const x of [-2.85, -1.84, -0.82, 3.11, 4.11]) contact(x, floor, -3.1, 2.15, 1.38);
  contact(1.38, 0.46, -2.959, 1.64, 0.78);
  contact(0.61, 0.46, -2.83, 0.59, 0.42);
  contact(2.339, 0.46, -2.833, 0.34, 0.315);
  contact(-1.69, 1.067, -2.936, 0.51, 0.42);
  contact(-0.774, 1.067, -2.91, 0.52, 0.38);
  const geometry = mergeGeometries(planes);
  planes.forEach(plane => plane.dispose());
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    map, transparent: true, depthWrite: false, toneMapped: false,
  }));
  mesh.name = 'Contact shadows';
  parent.add(mesh);
}

export function mountStudyProps(scene: THREE.Scene, surfaces: StaticSurfaces) {
  const root = new THREE.Group();
  root.name = 'Archmage study';
  const world = new Joinery(surfaces);
  buildReadingLectern(world);
  buildLibrary(world);
  buildDrapery(world);
  buildRug(root);
  buildAtlas(world, root);
  contactShadows(root);
  const candles = buildChandelier(world, root);
  scene.add(root);
  return candles;
}
