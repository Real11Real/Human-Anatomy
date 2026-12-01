// Digestive system: tongue, pharynx+esophagus, stomach, liver, gallbladder (+bile ducts),
// pancreas, small intestine (duodenum, jejunum, ileum), large intestine (+rectum), appendix.
import { sphere, ellipsoid, capsule, roundCone, sunion, union, smin, smax, chain, norm, sub, add, scale, plane, basisFromY } from '../lib/sdf.mjs';
import { createNoise3D, mulberry32 } from '../lib/noise.mjs';
import { sdfMesh } from '../lib/build.mjs';
import { merge, tube } from '../lib/mesh.mjs';
import { dome, domeL, domeR } from './respiratory.mjs';

const out = [];
const addMesh = (part, name, mat, geo) => out.push({ part, name, mat, geo });
const noise = createNoise3D(3);

export const KIDNEY_R = { c: [-0.066, 1.072, -0.046], r: [0.026, 0.053, 0.019] };
export const KIDNEY_L = { c: [0.066, 1.09, -0.046], r: [0.026, 0.053, 0.019] };
const kidneyBlob = (K) => ellipsoid(K.c, [K.r[0] + 0.004, K.r[1] + 0.004, K.r[2] + 0.004]);

export function stomachSDF() {
  const C = [
    [[0.032, 1.165, 0.008], 0.014], [[0.058, 1.175, -0.002], 0.034], [[0.078, 1.14, 0.015], 0.036], [[0.082, 1.105, 0.035], 0.033],
    [[0.066, 1.075, 0.048], 0.029], [[0.036, 1.062, 0.054], 0.024], [[0.008, 1.066, 0.053], 0.0185], [[-0.016, 1.077, 0.049], 0.013], [[-0.026, 1.082, 0.046], 0.0098],
  ];
  const segs = [];
  for (let i = 0; i < C.length - 1; i++) segs.push(roundCone(C[i][0], C[i + 1][0], C[i][1], C[i + 1][1]));
  const base = sunion(0.012, ...segs);
  return (x, y, z) => smax(base(x, y, z), domeL(x, y, z) + 0.005, 0.01);
}

function buildStomach() {
  const f = stomachSDF();
  addMesh('stomach', 'stomach', 'stomach', sdfMesh(f, [-0.045, 1.02, -0.045], [0.125, 1.215, 0.09], 0.0014, { tris: 9000, maxError: 0.0005, label: 'stomach' }));
}

function buildEsophagus() {
  const ph = tube([[0, 1.588, -0.003], [0, 1.55, 0.0], [0, 1.51, 0.004], [0, 1.47, 0.006]], (t) => 0.0125 - t * 0.0045, { radial: 14, segLen: 0.003, up: [0, 0, 1], ellipse: [0.6, 1.3], caps: 'round' });
  const es = tube([[0, 1.47, 0.006], [0.0, 1.42, -0.002], [0.0, 1.36, -0.016], [0.001, 1.3, -0.024], [0.004, 1.24, -0.024], [0.012, 1.2, -0.016], [0.022, 1.18, -0.006], [0.033, 1.166, 0.006]], 0.0074, { radial: 12, segLen: 0.003, up: [0, 0, 1], ellipse: [0.75, 1.1], caps: 'round' });
  addMesh('esophagus', 'esophagus', 'esophagus', merge([ph, es]));
}

export function liverSDF() {
  const base = sunion(
    0.03,
    ellipsoid([-0.055, 1.135, 0.0], [0.068, 0.065, 0.072]),
    ellipsoid([0.02, 1.155, 0.028], [0.06, 0.03, 0.046]),
    ellipsoid([-0.02, 1.15, 0.01], [0.05, 0.05, 0.055]),
  );
  const cut = plane([-0.12, 1.06, 0.06], [0.42, -1, -0.5]);
  const stomach = stomachSDF();
  const ivc = capsule([-0.022, 1.1, 0.0], [-0.026, 1.215, 0.004], 0.0115);
  const kid = kidneyBlob(KIDNEY_R);
  const gbF = roundCone([-0.06, 1.08, 0.062], [-0.043, 1.11, 0.03], 0.0145, 0.0075);
  return (x, y, z) => {
    let d = base(x, y, z);
    d = smax(d, dome(x, y, z) + 0.004, 0.012);
    d = smax(d, cut(x, y, z), 0.006);
    d = smax(d, -(stomach(x, y, z) - 0.003), 0.01);
    d = smax(d, -ivc(x, y, z), 0.006);
    d = smax(d, -kid(x, y, z), 0.01);
    d = smax(d, -(gbF(x, y, z) - 0.001), 0.006);
    if (d < 0.004) d += 0.0007 * noise(x * 90, y * 90, z * 90);
    return d;
  };
}

