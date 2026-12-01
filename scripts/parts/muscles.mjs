// Superficial skeletal muscles. Each muscle is a region of a thin "muscle shell" lying just
// beneath the skin. Neighbouring muscles partition the shell by normalised distance to their
// fibre axes, leaving narrow grooves between them. Per-vertex fibre directions and tendon
// weights are stored for the striation shader.
import { smax, smoothstep, norm, sub, add, scale } from '../lib/sdf.mjs';
import { polygonize } from '../lib/surfacenets.mjs';
import { simplify, mirrorX } from '../lib/mesh.mjs';
import { skinSDF } from './body.mjs';
import { arm, upperArmPt, forearmPt, leg, thighPt, shinPt, footPt } from './body.mjs';

const out = [];
const INSET = 0.004;

function defineMuscles() {
  const A = arm(1), L = leg(1);
  const K = L.K, An = L.A;
  const M = [];
  const add_ = (part, name, axes, R, depth, opts = {}) => M.push({ part, name, axes, R, depth, bulge: opts.bulge ?? 0.003, tendon: opts.tendon || null, tris: opts.tris || 3500, grooves: opts.grooves || null });
  // neck
  add_('sternocleidomastoid', 'scm', [[[0.056, 1.6, -0.022], [0.04, 1.53, 0.012], [0.016, 1.452, 0.056]]], 0.0135, 0.008, { tris: 1600 });
  // chest & shoulder
  const hIns = upperArmPt(A, 0.17, 0.0, 0.028);
  add_('pectoralis', 'pectoralis', [
    [hIns, [0.03, 1.44, 0.07]], [hIns, [0.012, 1.395, 0.09]], [hIns, [0.012, 1.33, 0.1]], [hIns, [0.016, 1.27, 0.098]], [hIns, [0.065, 1.238, 0.098]],
  ], 0.038, 0.012, { tris: 4500 });
  const dIns = upperArmPt(A, 0.42, 0.014, 0.0);
  add_('deltoid', 'deltoid', [[[0.125, 1.452, 0.035], dIns], [[0.19, 1.458, -0.004], dIns], [[0.15, 1.44, -0.06], dIns]], 0.036, 0.014, { tris: 3500 });
  // arm
  add_('biceps', 'biceps', [[upperArmPt(A, 0.14, 0.0, 0.024), upperArmPt(A, 0.55, 0.0, 0.03), upperArmPt(A, 0.92, 0.0, 0.022), forearmPt(A, 0.12, 0.004, 0.016)]], 0.025, 0.014, { tendon: { from: 0.84, to: 1.01 }, tris: 2800 });
  add_('triceps', 'triceps', [[upperArmPt(A, 0.08, -0.004, -0.026), upperArmPt(A, 0.5, 0.0, -0.032), upperArmPt(A, 0.95, 0.0, -0.025), forearmPt(A, -0.02, 0.0, -0.02)]], 0.03, 0.016, { tendon: { from: 0.8, to: 1.01 }, tris: 3000 });
  add_('forearm-muscles', 'forearm-flexors', [[forearmPt(A, -0.02, -0.022, 0.006), forearmPt(A, 0.4, -0.008, 0.014), forearmPt(A, 0.96, 0.0, 0.011)]], 0.025, 0.012, { tendon: { from: 0.62, to: 1.01 }, tris: 2600 });
  add_('forearm-muscles', 'forearm-extensors', [[forearmPt(A, -0.02, 0.02, -0.006), forearmPt(A, 0.4, 0.004, -0.014), forearmPt(A, 0.96, 0.0, -0.011)]], 0.025, 0.012, { tendon: { from: 0.62, to: 1.01 }, tris: 2600 });
  add_('forearm-muscles', 'brachioradialis', [[upperArmPt(A, 0.75, 0.022, 0.004), forearmPt(A, 0.2, 0.024, 0.006), forearmPt(A, 0.92, 0.02, 0.0)]], 0.018, 0.012, { tendon: { from: 0.7, to: 1.01 }, tris: 1600 });
  // trunk
  add_('abdominals', 'rectus-abdominis', [[[0.022, 0.878, 0.074], [0.038, 1.0, 0.1], [0.042, 1.12, 0.104], [0.052, 1.245, 0.1]]], 0.034, 0.009, {
    tris: 3000, grooves: [1.06, 1.125, 1.188],
  });
  add_('obliques', 'external-oblique', [
    [[0.128, 1.24, 0.01], [0.085, 1.1, 0.098]], [[0.135, 1.17, 0.0], [0.09, 1.02, 0.092]], [[0.135, 1.1, -0.02], [0.112, 0.99, 0.065]],
  ], 0.042, 0.008, { tris: 3500 });
  add_('trapezius', 'trapezius', [
    [[0.0, 1.58, -0.072], [0.17, 1.45, -0.022]], [[0.0, 1.47, -0.086], [0.158, 1.442, -0.05]], [[0.0, 1.33, -0.114], [0.1, 1.405, -0.104]], [[0.0, 1.17, -0.104], [0.08, 1.385, -0.108]],
  ], 0.042, 0.008, { tris: 4500 });
  add_('latissimus', 'latissimus', [
    [[0.02, 1.2, -0.112], [0.15, 1.335, -0.036]], [[0.03, 1.08, -0.1], [0.15, 1.33, -0.036]], [[0.1, 1.04, -0.076], [0.15, 1.33, -0.036]],
  ], 0.048, 0.008, { tris: 4500 });
  // hip & thigh
  add_('gluteus', 'gluteus-maximus', [[[0.02, 0.9, -0.13], [0.14, 0.8, -0.05]], [[0.06, 1.0, -0.115], [0.155, 0.85, -0.04]]], 0.055, 0.03, { tris: 4500, bulge: 0.0034 });
  add_('gluteus', 'gluteus-medius', [[[0.1, 1.035, -0.055], [0.155, 0.9, -0.018]]], 0.036, 0.02, { tris: 2200 });
  add_('quadriceps', 'rectus-femoris', [[[0.106, 0.955, 0.05], thighPt(L, 0.4, 0.004, 0.058), [K[0], 0.53, 0.046]]], 0.03, 0.026, { tendon: { from: 0.88, to: 1.01 }, tris: 3000 });
  add_('quadriceps', 'vastus-lateralis', [[[0.15, 0.88, 0.0], thighPt(L, 0.5, 0.045, 0.02), [K[0] + 0.025, 0.535, 0.032]]], 0.04, 0.026, { tendon: { from: 0.9, to: 1.01 }, tris: 3200 });
  add_('quadriceps', 'vastus-medialis', [[thighPt(L, 0.35, -0.03, 0.035), thighPt(L, 0.75, -0.035, 0.03), [K[0] - 0.024, 0.522, 0.03]]], 0.034, 0.026, { tendon: { from: 0.92, to: 1.01 }, tris: 2600 });
  add_('sartorius', 'sartorius', [[[0.12, 0.99, 0.062], thighPt(L, 0.3, -0.012, 0.064), thighPt(L, 0.7, -0.05, 0.026), [K[0] - 0.04, 0.47, -0.01]]], 0.0135, 0.008, { tris: 2200 });
  add_('adductors', 'adductors', [[[0.035, 0.86, 0.03], thighPt(L, 0.4, -0.055, 0.0), thighPt(L, 0.75, -0.045, -0.006)], [[0.04, 0.84, 0.0], thighPt(L, 0.55, -0.05, -0.02)]], 0.045, 0.02, { tris: 3000 });
  add_('hamstrings', 'biceps-femoris', [[[0.062, 0.82, -0.045], thighPt(L, 0.5, 0.022, -0.06), [K[0] + 0.035, 0.46, -0.022]]], 0.032, 0.024, { tendon: { from: 0.88, to: 1.01 }, tris: 2800 });
  add_('hamstrings', 'semitendinosus', [[[0.058, 0.82, -0.045], thighPt(L, 0.5, -0.022, -0.058), [K[0] - 0.03, 0.45, -0.02]]], 0.032, 0.024, { tendon: { from: 0.86, to: 1.01 }, tris: 2800 });
  // leg
  const achilles = footPt(L, -0.06, 0.0, 0.03);
  add_('calf', 'gastrocnemius-medial', [[[K[0] - 0.022, 0.51, -0.03], shinPt(L, 0.3, -0.018, -0.05), shinPt(L, 0.62, -0.004, -0.04), [An[0], 0.11, -0.048], achilles]], 0.03, 0.02, { tendon: { from: 0.56, to: 1.01 }, tris: 3000, bulge: 0.0034 });
  add_('calf', 'gastrocnemius-lateral', [[[K[0] + 0.022, 0.51, -0.03], shinPt(L, 0.3, 0.018, -0.048), shinPt(L, 0.62, 0.004, -0.04), [An[0], 0.11, -0.048], achilles]], 0.028, 0.02, { tendon: { from: 0.56, to: 1.01 }, tris: 3000, bulge: 0.0034 });
  add_('tibialis', 'tibialis-anterior', [[[K[0] + 0.014, 0.44, 0.022], shinPt(L, 0.45, 0.016, 0.028), shinPt(L, 0.9, 0.002, 0.026), footPt(L, 0.06, -0.022, 0.044)]], 0.02, 0.014, { tendon: { from: 0.6, to: 1.01 }, tris: 2200 });
  // prepare segment data
  for (const m of M) {
    m.segs = [];
    let total = 0;
    for (const ax of m.axes) {
      let acc = 0;
      const lens = [];
      for (let i = 0; i < ax.length - 1; i++) {
        const l = Math.hypot(...sub(ax[i + 1], ax[i]));
        lens.push(l);
        acc += l;
      }
      let s = 0;
      for (let i = 0; i < ax.length - 1; i++) {
        const a = ax[i], b = ax[i + 1];
        const ba = sub(b, a);
        m.segs.push({ a, ba, bb: ba[0] * ba[0] + ba[1] * ba[1] + ba[2] * ba[2], t0: s / acc, t1: (s + lens[i]) / acc, dir: norm(ba) });
        s += lens[i];
      }
      total += acc;
    }
    const pts = m.axes.flat();
    m.bmin = [0, 1, 2].map((i) => Math.min(...pts.map((p) => p[i])) - m.R - 0.01);
    m.bmax = [0, 1, 2].map((i) => Math.max(...pts.map((p) => p[i])) + m.R + 0.01);
  }
  return M;
}

