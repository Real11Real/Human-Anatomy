// Skeletal system — every bone is built from signed distance fields or swept tubes.
import {
  add, sub, scale, norm, cross, dot, lerp3,
  sphere, ellipsoid, capsule, roundCone, box, torus, triangle, ellipticCylinder,
  union, sunion, subtract, ssubtract, smin, smax, basis, basisFromY, chain,
} from '../lib/sdf.mjs';
import { sdfMesh, boundsOf } from '../lib/build.mjs';
import { merge, mirrorX, tube } from '../lib/mesh.mjs';
import { arm, handPt, leg, footPt } from './body.mjs';
import { spineLayout, toWorld } from './spine.mjs';

const out = [];
function addMesh(part, name, mat, geo) {
  out.push({ part, name, mat, geo });
}
// left geometry + its mirror as two meshes
function addPair(part, name, mat, geoL) {
  addMesh(part, name + '-L', mat, geoL);
  addMesh(part, name + '-R', mat, mirrorX(geoL));
}

// ====================================================================== SKULL
function arcPlace(pts, widths, gap) {
  // place items of given widths along a polyline, returns [{p, tangent}]
  const segs = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    segs.push({ a: pts[i], b: pts[i + 1], l, s: total });
    total += l;
  }
  const at = (s) => {
    for (const g of segs) {
      if (s <= g.s + g.l || g === segs[segs.length - 1]) {
        const t = Math.min(1, (s - g.s) / g.l);
        return { p: [g.a[0] + (g.b[0] - g.a[0]) * t, g.a[1] + (g.b[1] - g.a[1]) * t], t: norm([(g.b[0] - g.a[0]), 0, (g.b[1] - g.a[1])]) };
      }
    }
  };
  const res = [];
  let s = gap / 2;
  for (const w of widths) {
    res.push(at(s + w / 2));
    s += w + gap;
  }
  return res;
}

