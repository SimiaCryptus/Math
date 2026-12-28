/**
 * 3D / 4D Canvas Renderer & Interactive Test-Rotation Ghost Overlay
 * for Almost-Group Lab.
 */

import {
  groupMulJS,
  quatConjJS,
  quatMulJS,
  quatRotateVec3JS,
} from './groups.js';

const PROBE_VEC = (() => {
  const v = [0.31, 0.57, 0.76];
  const n = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / n, v[1] / n, v[2] / n];
})();

const ORDER_COLORS = {
  1: '#ffffff',
  2: '#00d2ff',
  3: '#4ade80',
  4: '#facc15',
  5: '#f472b6',
  6: '#a78bfa',
  8: '#fb923c',
  10: '#2dd4bf',
  0: '#ff3b7f',
};

function lerpColorCyanMagenta(t) {
  const c = Math.max(0, Math.min(1, t));
  const r = Math.round(0 + c * 255);
  const g = Math.round(210 * (1 - c));
  const b = 255;
  return `rgb(${r}, ${g}, ${b})`;
}

function lerpColorDisplacement(rad) {
  // 0 rad -> cool cyan (#38bdf8), 0.3 rad -> amber (#f59e0b), >= 0.7 rad -> crimson (#f43f5e)
  const t = Math.max(0, Math.min(1, rad / 0.7));
  if (t < 0.5) {
    const u = t * 2;
    const r = Math.round(56 + u * (245 - 56));
    const g = Math.round(189 + u * (158 - 189));
    const b = Math.round(248 + u * (11 - 248));
    return `rgb(${r}, ${g}, ${b})`;
  }
  const u = (t - 0.5) * 2;
  const r = Math.round(245 + u * (244 - 245));
  const g = Math.round(158 + u * (63 - 158));
  const b = Math.round(11 + u * (94 - 11));
  return `rgb(${r}, ${g}, ${b})`;
}

function rotate4D(q, xw, yw, zw) {
  let [w, x, y, z] = q;
  if (xw) {
    const c = Math.cos(xw), s = Math.sin(xw);
    const nx = x * c - w * s;
    const nw = x * s + w * c;
    x = nx; w = nw;
  }
  if (yw) {
    const c = Math.cos(yw), s = Math.sin(yw);
    const ny = y * c - w * s;
    const nw = y * s + w * c;
    y = ny; w = nw;
  }
  if (zw) {
    const c = Math.cos(zw), s = Math.sin(zw);
    const nz = z * c - w * s;
    const nw = z * s + w * c;
    z = nz; w = nw;
  }
  return [w, x, y, z];
}

/** Map a single group element to a 3D display point according to viewMode */
export function elementTo3D(el, space, viewMode, rot4D = { xw: 0, yw: 0, zw: 0 }) {
  if (space === 'so2') {
    return [el[0], el[1], 0];
  }
  if (space === 's2-axis') {
    return [el[0], el[1], el[2]];
  }

  // Quaternion-based spaces: so3, s3, so4
  const qL = el.slice(0, 4);
  const qR = space === 'so4' ? el.slice(4, 8) : qL;

  if (viewMode === 'axis-angle') {
    let [w, x, y, z] = qL;
    if (w < 0) {
      w = -w; x = -x; y = -y; z = -z;
    }
    const sinHalf = Math.hypot(x, y, z);
    if (sinHalf < 1e-6) return [0, 0, 0];
    const halfAngle = Math.atan2(sinHalf, Math.max(-1, Math.min(1, w)));
    const r = (2 * halfAngle) / Math.PI; // in [0, 1]
    return [(x / sinHalf) * r, (y / sinHalf) * r, (z / sinHalf) * r];
  }

  if (viewMode === 'stereo-4d') {
    const q4 = space === 'so4'
      ? quatMulJS(quatMulJS(qL, [0.4, 0.3, 0.5, 0.707]), quatConjJS(qR))
      : qL;
    const [w, x, y, z] = rotate4D(q4, rot4D.xw, rot4D.yw, rot4D.zw);
    const denom = Math.max(0.28, 1.38 - w);
    const scale = 0.72 / denom;
    return [x * scale, y * scale, z * scale];
  }

  if (viewMode === 'direct-s2') {
    const n = Math.hypot(qL[1], qL[2], qL[3]);
    if (n < 1e-6) return [0, 0, 1];
    return [qL[1] / n, qL[2] / n, qL[3] / n];
  }

  // Default: orbit-s2
  if (space === 'so4') {
    // 4D orbit of probe quaternion projected to 3D
    const p4 = quatMulJS(quatMulJS(qL, [0.25, PROBE_VEC[0], PROBE_VEC[1], PROBE_VEC[2]]), quatConjJS(qR));
    const [w, x, y, z] = rotate4D(p4, rot4D.xw, rot4D.yw, rot4D.zw);
    const denom = Math.max(0.3, 1.4 - w);
    const s = 0.75 / denom;
    return [x * s, y * s, z * s];
  }
  return quatRotateVec3JS(qL, PROBE_VEC);
}

/**
 * Compute floor-adjacent coplanar residual statistics for adaptive log-scale tolerance scaling.
 * For each sampled non-collinear triple (i, j, k), finds the (minPoints - 3)-th smallest
 * perpendicular distance among all remaining points — the exact threshold at which that triple
 * forms a `minPoints`-element coplanar set.
 *
 * Returns: { minErr, p10, p25, p50, sliderMin, sliderMax, logBins, sampleCount }
 */
