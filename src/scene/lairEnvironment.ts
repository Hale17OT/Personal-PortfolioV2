import * as THREE from 'three';
import { brass, iron, Joinery } from './lairJoinery';
import { mountNightSky } from './lairNight';
import { LAIR_FLOOR_Y } from '../data/lairCatalog';
import { StaticSurfaces } from './lairSurfaces';

// Include discarded source materials (e.g. CRT glass), line overlays, points
// and instance buffers. Shared textures and geometries are released only once.
export function disposeSceneResources(root: THREE.Object3D, extra: THREE.Material[] = []) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set(extra);
  const textures = new Set<THREE.Texture>();
  const bitmaps = new Set<ImageBitmap>();
  root.traverse(object => {
    if (object instanceof THREE.InstancedMesh) object.dispose();
    if (object instanceof THREE.Light) object.dispose();
    if (!(object instanceof THREE.Mesh || object instanceof THREE.Line || object instanceof THREE.Points)) return;
    geometries.add(object.geometry);
    const list = Array.isArray(object.material) ? object.material : [object.material];
    list.forEach(material => materials.add(material));
  });
  geometries.forEach(geometry => geometry.dispose());
  materials.forEach(material => {
    for (const value of Object.values(material)) {
      if (value instanceof THREE.Texture) textures.add(value);
    }
    material.dispose();
  });
  textures.forEach(texture => {
    if (typeof ImageBitmap !== 'undefined' && texture.image instanceof ImageBitmap) bitmaps.add(texture.image);
    texture.dispose();
  });
  bitmaps.forEach(bitmap => bitmap.close());
}

const wall = -3.41;
const center = 1.29;
const spring = 2.42;
const radius = 0.97;
const sill = 1.41;
const stone = 0xc4bec9;
const limestone = 0xffebcb;

// A full-depth masonry wall cut around the aperture. The reveal, voussoirs
// and leading sit at different depths so they occlude the landscape as we pan.
function windowWall(world: Joinery) {
  const arch = world.at(center, spring, wall);
  const facade = new THREE.Shape();
  facade.moveTo(-5, -spring);
  facade.lineTo(3.5, -spring);
  facade.lineTo(3.5, 5.6 - spring);
  facade.lineTo(-5, 5.6 - spring);
  facade.closePath();
  const opening = new THREE.Path();
  opening.moveTo(-radius, sill - spring);
  opening.lineTo(-radius, 0);
  opening.absarc(0, 0, radius, Math.PI, 0, true);
  opening.lineTo(radius, sill - spring);
  opening.closePath();
  facade.holes.push(opening);
  arch.shape(new THREE.ExtrudeGeometry(facade, {
    depth: 0.32, bevelEnabled: false, curveSegments: 32,
  }), 'ashlar', stone, 0, 0, -0.32);

  const count = 19;
  for (let i = 0; i < count; i++) {
    const start = i * Math.PI / count + 0.005;
    const end = (i + 1) * Math.PI / count - 0.005;
    const key = i === 9;
    const block = new THREE.Shape();
    block.absarc(0, 0, radius, start, end, false);
    block.absarc(0, 0, key ? 1.24 : 1.17, end, start, true);
    block.closePath();
    arch.shape(new THREE.ExtrudeGeometry(block, {
      depth: key ? 0.2 : 0.14, bevelSegments: 2, bevelThickness: 0.008, bevelSize: 0.004, curveSegments: 3,
    }), 'ashlar', key ? limestone : [0xd0c4bc, 0xe5dbcc, 0xe2d1be][i % 3], 0, 0, 0);
  }
  arch.star(0, 1.1, 0.216, 0.158);
  const rise = spring - sill;
  for (const sign of [-1, 1]) {
    const x = sign * 1.07;
    for (let i = 0; i < 5; i++) {
      arch.shape(new THREE.BoxGeometry(0.20, rise / 5 - 0.006, 0.14), 'ashlar',
        i % 2 ? 0xe2d1be : 0xd0c4bc, x, -(i + 0.5) * rise / 5, 0.07);
    }
    arch.turned(x, -rise, 0.15, [
      [0.095, 0], [0.095, 0.05], [0.078, 0.069], [0.083, 0.09], [0.063, 0.13],
      [0.063, rise - 0.14], [0.075, rise - 0.128], [0.072, rise - 0.102],
      [0.1, rise - 0.048], [0.103, rise], [0, rise],
    ], 'ashlar', limestone);
    for (const dy of [-0.055, -0.132, -rise + 0.079]) arch.ring(x, dy, 0.15, dy === -0.055 ? 0.1 : 0.08, 0.009, brass, true);
  }
  arch.shape(new THREE.BoxGeometry(2.46, 0.069, 0.58), 'ashlar', limestone, 0, -rise - 0.0345, -0.03);
  arch.trim(0, -rise - 0.054, 0.265, 2.43, 0.009, 0.01);
  for (const [r, tube, z, tint] of [
    [1.167, 0.012, 0.15, brass], [0.978, 0.038, 0.145, iron],
    [0.947, 0.009, 0.159, brass], [0.947, 0.026, -0.24, iron], [0.805, 0.014, -0.235, iron],
  ]) {
    arch.shape(new THREE.TorusGeometry(r, tube, 8, 64, Math.PI), 'bronze', tint, 0, 0, z);
    for (const sign of [-1, 1]) arch.rod([sign * r, -rise, z], [sign * r, 0, z], tube, tint);
  }
  // Narrow leaded border, with the middle pane left open to the moon.
  for (let i = 0; i <= 16; i++) {
    const angle = i * Math.PI / 16;
    const x = Math.cos(angle), y = Math.sin(angle);
    arch.rod([x * 0.81, y * 0.81, -0.235], [x * 0.94, y * 0.94, -0.235], 0.009, iron);
    if (i % 2 === 0) arch.ring(x * 0.875, y * 0.875, -0.23, 0.056, 0.008);
  }
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const y = -rise * i / 4;
      arch.rod([sign * 0.805, y, -0.23], [sign * 0.947, y - rise / 4, -0.23], 0.007, iron);
      arch.rod([sign * 0.947, y, -0.23], [sign * 0.805, y - rise / 4, -0.23], 0.007, iron);
    }
  }
}

