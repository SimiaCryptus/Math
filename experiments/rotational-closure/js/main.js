/**
 * Main controller for Almost-Group Lab (Math/experiments/rotational-closure/).
 */

import { initExperimentUI } from '../../../js/experiment-ui.js';
import { createExperimentConfig } from '../../../js/experiment-config.js';
import { OptimizerAdam } from './optimizer-adam.js';
import { OptimizerLbfgs } from './optimizer-lbfgs.js';
import { OptimizerQQN } from './optimizer-qqn.js';
import {
  initializeElements,
  projectElementsTF,
  identityElement,
} from './groups.js';
import { computeCompositeLossTF, resolveAxisAnglesTF } from './loss.js';
import { computeDiagnostics } from './diagnostics.js';
import { CONFIG_SCHEMA, PRESETS } from './config.js';
import { GroupRenderer } from './renderer.js';
import { DiagnosticsCharts } from './charts.js';

const $ = (id) => document.getElementById(id);

const els = {
  loading: $('loading'),
  vizCanvas: $('viz-canvas'),
  statsCanvas: $('stats-canvas'),
  statsCard: $('stats-card'),
  telemetry: $('telemetry'),
  groupBadge: $('group-badge'),
  btnToggle: $('btn-toggle'),
  btnStep: $('btn-step'),
  btnReset: $('btn-reset'),
  hudPreset: $('hud-preset'),
  btnClearGhost: $('btn-clear-ghost'),
  mClose: $('m-close'),
  mSep: $('m-sep'),
  mRank: $('m-rank'),
  mLatin: $('m-latin'),
  mAssoc: $('m-assoc'),
  mInv: $('m-inv'),
  // Settings controls
  space: $('cfg-space'),
  nRange: $('cfg-n-range'),
  nNum: $('cfg-n'),
  initMode: $('cfg-init'),
  seed: $('cfg-seed'),
  pin: $('cfg-pin'),
  rowAxisAngle: $('row-axis-angle'),
  axisAngle: $('cfg-axis-angle'),
  wClose: $('cfg-wclose'),
  valWClose: $('val-wclose'),
  cLoss: $('cfg-closs'),
  tau: $('cfg-tau'),
  valTau: $('val-tau'),
  anneal: $('cfg-anneal'),
  sym: $('cfg-sym'),
  wIso: $('cfg-wiso'),
  valWIso: $('val-wiso'),
  wRep: $('cfg-wrep'),
  valWRep: $('val-wrep'),
  wEnt: $('cfg-went'),
  valWEnt: $('val-went'),
  wInv: $('cfg-winv'),
  valWInv: $('val-winv'),
  opt: $('cfg-opt'),
  lr: $('cfg-lr'),
  valLr: $('val-lr'),
  batch: $('cfg-batch'),
  custom: $('cfg-custom'),
  view: $('cfg-view'),
  color: $('cfg-color'),
  perm: $('cfg-perm'),
  arot: $('cfg-arot'),
  edges: $('cfg-edges'),
  triads: $('cfg-triads'),
  showStats: $('cfg-show-stats'),
  xw: $('cfg-xw'),
  yw: $('cfg-yw'),
  zw: $('cfg-zw'),
  btnCopyUrl: $('btn-copy-url'),
  btnCopyJson: $('btn-copy-json'),
  btnExportCayley: $('btn-export-cayley'),
  btnExportCoords: $('btn-export-coords'),
};

function defaultConfig() {
  const out = {};
  for (const [k, def] of Object.entries(CONFIG_SCHEMA)) {
    out[k] = typeof def.default === 'object' ? { ...def.default } : def.default;
  }
  return out;
}

const state = {
  config: defaultConfig(),
  elementsVar: null,
  rawAnglesVar: null,
  elementsJS: [],
  axisAnglesJS: null,
  optimizer: null,
  customFunc: null,
  isTraining: false,
  step: 0,
  diagnostics: null,
  history: [],
  rotation: { x: 0.35, y: 0.55 },
  zoom: 1.0,
  hoverGhostIdx: -1,
  pinnedGhostIdx: -1,
  ghostProgress: 0,
  dragging: false,
  lastPointer: { x: 0, y: 0 },
};