export function computeCoplanarFloorStats(pts3D, minPoints = 4) {
  const N = pts3D.length;
  const minK = Math.max(4, Math.round(minPoints));
  const kthNeeded = minK - 3; // 1st smallest for 4 pts, 3rd smallest for 6 pts, etc.
  const fallback = {
    minErr: 1e-4,
    p10: 1e-2,
    p25: 3e-2,
    p50: 8e-2,
    sliderMin: 1e-5,
    sliderMax: 0.2,
    logBins: new Array(12).fill(0),
    sampleCount: 0,
  };
  if (N < minK) return fallback;

  // Build local k-NN neighborhoods for large N to keep this fast (<2ms)
  let neighbors = null;
  if (N > 28) {
    const kNN = Math.min(N - 1, 10);
    neighbors = pts3D.map((p, i) => {
      const ds = [];
      for (let j = 0; j < N; j++) {
        if (i === j) continue;
        const dx = p[0] - pts3D[j][0];
        const dy = p[1] - pts3D[j][1];
        const dz = p[2] - pts3D[j][2];
        ds.push({ j, d2: dx * dx + dy * dy + dz * dz });
      }
      ds.sort((a, b) => a.d2 - b.d2);
      return ds.slice(0, kNN).map((x) => x.j);
    });
  }

  const residuals = [];
  const otherDists = new Float64Array(N);

  const evalTriple = (i, j, k) => {
    const pa = pts3D[i];
    const pb = pts3D[j];
    const pc = pts3D[k];
    const ux = pb[0] - pa[0], uy = pb[1] - pa[1], uz = pb[2] - pa[2];
    const vx = pc[0] - pa[0], vy = pc[1] - pa[1], vz = pc[2] - pa[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-4) return;
    nx /= len; ny /= len; nz /= len;
    const d = nx * pa[0] + ny * pa[1] + nz * pa[2];

    let count = 0;
    for (let m = 0; m < N; m++) {
      if (m === i || m === j || m === k) continue;
      const pm = pts3D[m];
      otherDists[count++] = Math.abs(nx * pm[0] + ny * pm[1] + nz * pm[2] - d);
    }
    if (count < kthNeeded) return;

    // Partial selection for small kthNeeded (usually 1..6)
    if (kthNeeded === 1) {
      let best = Infinity;
      for (let m = 0; m < count; m++) if (otherDists[m] < best) best = otherDists[m];
      residuals.push(best);
    } else {
      const sub = Array.from(otherDists.subarray(0, count)).sort((a, b) => a - b);
      residuals.push(sub[kthNeeded - 1]);
    }
  };

  if (!neighbors) {
    for (let i = 0; i < N - 2; i++) {
      for (let j = i + 1; j < N - 1; j++) {
        for (let k = j + 1; k < N; k++) {
          evalTriple(i, j, k);
        }
      }
    }
  } else {
    for (let i = 0; i < N; i++) {
      const nb = neighbors[i];
      for (let a = 0; a < nb.length - 1; a++) {
        for (let b = a + 1; b < nb.length; b++) {
          evalTriple(i, nb[a], nb[b]);
        }
      }
    }
    const stride = Math.max(1, Math.floor(N / 12));
    for (let i = 0; i < N - 2; i += stride) {
      for (let j = i + stride; j < N - 1; j += stride) {
        for (let k = j + stride; k < N; k += stride) {
          evalTriple(i, j, k);
        }
      }
    }
  }

  if (residuals.length === 0) return fallback;
  residuals.sort((a, b) => a - b);

  const qAt = (q) => residuals[Math.min(residuals.length - 1, Math.floor((residuals.length - 1) * q))];
  const rawMin = residuals[0];
  const minErr = Math.max(1e-6, rawMin);
  const p10 = Math.max(1e-6, qAt(0.1));
  const p25 = Math.max(1e-6, qAt(0.25));
  const p50 = Math.max(1e-6, qAt(0.5));

  // Find smallest non-degenerate residual > 1e-5 to anchor upper range when exact planes exist
  let firstNonZero = p25;
  for (let i = 0; i < residuals.length; i++) {
    if (residuals[i] > 1e-5) {
      firstNonZero = residuals[i];
      break;
    }
  }

  // Adaptive log-scale bounds anchored at the empirical floor up to small increments above it
  const sliderMin = Math.max(1e-6, rawMin > 1e-5 ? rawMin * 0.5 : 1e-6);
  const sliderMax = Math.min(
    0.5,
    Math.max(sliderMin * 50, Math.min(0.45, Math.max(p25 * 1.8, firstNonZero * 3.0, 0.02)))
  );

  // Build 12-bin log10 histogram over [sliderMin, sliderMax] to illustrate the lognormal floor spread
  const logLo = Math.log10(sliderMin);
  const logHi = Math.log10(sliderMax);
  const logSpan = Math.max(1e-6, logHi - logLo);
  const logBins = new Array(12).fill(0);
  for (let i = 0; i < residuals.length; i++) {
    const r = Math.max(sliderMin, residuals[i]);
    if (r > sliderMax) continue;
    const u = (Math.log10(r) - logLo) / logSpan;
    const b = Math.min(11, Math.max(0, Math.floor(u * 12)));
    logBins[b]++;
  }

  return {
    minErr,
    rawMin,
    p10,
    p25,
    p50,
    sliderMin,
    sliderMax,
    logBins,
    sampleCount: residuals.length,
  };
}

/**
 * Detect maximal coplanar subsets of >= minPoints 3D points within perpendicular distance `tol`.
 * Returns an array of plane descriptors: { indices, normal, centroid, u, v, triangles, hull, rmsErr }.
 */
