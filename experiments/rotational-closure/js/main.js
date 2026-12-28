/**
 * Main controller for Almost-Group Lab (Math/experiments/rotational-closure/).
 */

import { initExperimentUI } from '../../../js/experiment-ui.js';
import { createExperimentConfig } from '../../../js/experiment-config.js';
import { OptimizerAdam } from './optimizer-adam.js';
import { OptimizerLbfgs } from './optimizer-lbfgs.js';
import { OptimizerQQN } from './optimizer-qqn.js';
import {
  analyticalSubgroup,
  initializeElements,
  projectElementsTF,
  identityElement,
  subgroupSpace,
} from './groups.js';
import { computeCompositeLossTF, resolveAxisAnglesTF } from './loss.js';
import { computeDiagnostics } from './diagnostics.js';
import {
  buildStabilityScenario,
  computeStabilityMetrics,
  computeStationarity,
} from './stability.js';
import { CONFIG_SCHEMA, PRESETS } from './config.js';
import { GroupRenderer, elementTo3D, computeCoplanarFloorStats } from './renderer.js';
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
  trails: $('cfg-trails'),
  coplanar: $('cfg-coplanar'),
  coplanarMin: $('cfg-coplanar-min'),
  coplanarTol: $('cfg-coplanar-tol'),
  valCoplanarTol: $('val-coplanar-tol'),
  rowCoplanarMin: $('row-coplanar-min'),
  rowCoplanarTol: $('row-coplanar-tol'),
  rowCoplanarStats: $('row-coplanar-stats'),
  coplanarFloorText: $('coplanar-floor-text'),
  coplanarLogHist: $('coplanar-log-hist'),
  btnCoplanarFloor: $('btn-coplanar-floor'),
  axes: $('cfg-axes'),
  axisMin: $('cfg-axis-min'),
  axisTol: $('cfg-axis-tol'),
  valAxisTol: $('val-axis-tol'),
  rowAxes: $('row-axes'),
  rowAxisMin: $('row-axis-min'),
  rowAxisTol: $('row-axis-tol'),
  showStats: $('cfg-show-stats'),
  // Stability Mode controls
  stabMode: $('cfg-stab-mode'),
  baseGroup: $('cfg-base-group'),
  perturbEps: $('cfg-perturb-eps'),
  valPerturbEps: $('val-perturb-eps'),
  perturbMode: $('cfg-perturb-mode'),
  deltaK: $('cfg-delta-k'),
  insertStrategy: $('cfg-insert-strategy'),
  deleteTarget: $('cfg-delete-target'),
  deleteIndex: $('cfg-delete-index'),
  rowPerturbEps: $('row-perturb-eps'),
  rowPerturbMode: $('row-perturb-mode'),
  rowDeltaK: $('row-delta-k'),
  rowInsertStrategy: $('row-insert-strategy'),
  rowDeleteTarget: $('row-delete-target'),
  rowDeleteIndex: $('row-delete-index'),
  stationarityBox: $('stationarity-box'),
  btnZeroPenalties: $('btn-zero-penalties'),
  btnCompareOpts: $('btn-compare-opts'),
  compareResults: $('compare-results'),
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
  stabilityScenario: null,
  stabilityMetrics: null,
  stabilityTrails: [],
  coplanarStats: null,
  coplanarSliderDragging: false,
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

function formatTol(v) {
  if (!Number.isFinite(v) || v <= 0) return '0';
  if (v < 0.001) return v.toExponential(1);
  if (v < 0.01) return v.toFixed(4);
  return v.toFixed(3);
}

function tolToLogSlider(tol, stats) {
  const sMin = stats?.sliderMin ?? 1e-5;
  const sMax = stats?.sliderMax ?? 0.2;
  const logLo = Math.log10(Math.max(1e-6, sMin));
  const logHi = Math.log10(Math.max(sMin * 10, sMax));
  const clamped = Math.max(sMin, Math.min(sMax, tol));
  const u = (Math.log10(clamped) - logLo) / Math.max(1e-6, logHi - logLo);
  return Math.max(0, Math.min(1, u));
}

function logSliderToTol(u, stats) {
  const sMin = stats?.sliderMin ?? 1e-5;
  const sMax = stats?.sliderMax ?? 0.2;
  const logLo = Math.log10(Math.max(1e-6, sMin));
  const logHi = Math.log10(Math.max(sMin * 10, sMax));
  const val = Math.pow(10, logLo + Math.max(0, Math.min(1, u)) * (logHi - logLo));
  return Math.round(val * 1e6) / 1e6;
}

