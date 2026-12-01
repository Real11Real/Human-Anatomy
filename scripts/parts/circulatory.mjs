// Circulatory system: heart (with great-vessel stubs and coronary arteries), aorta,
// arterial and venous trees, spleen.
import { sphere, ellipsoid, capsule, roundCone, sunion, smin, smax, norm, sub, add, scale, basisFromY } from '../lib/sdf.mjs';
import { sdfMesh } from '../lib/build.mjs';
import { merge, mirrorX, tube } from '../lib/mesh.mjs';
import { arm, handPt, upperArmPt, forearmPt, leg, footPt, thighPt, shinPt } from './body.mjs';
import { spineLayout, toWorld } from './spine.mjs';

const out = [];
const addMesh = (part, name, mat, geo) => out.push({ part, name, mat, geo });
const mir = (pts) => pts.map((p) => [-p[0], p[1], p[2]]);
const T = (pts, r, o = {}) => tube(pts, r, { radial: o.radial || 8, segLen: o.segLen || 0.005, caps: 'round', capSegments: 2, ...o });

// ------------------------------------------------------------------ heart
export function heartSDF() {
  const B = [-0.004, 1.285, 0.008], A = [0.05, 1.208, 0.066];
  const ax = norm(sub(A, B));
  return sunion(
    0.012,
    roundCone(add(B, scale(ax, 0.02)), sub(A, scale(ax, 0.008)), 0.041, 0.012),
    ellipsoid([-0.004, 1.245, 0.05], [0.03, 0.033, 0.022]),
    ellipsoid([0.028, 1.236, 0.026], [0.028, 0.036, 0.028]),
    ellipsoid([-0.031, 1.272, 0.018], [0.021, 0.028, 0.023]),
    ellipsoid([-0.018, 1.297, 0.043], [0.013, 0.009, 0.012]),
    ellipsoid([0.012, 1.291, -0.004], [0.028, 0.017, 0.015]),
    ellipsoid([0.034, 1.294, 0.03], [0.011, 0.008, 0.012]),
  );
}

function projectToSurface(f, p, lift) {
  let [x, y, z] = p;
  const e = 0.0004;
  for (let i = 0; i < 8; i++) {
    const d = f(x, y, z);
    let gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e);
    const gl = Math.hypot(gx, gy, gz) || 1;
    gx /= gl; gy /= gl; gz /= gl;
    x -= d * gx; y -= d * gy; z -= d * gz;
    if (i === 7) { x += gx * lift; y += gy * lift; z += gz * lift; }
  }
  return [x, y, z];
}

