import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { StaticSurfaces } from './lairSurfaces';

type Finish = Parameters<StaticSurfaces['add']>[1];
export const oak = 0xe7ac78;
export const ebony = 0x87625b;
export const brass = 0xffc56c;
export const iron = 0x50404a;
export const verdigris = 0x399888;

// Builders work in metres relative to the piece's footprint. Bake all joinery
// into the same material batches, retaining only actual interaction anchors.
export class Joinery {
  constructor(private surfaces: StaticSurfaces, private origin = new THREE.Matrix4()) {}

  at(x: number, y: number, z: number, yaw = 0) {
    const local = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z);
    return new Joinery(this.surfaces, this.origin.clone().multiply(local));
  }

  tilt(roll: number) {
    return new Joinery(this.surfaces, this.origin.clone().multiply(new THREE.Matrix4().makeRotationZ(roll)));
  }

  shape(geo: THREE.BufferGeometry, finish: Finish, tint: number, x: number, y: number, z: number) {
    this.surfaces.add(geo, finish, tint, this.origin.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)));
  }

  plank(x: number, y: number, z: number, w: number, h: number, d: number, tint = oak, bevel = 0) {
    const geo = bevel ? new RoundedBoxGeometry(w, h, d, 1, bevel) : new THREE.BoxGeometry(w, h, d);
    this.shape(geo, 'oak', tint, x, y, z);
  }

  trim(x: number, y: number, z: number, w: number, h: number, d: number, tint = brass, roll = 0) {
    this.shape(new THREE.BoxGeometry(w, h, d).rotateZ(roll), 'bronze', tint, x, y, z);
  }

  turned(x: number, y: number, z: number, profile: [number, number][], finish: Finish, tint: number, sides = 16) {
    const points = profile.map(([r, height]) => new THREE.Vector2(r, height));
    this.shape(new THREE.LatheGeometry(points, sides), finish, tint, x, y, z);
  }

  ring(x: number, y: number, z: number, r: number, thickness: number, tint = brass, flat = false) {
    const geo = new THREE.TorusGeometry(r, thickness, 5, r > 0.2 ? 64 : 20);
    if (flat) geo.rotateX(Math.PI / 2);
    this.shape(geo, 'bronze', tint, x, y, z);
  }

  rod(from: [number, number, number], to: [number, number, number], r: number, tint = brass) {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const dir = b.clone().sub(a);
    const geo = new THREE.CylinderGeometry(r, r, dir.length(), 6);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
    const mid = a.lerp(b, 0.5);
    this.shape(geo, 'bronze', tint, mid.x, mid.y, mid.z);
  }

  star(x: number, y: number, z: number, size: number, tint = brass) {
    for (let i = 0; i < 4; i++) {
      const length = i % 2 ? size * 0.64 : size;
      this.trim(x, y, z, length, size * 0.055, size * 0.05, tint, i * Math.PI / 4);
    }
    this.shape(new THREE.OctahedronGeometry(size * 0.16), 'glass', verdigris, x, y, z);
  }
}
