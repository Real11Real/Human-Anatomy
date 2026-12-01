// Naive Surface Nets isosurface extraction for SDF closures.
// Produces an indexed triangle mesh with SDF-gradient normals.
// A coarse pre-pass skips fine samples that are provably far from the surface.

export function polygonize(sdf, bmin, bmax, h, opts = {}) {
  const { project = 2, safety = 1.6, coarse = 4, maxMove = 0.8 } = opts;
  const nx = Math.ceil((bmax[0] - bmin[0]) / h) + 1;
  const ny = Math.ceil((bmax[1] - bmin[1]) / h) + 1;
  const nz = Math.ceil((bmax[2] - bmin[2]) / h) + 1;
  const ox = bmin[0], oy = bmin[1], oz = bmin[2];
  const total = nx * ny * nz;
  if (total > 60e6) throw new Error(`grid too large: ${nx}x${ny}x${nz}`);

  // ---- coarse grid
  const C = coarse;
  const cnx = Math.ceil((nx - 1) / C) + 1;
  const cny = Math.ceil((ny - 1) / C) + 1;
  const cnz = Math.ceil((nz - 1) / C) + 1;
  const cvals = new Float32Array(cnx * cny * cnz);
  for (let k = 0; k < cnz; k++) {
    const z = oz + k * C * h;
    for (let j = 0; j < cny; j++) {
      const y = oy + j * C * h;
      for (let i = 0; i < cnx; i++) {
        cvals[i + cnx * (j + cny * k)] = sdf(ox + i * C * h, y, z);
      }
    }
  }
  const diag = C * h * Math.sqrt(3) * safety;
  const bnx = cnx - 1, bny = cny - 1, bnz = cnz - 1;
  const far = new Int8Array(Math.max(1, bnx * bny * bnz));
  for (let k = 0; k < bnz; k++) {
    for (let j = 0; j < bny; j++) {
      for (let i = 0; i < bnx; i++) {
        let f = 0;
        for (let c = 0; c < 8 && f === 0; c++) {
          const v = cvals[(i + (c & 1)) + cnx * ((j + ((c >> 1) & 1)) + cny * (k + ((c >> 2) & 1)))];
          if (v > diag) f = 1;
          else if (v < -diag) f = -1;
        }
        far[i + bnx * (j + bny * k)] = f;
      }
    }
  }

  // ---- fine samples
  const vals = new Float32Array(total);
  let evaluated = 0;
  for (let k = 0; k < nz; k++) {
    const z = oz + k * h;
    const bk = Math.min((k / C) | 0, bnz - 1);
    for (let j = 0; j < ny; j++) {
      const y = oy + j * h;
      const bj = Math.min((j / C) | 0, bny - 1);
      const rowBase = nx * (j + ny * k);
      for (let i = 0; i < nx; i++) {
        const bi = Math.min((i / C) | 0, bnx - 1);
        const f = far[bi + bnx * (bj + bny * bk)];
        if (f !== 0) {
          vals[rowBase + i] = f * diag;
        } else {
          vals[rowBase + i] = sdf(ox + i * h, y, z);
          evaluated++;
        }
      }
    }
  }

  // ---- vertices (one per sign-changing cell)
  const cx = nx - 1, cy = ny - 1, cz = nz - 1;
  const cellIndex = new Int32Array(cx * cy * cz).fill(-1);
  const pos = [];
  const v = new Float32Array(8);
  const EDGES = [
    [0, 1], [2, 3], [4, 5], [6, 7],
    [0, 2], [1, 3], [4, 6], [5, 7],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];
  const CO = [
    [0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0],
    [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1],
  ];
  for (let k = 0; k < cz; k++) {
    for (let j = 0; j < cy; j++) {
      for (let i = 0; i < cx; i++) {
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          const val = vals[(i + CO[c][0]) + nx * ((j + CO[c][1]) + ny * (k + CO[c][2]))];
          v[c] = val;
          if (val < 0) mask |= 1 << c;
        }
        if (mask === 0 || mask === 255) continue;
        let sx = 0, sy = 0, sz = 0, cnt = 0;
        for (let e = 0; e < 12; e++) {
          const a = EDGES[e][0], b = EDGES[e][1];
          const va = v[a], vb = v[b];
          if ((va < 0) === (vb < 0)) continue;
          const t = va / (va - vb);
          sx += CO[a][0] + (CO[b][0] - CO[a][0]) * t;
          sy += CO[a][1] + (CO[b][1] - CO[a][1]) * t;
          sz += CO[a][2] + (CO[b][2] - CO[a][2]) * t;
          cnt++;
        }
        cellIndex[i + cx * (j + cy * k)] = pos.length / 3;
        pos.push(ox + (i + sx / cnt) * h, oy + (j + sy / cnt) * h, oz + (k + sz / cnt) * h);
      }
    }
  }

  // ---- faces
  const idx = [];
  const P = pos;
  const quad = (a, b, c, d) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    // choose shorter diagonal
    const d1 = dist2(P, a, c), d2 = dist2(P, b, d);
    if (d1 <= d2) idx.push(a, b, c, a, c, d);
    else idx.push(a, b, d, b, c, d);
  };
  const cell = (i, j, k) => cellIndex[i + cx * (j + cy * k)];
  const val = (i, j, k) => vals[i + nx * (j + ny * k)];
  for (let k = 0; k < nz; k++) {
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const a = val(i, j, k);
        // x-edge
        if (i < nx - 1 && j > 0 && k > 0 && j < ny - 1 && k < nz - 1) {
          const b = val(i + 1, j, k);
          if ((a < 0) !== (b < 0)) {
            const c0 = cell(i, j - 1, k - 1), c1 = cell(i, j, k - 1), c2 = cell(i, j, k), c3 = cell(i, j - 1, k);
            if (a < 0) quad(c0, c1, c2, c3);
            else quad(c0, c3, c2, c1);
          }
        }
        // y-edge
        if (j < ny - 1 && i > 0 && k > 0 && i < nx - 1 && k < nz - 1) {
          const b = val(i, j + 1, k);
          if ((a < 0) !== (b < 0)) {
            const c0 = cell(i - 1, j, k - 1), c1 = cell(i - 1, j, k), c2 = cell(i, j, k), c3 = cell(i, j, k - 1);
            if (a < 0) quad(c0, c1, c2, c3);
            else quad(c0, c3, c2, c1);
          }
        }
        // z-edge
        if (k < nz - 1 && i > 0 && j > 0 && i < nx - 1 && j < ny - 1) {
          const b = val(i, j, k + 1);
          if ((a < 0) !== (b < 0)) {
            const c0 = cell(i - 1, j - 1, k), c1 = cell(i, j - 1, k), c2 = cell(i, j, k), c3 = cell(i - 1, j, k);
            if (a < 0) quad(c0, c1, c2, c3);
            else quad(c0, c3, c2, c1);
          }
        }
      }
    }
  }

  // ---- project vertices onto the surface & compute normals
  const nv = pos.length / 3;
  const positions = new Float32Array(pos);
  const normals = new Float32Array(nv * 3);
  const e = h * 0.25;
  const lim = h * maxMove;
  for (let vi = 0; vi < nv; vi++) {
    let x = positions[vi * 3], y = positions[vi * 3 + 1], z = positions[vi * 3 + 2];
    const x0 = x, y0 = y, z0 = z;
    let gx = 0, gy = 0, gz = 1;
    for (let it = 0; it <= project; it++) {
      const d = sdf(x, y, z);
      gx = sdf(x + e, y, z) - sdf(x - e, y, z);
      gy = sdf(x, y + e, z) - sdf(x, y - e, z);
      gz = sdf(x, y, z + e) - sdf(x, y, z - e);
      const gl = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
      gx /= gl; gy /= gl; gz /= gl;
      if (it === project) break;
      let nx2 = x - d * gx, ny2 = y - d * gy, nz2 = z - d * gz;
      // clamp total movement
      const mx = nx2 - x0, my = ny2 - y0, mz = nz2 - z0;
      const ml = Math.sqrt(mx * mx + my * my + mz * mz);
      if (ml > lim) {
        const s = lim / ml;
        nx2 = x0 + mx * s; ny2 = y0 + my * s; nz2 = z0 + mz * s;
      }
      x = nx2; y = ny2; z = nz2;
    }
    positions[vi * 3] = x; positions[vi * 3 + 1] = y; positions[vi * 3 + 2] = z;
    normals[vi * 3] = gx; normals[vi * 3 + 1] = gy; normals[vi * 3 + 2] = gz;
  }

  return {
    positions,
    normals,
    indices: new Uint32Array(idx),
    stats: { grid: [nx, ny, nz], evaluated, total, vertices: nv, triangles: idx.length / 3 },
  };
}

function dist2(P, a, b) {
  const dx = P[a * 3] - P[b * 3], dy = P[a * 3 + 1] - P[b * 3 + 1], dz = P[a * 3 + 2] - P[b * 3 + 2];
  return dx * dx + dy * dy + dz * dz;
}
