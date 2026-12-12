import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import fs from 'fs';

const buf = fs.readFileSync('public/models/tv_1987.glb');
const arrayBuffer = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);

const loader = new GLTFLoader();
loader.parse(arrayBuffer, '', (gltf) => {
  console.log('GLTF loaded successfully!');
  const scene = gltf.scene;
  console.log('Scene children count:', scene.children.length);
  scene.traverse((child) => {
    console.log('Child:', child.type, child.name);
    if (child.isMesh) {
      console.log('Mesh geometry vertices:', child.geometry.attributes.position.count);
      console.log('Mesh material:', child.material.type, child.material.name);
      const box = new THREE.Box3().setFromObject(child);
      console.log('Bounding Box min:', box.min, 'max:', box.max);
      const size = box.getSize(new THREE.Vector3());
      console.log('Size:', size);
    }
  });
}, (err) => {
  console.error('Parse error:', err);
});
