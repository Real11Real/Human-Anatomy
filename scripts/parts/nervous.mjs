// Nervous system: cerebrum, cerebellum, brainstem, spinal cord (+roots, intercostal nerves), limb nerves.
import { sphere, ellipsoid, capsule, roundCone, sunion, smin, smax, chain, norm, sub, add, scale, lerp3, smoothstep } from '../lib/sdf.mjs';
import { createNoise3D } from '../lib/noise.mjs';
import { sdfMesh } from '../lib/build.mjs';
import { merge, mirrorX, tube } from '../lib/mesh.mjs';
import { arm, handPt, upperArmPt, forearmPt, leg, footPt, thighPt, shinPt } from './body.mjs';
import { spineLayout, toWorld } from './spine.mjs';

const out = [];
const addMesh = (part, name, mat, geo) => out.push({ part, name, mat, geo });
const addPair = (part, name, mat, geo) => {
  addMesh(part, name + '-L', mat, geo);
  addMesh(part, name + '-R', mat, mirrorX(geo));
};

function buildBrain() {
  const noise = createNoise3D(7);
  const noise2 = createNoise3D(11);
  // ---- cerebral hemisphere (left, x > 0)
  const base = sunion(
    0.02,
    ellipsoid([0.022, 1.676, -0.01], [0.04, 0.056, 0.076]),
    ellipsoid([0.02, 1.664, 0.034], [0.039, 0.044, 0.04]),
    ellipsoid([0.043, 1.628, 0.002], [0.021, 0.022, 0.044]),
    ellipsoid([0.018, 1.656, -0.058], [0.033, 0.036, 0.028]),
  );
  const sylvian = (x, y, z) => {
    // groove between temporal lobe and frontal/parietal
    const n = norm([0, 1, 0.38]);
    const dist = (y - 1.646) * n[1] + (z - 0.02) * n[2];
    const lateral = smoothstep(0.03, 0.05, x) * (1 - smoothstep(0.02, 0.045, Math.abs(z - 0.0)));
    return lateral * 0.004 * Math.exp(-(dist * dist) / (0.0018 * 0.0018));
  };
  const gyri = (x, y, z) => {
    // meandering "fingerprint" stripes: level sets of a strongly warped linear phase
    const f = 55;
    const warp = noise(x * f, y * f, z * f) + 0.3 * noise2(x * f * 2.2, y * f * 2.2, z * f * 2.2);
    const phase = 490 * (0.82 * z + 0.45 * y + 0.35 * x + 0.017 * warp);
    const s = Math.sin(phase);
    const ridge = 0.5 + 0.5 * s;
    const groove = Math.exp(-((s + 1) * (s + 1)) / 0.18);
    return 0.0024 * groove - 0.0012 * Math.sqrt(ridge);
  };
  const hemi = (x, y, z) => {
    let d = base(x, y, z);
    if (d < 0.01) d += gyri(x, y, z) + sylvian(x, y, z);
    d = smax(d, 0.0016 - x, 0.004); // medial surface (longitudinal fissure)
    d = smax(d, 1.6 - y, 0.01);
    return d;
  };
  addPair('cerebrum', 'hemisphere', 'brain', sdfMesh(hemi, [-0.002, 1.595, -0.098], [0.072, 1.745, 0.08], 0.0009, { tris: 26000, maxError: 0.0003, safety: 5, label: 'cerebrum' }));

  // ---- cerebellum
  const cb = sunion(
    0.012,
    ellipsoid([0.022, 1.604, -0.055], [0.028, 0.02, 0.026]),
    ellipsoid([-0.022, 1.604, -0.055], [0.028, 0.02, 0.026]),
    ellipsoid([0, 1.604, -0.052], [0.012, 0.02, 0.024]),
  );
  const cbF = (x, y, z) => {
    let d = cb(x, y, z);
    if (d < 0.006) {
      const r = Math.hypot(x * 0.6, y - 1.618, z + 0.036);
      const s = Math.sin(r * 2100 + 2.0 * noise(x * 60, y * 60, z * 60));
      d += 0.0011 * Math.exp(-(s + 1) * (s + 1) * 6);
    }
    d = smax(d, y - 1.623, 0.006);
    return d;
  };
  addMesh('cerebellum', 'cerebellum', 'brain', sdfMesh(cbF, [-0.06, 1.578, -0.09], [0.06, 1.63, -0.024], 0.0007, { tris: 16000, maxError: 0.0003, safety: 4, label: 'cerebellum' }));

  // ---- brainstem (midbrain, pons, medulla)
  const bs = sunion(
    0.006,
    chain([[0, 1.645, -0.016], [0, 1.618, -0.02], [0, 1.588, -0.028], [0, 1.566, -0.031]], [0.0105, 0.0105, 0.0082, 0.0066], 0.004),
    ellipsoid([0, 1.607, -0.013], [0.0145, 0.0105, 0.0105]),
    capsule([0.007, 1.642, -0.014], [0.014, 1.656, -0.004], 0.0062),
    capsule([-0.007, 1.642, -0.014], [-0.014, 1.656, -0.004], 0.0062),
    ellipsoid([0.0035, 1.582, -0.02], [0.003, 0.009, 0.003]),
    ellipsoid([-0.0035, 1.582, -0.02], [0.003, 0.009, 0.003]),
  );
  addMesh('brainstem', 'brainstem', 'brain', sdfMesh(bs, [-0.03, 1.556, -0.048], [0.03, 1.665, 0.008], 0.0007, { tris: 5000, maxError: 0.0003, label: 'brainstem' }));
}

