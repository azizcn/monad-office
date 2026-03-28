/**
 * Quick GLB inspector: reads the JSON chunk and prints animation names.
 */
const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'frontend', 'public', 'character.glb');
const buf = fs.readFileSync(filePath);

// GLB header: magic(4) + version(4) + length(4) = 12 bytes
// Chunk 0: chunkLength(4) + chunkType(4) + chunkData
const chunkLength = buf.readUInt32LE(12);
const chunkType   = buf.readUInt32LE(16);  // 0x4E4F534A = "JSON"

if (chunkType !== 0x4E4F534A) {
  console.error('First chunk is not JSON!', chunkType.toString(16));
  process.exit(1);
}

const jsonStr = buf.slice(20, 20 + chunkLength).toString('utf8');
const gltf    = JSON.parse(jsonStr);

const anims = (gltf.animations || []).map(a => a.name);
const skins = (gltf.skins    || []).map(s => s.name);
const nodes = (gltf.nodes    || []).map(n => n.name).slice(0, 20);

console.log('=== ANIMATIONS ===');
console.log(JSON.stringify(anims, null, 2));
console.log('\n=== SKINS ===');
console.log(JSON.stringify(skins, null, 2));
console.log('\n=== TOP NODES (first 20) ===');
console.log(JSON.stringify(nodes, null, 2));
