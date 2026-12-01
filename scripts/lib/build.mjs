import { polygonize } from './surfacenets.mjs';
import { simplify } from './mesh.mjs';

// Polygonize an SDF inside bounds and optionally simplify.
export function sdfMesh(sdf, bmin, bmax, h, opts = {}) {
  const m = polygonize(sdf, bmin, bmax, h, opts);
  if (m.indices.length === 0) throw new Error(`empty mesh (${opts.label || 'sdf'})`);
  if (opts.log) console.log(`    ${opts.label || 'mesh'}: grid ${m.stats.grid.join('x')} eval ${(100 * m.stats.evaluated / m.stats.total).toFixed(0)}% -> ${m.stats.triangles} tris`);
  const cur = m.indices.length / 3;
  const ratio = opts.tris ? Math.min(1, opts.tris / cur) : opts.simplify ?? 1;
  return ratio < 1 ? simplify(m, ratio, opts.maxError ?? 0.0015) : m;
}

// Axis-aligned bounds around a point cloud with margin
export function boundsOf(points, margin) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const p of points) for (let i = 0; i < 3; i++) {
    if (p[i] < min[i]) min[i] = p[i];
    if (p[i] > max[i]) max[i] = p[i];
  }
  for (let i = 0; i < 3; i++) { min[i] -= margin; max[i] += margin; }
  return { min, max };
}
