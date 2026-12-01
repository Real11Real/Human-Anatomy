// Vertebral column layout shared by the skeleton, nervous and circulatory builders.
import { CatmullRomCurve3, Vector3 } from 'three';

export const SPINE_PTS = [
  [1.578, -0.016],
  [1.53, -0.018],
  [1.48, -0.018],
  [1.445, -0.025],
  [1.40, -0.036],
  [1.33, -0.047],
  [1.26, -0.051],
  [1.19, -0.046],
  [1.14, -0.037],
  [1.08, -0.026],
  [1.03, -0.021],
  [0.99, -0.028],
  [0.968, -0.036],
];

const lerp = (a, b, t) => a + (b - a) * t;

let cached = null;
export function spineLayout() {
  if (cached) return cached;
  const curve = new CatmullRomCurve3(SPINE_PTS.map(([y, z]) => new Vector3(0, y, z)), false, 'centripetal');
  const L = curve.getLength();
  const levels = [];
  // [name, type, bodyHeight, discBelow]
  const spec = [];
  spec.push(['C1', 'atlas', 0.01, 0.003]);
  spec.push(['C2', 'axis', 0.014, 0.004]);
  for (let i = 3; i <= 6; i++) spec.push(['C' + i, 'cervical', 0.012, 0.0042]);
  spec.push(['C7', 'cervical', 0.013, 0.0045]);
  for (let i = 1; i <= 12; i++) spec.push(['T' + i, 'thoracic', lerp(0.0155, 0.0215, (i - 1) / 11), lerp(0.0042, 0.0062, (i - 1) / 11)]);
  const lh = [0.0235, 0.0245, 0.0255, 0.0255, 0.0245];
  const ld = [0.009, 0.0098, 0.0105, 0.011, 0.0112];
  for (let i = 1; i <= 5; i++) spec.push(['L' + i, 'lumbar', lh[i - 1], ld[i - 1]]);
  const total = spec.reduce((a, s) => a + s[2] + s[3], 0);
  const k = L / total;
  let acc = 0;
  for (let idx = 0; idx < spec.length; idx++) {
    const [name, type, h, disc] = spec[idx];
    const sMid = (acc + (h * k) / 2) / L;
    const p = curve.getPointAt(sMid);
    const tan = curve.getTangentAt(sMid).negate(); // up the spine
    const v = [tan.x, tan.y, tan.z];
    const u = [1, 0, 0];
    // w = u x v (anterior)
    const wx = u[1] * v[2] - u[2] * v[1], wy = u[2] * v[0] - u[0] * v[2], wz = u[0] * v[1] - u[1] * v[0];
    const wl = Math.hypot(wx, wy, wz);
    const W = [wx / wl, wy / wl, wz / wl];
    // dimensions
    let t = 0;
    let dims;
    if (type === 'thoracic') {
      t = (parseInt(name.slice(1)) - 1) / 11;
      dims = { bx: lerp(0.0115, 0.0165, t), bz: lerp(0.0092, 0.0138, t), fr: lerp(0.0068, 0.0062, t), sl: lerp(0.022, 0.026, t), sd: lerp(0.014, 0.008, t), tl: lerp(0.021, 0.016, t), tb: lerp(0.008, 0.012, t), rArch: 0.0028 };
    } else if (type === 'lumbar') {
      t = (parseInt(name.slice(1)) - 1) / 4;
      dims = { bx: lerp(0.0195, 0.0235, t), bz: lerp(0.0148, 0.0165, t), fr: lerp(0.0078, 0.0088, t), sl: 0.024, sd: 0.004, tl: lerp(0.024, 0.026, t), tb: 0.004, rArch: 0.0036 };
    } else if (type === 'cervical') {
      const n = parseInt(name.slice(1));
      dims = { bx: lerp(0.0085, 0.0105, (n - 3) / 4), bz: 0.0075, fr: 0.0078, sl: n === 7 ? 0.023 : lerp(0.01, 0.014, (n - 3) / 3), sd: 0.006, tl: 0.013, tb: 0.002, rArch: 0.0024 };
    } else {
      dims = { bx: 0.0095, bz: 0.0078, fr: 0.0085, sl: 0.008, sd: 0.002, tl: 0.02, tb: 0.002, rArch: 0.0026 };
    }
    dims.bh = (h * k) / 2;
    const discH = disc * k;
    levels.push({ name, type, center: [p.x, p.y, p.z], u, v, w: W, dims, discH });
    acc += (h + disc) * k;
  }
  // canal centreline (for spinal cord)
  const canal = levels.map((l) => {
    const off = l.dims.bz + l.dims.fr * 0.95;
    return [l.center[0] - l.w[0] * off, l.center[1] - l.w[1] * off, l.center[2] - l.w[2] * off];
  });
  cached = { curve, levels, canal, length: L };
  return cached;
}

// convert world point to vertebra-local (u lateral, v up, w anterior)
export function toLocal(level, x, y, z) {
  const dx = x - level.center[0], dy = y - level.center[1], dz = z - level.center[2];
  const { u, v, w } = level;
  return [dx * u[0] + dy * u[1] + dz * u[2], dx * v[0] + dy * v[1] + dz * v[2], dx * w[0] + dy * w[1] + dz * w[2]];
}

export function toWorld(level, a, b, c) {
  const { u, v, w, center } = level;
  return [
    center[0] + u[0] * a + v[0] * b + w[0] * c,
    center[1] + u[1] * a + v[1] * b + w[1] * c,
    center[2] + u[2] * a + v[2] * b + w[2] * c,
  ];
}
