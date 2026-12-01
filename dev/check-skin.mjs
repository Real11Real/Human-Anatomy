// Reports vertices of each part lying outside (or too close to) the skin surface.
import fs from 'node:fs';
import path from 'node:path';
import { skinSDF } from '../scripts/parts/body.mjs';
const sdf = skinSDF();
const CACHE = '.cache/anatomy';
const mods = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(CACHE).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
const margin = 0.0015;
for (const mod of mods) {
  if (mod === 'skin') continue;
  const header = JSON.parse(fs.readFileSync(path.join(CACHE, mod + '.json')));
  const bin = fs.readFileSync(path.join(CACHE, mod + '.bin'));
  for (const h of header) {
    if (h.mat === 'skin') continue;
    const p = new Float32Array(bin.buffer.slice(bin.byteOffset + h.p.o, bin.byteOffset + h.p.o + h.p.n * 4));
    let bad = 0, worst = -1, wp = null;
    const n = p.length / 3;
    const step = Math.max(1, Math.floor(n / 4000));
    let tested = 0;
    for (let i = 0; i < n; i += step) {
      const d = sdf(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
      tested++;
      if (d > -margin) { bad++; if (d > worst) { worst = d; wp = [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]; } }
    }
    if (bad) console.log(`${mod}/${h.name}: ${bad}/${tested} near/outside skin, worst +${(worst * 1000).toFixed(1)}mm at ${wp.map((v) => v.toFixed(3)).join(',')}`);
  }
}
console.log('check done');