const renderer = new GroupRenderer(els.vizCanvas);
const charts = new DiagnosticsCharts(els.statsCanvas);
let expConfig = null;

function createOptimizer() {
  const lr = state.config.lr;
  const type = state.config.batchSize > 0 ? 'adam' : state.config.optimizer;
  if (type === 'lbfgs') return new OptimizerLbfgs(lr);
  if (type === 'qqn') return new OptimizerQQN(lr);
  return new OptimizerAdam(lr);
}

function compileCustomFormula(expr) {
  if (!expr || !expr.trim()) return null;
  try {
    return new Function('G', 'D', 'E', 'tf', 'return ' + expr);
  } catch {
    return null;
  }
}

function resetElements() {
  const tf = window.tf;
  if (state.elementsVar) {
    state.elementsVar.dispose();
    state.elementsVar = null;
  }
  if (state.rawAnglesVar) {
    state.rawAnglesVar.dispose();
    state.rawAnglesVar = null;
  }

  const cfg = state.config;
  const initArr = initializeElements(cfg.space, cfg.n, cfg.initMode, cfg.seed, cfg.pinIdentity);
  state.elementsVar = tf.variable(tf.tensor2d(initArr));
  state.rawAnglesVar = tf.variable(tf.zeros([cfg.n]));
  state.optimizer = createOptimizer();
  state.step = 0;
  state.history = [];
  state.pinnedGhostIdx = -1;
  state.hoverGhostIdx = -1;
  state.ghostProgress = 0;

  syncFromGPU(true);
}

function syncFromGPU(runDiag = true) {
  const tf = window.tf;
  if (!state.elementsVar) return;
  const projected = tf.tidy(() => projectElementsTF(state.elementsVar, state.config.space));
  state.elementsJS = projected.arraySync();
  projected.dispose();

  if (state.config.space === 's2-axis') {
    const ang = tf.tidy(() =>
      resolveAxisAnglesTF(state.config, state.config.n, state.rawAnglesVar)
    );
    state.axisAnglesJS = ang.arraySync();
    ang.dispose();
  } else {
    state.axisAnglesJS = null;
  }

  if (runDiag) {
    state.diagnostics = computeDiagnostics(state.elementsJS, state.config.space, {
      axisAngles: state.axisAnglesJS,
    });
    state.history.push({
      step: state.step,
      closureRms: state.diagnostics.closureRms,
      entropy: state.diagnostics.entropy,
    });
    if (state.history.length > 300) state.history.shift();
    updateReadouts();
    charts.draw(state);
  }
}

function trainStep(skipDiag = false) {
  const tf = window.tf;
  if (!state.elementsVar) return;
  const cfg = state.config;
  const N = cfg.n;

  // Optional temperature annealing
  const effectiveTau = cfg.annealTau
    ? Math.max(0.004, cfg.tau * Math.pow(0.996, state.step))
    : cfg.tau;

  // Optional stochastic test-rotation minibatch
  let batchIndices = null;
  if (cfg.batchSize > 0 && cfg.batchSize < N) {
    const picked = new Set();
    while (picked.size < cfg.batchSize) {
      picked.add(Math.floor(Math.random() * N));
    }
    batchIndices = tf.tensor1d(Array.from(picked), 'int32');
  }

  const lossFn = () => {
    const G = projectElementsTF(state.elementsVar, cfg.space);
    return computeCompositeLossTF(G, cfg, {
      batchIndices,
      rawAngles: state.rawAnglesVar,
      customFunc: state.customFunc,
      effectiveTau,
    });
  };

  const { grads } = state.optimizer.computeGradients(lossFn);

  // If pinIdentity is enabled, zero gradient on index 0
  if (cfg.pinIdentity && cfg.space !== 's2-axis') {
    const varName = state.elementsVar.name;
    if (grads[varName]) {
      const oldGrad = grads[varName];
      const maskRows = new Float32Array(N).fill(1);
      maskRows[0] = 0;
      const mask = tf.tensor2d(maskRows, [N, 1]);
      grads[varName] = oldGrad.mul(mask);
      oldGrad.dispose();
      mask.dispose();
    }
  }

  if (cfg.optimizer === 'qqn' && cfg.batchSize === 0) {
    state.optimizer.applyGradients(grads, lossFn);
  } else {
    state.optimizer.applyGradients(grads);
  }

  Object.values(grads).forEach((g) => g.dispose());
  if (batchIndices) batchIndices.dispose();

  // Hard post-step manifold projection (+ identity pinning)
  tf.tidy(() => {
    let proj = projectElementsTF(state.elementsVar, cfg.space);
    if (cfg.pinIdentity && cfg.space !== 's2-axis') {
      const idRow = tf.tensor2d([identityElement(cfg.space)]);
      const rest = proj.slice([1, 0], [N - 1, -1]);
      proj = tf.concat([idRow, rest], 0);
    }
    state.elementsVar.assign(proj);
  });

  state.step++;

  // Re-compute full CPU diagnostics every step for small N, or every 4 steps for large N
  const diagInterval = N > 64 ? 4 : 1;
  syncFromGPU(!skipDiag && state.step % diagInterval === 0);
}

