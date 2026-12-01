// Sense organs: eyes (eyeball, iris, pupil, optic nerves, extraocular muscles), inner ear
// (cochlea, vestibule, semicircular canals, ossicles). The skin itself is built in skin.mjs.
import { sphere, ellipsoid, capsule, roundCone, torus, sunion, union, norm, cross, add, scale, sub, basis, basisFromY } from '../lib/sdf.mjs';
import { sdfMesh } from '../lib/build.mjs';
import { merge, mirrorX, tube, computeNormals } from '../lib/mesh.mjs';

const out = [];
const addMesh = (part, name, mat, geo) => out.push({ part, name, mat, geo });

function sphereCap(center, R, th0, th1, rings = 8, seg = 32) {
  // spherical cap/annulus facing +Z between polar angles th0..th1
  const pos = [], idx = [];
  for (let i = 0; i <= rings; i++) {
    const th = th0 + (th1 - th0) * (i / rings);
    for (let j = 0; j < seg; j++) {
      const ph = (j / seg) * Math.PI * 2;
      pos.push(center[0] + R * Math.sin(th) * Math.cos(ph), center[1] + R * Math.sin(th) * Math.sin(ph), center[2] + R * Math.cos(th));
    }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) {
    const a = i * seg + j, b = i * seg + ((j + 1) % seg), c = (i + 1) * seg + ((j + 1) % seg), d = (i + 1) * seg + j;
    idx.push(a, d, b, b, d, c);
  }
  if (th0 === 0) {
    // collapse first ring is degenerate but harmless
  }
  const positions = new Float32Array(pos);
  const normals = new Float32Array(pos.length);
  for (let i = 0; i < pos.length; i += 3) {
    const nx = pos[i] - center[0], ny = pos[i + 1] - center[1], nz = pos[i + 2] - center[2];
    const l = Math.hypot(nx, ny, nz) || 1;
    normals[i] = nx / l; normals[i + 1] = ny / l; normals[i + 2] = nz / l;
  }
  // ensure outward winding
  const indices = new Uint32Array(idx);
  const test = computeNormals(positions, indices);
  let dotSum = 0;
  for (let i = 0; i < normals.length; i += 3) dotSum += test[i] * normals[i] + test[i + 1] * normals[i + 1] + test[i + 2] * normals[i + 2];
  if (dotSum < 0) for (let i = 0; i < indices.length; i += 3) { const t = indices[i + 1]; indices[i + 1] = indices[i + 2]; indices[i + 2] = t; }
  return { positions, normals, indices };
}

function buildEyes() {
  const C = [0.031, 1.637, 0.071];
  const R = 0.0118;
  const ball = sdfMesh(sphere(C, R), sub(C, [0.014, 0.014, 0.014]), add(C, [0.014, 0.014, 0.014]), 0.0005, { tris: 1800, maxError: 0.0001 });
  const iris = sphereCap(C, R + 0.00012, Math.asin(0.0029 / R), Math.asin(0.0062 / R), 6, 40);
  const pupil = sphereCap(C, R + 0.00018, 0.0001, Math.asin(0.003 / R), 3, 40);
  const optic = tube([[0.029, 1.637, 0.06], [0.021, 1.634, 0.042], [0.009, 1.629, 0.024], [0.0, 1.627, 0.019]], 0.0018, { radial: 8, segLen: 0.002, caps: 'round' });
  const tract = tube([[0.0, 1.627, 0.019], [0.009, 1.631, 0.009], [0.016, 1.637, -0.004]], 0.0014, { radial: 8, segLen: 0.002, caps: 'round' });
  const apex = [0.024, 1.636, 0.043];
  const recti = merge([
    tube([apex, [0.029, 1.646, 0.055], [0.031, 1.6495, 0.066]], 0.0016, { radial: 6, segLen: 0.002, ellipse: [1, 0.45], up: [0, 1, 0] }),
    tube([apex, [0.029, 1.627, 0.055], [0.031, 1.6245, 0.066]], 0.0016, { radial: 6, segLen: 0.002, ellipse: [1, 0.45], up: [0, 1, 0] }),
    tube([apex, [0.021, 1.636, 0.055], [0.0205, 1.637, 0.066]], 0.0016, { radial: 6, segLen: 0.002, ellipse: [1, 0.45], up: [1, 0, 0] }),
    tube([apex, [0.039, 1.636, 0.055], [0.0418, 1.637, 0.066]], 0.0016, { radial: 6, segLen: 0.002, ellipse: [1, 0.45], up: [1, 0, 0] }),
  ]);
  for (const [name, mat, g] of [['eyeball', 'eye', ball], ['iris', 'iris', iris], ['pupil', 'pupil', pupil], ['eye-muscles', 'muscle', recti]]) {
    addMesh('eyes', name + '-L', mat, g);
    addMesh('eyes', name + '-R', mat, mirrorX(g));
  }
  addMesh('eyes', 'optic-nerves', 'nerve', merge([optic, mirrorX(optic), tract, mirrorX(tract)]));
}

