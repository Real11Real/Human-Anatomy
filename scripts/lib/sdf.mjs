// Signed distance field primitives and operators.
// All SDFs are closures (x, y, z) => distance (metres). Negative = inside.
// Formulas follow Inigo Quilez's well known distance-function references.

const sqrt = Math.sqrt;
const abs = Math.abs;
const max = Math.max;
const min = Math.min;

// ---------------------------------------------------------------- helpers
export function smin(a, b, k) {
  if (k <= 0) return a < b ? a : b;
  const h = max(k - abs(a - b), 0) / k;
  return (a < b ? a : b) - h * h * k * 0.25;
}
export function smax(a, b, k) {
  return -smin(-a, -b, k);
}

// Rotation matrix (row-major 3x3, world->local) from a local basis.
// ex, ey, ez are unit vectors (world space) of the local axes.
export function basis(ex, ey, ez) {
  return [ex[0], ex[1], ex[2], ey[0], ey[1], ey[2], ez[0], ez[1], ez[2]];
}

// Build an orthonormal basis whose local Y axis points along `dir`,
// keeping local Z as close as possible to `zHint`.
export function basisFromY(dir, zHint = [0, 0, 1]) {
  const ey = norm(dir);
  let ez = sub(zHint, scale(ey, dot(zHint, ey)));
  if (len(ez) < 1e-6) ez = sub([1, 0, 0], scale(ey, ey[0]));
  ez = norm(ez);
  const ex = cross(ey, ez);
  return basis(ex, ey, ez);
}

// Rotation (world->local) for euler angles (radians) applied as R = Rz*Ry*Rx (local->world)
export function eulerBasis(rx, ry, rz) {
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);
  // local->world matrix M = Rz * Ry * Rx (column vectors are local axes in world)
  const m00 = cz * cy, m01 = cz * sy * sx - sz * cx, m02 = cz * sy * cx + sz * sx;
  const m10 = sz * cy, m11 = sz * sy * sx + cz * cx, m12 = sz * sy * cx - cz * sx;
  const m20 = -sy, m21 = cy * sx, m22 = cy * cx;
  // world->local = transpose
  return [m00, m10, m20, m01, m11, m21, m02, m12, m22];
}

export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const len = (a) => sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
export const norm = (a) => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mirror = (p) => [-p[0], p[1], p[2]];

// ---------------------------------------------------------------- primitives
export function sphere(c, r) {
  const cx = c[0], cy = c[1], cz = c[2];
  return (x, y, z) => {
    const dx = x - cx, dy = y - cy, dz = z - cz;
    return sqrt(dx * dx + dy * dy + dz * dz) - r;
  };
}

// Approximate ellipsoid distance (bound), optional rotation (world->local 3x3).
export function ellipsoid(c, r, rot = null) {
  const cx = c[0], cy = c[1], cz = c[2];
  const ix = 1 / r[0], iy = 1 / r[1], iz = 1 / r[2];
  const ix2 = ix * ix, iy2 = iy * iy, iz2 = iz * iz;
  const rmin = min(r[0], r[1], r[2]);
  if (!rot) {
    return (x, y, z) => {
      const px = x - cx, py = y - cy, pz = z - cz;
      const a = px * ix, b = py * iy, cc = pz * iz;
      const k0 = sqrt(a * a + b * b + cc * cc);
      const d = px * ix2, e = py * iy2, f = pz * iz2;
      const k1 = sqrt(d * d + e * e + f * f);
      if (k1 < 1e-9) return -rmin;
      return (k0 * (k0 - 1)) / k1;
    };
  }
  const [r00, r01, r02, r10, r11, r12, r20, r21, r22] = rot;
  return (x, y, z) => {
    const wx = x - cx, wy = y - cy, wz = z - cz;
    const px = r00 * wx + r01 * wy + r02 * wz;
    const py = r10 * wx + r11 * wy + r12 * wz;
    const pz = r20 * wx + r21 * wy + r22 * wz;
    const a = px * ix, b = py * iy, cc = pz * iz;
    const k0 = sqrt(a * a + b * b + cc * cc);
    const d = px * ix2, e = py * iy2, f = pz * iz2;
    const k1 = sqrt(d * d + e * e + f * f);
    if (k1 < 1e-9) return -rmin;
    return (k0 * (k0 - 1)) / k1;
  };
}

// Capsule between a and b with radius r
export function capsule(a, b, r) {
  const ax = a[0], ay = a[1], az = a[2];
  const bax = b[0] - ax, bay = b[1] - ay, baz = b[2] - az;
  const bb = bax * bax + bay * bay + baz * baz || 1e-12;
  return (x, y, z) => {
    const pax = x - ax, pay = y - ay, paz = z - az;
    let h = (pax * bax + pay * bay + paz * baz) / bb;
    h = h < 0 ? 0 : h > 1 ? 1 : h;
    const dx = pax - bax * h, dy = pay - bay * h, dz = paz - baz * h;
    return sqrt(dx * dx + dy * dy + dz * dz) - r;
  };
}

