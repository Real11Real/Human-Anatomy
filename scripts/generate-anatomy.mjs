// Generates public/models/anatomy.glb — a fully procedural human anatomy model.
// Usage: node scripts/generate-anatomy.mjs [--only=skeleton,heart] [--no-cache]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initMesh } from './lib/mesh.mjs';
import { writeGLB } from './lib/gltf.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'public/models/anatomy.glb');
const CACHE = path.join(ROOT, '.cache/anatomy');

const MODULES = ['skin', 'skeleton', 'muscles', 'nervous', 'circulatory', 'respiratory', 'digestive', 'urinary', 'endocrine', 'senses'];

const args = process.argv.slice(2);
const onlyArg = args.find((a) => a.startsWith('--only='));
const only = onlyArg ? onlyArg.slice(7).split(',') : null;
const noCache = args.includes('--no-cache');

function saveCache(name, meshes) {
  fs.mkdirSync(CACHE, { recursive: true });
  const header = [];
  const chunks = [];
  let offset = 0;
  const push = (arr) => {
    const buf = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength);
    chunks.push(buf);
    const o = offset;
    offset += buf.length;
    return { o, n: arr.length, t: arr.constructor.name };
  };
  for (const m of meshes) {
    const h = { part: m.part, name: m.name, mat: m.mat, p: push(m.geo.positions), nr: push(m.geo.normals), i: push(m.geo.indices) };
    if (m.geo.attrs) {
      h.attrs = {};
      for (const [k, a] of Object.entries(m.geo.attrs)) h.attrs[k] = { size: a.size, d: push(a.array) };
    }
    header.push(h);
  }
  fs.writeFileSync(path.join(CACHE, name + '.json'), JSON.stringify(header));
  fs.writeFileSync(path.join(CACHE, name + '.bin'), Buffer.concat(chunks));
}

function loadCache(name) {
  const hf = path.join(CACHE, name + '.json');
  if (!fs.existsSync(hf)) return null;
  const header = JSON.parse(fs.readFileSync(hf, 'utf8'));
  const bin = fs.readFileSync(path.join(CACHE, name + '.bin'));
  const view = (d) => {
    const Ctor = { Float32Array, Uint32Array, Uint16Array }[d.t];
    const bytes = bin.subarray(d.o, d.o + d.n * Ctor.BYTES_PER_ELEMENT);
    const copy = new Uint8Array(bytes.length);
    copy.set(bytes);
    return new Ctor(copy.buffer);
  };
  return header.map((h) => {
    const geo = { positions: view(h.p), normals: view(h.nr), indices: view(h.i) };
    if (h.attrs) {
      geo.attrs = {};
      for (const [k, a] of Object.entries(h.attrs)) geo.attrs[k] = { size: a.size, array: view(a.d) };
    }
    return { part: h.part, name: h.name, mat: h.mat, geo };
  });
}

async function main() {
  await initMesh();
  const all = [];
  const t0 = Date.now();
  for (const name of MODULES) {
    const file = path.join(__dirname, 'parts', name + '.mjs');
    if (!fs.existsSync(file)) continue;
    let meshes = null;
    const forced = noCache || (only && only.includes(name));
    if (!forced) meshes = loadCache(name);
    if (!meshes) {
      const t = Date.now();
      const mod = await import(file);
      meshes = await mod.build();
      saveCache(name, meshes);
      console.log(`  built ${name.padEnd(12)} ${meshes.length} meshes in ${((Date.now() - t) / 1000).toFixed(1)}s`);
    } else {
      console.log(`  cached ${name.padEnd(11)} ${meshes.length} meshes`);
    }
    all.push(...meshes);
  }
  let tris = 0, verts = 0;
  const parts = new Map();
  for (const m of all) {
    tris += m.geo.indices.length / 3;
    verts += m.geo.positions.length / 3;
    parts.set(m.part, (parts.get(m.part) || 0) + m.geo.indices.length / 3);
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  await writeGLB(all, OUT);
  const size = fs.statSync(OUT).size;
  console.log(`\n${all.length} meshes, ${parts.size} parts, ${verts.toLocaleString()} vertices, ${tris.toLocaleString()} triangles`);
  console.log(`wrote ${path.relative(ROOT, OUT)} (${(size / 1024 / 1024).toFixed(2)} MB) in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  if (args.includes('--stats')) {
    for (const [p, t] of [...parts.entries()].sort((a, b) => b[1] - a[1])) console.log(`   ${p.padEnd(22)} ${t.toLocaleString()} tris`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