function buildSkull() {
  const zyg = (s) => ellipsoid([s * 0.045, 1.615, 0.054], [0.0145, 0.012, 0.015]);
  const arch = (s) => capsule([s * 0.052, 1.612, 0.046], [s * 0.06, 1.609, -0.01], 0.0045);
  const mastoid = (s) => ellipsoid([s * 0.052, 1.592, -0.03], [0.0062, 0.0105, 0.008]);
  let d = sunion(
    0.012,
    ellipsoid([0, 1.662, -0.012], [0.071, 0.082, 0.092]),
    ellipsoid([0, 1.598, 0.036], [0.05, 0.045, 0.047]),
    ellipsoid([0, 1.566, 0.047], [0.032, 0.016, 0.03]),
    ellipsoid([0, 1.607, -0.025], [0.058, 0.034, 0.06]),
    ellipsoid([0, 1.622, -0.05], [0.06, 0.044, 0.05]),
    zyg(1), zyg(-1), mastoid(1), mastoid(-1),
    capsule([-0.03, 1.657, 0.074], [0.03, 1.657, 0.074], 0.0072),
    sphere([0, 1.628, -0.093], 0.0045),
  );
  d = sunion(0.005, d, arch(1), arch(-1), capsule([0, 1.64, 0.08], [0, 1.621, 0.087], 0.0034));
  const temples = union(
    ellipsoid([0.08, 1.628, 0.012], [0.014, 0.024, 0.03]),
    ellipsoid([-0.08, 1.628, 0.012], [0.014, 0.024, 0.03]),
  );
  const orbits = union(
    sphere([0.031, 1.638, 0.084], 0.0185),
    sphere([-0.031, 1.638, 0.084], 0.0185),
    ellipsoid([0.029, 1.638, 0.064], [0.013, 0.013, 0.022]),
    ellipsoid([-0.029, 1.638, 0.064], [0.013, 0.013, 0.022]),
  );
  const nasal = ellipsoid([0, 1.603, 0.084], [0.0095, 0.016, 0.02]);
  const cranium = (x, y, z) => {
    let v = d(x, y, z);
    v = smax(v, -temples(x, y, z), 0.02);
    v = smax(v, -orbits(x, y, z), 0.004);
    v = smax(v, -nasal(x, y, z), 0.003);
    v = smax(v, 1.58 - y - 1.2 * Math.max(0, z + 0.005), 0.01);
    return v;
  };
  addMesh('skull', 'cranium', 'bone', sdfMesh(cranium, [-0.09, 1.55, -0.12], [0.09, 1.76, 0.1], 0.0016, { tris: 14000, label: 'skull' }));

  // ---- mandible
  const bodyTop = [[0, 1.541, 0.074], [0.013, 1.542, 0.07], [0.022, 1.543, 0.06], [0.028, 1.544, 0.045], [0.031, 1.545, 0.028], [0.034, 1.546, 0.012]];
  const bodyBot = [[0, 1.521, 0.073], [0.018, 1.523, 0.066], [0.03, 1.526, 0.05], [0.039, 1.529, 0.031], [0.044, 1.531, 0.014], [0.047, 1.533, 0.0]];
  const plates = [];
  for (let i = 0; i < bodyTop.length - 1; i++) {
    plates.push(triangle(bodyTop[i], bodyBot[i], bodyTop[i + 1], 0.0042));
    plates.push(triangle(bodyBot[i], bodyBot[i + 1], bodyTop[i + 1], 0.0042));
  }
  const angle = [0.048, 1.534, -0.008];
  const condyle = [0.051, 1.588, -0.013];
  const coronoid = [0.045, 1.58, 0.016];
  const notch = [0.048, 1.573, 0.0];
  const ramusFront = [0.043, 1.552, 0.018];
  plates.push(triangle(angle, condyle, notch, 0.0045));
  plates.push(triangle(angle, notch, ramusFront, 0.0045));
  plates.push(triangle(ramusFront, notch, coronoid, 0.0034));
  plates.push(triangle(bodyBot[5], angle, bodyTop[5], 0.0042));
  plates.push(triangle(angle, ramusFront, bodyTop[5], 0.0042));
  const mandL = sunion(
    0.003,
    union(...plates),
    chain(bodyBot.concat([angle]), [0.0055, 0.0052, 0.005, 0.0048, 0.0046, 0.0045, 0.0045], 0.002),
    chain(bodyTop, [0.0038, 0.0038, 0.0038, 0.0038, 0.0038, 0.0038], 0.002),
    capsule(angle, condyle, 0.004),
    ellipsoid(condyle, [0.01, 0.0055, 0.0055]),
    sphere(coronoid, 0.003),
    sphere([0, 1.524, 0.072], 0.0085),
  );
  const mandible = (x, y, z) => mandL(Math.abs(x), y, z);
  addMesh('skull', 'mandible', 'bone', sdfMesh(mandible, [-0.065, 1.505, -0.03], [0.065, 1.6, 0.09], 0.0011, { tris: 4000, maxError: 0.0008, label: 'mandible' }));

  // ---- teeth (rounded boxes placed along the dental arches)
  const upperArch = [[0, 0.081], [0.012, 0.078], [0.02, 0.071], [0.025, 0.062], [0.028, 0.05], [0.0295, 0.038], [0.03, 0.026], [0.03, 0.02]];
  const lowerArch = [[0, 0.077], [0.011, 0.074], [0.019, 0.067], [0.024, 0.058], [0.0265, 0.047], [0.028, 0.035], [0.0285, 0.024], [0.0285, 0.018]];
  const up = { w: [0.0085, 0.0066, 0.0076, 0.007, 0.0066, 0.0102, 0.009, 0.0085], h: [0.0105, 0.009, 0.0102, 0.0082, 0.008, 0.0072, 0.007, 0.0068], d: [0.007, 0.0062, 0.008, 0.009, 0.009, 0.0105, 0.0102, 0.0098] };
  const lo = { w: [0.0054, 0.006, 0.0068, 0.007, 0.0071, 0.011, 0.0105, 0.01], h: [0.009, 0.0092, 0.0105, 0.0082, 0.008, 0.0072, 0.007, 0.0068], d: [0.006, 0.0062, 0.0072, 0.0078, 0.0082, 0.0102, 0.01, 0.0098] };
  const teeth = [];
  for (const [arch, T, yTop, lower] of [[upperArch, up, 1.5555, false], [lowerArch, lo, 1.5405, true]]) {
    const place = arcPlace(arch, T.w, 0.0004);
    for (let j = 0; j < 8; j++) {
      const { p, t } = place[j];
      const tz = norm(cross(t, [0, 1, 0]));
      const rot = basis(t, [0, 1, 0], tz);
      const hy = T.h[j] / 2;
      const cy = lower ? yTop + hy : yTop - hy;
      const r = Math.min(T.w[j], T.d[j]) * 0.32;
      teeth.push(box([p[0], cy, p[1]], [T.w[j] / 2, hy, T.d[j] / 2], r, rot));
    }
  }
  const teethL = union(...teeth);
  const teethSDF = (x, y, z) => teethL(Math.abs(x), y, z);
  addMesh('skull', 'teeth', 'teeth', sdfMesh(teethSDF, [-0.04, 1.53, 0.005], [0.04, 1.566, 0.09], 0.0006, { tris: 4000, maxError: 0.0004, label: 'teeth' }));
}

