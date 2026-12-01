// Mesh helpers: merging, mirroring, normals, simplification, tubes.
import { MeshoptSimplifier } from 'meshoptimizer';
import { CatmullRomCurve3, Vector3 } from 'three';

export async function initMesh() {
  await MeshoptSimplifier.ready;
}

// mesh = { positions: Float32Array, normals: Float32Array, indices: Uint32Array, attrs?: {name: {array, size}} }

export function merge(meshes) {
  meshes = meshes.filter((m) => m && m.indices.length > 0);
  let nv = 0, ni = 0;
  for (const m of meshes) {
    nv += m.positions.length / 3;
    ni += m.indices.length;
  }
  const positions = new Float32Array(nv * 3);
  const normals = new Float32Array(nv * 3);
  const indices = new Uint32Array(ni);
  const attrNames = meshes.length ? Object.keys(meshes[0].attrs || {}) : [];
  const attrs = {};
  for (const name of attrNames) {
    const size = meshes[0].attrs[name].size;
    attrs[name] = { size, array: new Float32Array(nv * size) };
  }
  let vo = 0, io = 0;
  for (const m of meshes) {
    positions.set(m.positions, vo * 3);
    normals.set(m.normals, vo * 3);
    for (let i = 0; i < m.indices.length; i++) indices[io + i] = m.indices[i] + vo;
    for (const name of attrNames) {
      const a = m.attrs && m.attrs[name];
      if (a) attrs[name].array.set(a.array, vo * a.size);
    }
    vo += m.positions.length / 3;
    io += m.indices.length;
  }
  const out = { positions, normals, indices };
  if (attrNames.length) out.attrs = attrs;
  return out;
}

export function mirrorX(m) {
  const positions = new Float32Array(m.positions);
  const normals = new Float32Array(m.normals);
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] = -positions[i];
    normals[i] = -normals[i];
  }
  const indices = new Uint32Array(m.indices.length);
  for (let i = 0; i < m.indices.length; i += 3) {
    indices[i] = m.indices[i];
    indices[i + 1] = m.indices[i + 2];
    indices[i + 2] = m.indices[i + 1];
  }
  const out = { positions, normals, indices };
  if (m.attrs) {
    out.attrs = {};
    for (const [name, a] of Object.entries(m.attrs)) {
      const arr = new Float32Array(a.array);
      if (a.mirror) for (let i = 0; i < arr.length; i += a.size) arr[i] = -arr[i];
      out.attrs[name] = { ...a, array: arr };
    }
  }
  return out;
}

// Apply a function to every vertex position (normals recomputed if requested)
export function transform(m, fn, recomputeNormals = true) {
  const positions = new Float32Array(m.positions.length);
  for (let i = 0; i < positions.length; i += 3) {
    const p = fn(m.positions[i], m.positions[i + 1], m.positions[i + 2]);
    positions[i] = p[0];
    positions[i + 1] = p[1];
    positions[i + 2] = p[2];
  }
  const out = { ...m, positions };
  out.normals = recomputeNormals ? computeNormals(positions, m.indices) : m.normals;
  return out;
}

export function computeNormals(positions, indices) {
  const normals = new Float32Array(positions.length);
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
    const abx = positions[b] - positions[a], aby = positions[b + 1] - positions[a + 1], abz = positions[b + 2] - positions[a + 2];
    const acx = positions[c] - positions[a], acy = positions[c + 1] - positions[a + 1], acz = positions[c + 2] - positions[a + 2];
    const nx = aby * acz - abz * acy, ny = abz * acx - abx * acz, nz = abx * acy - aby * acx;
    normals[a] += nx; normals[a + 1] += ny; normals[a + 2] += nz;
    normals[b] += nx; normals[b + 1] += ny; normals[b + 2] += nz;
    normals[c] += nx; normals[c + 1] += ny; normals[c + 2] += nz;
  }
  for (let i = 0; i < normals.length; i += 3) {
    const l = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
    normals[i] /= l; normals[i + 1] /= l; normals[i + 2] /= l;
  }
  return normals;
}

// Simplify with meshoptimizer; keeps original (accurate) normals of surviving vertices.
export function simplify(m, ratio, maxError = 0.0004) {
  if (ratio >= 1 || m.indices.length < 300) return m;
  const target = Math.max(3, Math.floor((m.indices.length * ratio) / 3) * 3);
  const scale = MeshoptSimplifier.getScale(m.positions, 3);
  const [idx] = MeshoptSimplifier.simplify(m.indices, m.positions, 3, target, maxError / scale, []);
  return compact({ ...m, indices: idx });
}