function setTraining(running) {
  state.isTraining = Boolean(running);
  els.btnToggle.innerHTML = state.isTraining
    ? '⏸ <span class="exp-hide-mobile">Pause</span>'
    : '▶ <span class="exp-hide-mobile">Start</span>';
}

function updateReadouts() {
  const d = state.diagnostics;
  if (!d) return;
  els.telemetry.textContent = `E ${d.closureRms.toFixed(4)} · δ ${d.minSep.toFixed(2)} · step ${state.step}`;
  els.groupBadge.textContent = d.groupLabel;
  els.mClose.textContent = d.closureRms.toFixed(4);
  els.mSep.textContent = d.minSep.toFixed(3);
  els.mRank.textContent = `${d.covRank}/${d.eigenvalues.length}`;
  els.mLatin.textContent = `${(d.latinDefect * 100).toFixed(0)}%`;
  els.mAssoc.textContent = `${(d.assocDefect * 100).toFixed(0)}%`;
  els.mInv.textContent = d.invDefect.toFixed(3);
}

function syncDomFromState() {
  const c = state.config;
  els.space.value = c.space;
  els.nRange.value = String(Math.min(120, c.n));
  els.nNum.value = String(c.n);
  els.initMode.value = c.initMode;
  els.seed.value = String(c.seed);
  els.pin.checked = Boolean(c.pinIdentity);
  els.rowAxisAngle.classList.toggle('ag-hidden', c.space !== 's2-axis');
  els.axisAngle.value = c.axisAngleMode;

  els.wClose.value = String(c.wClose);
  els.valWClose.textContent = c.wClose.toFixed(2);
  els.cLoss.value = c.closureLoss;
  els.tau.value = String(c.tau);
  els.valTau.textContent = c.tau.toFixed(3);
  els.anneal.checked = Boolean(c.annealTau);
  els.sym.checked = Boolean(c.symmetric);

  els.wIso.value = String(c.wIso);
  els.valWIso.textContent = c.wIso.toFixed(2);
  els.wRep.value = String(c.wRep);
  els.valWRep.textContent = c.wRep.toFixed(3);
  els.wEnt.value = String(c.wEnt);
  els.valWEnt.textContent = c.wEnt.toFixed(2);
  els.wInv.value = String(c.wInv);
  els.valWInv.textContent = c.wInv.toFixed(2);

  els.opt.value = c.optimizer;
  els.lr.value = String(c.lr);
  els.valLr.textContent = c.lr.toFixed(3);
  els.batch.value = String(c.batchSize);
  els.custom.value = c.customFormula || '';

  els.view.value = c.viewMode;
  els.color.value = c.colorMode;
  els.perm.value = c.matrixPerm;
  els.arot.checked = Boolean(c.autoRotate);
  els.edges.checked = Boolean(c.showEdges);
  els.triads.checked = Boolean(c.showTriads);
  els.showStats.checked = Boolean(c.showStats);
  els.statsCard.classList.toggle('hidden', !c.showStats);

  els.xw.value = String(c.rot4D_xw);
  els.yw.value = String(c.rot4D_yw);
  els.zw.value = String(c.rot4D_zw);

  document.querySelectorAll('.ag-tab-btn[data-stab]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.stab === c.statsTab);
  });
}