// ====================================================================== SPINE
function vertebraSDF(L) {
  const d = L.dims;
  const P = (a, b, c) => toWorld(L, a, b, c);
  const R = basis(L.u, L.v, L.w);
  const parts = [];
  if (L.type !== 'atlas') parts.push(ellipticCylinder(L.center, L.u, L.v, L.w, d.bx, d.bz, d.bh, 0.0022));
  const ringOff = L.type === 'atlas' ? 0.004 : d.bz + d.fr * 0.9;
  const ringR = L.type === 'atlas' ? 0.0145 : d.fr + d.rArch * 0.55;
  parts.push(torus(P(0, 0, -ringOff), ringR, d.rArch, R));
  if (L.type === 'atlas') {
    parts.push(ellipsoid(P(0.011, 0, -0.002), [0.0055, 0.0055, 0.008], R));
    parts.push(ellipsoid(P(-0.011, 0, -0.002), [0.0055, 0.0055, 0.008], R));
    parts.push(capsule(P(0.012, 0, -0.003), P(0.034, 0.0, -0.006), 0.003));
    parts.push(capsule(P(-0.012, 0, -0.003), P(-0.034, 0.0, -0.006), 0.003));
    parts.push(sphere(P(0, 0, -0.019), 0.0035));
  } else {
    const back = d.bz + 2 * d.fr;
    const sr = L.type === 'lumbar' ? 0.0034 : L.type === 'thoracic' ? 0.0026 : 0.0023;
    parts.push(capsule(P(0, 0, -back + 0.002), P(0, -d.sd, -(back + d.sl)), sr));
    if (L.type === 'lumbar') parts.push(capsule(P(0, -0.007, -back + 0.002), P(0, -0.009, -(back + d.sl * 0.92)), sr));
    if (L.type === 'cervical' || L.type === 'axis') {
      // bifid tip
      parts.push(sphere(P(0.003, -d.sd, -(back + d.sl)), sr * 1.1));
      parts.push(sphere(P(-0.003, -d.sd, -(back + d.sl)), sr * 1.1));
    }
    for (const s of [1, -1]) {
      parts.push(capsule(P(s * d.fr * 0.85, 0.0, -(d.bz + d.fr * 0.85)), P(s * (d.fr + d.tl), -0.001, -(d.bz + d.fr + d.tb)), L.type === 'lumbar' ? 0.0024 : 0.0028));
      parts.push(capsule(P(s * d.fr * 0.85, d.bh * 0.95, -(d.bz + d.fr * 0.75)), P(s * d.fr * 0.85, -d.bh * 0.95, -(d.bz + d.fr * 0.95)), 0.0027));
    }
    if (L.type === 'axis') parts.push(capsule(P(0, d.bh, 0.0005), P(0, d.bh + 0.013, 0.001), 0.0045));
  }
  const f = sunion(0.0018, ...parts);
  // bounds
  const ext = d.fr + d.tl + 0.006;
  const corners = [];
  for (const a of [-ext, ext]) for (const b of [-(d.bh + d.sd + 0.008), d.bh + 0.016]) for (const c of [-(d.bz + 2 * d.fr + d.sl + 0.007), d.bz + 0.005]) corners.push(P(a, b, c));
  return { f, bounds: boundsOf(corners, 0.002) };
}

function buildSpine() {
  const { levels } = spineLayout();
  const bones = [];
  const discs = [];
  for (let i = 0; i < levels.length; i++) {
    const L = levels[i];
    const { f, bounds } = vertebraSDF(L);
    const h = L.type === 'lumbar' ? 0.0012 : 0.001;
    bones.push(sdfMesh(f, bounds.min, bounds.max, h, { tris: L.type === 'lumbar' ? 1300 : 950, maxError: 0.0006, label: L.name }));
    if (i < levels.length - 1 && L.type !== 'atlas') {
      const N = levels[i + 1];
      const top = toWorld(N, 0, N.dims.bh, 0);
      const bot = toWorld(L, 0, -L.dims.bh, 0);
      const c = lerp3(top, bot, 0.5);
      const v = norm(sub(bot, top));
      const u = [1, 0, 0];
      const w = norm(cross(u, v));
      const hh = Math.max(0.0012, Math.hypot(...sub(bot, top)) / 2 + 0.0004);
      const rx = (L.dims.bx + N.dims.bx) * 0.47, rz = (L.dims.bz + N.dims.bz) * 0.47;
      const df = ellipticCylinder(c, u, v, w, rx, rz, hh, Math.min(0.0012, hh * 0.9));
      const m = Math.max(rx, rz) + 0.004;
      discs.push(sdfMesh(df, sub(c, [m, m, m]), add(c, [m, m, m]), 0.001, { tris: 160, maxError: 0.0006 }));
    }
  }
  addMesh('spine', 'vertebrae', 'bone', merge(bones));
  addMesh('spine', 'discs', 'disc', merge(discs));
}

// ====================================================================== RIB CAGE
const RIB = {
  W: [0.056, 0.083, 0.1, 0.112, 0.12, 0.126, 0.13, 0.132, 0.131, 0.127, 0.118, 0.102],
  // costochondral junction (left side)
  CC: [
    [0.03, 1.402, 0.05], [0.047, 1.352, 0.068], [0.059, 1.313, 0.076], [0.068, 1.277, 0.08],
    [0.077, 1.245, 0.08], [0.085, 1.213, 0.076], [0.093, 1.185, 0.068], [0.103, 1.157, 0.057],
    [0.11, 1.132, 0.045], [0.116, 1.108, 0.031], [0.117, 1.093, 0.0], [0.098, 1.104, -0.045],
  ],
  // sternal / cartilage end
  END: [
    [0.017, 1.414, 0.06], [0.016, 1.378, 0.067], [0.016, 1.348, 0.072], [0.016, 1.319, 0.076],
    [0.016, 1.291, 0.079], [0.015, 1.264, 0.082], [0.012, 1.247, 0.084], null, null, null, null, null,
  ],
};

