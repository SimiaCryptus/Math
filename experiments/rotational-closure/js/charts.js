/**
 * Diagnostic charts for Almost-Group Lab:
 *  - Approximate Cayley Table (N x N)
 *  - Closure Error Heatmap (N x N)
 *  - Error & Element Order Histogram
 *  - Closure vs. Entropy Pareto Trajectory
 */

import { computeMatrixPermutation } from './diagnostics.js';

function indexColor(k, n) {
  const hue = (k * 360) / Math.max(1, n);
  return `hsl(${hue.toFixed(1)}, 78%, 55%)`;
}

function defectColor(val, maxVal) {
  const t = Math.max(0, Math.min(1, val / Math.max(0.02, maxVal)));
  const r = Math.round(t * 255);
  const g = Math.round(210 * (1 - t));
  const b = 255;
  return `rgb(${r}, ${g}, ${b})`;
}

export class DiagnosticsCharts {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.lastPerm = [];
    this.lastMatrixBounds = null;
  }

  /** Map a canvas click (x, y) on Cayley / Defect Matrix back to element index i */
  rowIndexAt(x, y) {
    if (!this.lastMatrixBounds || this.lastPerm.length === 0) return -1;
    const { x0, y0, size } = this.lastMatrixBounds;
    if (x < x0 || x > x0 + size || y < y0 || y > y0 + size) return -1;
    const row = Math.floor(((y - y0) / size) * this.lastPerm.length);
    if (row < 0 || row >= this.lastPerm.length) return -1;
    return this.lastPerm[row];
  }

  draw(state) {
    const { ctx, canvas } = this;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.width / dpr;
    const h = canvas.height / dpr;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    const diag = state.diagnostics;
    if (!diag) {
      ctx.restore();
      return;
    }

    const tab = state.config.statsTab || 'cayley';
    if (tab === 'cayley' || tab === 'defect-matrix') {
      this.drawMatrix(ctx, w, h, state, tab === 'cayley');
    } else if (tab === 'histogram') {
      this.drawHistogram(ctx, w, h, diag);
    } else if (tab === 'stability') {
      this.drawStability(ctx, w, h, state);
    } else {
      this.drawPareto(ctx, w, h, state.history || []);
    }

    ctx.restore();
  }

  drawMatrix(ctx, w, h, state, isCayley) {
    const diag = state.diagnostics;
    const N = state.elementsJS.length;
    const perm = computeMatrixPermutation(diag, N, state.config.matrixPerm || 'order');
    const displayN = Math.min(N, 64);
    this.lastPerm = perm.slice(0, displayN);

    const pad = 10;
    const size = Math.min(w - pad * 2, h - pad * 2 - 18);
    const x0 = (w - size) / 2;
    const y0 = pad;
    this.lastMatrixBounds = { x0, y0, size };

    const cell = size / displayN;
    let maxErr = 0.05;
    if (!isCayley) {
      for (let i = 0; i < N * N; i++) {
        const e = Math.sqrt(Math.max(0, diag.errorMatrix[i]));
        if (e > maxErr) maxErr = e;
      }
    }

    const invPerm = new Int16Array(N);
    for (let p = 0; p < N; p++) invPerm[perm[p]] = p;

    for (let r = 0; r < displayN; r++) {
      const i = perm[r];
      for (let c = 0; c < displayN; c++) {
        const j = perm[c];
        if (isCayley) {
          const target = diag.cayleyTable[i * N + j];
          const mapped = invPerm[target] ?? target;
          ctx.fillStyle = indexColor(mapped, N);
        } else {
          const err = Math.sqrt(Math.max(0, diag.errorMatrix[i * N + j]));
          ctx.fillStyle = defectColor(err, maxErr);
        }
        ctx.fillRect(x0 + c * cell, y0 + r * cell, Math.ceil(cell), Math.ceil(cell));
      }
    }

    // Highlight active ghost row
    const activeGhost = state.pinnedGhostIdx >= 0 ? state.pinnedGhostIdx : state.hoverGhostIdx;
    if (activeGhost >= 0) {
      const r = this.lastPerm.indexOf(activeGhost);
      if (r >= 0) {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x0, y0 + r * cell, size, cell);
      }
    }

    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.8)';
    const caption = isCayley
      ? `Cayley M[i,j] · Latin Δ=${(diag.latinDefect * 100).toFixed(0)}% · Assoc Δ=${(diag.assocDefect * 100).toFixed(0)}%`
      : `Closure Error e[i,j] · RMS=${diag.closureRms.toFixed(4)} · max=${maxErr.toFixed(3)}`;
    ctx.fillText(caption, x0, y0 + size + 14);
  }

  drawHistogram(ctx, w, h, diag) {
    this.lastMatrixBounds = null;
    const pad = 12;
    const midY = h * 0.52;

    // Top: Per-pair closure error histogram (20 bins)
    const bins = 20;
    const counts = new Uint32Array(bins);
    let maxE = 0.05;
    for (let i = 0; i < diag.errorMatrix.length; i++) {
      const e = Math.sqrt(Math.max(0, diag.errorMatrix[i]));
      if (e > maxE) maxE = e;
    }
    for (let i = 0; i < diag.errorMatrix.length; i++) {
      const e = Math.sqrt(Math.max(0, diag.errorMatrix[i]));
      const b = Math.min(bins - 1, Math.floor((e / (maxE + 1e-6)) * bins));
      counts[b]++;
    }
    const maxCount = Math.max(1, ...counts);
    const topH = midY - pad - 18;
    const bw = (w - pad * 2) / bins;

    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.8)';
    ctx.fillText(`Pairwise Closure Defect (max ${maxE.toFixed(3)})`, pad, pad + 8);

    for (let b = 0; b < bins; b++) {
      const bh = (counts[b] / maxCount) * (topH - 12);
      ctx.fillStyle = defectColor((b + 0.5) / bins, 1);
      ctx.fillRect(pad + b * bw + 1, midY - 10 - bh, Math.max(2, bw - 2), bh);
    }

    // Bottom: Element order spectrum
    const keys = Object.keys(diag.orderCounts)
      .map(Number)
      .sort((a, b) => (a === 0 ? 999 : a) - (b === 0 ? 999 : b));
    const botTop = midY + 14;
    const botH = h - botTop - 18;
    const maxOrd = Math.max(1, ...keys.map((k) => diag.orderCounts[k]));
    const obw = (w - pad * 2) / Math.max(1, keys.length);

    ctx.fillStyle = 'rgba(226, 232, 240, 0.8)';
    ctx.fillText('Element Order Spectrum (g^m ≈ e)', pad, botTop);

    keys.forEach((k, idx) => {
      const cnt = diag.orderCounts[k];
      const bh = (cnt / maxOrd) * (botH - 14);
      const x = pad + idx * obw + 3;
      const y = h - 16 - bh;
      ctx.fillStyle = k === 0 ? '#ff3b7f' : '#38bdf8';
      ctx.fillRect(x, y, Math.max(6, obw - 6), bh);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.9)';
      ctx.fillText(k === 0 ? '∞' : String(k), x + 2, h - 4);
    });
  }

  drawPareto(ctx, w, h, history) {
    this.lastMatrixBounds = null;
    const pad = 26;
    const pw = w - pad * 2;
    const ph = h - pad * 2;

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
    ctx.lineWidth = 1;
    ctx.strokeRect(pad, pad, pw, ph);

    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
    ctx.fillText('Closure RMS →', pad + pw - 82, h - 6);
    ctx.fillText('↑ Entropy H', pad, pad - 6);

    if (history.length < 2) {
      ctx.fillText('Press Start to trace trajectory...', pad + 12, pad + ph / 2);
      return;
    }

    let maxE = 0.05, minH = Infinity, maxH = -Infinity;
    for (const pt of history) {
      if (pt.closureRms > maxE) maxE = pt.closureRms;
      if (pt.entropy < minH) minH = pt.entropy;
      if (pt.entropy > maxH) maxH = pt.entropy;
    }
    const spanH = Math.max(0.05, maxH - minH);

    ctx.beginPath();
    history.forEach((pt, idx) => {
      const x = pad + (pt.closureRms / maxE) * pw;
      const y = pad + ph - ((pt.entropy - minH) / spanH) * ph;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    const last = history[history.length - 1];
    const lx = pad + (last.closureRms / maxE) * pw;
    const ly = pad + ph - ((last.entropy - minH) / spanH) * ph;
    ctx.beginPath();
    ctx.arc(lx, ly, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#facc15';
    ctx.fill();
  }

  drawStability(ctx, w, h, state) {
    this.lastMatrixBounds = null;
    const hist = state.history || [];
    const pad = 14;
    ctx.font = '10px "JetBrains Mono", monospace';

    if (!state.stabilityScenario) {
      ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
      ctx.fillText('Stability Mode is Off.', pad, h * 0.42);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
      ctx.fillText('Open Settings → Stability (or pick a', pad, h * 0.54);
      ctx.fillText('Stability preset) to track D(t).', pad, h * 0.64);
      return;
    }

    const topH = h * 0.36;
    const botY = topH + 22;
    const botH = h - botY - 22;
    const pw = w - pad * 2;

    // Top subplot: Closure RMS E(t)
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.strokeRect(pad, pad + 8, pw, topH - 12);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`Closure RMS E(t) = ${state.diagnostics.closureRms.toFixed(4)}`, pad, pad + 5);

    if (hist.length >= 2) {
      let maxE = 0.05;
      for (const pt of hist) if (pt.closureRms > maxE) maxE = pt.closureRms;
      ctx.beginPath();
      hist.forEach((pt, idx) => {
        const x = pad + (idx / (hist.length - 1)) * pw;
        const y = pad + 8 + (topH - 12) * (1 - pt.closureRms / maxE);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Bottom subplot: Aligned Displacement D_near(t) vs D_far(t)
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.strokeRect(pad, botY + 8, pw, botH - 8);
    ctx.fillStyle = '#ff3b7f';
    ctx.fillText('Near D(t)', pad, botY + 5);
    ctx.fillStyle = '#facc15';
    ctx.fillText('Far D(t)', pad + 72, botY + 5);

    if (hist.length >= 2) {
      let maxD = 0.1;
      for (const pt of hist) {
        if ((pt.nearDisp || 0) > maxD) maxD = pt.nearDisp;
        if ((pt.farDisp || 0) > maxD) maxD = pt.farDisp;
      }
      const plotLine = (key, color) => {
        ctx.beginPath();
        hist.forEach((pt, idx) => {
          const x = pad + (idx / (hist.length - 1)) * pw;
          const y = botY + 8 + (botH - 8) * (1 - (pt[key] || 0) / maxD);
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      };
      plotLine('nearDisp', '#ff3b7f');
      plotLine('farDisp', '#facc15');
    }

    const sm = state.stabilityMetrics;
    const footer = sm
      ? `${sm.responseClass} · ret ${(sm.neighborhoodRetention * 100).toFixed(0)}% · D=${sm.rmsDisplacement.toFixed(2)}`
      : 'Press Start to run relaxation…';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
    ctx.fillText(footer, pad, h - 5);
  }
}
