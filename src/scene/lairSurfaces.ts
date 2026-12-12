import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export function seededRandom(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function canvasMap(size: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  paint(canvas.getContext('2d')!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

type Finish = 'ashlar' | 'oak' | 'floor' | 'velvet' | 'bronze' | 'glass' | 'paper' | 'leather';
const tiles = {
  ashlar: { file: 'stone', metres: 2.08, relief: 0.73, gain: [1.9, 2.1, 2.5] },
  oak: { file: 'wood', metres: 0.87, relief: 0.54, gain: [3.1, 5.6, 7.3] },
  floor: { file: 'floor', metres: 3.4, relief: 0.82, gain: [1.64, 2.1, 2.3] },
} as const;

function makeFinish(finish: Finish, loader: THREE.TextureLoader) {
  const metal = finish === 'bronze';
  const glass = finish === 'glass';
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: metal ? 0.36 : glass ? 0.17 : finish === 'oak' || finish === 'leather' ? 0.52 : 0.89,
    metalness: metal ? 0.67 : glass ? 0.24 : 0,
    envMapIntensity: metal || glass ? 1.3 : 0.23,
    side: THREE.DoubleSide,
  });
  material.name = finish;
  if (finish === 'ashlar' || finish === 'oak' || finish === 'floor') {
    const tile = tiles[finish];
    // Keep a usable base finish while the maps decode or if a file fails.
    const gain = new THREE.Color().fromArray([...tile.gain]);
    material.color.setHex(finish === 'ashlar' ? 0x887e83 : 0x75442c);
    material.normalScale.setScalar(tile.relief);
    let disposed = false;
    material.addEventListener('dispose', () => { disposed = true; });
    for (const kind of ['color', 'normal'] as const) {
      const url = '/textures/lair/' + tile.file + '-' + kind + '.jpg';
      loader.load(url, texture => {
        if (disposed) { texture.dispose(); return; }
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        texture.anisotropy = 4;
        if (kind === 'color') {
          texture.colorSpace = THREE.SRGBColorSpace;
          material.map = texture;
          material.color.copy(gain);
        } else material.normalMap = texture;
        material.needsUpdate = true;
      }, undefined, () => console.warn('Could not load study texture', url));
    }
  } else if (finish === 'leather' || finish === 'velvet') {
    const random = seededRandom(3581);
    const grain = canvasMap(128, ctx => {
      const pixels = ctx.createImageData(128, 128);
      for (let i = 0; i < pixels.data.length; i += 4) {
        const v = 199 + random() * 55;
        pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = v;
        pixels.data[i + 3] = 255;
      }
      ctx.putImageData(pixels, 0, 0);
    });
    grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
    material.map = grain;
    material.bumpMap = grain;
    material.bumpScale = 0.00045;
  }
  return material;
}

// All geometry is consumed. Local planar UVs stay aligned with each board
// even in the return bays. Continuous stone joints use room coordinates.
export class StaticSurfaces {
  private readonly buckets = new Map<Finish, THREE.BufferGeometry[]>();

  add(geo: THREE.BufferGeometry, finish: Finish, tint: number, transform: THREE.Matrix4) {
    const positions = geo.getAttribute('position');
    if (!geo.index) geo.setIndex(Array.from({ length: positions.count }, (_, i) => i));
    if (!geo.hasAttribute('normal')) geo.computeVertexNormals();
    const normals = geo.getAttribute('normal');
    const colors = new Float32Array(positions.count * 3);
    const uv = new Float32Array(positions.count * 2);
    const color = new THREE.Color(tint);
    const wood = finish === 'oak';
    const scale = finish === 'ashlar' || finish === 'floor' || wood ? 1 / tiles[finish].metres : 4;
    const origin = transform.elements;
    let horizontal = false;
    if (wood) {
      geo.computeBoundingBox();
      const size = geo.boundingBox!.getSize(new THREE.Vector3());
      horizontal = Math.max(size.x, size.z) > size.y;
    } else geo.applyMatrix4(transform);
    for (let i = 0; i < positions.count; i++) {
      color.toArray(colors, i * 3);
      const top = Math.abs(normals.getY(i)) > 0.7;
      const side = Math.abs(normals.getX(i)) > 0.7;
      const u = (side ? positions.getZ(i) : positions.getX(i)) + (wood ? origin[12] : 0);
      const v = (top ? -positions.getZ(i) : positions.getY(i)) + (wood ? origin[13] : 0);
      uv[2 * i] = (horizontal ? -v : u) * scale;
      uv[2 * i + 1] = (horizontal ? u : v) * scale;
    }
    if (wood) geo.applyMatrix4(transform);
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    if (!this.buckets.has(finish)) this.buckets.set(finish, []);
    this.buckets.get(finish)!.push(geo);
  }

  mount(parent: THREE.Object3D, manager?: THREE.LoadingManager) {
    const loader = new THREE.TextureLoader(manager);
    for (const [finish, parts] of this.buckets) {
      const geometry = mergeGeometries(parts);
      parts.forEach(part => part.dispose());
      if (!geometry) throw new Error('Could not merge ' + finish);
      const mesh = new THREE.Mesh(geometry, makeFinish(finish, loader));
      mesh.name = finish;
      mesh.castShadow = finish !== 'floor';
      mesh.receiveShadow = true;
      parent.add(mesh);
    }
    this.buckets.clear();
  }
}
