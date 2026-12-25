/**
 * Core Lie group & polyhedral manifold operations for Almost-Group Lab.
 * Works in both Browser (globalThis.tf from CDN) and Node.js tests.
 *
 * Supported spaces:
 *  - 'so3'     : 3D rotational groups SO(3) ~= S^3 / {+-1}, dim = 4
 *  - 's3'      : Binary groups / 4D polytopes S^3 ~= SU(2), dim = 4
 *  - 'so4'     : Full 4D rotational groups SO(4) ~= (S^3 x S^3) / {+-(1,1)}, dim = 8
 *  - 's2-axis' : Polyhedral vertex-axis rotations on S^2 via Rodrigues, dim = 3
 *  - 'so2'     : 2D rotational groups SO(2) ~= S^1, dim = 2
 */

const EPS = 1e-8;
const PHI = (1 + Math.sqrt(5)) / 2;

export function elementDim(space) {
  switch (space) {
    case 'so3':
    case 's3':
      return 4;
    case 'so4':
      return 8;
    case 's2-axis':
      return 3;
    case 'so2':
      return 2;
    default:
      return 4;
  }
}

export function identityElement(space) {
  switch (space) {
    case 'so3':
    case 's3':
      return [1, 0, 0, 0];
    case 'so4':
      return [1, 0, 0, 0, 1, 0, 0, 0];
    case 's2-axis':
      return [0, 0, 1];
    case 'so2':
      return [1, 0];
    default:
      return [1, 0, 0, 0];
  }
}