function ribCurve(i, L) {
  // i: 0-based rib index; L: thoracic level
  const W = RIB.W[i];
  const cc = RIB.CC[i];
  const c = L.center;
  const head = [L.dims.bx + 0.003, c[1] + 0.003, c[2] - 0.004];
  const tub = [0.029, c[1] - 0.002, c[2] - 0.026];
  const ang = [0.05, c[1] - 0.009, c[2] - 0.035];
  const zb = ang[2], zf = cc[2];
  const yA = ang[1], yC = cc[1];
  const pts = [head, tub, ang];
  const x0 = Math.min(0.05, W * 0.9);
  for (const phi of [Math.PI * 0.25, Math.PI * 0.5, Math.PI * 0.75]) {
    const x = phi <= Math.PI / 2 ? x0 + (W - x0) * Math.sin(phi) : cc[0] + (W - cc[0]) * Math.sin(phi);
    const z = zb + (zf - zb) * (1 - Math.cos(phi)) / 2;
    const y = yA + (yC - yA) * (phi / Math.PI) - (i < 2 ? 0.0 : 0.006) * Math.sin(phi);
    pts.push([x, y, z]);
  }
  pts.push(cc);
  return pts;
}
const lerpN = (a, b, t) => a + (b - a) * t;

function buildRibcage() {
  const { levels } = spineLayout();
  const thoracic = levels.filter((l) => l.type === 'thoracic');
  const ribs = [], carts = [];
  const radius = (t) => 0.0038 + 0.003 * Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.5) - 0.0008 * t;
  const cartEnds = [];
  for (let i = 0; i < 12; i++) {
    const pts = ribCurve(i, thoracic[i]);
    const outward = (t, p) => norm([p.x, 0, p.z + 0.005]);
    const flat = i === 0 ? [0.95, 0.55] : [0.5, 1.0];
    const rib = tube(pts, (t) => radius(t) * (i === 0 ? 1.15 : 1), { radial: 9, up: i === 0 ? [0, 1, 0] : outward, ellipse: flat, segLen: 0.004, caps: 'round', capSegments: 2 });
    ribs.push(rib);
    // costal cartilage
    const cc = RIB.CC[i];
    let end = RIB.END[i];
    if (!end && i >= 7 && i <= 9) {
      const prev = cartEnds[i - 1];
      end = prev ? lerp3(prev.a, prev.b, i === 7 ? 0.55 : 0.6) : null;
    }
    if (end) {
      const mid = lerp3(cc, end, 0.5);
      const bulge = i >= 5 ? [mid[0] + 0.006, mid[1] - 0.012 - (i - 5) * 0.004, mid[2] + 0.006] : [mid[0], mid[1] - 0.002, mid[2] + 0.004];
      const cpts = [cc, bulge, end];
      carts.push(tube(cpts, 0.0042, { radial: 8, up: [0, 0, 1], ellipse: [1, 0.75], segLen: 0.004, caps: 'round', capSegments: 2 }));
      cartEnds[i] = { a: cc, b: end };
    } else if (i >= 10) {
      // floating rib tip cartilage
      const dir = norm(sub(cc, pts[pts.length - 2]));
      carts.push(tube([cc, add(cc, scale(dir, 0.012))], 0.0033, { radial: 8, caps: 'round', capSegments: 2 }));
    }
  }
  const ribGeo = merge(ribs);
  addPair('ribcage', 'ribs', 'bone', ribGeo);
  addPair('ribcage', 'costal-cartilage', 'cartilage', merge(carts));

  // ---- sternum
  const top = [0, 1.425, 0.058], bot = [0, 1.245, 0.087];
  const up = norm(sub(top, bot));
  const R = basisFromY(up, [0, 0, 1]);
  const along = (t) => lerp3(top, bot, t);
  const sternum = sunion(
    0.006,
    box(along(0.09), [0.025, 0.018, 0.0055], 0.0045, R),
    box(along(0.17), [0.02, 0.016, 0.0055], 0.004, R),
    box(along(0.55), [0.0155, 0.075, 0.0055], 0.004, R),
    box(along(0.72), [0.0172, 0.03, 0.0055], 0.004, R),
    roundCone(add(bot, [0, 0.002, 0.0]), [0, 1.214, 0.092], 0.0045, 0.0025),
  );
  const sternumF = (x, y, z) => smax(sternum(x, y, z), -(Math.hypot(x, y - 1.43, z - 0.06) - 0.0085), 0.003);
  addMesh('ribcage', 'sternum', 'bone', sdfMesh(sternumF, [-0.04, 1.2, 0.035], [0.04, 1.45, 0.11], 0.0012, { tris: 2000, maxError: 0.0008, label: 'sternum' }));
}

