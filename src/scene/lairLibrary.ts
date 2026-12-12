import * as THREE from 'three';
import { LAIR_FLOOR_Y } from '../data/lairCatalog';
import { brass, ebony, iron, Joinery, oak, verdigris } from './lairJoinery';
import { seededRandom } from './lairSurfaces';

const leather = [0x833538, 0x4c2332, 0x38446c, 0x25564d, 0x703426, 0x966333, 0x45344e, 0x37232a];
const elixirs = [0x23888c, 0x503588, 0xc2672e, 0x327568, 0xa82842];
const gilt = 0xe2af5c;
const randomItem = (random: () => number, colors: number[]) => colors[Math.floor(random() * colors.length)];

// A rounded binding rolls under the covers. Spine labels are recessed into
// the leather with raised head and tail bands rather than printed on the shelf.
function volume(book: Joinery, w: number, h: number, tint: number, style: number) {
  const depth = h * 0.69;
  book.shape(new THREE.BoxGeometry(w - 0.006, h - 0.009, depth - 0.009), 'paper', 0xcbaa79, 0, h / 2, -depth / 2);
  for (const sign of [-1, 1]) {
    book.shape(new THREE.BoxGeometry(0.004, h, depth), 'leather', tint, sign * (w - 0.004) / 2, h / 2, -depth / 2);
  }
  const spine = new THREE.CylinderGeometry(w / 2, w / 2, h, 7, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, 0.46);
  book.shape(spine, 'leather', tint, 0, h / 2, 0);
  const z = w * 0.23;
  for (const offset of style % 2 ? [0.07, 0.84, 0.94] : [0.06, 0.14, 0.91]) {
    book.trim(0, h * offset, z / 2, w, 0.004, z + 0.003, style === 3 ? iron : gilt);
  }
  if (style === 4) return;
  const label = style === 1 ? 0.45 : 0.66;
  book.shape(new THREE.BoxGeometry(w * 0.8, h * 0.17, 0.005), 'leather', style === 2 ? 0x813128 : 0x291c25, 0, label * h, z);
  for (let i = 0; i <= style; i++) book.trim(0, label * h + (style / 2 - i) * 0.007, z + 0.003, w * (0.52 - i * 0.045), 0.002, 0.002, gilt);
  if (style !== 1) book.trim(0, h * 0.34, z, w * 0.21, w * 0.21, 0.004, gilt, Math.PI / 4);
}

function stack(base: Joinery, count: number) {
  for (let i = 0; i < count; i++) {
    const w = 0.265 - i * 0.013;
    volume(base.at(w / 2, i * 0.051 + 0.0255, 0, Math.sin(i * 5) * 0.104).tilt(Math.PI / 2),
      0.051, w, leather[(i + 3) % leather.length], i % 4);
  }
}

function potion(shelf: Joinery, h: number, color: number, bulb: boolean) {
  const r = bulb ? 0.056 : 0.041;
  shelf.turned(0, 0, 0, [
    [0, 0], [r * 0.63, 0], [r * 0.85, h * 0.06], [r, h * 0.17], [r, h * (bulb ? 0.36 : 0.57)],
    [r * 0.88, h * 0.60], [0.019, h * 0.72], [0.018, h * 0.87], [0.026, h * 0.89],
    [0.026, h * 0.94], [0, h * 0.94],
  ], 'glass', color, 14);
  shelf.shape(new THREE.CylinderGeometry(0.017, 0.015, 0.028, 10), 'paper', 0xbb874d, 0, h * 0.96, 0);
  shelf.ring(0, h * 0.81, 0, 0.019, 0.004, gilt, true);
  shelf.shape(new THREE.CylinderGeometry(r + 0.001, r + 0.001, h * 0.14, 14, 1, true), 'paper', 0xeedba7, 0, h * 0.29, 0);
  shelf.trim(0, h * 0.29, r + 0.002, 0.016, 0.016, 0.004, iron, Math.PI / 4);
}

