/**
 * Basin Geometry & Structural Stability Engine for Almost-Group Lab.
 * Shared between Browser (js/main.js) and Headless CLI (tools/cli.mjs).
 *
 * Implements:
 *  - Structured perturbation & cardinality-change scenarios (perturb, add, delete)
 *  - Global conjugation alignment via Horn's quaternion method (SO(3), S^3, SO(4), S^2)
 *  - Aligned structural displacement D(t) split into near-defect vs. far-from-defect
 *  - Neighborhood retention & trajectory outcome classification
 *  - Riemannian tangent gradient norm & stationarity control
 */

import {
  analyticalSubgroup,
  applyTangentsJS,
  createRng,
  elementDim,
  geodesicAngleJS,
  groupDistSqJS,
  identityElement,
  projectElementJS,
  projectElementsTF,
  quatConjJS,
  quatMulJS,
  samplePerturbationTangents,
  subgroupComplement,
  subgroupSpace,
} from './groups.js';
import { computeCompositeLossTF } from './loss.js';
import { computeDiagnostics } from './diagnostics.js';

function randn(rng) {
  const u1 = Math.max(1e-12, rng());
  const u2 = rng();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

/** Symmetric 4x4 Jacobi eigendecomposition returning eigenvector of largest eigenvalue */
function largestEigenvector4x4(mat) {
  const A = mat.map((r) => r.slice());
  const V = [
    [1, 0, 0, 0],
    [0, 1, 0, 0],
    [0, 0, 1, 0],
    [0, 0, 0, 1],
  ];

  for (let iter = 0; iter < 40; iter++) {
    let maxVal = 0;
    let p = 0;
    let q = 1;
    for (let i = 0; i < 4; i++) {
      for (let j = i + 1; j < 4; j++) {
        const v = Math.abs(A[i][j]);
        if (v > maxVal) {
          maxVal = v;
          p = i;
          q = j;
        }
      }
    }
    if (maxVal < 1e-12) break;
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

    for (let k = 0; k < 4; k++) {
      if (k === p || k === q) continue;
      const akp = A[k][p];
      const akq = A[k][q];
      A[k][p] = c * akp - s * akq;
      A[p][k] = A[k][p];
      A[k][q] = s * akp + c * akq;
      A[q][k] = A[k][q];
    }
    for (let k = 0; k < 4; k++) {
      const vkp = V[k][p];
      const vkq = V[k][q];
      V[k][p] = c * vkp - s * vkq;
      V[k][q] = s * vkp + c * vkq;
    }
  }

  let bestIdx = 0;
  for (let i = 1; i < 4; i++) {
    if (A[i][i] > A[bestIdx][bestIdx]) bestIdx = i;
  }
  const vec = [V[0][bestIdx], V[1][bestIdx], V[2][bestIdx], V[3][bestIdx]];
  const norm = Math.hypot(vec[0], vec[1], vec[2], vec[3]) || 1;
  return vec.map((x) => x / norm);
}

/**
 * Optimal unit quaternion h maximizing sum_i (h * p_i * h^-1) . q_i
 * where p_i, q_i are 3D vectors (Horn's quaternion method).
 */
function hornOptimalQuaternion(srcVecs, dstVecs) {
  let sxx = 0, sxy = 0, sxz = 0;
  let syx = 0, syy = 0, syz = 0;
  let szx = 0, szy = 0, szz = 0;

  for (let i = 0; i < srcVecs.length; i++) {
    const p = srcVecs[i];
    const q = dstVecs[i];
    sxx += p[0] * q[0]; sxy += p[0] * q[1]; sxz += p[0] * q[2];
    syx += p[1] * q[0]; syy += p[1] * q[1]; syz += p[1] * q[2];
    szx += p[2] * q[0]; szy += p[2] * q[1]; szz += p[2] * q[2];
  }

  const normCheck = Math.abs(sxx) + Math.abs(syy) + Math.abs(szz) +
    Math.abs(sxy) + Math.abs(sxz) + Math.abs(syx) + Math.abs(syz) + Math.abs(szx) + Math.abs(szy);
  if (normCheck < 1e-12) return [1, 0, 0, 0];

  const K = [
    [sxx + syy + szz, syz - szy, szx - sxz, sxy - syx],
    [syz - szy, sxx - syy - szz, sxy + syx, szx + sxz],
    [szx - sxz, sxy + syx, -sxx + syy - szz, syz + szy],
    [sxy - syx, szx + sxz, syz + szy, -sxx - syy + szz],
  ];
  return largestEigenvector4x4(K);
}

function conjugateQuat(h, q) {
  return quatMulJS(quatMulJS(h, q), quatConjJS(h));
}

/**
 * Align `current` elements to `reference` elements by removing global conjugation:
 *   g_i -> h* g_i (h*)^-1   (for SO(3), S^3, SO(4))
 *   x_i -> R(h*) x_i        (for S^2)
 * Only pairs at `survivingIndices` (mapping current index idx -> reference index refIdx)
 * are used to estimate h*, and h* is then applied to all elements in `current`.
 */
export function alignByConjugation(current, reference, space, survivingPairs = null) {
  const N = current.length;
  if (N === 0 || !reference || reference.length === 0) {
    return { aligned: current.map((g) => g.slice()), alignQuat: [1, 0, 0, 0] };
  }

  const pairs =
    survivingPairs ||
    Array.from({ length: Math.min(N, reference.length) }, (_, i) => [i, i]);

  if (space === 'so2' || pairs.length === 0) {
    return { aligned: current.map((g) => g.slice()), alignQuat: [1, 0, 0, 0] };
  }

  if (space === 'so3' || space === 's3') {
    let h = [1, 0, 0, 0];
    const iters = space === 'so3' ? 3 : 1;
    for (let it = 0; it < iters; it++) {
      const srcVecs = [];
      const dstVecs = [];
      for (const [ci, ri] of pairs) {
        let cur = conjugateQuat(h, current[ci]);
        const ref = reference[ri];
        if (space === 'so3') {
          const dot = cur[0] * ref[0] + cur[1] * ref[1] + cur[2] * ref[2] + cur[3] * ref[3];
          if (dot < 0) cur = cur.map((v) => -v);
        }
        srcVecs.push([cur[1], cur[2], cur[3]]);
        dstVecs.push([ref[1], ref[2], ref[3]]);
      }
      const dh = hornOptimalQuaternion(srcVecs, dstVecs);
      h = quatMulJS(dh, h);
    }
    const aligned = current.map((g) => conjugateQuat(h, g));
    return { aligned, alignQuat: h };
  }

  if (space === 'so4') {
    const srcL = [], dstL = [], srcR = [], dstR = [];
    for (const [ci, ri] of pairs) {
      const cur = current[ci];
      const ref = reference[ri];
      const dL = cur[0] * ref[0] + cur[1] * ref[1] + cur[2] * ref[2] + cur[3] * ref[3];
      const dR = cur[4] * ref[4] + cur[5] * ref[5] + cur[6] * ref[6] + cur[7] * ref[7];
      const s = dL + dR < 0 ? -1 : 1;
      srcL.push([s * cur[1], s * cur[2], s * cur[3]]);
      dstL.push([ref[1], ref[2], ref[3]]);
      srcR.push([s * cur[5], s * cur[6], s * cur[7]]);
      dstR.push([ref[5], ref[6], ref[7]]);
    }
    const hL = hornOptimalQuaternion(srcL, dstL);
    const hR = hornOptimalQuaternion(srcR, dstR);
    const aligned = current.map((g) => [
      ...conjugateQuat(hL, g.slice(0, 4)),
      ...conjugateQuat(hR, g.slice(4, 8)),
    ]);
    return { aligned, alignQuat: [...hL, ...hR] };
  }

  if (space === 's2-axis') {
    const srcVecs = pairs.map(([ci]) => current[ci]);
    const dstVecs = pairs.map(([, ri]) => reference[ri]);
    const h = hornOptimalQuaternion(srcVecs, dstVecs);
    const aligned = current.map((v) => {
      const r = conjugateQuat(h, [0, v[0], v[1], v[2]]);
      return [r[1], r[2], r[3]];
    });
    return { aligned, alignQuat: h };
  }

  return { aligned: current.map((g) => g.slice()), alignQuat: [1, 0, 0, 0] };
}

/**
 * Sample a random Haar element in the given space.
 */
function sampleHaarElement(space, rng) {
  const d = elementDim(space);
  const v = new Array(d);
  for (let i = 0; i < d; i++) v[i] = randn(rng);
  return projectElementJS(v, space);
}

/**
 * Find the point maximizing min distance to existing set G (Voronoi hole)
 * via Monte Carlo search over `candidates` Haar samples.
 */
function findVoronoiHole(G, space, rng, candidates = 1200) {
  let best = sampleHaarElement(space, rng);
  let bestMinD2 = -1;
  for (let c = 0; c < candidates; c++) {
    const cand = sampleHaarElement(space, rng);
    let minD2 = Infinity;
    for (let i = 0; i < G.length; i++) {
      const d2 = groupDistSqJS(cand, G[i], space);
      if (d2 < minD2) minD2 = d2;
    }
    if (minD2 > bestMinD2) {
      bestMinD2 = minD2;
      best = cand;
    }
  }
  return best;
}

/** Compute top-k nearest neighbor indices for each element in G */
function computeNearestNeighbors(G, space, k = 3) {
  const N = G.length;
  const kk = Math.min(k, Math.max(1, N - 1));
  return G.map((g, i) => {
    const dists = [];
    for (let j = 0; j < N; j++) {
      if (i === j) continue;
      dists.push({ j, d2: groupDistSqJS(g, G[j], space) });
    }
    dists.sort((a, b) => a.d2 - b.d2);
    return dists.slice(0, kk).map((x) => x.j);
  });
}

/**
 * Build a structured stability or basin-geometry scenario from an exact base group.
 *
 * spec:
 *  - baseGroup: 'T', 'D_6', 'C_12', 'O', 'I', '2T', '2O', '2I', 'SO4_2TxC4', ...
 *  - mode: 'perturb' | 'add' | 'delete'
 *  - seed: integer
 *  - epsilon: geodesic perturbation magnitude (radians) for 'perturb' (or jitter for 'add')
 *  - perturbMode: 'conj-ortho' | 'isotropic' | 'single'
 *  - deltaK: number of elements to add/delete (>= 1)
 *  - insertStrategy: 'random-haar' | 'voronoi-hole' | 'near-element' | 'subgroup-O' | 'subgroup-I' | 'subgroup-2O' | 'subgroup-2I'
 *  - deleteTarget: 'identity' | 'order-2' | 'order-3' | 'order-4' | 'order-5' | 'random' | 'index'
 *  - deleteIndex: explicit index when deleteTarget === 'index'
 *  - pinIdentity: boolean
 */
export function buildStabilityScenario(spec) {
  const {
    baseGroup = 'T',
    mode = 'perturb',
    seed = 42,
    epsilon = 0.25,
    perturbMode = 'conj-ortho',
    deltaK = 1,
    insertStrategy = 'random-haar',
    deleteTarget = 'order-3',
    deleteIndex = 1,
    pinIdentity = false,
  } = spec;

  const space = spec.space || subgroupSpace(baseGroup);
  const baseElements = analyticalSubgroup(baseGroup);
  if (baseElements.length === 0) {
    throw new Error(`Unknown analytical subgroup "${baseGroup}"`);
  }
  const N0 = baseElements.length;
  const rng = createRng(seed);
  const baseDiag = computeDiagnostics(baseElements, space);

  let elements = [];
  let survivingPairs = []; // [currentIdx, baseIdx]
  let addedIndices = [];
  let deletedBaseIndices = [];
  let defectOriginElements = [];
  let forceUnpinIdentity = false;

  if (mode === 'perturb') {
    const tangents = samplePerturbationTangents(baseElements, space, rng, {
      mode: perturbMode,
      pinIdentity,
      targetIndex: Math.min(N0 - 1, Math.max(0, deleteIndex)),
    });
    elements = applyTangentsJS(baseElements, tangents, epsilon, space);
    survivingPairs = Array.from({ length: N0 }, (_, i) => [i, i]);
    defectOriginElements = perturbMode === 'single' ? [baseElements[Math.min(N0 - 1, Math.max(0, deleteIndex))]] : [];
  } else if (mode === 'add') {
    const k = Math.max(1, Math.min(120, Math.round(deltaK)));
    elements = baseElements.map((g) => g.slice());
    survivingPairs = Array.from({ length: N0 }, (_, i) => [i, i]);

    let pool = [];
    if (insertStrategy.startsWith('subgroup-')) {
      const superName = insertStrategy.slice('subgroup-'.length);
      pool = subgroupComplement(superName, baseGroup);
    }

    for (let m = 0; m < k; m++) {
      let newEl;
      if (pool.length > 0) {
        newEl = pool[m % pool.length].slice();
      } else if (insertStrategy === 'voronoi-hole') {
        newEl = findVoronoiHole(elements, space, rng);
      } else if (insertStrategy === 'near-element') {
        const anchor = baseElements[(m + 1) % N0];
        const t = samplePerturbationTangents([anchor], space, rng, { mode: 'isotropic' });
        newEl = applyTangentsJS([anchor], t, Math.max(0.08, epsilon || 0.15), space)[0];
      } else {
        newEl = sampleHaarElement(space, rng);
      }
      const idx = elements.length;
      elements.push(newEl);
      addedIndices.push(idx);
      defectOriginElements.push(newEl.slice());
    }

    // Optional small geometric jitter on the full set if epsilon > 0 and subgroup completion
    if (epsilon > 0 && insertStrategy.startsWith('subgroup-')) {
      const tangents = samplePerturbationTangents(elements, space, rng, {
        mode: 'conj-ortho',
        pinIdentity,
      });
      elements = applyTangentsJS(elements, tangents, epsilon, space);
    }
  } else if (mode === 'delete') {
    const k = Math.max(1, Math.min(N0 - 3, Math.round(deltaK)));
    const toDelete = new Set();

    const pickByOrder = (ord) => {
      const matches = [];
      for (let i = 0; i < N0; i++) {
        if (!toDelete.has(i) && baseDiag.orders[i] === ord) matches.push(i);
      }
      return matches.length > 0 ? matches[0] : -1;
    };

    for (let m = 0; m < k; m++) {
      let idx = -1;
      if (m === 0 && deleteTarget === 'identity') {
        idx = 0;
        forceUnpinIdentity = true;
      } else if (m === 0 && deleteTarget === 'index') {
        idx = Math.max(0, Math.min(N0 - 1, deleteIndex));
        if (idx === 0) forceUnpinIdentity = true;
      } else if (deleteTarget.startsWith('order-')) {
        const ord = parseInt(deleteTarget.slice('order-'.length), 10);
        idx = pickByOrder(ord);
      }
      if (idx < 0 || toDelete.has(idx)) {
        // Fallback: random non-deleted index (prefer non-identity unless identity requested)
        const avail = [];
        for (let i = 0; i < N0; i++) {
          if (!toDelete.has(i) && (deleteTarget === 'identity' || i !== 0)) avail.push(i);
        }
        if (avail.length === 0) break;
        idx = avail[Math.floor(rng() * avail.length)];
      }
      toDelete.add(idx);
    }

    deletedBaseIndices = Array.from(toDelete).sort((a, b) => a - b);
    defectOriginElements = deletedBaseIndices.map((bi) => baseElements[bi].slice());

    for (let bi = 0; bi < N0; bi++) {
      if (toDelete.has(bi)) continue;
      const ci = elements.length;
      elements.push(baseElements[bi].slice());
      survivingPairs.push([ci, bi]);
    }
    if (toDelete.has(0)) forceUnpinIdentity = true;
  } else {
    elements = baseElements.map((g) => g.slice());
    survivingPairs = Array.from({ length: N0 }, (_, i) => [i, i]);
  }

  // Partition surviving elements into near-defect (closest 50% to defect origin) vs far-from-defect
  const nearMask = new Uint8Array(elements.length);
  if (defectOriginElements.length > 0 && survivingPairs.length > 1) {
    const scored = survivingPairs.map(([ci, bi]) => {
      let minAng = Infinity;
      for (const defEl of defectOriginElements) {
        const ang = geodesicAngleJS(baseElements[bi], defEl, space);
        if (ang < minAng) minAng = ang;
      }
      return { ci, minAng };
    });
    scored.sort((a, b) => a.minAng - b.minAng);
    const half = Math.max(1, Math.floor(scored.length / 2));
    for (let i = 0; i < half; i++) nearMask[scored[i].ci] = 1;
  } else {
    for (const [ci] of survivingPairs) nearMask[ci] = 1;
  }

  const baseNeighbors = computeNearestNeighbors(baseElements, space, 3);

  return {
    baseGroup,
    baseGroupCode: baseDiag.groupCode,
    space,
    mode,
    deltaK: mode === 'add' ? addedIndices.length : mode === 'delete' ? -deletedBaseIndices.length : 0,
    epsilon,
    baseElements,
    initialElements: elements.map((g) => g.slice()),
    elements,
    survivingPairs,
    addedIndices,
    deletedBaseIndices,
    defectOriginElements,
    nearMask,
    baseNeighbors,
    forceUnpinIdentity,
  };
}

/**
 * Compute conjugation-aligned structural displacement D(t), near/far split,
 * neighborhood retention, and response classification for `current` relative to `scenario`.
 */
export function computeStabilityMetrics(current, scenario, diag) {
  const { space, baseElements, survivingPairs, nearMask, baseNeighbors, mode, baseGroupCode } = scenario;
  const N = current.length;
  const { aligned, alignQuat } = alignByConjugation(current, baseElements, space, survivingPairs);

  const perElementDisplacement = new Float64Array(N);
  let totalDispSq = 0;
  let nearDispSq = 0;
  let farDispSq = 0;
  let nearCount = 0;
  let farCount = 0;

  for (const [ci, bi] of survivingPairs) {
    const ang = geodesicAngleJS(aligned[ci], baseElements[bi], space);
    perElementDisplacement[ci] = ang;
    const angSq = ang * ang;
    totalDispSq += angSq;
    if (nearMask[ci]) {
      nearDispSq += angSq;
      nearCount++;
    } else {
      farDispSq += angSq;
      farCount++;
    }
  }

  // For added elements, measure distance from their own initial placement (after alignment)
  for (const ai of scenario.addedIndices) {
    const ang = geodesicAngleJS(aligned[ai], scenario.initialElements[ai], space);
    perElementDisplacement[ai] = ang;
  }

  const nSurv = Math.max(1, survivingPairs.length);
  const rmsDisplacement = Math.sqrt(totalDispSq / nSurv);
  const nearRmsDisplacement = nearCount > 0 ? Math.sqrt(nearDispSq / nearCount) : rmsDisplacement;
  const farRmsDisplacement = farCount > 0 ? Math.sqrt(farDispSq / farCount) : 0;
  const localizationRatio = nearRmsDisplacement / (farRmsDisplacement + 1e-4);

  // Neighborhood retention: fraction of surviving elements whose top-3 nearest neighbors
  // in the surviving subset still overlap by >= 2/3 with their original top-3 neighbors.
  const baseToCur = new Map();
  for (const [ci, bi] of survivingPairs) baseToCur.set(bi, ci);

  let retainedNeighbors = 0;
  const curNeighbors = computeNearestNeighbors(current, space, 3);
  for (const [ci, bi] of survivingPairs) {
    const origSet = new Set(
      baseNeighbors[bi].map((nb) => baseToCur.get(nb)).filter((x) => x !== undefined)
    );
    if (origSet.size === 0) {
      retainedNeighbors++;
      continue;
    }
    let overlap = 0;
    for (const cnb of curNeighbors[ci]) {
      if (origSet.has(cnb)) overlap++;
    }
    if (overlap >= Math.ceil(origSet.size * 0.5)) retainedNeighbors++;
  }
  const neighborhoodRetention = retainedNeighbors / nSurv;

  const isExact = diag.closureRms < 0.015 && diag.latinDefect < 0.02 && diag.minSep >= 0.04;
  let responseClass = 'almost-group';

  if (diag.minSep < 0.04) {
    responseClass = 'collapsed';
  } else if (mode === 'perturb') {
    if (isExact && diag.groupCode === baseGroupCode) {
      responseClass = 'recovered-original';
    } else if (isExact && diag.groupCode !== baseGroupCode) {
      responseClass = 'basin-jump';
    } else {
      responseClass = 'frustrated-almost-group';
    }
  } else {
    // Cardinality change (add / delete)
    if (isExact) {
      responseClass = 'structural-transition';
    } else if (farRmsDisplacement < 0.09 && localizationRatio > 1.8 && neighborhoodRetention >= 0.65) {
      responseClass = 'localized-damage';
    } else if (neighborhoodRetention >= 0.5) {
      responseClass = 'collective-relaxation';
    } else {
      responseClass = 'structural-collapse';
    }
  }

  return {
    aligned,
    alignQuat,
    totalDisplacementSq: totalDispSq,
    rmsDisplacement,
    nearRmsDisplacement,
    farRmsDisplacement,
    localizationRatio,
    neighborhoodRetention,
    perElementDisplacement,
    responseClass,
  };
}

/**
 * Stationarity Control: evaluate Riemannian tangent gradient norm ||grad_M L(G)||
 * and loss component breakdown at a configuration G under the given config.
 */
export function computeStationarity(elementsJS, config) {
  const tf = globalThis.tf;
  if (!tf) throw new Error('TensorFlow.js (globalThis.tf) is not loaded');

  const space = config.space || 'so3';
  const N = elementsJS.length;
  const elementsVar = tf.variable(tf.tensor2d(elementsJS));

  try {
    const evalTerm = (overrides) => {
      const c = { ...config, wClose: 0, wRep: 0, wEnt: 0, wIso: 0, wInv: 0, ...overrides };
      const val = tf.tidy(() => {
        const G = projectElementsTF(elementsVar, space);
        return computeCompositeLossTF(G, c, { effectiveTau: config.tau });
      });
      const num = Number(val.dataSync()[0]);
      val.dispose();
      return num;
    };

    const lossBreakdown = {
      close: config.wClose > 0 ? evalTerm({ wClose: config.wClose }) : 0,
      iso: config.wIso > 0 ? evalTerm({ wIso: config.wIso }) : 0,
      rep: config.wRep > 0 ? evalTerm({ wRep: config.wRep }) : 0,
      ent: config.wEnt > 0 ? evalTerm({ wEnt: config.wEnt }) : 0,
      inv: config.wInv > 0 ? evalTerm({ wInv: config.wInv }) : 0,
    };
    lossBreakdown.total =
      lossBreakdown.close + lossBreakdown.iso + lossBreakdown.rep + lossBreakdown.ent + lossBreakdown.inv;

    const { value, grads } = tf.variableGrads(() => {
      const G = projectElementsTF(elementsVar, space);
      return computeCompositeLossTF(G, config, { effectiveTau: config.tau });
    }, [elementsVar]);

    const rawGrad = grads[elementsVar.name].arraySync();
    value.dispose();
    Object.values(grads).forEach((g) => g.dispose());

    // Project ambient gradient onto tangent space T_{g_i} M
    let sumNormSq = 0;
    let maxNorm = 0;
    const perElementGradNorm = new Float64Array(N);

    for (let i = 0; i < N; i++) {
      if (config.pinIdentity && i === 0 && space !== 's2-axis') {
        perElementGradNorm[i] = 0;
        continue;
      }
      const g = elementsJS[i];
      const gr = rawGrad[i];
      let normSq = 0;
      if (space === 'so4') {
        let dL = 0, dR = 0;
        for (let k = 0; k < 4; k++) dL += g[k] * gr[k];
        for (let k = 4; k < 8; k++) dR += g[k] * gr[k];
        for (let k = 0; k < 4; k++) {
          const t = gr[k] - dL * g[k];
          normSq += t * t;
        }
        for (let k = 4; k < 8; k++) {
          const t = gr[k] - dR * g[k];
          normSq += t * t;
        }
      } else {
        let dot = 0;
        for (let k = 0; k < g.length; k++) dot += g[k] * gr[k];
        for (let k = 0; k < g.length; k++) {
          const t = gr[k] - dot * g[k];
          normSq += t * t;
        }
      }
      const nrm = Math.sqrt(normSq);
      perElementGradNorm[i] = nrm;
      sumNormSq += normSq;
      if (nrm > maxNorm) maxNorm = nrm;
    }

    const gradNormRms = Math.sqrt(sumNormSq / Math.max(1, N));
    const hasIsoSaddle = config.wIso > 0 && lossBreakdown.iso > 1e-3;
    const isStationary = maxNorm < 1e-3 && !hasIsoSaddle;

    let incompatibilityReason = '';
    if (!isStationary) {
      const reasons = [];
      if (hasIsoSaddle) {
        reasons.push(`Isotropy Guard (wIso=${config.wIso}) creates an unstable saddle (isoLoss=${lossBreakdown.iso.toFixed(3)})`);
      }
      if (maxNorm >= 1e-3 && config.wRep > 0) {
        reasons.push(`Riesz Repulsion (wRep=${config.wRep}) exerts nonzero force`);
      }
      if (maxNorm >= 1e-3 && config.wEnt > 0) {
        reasons.push(`Entropy term (wEnt=${config.wEnt}) exerts nonzero force`);
      }
      if (reasons.length === 0) {
        reasons.push(`Nonzero closure/temperature gradient (||∇L||_max=${maxNorm.toExponential(2)})`);
      }
      incompatibilityReason = reasons.join('; ');
    }

    return {
      gradNormRms,
      gradNormMax: maxNorm,
      perElementGradNorm,
      lossBreakdown,
      isStationary,
      incompatibilityReason,
    };
  } finally {
    elementsVar.dispose();
  }
}

/**
 * Distinguish a genuine local minimum from a stalled non-stationary plateau.
 */
export function classifyConvergence(stepDisp, gradNormMax) {
  if (gradNormMax < 1e-3 && stepDisp < 1e-3) return 'local-minimum';
  if (stepDisp < 5e-4 && gradNormMax >= 1e-2) return 'stalled-non-stationary';
  if (stepDisp < 5e-4) return 'settled';
  return 'still-moving';
}