/** Deterministic Mulberry32 PRNG */
export function createRng(seed = 42) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randn(rng) {
  const u1 = Math.max(1e-12, rng());
  const u2 = rng();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

function normalizeVec(v) {
  let s = 0;
  for (let i = 0; i < v.length; i++) s += v[i] * v[i];
  const len = Math.sqrt(s);
  const inv = len > 1e-12 ? 1 / len : 1;
  return v.map((x) => x * inv);
}

export function projectElementJS(v, space) {
  if (space === 'so4') {
    const l = normalizeVec(v.slice(0, 4));
    const r = normalizeVec(v.slice(4, 8));
    return [...l, ...r];
  }
  return normalizeVec(v);
}

// ── Pure-JS Group Operations (for diagnostics, Cayley table, ghost overlay) ──

export function quatMulJS(a, b) {
  return [
    a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
    a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
    a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
    a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
  ];
}

export function quatConjJS(q) {
  return [q[0], -q[1], -q[2], -q[3]];
}

export function quatRotateVec3JS(q, v) {
  const qv = [0, v[0], v[1], v[2]];
  const r = quatMulJS(quatMulJS(q, qv), quatConjJS(q));
  return [r[1], r[2], r[3]];
}

export function rodriguesJS(axis, vec, theta) {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  const dot = axis[0] * vec[0] + axis[1] * vec[1] + axis[2] * vec[2];
  const cx = axis[1] * vec[2] - axis[2] * vec[1];
  const cy = axis[2] * vec[0] - axis[0] * vec[2];
  const cz = axis[0] * vec[1] - axis[1] * vec[0];
  const oneMinusC = 1 - c;
  return [
    vec[0] * c + cx * s + axis[0] * dot * oneMinusC,
    vec[1] * c + cy * s + axis[1] * dot * oneMinusC,
    vec[2] * c + cz * s + axis[2] * dot * oneMinusC,
  ];
}

export function groupMulJS(a, b, space, theta = Math.PI) {
  switch (space) {
    case 'so3':
    case 's3':
      return quatMulJS(a, b);
    case 'so4':
      return [...quatMulJS(a.slice(0, 4), b.slice(0, 4)), ...quatMulJS(a.slice(4, 8), b.slice(4, 8))];
    case 's2-axis':
      return rodriguesJS(a, b, theta);
    case 'so2':
      return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
    default:
      return quatMulJS(a, b);
  }
}

export function groupInvJS(a, space) {
  switch (space) {
    case 'so3':
    case 's3':
      return quatConjJS(a);
    case 'so4':
      return [...quatConjJS(a.slice(0, 4)), ...quatConjJS(a.slice(4, 8))];
    case 's2-axis':
      return a.slice(); // Axis itself; inverse rotation has angle -theta
    case 'so2':
      return [a[0], -a[1]];
    default:
      return quatConjJS(a);
  }
}

export function groupDistSqJS(a, b, space) {
  if (space === 'so3') {
    const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
    return Math.max(0, 1 - d * d);
  }
  if (space === 'so4') {
    const dL = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
    const dR = a[4] * b[4] + a[5] * b[5] + a[6] * b[6] + a[7] * b[7];
    return Math.max(0, 1 - dL * dR);
  }
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
  return Math.max(0, 2 - 2 * dot);
}

// ── Analytical Known Subgroups (for testing & perturbed-subgroup init) ──

function canonicalHalf(q) {
  // Choose canonical representative of +-q with first non-zero coordinate positive
  for (let i = 0; i < 4; i++) {
    if (Math.abs(q[i]) > 1e-9) {
      return q[i] < 0 ? q.map((v) => -v) : q.slice();
    }
  }
  return q.slice();
}

function dedupeQuats(list, antipodal = false) {
  const out = [];
  for (const raw of list) {
    const q = antipodal ? canonicalHalf(normalizeVec(raw)) : normalizeVec(raw);
    let dup = false;
    for (const u of out) {
      const d = q[0] * u[0] + q[1] * u[1] + q[2] * u[2] + q[3] * u[3];
      if ((antipodal ? Math.abs(d) : d) > 1 - 1e-6) {
        dup = true;
        break;
      }
    }
    if (!dup) out.push(q);
  }
  return out;
}

export function analyticalSubgroup(name) {
  const t24 = [];
  // +-1, +-i, +-j, +-k (8)
  for (let i = 0; i < 4; i++) {
    for (const s of [-1, 1]) {
      const q = [0, 0, 0, 0];
      q[i] = s;
      t24.push(q);
    }
  }
  // (+-1, +-1, +-1, +-1)/2 (16)
  for (const s0 of [-0.5, 0.5]) {
    for (const s1 of [-0.5, 0.5]) {
      for (const s2 of [-0.5, 0.5]) {
        for (const s3 of [-0.5, 0.5]) {
          t24.push([s0, s1, s2, s3]);
        }
      }
    }
  }

  if (name === '2T') return dedupeQuats(t24, false);
  if (name === 'T') return dedupeQuats(t24, true);

  if (name === '2O' || name === 'O') {
    const o48 = [...t24];
    const invSqrt2 = Math.SQRT1_2;
    for (let i = 0; i < 4; i++) {
      for (let j = i + 1; j < 4; j++) {
        for (const si of [-invSqrt2, invSqrt2]) {
          for (const sj of [-invSqrt2, invSqrt2]) {
            const q = [0, 0, 0, 0];
            q[i] = si;
            q[j] = sj;
            o48.push(q);
          }
        }
      }
    }
    return dedupeQuats(o48, name === 'O');
  }

  if (name === '2I' || name === 'I') {
    const i120 = [...t24];
    // 12 even permutations of (0, 1, 2, 3)
    const evenPerms = [
      [0, 1, 2, 3], [0, 2, 3, 1], [0, 3, 1, 2],
      [1, 0, 3, 2], [1, 2, 0, 3], [1, 3, 2, 0],
      [2, 0, 1, 3], [2, 1, 3, 0], [2, 3, 0, 1],
      [3, 0, 2, 1], [3, 1, 0, 2], [3, 2, 1, 0],
    ];
    const base = [PHI / 2, 0.5, 1 / (2 * PHI), 0];
    for (const p of evenPerms) {
      for (const s0 of [-1, 1]) {
        for (const s1 of [-1, 1]) {
          for (const s2 of [-1, 1]) {
            const q = [0, 0, 0, 0];
            q[p[0]] = s0 * base[0];
            q[p[1]] = s1 * base[1];
            q[p[2]] = s2 * base[2];
            q[p[3]] = 0;
            i120.push(q);
          }
        }
      }
    }
    return dedupeQuats(i120, name === 'I');
  }

  if (name === 'cuboctahedron') {
    const verts = [];
    const s = Math.SQRT1_2;
    for (const a of [-s, s]) {
      for (const b of [-s, s]) {
        verts.push([a, b, 0], [a, 0, b], [0, a, b]);
      }
    }
    return verts;
  }

  return [];
}

/** Generate initial N x d element array */
export function initializeElements(space, n, initMode = 'random-uniform', seed = 42, pinIdentity = true) {
  const rng = createRng(seed);
  const d = elementDim(space);
  const rows = [];

  if (initMode === 'perturbed-subgroup' && (space === 'so3' || space === 's3')) {
    let baseName = 'T';
    if (space === 'so3') {
      baseName = n <= 16 ? 'T' : n <= 36 ? 'O' : 'I';
    } else {
      baseName = n <= 32 ? '2T' : n <= 72 ? '2O' : '2I';
    }
    const base = analyticalSubgroup(baseName);
    for (let i = 0; i < n; i++) {
      const src = base[i % base.length];
      const v = src.map((x) => x + 0.22 * randn(rng));
      rows.push(projectElementJS(v, space));
    }
  } else if (initMode === 'great-circle') {
    for (let i = 0; i < n; i++) {
      const ang = (2 * Math.PI * i) / n;
      let v;
      if (space === 'so3') {
        // Half-angle on S^3 for full 2pi cycle in SO(3)
        const ha = (Math.PI * i) / n;
        v = [Math.cos(ha), 0.05 * randn(rng), 0.05 * randn(rng), Math.sin(ha)];
      } else if (space === 's3') {
        v = [Math.cos(ang), 0.05 * randn(rng), 0.05 * randn(rng), Math.sin(ang)];
      } else if (space === 'so4') {
        v = [
          Math.cos(ang), 0.05 * randn(rng), 0.05 * randn(rng), Math.sin(ang),
          Math.cos(ang), 0.05 * randn(rng), 0.05 * randn(rng), Math.sin(ang),
        ];
      } else if (space === 's2-axis') {
        v = [Math.cos(ang), Math.sin(ang), 0.05 * randn(rng)];
      } else {
        v = [Math.cos(ang), Math.sin(ang)];
      }
      rows.push(projectElementJS(v, space));
    }
  } else if (initMode === 'fibonacci' && space === 's2-axis') {
    const ga = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const t = ga * i;
      rows.push([Math.cos(t) * r, y, Math.sin(t) * r]);
    }
  } else {
    // random-uniform (Haar measure on S^1, S^2, S^3, S^3 x S^3)
    for (let i = 0; i < n; i++) {
      const v = new Array(d);
      for (let j = 0; j < d; j++) v[j] = randn(rng);
      rows.push(projectElementJS(v, space));
    }
  }

  if (pinIdentity && space !== 's2-axis') {
    rows[0] = identityElement(space);
  }
  return rows;
}