// Remove unreferenced vertices
export function compact(m) {
  const nv = m.positions.length / 3;
  const remap = new Int32Array(nv).fill(-1);
  let count = 0;
  for (let i = 0; i < m.indices.length; i++) {
    const v = m.indices[i];
    if (remap[v] === -1) remap[v] = count++;
  }
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const attrs = m.attrs ? {} : null;
  if (attrs) for (const [n, a] of Object.entries(m.attrs)) attrs[n] = { ...a, array: new Float32Array(count * a.size) };
  for (let v = 0; v < nv; v++) {
    const r = remap[v];
    if (r < 0) continue;
    positions[r * 3] = m.positions[v * 3];
    positions[r * 3 + 1] = m.positions[v * 3 + 1];
    positions[r * 3 + 2] = m.positions[v * 3 + 2];
    normals[r * 3] = m.normals[v * 3];
    normals[r * 3 + 1] = m.normals[v * 3 + 1];
    normals[r * 3 + 2] = m.normals[v * 3 + 2];
    if (attrs) for (const [n, a] of Object.entries(m.attrs)) {
      for (let c = 0; c < a.size; c++) attrs[n].array[r * a.size + c] = a.array[v * a.size + c];
    }
  }
  const indices = new Uint32Array(m.indices.length);
  for (let i = 0; i < m.indices.length; i++) indices[i] = remap[m.indices[i]];
  const out = { positions, normals, indices };
  if (attrs) out.attrs = attrs;
  return out;
}

