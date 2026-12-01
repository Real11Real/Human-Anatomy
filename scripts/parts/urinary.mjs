// Urinary system: kidneys (with renal pelvis), ureters, urinary bladder (+urethra stub).
import { sphere, ellipsoid, roundCone, sunion, smax, norm, add, scale, sub, basis, cross } from '../lib/sdf.mjs';
import { sdfMesh } from '../lib/build.mjs';
import { merge, tube } from '../lib/mesh.mjs';
import { KIDNEY_L, KIDNEY_R } from './digestive.mjs';

const out = [];
const addMesh = (part, name, mat, geo) => out.push({ part, name, mat, geo });

function kidney(K, side) {
  // side: +1 left, -1 right; medial direction = -side
  const tilt = 0.2;
  const up = norm([-side * Math.sin(tilt), Math.cos(tilt), 0.0]);
  const med = norm([-side, 0, 0.35]);
  const medOrtho = norm(sub(med, scale(up, med[0] * up[0] + med[1] * up[1] + med[2] * up[2])));
  const fwd = norm(cross(medOrtho, up));
  const R = basis(medOrtho, up, fwd);
  const bean = ellipsoid(K.c, [K.r[0], K.r[1], K.r[2]], R);
  const hil = sphere(add(K.c, scale(medOrtho, K.r[0] + 0.006)), 0.0165);
  const body = (x, y, z) => smax(bean(x, y, z), -hil(x, y, z), 0.006);
  const pelvisStart = add(K.c, scale(medOrtho, 0.012));
  const pelvisEnd = add(add(K.c, scale(medOrtho, 0.026)), [0, -0.014, 0.004]);
  const pelvis = roundCone(pelvisStart, pelvisEnd, 0.0075, 0.0028);
  const m = 0.075;
  const bmin = sub(K.c, [m, m, m]), bmax = add(K.c, [m, m, m]);
  return {
    body: sdfMesh(body, bmin, bmax, 0.0011, { tris: 5000, maxError: 0.0005, label: 'kidney' }),
    pelvis: sdfMesh(pelvis, bmin, bmax, 0.0008, { tris: 1200, maxError: 0.0004 }),
    pelvisEnd,
  };
}

export async function build() {
  out.length = 0;
  const kL = kidney(KIDNEY_L, 1), kR = kidney(KIDNEY_R, -1);
  addMesh('kidneys', 'kidney-L', 'kidney', kL.body);
  addMesh('kidneys', 'kidney-R', 'kidney', kR.body);
  addMesh('kidneys', 'renal-pelvis', 'ureter', merge([kL.pelvis, kR.pelvis]));
  const ureter = (p0, s) => tube([p0, [s * 0.044, 1.02, -0.031], [s * 0.046, 0.97, -0.028], [s * 0.048, 0.94, -0.02], [s * 0.045, 0.915, -0.008], [s * 0.03, 0.9, 0.004], [s * 0.016, 0.893, 0.008]], 0.0021, { radial: 8, segLen: 0.003, caps: 'round' });
  addMesh('ureters', 'ureter-L', 'ureter', ureter(kL.pelvisEnd, 1));
  addMesh('ureters', 'ureter-R', 'ureter', ureter(kR.pelvisEnd, -1));
  const bl = sunion(
    0.008,
    ellipsoid([0, 0.889, 0.024], [0.03, 0.025, 0.026]),
    roundCone([0, 0.872, 0.03], [0, 0.85, 0.04], 0.0045, 0.003),
  );
  const blF = (x, y, z) => smax(bl(x, y, z), y - 0.908 - 0.15 * Math.abs(x), 0.012);
  addMesh('bladder', 'bladder', 'bladder', sdfMesh(blF, [-0.04, 0.84, -0.01], [0.04, 0.92, 0.06], 0.0009, { tris: 5000, maxError: 0.0004, label: 'bladder' }));
  return out;
}