export function detectCoplanarSets(pts3D, minPoints = 4, tol = 0.03, maxPlanes = 24) {
  const N = pts3D.length;
  const minK = Math.max(4, Math.round(minPoints));
  if (N < minK) return [];

  // For larger N, restrict triple search to local k-NN neighborhoods + strided global pairs to stay 60fps
  let neighbors = null;
  if (N > 34) {
    const kNN = Math.min(N - 1, 14);
    neighbors = pts3D.map((p, i) => {
      const ds = [];
      for (let j = 0; j < N; j++) {
        if (i === j) continue;
        const dx = p[0] - pts3D[j][0];
        const dy = p[1] - pts3D[j][1];
        const dz = p[2] - pts3D[j][2];
        ds.push({ j, d2: dx * dx + dy * dy + dz * dz });
      }
      ds.sort((a, b) => a.d2 - b.d2);
      return ds.slice(0, kNN).map((x) => x.j);
    });
  }

  const candidateMap = new Map();

  const testTriple = (i, j, k) => {
    const pa = pts3D[i];
    const pb = pts3D[j];
    const pc = pts3D[k];
    const ux = pb[0] - pa[0], uy = pb[1] - pa[1], uz = pb[2] - pa[2];
    const vx = pc[0] - pa[0], vy = pc[1] - pa[1], vz = pc[2] - pa[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-4) return;
    nx /= len; ny /= len; nz /= len;
    const d = nx * pa[0] + ny * pa[1] + nz * pa[2];

    const members = [];
    let errSq = 0;
    for (let m = 0; m < N; m++) {
      const pm = pts3D[m];
      const dist = Math.abs(nx * pm[0] + ny * pm[1] + nz * pm[2] - d);
      if (dist <= tol) {
        members.push(m);
        errSq += dist * dist;
      }
    }
    if (members.length < minK) return;

    const key = members.join(',');
    const rmsErr = Math.sqrt(errSq / members.length);
    const prev = candidateMap.get(key);
    if (!prev || rmsErr < prev.rmsErr) {
      candidateMap.set(key, {
        indices: members,
        normal: [nx, ny, nz],
        rmsErr,
      });
    }
  };

  if (!neighbors) {
    for (let i = 0; i < N - 2; i++) {
      for (let j = i + 1; j < N - 1; j++) {
        for (let k = j + 1; k < N; k++) {
          testTriple(i, j, k);
        }
      }
    }
  } else {
    for (let i = 0; i < N; i++) {
      const nb = neighbors[i];
      for (let a = 0; a < nb.length - 1; a++) {
        for (let b = a + 1; b < nb.length; b++) {
          testTriple(i, nb[a], nb[b]);
        }
      }
    }
    // Strided global triples to catch wide equatorial planes
    const stride = Math.max(1, Math.floor(N / 16));
    for (let i = 0; i < N - 2; i += stride) {
      for (let j = i + stride; j < N - 1; j += stride) {
        for (let k = j + stride; k < N; k += stride) {
          testTriple(i, j, k);
        }
      }
    }
  }

  // Sort by cardinality descending, then flatness (lowest rmsErr) ascending
  const sorted = Array.from(candidateMap.values()).sort(
    (a, b) => b.indices.length - a.indices.length || a.rmsErr - b.rmsErr
  );

  // Filter out strict subsets of larger coplanar sets
  const maximal = [];
  for (const cand of sorted) {
    const isSubset = maximal.some((big) => {
      if (big.indices.length <= cand.indices.length) return false;
      const bigSet = big._set;
      for (let idx = 0; idx < cand.indices.length; idx++) {
        if (!bigSet.has(cand.indices[idx])) return false;
      }
      return true;
    });
    if (!isSubset) {
      cand._set = new Set(cand.indices);
      maximal.push(cand);
      if (maximal.length >= maxPlanes) break;
    }
  }

  // Build in-plane 2D basis & triangulate each maximal coplanar set
  const results = [];
  for (const plane of maximal) {
    const idxs = plane.indices;
    const K = idxs.length;
    let cx = 0, cy = 0, cz = 0;
    for (const i of idxs) {
      cx += pts3D[i][0];
      cy += pts3D[i][1];
      cz += pts3D[i][2];
    }
    cx /= K; cy /= K; cz /= K;

    const [nx, ny, nz] = plane.normal;
    const ref = Math.abs(nz) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    let ux = ref[1] * nz - ref[2] * ny;
    let uy = ref[2] * nx - ref[0] * nz;
    let uz = ref[0] * ny - ref[1] * nx;
    const uLen = Math.hypot(ux, uy, uz) || 1;
    ux /= uLen; uy /= uLen; uz /= uLen;
    const vx = ny * uz - nz * uy;
    const vy = nz * ux - nx * uz;
    const vz = nx * uy - ny * ux;

    const pts2D = idxs.map((i) => {
      const dx = pts3D[i][0] - cx;
      const dy = pts3D[i][1] - cy;
      const dz = pts3D[i][2] - cz;
      return [dx * ux + dy * uy + dz * uz, dx * vx + dy * vy + dz * vz];
    });

    let triangles = [];
    let hull = [];

    if (typeof window !== 'undefined' && window.d3 && window.d3.Delaunay) {
      try {
        const del = window.d3.Delaunay.from(pts2D);
        const tris = del.triangles || [];
        for (let t = 0; t + 2 < tris.length; t += 3) {
          triangles.push([idxs[tris[t]], idxs[tris[t + 1]], idxs[tris[t + 2]]]);
        }
        const h = del.hull || [];
        for (let t = 0; t < h.length; t++) hull.push(idxs[h[t]]);
      } catch {
        triangles = [];
      }
    }

    if (triangles.length === 0) {
      // Pure-JS angular-order fan triangulation around centroid
      const ordered = idxs
        .map((idx, local) => ({ idx, ang: Math.atan2(pts2D[local][1], pts2D[local][0]) }))
        .sort((a, b) => a.ang - b.ang)
        .map((o) => o.idx);
      hull = ordered;
      for (let t = 1; t < ordered.length - 1; t++) {
        triangles.push([ordered[0], ordered[t], ordered[t + 1]]);
      }
    }

    results.push({
      indices: idxs,
      normal: plane.normal,
      d: plane.normal[0] * cx + plane.normal[1] * cy + plane.normal[2] * cz,
      centroid: [cx, cy, cz],
      rmsErr: plane.rmsErr,
      triangles,
      hull,
    });
  }

  return results;
}