// ------------------------------------------------------------------ tubes
// points: array of [x,y,z]; radius: number | (t, theta) => r
// opts: { radial, segLen, caps: 'round'|'flat'|'none', up: [x,y,z] | (t)=>[x,y,z], ellipse: [sx, sy], tension }
export function tube(points, radius, opts = {}) {
  const {
    radial = 10,
    segLen = null,
    segments = null,
    caps = 'round',
    capSegments = 3,
    up = null,
    ellipse = null,
    curveType = 'centripetal',
    smooth = true,
  } = opts;
  const rf = typeof radius === 'function' ? radius : () => radius;
  let samplePts;
  const vpts = points.map((p) => new Vector3(p[0], p[1], p[2]));
  let curve = null;
  if (smooth && points.length > 2) {
    curve = new CatmullRomCurve3(vpts, false, curveType, 0.5);
  }
  // length
  let length = 0;
  if (curve) length = curve.getLength();
  else for (let i = 0; i < vpts.length - 1; i++) length += vpts[i].distanceTo(vpts[i + 1]);
  const avgR = rf(0.5, 0) || 0.005;
  const nSeg = segments || Math.max(2, Math.ceil(length / (segLen || Math.max(avgR * 0.9, 0.0015))));
  samplePts = [];
  for (let i = 0; i <= nSeg; i++) {
    const t = i / nSeg;
    if (curve) samplePts.push(curve.getPointAt(t));
    else samplePts.push(polylineAt(vpts, t, length));
  }
  // tangents
  const T = samplePts.map((p, i) => {
    const a = samplePts[Math.max(0, i - 1)], b = samplePts[Math.min(samplePts.length - 1, i + 1)];
    return new Vector3().subVectors(b, a).normalize();
  });
  // frames
  const N = [], B = [];
  if (up) {
    for (let i = 0; i < T.length; i++) {
      const u = typeof up === 'function' ? up(i / nSeg, samplePts[i]) : up;
      const uv = new Vector3(u[0], u[1], u[2]);
      const n = uv.sub(T[i].clone().multiplyScalar(uv.dot(T[i])));
      if (n.lengthSq() < 1e-10) n.copy(anyPerp(T[i]));
      n.normalize();
      N.push(n);
      B.push(new Vector3().crossVectors(T[i], n).normalize());
    }
  } else {
    let n = anyPerp(T[0]);
    for (let i = 0; i < T.length; i++) {
      if (i > 0) {
        // parallel transport
        const axis = new Vector3().crossVectors(T[i - 1], T[i]);
        const s = axis.length();
        if (s > 1e-8) {
          axis.divideScalar(s);
          const ang = Math.acos(Math.min(1, Math.max(-1, T[i - 1].dot(T[i]))));
          n = n.clone().applyAxisAngle(axis, ang);
        }
        n.sub(T[i].clone().multiplyScalar(n.dot(T[i]))).normalize();
      }
      N.push(n.clone());
      B.push(new Vector3().crossVectors(T[i], n).normalize());
    }
  }
  const pos = [];
  const idx = [];
  const ex = ellipse ? ellipse[0] : 1, ey = ellipse ? ellipse[1] : 1;
  const ring = (center, n, b, t, rScale) => {
    for (let j = 0; j < radial; j++) {
      const th = (j / radial) * Math.PI * 2;
      const r = rf(t, th) * rScale;
      const c = Math.cos(th) * r * ex, s = Math.sin(th) * r * ey;
      pos.push(center.x + n.x * c + b.x * s, center.y + n.y * c + b.y * s, center.z + n.z * c + b.z * s);
    }
  };
  const rings = [];
  // start cap
  if (caps === 'round') {
    for (let c = capSegments; c >= 1; c--) {
      const phi = (c / (capSegments + 1)) * (Math.PI / 2);
      const r0 = rf(0, 0);
      const center = samplePts[0].clone().addScaledVector(T[0], -Math.sin(phi) * r0 * Math.min(ex, ey));
      rings.push(pos.length / 3);
      ring(center, N[0], B[0], 0, Math.cos(phi));
    }
  }
  for (let i = 0; i < samplePts.length; i++) {
    rings.push(pos.length / 3);
    ring(samplePts[i], N[i], B[i], i / nSeg, 1);
  }
  if (caps === 'round') {
    const L = samplePts.length - 1;
    for (let c = 1; c <= capSegments; c++) {
      const phi = (c / (capSegments + 1)) * (Math.PI / 2);
      const r1 = rf(1, 0);
      const center = samplePts[L].clone().addScaledVector(T[L], Math.sin(phi) * r1 * Math.min(ex, ey));
      rings.push(pos.length / 3);
      ring(center, N[L], B[L], 1, Math.cos(phi));
    }
  }
  for (let r = 0; r < rings.length - 1; r++) {
    const a0 = rings[r], b0 = rings[r + 1];
    for (let j = 0; j < radial; j++) {
      const j1 = (j + 1) % radial;
      const a = a0 + j, b = a0 + j1, c = b0 + j1, d = b0 + j;
      idx.push(a, b, d, b, c, d);
    }
  }
  // poles / flat caps
  if (caps !== 'none') {
    const first = rings[0];
    const last = rings[rings.length - 1];
    const startCenter = caps === 'round'
      ? samplePts[0].clone().addScaledVector(T[0], -rf(0, 0) * Math.min(ex, ey))
      : samplePts[0].clone();
    const endCenter = caps === 'round'
      ? samplePts[samplePts.length - 1].clone().addScaledVector(T[T.length - 1], rf(1, 0) * Math.min(ex, ey))
      : samplePts[samplePts.length - 1].clone();
    const s = pos.length / 3;
    pos.push(startCenter.x, startCenter.y, startCenter.z);
    const e = pos.length / 3;
    pos.push(endCenter.x, endCenter.y, endCenter.z);
    for (let j = 0; j < radial; j++) {
      const j1 = (j + 1) % radial;
      idx.push(s, first + j1, first + j);
      idx.push(e, last + j, last + j1);
    }
  }
  const positions = new Float32Array(pos);
  const indices = new Uint32Array(idx);
  // orientation check: ensure outward normals (ring order depends on frame handedness)
  const normals = computeNormals(positions, indices);
  // test on a middle vertex: normal should point away from the curve center
  const mid = rings[Math.floor(rings.length / 2)];
  const mi = Math.floor(rings.length / 2) - (caps === 'round' ? capSegments : 0);
  const cpt = samplePts[Math.max(0, Math.min(samplePts.length - 1, mi))];
  const vx = positions[mid * 3] - cpt.x, vy = positions[mid * 3 + 1] - cpt.y, vz = positions[mid * 3 + 2] - cpt.z;
  if (vx * normals[mid * 3] + vy * normals[mid * 3 + 1] + vz * normals[mid * 3 + 2] < 0) {
    for (let i = 0; i < indices.length; i += 3) {
      const t = indices[i + 1];
      indices[i + 1] = indices[i + 2];
      indices[i + 2] = t;
    }
    for (let i = 0; i < normals.length; i++) normals[i] = -normals[i];
  }
  return { positions, normals, indices, curvePoints: samplePts, length };
}

function anyPerp(t) {
  const a = Math.abs(t.x) < 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0);
  return new Vector3().crossVectors(t, a).normalize();
}

function polylineAt(pts, t, total) {
  let target = t * total;
  for (let i = 0; i < pts.length - 1; i++) {
    const l = pts[i].distanceTo(pts[i + 1]);
    if (target <= l || i === pts.length - 2) return pts[i].clone().lerp(pts[i + 1], Math.min(1, target / (l || 1)));
    target -= l;
  }
  return pts[pts.length - 1].clone();
}

// Smooth polyline sampling utility returning [x,y,z] arrays
export function sampleCurve(points, n) {
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, 'centripetal');
  const out = [];
  for (let i = 0; i <= n; i++) {
    const p = curve.getPointAt(i / n);
    out.push([p.x, p.y, p.z]);
  }
  return out;
}

export function bbox(m) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < m.positions.length; i += 3) {
    for (let c = 0; c < 3; c++) {
      const v = m.positions[i + c];
      if (v < min[c]) min[c] = v;
      if (v > max[c]) max[c] = v;
    }
  }
  return { min, max };
}