// ── TensorFlow.js Differentiable Operations ──────────────────────────────

function getTf() {
  const t = globalThis.tf;
  if (!t) throw new Error('TensorFlow.js (globalThis.tf) is not loaded');
  return t;
}

/** Differentiable manifold projection onto S^3, S^3 x S^3, S^2, or S^1 */
export function projectElementsTF(raw, space) {
  const tf = getTf();
  if (space === 'so4') {
    const [qL, qR] = tf.split(raw, 2, 1);
    const nL = tf.maximum(tf.sqrt(tf.sum(tf.square(qL), 1, true)), EPS);
    const nR = tf.maximum(tf.sqrt(tf.sum(tf.square(qR), 1, true)), EPS);
    return tf.concat([qL.div(nL), qR.div(nR)], 1);
  }
  const norm = tf.maximum(tf.sqrt(tf.sum(tf.square(raw), 1, true)), EPS);
  return raw.div(norm);
}

/** Batched Hamilton quaternion product: A [B, 4], BMat [N, 4] -> [B, N, 4] */
export function quatProductMatrixTF(A, BMat) {
  const tf = getTf();
  const [aw, ax, ay, az] = tf.split(A, 4, 1); // [B, 1]
  const [bw, bx, by, bz] = tf.split(BMat, 4, 1); // [N, 1]
  const bwt = bw.transpose();
  const bxt = bx.transpose();
  const byt = by.transpose();
  const bzt = bz.transpose();

  const pw = aw.mul(bwt).sub(ax.mul(bxt)).sub(ay.mul(byt)).sub(az.mul(bzt));
  const px = aw.mul(bxt).add(ax.mul(bwt)).add(ay.mul(bzt)).sub(az.mul(byt));
  const py = aw.mul(byt).sub(ax.mul(bzt)).add(ay.mul(bwt)).add(az.mul(bxt));
  const pz = aw.mul(bzt).add(ax.mul(byt)).sub(ay.mul(bxt)).add(az.mul(bwt));

  return tf.stack([pw, px, py, pz], 2); // [B, N, 4]
}

/** Pairwise squared distance matrix D[i, j] of shape [N, N] */
export function computePairwiseDistSqTF(G, space) {
  const tf = getTf();
  if (space === 'so3') {
    const dots = tf.matMul(G, G, false, true);
    return tf.maximum(0.0, tf.sub(1.0, tf.square(dots)));
  }
  if (space === 'so4') {
    const [gL, gR] = tf.split(G, 2, 1);
    const dL = tf.matMul(gL, gL, false, true);
    const dR = tf.matMul(gR, gR, false, true);
    return tf.maximum(0.0, tf.sub(1.0, tf.mul(dL, dR)));
  }
  const dots = tf.matMul(G, G, false, true);
  return tf.maximum(0.0, tf.sub(2.0, tf.mul(2.0, dots)));
}