function buildLiverGB() {
  addMesh('liver', 'liver', 'liver', sdfMesh(liverSDF(), [-0.13, 1.04, -0.08], [0.09, 1.22, 0.085], 0.0018, { tris: 12000, maxError: 0.0008, safety: 2, label: 'liver' }));
  const gb = roundCone([-0.06, 1.08, 0.062], [-0.043, 1.11, 0.03], 0.014, 0.007);
  addMesh('gallbladder', 'gallbladder', 'gall', sdfMesh(gb, [-0.085, 1.055, 0.015], [-0.025, 1.125, 0.085], 0.0008, { tris: 2500, maxError: 0.0004 }));
  // bile ducts: cystic + common hepatic -> common bile duct -> duodenum
  const ducts = merge([
    tube([[-0.043, 1.112, 0.028], [-0.036, 1.112, 0.022], [-0.031, 1.104, 0.018]], 0.0018, { radial: 6, segLen: 0.002 }),
    tube([[-0.03, 1.13, 0.02], [-0.031, 1.104, 0.018], [-0.034, 1.08, 0.016], [-0.04, 1.062, 0.018], [-0.046, 1.05, 0.02]], 0.0022, { radial: 6, segLen: 0.002 }),
  ]);
  addMesh('gallbladder', 'bile-ducts', 'bile', ducts);
}

function buildPancreas() {
  const base = sunion(
    0.01,
    chain([[-0.032, 1.037, 0.014], [-0.005, 1.05, 0.017], [0.03, 1.065, 0.006], [0.07, 1.088, -0.012], [0.09, 1.1, -0.026]], [0.016, 0.011, 0.0105, 0.0088, 0.0065], 0.008),
    ellipsoid([-0.024, 1.026, 0.008], [0.011, 0.008, 0.009]),
  );
  const f = (x, y, z) => {
    let d = base(x, y, z);
    if (d < 0.004) d += 0.0011 * Math.abs(noise(x * 260, y * 260, z * 260)) - 0.0004;
    return d;
  };
  addMesh('pancreas', 'pancreas', 'pancreas', sdfMesh(f, [-0.055, 1.01, -0.04], [0.105, 1.115, 0.036], 0.0009, { tris: 7000, maxError: 0.0004, safety: 2.5, label: 'pancreas' }));
}

function smallIntestinePath() {
  // duodenum (C-loop around the head of pancreas)
  const duo = [[-0.026, 1.082, 0.046], [-0.04, 1.078, 0.036], [-0.052, 1.06, 0.024], [-0.054, 1.035, 0.018], [-0.046, 1.012, 0.022], [-0.02, 1.003, 0.026], [0.01, 1.005, 0.026], [0.03, 1.018, 0.022], [0.038, 1.035, 0.02]];
  // jejunum + ileum: self-avoiding random walk with momentum inside an ellipsoidal region
  const rand = mulberry32(17);
  const C = [0.002, 0.958, 0.036], R = [0.07, 0.05, 0.04];
  const target = [-0.07, 0.93, 0.038];
  const step = 0.0055;
  const pts = [[0.046, 1.03, 0.016], [0.05, 1.018, 0.016]];
  let dir = norm([0.1, -1, 0.2]);
  const cell = 0.02;
  const grid = new Map();
  const key = (p) => `${Math.floor(p[0] / cell)},${Math.floor(p[1] / cell)},${Math.floor(p[2] / cell)}`;
  const insert = (p, i) => {
    const k = key(p);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(i);
  };
  pts.forEach((p, i) => insert(p, i));
  const N = 560;
  for (let i = pts.length; i < N; i++) {
    const p = pts[i - 1];
    // wander
    const wn = [rand() - 0.5, rand() - 0.5, rand() - 0.5];
    let d = add(dir, scale(wn, 0.55));
    // boundary steering
    const q = [(p[0] - C[0]) / R[0], (p[1] - C[1]) / R[1], (p[2] - C[2]) / R[2]];
    const ql = Math.hypot(...q);
    if (ql > 0.75) d = add(d, scale(norm([-q[0] / R[0], -q[1] / R[1], -q[2] / R[2]]), (ql - 0.75) * 6));
    // repulsion from older segments
    const [cx, cy, cz] = [Math.floor(p[0] / cell), Math.floor(p[1] / cell), Math.floor(p[2] / cell)];
    let rep = [0, 0, 0];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
      const list = grid.get(`${cx + a},${cy + b},${cz + c}`);
      if (!list) continue;
      for (const j of list) {
        if (j > i - 12) continue;
        const v = sub(p, pts[j]);
        const l = Math.hypot(...v);
        if (l < 0.026 && l > 1e-6) rep = add(rep, scale(v, (0.026 - l) / (l * 0.026)));
      }
    }
    d = add(d, scale(rep, 1.6));
    // attraction to the ileocecal junction near the end
    const prog = i / N;
    if (prog > 0.82) d = add(d, scale(norm(sub(target, p)), (prog - 0.82) * 14));
    dir = norm(add(scale(dir, 0.72), scale(norm(d), 0.28)));
    const np = add(p, scale(dir, step));
    pts.push(np);
    insert(np, i);
  }
  pts.push([-0.078, 0.932, 0.036]);
  return { duo, path: [duo[duo.length - 2], duo[duo.length - 1], ...pts] };
}

