/**
 * Algebraic & epistemic diagnostics for Almost-Group Lab:
 *  - Exact hard closure RMS error, per-element defect, N x N Cayley table
 *  - Minimum pairwise separation, KDE densities & Shannon entropy
 *  - Identity & inverse defects
 *  - Latin-square bijectivity defect & discrete associativity defect
 *  - Approximate element order spectrum & automatic group fingerprinter
 *  - Matrix permutation helpers (none, order, defect, greedy-nn, spectral Fiedler)
 */

import {
  groupDistSqJS,
  groupInvJS,
  groupMulJS,
  identityElement,
  createRng,
} from './groups.js';

/** Small symmetric matrix eigenvalues via cyclic Jacobi (d <= 4) */
function symmetricEigenvalues(mat) {
  const d = mat.length;
  const A = mat.map((row) => row.slice());
  for (let iter = 0; iter < 30; iter++) {
    let maxVal = 0;
    let p = 0;
    let q = 1;
    for (let i = 0; i < d; i++) {
      for (let j = i + 1; j < d; j++) {
        const v = Math.abs(A[i][j]);
        if (v > maxVal) {
          maxVal = v;
          p = i;
          q = j;
        }
      }
    }
    if (maxVal < 1e-10) break;
    const diff = A[q][q] - A[p][p];
    const tau = diff / (2 * A[p][q]);
    const t =
      tau >= 0
        ? 1.0 / (tau + Math.hypot(1, tau))
        : -1.0 / (-tau + Math.hypot(1, tau));
    const c = 1 / Math.sqrt(1 + t * t);
    const s = t * c;
    const app = A[p][p];
    const aqq = A[q][q];
    const apq = A[p][q];
    A[p][p] = c * c * app - 2 * s * c * apq + s * s * aqq;
    A[q][q] = s * s * app + 2 * s * c * apq + c * c * aqq;
    A[p][q] = 0;
    A[q][p] = 0;
    for (let k = 0; k < d; k++) {
      if (k === p || k === q) continue;
      const akp = A[k][p];
      const akq = A[k][q];
      A[k][p] = c * akp - s * akq;
      A[p][k] = A[k][p];
      A[k][q] = s * akp + c * akq;
      A[q][k] = A[k][q];
    }
  }
  return A.map((row, i) => row[i]).sort((a, b) => b - a);
}

export function computeCovarianceRank(elements, space) {
  const N = elements.length;
  if (N === 0) return { rank: 0, eigenvalues: [] };
  const d = space === 'so4' ? 4 : elements[0].length;
  const cov = Array.from({ length: d }, () => new Array(d).fill(0));
  for (let i = 0; i < N; i++) {
    const v = elements[i];
    for (let r = 0; r < d; r++) {
      for (let c = 0; c < d; c++) {
        cov[r][c] += v[r] * v[c];
      }
    }
  }
  for (let r = 0; r < d; r++) {
    for (let c = 0; c < d; c++) cov[r][c] /= N;
  }
  const eigenvalues = symmetricEigenvalues(cov);
  const rank = eigenvalues.filter((ev) => ev > 0.03).length;
  return { rank, eigenvalues };
}

/**
 * Full exact diagnostics on CPU arrays.
 * For large N (> 90), supports lightweight mode or full evaluation.
 */