function buildHeart() {
  const f = heartSDF();
  const flat = (x, y, z) => smax(f(x, y, z), 1.196 - y, 0.01);
  addMesh('heart', 'myocardium', 'heart', sdfMesh(flat, [-0.065, 1.18, -0.04], [0.085, 1.33, 0.1], 0.0012, { tris: 14000, maxError: 0.0005, label: 'heart' }));
  // great vessel stubs (slightly thinner than the aorta / vena cava tubes)
  addMesh('heart', 'aortic-root', 'artery', T([[0.004, 1.288, 0.032], [0.003, 1.31, 0.034], [0.003, 1.33, 0.032]], 0.0108, { radial: 14 }));
  const pt = [[0.014, 1.29, 0.052], [0.02, 1.316, 0.045], [0.026, 1.335, 0.028]];
  addMesh('heart', 'pulmonary-trunk', 'pulmonary', merge([
    T(pt, 0.0105, { radial: 14 }),
    T([pt[2], [0.045, 1.337, 0.012], [0.064, 1.33, 0.0]], 0.0078, { radial: 12 }),
    T([pt[2], [0.006, 1.332, 0.012], [-0.02, 1.33, 0.004], [-0.046, 1.326, 0.0]], 0.0078, { radial: 12 }),
  ]));
  addMesh('heart', 'vena-cava-stubs', 'vein', merge([
    T([[-0.029, 1.335, 0.018], [-0.03, 1.3, 0.017]], 0.0086, { radial: 12 }),
    T([[-0.026, 1.208, 0.004], [-0.029, 1.245, 0.01]], 0.0094, { radial: 12 }),
  ]));
  addMesh('heart', 'pulmonary-veins', 'artery', merge([
    T([[0.024, 1.298, -0.01], [0.05, 1.304, -0.014]], 0.0052),
    T([[0.024, 1.284, -0.01], [0.05, 1.278, -0.016]], 0.0052),
    T([[-0.004, 1.298, -0.012], [-0.04, 1.305, -0.014]], 0.0052),
    T([[-0.004, 1.284, -0.012], [-0.04, 1.278, -0.016]], 0.0052),
  ]));
  // coronary arteries projected on the surface
  const cor = (pts, r) => T(pts.map((p) => projectToSurface(flat, p, r * 0.5)), r, { radial: 6, segLen: 0.003 });
  addMesh('heart', 'coronary', 'artery', merge([
    cor([[0.006, 1.298, 0.04], [0.012, 1.296, 0.048], [0.018, 1.272, 0.068], [0.028, 1.248, 0.075], [0.04, 1.23, 0.074], [0.049, 1.216, 0.068]], 0.0016),
    cor([[0.012, 1.296, 0.048], [0.03, 1.29, 0.03], [0.045, 1.272, 0.012], [0.05, 1.25, -0.002]], 0.0014),
    cor([[-0.002, 1.296, 0.045], [-0.022, 1.285, 0.048], [-0.04, 1.262, 0.036], [-0.046, 1.236, 0.016], [-0.036, 1.218, 0.0]], 0.0015),
    cor([[0.028, 1.248, 0.075], [0.045, 1.25, 0.06], [0.058, 1.235, 0.04]], 0.001),
  ]));
  addMesh('heart', 'cardiac-veins', 'vein', merge([
    cor([[0.038, 1.28, 0.05], [0.032, 1.25, 0.072], [0.045, 1.225, 0.072]], 0.0011),
    cor([[0.0, 1.27, 0.065], [0.01, 1.24, 0.07], [0.022, 1.215, 0.066]], 0.0011),
  ]));
}

// ------------------------------------------------------------------ aorta
function aortaPath() {
  const { levels } = spineLayout();
  const pts = [[0.004, 1.288, 0.032], [0.003, 1.315, 0.034], [0.005, 1.34, 0.03], [0.012, 1.357, 0.018], [0.023, 1.357, 0.0], [0.028, 1.345, -0.017]];
  for (const L of levels) {
    const n = parseInt(L.name.slice(1));
    if (L.type === 'thoracic' && n >= 5) {
      const off = L.dims.bz + 0.009;
      const p = toWorld(L, 0.019 - (n - 5) * 0.0009, 0, off);
      pts.push(p);
    } else if (L.type === 'lumbar' && n <= 4) {
      const off = L.dims.bz + 0.011;
      pts.push(toWorld(L, 0.008, n === 4 ? 0.004 : 0, off));
    }
  }
  return pts;
}

function buildAorta() {
  const pts = aortaPath();
  const n = pts.length;
  const r = (t) => {
    const i = t * (n - 1);
    if (i < 3) return 0.0125;
    if (i < 6) return 0.0122 - (i - 3) * 0.0004;
    return Math.max(0.0084, 0.0108 - (i - 6) * 0.00017);
  };
  addMesh('aorta', 'aorta', 'artery', T(pts, r, { radial: 16, segLen: 0.004 }));
  return pts;
}