// Round cone (capsule with different radii) — exact distance (IQ)
export function roundCone(a, b, r1, r2) {
  const ax = a[0], ay = a[1], az = a[2];
  const bax = b[0] - ax, bay = b[1] - ay, baz = b[2] - az;
  const l2 = bax * bax + bay * bay + baz * baz;
  const rr = r1 - r2;
  const a2 = l2 - rr * rr;
  const il2 = 1 / l2;
  const sgnrr = Math.sign(rr);
  return (x, y, z) => {
    const pax = x - ax, pay = y - ay, paz = z - az;
    const yy = pax * bax + pay * bay + paz * baz;
    const zz = yy - l2;
    const qx = pax * l2 - bax * yy, qy = pay * l2 - bay * yy, qz = paz * l2 - baz * yy;
    const x2 = qx * qx + qy * qy + qz * qz;
    const y2 = yy * yy * l2;
    const z2 = zz * zz * l2;
    const k = sgnrr * rr * rr * x2;
    if (Math.sign(zz) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2;
    if (Math.sign(yy) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1;
    return (sqrt(x2 * a2 * il2) + yy * rr) * il2 - r1;
  };
}

// Chain of round cones through points with radii (smoothly unioned)
export function chain(points, radii, k = 0) {
  const parts = [];
  for (let i = 0; i < points.length - 1; i++) {
    parts.push(roundCone(points[i], points[i + 1], radii[i], radii[i + 1]));
  }
  return k > 0 ? sunion(k, ...parts) : union(...parts);
}

// Rounded box with optional rotation (world->local)
export function box(c, half, round = 0, rot = null) {
  const cx = c[0], cy = c[1], cz = c[2];
  const bx = half[0] - round, by = half[1] - round, bz = half[2] - round;
  const R = rot || [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const [r00, r01, r02, r10, r11, r12, r20, r21, r22] = R;
  return (x, y, z) => {
    const wx = x - cx, wy = y - cy, wz = z - cz;
    const px = r00 * wx + r01 * wy + r02 * wz;
    const py = r10 * wx + r11 * wy + r12 * wz;
    const pz = r20 * wx + r21 * wy + r22 * wz;
    const qx = abs(px) - bx, qy = abs(py) - by, qz = abs(pz) - bz;
    const mx = max(qx, 0), my = max(qy, 0), mz = max(qz, 0);
    return sqrt(mx * mx + my * my + mz * mz) + min(max(qx, max(qy, qz)), 0) - round;
  };
}

// Torus lying in local XZ plane (axis = local Y)
export function torus(c, R, r, rot = null) {
  const cx = c[0], cy = c[1], cz = c[2];
  const M = rot || [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const [r00, r01, r02, r10, r11, r12, r20, r21, r22] = M;
  return (x, y, z) => {
    const wx = x - cx, wy = y - cy, wz = z - cz;
    const px = r00 * wx + r01 * wy + r02 * wz;
    const py = r10 * wx + r11 * wy + r12 * wz;
    const pz = r20 * wx + r21 * wy + r22 * wz;
    const q = sqrt(px * px + pz * pz) - R;
    return sqrt(q * q + py * py) - r;
  };
}

// Half-space: points with dot(n, p - p0) > 0 are outside
export function plane(p0, n) {
  const nn = norm(n);
  const d0 = dot(nn, p0);
  return (x, y, z) => nn[0] * x + nn[1] * y + nn[2] * z - d0;
}

// ---------------------------------------------------------------- operators
export function union(...fs) {
  const n = fs.length;
  if (n === 1) return fs[0];
  return (x, y, z) => {
    let d = fs[0](x, y, z);
    for (let i = 1; i < n; i++) {
      const e = fs[i](x, y, z);
      if (e < d) d = e;
    }
    return d;
  };
}

export function sunion(k, ...fs) {
  const n = fs.length;
  if (n === 1) return fs[0];
  return (x, y, z) => {
    let d = fs[0](x, y, z);
    for (let i = 1; i < n; i++) d = smin(d, fs[i](x, y, z), k);
    return d;
  };
}

export function intersect(...fs) {
  const n = fs.length;
  return (x, y, z) => {
    let d = fs[0](x, y, z);
    for (let i = 1; i < n; i++) {
      const e = fs[i](x, y, z);
      if (e > d) d = e;
    }
    return d;
  };
}

export function sintersect(k, a, b) {
  return (x, y, z) => smax(a(x, y, z), b(x, y, z), k);
}

export function subtract(a, ...bs) {
  const n = bs.length;
  return (x, y, z) => {
    let d = a(x, y, z);
    for (let i = 0; i < n; i++) {
      const e = -bs[i](x, y, z);
      if (e > d) d = e;
    }
    return d;
  };
}

export function ssubtract(k, a, ...bs) {
  const n = bs.length;
  return (x, y, z) => {
    let d = a(x, y, z);
    for (let i = 0; i < n; i++) d = smax(d, -bs[i](x, y, z), k);
    return d;
  };
}

export function shell(f, t) {
  return (x, y, z) => abs(f(x, y, z)) - t;
}

export function offset(f, r) {
  return (x, y, z) => f(x, y, z) - r;
}

// Add displacement (positive values push surface inward)
export function displace(f, g) {
  return (x, y, z) => f(x, y, z) + g(x, y, z);
}

// Mirror across the YZ plane (x -> |x|)
export function mirrorX(f) {
  return (x, y, z) => f(x < 0 ? -x : x, y, z);
}

// Smooth step helper
export function smoothstep(e0, e1, x) {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

// Distance from point to a polyline (used for regions / masks). Returns {d, t, seg}
export function polylineDistance(points) {
  const n = points.length;
  const segs = [];
  let total = 0;
  for (let i = 0; i < n - 1; i++) {
    const a = points[i], b = points[i + 1];
    const ba = sub(b, a);
    const l = len(ba);
    segs.push({ a, ba, bb: dot(ba, ba) || 1e-12, l, start: total });
    total += l;
  }
  return (x, y, z, out) => {
    let best = Infinity, bestT = 0;
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      const pax = x - s.a[0], pay = y - s.a[1], paz = z - s.a[2];
      let h = (pax * s.ba[0] + pay * s.ba[1] + paz * s.ba[2]) / s.bb;
      h = h < 0 ? 0 : h > 1 ? 1 : h;
      const dx = pax - s.ba[0] * h, dy = pay - s.ba[1] * h, dz = paz - s.ba[2] * h;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < best) {
        best = d;
        bestT = (s.start + h * s.l) / total;
        if (out) out.seg = i;
      }
    }
    if (out) out.t = bestT;
    return sqrt(best);
  };
}

// Unsigned distance to a triangle (IQ), returns closure
export function triangle(a, b, c, thickness = 0) {
  const ba = sub(b, a), cb = sub(c, b), ac = sub(a, c);
  const nor = cross(ba, ac);
  const nn = dot(nor, nor);
  const cba = cross(ba, nor), ccb = cross(cb, nor), cac = cross(ac, nor);
  const dba = dot(ba, ba), dcb = dot(cb, cb), dac = dot(ac, ac);
  return (x, y, z) => {
    const pax = x - a[0], pay = y - a[1], paz = z - a[2];
    const pbx = x - b[0], pby = y - b[1], pbz = z - b[2];
    const pcx = x - c[0], pcy = y - c[1], pcz = z - c[2];
    const s1 = Math.sign(cba[0] * pax + cba[1] * pay + cba[2] * paz);
    const s2 = Math.sign(ccb[0] * pbx + ccb[1] * pby + ccb[2] * pbz);
    const s3 = Math.sign(cac[0] * pcx + cac[1] * pcy + cac[2] * pcz);
    let d2;
    if (s1 + s2 + s3 < 2) {
      let h = (ba[0] * pax + ba[1] * pay + ba[2] * paz) / dba;
      h = h < 0 ? 0 : h > 1 ? 1 : h;
      let ex = ba[0] * h - pax, ey = ba[1] * h - pay, ez = ba[2] * h - paz;
      let m = ex * ex + ey * ey + ez * ez;
      h = (cb[0] * pbx + cb[1] * pby + cb[2] * pbz) / dcb;
      h = h < 0 ? 0 : h > 1 ? 1 : h;
      ex = cb[0] * h - pbx; ey = cb[1] * h - pby; ez = cb[2] * h - pbz;
      m = Math.min(m, ex * ex + ey * ey + ez * ez);
      h = (ac[0] * pcx + ac[1] * pcy + ac[2] * pcz) / dac;
      h = h < 0 ? 0 : h > 1 ? 1 : h;
      ex = ac[0] * h - pcx; ey = ac[1] * h - pcy; ez = ac[2] * h - pcz;
      m = Math.min(m, ex * ex + ey * ey + ez * ez);
      d2 = m;
    } else {
      const d = nor[0] * pax + nor[1] * pay + nor[2] * paz;
      d2 = (d * d) / nn;
    }
    return Math.sqrt(d2) - thickness;
  };
}

// Elliptic capped cylinder in a local frame given by (origin, u, v, w) — axis along v
export function ellipticCylinder(origin, u, v, w, rx, rz, hh, round = 0) {
  const [ox, oy, oz] = origin;
  const ax = rx - round, az = rz - round, ah = hh - round;
  const m = Math.min(ax, az);
  return (x, y, z) => {
    const dx = x - ox, dy = y - oy, dz = z - oz;
    const a = dx * u[0] + dy * u[1] + dz * u[2];
    const b = dx * v[0] + dy * v[1] + dz * v[2];
    const c = dx * w[0] + dy * w[1] + dz * w[2];
    const q = (Math.sqrt((a / ax) * (a / ax) + (c / az) * (c / az)) - 1) * m;
    const e = Math.abs(b) - ah;
    const mx = Math.max(q, 0), my = Math.max(e, 0);
    return Math.min(Math.max(q, e), 0) + Math.sqrt(mx * mx + my * my) - round;
  };
}