function fillShelf(shelf: Joinery, width: number, random: () => number, row: number) {
  let cursor = -width / 2;
  const right = width / 2;
  const arrangement = random();
  if (arrangement < 0.24) {
    stack(shelf.at(cursor + 0.146, 0, 0.28), 3 + Math.floor(random() * 3));
    cursor += 0.31;
  } else if (arrangement < 0.52) {
    for (let i = 0; i < 3; i++) {
      potion(shelf.at(cursor + 0.063, 0, 0.18 + random() * 0.05),
        0.14 + 0.136 * random(), randomItem(random, elixirs), random() < 0.52);
      cursor += 0.128;
    }
  }
  let h = 0;
  let tint = 0;
  let style = 0;
  let set = 0;
  while (cursor < right - 0.038) {
    if (!set) {
      set = 1 + Math.floor(random() ** 2 * 5);
      h = 0.182 + random() * (row === 5 ? 0.084 : 0.123);
      tint = randomItem(random, leather);
      style = Math.floor(random() * 5);
    }
    const w = Math.min(0.037 + random() * 0.047, right - cursor);
    const gap = right - cursor - w;
    const angle = gap > 0.04 && gap < 0.094 ? Math.asin((gap - 0.004) / h) : 0;
    const book = shelf.at(cursor + w / 2, w / 2 * Math.sin(angle), 0.251 + random() * 0.039);
    volume(book.tilt(-angle), w, h + random() * 0.008, tint, style);
    cursor += w + 0.003 + (angle ? gap : 0);
    set--;
  }
}

function cabinet(bay: Joinery, width: number, height: number, depth: number) {
  bay.plank(0, height / 2, depth / 2, width - 0.024, height, depth - 0.018, ebony);
  for (const sign of [-1, 1]) {
    const door = bay.at(sign * width / 4, height / 2, depth);
    const w = width / 2 - 0.045;
    const h = height - 0.154;
    door.plank(0, 0, 0, w, h, 0.042, oak, 0.009);
    door.plank(0, 0, 0.023, w - 0.064, h - 0.079, 0.018, ebony, 0.006);
    door.plank(0, 0, 0.03, w - 0.1, h - 0.115, 0.022, 0xbf845a, 0.007);
    door.ring(-sign * (w / 2 - 0.056), 0.042, 0.067, 0.031, 0.006);
    door.rod([-sign * (w / 2 - 0.056), 0.07, 0.039], [-sign * (w / 2 - 0.056), 0.07, 0.07], 0.009);
    door.ring(0, 0, 0.043, 0.087, 0.007, iron);
    door.star(0, 0, 0.05, 0.124, gilt);
  }
  bay.plank(0, 0.045, depth / 2, width, 0.09, depth + 0.114, ebony, 0.012);
  bay.plank(0, height - 0.033, depth / 2, width, 0.066, depth + 0.144, oak, 0.011);
  bay.trim(0, height - 0.057, depth + 0.073, width, 0.007, 0.005);
}

function bookcase(bay: Joinery, width: number, desk: boolean, random: () => number) {
  const top = 3.24;
  const base = (desk ? 1.067 : 0.742) - LAIR_FLOOR_Y;
  cabinet(bay, width, base, desk ? 0.612 : 0.387);
  if (desk) {
    bay.plank(0, base + 0.131, 0.139, width - 0.01, 0.262, 0.27, oak, 0.008);
    for (const sign of [-1, 1]) {
      bay.plank(sign * 0.218, base + 0.13, 0.276, 0.41, 0.18, 0.023, ebony, 0.007);
      bay.ring(sign * 0.218, base + 0.124, 0.304, 0.028, 0.005);
      bay.rod([sign * 0.218, base + 0.152, 0.283], [sign * 0.218, base + 0.152, 0.31], 0.007);
    }
  }
  const rows = desk ? 4 : 6;
  const bottom = top - rows * 0.371;
  bay.plank(0, (top + base) / 2, 0.017, width, top - base, 0.034, 0x472f36);
  for (let row = 0; row < rows; row++) {
    const y = bottom + row * 0.371;
    bay.plank(0, y + 0.019, 0.17, width - 0.072, 0.038, 0.34, oak, 0.004);
    bay.plank(0, y - 0.008, 0.296, width - 0.072, 0.018, 0.064, ebony);
    bay.trim(0, y + 0.016, 0.341, width - 0.072, 0.004, 0.004, gilt);
    fillShelf(bay.at(0, y + 0.038, 0), width - 0.15, random, row);
  }
  for (const side of [-1, 1]) {
    const x = side * (width / 2 - 0.033);
    const h = top - base;
    bay.plank(x, base + h / 2, 0.167, 0.064, h, 0.334, ebony, 0.006);
    bay.turned(x, base, 0.341, [[0.033, 0], [0.033, 0.061], [0.021, 0.088],
      [0.027, 0.115], [0.019, 0.145], [0.019, h - 0.19], [0.03, h - 0.145],
      [0.026, h - 0.117], [0.033, h - 0.075], [0.033, h]], 'oak', oak, 10);
    for (const y of [base + 0.056, top - 0.11]) bay.ring(x, y, 0.341, 0.03, 0.005, gilt, true);
  }
  for (const [dy, h, depth, tint] of [[0, 0.065, 0.387, oak], [0.055, 0.054, 0.42, ebony], [0.1, 0.045, 0.452, oak]]) {
    bay.plank(0, top + dy, depth / 2, width, h, depth, tint, 0.006);
  }
  const r = width / 2 - 0.044;
  for (const [tube, z, tint] of [[0.036, 0.341, ebony], [0.008, 0.377, gilt]]) {
    const arch = new THREE.TorusGeometry(r, tube, 6, 32, Math.PI).scale(1, 0.43, 1);
    bay.shape(arch, tint === gilt ? 'bronze' : 'oak', tint, 0, top - r * 0.43, z);
  }
  bay.star(0, top + 0.036, 0.433, 0.124);
}