function buildEar() {
  // cochlea spiral
  const O = [0.047, 1.6205, -0.005];
  const ax = norm([-0.55, -0.25, 0.8]);
  const e1 = norm(cross(ax, [0, 1, 0]));
  const e2 = norm(cross(ax, e1));
  const turns = 2.6, N = 140;
  const pts = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const th = t * turns * Math.PI * 2;
    const r = 0.0042 * (1 - 0.62 * t);
    const h = 0.0034 * t;
    pts.push(add(O, add(scale(ax, h), add(scale(e1, Math.cos(th) * r), scale(e2, Math.sin(th) * r)))));
  }
  const V = [0.053, 1.6225, -0.0105];
  const start = add(O, scale(e1, 0.0042));
  const coch = tube([V, add(lerpP(V, start, 0.6), [0, -0.0005, 0]), ...pts], (t) => 0.00105 - 0.0005 * t, { radial: 10, segLen: 0.0004, caps: 'round', smooth: true });
  // semicircular canals
  const canal = (n, dirInPlane, R) => {
    const nn = norm(n);
    const c = add(V, scale(norm(dirInPlane), R + 0.0012));
    return { f: torus(c, R, 0.00052, basisFromY(nn)), c };
  };
  const ant = canal([0.7, 0, 0.7], [0.0, 1, 0.0], 0.0032);
  const post = canal([0.7, 0, -0.7], [0.0, 0.85, -0.5], 0.0031);
  const lat = canal([0.0, 1, 0.25], [0.6, 0, -0.8], 0.0027);
  const lab = union(ellipsoid(V, [0.0023, 0.0026, 0.002]), ant.f, post.f, lat.f);
  const labG = sdfMesh(lab, [0.04, 1.612, -0.024], [0.066, 1.636, 0.0], 0.00018, { tris: 9000, maxError: 0.00006, label: 'labyrinth' });
  // ossicles
  const oss = union(
    sunion(0.0004, capsule([0.0645, 1.6195, -0.0095], [0.0625, 1.628, -0.0108], 0.00045), sphere([0.0622, 1.6292, -0.0112], 0.0012)),
    sunion(0.0004, sphere([0.0603, 1.6285, -0.0128], 0.0011), capsule([0.0603, 1.6285, -0.0128], [0.0594, 1.6225, -0.0121], 0.00038), capsule([0.0603, 1.6285, -0.0128], [0.0598, 1.6302, -0.0148], 0.00035)),
    sunion(0.0003, sphere([0.0591, 1.6222, -0.012], 0.00045), capsule([0.059, 1.6222, -0.0115], [0.0562, 1.6224, -0.0113], 0.00022), capsule([0.059, 1.6222, -0.0125], [0.0562, 1.6224, -0.0127], 0.00022), ellipsoid([0.0558, 1.6224, -0.012], [0.0003, 0.0011, 0.0013])),
  );
  const ossG = sdfMesh(oss, [0.053, 1.616, -0.019], [0.068, 1.633, -0.006], 0.00012, { tris: 4000, maxError: 0.00004, label: 'ossicles' });
  const drum = ellipsoid([0.0662, 1.6235, -0.0105], [0.00035, 0.0045, 0.004], basis(norm([0.85, 0.2, 0.3]), norm(cross([0, 0, 1], norm([0.85, 0.2, 0.3]))), norm(cross(norm([0.85, 0.2, 0.3]), norm(cross([0, 0, 1], norm([0.85, 0.2, 0.3])))))));
  const drumG = sdfMesh(drum, [0.06, 1.617, -0.017], [0.072, 1.63, -0.004], 0.00015, { tris: 1500, maxError: 0.00005 });
  const L = merge([coch, labG]);
  addMesh('ears', 'labyrinth-L', 'labyrinth', L);
  addMesh('ears', 'labyrinth-R', 'labyrinth', mirrorX(L));
  addMesh('ears', 'ossicles-L', 'bone', ossG);
  addMesh('ears', 'ossicles-R', 'bone', mirrorX(ossG));
  addMesh('ears', 'eardrum-L', 'eardrum', drumG);
  addMesh('ears', 'eardrum-R', 'eardrum', mirrorX(drumG));
}

function lerpP(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export async function build() {
  out.length = 0;
  buildEyes();
  buildEar();
  return out;
}