function refreshCoplanarFloorStats() {
  if (!state.elementsJS || state.elementsJS.length === 0) return;
  const cfg = state.config;
  if (cfg.space === 'so2') return;
  const rot4D = { xw: cfg.rot4D_xw || 0, yw: cfg.rot4D_yw || 0, zw: cfg.rot4D_zw || 0 };
  const pts3D = state.elementsJS.map((el) => elementTo3D(el, cfg.space, cfg.viewMode, rot4D));
  state.coplanarStats = computeCoplanarFloorStats(pts3D, cfg.coplanarMinPts || 4);
  renderCoplanarFloorUI();
}

function renderCoplanarFloorUI() {
  const st = state.coplanarStats;
  if (!els.coplanarFloorText || !st) return;
  const tol = state.config.coplanarTol ?? 0.03;
  const u = tolToLogSlider(tol, st);
  if (!state.coplanarSliderDragging && els.coplanarTol) {
    els.coplanarTol.value = u.toFixed(3);
  }
  if (els.valCoplanarTol) els.valCoplanarTol.textContent = formatTol(tol);

  const count = renderer.lastCoplanarCount ?? 0;
  const axCount = renderer.lastAxisCount ?? 0;
  els.coplanarFloorText.textContent =
    `${count}p/${axCount}ax · floor ${formatTol(st.minErr)} · p10 ${formatTol(st.p10)} · p50 ${formatTol(st.p50)}`;

  if (els.coplanarLogHist && st.logBins) {
    const maxB = Math.max(1, ...st.logBins);
    const activeCutoff = Math.floor(u * st.logBins.length);
    els.coplanarLogHist.innerHTML = st.logBins
      .map((cnt, idx) => {
        const pct = Math.max(10, Math.round((cnt / maxB) * 100));
        const active = idx <= activeCutoff ? ' active' : '';
        return `<div class="ag-log-bin${active}" style="height:${pct}%"></div>`;
      })
      .join('');
  }
}