function buildSpinalCord() {
  const { levels, canal } = spineLayout();
  const L1 = levels.findIndex((l) => l.name === 'L1');
  const pts = [[0, 1.568, -0.031]];
  for (let i = 0; i <= L1 + 1; i++) pts.push(canal[i]);
  const n = pts.length;
  const rad = (t) => {
    const i = t * (n - 1);
    let r = 0.0042;
    r += 0.0011 * Math.exp(-Math.pow((i - 6) / 2.5, 2)); // cervical enlargement
    r += 0.0007 * Math.exp(-Math.pow((i - (L1 - 1)) / 1.5, 2)); // lumbar enlargement
    if (i > L1) r *= Math.max(0.35, 1 - (i - L1) * 0.6);
    return r;
  };
  const cord = tube(pts, rad, { radial: 12, segLen: 0.004, caps: 'round' });
  // cauda equina
  const cauda = [];
  const lower = canal.slice(L1 + 1);
  const sacral = [[0, 0.95, -0.058], [0, 0.92, -0.07]];
  for (let k = 0; k < 8; k++) {
    const ox = ((k % 4) - 1.5) * 0.0018, oz = (k < 4 ? -1 : 1) * 0.0012;
    const p = lower.map((c, j) => [c[0] + ox * (1 + j * 0.25), c[1], c[2] + oz]);
    p.push([sacral[0][0] + ox * 3, sacral[0][1], sacral[0][2] + oz], [sacral[1][0] + ox * 4, sacral[1][1], sacral[1][2]]);
    cauda.push(tube(p, 0.0008, { radial: 6, segLen: 0.006, caps: 'round', capSegments: 1 }));
  }
  // spinal nerve roots (both sides) + intercostal nerves
  const roots = [];
  for (let i = 1; i < levels.length; i++) {
    const L = levels[i];
    const below = toWorld(L, 0, -L.dims.bh - L.discH * 0.5, -(L.dims.bz + L.dims.fr * 0.9));
    for (const s of [1, -1]) {
      const a = [below[0] + s * 0.003, below[1], below[2]];
      const b = toWorld(L, s * (L.dims.fr + 0.012), -L.dims.bh - L.discH * 0.5 - 0.004, -(L.dims.bz + L.dims.fr * 0.6));
      const c = toWorld(L, s * (L.dims.fr + 0.026), -L.dims.bh - L.discH * 0.5 - 0.012, -(L.dims.bz * 0.2));
      roots.push(tube([a, b, c], 0.0013, { radial: 6, segLen: 0.004, caps: 'round', capSegments: 1 }));
    }
  }
  addMesh('spinal-cord', 'cord', 'nerve', merge([cord, ...cauda]));
  addMesh('spinal-cord', 'roots', 'nerve', merge(roots));
}