/**
 * Detect 3D axes shared by >= minPlanes coplanar planes within `tol`.
 * Finds two complementary geometric axis types:
 *  1. 'pencil': >= minPlanes non-parallel planes intersecting along a common 3D line p0 + t*u
 *               (normal perp to u and p0 lies on every plane within tol).
 *  2. 'normal': >= minPlanes parallel planes sharing a common normal direction u
 *               (cross-product norm ||n_i x u|| <= tol), centered at their mean centroid.
 *
 * Returns [{ origin, dir, planeIndices, kind, rmsErr }]
 */
export function detectSharedAxes(planes, minPlanes = 3, tol = 0.04, maxAxes = 16) {
  const P = planes.length;
  const minM = Math.max(2, Math.round(minPlanes));
  if (P < minM) return [];

  const canonicalDir = (u) => {
    for (let i = 0; i < 3; i++) {
      if (Math.abs(u[i]) > 1e-6) return u[i] < 0 ? [-u[0], -u[1], -u[2]] : u;
    }
    return u;
  };

  const candMap = new Map();

  // 1. Pencil axes (planes intersecting along a common line)
  for (let a = 0; a < P - 1; a++) {
    const na = planes[a].normal;
    const da = planes[a].d ?? (na[0] * planes[a].centroid[0] + na[1] * planes[a].centroid[1] + na[2] * planes[a].centroid[2]);
    for (let b = a + 1; b < P; b++) {
      const nb = planes[b].normal;
      const db = planes[b].d ?? (nb[0] * planes[b].centroid[0] + nb[1] * planes[b].centroid[1] + nb[2] * planes[b].centroid[2]);

      let ux = na[1] * nb[2] - na[2] * nb[1];
      let uy = na[2] * nb[0] - na[0] * nb[2];
      let uz = na[0] * nb[1] - na[1] * nb[0];
      const uLen = Math.hypot(ux, uy, uz);
      if (uLen < 0.05) continue; // nearly parallel
      const dir = canonicalDir([ux / uLen, uy / uLen, uz / uLen]);

      const c = na[0] * nb[0] + na[1] * nb[1] + na[2] * nb[2];
      const denom = 1 - c * c;
      if (denom < 1e-4) continue;
      const wa = (da - c * db) / denom;
      const wb = (db - c * da) / denom;
      const origin = [
        wa * na[0] + wb * nb[0],
        wa * na[1] + wb * nb[1],
        wa * na[2] + wb * nb[2],
      ];

      const members = [];
      let errSq = 0;
      for (let m = 0; m < P; m++) {
        const nm = planes[m].normal;
        const dm = planes[m].d ?? (nm[0] * planes[m].centroid[0] + nm[1] * planes[m].centroid[1] + nm[2] * planes[m].centroid[2]);
        const angErr = Math.abs(nm[0] * dir[0] + nm[1] * dir[1] + nm[2] * dir[2]);
        const posErr = Math.abs(nm[0] * origin[0] + nm[1] * origin[1] + nm[2] * origin[2] - dm);
        const err = Math.hypot(angErr, posErr);
        if (err <= tol) {
          members.push(m);
          errSq += err * err;
        }
      }
      if (members.length < minM) continue;

      const key = `pencil:${members.join(',')}`;
      const rmsErr = Math.sqrt(errSq / members.length);
      const prev = candMap.get(key);
      if (!prev || rmsErr < prev.rmsErr) {
        candMap.set(key, {
          origin,
          dir,
          planeIndices: members,
          kind: 'pencil',
          rmsErr,
        });
      }
    }
  }

  // 2. Parallel-normal stack axes (parallel planes sharing a common normal axis)
  for (let a = 0; a < P; a++) {
    const na = planes[a].normal;
    const members = [];
    let errSq = 0;
    let sx = 0, sy = 0, sz = 0;
    let cx = 0, cy = 0, cz = 0;

    for (let m = 0; m < P; m++) {
      const nm = planes[m].normal;
      const dot = na[0] * nm[0] + na[1] * nm[1] + na[2] * nm[2];
      const sinErr = Math.sqrt(Math.max(0, 1 - dot * dot));
      if (sinErr <= tol) {
        members.push(m);
        errSq += sinErr * sinErr;
        const s = dot < 0 ? -1 : 1;
        sx += s * nm[0];
        sy += s * nm[1];
        sz += s * nm[2];
        cx += planes[m].centroid[0];
        cy += planes[m].centroid[1];
        cz += planes[m].centroid[2];
      }
    }
    if (members.length < minM) continue;

    const len = Math.hypot(sx, sy, sz) || 1;
    const dir = canonicalDir([sx / len, sy / len, sz / len]);
    const k = members.length;
    cx /= k; cy /= k; cz /= k;
    const proj = cx * dir[0] + cy * dir[1] + cz * dir[2];
    const origin = [cx - proj * dir[0], cy - proj * dir[1], cz - proj * dir[2]];

    const key = `normal:${members.join(',')}`;
    const rmsErr = Math.sqrt(errSq / k);
    const prev = candMap.get(key);
    if (!prev || rmsErr < prev.rmsErr) {
      candMap.set(key, {
        origin,
        dir,
        planeIndices: members,
        kind: 'normal',
        rmsErr,
      });
    }
  }

  // Sort by plane count descending, then tightness ascending, and drop strict subsets of same kind
  const sorted = Array.from(candMap.values()).sort(
    (a, b) => b.planeIndices.length - a.planeIndices.length || a.rmsErr - b.rmsErr
  );

  const maximal = [];
  for (const cand of sorted) {
    const isSubset = maximal.some((big) => {
      if (big.kind !== cand.kind || big.planeIndices.length <= cand.planeIndices.length) return false;
      const bigSet = big._set;
      for (let i = 0; i < cand.planeIndices.length; i++) {
        if (!bigSet.has(cand.planeIndices[i])) return false;
      }
      return true;
    });
    if (!isSubset) {
      cand._set = new Set(cand.planeIndices);
      maximal.push(cand);
      if (maximal.length >= maxAxes) break;
    }
  }

  return maximal.map(({ _set, ...rest }) => rest);
}

