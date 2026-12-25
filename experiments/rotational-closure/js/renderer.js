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

    // 3. Edges / spherical Delaunay wireframe
    if (cfg.showEdges) {
      this.drawEdges(ctx, pts3D, pts2D, cfg.space, cfg.viewMode);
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
        if (cfg.colorMode === 'order') {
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
      const radius = Math.max(2.6, (isActive ? 6.5 : 4.2) * p2.p * Math.pow(state.zoom, 0.25));

      this.projectedPoints.push({ idx: i, sx: p2.sx, sy: p2.sy, z: p2.z, radius });

      // Soft glow
      ctx.beginPath();
      ctx.arc(p2.sx, p2.sy, radius * (isActive ? 2.4 : 1.7), 0, Math.PI * 2);
      ctx.fillStyle = isActive ? 'rgba(250, 204, 21, 0.28)' : 'rgba(0, 210, 255, 0.12)';
      ctx.fill();

      // Core dot
      ctx.beginPath();
      ctx.arc(p2.sx, p2.sy, radius, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();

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