function readStateForConfig() {
  return {
    ...state.config,
    camera: {
      rotX: Math.round(state.rotation.x * 1000) / 1000,
      rotY: Math.round(state.rotation.y * 1000) / 1000,
      zoom: Math.round(state.zoom * 1000) / 1000,
    },
  };
}

function applyStateFromConfig(s, { structural } = {}) {
  state.config = { ...state.config, ...s };
  state.customFunc = compileCustomFormula(state.config.customFormula);
  if (s.camera && typeof s.camera === 'object') {
    if (Number.isFinite(s.camera.rotX)) state.rotation.x = s.camera.rotX;
    if (Number.isFinite(s.camera.rotY)) state.rotation.y = s.camera.rotY;
    if (Number.isFinite(s.camera.zoom)) state.zoom = Math.max(0.25, Math.min(4.0, s.camera.zoom));
  }
  syncDomFromState();
  if (structural || !state.elementsVar) {
    setTraining(false);
    resetElements();
  } else {
    state.optimizer = createOptimizer();
    charts.draw(state);
  }
  renderer.draw(state);
}

function resizeCanvases() {
  const dpr = window.devicePixelRatio || 1;
  const rect = els.vizCanvas.parentElement.getBoundingClientRect();
  els.vizCanvas.width = Math.max(1, Math.floor(rect.width * dpr));
  els.vizCanvas.height = Math.max(1, Math.floor(rect.height * dpr));

  const sRect = els.statsCanvas.getBoundingClientRect();
  if (sRect.width > 0 && sRect.height > 0) {
    els.statsCanvas.width = Math.floor(sRect.width * dpr);
    els.statsCanvas.height = Math.floor(sRect.height * dpr);
  }
  renderer.draw(state);
  charts.draw(state);
}