// ====================================================================== SHOULDER GIRDLE
function buildShoulderGirdle() {
  // clavicle (left)
  const clav = tube(
    [[0.021, 1.428, 0.062], [0.05, 1.437, 0.067], [0.09, 1.447, 0.054], [0.128, 1.455, 0.026], [0.158, 1.459, 0.002], [0.172, 1.46, -0.01]],
    (t) => 0.0062 - 0.0014 * Math.sin(t * Math.PI) + (t < 0.08 ? 0.001 : 0),
    { radial: 10, up: [0, 1, 0], ellipse: [0.72, 1.05], segLen: 0.004, caps: 'round', capSegments: 3 },
  );
  addPair('shoulder-girdle', 'clavicle', 'bone', clav);

  // scapula (left)
  const SA = [0.07, 1.42, -0.099];
  const IA = [0.088, 1.255, -0.1];
  const G = [0.15, 1.398, -0.036];
  const NB = [0.118, 1.43, -0.074]; // superior border near notch
  const plate = sunion(
    0.004,
    triangle(SA, IA, G, 0.0022),
    triangle(SA, G, NB, 0.0022),
    capsule(IA, [0.14, 1.36, -0.05], 0.0036),
    capsule([0.14, 1.36, -0.05], G, 0.0044),
    capsule(SA, IA, 0.0024),
  );
  const spine = sunion(
    0.004,
    capsule([0.072, 1.388, -0.104], [0.125, 1.41, -0.088], 0.0038),
    capsule([0.125, 1.41, -0.088], [0.163, 1.44, -0.055], 0.0048),
  );
  const acromion = sunion(
    0.004,
    ellipsoid([0.168, 1.452, -0.04], [0.008, 0.0045, 0.014]),
    ellipsoid([0.176, 1.457, -0.018], [0.01, 0.004, 0.012]),
  );
  const coracoid = chain([[0.142, 1.418, -0.034], [0.138, 1.424, -0.012], [0.143, 1.413, 0.006]], [0.0045, 0.0042, 0.0034], 0.002);
  const glenoid = ellipsoid([0.153, 1.398, -0.034], [0.0065, 0.016, 0.011]);
  const scapF = (x, y, z) => {
    let d = sunion(0.004, plate, spine, acromion, glenoid)(x, y, z);
    d = smin(d, coracoid(x, y, z), 0.004);
    return d;
  };
  addPair('shoulder-girdle', 'scapula', 'bone', sdfMesh(scapF, [0.05, 1.235, -0.12], [0.2, 1.475, 0.02], 0.0013, { tris: 4000, maxError: 0.001, label: 'scapula' }));
}

// ====================================================================== ARM
function buildArm() {
  const A = arm(1);
  const lat = norm([Math.cos(10 * Math.PI / 180), Math.sin(10 * Math.PI / 180), 0]);
  const at = (t) => add(A.S, scale(sub(A.E, A.S), t));
  // ---- humerus
  const hum = sunion(
    0.006,
    sphere(A.S, 0.0235),
    ellipsoid(add(A.S, [0.016, -0.006, 0.002]), [0.012, 0.017, 0.015]),
    sphere(add(A.S, [0.004, -0.012, 0.018]), 0.0072),
    chain([at(0.13), at(0.5), at(0.86)], [0.0122, 0.0108, 0.0118], 0.004),
    ellipsoid(add(at(0.42), scale(lat, 0.008)), [0.006, 0.02, 0.007], basisFromY(A.d1)),
    ellipsoid(add(A.E, scale(A.d1, -0.012)), [0.028, 0.013, 0.012], basisFromY(A.d1)),
    sphere(add(A.E, scale(lat, -0.026)), 0.0078),
    sphere(add(A.E, scale(lat, 0.021)), 0.0062),
    ellipsoid(add(A.E, scale(lat, -0.005)), [0.012, 0.0105, 0.0115], basisFromY(lat)),
    sphere(add(A.E, scale(lat, 0.012)), 0.0095),
  );
  const fossa = ellipsoid(add(add(A.E, scale(A.d1, -0.02)), [0, 0, -0.012]), [0.0095, 0.012, 0.006]);
  const humF = (x, y, z) => smax(hum(x, y, z), -fossa(x, y, z), 0.003);
  const hb = boundsOf([A.S, A.E], 0.04);
  addPair('humerus', 'humerus', 'bone', sdfMesh(humF, hb.min, hb.max, 0.0013, { tris: 4000, label: 'humerus' }));

  // ---- radius & ulna
  const med = scale(A.l, -1);
  const back = scale(A.f, -1);
  const P = (base, ...offs) => offs.reduce((p, o) => add(p, o), base);
  const ulna = sunion(
    0.004,
    sphere(P(A.E, scale(med, 0.006), scale(A.d2, -0.014), scale(back, 0.014)), 0.0105),
    sphere(P(A.E, scale(med, 0.006), scale(A.d2, 0.012), scale(A.f, 0.006)), 0.0068),
    roundCone(P(A.E, scale(med, 0.007), scale(A.d2, 0.008), scale(back, 0.004)), P(A.W, scale(med, 0.017), scale(A.d2, -0.012)), 0.0095, 0.0058),
    sphere(P(A.W, scale(med, 0.018), scale(A.d2, -0.009)), 0.0078),
    sphere(P(A.W, scale(med, 0.021), scale(A.d2, -0.001), scale(back, 0.004)), 0.0035),
  );
  const radius = sunion(
    0.004,
    ellipsoid(P(A.E, scale(A.l, 0.012), scale(A.d2, 0.012)), [0.0105, 0.0055, 0.0105], basisFromY(A.d2)),
    roundCone(P(A.E, scale(A.l, 0.012), scale(A.d2, 0.016)), P(A.E, scale(A.l, 0.011), scale(A.d2, 0.05)), 0.0068, 0.0072),
    roundCone(P(A.E, scale(A.l, 0.011), scale(A.d2, 0.05)), P(A.W, scale(A.l, 0.008), scale(A.d2, -0.022)), 0.0072, 0.0102),
    ellipsoid(P(A.W, scale(A.l, 0.006), scale(A.d2, -0.009)), [0.017, 0.009, 0.012], basisFromY(A.d2, A.f)),
    sphere(P(A.W, scale(A.l, 0.021), scale(A.d2, -0.004)), 0.0048),
  );
  const fb = boundsOf([A.E, A.W], 0.035);
  const ulnaG = sdfMesh(ulna, fb.min, fb.max, 0.0011, { tris: 2200, maxError: 0.0008, label: 'ulna' });
  const radG = sdfMesh(radius, fb.min, fb.max, 0.0011, { tris: 2200, maxError: 0.0008, label: 'radius' });
  addPair('forearm-bones', 'ulna', 'bone', ulnaG);
  addPair('forearm-bones', 'radius', 'bone', radG);

  // ---- hand bones
  const H = (lat, along, front = 0) => handPt(A, lat, along, front);
  const hb2 = [];
  // carpals
  const carp = [
    [0.014, 0.008, 0.001, 0.0062], [0.002, 0.007, 0.0, 0.0058], [-0.01, 0.008, -0.001, 0.0055], [-0.015, 0.006, 0.006, 0.0038],
    [0.021, 0.021, 0.003, 0.0055], [0.01, 0.022, 0.0, 0.0052], [-0.001, 0.022, 0.0, 0.0062], [-0.012, 0.021, 0.0, 0.0058],
  ];
  for (const [l, a, f, r] of carp) hb2.push(sphere(H(l, a, f), r));
  // metacarpals [baseLat, baseAlong, headLat, headAlong]
  const mc = [[0.011, 0.031, 0.025, 0.09], [0.0015, 0.032, 0.0092, 0.094], [-0.008, 0.031, -0.008, 0.09], [-0.016, 0.03, -0.024, 0.083]];
  const fingers = [[0.04, 0.025, 0.017], [0.043, 0.027, 0.017], [0.041, 0.026, 0.017], [0.032, 0.02, 0.015]];
  for (let i = 0; i < 4; i++) {
    const [bl, ba, hl, ha] = mc[i];
    hb2.push(roundCone(H(bl, ba), H(hl, ha), 0.0042, 0.0045));
    let lat = hl, al = ha + 0.007;
    for (let k = 0; k < 3; k++) {
      const len = fingers[i][k];
      const l2 = lat * 1.04, a2 = al + len;
      hb2.push(roundCone(H(lat, al, 0.001), H(l2, a2 - 0.003, 0.002), k === 0 ? 0.0043 : 0.0036, k === 2 ? 0.0024 : 0.0032));
      lat = l2;
      al = a2 + 0.0015;
    }
  }
  // thumb
  hb2.push(roundCone(H(0.024, 0.03, 0.008), H(0.042, 0.06, 0.017), 0.0045, 0.0042));
  hb2.push(roundCone(H(0.045, 0.066, 0.018), H(0.054, 0.09, 0.019), 0.0042, 0.0034));
  hb2.push(roundCone(H(0.055, 0.095, 0.019), H(0.059, 0.11, 0.018), 0.0033, 0.0023));
  const handF = union(...hb2);
  const hb3 = boundsOf([H(0.07, -0.005, 0.03), H(-0.04, 0.2, -0.02), H(0.07, 0.2, -0.02), H(-0.04, -0.005, 0.03)], 0.006);
  addPair('hand-bones', 'hand', 'bone', sdfMesh(handF, hb3.min, hb3.max, 0.0008, { tris: 7000, maxError: 0.0005, label: 'hand' }));
}