function armillary(base: Joinery) {
  base.turned(0, 0, 0, [[0.16, 0], [0.16, 0.025], [0.12, 0.04], [0.094, 0.07],
    [0.055, 0.08], [0.042, 0.146], [0.076, 0.16], [0, 0.165]], 'oak', ebony);
  base.ring(0, 0.034, 0, 0.14, 0.009, brass, true);
  const globe = base.at(0, 0.417, 0, -0.33);
  globe.ring(0, 0, 0, 0.27, 0.017, gilt);
  globe.rod([-0.12, -0.259, 0], [0.12, 0.259, 0], 0.008, brass);
  for (const [radius, tilt, yaw] of [[0.24, 1.24, 0], [0.217, 0.74, 1.33], [0.193, -1.1, 0.83], [0.151, 0.04, 0.96]]) {
    const band = new THREE.TorusGeometry(radius, 0.009, 6, 48).rotateX(tilt).rotateY(yaw);
    globe.shape(band, 'bronze', brass, 0, 0, 0);
  }
  for (let i = 0; i < 24; i++) {
    const mark = globe.tilt(i * Math.PI / 12);
    mark.trim(0, 0.27, 0.015, 0.006, i % 3 ? 0.012 : 0.031, 0.007, iron);
  }
  globe.shape(new THREE.SphereGeometry(0.083, 24, 16), 'glass', verdigris, 0, 0, 0);
}

function scrolls(shelf: Joinery) {
  for (const [x, y] of [[-0.054, 0.049], [0.048, 0.052], [0, 0.136]]) {
    const roll = shelf.at(x, y, 0.195, x * 1.74);
    roll.shape(new THREE.CylinderGeometry(0.048, 0.048, 0.269, 16, 1, true).rotateX(Math.PI / 2), 'paper', 0xeed3a3, 0, 0, 0);
    for (const r of [0.042, 0.033, 0.024]) {
      roll.shape(new THREE.TorusGeometry(r, 0.004, 4, 16), 'paper', 0xe0bf8a, 0, 0, 0.132);
    }
    roll.ring(0, 0, 0.047, 0.049, 0.006, iron);
  }
}

export function buildLibrary(world: Joinery) {
  const random = seededRandom(537);
  const wall = world.at(0, LAIR_FLOOR_Y, -3.407);
  for (const [x, width, desk] of [
    [-2.85, 1.0, 0], [-1.84, 1.02, 1], [-0.82, 1.02, 1], [3.11, 1, 0], [4.11, 1, 0],
  ]) {
    const bay = wall.at(x, 0, 0);
    bookcase(bay, width, Boolean(desk), random);
    if (!desk) {
      scrolls(bay.at(-0.205, 0.742 - LAIR_FLOOR_Y, 0));
      stack(bay.at(0.167, 0.742 - LAIR_FLOOR_Y, 0.316), 4);
    }
  }
  for (const sign of [-1, 1]) {
    const wing = world.at(0.55 + sign * 4.077, LAIR_FLOOR_Y, -2.267, -sign * Math.PI / 2);
    bookcase(wing, 1.29, false, random);
    stack(wing.at(0, 0.742 - LAIR_FLOOR_Y, 0.302), 4);
  }
  armillary(world.at(-1.69, 1.067, -2.936));
  stack(world.at(-0.774, 1.067, -2.802), 3);
  potion(world.at(-1.069, 1.067, -2.919), 0.238, elixirs[0], true);
  potion(world.at(-1.221, 1.067, -2.941), 0.16, elixirs[2], false);
}

export function dressTelevision(world: Joinery) {
  stack(world.at(-0.78, 0.46, 0.255, -0.09), 4);
  potion(world.at(-0.788, 0.664, 0.167), 0.195, elixirs[0], true);
  potion(world.at(-0.575, 0.46, 0.195), 0.188, elixirs[3], false);
  potion(world.at(-0.612, 0.46, 0.036), 0.252, elixirs[2], true);
  scrolls(world.at(0.666, 0.46, -0.09, 0.22));
}
