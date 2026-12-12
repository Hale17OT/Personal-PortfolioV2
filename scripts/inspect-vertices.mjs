import fs from 'fs';

const buf = fs.readFileSync('public/models/tv_1987.glb');
const chunkLength = buf.readUInt32LE(12);
const gltf = JSON.parse(buf.toString('utf8', 20, 20 + chunkLength));

const binOffset = 20 + chunkLength + 8; // skip chunk header
console.log('Accessors count:', gltf.accessors.length);

// Accessor 0 is POSITION (VEC3, FLOAT = 12 bytes per vertex)
const posAcc = gltf.accessors[0];
const posBuffView = gltf.bufferViews[posAcc.bufferView];
const posOffset = binOffset + (posBuffView.byteOffset || 0);

console.log('Vertex count:', posAcc.count);
console.log('Position min:', posAcc.min);
console.log('Position max:', posAcc.max);

// Let's find vertices with highest Z (the front of the TV)
let maxZ = -Infinity;
let minZ = Infinity;
for (let i = 0; i < posAcc.count; i++) {
  const z = buf.readFloatLE(posOffset + i * 12 + 8);
  if (z > maxZ) maxZ = z;
  if (z < minZ) minZ = z;
}
console.log('Z range:', minZ, 'to', maxZ);