export function computeDiagnostics(elements, space, opts = {}) {
  const N = elements.length;
  const { axisAngles = null, maxCayleyN = 120 } = opts;
  const id = identityElement(space);

  // 1. Pairwise distances, min separation, KDE density & entropy
  let minSepSq = Infinity;
  const densities = new Float64Array(N);
  const pairDistSq = N <= maxCayleyN ? new Float32Array(N * N) : null;
  let rhoSum = 0;

  for (let i = 0; i < N; i++) {
    let rho = 1.0; // self-term exp(0) = 1
    for (let j = 0; j < N; j++) {
      if (i === j) continue;
      const d2 = groupDistSqJS(elements[i], elements[j], space);
      if (pairDistSq) pairDistSq[i * N + j] = d2;
      if (d2 < minSepSq) minSepSq = d2;
      rho += Math.exp(-d2 / 0.25);
    }
    densities[i] = rho;
    rhoSum += rho;
  }

  let entropy = 0;
  for (let i = 0; i < N; i++) {
    const p = densities[i] / (rhoSum + 1e-12);
    entropy -= p * Math.log(p + 1e-12);
  }
  const minSep = N > 1 ? Math.sqrt(Math.max(0, minSepSq)) : 0;

  // 2. Hard closure error, per-element defect, and induced Cayley table
  const perElementDefect = new Float64Array(N);
  const cayleyTable = new Int16Array(N * N);
  const errorMatrix = new Float32Array(N * N);
  let totalErrSq = 0;

  for (let i = 0; i < N; i++) {
    const theta = axisAngles ? axisAngles[i] : Math.PI;
    let rowSum = 0;
    for (let j = 0; j < N; j++) {
      const prod = groupMulJS(elements[i], elements[j], space, theta);
      let bestK = 0;
      let bestD2 = Infinity;
      for (let k = 0; k < N; k++) {
        const d2 = groupDistSqJS(prod, elements[k], space);
        if (d2 < bestD2) {
          bestD2 = d2;
          bestK = k;
        }
      }
      cayleyTable[i * N + j] = bestK;
      errorMatrix[i * N + j] = bestD2;
      rowSum += bestD2;
    }
    perElementDefect[i] = Math.sqrt(rowSum / Math.max(1, N));
    totalErrSq += rowSum;
  }
  const closureRms = Math.sqrt(totalErrSq / Math.max(1, N * N));

  // 3. Identity & inverse defects
  let idDefectSq = Infinity;
  let invSumSq = 0;
  if (space !== 's2-axis') {
    for (let k = 0; k < N; k++) {
      const d2 = groupDistSqJS(id, elements[k], space);
      if (d2 < idDefectSq) idDefectSq = d2;
    }
    for (let i = 0; i < N; i++) {
      const inv = groupInvJS(elements[i], space);
      let best = Infinity;
      for (let k = 0; k < N; k++) {
        const d2 = groupDistSqJS(inv, elements[k], space);
        if (d2 < best) best = d2;
      }
      invSumSq += best;
    }
  } else {
    idDefectSq = 0;
  }
  const idDefect = Math.sqrt(Math.max(0, idDefectSq));
  const invDefect = Math.sqrt(invSumSq / Math.max(1, N));

  // 4. Latin-square defect (rows + cols for groups; row bijectivity for s2-axis quandle actions)
  let badLines = 0;
  const totalLines = space === 's2-axis' ? N : 2 * N;
  const seen = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    seen.fill(0);
    let ok = true;
    for (let j = 0; j < N; j++) {
      const v = cayleyTable[i * N + j];
      if (seen[v]) {
        ok = false;
        break;
      }
      seen[v] = 1;
    }
    if (!ok) badLines++;
  }
  if (space !== 's2-axis') {
    for (let j = 0; j < N; j++) {
      seen.fill(0);
      let ok = true;
      for (let i = 0; i < N; i++) {
        const v = cayleyTable[i * N + j];
        if (seen[v]) {
          ok = false;
          break;
        }
        seen[v] = 1;
      }
      if (!ok) badLines++;
    }
  }
  const latinDefect = badLines / Math.max(1, totalLines);

  // 5. Discrete associativity defect
  let assocBad = 0;
  let assocTotal = 0;
  if (space !== 's2-axis') {
    if (N <= 20) {
      for (let i = 0; i < N; i++) {
        for (let j = 0; j < N; j++) {
          const ij = cayleyTable[i * N + j];
          for (let k = 0; k < N; k++) {
            const jk = cayleyTable[j * N + k];
            if (cayleyTable[ij * N + k] !== cayleyTable[i * N + jk]) assocBad++;
            assocTotal++;
          }
        }
      }
    } else {
      const rng = createRng(1337);
      const samples = 1500;
      for (let s = 0; s < samples; s++) {
        const i = Math.floor(rng() * N);
        const j = Math.floor(rng() * N);
        const k = Math.floor(rng() * N);
        const ij = cayleyTable[i * N + j];
        const jk = cayleyTable[j * N + k];
        if (cayleyTable[ij * N + k] !== cayleyTable[i * N + jk]) assocBad++;
        assocTotal++;
      }
    }
  }
  const assocDefect = assocTotal > 0 ? assocBad / assocTotal : 0;

  // 6. Approximate element orders (m in 1..maxOrder)
  const orders = new Uint16Array(N);
  const orderCounts = {};
  const orderTolSq = 0.008;
  const maxOrder = Math.max(12, Math.min(N * 2, 120));
  if (space !== 's2-axis') {
    for (let i = 0; i < N; i++) {
      let cur = elements[i];
      let found = 0;
      for (let m = 1; m <= maxOrder; m++) {
        if (groupDistSqJS(cur, id, space) < orderTolSq) {
          found = m;
          break;
        }
        cur = groupMulJS(cur, elements[i], space);
      }
      orders[i] = found;
      orderCounts[found] = (orderCounts[found] || 0) + 1;
    }
  } else {
    // For s2-axis, report approximate rotation order 2pi / theta
    for (let i = 0; i < N; i++) {
      const th = axisAngles ? axisAngles[i] : Math.PI;
      const m = Math.round((2 * Math.PI) / Math.max(0.1, th));
      const clean = Math.abs((2 * Math.PI) / m - th) < 0.08 && m <= 24 ? m : 0;
      orders[i] = clean;
      orderCounts[clean] = (orderCounts[clean] || 0) + 1;
    }
  }

  // 7. Covariance rank & automatic group fingerprinter
  const { rank: covRank, eigenvalues } = computeCovarianceRank(elements, space);
  const { groupLabel, groupCode } = classifyGroup({
    space,
    N,
    closureRms,
    minSep,
    covRank,
    orderCounts,
    latinDefect,
  });

  return {
    closureRms,
    minSep,
    entropy,
    idDefect,
    invDefect,
    latinDefect,
    assocDefect,
    covRank,
    eigenvalues,
    groupLabel,
    groupCode,
    perElementDefect,
    densities,
    orders,
    orderCounts,
    cayleyTable,
    errorMatrix,
    pairDistSq,
  };
}