function buildIntercostal() {
  const { levels } = spineLayout();
  const thoracic = levels.filter((l) => l.type === 'thoracic');
  const nerves = [];
  const W = [0.056, 0.083, 0.1, 0.112, 0.12, 0.126, 0.13, 0.132, 0.131, 0.127, 0.118];
  for (let i = 0; i < 11; i++) {
    const L = thoracic[i];
    const c = L.center;
    const y0 = c[1] - 0.018;
    const pts = [
      [0.026, y0 + 0.002, c[2] - 0.012],
      [0.05, y0 - 0.006, c[2] - 0.03],
      [W[i] * 0.92, y0 - 0.04, -0.03],
      [W[i] * 0.95, y0 - 0.065, 0.01],
      [W[i] * 0.75, y0 - 0.085, 0.05],
    ];
    nerves.push(tube(pts, 0.0011, { radial: 6, segLen: 0.006, caps: 'round', capSegments: 1 }));
  }
  return merge(nerves);
}

function buildArmNerves() {
  const A = arm(1);
  const n = [];
  const plexus = [[0.03, 1.475, -0.02], [0.06, 1.445, -0.005], [0.1, 1.415, 0.002], [0.135, 1.39, 0.004]];
  // median nerve
  n.push(tube([...plexus, upperArmPt(A, 0.25, -0.02, 0.012), upperArmPt(A, 0.6, -0.018, 0.012), upperArmPt(A, 0.95, -0.006, 0.014),
    forearmPt(A, 0.15, 0.0, 0.012), forearmPt(A, 0.55, 0.0, 0.01), forearmPt(A, 0.95, 0.002, 0.009), handPt(A, 0.004, 0.03, 0.011)], (t) => 0.0021 - t * 0.0006, { radial: 7, segLen: 0.006 }));
  // ulnar nerve
  n.push(tube([plexus[2], plexus[3], upperArmPt(A, 0.25, -0.024, 0.006), upperArmPt(A, 0.6, -0.026, -0.004), upperArmPt(A, 0.95, -0.03, -0.012),
    forearmPt(A, 0.1, -0.018, -0.004), forearmPt(A, 0.55, -0.015, 0.004), forearmPt(A, 0.97, -0.016, 0.006), handPt(A, -0.016, 0.03, 0.009)], (t) => 0.0019 - t * 0.0005, { radial: 7, segLen: 0.006 }));
  // radial nerve (spiral groove behind humerus)
  n.push(tube([plexus[2], plexus[3], upperArmPt(A, 0.22, -0.012, -0.016), upperArmPt(A, 0.45, 0.004, -0.02), upperArmPt(A, 0.7, 0.019, -0.008), upperArmPt(A, 0.95, 0.017, 0.008),
    forearmPt(A, 0.15, 0.016, 0.008), forearmPt(A, 0.6, 0.019, 0.004), forearmPt(A, 0.92, 0.022, -0.004), handPt(A, 0.03, 0.03, -0.008)], (t) => 0.0021 - t * 0.0007, { radial: 7, segLen: 0.006 }));
  // axillary nerve (short, to deltoid)
  n.push(tube([plexus[3], upperArmPt(A, 0.12, 0.0, -0.02), upperArmPt(A, 0.22, 0.02, -0.006)], 0.0013, { radial: 6, segLen: 0.005 }));
  // digital branches
  const digits = [[0.027, 0.1], [0.0095, 0.105], [-0.0085, 0.1], [-0.026, 0.09]];
  for (const [l, a] of digits) n.push(tube([handPt(A, l * 0.4, 0.035, 0.012), handPt(A, l, a * 0.85, 0.009), handPt(A, l * 1.08, a + 0.06, 0.006)], 0.0007, { radial: 5, segLen: 0.006 }));
  n.push(tube([handPt(A, 0.01, 0.035, 0.012), handPt(A, 0.044, 0.066, 0.017), handPt(A, 0.057, 0.1, 0.018)], 0.0007, { radial: 5, segLen: 0.006 }));
  return merge(n);
}