function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function setupEventListeners() {
  window.addEventListener('resize', resizeCanvases);

  // Populate presets dropdown
  Object.entries(PRESETS).forEach(([id, preset]) => {
    const opt = document.createElement('option');
    opt.value = id;
    opt.textContent = preset.label;
    els.hudPreset.appendChild(opt);
  });

  els.hudPreset.addEventListener('change', () => {
    const id = els.hudPreset.value;
    const preset = PRESETS[id];
    if (!preset) return;
    const merged = { ...defaultConfig(), ...preset.params };
    applyStateFromConfig(merged, { structural: true });
    if (expConfig) expConfig.notifyChange({ milestone: true });
  });

  els.btnToggle.addEventListener('click', () => setTraining(!state.isTraining));
  els.btnStep.addEventListener('click', () => {
    setTraining(false);
    trainStep(false);
    renderer.draw(state);
  });
  els.btnReset.addEventListener('click', () => {
    setTraining(false);
    resetElements();
    renderer.draw(state);
  });
  els.btnClearGhost.addEventListener('click', () => {
    state.pinnedGhostIdx = -1;
    state.hoverGhostIdx = -1;
    renderer.draw(state);
    charts.draw(state);
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.code === 'Space') {
      e.preventDefault();
      setTraining(!state.isTraining);
    } else if (e.key === 'r' || e.key === 'R') {
      setTraining(false);
      resetElements();
      renderer.draw(state);
    }
  });

  // Stats tabs
  document.querySelectorAll('.ag-tab-btn[data-stab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.config.statsTab = btn.dataset.stab;
      syncDomFromState();
      charts.draw(state);
      if (expConfig) expConfig.notifyChange();
    });
  });

  // Click on Cayley / Defect Matrix pins that row's test rotation
  els.statsCanvas.addEventListener('click', (e) => {
    const rect = els.statsCanvas.getBoundingClientRect();
    const rowIdx = charts.rowIndexAt(e.clientX - rect.left, e.clientY - rect.top);
    if (rowIdx >= 0) {
      state.pinnedGhostIdx = state.pinnedGhostIdx === rowIdx ? -1 : rowIdx;
      state.ghostProgress = 0;
      renderer.draw(state);
      charts.draw(state);
    }
  });

  // Canvas orbit, zoom, hover & click-to-pin test rotation
  els.vizCanvas.addEventListener('pointerdown', (e) => {
    state.dragging = true;
    state.dragMoved = false;
    state.lastPointer = { x: e.clientX, y: e.clientY };
    els.vizCanvas.setPointerCapture(e.pointerId);
  });

  els.vizCanvas.addEventListener('pointermove', (e) => {
    const rect = els.vizCanvas.getBoundingClientRect();
    const lx = e.clientX - rect.left;
    const ly = e.clientY - rect.top;

    if (state.dragging) {
      const dx = e.clientX - state.lastPointer.x;
      const dy = e.clientY - state.lastPointer.y;
      if (Math.hypot(dx, dy) > 2) state.dragMoved = true;
      state.rotation.y += dx * 0.008;
      state.rotation.x += dy * 0.008;
      state.lastPointer = { x: e.clientX, y: e.clientY };
      renderer.draw(state);
    } else {
      const picked = renderer.pickPointAt(lx, ly, 16);
      if (picked !== state.hoverGhostIdx) {
        state.hoverGhostIdx = picked;
        if (picked >= 0 && state.pinnedGhostIdx < 0) state.ghostProgress = 0;
        renderer.draw(state);
        charts.draw(state);
      }
    }
  });

  els.vizCanvas.addEventListener('pointerup', (e) => {
    if (!state.dragMoved) {
      const rect = els.vizCanvas.getBoundingClientRect();
      const picked = renderer.pickPointAt(e.clientX - rect.left, e.clientY - rect.top, 18);
      if (picked >= 0) {
        state.pinnedGhostIdx = state.pinnedGhostIdx === picked ? -1 : picked;
        state.ghostProgress = 0;
        renderer.draw(state);
        charts.draw(state);
      }
    }
    state.dragging = false;
  });

  els.vizCanvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      state.zoom = Math.max(0.3, Math.min(4.0, state.zoom * (e.deltaY > 0 ? 0.92 : 1.08)));
      renderer.draw(state);
    },
    { passive: false }
  );

  // Settings bindings helper
  const bind = (el, key, parse, structural = false) => {
    el.addEventListener(el.type === 'checkbox' || el.tagName === 'SELECT' ? 'change' : 'input', () => {
      state.config[key] = parse(el);
      if (key === 'space') {
        if (state.config.space === 's3' || state.config.space === 'so4') {
          state.config.viewMode = 'stereo-4d';
        } else if (state.config.space === 's2-axis') {
          state.config.viewMode = 'direct-s2';
        } else {
          state.config.viewMode = 'orbit-s2';
        }
      }
      if (key === 'customFormula') {
        state.customFunc = compileCustomFormula(state.config.customFormula);
      }
      syncDomFromState();
      if (structural) {
        setTraining(false);
        resetElements();
      } else if (key === 'optimizer' || key === 'lr' || key === 'batchSize') {
        state.optimizer = createOptimizer();
      } else {
        charts.draw(state);
      }
      renderer.draw(state);
      if (expConfig) expConfig.notifyChange({ milestone: structural });
    });
  };

  bind(els.space, 'space', (e) => e.value, true);
  bind(els.nRange, 'n', (e) => parseInt(e.value, 10), true);
  bind(els.nNum, 'n', (e) => Math.max(3, Math.min(240, parseInt(e.value, 10) || 12)), true);
  bind(els.initMode, 'initMode', (e) => e.value, true);
  bind(els.seed, 'seed', (e) => Math.max(1, parseInt(e.value, 10) || 42), true);
  bind(els.pin, 'pinIdentity', (e) => e.checked, true);
  bind(els.axisAngle, 'axisAngleMode', (e) => e.value, false);

  bind(els.wClose, 'wClose', (e) => parseFloat(e.value));
  bind(els.cLoss, 'closureLoss', (e) => e.value);
  bind(els.tau, 'tau', (e) => parseFloat(e.value));
  bind(els.anneal, 'annealTau', (e) => e.checked);
  bind(els.sym, 'symmetric', (e) => e.checked);
  bind(els.wIso, 'wIso', (e) => parseFloat(e.value));
  bind(els.wRep, 'wRep', (e) => parseFloat(e.value));
  bind(els.wEnt, 'wEnt', (e) => parseFloat(e.value));
  bind(els.wInv, 'wInv', (e) => parseFloat(e.value));

  bind(els.opt, 'optimizer', (e) => e.value);
  bind(els.lr, 'lr', (e) => parseFloat(e.value));
  bind(els.batch, 'batchSize', (e) => Math.max(0, Math.min(128, parseInt(e.value, 10) || 0)));
  bind(els.custom, 'customFormula', (e) => e.value);

  bind(els.view, 'viewMode', (e) => e.value);
  bind(els.color, 'colorMode', (e) => e.value);
  bind(els.perm, 'matrixPerm', (e) => e.value);
  bind(els.arot, 'autoRotate', (e) => e.checked);
  bind(els.edges, 'showEdges', (e) => e.checked);
  bind(els.triads, 'showTriads', (e) => e.checked);
  bind(els.showStats, 'showStats', (e) => e.checked);
  bind(els.xw, 'rot4D_xw', (e) => parseFloat(e.value));
  bind(els.yw, 'rot4D_yw', (e) => parseFloat(e.value));
  bind(els.zw, 'rot4D_zw', (e) => parseFloat(e.value));

  // Export buttons
  els.btnCopyUrl.addEventListener('click', () => {
    navigator.clipboard?.writeText(window.location.href);
  });
  els.btnCopyJson.addEventListener('click', () => {
    navigator.clipboard?.writeText(JSON.stringify(readStateForConfig(), null, 2));
  });
  els.btnExportCayley.addEventListener('click', () => {
    if (!state.diagnostics) return;
    const N = state.elementsJS.length;
    const rows = [];
    for (let i = 0; i < N; i++) {
      const r = [];
      for (let j = 0; j < N; j++) r.push(state.diagnostics.cayleyTable[i * N + j]);
      rows.push(r.join(','));
    }
    downloadFile(`cayley-${state.config.space}-n${N}.csv`, rows.join('\n'), 'text/csv');
  });
  els.btnExportCoords.addEventListener('click', () => {
    downloadFile(
      `almost-group-${state.config.space}-n${state.config.n}.json`,
      JSON.stringify({ config: state.config, elements: state.elementsJS }, null, 2),
      'application/json'
    );
  });
}

