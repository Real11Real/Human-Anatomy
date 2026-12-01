// Skin (body surface) — the outer shell of the figure.
import { polygonize } from '../lib/surfacenets.mjs';
import { simplify } from '../lib/mesh.mjs';
import { skinSDF, SKIN_BOUNDS } from './body.mjs';

export async function build() {
  const sdf = skinSDF();
  const m = polygonize(sdf, SKIN_BOUNDS.min, SKIN_BOUNDS.max, 0.0045, { project: 2 });
  const geo = simplify(m, 0.45, 0.0006);
  return [{ part: 'skin', name: 'skin', mat: 'skin', geo }];
}
