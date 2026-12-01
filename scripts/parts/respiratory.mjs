// Respiratory system: larynx (+hyoid), trachea & bronchial tree, lungs with fissures, diaphragm.
import { sphere, ellipsoid, capsule, torus, triangle, sunion, union, smin, smax, chain, norm, sub, add, scale, cross, dot, smoothstep, basisFromY } from '../lib/sdf.mjs';
import { mulberry32 } from '../lib/noise.mjs';
import { sdfMesh } from '../lib/build.mjs';
import { merge, mirrorX, tube } from '../lib/mesh.mjs';
import { heartSDF } from './circulatory.mjs';

const out = [];
const addMesh = (part, name, mat, geo) => out.push({ part, name, mat, geo });

export const domeR = ellipsoid([-0.045, 1.07, 0.0], [0.11, 0.14, 0.11]);
export const domeL = ellipsoid([0.045, 1.055, 0.0], [0.11, 0.14, 0.11]);
export const dome = (x, y, z) => smin(domeR(x, y, z), domeL(x, y, z), 0.03);

const HILUM_R = [-0.033, 1.306, -0.003];
const HILUM_L = [0.043, 1.311, -0.008];

export function lungSDF(side) {
  const cx = side * 0.066, cy = 1.285, cz = -0.006;
  const rx = 0.056, ry = 0.162, rz = 0.075;
  const heart = heartSDF();
  const aortaArch = chain([[0.004, 1.3, 0.032], [0.012, 1.357, 0.018], [0.025, 1.345, -0.017], [0.024, 1.25, -0.03], [0.02, 1.15, -0.025]], [0.016, 0.016, 0.016, 0.015, 0.014], 0.004);
  const medi = capsule([0, 1.47, 0.012], [0, 1.3, -0.002], 0.019);
  const spine = capsule([0, 1.46, -0.045], [0, 1.1, -0.04], 0.026);
  const nObl = norm([0, 0.585, 0.81]);
  const P0 = [0, 1.37, -0.07];
  return (x, y, z) => {
    const t = smoothstep(1.32, 1.45, y);
    const sx = 1 - 0.32 * t, sz = 1 - 0.26 * t;
    const px = (x - cx) / (rx * sx), py = (y - cy) / ry, pz = (z - cz) / (rz * sz);
    const k0 = Math.sqrt(px * px + py * py + pz * pz);
    let d = (k0 - 1) * Math.min(rx * sx, ry, rz * sz);
    d = smax(d, side > 0 ? 0.017 - x : x + 0.017, 0.012);
    d = smax(d, -(heart(x, y, z) - 0.005), 0.012);
    d = smax(d, -(dome(x, y, z) - 0.004), 0.014);
    d = smax(d, -(medi(x, y, z) - 0.002), 0.01);
    d = smax(d, -(spine(x, y, z)), 0.012);
    if (side > 0) d = smax(d, -(aortaArch(x, y, z) - 0.002), 0.01);
    // fissures (lobes)
    const o = (y - P0[1]) * nObl[1] + (z - P0[2]) * nObl[2];
    d = Math.max(d, 0.0014 - Math.abs(o));
    if (side < 0 && o > 0) d = Math.max(d, 0.0013 - Math.abs(y - 1.296));
    return d;
  };
}

function buildLungs() {
  for (const side of [-1, 1]) {
    const f = lungSDF(side);
    const bmin = side < 0 ? [-0.13, 1.1, -0.095] : [0.0, 1.1, -0.095];
    const bmax = side < 0 ? [0.0, 1.46, 0.085] : [0.13, 1.46, 0.085];
    addMesh('lungs', side < 0 ? 'lung-R' : 'lung-L', 'lung', sdfMesh(f, bmin, bmax, 0.0018, { tris: 16000, maxError: 0.0008, label: 'lung' }));
  }
}

function rotateAround(v, axis, ang) {
  const c = Math.cos(ang), s = Math.sin(ang);
  const k = norm(axis);
  const kv = cross(k, v);
  const kd = dot(k, v);
  return [v[0] * c + kv[0] * s + k[0] * kd * (1 - c), v[1] * c + kv[1] * s + k[1] * kd * (1 - c), v[2] * c + kv[2] * s + k[2] * kd * (1 - c)];
}