function animate() {
  if (state.isTraining) {
    trainStep(false);
  }
  if (state.config.autoRotate && !state.dragging) {
    state.rotation.y += 0.004;
  }
  const activeGhost = state.pinnedGhostIdx >= 0 ? state.pinnedGhostIdx : state.hoverGhostIdx;
  if (activeGhost >= 0 && state.ghostProgress < 1) {
    state.ghostProgress = Math.min(1, state.ghostProgress + 0.06);
  }
  renderer.draw(state);
  requestAnimationFrame(animate);
}

async function init() {
  try {
    await window.tf.ready();
    initExperimentUI({ slug: 'rotational-closure' });
    setupEventListeners();
    resizeCanvases();

    expConfig = createExperimentConfig({
      slug: 'rotational-closure',
      version: 1,
      schema: CONFIG_SCHEMA,
      presets: PRESETS,
      getState: readStateForConfig,
      applyState: applyStateFromConfig,
      isRunning: () => state.isTraining,
      onVisibilityPause: () => setTraining(false),
      onVisibilityResume: () => setTraining(true),
      onLaunchFlags: ({ autoplay, warmup }) => {
        if (warmup > 0) {
          const steps = Math.min(warmup, 500);
          for (let i = 0; i < steps; i++) trainStep(true);
          syncFromGPU(true);
          renderer.draw(state);
        }
        if (autoplay === true) setTraining(true);
        else if (autoplay === false) setTraining(false);
      },
    });

    if (!state.elementsVar) {
      resetElements();
    }
    els.loading.classList.add('hidden');
    animate();

    // Expose handle for automated testing & console exploration
    window.__almostGroupApp = {
      state,
      trainStep,
      resetElements,
      applyPreset: (id) => {
        if (!PRESETS[id]) return false;
        applyStateFromConfig({ ...defaultConfig(), ...PRESETS[id].params }, { structural: true });
        return true;
      },
      pinGhost: (idx) => {
        state.pinnedGhostIdx = idx;
        state.ghostProgress = 1;
        renderer.draw(state);
        charts.draw(state);
      },
    };
  } catch (err) {
    console.error(err);
    els.loading.innerHTML = `<div style="color:#f87171">Error: ${err.message}</div>`;
  }
}

init();
