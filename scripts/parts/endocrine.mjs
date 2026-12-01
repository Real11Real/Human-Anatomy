// Endocrine glands: pituitary, thyroid, adrenal glands, thymus. (Pancreas is built with digestive.)
import { sphere, ellipsoid, capsule, sunion, union, smax, basisFromY, norm } from '../lib/sdf.mjs';
import { sdfMesh } from '../lib/build.mjs';

const out = [];
const addMesh = (part, name, mat, geo) => out.push({ part, name, mat, geo });

export async function build() {
  out.length = 0;
  const pit = sunion(0.0015, sphere([0, 1.621, 0.008], 0.0048), capsule([0, 1.6255, 0.0075], [0, 1.638, 0.004], 0.0014));
  addMesh('pituitary', 'pituitary', 'gland', sdfMesh(pit, [-0.008, 1.612, -0.001], [0.008, 1.642, 0.016], 0.00025, { tris: 2500, maxError: 0.0001 }));
  const thy = sunion(
    0.004,
    ellipsoid([0.018, 1.458, 0.027], [0.0075, 0.019, 0.0085], basisFromY(norm([-0.15, 1, 0]))),
    ellipsoid([-0.018, 1.458, 0.027], [0.0075, 0.019, 0.0085], basisFromY(norm([0.15, 1, 0]))),
    capsule([-0.013, 1.449, 0.036], [0.013, 1.449, 0.036], 0.004),
  );
  addMesh('thyroid', 'thyroid', 'thyroid', sdfMesh(thy, [-0.032, 1.43, 0.012], [0.032, 1.485, 0.046], 0.0005, { tris: 4000, maxError: 0.0002, label: 'thyroid' }));
  const adr = (c, up, s) => sunion(
    0.003,
    ellipsoid(c, [0.0135, 0.011, 0.0042], basisFromY(norm(up), [0, 0, 1])),
    ellipsoid([c[0] + s * 0.004, c[1] - 0.008, c[2] + 0.004], [0.008, 0.009, 0.0038]),
  );
  const adrenals = union(adr([0.058, 1.146, -0.04], [-0.35, 1, 0], 1), adr([-0.054, 1.128, -0.043], [0.3, 1, 0], -1));
  addMesh('adrenals', 'adrenals', 'adrenal', sdfMesh(adrenals, [-0.075, 1.11, -0.055], [0.075, 1.165, -0.025], 0.0005, { tris: 3000, maxError: 0.0002, label: 'adrenals' }));
  const thymus = sunion(
    0.006,
    ellipsoid([0.0105, 1.376, 0.049], [0.0115, 0.026, 0.0055]),
    ellipsoid([-0.0095, 1.372, 0.049], [0.0105, 0.028, 0.0055]),
  );
  addMesh('thymus', 'thymus', 'thymus', sdfMesh(thymus, [-0.03, 1.338, 0.038], [0.03, 1.41, 0.06], 0.0006, { tris: 3000, maxError: 0.0002, label: 'thymus' }));
  return out;
}