// ------------------------------------------------------------------ arteries
function armArteries(A) {
  const brachial = [[0.135, 1.392, -0.002], upperArmPt(A, 0.12, -0.022, 0.004), upperArmPt(A, 0.4, -0.02, 0.01), upperArmPt(A, 0.75, -0.012, 0.014), upperArmPt(A, 0.97, -0.002, 0.016), forearmPt(A, 0.06, 0.0, 0.014)];
  const s = forearmPt(A, 0.06, 0.0, 0.014);
  const parts = [
    T(brachial, (t) => 0.0032 - t * 0.0006, { radial: 8 }),
    T([s, forearmPt(A, 0.3, 0.012, 0.012), forearmPt(A, 0.7, 0.016, 0.011), forearmPt(A, 0.98, 0.016, 0.009), handPt(A, 0.022, 0.012, -0.004), handPt(A, 0.012, 0.035, 0.004), handPt(A, -0.012, 0.04, 0.004)], 0.0017, { radial: 7 }),
    T([s, forearmPt(A, 0.2, -0.012, 0.01), forearmPt(A, 0.6, -0.016, 0.009), forearmPt(A, 0.98, -0.016, 0.009), handPt(A, -0.016, 0.02, 0.011), handPt(A, -0.012, 0.05, 0.012), handPt(A, 0.006, 0.058, 0.012), handPt(A, 0.022, 0.05, 0.011)], 0.0017, { radial: 7 }),
  ];
  for (const [l, a] of [[0.027, 0.1], [0.0095, 0.105], [-0.0085, 0.1], [-0.026, 0.09]]) {
    parts.push(T([handPt(A, l * 0.5, 0.056, 0.012), handPt(A, l, a * 0.9, 0.008), handPt(A, l * 1.08, a + 0.065, 0.005)], 0.0008, { radial: 5 }));
  }
  parts.push(T([handPt(A, 0.012, 0.035, 0.006), handPt(A, 0.045, 0.066, 0.016), handPt(A, 0.056, 0.098, 0.017)], 0.0008, { radial: 5 }));
  return parts;
}

function legArteries(L, aEnd) {
  const fem0 = [0.08, 0.905, 0.048];
  const pop = shinPt(L, 0.08, 0.0, -0.022);
  return [
    T([[0.0, aEnd[1] + 0.002, aEnd[2]], [0.014, aEnd[1] - 0.018, aEnd[2] - 0.004], [0.028, 0.985, -0.002], [0.035, 0.965, 0.0]], 0.0056, { radial: 10 }),
    T([[0.035, 0.965, 0.0], [0.05, 0.945, 0.012], [0.068, 0.925, 0.03], fem0], 0.0046, { radial: 10 }),
    T([fem0, thighPt(L, 0.1, -0.01, 0.042), thighPt(L, 0.35, -0.018, 0.035), thighPt(L, 0.6, -0.02, 0.012), thighPt(L, 0.8, -0.012, -0.018), thighPt(L, 0.95, -0.002, -0.028), pop], (t) => 0.0039 - t * 0.0008, { radial: 9 }),
    T([pop, shinPt(L, 0.12, 0.012, -0.004), shinPt(L, 0.2, 0.012, 0.012), shinPt(L, 0.6, 0.006, 0.013), shinPt(L, 0.97, 0.002, 0.016), footPt(L, 0.04, -0.008, 0.048), footPt(L, 0.1, -0.015, 0.034), footPt(L, 0.14, -0.02, 0.022)], 0.0019, { radial: 7 }),
    T([pop, shinPt(L, 0.3, -0.006, -0.022), shinPt(L, 0.7, -0.012, -0.018), shinPt(L, 0.97, -0.018, -0.012), footPt(L, -0.015, -0.024, 0.035), footPt(L, 0.04, -0.012, 0.012), footPt(L, 0.11, 0.0, 0.01)], 0.0019, { radial: 7 }),
    T([[0.035, 0.965, 0.0], [0.04, 0.94, -0.02], [0.045, 0.92, -0.035]], 0.0034),
    T([thighPt(L, 0.1, -0.01, 0.042), thighPt(L, 0.2, 0.0, 0.02), thighPt(L, 0.45, 0.01, 0.0)], 0.0028),
  ];
}