function barrelVault(world: Joinery) {
  const vault = world.at(0.55, 3.18, 0);
  const span = 4.08;
  for (const sign of [-1, 1]) {
    vault.shape(new THREE.BoxGeometry(0.3, 4, 8), 'ashlar', stone, sign * (span + 0.15), -1.4, 0.59);
  }
  const roof = new THREE.PlaneGeometry(1, 1, 64, 1);
  // Parameterize the intrados explicitly along the room's depth axis.
  const p = roof.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const angle = i % 65 * Math.PI / 64;
    p.setXYZ(i, span * Math.cos(angle), 1.82 * Math.sin(angle), i < 65 ? -3.41 : 4.59);
  }
  roof.computeVertexNormals();
  vault.shape(roof, 'ashlar', 0x908695, 0, 0, 0);
  for (const z of [-3.22, -1.32, 0.58, 2.48]) {
    for (const [r, tube, color] of [[span, 0.15, stone], [span - 0.13, 0.055, limestone]]) {
      vault.shape(new THREE.TorusGeometry(r, tube, 8, 64, Math.PI).scale(1, 1.82 / span, 1), 'ashlar', color, 0, 0, z);
    }
    for (const sign of [-1, 1]) {
      const x = sign * (span - 0.05);
      vault.turned(x, -3.18 + LAIR_FLOOR_Y, z, [
        [0.23, 0], [0.23, 0.17], [0.17, 0.26], [0.14, 0.3], [0.14, 2.87],
        [0.17, 2.9], [0.17, 2.95], [0.23, 3.07], [0.23, 3.15],
      ], 'ashlar', stone);
    }
  }
}

export function mountLairEnvironment(scene: THREE.Scene, surfaces: StaticSurfaces) {
  const world = new Joinery(surfaces);
  windowWall(world);
  barrelVault(world);
  world.shape(new THREE.PlaneGeometry(8.16, 8).rotateX(-Math.PI / 2),
    'floor', 0xd7c2b4, 0.55, LAIR_FLOOR_Y, 0.59);
  mountNightSky(scene, center, wall);
}