function buildIntestines() {
  const { duo, path } = smallIntestinePath();
  const d = tube(duo, 0.0105, { radial: 12, segLen: 0.004, caps: 'round' });
  const si = tube(path, 0.0098, { radial: 12, segLen: 0.0035, caps: 'round', curveType: 'catmullrom' });
  addMesh('small-intestine', 'small-intestine', 'intestine', merge([d, si]));

  const colonPts = [
    [-0.088, 0.913, 0.03], [-0.091, 0.935, 0.032], [-0.098, 0.98, 0.026], [-0.1, 1.035, 0.022], [-0.092, 1.066, 0.036],
    [-0.06, 1.046, 0.058], [-0.02, 1.02, 0.066], [0.02, 1.016, 0.068], [0.058, 1.026, 0.066], [0.086, 1.056, 0.046],
    [0.1, 1.09, 0.016], [0.105, 1.06, 0.0], [0.104, 0.98, 0.002], [0.1, 0.932, 0.008], [0.08, 0.914, 0.0],
    [0.05, 0.924, -0.02], [0.025, 0.928, -0.034], [0.008, 0.914, -0.042], [0.0, 0.896, -0.044], [0.0, 0.874, -0.048],
    [0.0, 0.852, -0.046], [0.0, 0.832, -0.038], [0.0, 0.818, -0.03],
  ];
  // cumulative arc for haustra
  const n = colonPts.length;
  const rad = (t) => {
    const i = t * (n - 1);
    let r;
    if (i < 2) r = 0.024;
    else if (i < 5) r = 0.022 - (i - 2) * 0.0005;
    else if (i < 11) r = 0.019;
    else if (i < 14) r = 0.016;
    else if (i < 18) r = 0.0148;
    else if (i < 20) r = 0.0172;
    else r = 0.0172 - (i - 20) * 0.0035;
    return r;
  };
  const col = tube(colonPts, (t, th) => {
    const i = t * (n - 1);
    const base = rad(t);
    if (i > 18.5) return base;
    const haustra = 1 + 0.12 * Math.pow(Math.abs(Math.sin(t * Math.PI * 38)), 0.6);
    const taenia = 1 - 0.07 * Math.pow(Math.max(0, Math.cos(3 * th)), 10);
    return base * haustra * taenia;
  }, { radial: 18, segLen: 0.0025, caps: 'round' });
  addMesh('large-intestine', 'colon', 'colon', col);
  const app = tube([[-0.086, 0.912, 0.024], [-0.077, 0.897, 0.03], [-0.064, 0.889, 0.036], [-0.053, 0.894, 0.031]], 0.0034, { radial: 10, segLen: 0.002, caps: 'round' });
  addMesh('appendix', 'appendix', 'colon', app);
}

function buildTongue() {
  const base = sunion(
    0.012,
    ellipsoid([0, 1.553, 0.042], [0.019, 0.0085, 0.03]),
    ellipsoid([0, 1.539, 0.018], [0.017, 0.012, 0.018]),
  );
  const groove = capsule([0, 1.5625, 0.068], [0, 1.5615, 0.024], 0.0016);
  const f = (x, y, z) => {
    let d = smax(base(x, y, z), -groove(x, y, z), 0.002);
    if (d < 0.002 && y > 1.553) d += 0.00025 * noise(x * 1100, y * 1100, z * 1100);
    return d;
  };
  addMesh('tongue', 'tongue', 'tongue', sdfMesh(f, [-0.025, 1.522, -0.003], [0.025, 1.566, 0.076], 0.0005, { tris: 6000, maxError: 0.0002, safety: 2, label: 'tongue' }));
}

export async function build() {
  out.length = 0;
  buildTongue();
  buildEsophagus();
  buildStomach();
  buildLiverGB();
  buildPancreas();
  buildIntestines();
  return out;
}