function buildArteries(aorta) {
  const left = [];
  // neck & thorax (left side directly from arch)
  const carotidL = [[0.01, 1.356, 0.016], [0.017, 1.39, 0.022], [0.025, 1.43, 0.024], [0.03, 1.47, 0.022], [0.032, 1.51, 0.02], [0.033, 1.535, 0.018]];
  const headBranches = (bif) => [
    T([bif, [0.034, 1.56, 0.008], [0.03, 1.585, 0.006], [0.022, 1.6, 0.008], [0.013, 1.614, 0.01]], 0.0024),
    T([bif, [0.036, 1.555, 0.03], [0.04, 1.548, 0.046], [0.034, 1.57, 0.074], [0.02, 1.6, 0.08]], 0.0014, { radial: 6 }),
    T([[0.036, 1.555, 0.03], [0.05, 1.58, 0.012], [0.064, 1.605, 0.004], [0.068, 1.64, 0.012], [0.063, 1.675, 0.03]], 0.0013, { radial: 6 }),
  ];
  left.push(T(carotidL, 0.0034), ...headBranches(carotidL[carotidL.length - 1]));
  const subL = [[0.016, 1.354, 0.004], [0.022, 1.385, 0.008], [0.036, 1.415, 0.014], [0.06, 1.428, 0.016], [0.09, 1.425, 0.01], [0.115, 1.41, 0.002], [0.135, 1.392, -0.002]];
  left.push(T(subL, 0.0042));
  left.push(T([[0.036, 1.415, 0.014], [0.026, 1.45, -0.018], [0.024, 1.53, -0.02], [0.012, 1.575, -0.025]], 0.0017, { radial: 6 }));
  // right side: brachiocephalic trunk
  const right = [];
  const bct = [[-0.002, 1.352, 0.022], [-0.01, 1.38, 0.028], [-0.016, 1.402, 0.03]];
  right.push(T(bct, 0.0056, { radial: 10 }));
  const carotidR = [[-0.016, 1.402, 0.03], [-0.025, 1.43, 0.025], [-0.03, 1.47, 0.022], [-0.032, 1.51, 0.02], [-0.033, 1.535, 0.018]];
  right.push(T(carotidR, 0.0034));
  for (const g of headBranches([0.033, 1.535, 0.018])) right.push(mirrorX(g));
  right.push(T([[-0.016, 1.402, 0.03], [-0.036, 1.418, 0.02], [-0.06, 1.428, 0.016], [-0.09, 1.425, 0.01], [-0.115, 1.41, 0.002], [-0.135, 1.392, -0.002]], 0.0042));
  right.push(T([[-0.036, 1.418, 0.02], [-0.026, 1.45, -0.018], [-0.024, 1.53, -0.02], [-0.012, 1.575, -0.025]], 0.0017, { radial: 6 }));
  // limbs (left built, mirrored)
  const A = arm(1), Lg = leg(1);
  const limbs = merge([...armArteries(A), ...legArteries(Lg, aorta[aorta.length - 1])]);
  // abdominal branches from the aorta
  const { levels } = spineLayout();
  const lv = (name) => levels.find((l) => l.name === name);
  const front = (name, dx = 0, dy = 0) => {
    const L = lv(name);
    return toWorld(L, dx, dy, L.dims.bz + 0.01);
  };
  const celiac = front('T12', 0.004, -0.004);
  const c2 = add(celiac, [0, 0.0, 0.022]);
  const abd = [
    T([celiac, c2], 0.0035),
    T([c2, [-0.02, 1.142, 0.038], [-0.045, 1.135, 0.035]], 0.0022, { radial: 6 }),
    T([c2, [0.03, 1.14, 0.018], [0.06, 1.13, -0.012], [0.08, 1.125, -0.03]], 0.0024, { radial: 6 }),
    T([c2, [0.018, 1.158, 0.032], [0.032, 1.165, 0.03]], 0.0016, { radial: 6 }),
  ];
  const sma = front('L1', 0.002, 0.004);
  abd.push(T([sma, add(sma, [0, -0.012, 0.025]), [-0.004, 1.05, 0.045], [-0.02, 0.99, 0.055], [-0.04, 0.96, 0.045]], 0.0032));
  for (const [a, b] of [[[-0.004, 1.05, 0.045], [0.04, 1.02, 0.06]], [[-0.01, 1.02, 0.05], [0.03, 0.97, 0.06]], [[-0.004, 1.05, 0.045], [-0.05, 1.03, 0.05]]]) abd.push(T([a, lerpPt(a, b, 0.5, 0.01), b], 0.0016, { radial: 6 }));
  const ren = front('L1', 0, -0.012);
  abd.push(T([add(ren, [0.008, 0, -0.006]), [0.03, ren[1] - 0.004, -0.02], [0.046, 1.088, -0.032]], 0.0032));
  abd.push(T([add(ren, [-0.008, 0, -0.006]), [-0.03, ren[1] - 0.01, -0.02], [-0.048, 1.073, -0.032]], 0.0032));
  const ima = front('L3', 0.006, 0);
  abd.push(T([ima, add(ima, [0.012, -0.012, 0.018]), [0.045, 0.98, 0.03], [0.06, 0.95, 0.01]], 0.0019, { radial: 6 }));
  addMesh('arteries', 'arteries-trunk', 'artery', merge([...left, ...right, ...abd]));
  addMesh('arteries', 'arteries-limbs-L', 'artery', limbs);
  addMesh('arteries', 'arteries-limbs-R', 'artery', mirrorX(limbs));
}