function buildAirways() {
  // trachea with C-shaped cartilage rings (posterior wall flat)
  const trachea = [[0, 1.456, 0.026], [0, 1.42, 0.022], [0, 1.38, 0.014], [0, 1.35, 0.007], [0, 1.338, 0.004]];
  const tr = tube(trachea, (t, th) => {
    const front = Math.cos(th) > -0.55 ? 1 : 0.0;
    const ring = Math.pow(Math.abs(Math.sin(t * Math.PI * 18)), 3);
    return 0.0092 + 0.0008 * ring * front - (front ? 0 : 0.0012);
  }, { radial: 20, segLen: 0.0012, up: [0, 0, 1], caps: 'none' });
  const parts = [tr];
  const rand = mulberry32(42);
  const lungs = { '-1': lungSDF(-1), '1': lungSDF(1) };
  const mainR = [[0, 1.338, 0.004], [-0.016, 1.325, 0.002], HILUM_R];
  const mainL = [[0, 1.338, 0.004], [0.02, 1.329, 0.0], HILUM_L];
  parts.push(tube(mainR, 0.0072, { radial: 14, segLen: 0.002, caps: 'round' }));
  parts.push(tube(mainL, 0.0064, { radial: 14, segLen: 0.002, caps: 'round' }));
  const branch = (start, dir, r, len, depth, side) => {
    const f = lungs[String(side)];
    let L = len;
    let end = add(start, scale(dir, L));
    for (let i = 0; i < 8 && f(...end) > -r * 1.2; i++) {
      L *= 0.8;
      end = add(start, scale(dir, L));
    }
    const mid = add(add(start, scale(dir, L * 0.5)), [(rand() - 0.5) * L * 0.15, (rand() - 0.5) * L * 0.15, (rand() - 0.5) * L * 0.15]);
    parts.push(tube([start, mid, end], (t) => r * (1 - 0.18 * t), { radial: depth > 1 ? 10 : 7, segLen: Math.max(0.0015, r), caps: 'round', capSegments: 1 }));
    if (depth === 0) return;
    const perp = norm(cross(dir, [rand() - 0.5, rand() - 0.5, rand() - 0.5]));
    const spread = 0.42 + rand() * 0.2;
    for (const sgn of [1, -1]) {
      const axis = rotateAround(perp, dir, rand() * 0.6);
      const nd = norm(rotateAround(dir, axis, sgn * spread));
      branch(end, nd, r * 0.74, len * 0.74, depth - 1, side);
    }
  };
  const lobes = [
    [HILUM_R, [-0.45, 0.88, 0.12], 0.0055, 0.038, -1],
    [HILUM_R, [-0.42, -0.35, 0.83], 0.0048, 0.034, -1],
    [HILUM_R, [-0.28, -0.88, -0.38], 0.0058, 0.045, -1],
    [HILUM_L, [0.38, 0.84, 0.3], 0.0052, 0.04, 1],
    [HILUM_L, [0.3, -0.9, -0.32], 0.0056, 0.046, 1],
  ];
  for (const [h, d, r, l, s] of lobes) branch(h, norm(d), r, l, 3, s);
  addMesh('trachea', 'airways', 'airway', merge(parts));
}

function buildLarynx() {
  const lam = union(
    triangle([0.0, 1.505, 0.046], [0.0, 1.478, 0.041], [0.019, 1.508, 0.02], 0.0016),
    triangle([0.0, 1.478, 0.041], [0.018, 1.475, 0.017], [0.019, 1.508, 0.02], 0.0016),
    capsule([0.019, 1.508, 0.02], [0.02, 1.521, 0.016], 0.0016),
    capsule([0.018, 1.475, 0.017], [0.017, 1.467, 0.016], 0.0016),
  );
  const thyroid = (x, y, z) => smax(lam(Math.abs(x), y, z), -(Math.hypot(x, y - 1.508, z - 0.047) - 0.004), 0.002);
  const cricoid = sunion(0.003, torus([0, 1.465, 0.028], 0.0118, 0.0024), ellipsoid([0, 1.471, 0.017], [0.0095, 0.0105, 0.0035]));
  const epi = ellipsoid([0, 1.524, 0.028], [0.0085, 0.014, 0.0017], basisFromY(norm([0, 1, -0.35])));
  const lar = union(thyroid, cricoid, epi);
  addMesh('larynx', 'larynx', 'cartilage', sdfMesh(lar, [-0.03, 1.455, 0.005], [0.03, 1.542, 0.055], 0.0006, { tris: 6000, maxError: 0.0003, label: 'larynx' }));
  const hy = tube([[-0.022, 1.525, 0.012], [-0.015, 1.523, 0.034], [0, 1.522, 0.041], [0.015, 1.523, 0.034], [0.022, 1.525, 0.012]], 0.0021, { radial: 8, segLen: 0.002 });
  addMesh('larynx', 'hyoid', 'bone', hy);
}

function buildDiaphragm() {
  const cage = (x, y, z) => {
    const q = Math.hypot(x / 0.124, (z + 0.004) / 0.088) - 1;
    return q * 0.088;
  };
  const tendonR = (x, y, z) => (Math.hypot(x / 0.05, (z - 0.004) / 0.042) - 1) * 0.042;
  const holes = union(
    capsule([0.02, 1.1, -0.004], [0.022, 1.25, -0.006], 0.0085),
    capsule([-0.025, 1.1, 0.004], [-0.027, 1.25, 0.005], 0.0108),
    capsule([0.012, 1.05, -0.033], [0.016, 1.2, -0.03], 0.0115),
  );
  const shell = (x, y, z) => {
    let d = Math.abs(dome(x, y, z)) - 0.0024;
    d = smax(d, cage(x, y, z), 0.004);
    d = smax(d, 1.1 - y - 0.12 * Math.max(0, z), 0.004);
    d = smax(d, -holes(x, y, z), 0.002);
    return d;
  };
  const muscle = (x, y, z) => Math.max(shell(x, y, z), -(tendonR(x, y, z) - 0.0006));
  const tendon = (x, y, z) => Math.max(shell(x, y, z), tendonR(x, y, z) + 0.0006);
  const b0 = [-0.135, 1.08, -0.1], b1 = [0.135, 1.225, 0.095];
  addMesh('diaphragm', 'diaphragm-muscle', 'diaphragm', sdfMesh(muscle, b0, b1, 0.0016, { tris: 9000, maxError: 0.0006, label: 'diaphragm' }));
  addMesh('diaphragm', 'central-tendon', 'tendon', sdfMesh(tendon, b0, b1, 0.0016, { tris: 2500, maxError: 0.0006, label: 'tendon' }));
}

export async function build() {
  out.length = 0;
  buildLarynx();
  buildAirways();
  buildLungs();
  buildDiaphragm();
  return out;
}