// ====================================================================== PELVIS
function buildPelvis() {
  const H = [0.088, 0.905, 0.0];
  const crest = [
    [0.118, 0.99, 0.055], [0.131, 1.022, 0.042], [0.137, 1.042, 0.012], [0.129, 1.05, -0.026],
    [0.105, 1.045, -0.055], [0.072, 1.022, -0.073], [0.046, 0.996, -0.076],
  ];
  const lower = [[0.05, 0.966, -0.074], [0.07, 0.92, -0.046], [0.084, 0.925, -0.018], [0.096, 0.935, 0.022], [0.108, 0.958, 0.046]];
  const outline = crest.concat(lower);
  const center = [0.1, 0.982, -0.004];
  const tris = [];
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i], b = outline[(i + 1) % outline.length];
    tris.push(triangle(a, b, center, 0.0026));
  }
  const wing = sunion(0.006, union(...tris), chain(crest, [0.0045, 0.005, 0.0055, 0.0055, 0.0055, 0.005, 0.0055], 0.003));
  // acetabulum
  const nOpen = norm([1, -0.55, 0.45]);
  const cup = (x, y, z) => {
    const dx = x - H[0], dy = y - H[1], dz = z - H[2];
    const r = Math.sqrt(dx * dx + dy * dy + dz * dz);
    let d = Math.max(r - 0.034, -(r - 0.0262));
    d = Math.max(d, (dx * nOpen[0] + dy * nOpen[1] + dz * nOpen[2]) - 0.006);
    return d;
  };
  const rami = sunion(
    0.006,
    roundCone([0.074, 0.898, 0.026], [0.02, 0.868, 0.056], 0.0078, 0.0068),
    ellipsoid([0.012, 0.86, 0.058], [0.0105, 0.016, 0.0085]),
    roundCone([0.016, 0.85, 0.054], [0.047, 0.81, 0.02], 0.006, 0.0065),
    ellipsoid([0.058, 0.812, -0.016], [0.012, 0.015, 0.016]),
    roundCone([0.058, 0.818, -0.018], [0.078, 0.885, -0.022], 0.011, 0.012),
    sphere([0.045, 0.868, -0.046], 0.0045),
  );
  const bodyAbove = ellipsoid([0.09, 0.94, -0.004], [0.022, 0.03, 0.03]);
  const si = ellipsoid([0.055, 0.968, -0.066], [0.012, 0.026, 0.017]);
  const hip = (x, y, z) => {
    let d = smin(wing(x, y, z), bodyAbove(x, y, z), 0.012);
    d = smin(d, si(x, y, z), 0.008);
    d = smin(d, rami(x, y, z), 0.008);
    d = smin(d, cup(x, y, z), 0.008);
    // carve socket clean
    const dx = x - H[0], dy = y - H[1], dz = z - H[2];
    d = Math.max(d, -(Math.sqrt(dx * dx + dy * dy + dz * dz) - 0.0258));
    // keep pubic symphysis gap
    d = Math.max(d, -(x - 0.0022));
    return d;
  };
  addPair('pelvis', 'hip-bone', 'bone', sdfMesh(hip, [0.0, 0.79, -0.1], [0.165, 1.075, 0.085], 0.0014, { tris: 8000, maxError: 0.0012, label: 'hip' }));

  // ---- sacrum + coccyx (symmetric)
  const seg = [
    [[0, 0.952, -0.047], [0.026, 0.013, 0.015]],
    [[0, 0.928, -0.061], [0.021, 0.012, 0.012]],
    [[0, 0.907, -0.071], [0.016, 0.011, 0.0095]],
    [[0, 0.889, -0.078], [0.012, 0.01, 0.0075]],
    [[0, 0.874, -0.082], [0.009, 0.009, 0.006]],
  ];
  const sac = [];
  for (const [c, r] of seg) sac.push(ellipsoid(c, r));
  sac.push(ellipsoid([0.034, 0.953, -0.054], [0.022, 0.016, 0.014]));
  sac.push(ellipsoid([-0.034, 0.953, -0.054], [0.022, 0.016, 0.014]));
  sac.push(triangle([0.05, 0.962, -0.062], [-0.05, 0.962, -0.062], [0, 0.875, -0.085], 0.006));
  const coccyx = chain([[0, 0.866, -0.084], [0, 0.858, -0.083], [0, 0.851, -0.079], [0, 0.846, -0.073]], [0.0055, 0.0045, 0.0038, 0.003], 0.0015);
  const foramina = [];
  for (let k = 0; k < 4; k++) {
    const c = seg[k][0];
    for (const s of [1, -1]) foramina.push(sphere([s * (0.016 - k * 0.002), c[1] - 0.01, c[2] + seg[k][1][2] * 0.85], 0.0032));
  }
  const sacF = (x, y, z) => {
    let d = sunion(0.008, ...sac)(x, y, z);
    for (const f of foramina) d = smax(d, -f(x, y, z), 0.0015);
    return smin(d, coccyx(x, y, z), 0.002);
  };
  addMesh('pelvis', 'sacrum', 'bone', sdfMesh(sacF, [-0.07, 0.835, -0.1], [0.07, 0.975, -0.025], 0.0012, { tris: 3000, maxError: 0.001, label: 'sacrum' }));
}