function lerpPt(a, b, t, bulge) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - bulge, a[2] + (b[2] - a[2]) * t + bulge];
}

// ------------------------------------------------------------------ veins
function buildVeins() {
  const A = arm(1), L = leg(1);
  const trunk = [];
  trunk.push(T([[-0.022, 1.365, 0.026], [-0.027, 1.33, 0.021], [-0.03, 1.295, 0.017]], 0.0098, { radial: 14 }));
  trunk.push(T([[-0.036, 1.41, 0.018], [-0.03, 1.39, 0.022], [-0.022, 1.365, 0.026]], 0.007, { radial: 12 }));
  trunk.push(T([[0.04, 1.41, 0.018], [0.02, 1.393, 0.036], [0.0, 1.382, 0.038], [-0.022, 1.365, 0.026]], 0.0064, { radial: 12 }));
  // IVC along right side of vertebral bodies
  const { levels } = spineLayout();
  const ivc = [];
  for (const name of ['L5', 'L4', 'L3', 'L2', 'L1', 'T12']) {
    const lv = levels.find((l) => l.name === name);
    ivc.push(toWorld(lv, -0.019, 0, lv.dims.bz + 0.012));
  }
  ivc.push([-0.022, 1.16, 0.0], [-0.025, 1.185, 0.004], [-0.027, 1.212, 0.005]);
  trunk.push(T(ivc, 0.0104, { radial: 14 }));
  const l5 = ivc[0];
  // renal veins
  trunk.push(T([[0.044, 1.088, -0.03], [0.022, 1.09, -0.005], [-0.012, ivc[3][1] + 0.004, ivc[3][2] + 0.002]], 0.0042));
  trunk.push(T([[-0.046, 1.074, -0.03], [-0.028, 1.077, -0.012], [-0.019, ivc[3][1], ivc[3][2]]], 0.0042));
  // hepatic veins
  trunk.push(T([[-0.06, 1.17, 0.02], [-0.04, 1.18, 0.01], [-0.026, 1.19, 0.004]], 0.004));
  trunk.push(T([[0.02, 1.18, 0.03], [-0.01, 1.188, 0.014], [-0.025, 1.195, 0.006]], 0.0036));
  // common iliac veins
  trunk.push(T([l5, [0.012, l5[1] - 0.014, l5[2] - 0.006], [0.036, 0.962, -0.008]], 0.0062, { radial: 10 }));
  trunk.push(T([l5, [-0.024, l5[1] - 0.012, l5[2] - 0.002], [-0.036, 0.962, -0.006]], 0.0062, { radial: 10 }));
  // left side neck/arm/leg veins (mirrored for right)
  const side = [];
  side.push(T([[0.04, 1.41, 0.018], [0.042, 1.45, 0.02], [0.043, 1.5, 0.016], [0.043, 1.55, 0.006], [0.044, 1.58, -0.005]], 0.0054, { radial: 10 }));
  side.push(T([[0.06, 1.425, 0.012], [0.058, 1.48, 0.012], [0.055, 1.54, 0.01], [0.058, 1.575, 0.0]], 0.0024, { radial: 6 }));
  side.push(T([[0.04, 1.41, 0.018], [0.07, 1.418, 0.02], [0.1, 1.415, 0.016], [0.125, 1.402, 0.01], [0.14, 1.385, 0.006]], 0.0055, { radial: 10 }));
  side.push(T([[0.14, 1.385, 0.006], upperArmPt(A, 0.2, -0.026, 0.0), upperArmPt(A, 0.55, -0.03, 0.004), upperArmPt(A, 0.9, -0.03, 0.01), forearmPt(A, 0.05, -0.022, 0.012), forearmPt(A, 0.5, -0.022, 0.006), forearmPt(A, 0.95, -0.017, -0.006), handPt(A, -0.012, 0.04, -0.01)], 0.0026, { radial: 7 }));
  side.push(T([[0.135, 1.395, 0.012], [0.13, 1.405, 0.03], upperArmPt(A, 0.2, 0.022, 0.026), upperArmPt(A, 0.55, 0.024, 0.02), upperArmPt(A, 0.92, 0.024, 0.016), forearmPt(A, 0.2, 0.023, 0.011), forearmPt(A, 0.6, 0.021, 0.006), forearmPt(A, 0.95, 0.019, -0.006), handPt(A, 0.02, 0.04, -0.01)], 0.0024, { radial: 7 }));
  side.push(T([forearmPt(A, 0.03, 0.024, 0.016), upperArmPt(A, 0.97, 0.0, 0.022), upperArmPt(A, 0.9, -0.029, 0.012)], 0.002, { radial: 6 }));
  side.push(T([handPt(A, -0.012, 0.04, -0.01), handPt(A, 0.0, 0.062, -0.01), handPt(A, 0.02, 0.04, -0.01)], 0.0014, { radial: 6 }));
  // leg
  side.push(T([[0.036, 0.962, -0.008], [0.048, 0.94, 0.005], [0.062, 0.92, 0.025], [0.072, 0.902, 0.045], thighPt(L, 0.1, -0.022, 0.04), thighPt(L, 0.35, -0.028, 0.03), thighPt(L, 0.6, -0.026, 0.008), thighPt(L, 0.8, -0.016, -0.022), thighPt(L, 0.95, 0.004, -0.032), shinPt(L, 0.1, 0.004, -0.028), shinPt(L, 0.4, 0.0, -0.03)], (t) => 0.0048 - t * 0.0014, { radial: 9 }));
  side.push(T([[0.07, 0.886, 0.05], thighPt(L, 0.2, -0.04, 0.035), thighPt(L, 0.5, -0.05, 0.02), thighPt(L, 0.85, -0.046, -0.008), shinPt(L, 0.05, -0.042, -0.012), shinPt(L, 0.4, -0.034, 0.0), shinPt(L, 0.85, -0.019, 0.009), shinPt(L, 0.98, -0.017, 0.013), footPt(L, 0.05, -0.022, 0.036), footPt(L, 0.1, -0.018, 0.043), footPt(L, 0.12, 0.01, 0.038), footPt(L, 0.09, 0.034, 0.028)], 0.0023, { radial: 7, segLen: 0.006 }));
  side.push(T([shinPt(L, 0.97, 0.017, -0.015), shinPt(L, 0.6, 0.006, -0.033), shinPt(L, 0.2, 0.0, -0.036), thighPt(L, 0.97, 0.0, -0.034)], 0.002, { radial: 6 }));
  const sideG = merge(side);
  addMesh('veins', 'veins-trunk', 'vein', merge(trunk));
  addMesh('veins', 'veins-L', 'vein', sideG);
  addMesh('veins', 'veins-R', 'vein', mirrorX(sideG));
}

// ------------------------------------------------------------------ spleen
function buildSpleen() {
  const dir = norm([0.15, 0.7, -0.7]);
  const R = basisFromY(dir, [0.6, 0, 0.8]);
  const base = ellipsoid([0.098, 1.13, -0.048], [0.017, 0.05, 0.031], R);
  const f = (x, y, z) => smax(base(x, y, z), -(Math.hypot(x - 0.062, y - 1.125, z + 0.028) - 0.032), 0.01);
  addMesh('spleen', 'spleen', 'spleen', sdfMesh(f, [0.06, 1.07, -0.1], [0.13, 1.19, 0.0], 0.0012, { tris: 5000, maxError: 0.0006, label: 'spleen' }));
}

export async function build() {
  out.length = 0;
  buildHeart();
  const aorta = buildAorta();
  buildArteries(aorta);
  buildVeins();
  buildSpleen();
  return out;
}
