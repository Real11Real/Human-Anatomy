// Body landmarks (metres). Origin on the floor between the feet, +Y up,
// +Z anterior (the figure faces +Z), body LEFT = +X, body RIGHT = -X.
import {
  add, scale, sub, norm, cross, dot,
  ellipsoid, sphere, capsule, roundCone, box, sunion, smin, smax, basis, basisFromY,
} from '../lib/sdf.mjs';

const D2R = Math.PI / 180;

// ------------------------------------------------------------ arm pose
export function arm(s) {
  const S = [s * 0.175, 1.408, -0.008]; // gleno-humeral joint centre
  const a1 = 10 * D2R, a2 = 15 * D2R;
  const d1 = [s * Math.sin(a1), -Math.cos(a1), 0];
  const E = add(S, scale(d1, 0.286)); // elbow centre
  const d2 = norm([s * Math.sin(a2), -Math.cos(a2), 0.035]);
  const W = add(E, scale(d2, 0.252)); // wrist centre
  const u = d2; // along the hand (towards fingertips)
  let l = [s * Math.cos(a2), Math.sin(a2), 0]; // lateral (thumb side)
  l = norm(sub(l, scale(u, dot(l, u))));
  let ff = norm(cross(l, u));
  if (ff[2] < 0) ff = scale(ff, -1); // palm normal (anterior)
  return { S, E, W, d1, d2, u, l, f: ff, s };
}

// hand-local point: lat (towards thumb), along (towards fingertips), front (palmar)
export function handPt(A, lat, along, front) {
  return add(A.W, add(scale(A.l, lat), add(scale(A.u, along), scale(A.f, front))));
}

// point along the upper arm (t: 0 shoulder → 1 elbow), with lateral/forward offsets
export function upperArmPt(A, t, lat = 0, fwd = 0) {
  const p = add(A.S, scale(sub(A.E, A.S), t));
  const lv = norm([A.s * Math.cos(10 * D2R), Math.sin(10 * D2R), 0]);
  return add(p, add(scale(lv, lat), [0, 0, fwd]));
}
export function forearmPt(A, t, lat = 0, fwd = 0) {
  const p = add(A.E, scale(sub(A.W, A.E), t));
  return add(p, add(scale(A.l, lat), scale(A.f, fwd)));
}

// ------------------------------------------------------------ leg pose
export function leg(s) {
  const H = [s * 0.088, 0.905, 0.0]; // femoral head centre
  const K = [s * 0.095, 0.487, 0.002]; // knee centre
  const A = [s * 0.1, 0.075, -0.014]; // ankle (talocrural) centre
  const toe = 6 * D2R;
  const fw = norm([s * Math.sin(toe), 0, Math.cos(toe)]); // foot forward
  return { H, K, A, fw, s };
}

// foot-local point: fwd (towards toes, from ankle), lat (towards little toe), up (height above floor)
export function footPt(L, fwd, lat, up) {
  const base = [L.A[0], 0, L.A[2]];
  const lv = norm([L.s * Math.cos(6 * D2R), 0, -Math.sin(6 * D2R)]);
  return add(base, add(scale(L.fw, fwd), add(scale(lv, lat), [0, up, 0])));
}

export function thighPt(L, t, lat = 0, fwd = 0) {
  const p = add(L.H, scale(sub(L.K, L.H), t));
  return add(p, [L.s * lat, 0, fwd]);
}
export function shinPt(L, t, lat = 0, fwd = 0) {
  const p = add(L.K, scale(sub(L.A, L.K), t));
  return add(p, [L.s * lat, 0, fwd]);
}

// ------------------------------------------------------------ spine curve
// Vertebral body centres (y, z) control points
export const SPINE_CTRL = [
  [1.578, -0.016], // dens / C1 level
  [1.53, -0.018],
  [1.48, -0.018],
  [1.445, -0.025], // C7
  [1.40, -0.036],
  [1.33, -0.047],
  [1.26, -0.051], // T7-T8
  [1.19, -0.046],
  [1.14, -0.037], // T12
  [1.08, -0.026],
  [1.03, -0.021], // L3-L4
  [0.982, -0.03], // L5
];