function updateStationarityBadge() {
  if (!els.stationarityBox || !window.tf) return;
  const cfg = state.config;
  const baseName = cfg.baseGroup || 'T';
  const space = subgroupSpace(baseName);
  const baseEls = analyticalSubgroup(baseName);
  if (baseEls.length === 0) return;

  const checkCfg = { ...cfg, space, n: baseEls.length, pinIdentity: false };
  const st = computeStationarity(baseEls, checkCfg);
  els.stationarityBox.classList.toggle('ok', st.isStationary);
  els.stationarityBox.classList.toggle('warn', !st.isStationary);

  if (st.isStationary) {
    els.stationarityBox.innerHTML =
      `<strong>✓ Stationary Base (${baseName})</strong><br>` +
      `||∇L(G₀)||_max = ${st.gradNormMax.toExponential(2)} · safe for basin geometry.`;
  } else {
    els.stationarityBox.innerHTML =
      `<strong>⚠ Non-Stationary (${baseName})</strong><br>` +
      `||∇L(G₀)||_max = ${st.gradNormMax.toExponential(2)}<br>` +
      `${st.incompatibilityReason}`;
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
  let initArr;
  if (cfg.stabilityMode && cfg.stabilityMode !== 'off') {
    const sc = buildStabilityScenario({
      baseGroup: cfg.baseGroup,
      space: subgroupSpace(cfg.baseGroup),
      mode: cfg.stabilityMode,
      seed: cfg.seed,
      epsilon: cfg.perturbEps,
      perturbMode: cfg.perturbMode,
      deltaK: cfg.deltaK,
      insertStrategy: cfg.insertStrategy,
      deleteTarget: cfg.deleteTarget,
      deleteIndex: cfg.deleteIndex,
      pinIdentity: cfg.pinIdentity,
    });
    state.stabilityScenario = sc;
    cfg.space = sc.space;
    cfg.n = sc.elements.length;
    if (sc.forceUnpinIdentity) cfg.pinIdentity = false;
    initArr = sc.elements;
  } else {
    state.stabilityScenario = null;
    initArr = initializeElements(cfg.space, cfg.n, cfg.initMode, cfg.seed, cfg.pinIdentity);
  }

  state.elementsVar = tf.variable(tf.tensor2d(initArr));
  state.rawAnglesVar = tf.variable(tf.zeros([cfg.n]));
  state.optimizer = createOptimizer();
  state.step = 0;
  state.history = [];
  state.stabilityMetrics = null;
  state.stabilityTrails = [];
  state.lastTrailStep = -10;
  state.pinnedGhostIdx = -1;
  state.hoverGhostIdx = -1;
  state.ghostProgress = 0;
  if (els.compareResults) els.compareResults.classList.add('ag-hidden');

  syncDomFromState();
  updateStationarityBadge();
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
    let nearDisp = 0;
    let farDisp = 0;
    let rmsDisp = 0;
    if (state.stabilityScenario) {
      state.stabilityMetrics = computeStabilityMetrics(
        state.elementsJS,
        state.stabilityScenario,
        state.diagnostics
      );
      nearDisp = state.stabilityMetrics.nearRmsDisplacement;
      farDisp = state.stabilityMetrics.farRmsDisplacement;
      rmsDisp = state.stabilityMetrics.rmsDisplacement;

      const lastTrailStep = state.lastTrailStep ?? -10;
      if (state.step === 0 || state.step - lastTrailStep >= 2) {
        const cfg = state.config;
        const rot4D = { xw: cfg.rot4D_xw || 0, yw: cfg.rot4D_yw || 0, zw: cfg.rot4D_zw || 0 };
        const snap3D = state.stabilityMetrics.aligned.map((el) =>
          elementTo3D(el, cfg.space, cfg.viewMode, rot4D)
        );
        state.stabilityTrails.push(snap3D);
        state.lastTrailStep = state.step;
        if (state.stabilityTrails.length > 60) state.stabilityTrails.shift();
      }
    } else {
      state.stabilityMetrics = null;
    }

    state.history.push({
      step: state.step,
      closureRms: state.diagnostics.closureRms,
      entropy: state.diagnostics.entropy,
      nearDisp,
      farDisp,
      rmsDisp,
    });
    if (state.history.length > 300) state.history.shift();
    updateReadouts();
    if (!state.coplanarSliderDragging && (state.step === 0 || state.step % 6 === 0)) {
      refreshCoplanarFloorStats();
    } else {
      renderCoplanarFloorUI();
    }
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

  const { value, grads } = state.optimizer.computeGradients(lossFn);
  if (value) value.dispose();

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
  if (els.trails) els.trails.checked = Boolean(c.showTrails);
  if (els.coplanar) {
    els.coplanar.checked = Boolean(c.showCoplanar);
    els.coplanarMin.value = String(c.coplanarMinPts ?? 4);
    els.coplanarTol.value = tolToLogSlider(c.coplanarTol ?? 0.03, state.coplanarStats).toFixed(3);
    els.valCoplanarTol.textContent = formatTol(c.coplanarTol ?? 0.03);
    els.rowCoplanarMin.classList.toggle('ag-hidden', !c.showCoplanar);
    els.rowCoplanarTol.classList.toggle('ag-hidden', !c.showCoplanar);
    if (els.rowCoplanarStats) els.rowCoplanarStats.classList.toggle('ag-hidden', !c.showCoplanar);
    if (els.axes) {
      els.axes.checked = Boolean(c.showAxes);
      els.axisMin.value = String(c.axisMinPlanes ?? 3);
      els.axisTol.value = String(c.axisTol ?? 0.04);
      els.valAxisTol.textContent = Number(c.axisTol ?? 0.04).toFixed(3);
      const showAxOpts = Boolean(c.showCoplanar && c.showAxes);
      els.rowAxes.classList.toggle('ag-hidden', !c.showCoplanar);
      els.rowAxisMin.classList.toggle('ag-hidden', !showAxOpts);
      els.rowAxisTol.classList.toggle('ag-hidden', !showAxOpts);
    }
  }
  els.showStats.checked = Boolean(c.showStats);
  els.statsCard.classList.toggle('hidden', !c.showStats);

  if (els.stabMode) {
    els.stabMode.value = c.stabilityMode || 'off';
    els.baseGroup.value = c.baseGroup || 'T';
    els.perturbEps.value = String(c.perturbEps ?? 0.25);
    els.valPerturbEps.textContent = Number(c.perturbEps ?? 0.25).toFixed(2);
    els.perturbMode.value = c.perturbMode || 'conj-ortho';
    els.deltaK.value = String(c.deltaK ?? 1);
    els.insertStrategy.value = c.insertStrategy || 'random-haar';
    els.deleteTarget.value = c.deleteTarget || 'order-3';
    els.deleteIndex.value = String(c.deleteIndex ?? 1);

    const sm = c.stabilityMode || 'off';
    const isSubgroupIns = (c.insertStrategy || '').startsWith('subgroup-');
    els.rowPerturbEps.classList.toggle('ag-hidden', !(sm === 'perturb' || (sm === 'add' && (isSubgroupIns || c.insertStrategy === 'near-element'))));
    els.rowPerturbMode.classList.toggle('ag-hidden', sm !== 'perturb');
    els.rowDeltaK.classList.toggle('ag-hidden', !(sm === 'add' || sm === 'delete'));
    els.rowInsertStrategy.classList.toggle('ag-hidden', sm !== 'add');
    els.rowDeleteTarget.classList.toggle('ag-hidden', sm !== 'delete');
    els.rowDeleteIndex.classList.toggle('ag-hidden', !(sm === 'delete' && c.deleteTarget === 'index'));
  }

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

function runOptimizerComparison(steps = 100) {
  const tf = window.tf;
  if (!tf || !els.compareResults) return;
  const cfg = state.config;
  const initArr = state.stabilityScenario
    ? state.stabilityScenario.initialElements.map((g) => g.slice())
    : state.elementsJS.map((g) => g.slice());
  const N = initArr.length;

  const rows = [];
  for (const optType of ['adam', 'lbfgs', 'qqn']) {
    const v = tf.variable(tf.tensor2d(initArr));
    const angVar = tf.variable(tf.zeros([N]));
    const opt =
      optType === 'lbfgs'
        ? new OptimizerLbfgs(cfg.lr)
        : optType === 'qqn'
          ? new OptimizerQQN(cfg.lr)
          : new OptimizerAdam(cfg.lr);

    try {
      for (let s = 0; s < steps; s++) {
        const effectiveTau = cfg.annealTau
          ? Math.max(0.004, cfg.tau * Math.pow(0.996, s))
          : cfg.tau;
        const lossFn = () => {
          const G = projectElementsTF(v, cfg.space);
          return computeCompositeLossTF(G, cfg, { rawAngles: angVar, effectiveTau });
        };
        const { value, grads } = opt.computeGradients(lossFn);
        if (value) value.dispose();
        if (cfg.pinIdentity && cfg.space !== 's2-axis' && grads[v.name]) {
          const oldGrad = grads[v.name];
          const maskRows = new Float32Array(N).fill(1);
          maskRows[0] = 0;
          const mask = tf.tensor2d(maskRows, [N, 1]);
          grads[v.name] = oldGrad.mul(mask);
          oldGrad.dispose();
          mask.dispose();
        }
        if (optType === 'qqn') opt.applyGradients(grads, lossFn);
        else opt.applyGradients(grads);
        Object.values(grads).forEach((g) => g.dispose());
        tf.tidy(() => {
          let proj = projectElementsTF(v, cfg.space);
          if (cfg.pinIdentity && cfg.space !== 's2-axis') {
            const idRow = tf.tensor2d([identityElement(cfg.space)]);
            proj = tf.concat([idRow, proj.slice([1, 0], [N - 1, -1])], 0);
          }
          v.assign(proj);
        });
      }
      const proj = tf.tidy(() => projectElementsTF(v, cfg.space));
      const finalEls = proj.arraySync();
      proj.dispose();
      const diag = computeDiagnostics(finalEls, cfg.space);
      const st = computeStationarity(finalEls, cfg);
      const sm = state.stabilityScenario
        ? computeStabilityMetrics(finalEls, state.stabilityScenario, diag)
        : null;
      rows.push({
        opt: optType.toUpperCase(),
        rms: diag.closureRms.toFixed(4),
        disp: sm ? sm.rmsDisplacement.toFixed(3) : '—',
        grad: st.gradNormMax.toExponential(1),
        label: diag.groupCode || diag.groupLabel,
      });
    } finally {
      v.dispose();
      angVar.dispose();
    }
  }

  els.compareResults.classList.remove('ag-hidden');
  els.compareResults.innerHTML =
    `<table><thead><tr><th>Opt (${steps}st)</th><th>RMS</th><th>D</th><th>||∇L||</th><th>Dest</th></tr></thead><tbody>` +
    rows
      .map(
        (r) =>
          `<tr><td>${r.opt}</td><td>${r.rms}</td><td>${r.disp}</td><td>${r.grad}</td><td>${r.label}</td></tr>`
      )
      .join('') +
    `</tbody></table>`;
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
  if (els.trails) bind(els.trails, 'showTrails', (e) => e.checked);
  if (els.coplanar) {
    bind(els.coplanar, 'showCoplanar', (e) => e.checked);
    els.coplanarMin.addEventListener('input', () => {
      state.config.coplanarMinPts = Math.max(4, Math.min(24, parseInt(els.coplanarMin.value, 10) || 4));
      refreshCoplanarFloorStats();
      syncDomFromState();
      renderer.draw(state);
      renderCoplanarFloorUI();
      if (expConfig) expConfig.notifyChange();
    });
    els.coplanarTol.addEventListener('pointerdown', () => {
      state.coplanarSliderDragging = true;
    });
    window.addEventListener('pointerup', () => {
      state.coplanarSliderDragging = false;
    });
    els.coplanarTol.addEventListener('input', () => {
      const u = parseFloat(els.coplanarTol.value);
      state.config.coplanarTol = logSliderToTol(u, state.coplanarStats);
      renderer.draw(state);
      renderCoplanarFloorUI();
      if (expConfig) expConfig.notifyChange();
    });
    if (els.btnCoplanarFloor) {
      els.btnCoplanarFloor.addEventListener('click', () => {
        refreshCoplanarFloorStats();
        const st = state.coplanarStats;
        if (!st) return;
        // Snap just above the empirical floor (1.5x minErr, or 1e-4 if exact zero)
        state.config.coplanarTol = st.rawMin < 1e-5 ? 1e-4 : Math.min(0.5, Math.round(st.minErr * 1.5 * 1e6) / 1e6);
        syncDomFromState();
        renderer.draw(state);
        renderCoplanarFloorUI();
        if (expConfig) expConfig.notifyChange();
      });
    }
    els.view.addEventListener('change', () => {
      refreshCoplanarFloorStats();
      renderer.draw(state);
      renderCoplanarFloorUI();
    });
    if (els.axes) {
      bind(els.axes, 'showAxes', (e) => e.checked);
      bind(els.axisMin, 'axisMinPlanes', (e) => Math.max(2, Math.min(16, parseInt(e.value, 10) || 3)));
      bind(els.axisTol, 'axisTol', (e) => parseFloat(e.value));
    }
  }
  bind(els.showStats, 'showStats', (e) => e.checked);
  bind(els.xw, 'rot4D_xw', (e) => parseFloat(e.value));
  bind(els.yw, 'rot4D_yw', (e) => parseFloat(e.value));
  bind(els.zw, 'rot4D_zw', (e) => parseFloat(e.value));

  // Stability Mode bindings
  if (els.stabMode) {
    bind(els.stabMode, 'stabilityMode', (e) => e.value, true);
    bind(els.baseGroup, 'baseGroup', (e) => e.value, true);
    bind(els.perturbEps, 'perturbEps', (e) => parseFloat(e.value), true);
    bind(els.perturbMode, 'perturbMode', (e) => e.value, true);
    bind(els.deltaK, 'deltaK', (e) => Math.max(1, Math.min(48, parseInt(e.value, 10) || 1)), true);
    bind(els.insertStrategy, 'insertStrategy', (e) => e.value, true);
    bind(els.deleteTarget, 'deleteTarget', (e) => e.value, true);
    bind(els.deleteIndex, 'deleteIndex', (e) => Math.max(0, parseInt(e.value, 10) || 0), true);

    // Refresh stationarity badge whenever loss weights change
    for (const el of [els.wClose, els.wIso, els.wRep, els.wEnt, els.wInv, els.tau]) {
      el.addEventListener('change', () => updateStationarityBadge());
    }

    els.btnZeroPenalties.addEventListener('click', () => {
      state.config.wIso = 0;
      state.config.wRep = 0;
      state.config.wEnt = 0;
      syncDomFromState();
      updateStationarityBadge();
      if (expConfig) expConfig.notifyChange();
    });

    els.btnCompareOpts.addEventListener('click', () => {
      runOptimizerComparison();
    });
  }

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