export function classifyGroup({ space, N, closureRms, minSep, covRank, orderCounts, latinDefect }) {
  if (minSep < 0.04) {
    return { groupLabel: `Collapsed (δ=${minSep.toFixed(2)})`, groupCode: 'collapsed' };
  }
  const isExact = closureRms < 0.015 && latinDefect < 0.02;

  if (space === 'so2') {
    return isExact
      ? { groupLabel: `C_${N} (Exact)`, groupCode: `C_${N}` }
      : { groupLabel: `Almost-C_${N}`, groupCode: 'almost' };
  }

  if (space === 's2-axis') {
    if (isExact) {
      if (N === 4 && covRank === 3) return { groupLabel: 'Tetrahedron (4)', groupCode: 'tetrahedron' };
      if (N === 6 && covRank === 3) return { groupLabel: 'Octahedron (6)', groupCode: 'octahedron' };
      if (N === 8 && covRank === 3) return { groupLabel: 'Cube (8)', groupCode: 'cube' };
      if (N === 12 && covRank === 3) return { groupLabel: 'Icosa / Cubocta (12)', groupCode: 'cuboctahedron' };
      if (N === 30 && covRank === 3) return { groupLabel: 'Icosidodecahedron (30)', groupCode: 'icosidodecahedron' };
      if (covRank <= 2) return { groupLabel: `Planar Ring (${N})`, groupCode: `ring_${N}` };
      return { groupLabel: `Symmetric Polyhedron (${N})`, groupCode: `poly_${N}` };
    }
    return { groupLabel: `Almost-Symmetric (${N})`, groupCode: 'almost' };
  }

  if (space === 'so3') {
    if (isExact) {
      if (covRank <= 2) return { groupLabel: `C_${N} (Cyclic 1D)`, groupCode: `C_${N}` };
      if (N === 12 && (orderCounts[3] || 0) >= 6 && (orderCounts[2] || 0) === 3) {
        return { groupLabel: 'T — Tetrahedral (12)', groupCode: 'T' };
      }
      if (N === 24 && (orderCounts[4] || 0) >= 4 && (orderCounts[3] || 0) >= 6) {
        return { groupLabel: 'O — Octahedral (24)', groupCode: 'O' };
      }
      if (N === 60 && (orderCounts[5] || 0) >= 16) {
        return { groupLabel: 'I — Icosahedral (60)', groupCode: 'I' };
      }
      if (N >= 4 && N % 2 === 0 && (orderCounts[2] || 0) >= N / 2) {
        return { groupLabel: `D_${N / 2} (Dihedral)`, groupCode: `D_${N / 2}` };
      }
      return { groupLabel: `Subgroup (${N})`, groupCode: `sub_${N}` };
    }
    if (covRank <= 2) return { groupLabel: `Near-C_${N} (1D)`, groupCode: 'almost-1d' };
    return { groupLabel: `Almost-Group (${N})`, groupCode: 'almost' };
  }

  if (space === 's3') {
    if (isExact) {
      if (covRank <= 2) {
        return {
          groupLabel: N % 2 === 0 ? `2C_${N / 2} (Cyclic 1D)` : `C_${N} (Cyclic 1D)`,
          groupCode: N % 2 === 0 ? `2C_${N / 2}` : `C_${N}`,
        };
      }
      if (N === 24 && (orderCounts[6] || 0) >= 6) {
        return { groupLabel: '2T — 24-Cell (24)', groupCode: '2T' };
      }
      if (N === 48 && (orderCounts[8] || 0) >= 8) {
        return { groupLabel: '2O — Binary Oct (48)', groupCode: '2O' };
      }
      if (N === 120 && (orderCounts[10] || 0) >= 20) {
        return { groupLabel: '2I — 600-Cell (120)', groupCode: '2I' };
      }
      if (N >= 8 && N % 4 === 0 && (orderCounts[4] || 0) >= N / 2) {
        return { groupLabel: `2D_${N / 4} (Binary Dihedral)`, groupCode: `2D_${N / 4}` };
      }
      return { groupLabel: `Binary Subgroup (${N})`, groupCode: `2sub_${N}` };
    }
    if (covRank <= 2) return { groupLabel: `Near-C_${N} (1D)`, groupCode: 'almost-1d' };
    return { groupLabel: `4D Almost-Group (${N})`, groupCode: 'almost' };
  }

  // so4
  return isExact
    ? { groupLabel: `SO(4) Subgroup (${N})`, groupCode: `SO4_${N}` }
    : { groupLabel: `SO(4) Almost-Group (${N})`, groupCode: 'almost' };
}