// ------------------------------------------------------------ skin SDF
export function skinSDF() {
  const parts = [];
  // ---- head
  const head = sunion(
    0.02,
    ellipsoid([0, 1.664, -0.01], [0.079, 0.088, 0.098]),
    ellipsoid([0, 1.672, 0.034], [0.07, 0.064, 0.06]),
    ellipsoid([0, 1.626, -0.05], [0.068, 0.058, 0.065]),
    ellipsoid([0, 1.585, 0.026], [0.06, 0.066, 0.07]),
    capsule([0.05, 1.548, -0.006], [0, 1.523, 0.068], 0.013),
    capsule([-0.05, 1.548, -0.006], [0, 1.523, 0.068], 0.013),
    sphere([0, 1.528, 0.079], 0.018),
    sphere([0.049, 1.613, 0.052], 0.021),
    sphere([-0.049, 1.613, 0.052], 0.021),
  );
  const face = sunion(
    0.006,
    head,
    roundCone([0, 1.643, 0.088], [0, 1.604, 0.109], 0.007, 0.0105),
    ellipsoid([0, 1.6, 0.099], [0.016, 0.008, 0.009]),
    ellipsoid([0, 1.567, 0.088], [0.021, 0.0085, 0.008]),
    capsule([-0.035, 1.656, 0.086], [0.035, 1.656, 0.086], 0.007),
  );
  const eyes = (x, y, z) => {
    const a = Math.hypot(x - 0.031, y - 1.637, z - 0.08) - 0.0125;
    const b = Math.hypot(x + 0.031, y - 1.637, z - 0.08) - 0.0125;
    return Math.min(a, b);
  };
  const sockets = (x, y, z) => {
    const a = Math.hypot(x - 0.032, y - 1.639, z - 0.103) - 0.017;
    const b = Math.hypot(x + 0.032, y - 1.639, z - 0.103) - 0.017;
    return Math.min(a, b);
  };
  const earL = ellipsoid([0.078, 1.632, -0.012], [0.008, 0.029, 0.017]);
  const earR = ellipsoid([-0.078, 1.632, -0.012], [0.008, 0.029, 0.017]);
  const headAll = (x, y, z) => {
    let d = face(x, y, z);
    d = smax(d, -sockets(x, y, z), 0.01);
    d = smin(d, eyes(x, y, z), 0.006);
    d = smin(d, Math.min(earL(x, y, z), earR(x, y, z)), 0.006);
    return d;
  };
  parts.push(headAll);

  // ---- neck
  const neck = sunion(
    0.02,
    capsule([0, 1.44, -0.014], [0, 1.575, -0.008], 0.058),
    ellipsoid([0, 1.494, 0.043], [0.015, 0.018, 0.013]),
    capsule([0.058, 1.6, -0.02], [0.014, 1.448, 0.055], 0.013),
    capsule([-0.058, 1.6, -0.02], [-0.014, 1.448, 0.055], 0.013),
  );

  // ---- torso
  const torso = sunion(
    0.055,
    ellipsoid([0, 1.3, -0.008], [0.158, 0.165, 0.11]),
    ellipsoid([0.115, 1.25, -0.045], [0.05, 0.11, 0.055]),
    ellipsoid([-0.115, 1.25, -0.045], [0.05, 0.11, 0.055]),
    ellipsoid([0, 1.12, 0.0], [0.142, 0.17, 0.105]),
    ellipsoid([0.098, 1.035, -0.01], [0.06, 0.072, 0.085]),
    ellipsoid([-0.098, 1.035, -0.01], [0.06, 0.072, 0.085]),
    ellipsoid([0, 0.955, -0.008], [0.16, 0.122, 0.112]),
    ellipsoid([0, 0.99, 0.035], [0.12, 0.08, 0.07]),
    ellipsoid([0, 0.872, 0.04], [0.062, 0.045, 0.046]),
    capsule([0.055, 1.488, -0.03], [0.172, 1.438, -0.016], 0.038),
    capsule([-0.055, 1.488, -0.03], [-0.172, 1.438, -0.016], 0.038),
    sphere([0.068, 0.892, -0.06], 0.086),
    sphere([-0.068, 0.892, -0.06], 0.086),
    ellipsoid([0, 1.385, 0.018], [0.135, 0.07, 0.06]),
    ellipsoid([0.1, 1.34, -0.083], [0.066, 0.1, 0.047]),
    ellipsoid([-0.1, 1.34, -0.083], [0.066, 0.1, 0.047]),
    ellipsoid([0.032, 1.17, -0.082], [0.032, 0.21, 0.037]),
    ellipsoid([-0.032, 1.17, -0.082], [0.032, 0.21, 0.037]),
  );
  const clav = sunion(
    0.02,
    capsule([0.022, 1.432, 0.066], [0.165, 1.458, 0.0], 0.011),
    capsule([-0.022, 1.432, 0.066], [-0.165, 1.458, 0.0], 0.011),
  );
  const pecs = sunion(
    0.03,
    ellipsoid([0.078, 1.322, 0.06], [0.08, 0.058, 0.048]),
    ellipsoid([-0.078, 1.322, 0.06], [0.08, 0.058, 0.048]),
  );
  const shoulders = sunion(
    0.03,
    sphere([0.18, 1.402, -0.006], 0.05),
    sphere([-0.18, 1.402, -0.006], 0.05),
  );

  // ---- arms
  const armParts = [];
  for (const s of [1, -1]) {
    const A = arm(s);
    const Ssk = add(A.S, [s * 0.004, -0.01, 0]);
    armParts.push(
      sunion(
        0.025,
        roundCone(Ssk, A.E, 0.046, 0.034),
        ellipsoid(upperArmPt(A, 0.42, 0, 0.012), [0.03, 0.075, 0.031], basisFromY(A.d1)),
        ellipsoid(upperArmPt(A, 0.38, 0, -0.012), [0.033, 0.08, 0.031], basisFromY(A.d1)),
        sphere(A.E, 0.033),
        roundCone(A.E, A.W, 0.036, 0.024),
        ellipsoid(forearmPt(A, 0.28, 0, 0), [0.039, 0.08, 0.032], basisFromY(A.d2)),
      ),
    );
    // hand
    const handRot = basis(A.l, A.u, A.f);
    const palm = box(handPt(A, 0.002, 0.052, 0.001), [0.041, 0.048, 0.013], 0.012, handRot);
    const fingers = [];
    const fx = [0.027, 0.0095, -0.0085, -0.026];
    const fl = [0.079, 0.088, 0.083, 0.068];
    for (let i = 0; i < 4; i++) {
      const base = handPt(A, fx[i], 0.098, 0.0);
      const tip = handPt(A, fx[i] * 1.12, 0.098 + fl[i], 0.004);
      fingers.push(roundCone(base, tip, 0.0095, 0.0075));
    }
    const thumb = sunion(
      0.006,
      roundCone(handPt(A, 0.03, 0.022, 0.012), handPt(A, 0.05, 0.06, 0.02), 0.014, 0.011),
      roundCone(handPt(A, 0.05, 0.06, 0.02), handPt(A, 0.063, 0.105, 0.019), 0.011, 0.0085),
    );
    armParts.push(sunion(0.008, palm, thumb, sunion(0.004, ...fingers)));
    // wrist blend
    armParts.push(roundCone(A.W, handPt(A, 0, 0.02, 0), 0.024, 0.026));
  }

  // ---- legs
  const legParts = [];
  for (const s of [1, -1]) {
    const L = leg(s);
    const thigh = sunion(
      0.04,
      roundCone([s * 0.093, 0.86, -0.008], [s * 0.096, 0.5, 0.0], 0.08, 0.05),
      ellipsoid(thighPt(L, 0.42, 0.008, 0.028), [0.062, 0.15, 0.055]),
      ellipsoid(thighPt(L, 0.4, 0.0, -0.03), [0.056, 0.14, 0.05]),
      ellipsoid(thighPt(L, 0.25, -0.03, 0.0), [0.045, 0.1, 0.06]),
      ellipsoid([s * 0.138, 0.875, -0.01], [0.032, 0.05, 0.045]),
    );
    const knee = sunion(0.02, sphere([L.K[0], L.K[1], L.K[2] + 0.006], 0.047), sphere([L.K[0], L.K[1] + 0.01, 0.04], 0.022));
    const shin = sunion(
      0.03,
      roundCone([L.K[0], L.K[1] - 0.02, -0.004], [L.A[0], L.A[1] + 0.03, L.A[2]], 0.045, 0.028),
      ellipsoid(shinPt(L, 0.3, 0.004, -0.034), [0.047, 0.1, 0.043]),
      ellipsoid(shinPt(L, 0.22, -0.01, 0.012), [0.03, 0.08, 0.03]),
    );
    const ankle = sunion(
      0.012,
      ellipsoid(L.A, [0.034, 0.03, 0.03]),
      sphere([L.A[0] - s * 0.024, L.A[1] - 0.006, L.A[2]], 0.012),
      sphere([L.A[0] + s * 0.026, L.A[1] - 0.012, L.A[2] - 0.005], 0.012),
    );
    const heel = sphere(footPt(L, -0.04, 0.002, 0.034), 0.033);
    const footBody = sunion(
      0.02,
      ellipsoid(footPt(L, 0.045, 0.004, 0.032), [0.041, 0.03, 0.085]),
      ellipsoid(footPt(L, 0.11, 0.006, 0.022), [0.046, 0.022, 0.05]),
    );
    const toes = [];
    const tl = [[-0.03, 0.198, 0.0115], [-0.009, 0.19, 0.0085], [0.01, 0.183, 0.008], [0.026, 0.172, 0.0075], [0.04, 0.16, 0.007]];
    for (const [lat, len, r] of tl) toes.push(roundCone(footPt(L, 0.14, lat, 0.018), footPt(L, len, lat * 1.05, r + 0.001), r + 0.002, r));
    let foot = sunion(0.02, ankle, heel, footBody);
    foot = sunion(0.006, foot, sunion(0.003, ...toes));
    const floorCut = (x, y, z) => smax(foot(x, y, z), -y + 0.0005, 0.006);
    legParts.push(sunion(0.03, thigh, knee, shin), floorCut);
  }

  const body = sunion(0.045, torso, pecs, shoulders, clav);
  const upper = sunion(0.03, body, neck);
  const all = [upper, ...armParts, ...legParts];
  const limbsK = 0.035;
  return (x, y, z) => {
    let d = headAll(x, y, z);
    d = smin(d, all[0](x, y, z), 0.03);
    for (let i = 1; i < all.length; i++) d = smin(d, all[i](x, y, z), limbsK);
    return d;
  };
}

export const SKIN_BOUNDS = { min: [-0.4, -0.01, -0.19], max: [0.4, 1.78, 0.25] };
