import fs from 'fs';

const buf = fs.readFileSync('public/models/tv_1987.glb');
const chunkLength = buf.readUInt32LE(12);
const gltf = JSON.parse(buf.toString('utf8', 20, 20 + chunkLength));
const binOffset = 20 + chunkLength + 8;

const posAcc = gltf.accessors[0];
const posBuffView = gltf.bufferViews[posAcc.bufferView];
const posOffset = binOffset + (posBuffView.byteOffset || 0);

const uvAcc = gltf.accessors[1];
const uvBuffView = gltf.bufferViews[uvAcc.bufferView];
const uvOffset = binOffset + (uvBuffView.byteOffset || 0);

// In tv_1987_texture.jpeg, where is the pale green/grey screen?
// Looking at the front view: the screen vertices have X roughly between -0.8 and +0.2, Y between -0.4 and +0.5, and Z > 0.15
let screenVerts = [];
for (let i = 0; i < posAcc.count; i++) {
  const x = buf.readFloatLE(posOffset + i * 12);
  const y = buf.readFloatLE(posOffset + i * 12 + 4);
  const z = buf.readFloatLE(posOffset + i * 12 + 8);
  if (x >= -0.85 && x <= 0.25 && y >= -0.45 && y <= 0.48 && z > 0.18) {
    screenVerts.push({ x, y, z, i });
  }
}

console.log('Screen candidate vertices count:', screenVerts.length);
let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
for (const v of screenVerts) {
  if (v.x < minX) minX = v.x;
  if (v.x > maxX) maxX = v.x;
  if (v.y < minY) minY = v.y;
  if (v.y > maxY) maxY = v.y;
  if (v.z < minZ) minZ = v.z;
  if (v.z > maxZ) maxZ = v.z;
}
console.log('Screen Bounds:');
console.log('X:', minX.toFixed(3), 'to', maxX.toFixed(3), 'Width:', (maxX - minX).toFixed(3), 'Center X:', ((minX + maxX)/2).toFixed(3));
console.log('Y:', minY.toFixed(3), 'to', maxY.toFixed(3), 'Height:', (maxY - minY).toFixed(3), 'Center Y:', ((minY + maxY)/2).toFixed(3));
console.log('Z:', minZ.toFixed(3), 'to', maxZ.toFixed(3), 'Depth:', (maxZ - minZ).toFixed(3), 'Center Z:', ((minZ + maxZ)/2).toFixed(3));