export class GroupRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.projectedPoints = []; // [{ idx, sx, sy, z, radius }] for hit-testing
  }

  project3D(pt, rotation, zoom, cx, cy, scale) {
    const [x0, y0, z0] = pt;
    const cyR = Math.cos(rotation.y), syR = Math.sin(rotation.y);
    const x1 = x0 * cyR - z0 * syR;
    const z1 = x0 * syR + z0 * cyR;

    const cxR = Math.cos(rotation.x), sxR = Math.sin(rotation.x);
    const y2 = y0 * cxR - z1 * sxR;
    const z2 = y0 * sxR + z1 * cxR;

    const p = 4.2 / Math.max(0.8, 4.2 - z2);
    return {
      sx: cx + x1 * scale * zoom * p,
      sy: cy - y2 * scale * zoom * p,
      z: z2,
      p,
    };
  }

  pickPointAt(x, y, maxDist = 18) {
    let bestIdx = -1;
    let bestD = maxDist * maxDist;
    for (const pt of this.projectedPoints) {
      const dx = pt.sx - x;
      const dy = pt.sy - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD) {
        bestD = d2;
        bestIdx = pt.idx;
      }
    }
    return bestIdx;
  }

  draw(state) {
    const { ctx, canvas } = this;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.width / dpr;
    const h = canvas.height / dpr;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    const elements = state.elementsJS;
    if (!elements || elements.length === 0) {
      ctx.restore();
      return;
    }

    const N = elements.length;
    const cfg = state.config;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const scale = Math.min(w, h) * 0.34;
    const rot4D = { xw: cfg.rot4D_xw || 0, yw: cfg.rot4D_yw || 0, zw: cfg.rot4D_zw || 0 };

    // 1. Subtle reference sphere / circle guide
    this.drawReferenceGuide(ctx, cfg.space, cfg.viewMode, state.rotation, state.zoom, cx, cy, scale);

    // 2. Compute 3D & 2D projections for all elements
    const pts3D = new Array(N);
    const pts2D = new Array(N);
    for (let i = 0; i < N; i++) {
      pts3D[i] = elementTo3D(elements[i], cfg.space, cfg.viewMode, rot4D);
      pts2D[i] = this.project3D(pts3D[i], state.rotation, state.zoom, cx, cy, scale);
    }

    // 2b. Coplanar 4+ point translucent triangulation & shared plane axes (drawn behind edges & points)
    let detectedPlanes = [];
    if (cfg.showCoplanar && cfg.space !== 'so2' && N >= (cfg.coplanarMinPts || 4)) {
      detectedPlanes = this.drawCoplanarPlanes(ctx, pts3D, pts2D, cfg.coplanarMinPts || 4, cfg.coplanarTol ?? 0.03);
    } else {
      this.lastCoplanarCount = 0;
    }
    if (cfg.showCoplanar && cfg.showAxes && detectedPlanes.length >= (cfg.axisMinPlanes || 3)) {
      this.drawSharedAxes(
        ctx,
        detectedPlanes,
        pts3D,
        state.rotation,
        state.zoom,
        cx,
        cy,
        scale,
        cfg.axisMinPlanes || 3,
        cfg.axisTol ?? 0.04
      );
    } else {
      this.lastAxisCount = 0;
    }

    // 3. Edges / spherical Delaunay wireframe
    if (cfg.showEdges) {
      this.drawEdges(ctx, pts3D, pts2D, cfg.space, cfg.viewMode);
    }

    // 3b. Stability Mode trajectory trails & vacancy/intruder markers
    if (cfg.showTrails && state.stabilityTrails && state.stabilityTrails.length > 1) {
      this.drawStabilityTrails(ctx, state, state.rotation, state.zoom, cx, cy, scale);
    }
    if (state.stabilityScenario && state.stabilityScenario.defectOriginElements.length > 0) {
      this.drawDefectOriginMarkers(ctx, state, rot4D, cx, cy, scale);
    }

    // 4. Optional local RGB orientation triads (orbit-s2 on SO(3)/S^3)
    if (cfg.showTriads && cfg.viewMode === 'orbit-s2' && (cfg.space === 'so3' || cfg.space === 's3') && N <= 64) {
      this.drawTriads(ctx, elements, pts3D, pts2D, state.rotation, state.zoom, cx, cy, scale);
    }

    // 5. Points sorted back-to-front (painter's algorithm)
    const diag = state.diagnostics;
    const maxDef = diag ? Math.max(0.05, ...diag.perElementDefect) : 1;
    let minRho = Infinity, maxRho = -Infinity;
    if (diag && diag.densities) {
      for (let i = 0; i < N; i++) {
        if (diag.densities[i] < minRho) minRho = diag.densities[i];
        if (diag.densities[i] > maxRho) maxRho = diag.densities[i];
      }
    }

    const order = Array.from({ length: N }, (_, i) => i).sort((a, b) => pts2D[a].z - pts2D[b].z);
    const activeGhost = state.pinnedGhostIdx >= 0 ? state.pinnedGhostIdx : state.hoverGhostIdx;

    this.projectedPoints = [];
    for (const i of order) {
      const p2 = pts2D[i];
      let color = '#00d2ff';
      if (diag) {
        if (cfg.colorMode === 'displacement' && state.stabilityMetrics?.perElementDisplacement) {
          color = lerpColorDisplacement(state.stabilityMetrics.perElementDisplacement[i] || 0);
        } else if (cfg.colorMode === 'order') {
          const ord = diag.orders[i] || 0;
          color = ORDER_COLORS[ord] || '#f59e0b';
        } else if (cfg.colorMode === 'density') {
          const t = (diag.densities[i] - minRho) / (maxRho - minRho + 1e-4);
          color = lerpColorCyanMagenta(t);
        } else {
          // defect mode: cyan = exact, magenta = frustrated
          const t = Math.min(1, diag.perElementDefect[i] / Math.max(0.04, maxDef));
          color = lerpColorCyanMagenta(t);
        }
      }

      const isActive = i === activeGhost;
      const isIdentity = cfg.pinIdentity && i === 0 && cfg.space !== 's2-axis';
      const isAdded = Boolean(state.stabilityScenario?.addedIndices?.includes(i));
      const radius = Math.max(2.6, (isActive ? 6.5 : 4.2) * p2.p * Math.pow(state.zoom, 0.25));

      this.projectedPoints.push({ idx: i, sx: p2.sx, sy: p2.sy, z: p2.z, radius });

      // Soft glow
      ctx.beginPath();
      ctx.arc(p2.sx, p2.sy, radius * (isActive ? 2.4 : 1.7), 0, Math.PI * 2);
      ctx.fillStyle = isActive
        ? 'rgba(250, 204, 21, 0.28)'
        : isAdded
          ? 'rgba(245, 158, 11, 0.26)'
          : 'rgba(0, 210, 255, 0.12)';
      ctx.fill();

      // Core dot
      ctx.beginPath();
      ctx.arc(p2.sx, p2.sy, radius, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();

      if (isAdded) {
        // Amber diamond halo around inserted intruder elements
        const d = radius + 4.5;
        ctx.beginPath();
        ctx.moveTo(p2.sx, p2.sy - d);
        ctx.lineTo(p2.sx + d, p2.sy);
        ctx.lineTo(p2.sx, p2.sy + d);
        ctx.lineTo(p2.sx - d, p2.sy);
        ctx.closePath();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = '#f59e0b';
        ctx.stroke();
      }

      if (isIdentity || isActive) {
        ctx.lineWidth = isActive ? 2.2 : 1.4;
        ctx.strokeStyle = isActive ? '#facc15' : '#ffffff';
        ctx.stroke();
      }
    }

    // 6. Test-Rotation Ghost Overlay (signature feature)
    if (activeGhost >= 0 && activeGhost < N && diag) {
      this.drawGhostOverlay(ctx, state, activeGhost, pts3D, pts2D, rot4D, cx, cy, scale);
    }

    ctx.restore();
  }

  drawReferenceGuide(ctx, space, viewMode, rotation, zoom, cx, cy, scale) {
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;

    if (space === 'so2') {
      ctx.beginPath();
      for (let k = 0; k <= 72; k++) {
        const a = (2 * Math.PI * k) / 72;
        const p = this.project3D([Math.cos(a), Math.sin(a), 0], rotation, zoom, cx, cy, scale);
        if (k === 0) ctx.moveTo(p.sx, p.sy);
        else ctx.lineTo(p.sx, p.sy);
      }
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Equator + 2 meridian rings of unit sphere / B^3_pi ball
    const rings = [
      (a) => [Math.cos(a), Math.sin(a), 0],
      (a) => [Math.cos(a), 0, Math.sin(a)],
      (a) => [0, Math.cos(a), Math.sin(a)],
    ];
    for (const fn of rings) {
      ctx.beginPath();
      for (let k = 0; k <= 64; k++) {
        const a = (2 * Math.PI * k) / 64;
        const p = this.project3D(fn(a), rotation, zoom, cx, cy, scale);
        if (k === 0) ctx.moveTo(p.sx, p.sy);
        else ctx.lineTo(p.sx, p.sy);
      }
      ctx.stroke();
    }

    if (viewMode === 'axis-angle') {
      // Subtle origin crosshair for identity rotation
      const o = this.project3D([0, 0, 0], rotation, zoom, cx, cy, scale);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.beginPath();
      ctx.moveTo(o.sx - 6, o.sy);
      ctx.lineTo(o.sx + 6, o.sy);
      ctx.moveTo(o.sx, o.sy - 6);
      ctx.lineTo(o.sx, o.sy + 6);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawCoplanarPlanes(ctx, pts3D, pts2D, minPoints, tol) {
    const planes = detectCoplanarSets(pts3D, minPoints, tol);
    this.lastCoplanarCount = planes.length;
    if (planes.length === 0) return planes;

    const palette = [
      [56, 189, 248],   // sky cyan
      [167, 139, 250],  // violet
      [45, 212, 191],   // teal
      [244, 114, 182],  // pink
      [250, 204, 21],   // amber
      [74, 222, 128],   // emerald
    ];

    // Collect all triangles with depth for back-to-front painter's sort
    const drawTris = [];
    planes.forEach((plane, pIdx) => {
      const rgb = palette[pIdx % palette.length];
      const flatness = Math.max(0.35, 1 - plane.rmsErr / Math.max(1e-4, tol));
      for (const [a, b, c] of plane.triangles) {
        const zAvg = (pts2D[a].z + pts2D[b].z + pts2D[c].z) / 3;
        drawTris.push({ a, b, c, zAvg, rgb, flatness });
      }
    });
    drawTris.sort((x, y) => x.zAvg - y.zAvg);

    ctx.save();
    for (const tri of drawTris) {
      const [r, g, b] = tri.rgb;
      const pa = pts2D[tri.a];
      const pb = pts2D[tri.b];
      const pc = pts2D[tri.c];

      ctx.beginPath();
      ctx.moveTo(pa.sx, pa.sy);
      ctx.lineTo(pb.sx, pb.sy);
      ctx.lineTo(pc.sx, pc.sy);
      ctx.closePath();

      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(0.11 * tri.flatness).toFixed(3)})`;
      ctx.fill();
      ctx.lineWidth = 0.75;
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(0.22 * tri.flatness).toFixed(3)})`;
      ctx.stroke();
    }

    // Crisp subtle perimeter around each coplanar polygon hull
    planes.forEach((plane, pIdx) => {
      if (plane.hull.length < 3) return;
      const [r, g, b] = palette[pIdx % palette.length];
      const flatness = Math.max(0.35, 1 - plane.rmsErr / Math.max(1e-4, tol));
      ctx.beginPath();
      plane.hull.forEach((idx, k) => {
        const p = pts2D[idx];
        if (k === 0) ctx.moveTo(p.sx, p.sy);
        else ctx.lineTo(p.sx, p.sy);
      });
      ctx.closePath();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(0.42 * flatness).toFixed(3)})`;
      ctx.stroke();
    });
    ctx.restore();
    return planes;
  }

  drawSharedAxes(ctx, planes, pts3D, rotation, zoom, cx, cy, scale, minPlanes, tol) {
    const axes = detectSharedAxes(planes, minPlanes, tol);
    this.lastAxisCount = axes.length;
    if (axes.length === 0) return axes;

    ctx.save();
    for (const axis of axes) {
      const { origin, dir, planeIndices, kind, rmsErr } = axis;
      // Project all member plane vertices onto the axis to determine visual span
      let tMin = Infinity;
      let tMax = -Infinity;
      for (const pIdx of planeIndices) {
        const pl = planes[pIdx];
        if (!pl) continue;
        for (const vIdx of pl.indices) {
          const p = pts3D[vIdx];
          const t = (p[0] - origin[0]) * dir[0] + (p[1] - origin[1]) * dir[1] + (p[2] - origin[2]) * dir[2];
          if (t < tMin) tMin = t;
          if (t > tMax) tMax = t;
        }
      }
      if (!Number.isFinite(tMin) || !Number.isFinite(tMax)) {
        tMin = -1.2;
        tMax = 1.2;
      } else {
        const pad = 0.28;
        tMin -= pad;
        tMax += pad;
      }

      const endA = [origin[0] + tMin * dir[0], origin[1] + tMin * dir[1], origin[2] + tMin * dir[2]];
      const endB = [origin[0] + tMax * dir[0], origin[1] + tMax * dir[1], origin[2] + tMax * dir[2]];
      const pA = this.project3D(endA, rotation, zoom, cx, cy, scale);
      const pB = this.project3D(endB, rotation, zoom, cx, cy, scale);

      const tightness = Math.max(0.4, 1 - rmsErr / Math.max(1e-4, tol));
      const isPencil = kind === 'pencil';
      const rgb = isPencil ? [250, 204, 21] : [45, 212, 191];

      // Soft outer glow
      ctx.beginPath();
      ctx.setLineDash([]);
      ctx.moveTo(pA.sx, pA.sy);
      ctx.lineTo(pB.sx, pB.sy);
      ctx.lineWidth = 5.0;
      ctx.strokeStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${(0.2 * tightness).toFixed(3)})`;
      ctx.stroke();

      // Core axis line (solid for pencil intersection axis, dashed for parallel-stack normal axis)
      ctx.beginPath();
      ctx.setLineDash(isPencil ? [] : [6, 4]);
      ctx.moveTo(pA.sx, pA.sy);
      ctx.lineTo(pB.sx, pB.sy);
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${(0.88 * tightness).toFixed(3)})`;
      ctx.stroke();
      ctx.setLineDash([]);

      // End-cap markers
      for (const tip of [pA, pB]) {
        ctx.beginPath();
        ctx.arc(tip.sx, tip.sy, 3.0 * tip.p, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${(0.9 * tightness).toFixed(3)})`;
        ctx.fill();
      }

      // Small plane-count label near the front-facing tip
      const frontTip = pA.z >= pB.z ? pA : pB;
      ctx.font = '600 9.5px "JetBrains Mono", monospace';
      ctx.fillStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.92)`;
      ctx.fillText(`${planeIndices.length}p`, frontTip.sx + 6, frontTip.sy - 4);
    }
    ctx.restore();
    return axes;
  }

  drawEdges(ctx, pts3D, pts2D, space, viewMode) {
    const N = pts3D.length;
    if (N < 3) return;
    ctx.save();
    ctx.lineWidth = 0.9;

    const isSphere =
      space === 's2-axis' ||
      (viewMode === 'orbit-s2' && (space === 'so3' || space === 's3')) ||
      viewMode === 'direct-s2';

    if (isSphere && typeof window !== 'undefined' && window.d3 && window.d3.geoDelaunay && N >= 4) {
      try {
        const lonLat = pts3D.map(([x, y, z]) => {
          const r = Math.hypot(x, y, z) + 1e-8;
          const lat = Math.asin(Math.max(-1, Math.min(1, z / r))) * (180 / Math.PI);
          const lon = Math.atan2(y, x) * (180 / Math.PI);
          return [lon, lat];
        });
        const del = window.d3.geoDelaunay(lonLat);
        const tris = del.triangles || [];
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
        ctx.beginPath();
        for (const [a, b, c] of tris) {
          if (a >= N || b >= N || c >= N) continue;
          ctx.moveTo(pts2D[a].sx, pts2D[a].sy);
          ctx.lineTo(pts2D[b].sx, pts2D[b].sy);
          ctx.lineTo(pts2D[c].sx, pts2D[c].sy);
          ctx.lineTo(pts2D[a].sx, pts2D[a].sy);
        }
        ctx.stroke();
        ctx.restore();
        return;
      } catch {
        // Fallback to k-NN edges below
      }
    }

    // Nearest-neighbor shell edges (great for 24-cell, 600-cell, axis-angle ball, SO(2))
    const kEdges = space === 'so2' ? 2 : Math.min(4, N - 1);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
    ctx.beginPath();
    for (let i = 0; i < N; i++) {
      const dists = [];
      for (let j = 0; j < N; j++) {
        if (i === j) continue;
        const dx = pts3D[i][0] - pts3D[j][0];
        const dy = pts3D[i][1] - pts3D[j][1];
        const dz = pts3D[i][2] - pts3D[j][2];
        dists.push({ j, d2: dx * dx + dy * dy + dz * dz });
      }
      dists.sort((a, b) => a.d2 - b.d2);
      const cut = dists[0] ? dists[0].d2 * 1.45 : Infinity;
      for (let m = 0; m < kEdges && m < dists.length; m++) {
        if (dists[m].d2 > cut && m >= 2) break;
        const j = dists[m].j;
        if (j > i) {
          ctx.moveTo(pts2D[i].sx, pts2D[i].sy);
          ctx.lineTo(pts2D[j].sx, pts2D[j].sy);
        }
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  drawTriads(ctx, elements, pts3D, pts2D, rotation, zoom, cx, cy, scale) {
    const len = 0.14;
    const basis = [
      { v: [len, 0, 0], col: 'rgba(248, 113, 113, 0.7)' },
      { v: [0, len, 0], col: 'rgba(74, 222, 128, 0.7)' },
      { v: [0, 0, len], col: 'rgba(96, 165, 250, 0.7)' },
    ];
    ctx.save();
    ctx.lineWidth = 1.25;
    for (let i = 0; i < elements.length; i++) {
      const q = elements[i];
      const o = pts3D[i];
      const p0 = pts2D[i];
      for (const b of basis) {
        const rv = quatRotateVec3JS(q, b.v);
        const tip = this.project3D([o[0] + rv[0], o[1] + rv[1], o[2] + rv[2]], rotation, zoom, cx, cy, scale);
        ctx.strokeStyle = b.col;
        ctx.beginPath();
        ctx.moveTo(p0.sx, p0.sy);
        ctx.lineTo(tip.sx, tip.sy);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  drawStabilityTrails(ctx, state, rotation, zoom, cx, cy, scale) {
    const trails = state.stabilityTrails;
    const len = trails.length;
    if (len < 2) return;
    const N = trails[0].length;
    const disp = state.stabilityMetrics?.perElementDisplacement;

    ctx.save();
    ctx.lineWidth = 1.25;
    for (let i = 0; i < N; i++) {
      const col = disp ? lerpColorDisplacement(disp[i] || 0) : 'rgba(56, 189, 248, 0.55)';
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.52;
      ctx.beginPath();
      for (let t = 0; t < len; t++) {
        const pt3 = trails[t][i];
        if (!pt3) continue;
        const p2 = this.project3D(pt3, rotation, zoom, cx, cy, scale);
        if (t === 0) ctx.moveTo(p2.sx, p2.sy);
        else ctx.lineTo(p2.sx, p2.sy);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  drawDefectOriginMarkers(ctx, state, rot4D, cx, cy, scale) {
    const sc = state.stabilityScenario;
    if (sc.mode !== 'delete') return;
    const cfg = state.config;
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = '#ff3b7f';
    for (const delEl of sc.defectOriginElements) {
      const pt3 = elementTo3D(delEl, cfg.space, cfg.viewMode, rot4D);
      const p2 = this.project3D(pt3, state.rotation, state.zoom, cx, cy, scale);
      const r = 8.5 * p2.p;
      ctx.beginPath();
      ctx.arc(p2.sx, p2.sy, r, 0, Math.PI * 2);
      ctx.stroke();
      // Cross inside vacancy ring
      ctx.beginPath();
      ctx.moveTo(p2.sx - 4, p2.sy - 4);
      ctx.lineTo(p2.sx + 4, p2.sy + 4);
      ctx.moveTo(p2.sx + 4, p2.sy - 4);
      ctx.lineTo(p2.sx - 4, p2.sy + 4);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawGhostOverlay(ctx, state, idx, pts3D, pts2D, rot4D, cx, cy, scale) {
    const elements = state.elementsJS;
    const N = elements.length;
    const cfg = state.config;
    const diag = state.diagnostics;
    const t = Math.min(1, state.ghostProgress || 1);
    const theta = state.axisAnglesJS ? state.axisAnglesJS[idx] : Math.PI;

    ctx.save();
    for (let j = 0; j < N; j++) {
      const prod = groupMulJS(elements[idx], elements[j], cfg.space, theta);
      const target3D = elementTo3D(prod, cfg.space, cfg.viewMode, rot4D);
      const interp3D = [
        pts3D[j][0] + (target3D[0] - pts3D[j][0]) * t,
        pts3D[j][1] + (target3D[1] - pts3D[j][1]) * t,
        pts3D[j][2] + (target3D[2] - pts3D[j][2]) * t,
      ];
      const gp = this.project3D(interp3D, state.rotation, state.zoom, cx, cy, scale);

      const nearestK = diag.cayleyTable[idx * N + j];
      const errSq = diag.errorMatrix[idx * N + j];
      const err = Math.sqrt(Math.max(0, errSq));
      const np = pts2D[nearestK];

      // Defect vector from ghost product to nearest neighbor
      if (t > 0.6) {
        ctx.beginPath();
        ctx.moveTo(gp.sx, gp.sy);
        ctx.lineTo(np.sx, np.sy);
        ctx.lineWidth = err > 0.04 ? 1.8 : 0.9;
        ctx.strokeStyle = err > 0.04 ? 'rgba(255, 59, 127, 0.85)' : 'rgba(56, 189, 248, 0.55)';
        ctx.stroke();
      }

      // Ghost ring
      ctx.beginPath();
      ctx.arc(gp.sx, gp.sy, 6.2 * gp.p, 0, Math.PI * 2);
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = err > 0.04 ? 'rgba(255, 59, 127, 0.9)' : 'rgba(250, 204, 21, 0.85)';
      ctx.stroke();
    }

    // Label badge near active test rotation
    const ap = pts2D[idx];
    const label = `g_${idx} · G  (RMS ${diag.perElementDefect[idx].toFixed(3)})`;
    ctx.font = '600 11px "JetBrains Mono", monospace';
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.fillRect(ap.sx + 10, ap.sy - 20, tw + 12, 20);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.7)';
    ctx.lineWidth = 1;
    ctx.strokeRect(ap.sx + 10, ap.sy - 20, tw + 12, 20);
    ctx.fillStyle = '#fef08a';
    ctx.fillText(label, ap.sx + 16, ap.sy - 6);
    ctx.restore();
  }
}