// ====================================================================== LEG
function buildLeg() {
  const L = leg(1);
  const { H, K, A } = L;
  // ---- femur
  const fem = sunion(
    0.007,
    sphere(H, 0.0235),
    roundCone(H, [0.124, 0.884, -0.004], 0.015, 0.0165),
    ellipsoid([0.141, 0.893, -0.01], [0.014, 0.024, 0.018]),
    sphere([0.116, 0.854, -0.014], 0.0085),
    chain([[0.13, 0.876, -0.004], [0.118, 0.72, 0.005], [0.104, 0.55, 0.0]], [0.0158, 0.0132, 0.0148], 0.004),
    ellipsoid([K[0], 0.52, -0.004], [0.035, 0.024, 0.022]),
    ellipsoid([K[0] - 0.02, 0.503, -0.006], [0.0135, 0.021, 0.027]),
    ellipsoid([K[0] + 0.019, 0.504, -0.004], [0.0135, 0.021, 0.026]),
  );
  const notch = capsule([K[0], 0.488, -0.026], [K[0], 0.506, -0.004], 0.0075);
  const groove = capsule([K[0], 0.502, 0.027], [K[0], 0.53, 0.023], 0.0055);
  const femF = (x, y, z) => smax(smax(fem(x, y, z), -notch(x, y, z), 0.003), -groove(x, y, z), 0.004);
  addPair('femur', 'femur', 'bone', sdfMesh(femF, [0.05, 0.46, -0.045], [0.17, 0.94, 0.045], 0.0014, { tris: 5000, label: 'femur' }));

  // ---- patella
  const pat = sunion(0.006, ellipsoid([K[0], 0.506, 0.037], [0.02, 0.022, 0.0088]), sphere([K[0], 0.488, 0.034], 0.007));
  addPair('patella', 'patella', 'bone', sdfMesh(pat, [K[0] - 0.03, 0.47, 0.02], [K[0] + 0.03, 0.535, 0.055], 0.0009, { tris: 600, maxError: 0.0006 }));

  // ---- tibia
  const tib = sunion(
    0.006,
    ellipsoid([K[0] - 0.001, 0.466, -0.004], [0.036, 0.013, 0.027]),
    ellipsoid([K[0] - 0.014, 0.462, -0.008], [0.017, 0.012, 0.022]),
    ellipsoid([K[0] + 0.014, 0.461, -0.006], [0.016, 0.012, 0.021]),
    sphere([K[0], 0.43, 0.02], 0.0085),
    chain([[K[0], 0.45, -0.002], [K[0] + 0.001, 0.3, 0.004], [A[0] - 0.003, 0.11, -0.01]], [0.0165, 0.012, 0.0118], 0.004),
    ellipsoid([A[0] - 0.003, 0.088, -0.012], [0.02, 0.016, 0.019]),
    ellipsoid([A[0] - 0.019, 0.068, -0.01], [0.0068, 0.015, 0.011]),
  );
  const fib = sunion(
    0.004,
    sphere([K[0] + 0.033, 0.448, -0.018], 0.0098),
    roundCone([K[0] + 0.033, 0.44, -0.018], [A[0] + 0.019, 0.09, -0.019], 0.0068, 0.0062),
    ellipsoid([A[0] + 0.021, 0.062, -0.021], [0.0066, 0.016, 0.0105]),
  );
  addPair('leg-bones', 'tibia', 'bone', sdfMesh(tib, [0.04, 0.04, -0.045], [0.145, 0.49, 0.04], 0.0013, { tris: 4000, label: 'tibia' }));
  addPair('leg-bones', 'fibula', 'bone', sdfMesh(fib, [0.09, 0.035, -0.04], [0.145, 0.465, 0.0], 0.0011, { tris: 1600, maxError: 0.001, label: 'fibula' }));

  // ---- foot
  const F = (fwd, lat, up) => footPt(L, fwd, lat, up);
  const fp = [
    ellipsoid(F(0.006, 0.0, 0.054), [0.016, 0.013, 0.024]),
    chain([F(-0.045, 0.004, 0.027), F(0.005, 0.009, 0.03), F(0.04, 0.015, 0.025)], [0.0165, 0.014, 0.0105], 0.006),
    ellipsoid(F(0.038, -0.012, 0.042), [0.013, 0.011, 0.0075]),
    ellipsoid(F(0.057, 0.02, 0.025), [0.011, 0.011, 0.013]),
    ellipsoid(F(0.058, -0.019, 0.039), [0.0065, 0.01, 0.009]),
    ellipsoid(F(0.059, -0.007, 0.04), [0.0055, 0.0095, 0.009]),
    ellipsoid(F(0.057, 0.005, 0.036), [0.0055, 0.0095, 0.009]),
  ];
  const meta = [
    [[0.071, -0.021, 0.034], [0.135, -0.03, 0.016], 0.0074, 0.0085],
    [[0.074, -0.008, 0.036], [0.141, -0.011, 0.014], 0.005, 0.0058],
    [[0.073, 0.004, 0.034], [0.136, 0.006, 0.013], 0.0048, 0.0055],
    [[0.07, 0.014, 0.03], [0.129, 0.02, 0.012], 0.0047, 0.0053],
    [[0.066, 0.026, 0.023], [0.119, 0.032, 0.011], 0.0056, 0.0052],
  ];
  for (const [b, h, r1, r2] of meta) fp.push(roundCone(F(...b), F(...h), r1, r2));
  // phalanges
  const toes = [
    { lat: -0.031, start: 0.143, lens: [0.029, 0.021], r: [0.0062, 0.0055] },
    { lat: -0.0105, start: 0.149, lens: [0.021, 0.011, 0.009], r: [0.0042, 0.0036] },
    { lat: 0.0075, start: 0.144, lens: [0.019, 0.01, 0.008], r: [0.004, 0.0034] },
    { lat: 0.023, start: 0.137, lens: [0.017, 0.009, 0.0075], r: [0.0038, 0.0032] },
    { lat: 0.036, start: 0.127, lens: [0.015, 0.008, 0.007], r: [0.0037, 0.003] },
  ];
  for (const t of toes) {
    let f0 = t.start;
    for (let k = 0; k < t.lens.length; k++) {
      const f1 = f0 + t.lens[k];
      const up0 = 0.013 - k * 0.0015, up1 = 0.011 - k * 0.0015;
      fp.push(roundCone(F(f0, t.lat, up0), F(f1, t.lat * 1.03, up1), t.r[0] - k * 0.0006, t.r[1] - k * 0.0006));
      f0 = f1 + 0.0015;
    }
  }
  const footF = union(...fp);
  const fb = boundsOf([F(-0.07, -0.05, 0.0), F(0.215, 0.06, 0.075)], 0.004);
  addPair('foot-bones', 'foot', 'bone', sdfMesh(footF, fb.min, fb.max, 0.0009, { tris: 7000, maxError: 0.0005, label: 'foot' }));
}

export async function build() {
  out.length = 0;
  buildSkull();
  buildSpine();
  buildRibcage();
  buildShoulderGirdle();
  buildArm();
  buildPelvis();
  buildLeg();
  return out;
}