function axisQuery(m, x, y, z) {
  let best = Infinity, bt = 0, bd = null;
  for (const s of m.segs) {
    const pax = x - s.a[0], pay = y - s.a[1], paz = z - s.a[2];
    let h = (pax * s.ba[0] + pay * s.ba[1] + paz * s.ba[2]) / s.bb;
    h = h < 0 ? 0 : h > 1 ? 1 : h;
    const dx = pax - s.ba[0] * h, dy = pay - s.ba[1] * h, dz = paz - s.ba[2] * h;
    const d = dx * dx + dy * dy + dz * dz;
    if (d < best) {
      best = d;
      bt = s.t0 + (s.t1 - s.t0) * h;
      bd = s.dir;
    }
  }
  return { d: Math.sqrt(best), t: bt, dir: bd };
}

export async function build() {
  out.length = 0;
  const skin = skinSDF();
  const muscles = defineMuscles();
  const inBox = (m, x, y, z, pad) => x > m.bmin[0] - pad && x < m.bmax[0] + pad && y > m.bmin[1] - pad && y < m.bmax[1] + pad && z > m.bmin[2] - pad && z < m.bmax[2] + pad;
  for (const m of muscles) {
    const neighbours = muscles.filter((o) => o !== m && boxesOverlap(m, o, 0.03));
    const sdf = (x, y, z) => {
      const q = axisQuery(m, x, y, z);
      const n = q.d / m.R;
      let region = (n - 1) * m.R;
      for (const o of neighbours) {
        if (!inBox(o, x, y, z, 0.0)) continue;
        const qo = axisQuery(o, x, y, z);
        const v = (n - qo.d / o.R) * Math.min(m.R, o.R) + 0.0017;
        if (v > region) region = v;
      }
      region = Math.max(region, 0.0017 - x);
      if (m.grooves) for (const gy of m.grooves) region = Math.max(region, 0.0011 - Math.abs(y - gy - 0.02 * (x - 0.03)));
      if (region > 0.02) return region;
      const s = skin(x, y, z);
      const bulge = m.bulge * Math.max(0, 1 - n * n);
      const outer = s + INSET - bulge;
      const inner = -(s + INSET + m.depth);
      let d = Math.max(outer, inner);
      d = smax(d, region, 0.0045);
      return d;
    };
    const geo = polygonize(sdf, m.bmin, m.bmax, 0.0021, { project: 2, safety: 2.5 });
    if (geo.indices.length === 0) {
      console.warn('empty muscle', m.name);
      continue;
    }
    let g = simplify(geo, Math.min(1, m.tris / (geo.indices.length / 3)), 0.0012);
    // fibre + tendon attributes
    const nv = g.positions.length / 3;
    const fib = new Float32Array(nv * 3), ten = new Float32Array(nv);
    for (let i = 0; i < nv; i++) {
      const x = g.positions[i * 3], y = g.positions[i * 3 + 1], z = g.positions[i * 3 + 2];
      const q = axisQuery(m, x, y, z);
      fib[i * 3] = q.dir[0]; fib[i * 3 + 1] = q.dir[1]; fib[i * 3 + 2] = q.dir[2];
      if (m.tendon) ten[i] = smoothstep(m.tendon.from, m.tendon.from + 0.07, q.t) * (1 - smoothstep(m.tendon.to - 0.01, m.tendon.to, q.t));
    }
    g.attrs = { fiber: { size: 3, array: fib, mirror: true }, tendon: { size: 1, array: ten } };
    out.push({ part: m.part, name: m.name + '-L', mat: 'muscle', geo: g });
    out.push({ part: m.part, name: m.name + '-R', mat: 'muscle', geo: mirrorX(g) });
    console.log(`    muscle ${m.name}: ${g.indices.length / 3} tris`);
  }
  return out;
}

function boxesOverlap(a, b, pad) {
  for (let i = 0; i < 3; i++) if (a.bmax[i] + pad < b.bmin[i] || b.bmax[i] + pad < a.bmin[i]) return false;
  return true;
}