function buildLegNerves() {
  const L = leg(1);
  const sc = [];
  // sciatic: sacral plexus → greater sciatic notch → back of thigh
  const sciaticPath = [[0.022, 0.95, -0.05], [0.045, 0.925, -0.058], [0.068, 0.9, -0.062], [0.095, 0.87, -0.055], thighPt(L, 0.15, 0.002, -0.044), thighPt(L, 0.45, 0.0, -0.038), thighPt(L, 0.78, 0.0, -0.032)];
  sc.push(tube(sciaticPath, (t) => 0.0042 - t * 0.0008, { radial: 10, segLen: 0.006 }));
  const split = thighPt(L, 0.78, 0.0, -0.032);
  // tibial nerve
  sc.push(tube([split, thighPt(L, 0.98, -0.002, -0.035), shinPt(L, 0.1, -0.002, -0.026), shinPt(L, 0.5, -0.006, -0.022), shinPt(L, 0.9, -0.016, -0.016), footPt(L, -0.012, -0.024, 0.04), footPt(L, 0.03, -0.012, 0.014), footPt(L, 0.11, -0.012, 0.01)], (t) => 0.0032 - t * 0.0015, { radial: 8, segLen: 0.006 }));
  // common peroneal → around fibular neck → front of leg
  sc.push(tube([split, thighPt(L, 0.95, 0.024, -0.03), shinPt(L, 0.06, 0.04, -0.02), shinPt(L, 0.14, 0.043, -0.002), shinPt(L, 0.3, 0.03, 0.012), shinPt(L, 0.7, 0.016, 0.016), shinPt(L, 0.98, 0.008, 0.02), footPt(L, 0.05, 0.0, 0.05), footPt(L, 0.12, -0.01, 0.03)], (t) => 0.0026 - t * 0.0012, { radial: 8, segLen: 0.006 }));
  // femoral nerve (front of thigh)
  const fem = [[0.03, 1.02, -0.02], [0.05, 0.97, -0.005], [0.07, 0.93, 0.03], [0.082, 0.9, 0.05]];
  sc.push(tube(fem, 0.0026, { radial: 8, segLen: 0.006 }));
  sc.push(tube([fem[3], thighPt(L, 0.12, 0.01, 0.052), thighPt(L, 0.35, 0.022, 0.05)], 0.0015, { radial: 6, segLen: 0.006 }));
  sc.push(tube([fem[3], thighPt(L, 0.15, -0.012, 0.05), thighPt(L, 0.4, -0.006, 0.054), thighPt(L, 0.6, -0.002, 0.05)], 0.0015, { radial: 6, segLen: 0.006 }));
  // saphenous (medial leg)
  sc.push(tube([thighPt(L, 0.15, -0.012, 0.05), thighPt(L, 0.6, -0.03, 0.02), thighPt(L, 0.98, -0.042, -0.002), shinPt(L, 0.4, -0.028, 0.004), shinPt(L, 0.95, -0.021, 0.01)], 0.0011, { radial: 6, segLen: 0.008 }));
  return merge(sc);
}

export async function build() {
  out.length = 0;
  buildBrain();
  buildSpinalCord();
  addPair('spinal-cord', 'intercostal', 'nerve', buildIntercostal());
  addPair('arm-nerves', 'arm-nerves', 'nerve', buildArmNerves());
  addPair('sciatic', 'leg-nerves', 'nerve', buildLegNerves());
  return out;
}