/** Reorder matrix rows/columns for the Cayley / Defect matrix chart */
export function computeMatrixPermutation(diag, n, mode = 'none') {
  const perm = Array.from({ length: n }, (_, i) => i);
  if (mode === 'none' || n <= 2) return perm;

  if (mode === 'order') {
    perm.sort((a, b) => {
      const oa = diag.orders[a] || 99;
      const ob = diag.orders[b] || 99;
      return oa !== ob ? oa - ob : diag.perElementDefect[a] - diag.perElementDefect[b];
    });
    return perm;
  }

  if (mode === 'defect') {
    perm.sort((a, b) => diag.perElementDefect[a] - diag.perElementDefect[b]);
    return perm;
  }

  if (mode === 'greedy-nn' && diag.pairDistSq) {
    const visited = new Uint8Array(n);
    const out = [0];
    visited[0] = 1;
    let cur = 0;
    for (let step = 1; step < n; step++) {
      let best = -1;
      let bestD = Infinity;
      for (let j = 0; j < n; j++) {
        if (visited[j]) continue;
        const d2 = diag.pairDistSq[cur * n + j];
        if (d2 < bestD) {
          bestD = d2;
          best = j;
        }
      }
      if (best < 0) break;
      visited[best] = 1;
      out.push(best);
      cur = best;
    }
    return out;
  }

  if (mode === 'spectral' && diag.pairDistSq) {
    // Shifted power iteration for Fiedler vector of Gaussian-affinity Laplacian
    let meanNN = 0;
    for (let i = 0; i < n; i++) {
      let best = Infinity;
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const d2 = diag.pairDistSq[i * n + j];
        if (d2 < best) best = d2;
      }
      meanNN += Math.sqrt(Math.max(1e-8, best));
    }
    const sigma = Math.max(0.05, meanNN / n);
    const denom = 2 * sigma * sigma;

    const W = new Float64Array(n * n);
    const deg = new Float64Array(n);
    let maxDeg = 0;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const w = Math.exp(-diag.pairDistSq[i * n + j] / denom);
        W[i * n + j] = w;
        deg[i] += w;
      }
      if (deg[i] > maxDeg) maxDeg = deg[i];
    }
    const shift = 2 * maxDeg + 1e-6;
    let v = new Float64Array(n);
    for (let i = 0; i < n; i++) v[i] = Math.sin(i * 1.6180339 + 0.37);

    const next = new Float64Array(n);
    for (let iter = 0; iter < 80; iter++) {
      let mean = 0;
      for (let i = 0; i < n; i++) mean += v[i];
      mean /= n;
      let normSq = 0;
      for (let i = 0; i < n; i++) {
        v[i] -= mean;
        normSq += v[i] * v[i];
      }
      const invNorm = 1 / (Math.sqrt(normSq) + 1e-12);
      for (let i = 0; i < n; i++) v[i] *= invNorm;

      for (let i = 0; i < n; i++) {
        let sum = (shift - deg[i]) * v[i];
        for (let j = 0; j < n; j++) sum += W[i * n + j] * v[j];
        next[i] = sum;
      }
      const tmp = v;
      v = next;
      next.set(tmp);
    }
    perm.sort((a, b) => v[a] - v[b]);
    return perm;
  }

  return perm;
}