/**
 * Compute squared distance tensor E[b, j, k] = d^2(g_{i_b} * g_j, g_k)
 * Returns tensor of shape [B, N, N] where B = batchIndices ? batchIndices.length : N.
 */
export function computeActionDistSqTF(G, space, opts = {}) {
  const tf = getTf();
  const N = G.shape[0];
  const { batchIndices = null, axisAngles = null } = opts;

  const GSub = batchIndices ? tf.gather(G, batchIndices) : G;
  const B = GSub.shape[0];

  if (space === 'so3' || space === 's3') {
    const P = quatProductMatrixTF(GSub, G); // [B, N, 4]
    const PFlat = P.reshape([B * N, 4]);
    const dots = tf.matMul(PFlat, G, false, true); // [B*N, N]
    const distSq =
      space === 'so3'
        ? tf.maximum(0.0, tf.sub(1.0, tf.square(dots)))
        : tf.maximum(0.0, tf.sub(2.0, tf.mul(2.0, dots)));
    return distSq.reshape([B, N, N]);
  }

  if (space === 'so4') {
    const [gL, gR] = tf.split(G, 2, 1);
    const [subL, subR] = tf.split(GSub, 2, 1);
    const pL = quatProductMatrixTF(subL, gL).reshape([B * N, 4]);
    const pR = quatProductMatrixTF(subR, gR).reshape([B * N, 4]);
    const dL = tf.matMul(pL, gL, false, true);
    const dR = tf.matMul(pR, gR, false, true);
    return tf.maximum(0.0, tf.sub(1.0, tf.mul(dL, dR))).reshape([B, N, N]);
  }

  if (space === 's2-axis') {
    // Rodrigues formula: R(x_i, theta_i) x_j
    // x_i: [B, 1, 3], x_j: [1, N, 3]
    const xi = GSub.expandDims(1);
    const xj = G.expandDims(0);
    const thetaSub = batchIndices ? tf.gather(axisAngles, batchIndices) : axisAngles; // [B]
    const theta = thetaSub.reshape([B, 1, 1]);
    const cosT = tf.cos(theta);
    const sinT = tf.sin(theta);
    const oneMinusC = tf.sub(1.0, cosT);

    // Dot product x_i . x_j -> [B, N, 1]
    const dot = tf.sum(tf.mul(xi, xj), 2, true);
    // Cross product x_i x x_j -> [B, N, 3]
    const [ix, iy, iz] = tf.split(xi, 3, 2);
    const [jx, jy, jz] = tf.split(xj, 3, 2);
    const cross = tf.concat(
      [
        iy.mul(jz).sub(iz.mul(jy)),
        iz.mul(jx).sub(ix.mul(jz)),
        ix.mul(jy).sub(iy.mul(jx)),
      ],
      2
    );

    const P = xj.mul(cosT).add(cross.mul(sinT)).add(xi.mul(dot).mul(oneMinusC)); // [B, N, 3]
    const PFlat = P.reshape([B * N, 3]);
    const dots = tf.matMul(PFlat, G, false, true);
    return tf.maximum(0.0, tf.sub(2.0, tf.mul(2.0, dots))).reshape([B, N, N]);
  }

  // so2: complex multiplication
  const [ac, as] = tf.split(GSub, 2, 1);
  const [bc, bs] = tf.split(G, 2, 1);
  const pc = ac.mul(bc.transpose()).sub(as.mul(bs.transpose()));
  const ps = ac.mul(bs.transpose()).add(as.mul(bc.transpose()));
  const PFlat = tf.stack([pc, ps], 2).reshape([B * N, 2]);
  const dots = tf.matMul(PFlat, G, false, true);
  return tf.maximum(0.0, tf.sub(2.0, tf.mul(2.0, dots))).reshape([B, N, N]);
}

/** Inverse elements tensor G^{-1} of shape [N, d] */
export function groupInverseTF(G, space) {
  const tf = getTf();
  if (space === 'so3' || space === 's3') {
    return G.mul(tf.tensor2d([[1, -1, -1, -1]]));
  }
  if (space === 'so4') {
    return G.mul(tf.tensor2d([[1, -1, -1, -1, 1, -1, -1, -1]]));
  }
  if (space === 'so2') {
    return G.mul(tf.tensor2d([[1, -1]]));
  }
  return G;
}
