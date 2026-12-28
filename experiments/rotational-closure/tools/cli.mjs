#!/usr/bin/env node
/**
 * Almost-Group Lab (rotational-closure) — Headless CLI for simulation,
 * parameter sweeps, automated discovery, and recipe verification.
 *
 * Uses the exact same TensorFlow.js 4.15.0 loss/group/optimizer modules as
 * index.html on the CPU backend, and speaks canonical cognotik-math-config/v1
 * envelopes and #hash share URLs via Math/scripts/lib/experiment-cli-kit.mjs.
 *
 * Usage:
 *   node tools/cli.mjs run --preset tetrahedral-12 --steps 200
 *   node tools/cli.mjs run --config "../../index.html?autoplay=1#n=13&wi=1" --steps 150
 *   node tools/cli.mjs sweep --space so3 --ns 12,13,20 --wiso 0,0.5,1.0 --steps 140
 *   node tools/cli.mjs discover --steps 160 [--out results/discover]
 *   node tools/cli.mjs verify [--recipes docs/education/recipes.json]
 */

import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import vm from 'node:vm';

import {
  CONFIG_SCHEMA_URI,
  RECIPES_SCHEMA_URI,
  buildConfigEnvelope,
  buildShareUrl,
  loadConfigInput,
  loadRecipesFile,
  writeRecipesFile,
} from '../../../scripts/lib/experiment-cli-kit.mjs';
import { CONFIG_SCHEMA, PRESETS } from '../js/config.js';
import { computeDiagnostics } from '../js/diagnostics.js';
import {
  analyticalSubgroup,
  applyTangentsJS,
  createRng,
  identityElement,
  initializeElements,
  projectElementsTF,
  samplePerturbationTangents,
  subgroupSpace,
} from '../js/groups.js';
import { computeCompositeLossTF, resolveAxisAnglesTF } from '../js/loss.js';
import {
  buildStabilityScenario,
  classifyConvergence,
  computeStabilityMetrics,
  computeStationarity,
} from '../js/stability.js';
import { OptimizerAdam } from '../js/optimizer-adam.js';
import { OptimizerLbfgs } from '../js/optimizer-lbfgs.js';
import { OptimizerQQN } from '../js/optimizer-qqn.js';

const EXP_SLUG = 'rotational-closure';
const EXP_ROOT = path.resolve(import.meta.dirname, '..');
const MATH_ROOT = path.resolve(EXP_ROOT, '..', '..');

// ── TensorFlow.js Loader (Pure Node CPU backend, matches browser 4.15.0) ────

let tfReadyPromise = null;

async function ensureTf() {
  if (globalThis.tf) return globalThis.tf;
  if (!tfReadyPromise) {
    tfReadyPromise = (async () => {
      const localTfPath = path.join(MATH_ROOT, 'experiments', 'mesh', 'js', 'tf.min.js');
      if (existsSync(localTfPath)) {
        globalThis.require = createRequire(import.meta.url);
        const origLog = console.log;
        const origWarn = console.warn;
        // Silence the one-time tfjs-node suggestion banner
        console.log = (...args) => {
          const msg = String(args[0] ?? '');
          if (msg.includes('running TensorFlow.js in Node.js') || msg.includes('====')) return;
          origLog(...args);
        };
        console.warn = (...args) => {
          const msg = String(args[0] ?? '');
          if (msg.includes('Platform node has already been set')) return;
          origWarn(...args);
        };
        try {
          vm.runInThisContext(readFileSync(localTfPath, 'utf8'));
          await globalThis.tf.setBackend('cpu');
          await globalThis.tf.ready();
        } finally {
          console.log = origLog;
          console.warn = origWarn;
        }
        return globalThis.tf;
      }
      throw new Error(`Could not locate bundled TensorFlow.js at ${localTfPath}`);
    })();
  }
  return tfReadyPromise;
}

// ── Schema & Config Helpers ─────────────────────────────────────────────────

function defaultConfig() {
  const out = {};
  for (const [k, def] of Object.entries(CONFIG_SCHEMA)) {
    out[k] = typeof def.default === 'object' ? { ...def.default } : def.default;
  }
  return out;
}

const ALIAS_TO_PROP = (() => {
  const map = new Map();
  for (const [prop, def] of Object.entries(CONFIG_SCHEMA)) {
    map.set(prop, prop);
    if (def.urlKey) map.set(def.urlKey, prop);
  }
  return map;
})();

function coerceField(def, raw) {
  if (raw === undefined || raw === null) {
    return typeof def.default === 'object' ? { ...def.default } : def.default;
  }
  switch (def.type) {
    case 'int': {
      const n = typeof raw === 'number' ? Math.round(raw) : Number.parseInt(String(raw), 10);
      if (!Number.isFinite(n)) return def.default;
      let out = n;
      if (typeof def.min === 'number') out = Math.max(def.min, out);
      if (typeof def.max === 'number') out = Math.min(def.max, out);
      return out;
    }
    case 'float': {
      const n = typeof raw === 'number' ? raw : Number.parseFloat(String(raw));
      if (!Number.isFinite(n)) return def.default;
      let out = n;
      if (typeof def.min === 'number') out = Math.max(def.min, out);
      if (typeof def.max === 'number') out = Math.min(def.max, out);
      if (typeof def.precision === 'number') {
        const p = 10 ** def.precision;
        out = Math.round(out * p) / p;
      }
      return out;
    }
    case 'bool': {
      if (typeof raw === 'boolean') return raw;
      const s = String(raw).trim().toLowerCase();
      if (s === '1' || s === 'true' || s === 'yes' || s === 'on') return true;
      if (s === '0' || s === 'false' || s === 'no' || s === 'off') return false;
      return Boolean(def.default);
    }
    case 'enum': {
      const s = String(raw);
      return Array.isArray(def.options) && def.options.includes(s) ? s : def.default;
    }
    case 'json': {
      if (typeof raw === 'string') {
        try {
          return JSON.parse(raw);
        } catch {
          return { ...def.default };
        }
      }
      return typeof raw === 'object' ? { ...raw } : { ...def.default };
    }
    default:
      return String(raw);
  }
}

function resolveConfig({ preset, rawParams = {} } = {}) {
  const base = defaultConfig();
  if (preset && PRESETS[preset]) {
    for (const [k, v] of Object.entries(PRESETS[preset].params)) {
      if (CONFIG_SCHEMA[k]) base[k] = coerceField(CONFIG_SCHEMA[k], v);
    }
  }
  for (const [k, v] of Object.entries(rawParams)) {
    const prop = ALIAS_TO_PROP.get(k);
    if (!prop) continue;
    base[prop] = coerceField(CONFIG_SCHEMA[prop], v);
  }
  return base;
}

function diffFromDefaults(cfg, { useUrlKeys = false } = {}) {
  const defaults = defaultConfig();
  const diff = {};
  for (const [prop, def] of Object.entries(CONFIG_SCHEMA)) {
    if (def.category === 'camera') continue;
    const val = coerceField(def, cfg[prop]);
    if (val !== defaults[prop]) {
      diff[useUrlKeys && def.urlKey ? def.urlKey : prop] = val;
    }
  }
  return diff;
}

function buildCanonicalShareUrl(cfg, { baseHref = '../../index.html', autoplay = true, warmup, hud } = {}) {
  const urlParams = diffFromDefaults(cfg, { useUrlKeys: true });
  return buildShareUrl({
    baseHref,
    params: urlParams,
    autoplay,
    warmup,
    hud,
  });
}

// ── Core Simulation Engine ──────────────────────────────────────────────────

function createOptimizer(cfg) {
  const type = cfg.batchSize > 0 ? 'adam' : cfg.optimizer;
  if (type === 'lbfgs') return new OptimizerLbfgs(cfg.lr);
  if (type === 'qqn') return new OptimizerQQN(cfg.lr);
  return new OptimizerAdam(cfg.lr);
}

export async function runSimulation(
  rawConfig,
  { steps = 160, recordEvery = 20, initialElements = null, scenario = null, computeGrad = false } = {}
) {
  const tf = await ensureTf();
  const cfg = resolveConfig({ rawParams: rawConfig });

  let activeScenario = scenario;
  if (!activeScenario && !initialElements && cfg.stabilityMode && cfg.stabilityMode !== 'off') {
    activeScenario = buildStabilityScenario({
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
    cfg.space = activeScenario.space;
    cfg.n = activeScenario.elements.length;
    if (activeScenario.forceUnpinIdentity) cfg.pinIdentity = false;
  }

  const initArr = initialElements
    ? initialElements.map((g) => g.slice())
    : activeScenario
      ? activeScenario.elements.map((g) => g.slice())
      : initializeElements(cfg.space, cfg.n, cfg.initMode, cfg.seed, cfg.pinIdentity);
  const N = initArr.length;
  cfg.n = N;

  const elementsVar = tf.variable(tf.tensor2d(initArr));
  const rawAnglesVar = tf.variable(tf.zeros([N]));
  const optimizer = createOptimizer(cfg);
  const batchRng = createRng((cfg.seed ^ 0x9e3779b9) >>> 0);

  const readElements = () => {
    const projected = tf.tidy(() => projectElementsTF(elementsVar, cfg.space));
    const arr = projected.arraySync();
    projected.dispose();
    let angles = null;
    if (cfg.space === 's2-axis') {
      const a = tf.tidy(() => resolveAxisAnglesTF(cfg, N, rawAnglesVar));
      angles = a.arraySync();
      a.dispose();
    }
    return { elements: arr, axisAngles: angles };
  };

  const t0 = performance.now();
  const initialState = readElements();
  const initialDiag = computeDiagnostics(initialState.elements, cfg.space, {
    axisAngles: initialState.axisAngles,
  });

  const timeseries = [
    {
      step: 0,
      closureRms: round6(initialDiag.closureRms),
      minSep: round6(initialDiag.minSep),
      covRank: initialDiag.covRank,
      latinDefect: round6(initialDiag.latinDefect),
      assocDefect: round6(initialDiag.assocDefect),
      entropy: round6(initialDiag.entropy),
    },
  ];

  let finalLoss = NaN;

  try {
    for (let step = 0; step < steps; step++) {
      const effectiveTau = cfg.annealTau
        ? Math.max(0.004, cfg.tau * Math.pow(0.996, step))
        : cfg.tau;

      let batchIndices = null;
      if (cfg.batchSize > 0 && cfg.batchSize < N) {
        const picked = new Set();
        while (picked.size < cfg.batchSize) {
          picked.add(Math.floor(batchRng() * N));
        }
        batchIndices = tf.tensor1d(Array.from(picked), 'int32');
      }

      const lossFn = () => {
        const G = projectElementsTF(elementsVar, cfg.space);
        return computeCompositeLossTF(G, cfg, {
          batchIndices,
          rawAngles: rawAnglesVar,
          effectiveTau,
        });
      };

      const { value, grads } = optimizer.computeGradients(lossFn);
      if (value) {
        finalLoss = Number(value.dataSync()[0]);
        value.dispose();
      }

      if (cfg.pinIdentity && cfg.space !== 's2-axis') {
        const varName = elementsVar.name;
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
        optimizer.applyGradients(grads, lossFn);
      } else {
        optimizer.applyGradients(grads);
      }

      Object.values(grads).forEach((g) => g.dispose());
      if (batchIndices) batchIndices.dispose();

      tf.tidy(() => {
        let proj = projectElementsTF(elementsVar, cfg.space);
        if (cfg.pinIdentity && cfg.space !== 's2-axis') {
          const idRow = tf.tensor2d([identityElement(cfg.space)]);
          const rest = proj.slice([1, 0], [N - 1, -1]);
          proj = tf.concat([idRow, rest], 0);
        }
        elementsVar.assign(proj);
      });

      if (recordEvery > 0 && (step + 1) % recordEvery === 0 && step + 1 < steps) {
        const st = readElements();
        const d = computeDiagnostics(st.elements, cfg.space, { axisAngles: st.axisAngles });
        timeseries.push({
          step: step + 1,
          closureRms: round6(d.closureRms),
          minSep: round6(d.minSep),
          covRank: d.covRank,
          latinDefect: round6(d.latinDefect),
          assocDefect: round6(d.assocDefect),
          entropy: round6(d.entropy),
        });
      }
    }

    const finalState = readElements();
    const finalDiag = computeDiagnostics(finalState.elements, cfg.space, {
      axisAngles: finalState.axisAngles,
    });
    const elapsedMs = Math.round(performance.now() - t0);

    let stability = null;
    if (activeScenario) {
      const sm = computeStabilityMetrics(finalState.elements, activeScenario, finalDiag);
      stability = {
        rmsDisplacement: round6(sm.rmsDisplacement),
        nearRmsDisplacement: round6(sm.nearRmsDisplacement),
        farRmsDisplacement: round6(sm.farRmsDisplacement),
        localizationRatio: round6(sm.localizationRatio),
        neighborhoodRetention: round6(sm.neighborhoodRetention),
        responseClass: sm.responseClass,
      };
    }

    let stationarity = null;
    if (computeGrad || activeScenario) {
      const st = computeStationarity(finalState.elements, cfg);
      stationarity = {
        gradNormRms: round6(st.gradNormRms),
        gradNormMax: round6(st.gradNormMax),
        isStationary: st.isStationary,
      };
    }

    timeseries.push({
      step: steps,
      closureRms: round6(finalDiag.closureRms),
      minSep: round6(finalDiag.minSep),
      covRank: finalDiag.covRank,
      latinDefect: round6(finalDiag.latinDefect),
      assocDefect: round6(finalDiag.assocDefect),
      entropy: round6(finalDiag.entropy),
    });

    const metrics = {
      steps,
      initialClosureRms: round6(initialDiag.closureRms),
      closureRms: round6(finalDiag.closureRms),
      minSep: round6(finalDiag.minSep),
      covRank: finalDiag.covRank,
      dim: finalDiag.eigenvalues.length,
      eigenvalues: finalDiag.eigenvalues.map(round6),
      latinDefect: round6(finalDiag.latinDefect),
      assocDefect: round6(finalDiag.assocDefect),
      idDefect: round6(finalDiag.idDefect),
      invDefect: round6(finalDiag.invDefect),
      entropy: round6(finalDiag.entropy),
      finalLoss: round6(finalLoss),
      groupLabel: finalDiag.groupLabel,
      groupCode: finalDiag.groupCode,
      orderCounts: finalDiag.orderCounts,
      elapsedMs,
      ...(stability ? { stability } : {}),
      ...(stationarity ? { stationarity } : {}),
    };

    return {
      config: cfg,
      elements: finalState.elements,
      envelope: buildConfigEnvelope({
        experiment: EXP_SLUG,
        version: 1,
        params: diffFromDefaults(cfg, { useUrlKeys: false }),
      }),
      url: buildCanonicalShareUrl(cfg, { autoplay: true, warmup: steps }),
      metrics,
      timeseries,
    };
  } finally {
    elementsVar.dispose();
    rawAnglesVar.dispose();
  }
}

function round6(x) {
  return Number.isFinite(x) ? Math.round(x * 1e6) / 1e6 : x;
}

// ── CLI Argument Parser ─────────────────────────────────────────────────────

function parseArgs(argv) {
  const [cmd = 'help', ...rest] = argv;
  const flags = {};
  const positional = [];
  for (let i = 0; i < rest.length; i++) {
    const tok = rest[i];
    if (tok.startsWith('--')) {
      const eq = tok.indexOf('=');
      if (eq !== -1) {
        flags[tok.slice(2, eq)] = tok.slice(eq + 1);
      } else {
        const key = tok.slice(2);
        const next = rest[i + 1];
        if (next !== undefined && !next.startsWith('--')) {
          flags[key] = next;
          i++;
        } else {
          flags[key] = true;
        }
      }
    } else {
      positional.push(tok);
    }
  }
  return { cmd, flags, positional };
}

function parseCsvNumbers(str, fallback) {
  if (!str) return fallback;
  return String(str)
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n));
}

// ── Subcommands ─────────────────────────────────────────────────────────────

async function cmdRun(flags) {
  let preset = flags.preset || undefined;
  let rawParams = {};
  let steps = flags.steps ? Number(flags.steps) : 160;

  if (flags.config) {
    const loaded = loadConfigInput(flags.config);
    if (loaded.preset && !preset) preset = loaded.preset;
    rawParams = { ...loaded.params };
    if (!flags.steps && loaded.launchFlags?.warmup > 0) {
      steps = loaded.launchFlags.warmup;
    }
  }

  // CLI overrides
  const overrideMap = {
    space: 'space',
    n: 'n',
    seed: 'seed',
    init: 'initMode',
    wiso: 'wIso',
    wrep: 'wRep',
    went: 'wEnt',
    wclose: 'wClose',
    tau: 'tau',
    lr: 'lr',
    opt: 'optimizer',
    batch: 'batchSize',
    view: 'viewMode',
    color: 'colorMode',
  };
  for (const [flagKey, schemaKey] of Object.entries(overrideMap)) {
    if (flags[flagKey] !== undefined) rawParams[schemaKey] = flags[flagKey];
  }

  const cfg = resolveConfig({ preset, rawParams });
  const result = await runSimulation(cfg, { steps });

  if (flags.out) {
    const outDir = path.resolve(flags.out);
    mkdirSync(outDir, { recursive: true });
    writeFileSync(
      path.join(outDir, 'summary.json'),
      JSON.stringify({ envelope: result.envelope, url: result.url, metrics: result.metrics }, null, 2) + '\n',
      'utf8'
    );
    writeFileSync(
      path.join(outDir, 'timeseries.jsonl'),
      result.timeseries.map((r) => JSON.stringify(r)).join('\n') + '\n',
      'utf8'
    );
  }

  if (flags.json) {
    console.log(JSON.stringify({ envelope: result.envelope, url: result.url, metrics: result.metrics }, null, 2));
    return;
  }

  const m = result.metrics;
  console.log(`=== Almost-Group Lab Run (${cfg.space}, N=${cfg.n}, seed=${cfg.seed}, steps=${steps}) ===`);
  console.log(`  Label       : ${m.groupLabel}`);
  console.log(`  Closure RMS : ${m.initialClosureRms.toFixed(4)} -> ${m.closureRms.toFixed(6)}`);
  console.log(`  Min Sep δ   : ${m.minSep.toFixed(4)}`);
  console.log(`  Cov Rank    : ${m.covRank}/${m.dim}  (eigs: [${m.eigenvalues.map((v) => v.toFixed(3)).join(', ')}])`);
  console.log(`  Latin Δ     : ${(m.latinDefect * 100).toFixed(1)}%   Assoc Δ: ${(m.assocDefect * 100).toFixed(1)}%   Inv Def: ${m.invDefect.toFixed(4)}`);
  console.log(`  Entropy H   : ${m.entropy.toFixed(4)}   Time: ${m.elapsedMs} ms`);
  console.log(`  Share URL   : ${result.url}`);
}

async function cmdSweep(flags) {
  let runs = [];
  const defaultSteps = flags.steps ? Number(flags.steps) : 140;

  if (flags.grid) {
    const grid = JSON.parse(readFileSync(path.resolve(flags.grid), 'utf8'));
    runs = Array.isArray(grid) ? grid : grid.runs || [];
  } else {
    const space = flags.space || 'so3';
    const ns = parseCsvNumbers(flags.ns, [12, 13, 20]);
    const wisos = parseCsvNumbers(flags.wiso, [0.0, 0.5, 1.0]);
    const seeds = parseCsvNumbers(flags.seeds, [42]);
    for (const n of ns) {
      for (const wIso of wisos) {
        for (const seed of seeds) {
          runs.push({ space, n, wIso, seed, steps: defaultSteps });
        }
      }
    }
  }

  console.log(`=== Almost-Group Lab Sweep (${runs.length} runs) ===`);
  console.log('space     |   N | wIso | seed | steps | closeRMS | minSep | rank | Latin% | Assoc% | Label');
  console.log('----------+-----+------+------+-------+----------+--------+------+--------+--------+------------------------------');

  const rows = [];
  for (const spec of runs) {
    const steps = spec.steps ?? defaultSteps;
    const res = await runSimulation(spec, { steps, recordEvery: 0 });
    const m = res.metrics;
    rows.push({ params: spec, metrics: m, url: res.url });
    console.log(
      `${String(res.config.space).padEnd(9)} | ${String(res.config.n).padStart(3)} | ${res.config.wIso.toFixed(2).padStart(4)} | ${String(res.config.seed).padStart(4)} | ${String(steps).padStart(5)} | ${m.closureRms.toFixed(6)} | ${m.minSep.toFixed(4)} | ${m.covRank}/${m.dim}  | ${(m.latinDefect * 100).toFixed(1).padStart(5)}% | ${(m.assocDefect * 100).toFixed(1).padStart(5)}% | ${m.groupLabel}`
    );
  }

  if (flags.out) {
    const outDir = path.resolve(flags.out);
    mkdirSync(outDir, { recursive: true });
    writeFileSync(
      path.join(outDir, 'results.jsonl'),
      rows.map((r) => JSON.stringify(r)).join('\n') + '\n',
      'utf8'
    );
    const header = 'space,n,wIso,seed,steps,closureRms,minSep,covRank,latinDefect,assocDefect,entropy,groupLabel';
    const csvLines = rows.map((r) => {
      const p = r.params;
      const m = r.metrics;
      return [
        p.space ?? 'so3',
        p.n ?? 12,
        p.wIso ?? 0.5,
        p.seed ?? 42,
        m.steps,
        m.closureRms,
        m.minSep,
        m.covRank,
        m.latinDefect,
        m.assocDefect,
        m.entropy,
        `"${String(m.groupLabel).replace(/"/g, '""')}"`,
      ].join(',');
    });
    writeFileSync(path.join(outDir, 'results.csv'), [header, ...csvLines].join('\n') + '\n', 'utf8');
    console.log(`\nWrote ${rows.length} sweep rows to ${outDir}`);
  }
}

async function cmdDiscover(flags) {
  const stepOverride = flags.steps ? Number(flags.steps) : null;
  const candidates = [
    {
      id: 'R1-tetrahedral-12',
      phenomenonId: 'P1',
      title: 'Chiral Tetrahedral Self-Assembly (T, N=12)',
      regime: 'exact-3d-subgroup',
      steps: stepOverride ?? 250,
      params: {
        space: 'so3',
        n: 12,
        seed: 1,
        initMode: 'random-uniform',
        wIso: 1.0,
        wRep: 0.04,
        tau: 0.05,
        lr: 0.03,
        viewMode: 'orbit-s2',
        colorMode: 'defect',
      },
      summary: '12 Haar-random SO(3) rotations snap into the exact chiral tetrahedral group T (rank 4/4, closure RMS = 0, minSep = 0.866, Latin Δ = 0%, Assoc Δ = 0%).',
    },
    {
      id: 'R2-octahedral-24',
      phenomenonId: 'P2',
      title: 'Octahedral Symmetry Lock (O, N=24)',
      regime: 'exact-3d-subgroup',
      steps: stepOverride ?? 160,
      params: {
        space: 'so3',
        n: 24,
        seed: 24,
        initMode: 'perturbed-subgroup',
        wIso: 0.6,
        wRep: 0.01,
        tau: 0.12,
        lr: 0.015,
        viewMode: 'orbit-s2',
        colorMode: 'order',
      },
      summary: '24 perturbed rotations in SO(3) lock into the exact octahedral group O (minSep = 0.707 = √2/2, closure RMS < 1e-4, Latin Δ = 0%, Assoc Δ = 0%).',
    },
    {
      id: 'R3-forbidden-13-frustrated',
      phenomenonId: 'P3',
      title: 'Forbidden N=13 Interstitial Almost-Group',
      regime: 'frustrated-almost-group',
      preset: 'forbidden-13',
      steps: stepOverride ?? 250,
      params: {
        space: 'so3',
        n: 13,
        seed: 13,
        initMode: 'random-uniform',
        wIso: 1.0,
        wRep: 0.05,
        tau: 0.05,
        lr: 0.03,
        viewMode: 'axis-angle',
        colorMode: 'defect',
        statsTab: 'defect-matrix',
      },
      summary: 'No 3D rotation group of order 13 exists; the isotropy guard traps a strained rank-4 almost-group with persistent closure defect (RMS ≈ 0.094) and broken Latin-square bijectivity.',
    },
    {
      id: 'R4-forbidden-13-collapse',
      phenomenonId: 'P4',
      title: '1D Cyclic Escape Hatch (N=13 → C₁₃)',
      regime: 'axial-collapse-transition',
      steps: stepOverride ?? 120,
      params: {
        space: 'so3',
        n: 13,
        seed: 13,
        initMode: 'great-circle',
        wIso: 0.0,
        wRep: 0.02,
        tau: 0.05,
        lr: 0.03,
        viewMode: 'axis-angle',
        colorMode: 'defect',
        statsTab: 'pareto',
      },
      summary: 'Dropping the isotropy guard (wIso = 0) at N=13 lets the cloud lock onto a 1D great-circle subgroup C₁₃ with exact closure (RMS < 1e-3, Latin Δ = 0%, Assoc Δ = 0%).',
    },
    {
      id: 'R5-cell-24-4d',
      phenomenonId: 'P5',
      title: '4D Regular 24-Cell Emergence (S³, 2T)',
      regime: 'exact-4d-polytope',
      steps: stepOverride ?? 140,
      params: {
        space: 's3',
        n: 24,
        seed: 24,
        initMode: 'perturbed-subgroup',
        pinIdentity: false,
        wIso: 0.6,
        wRep: 0.04,
        tau: 0.12,
        lr: 0.025,
        viewMode: 'stereo-4d',
        colorMode: 'order',
      },
      summary: '24 unit quaternions in S³ assemble into the binary tetrahedral group 2T — the exact vertices of the regular 4D 24-cell (minSep = 1.000, RMS < 2e-4, Latin Δ = 0%).',
    },
    {
      id: 'R6-halfturn-cuboctahedron',
      phenomenonId: 'P6',
      title: 'Half-Turn Cuboctahedron (S², A₃ Root System)',
      regime: 'exact-spherical-quandle',
      preset: 'halfturn-12',
      steps: stepOverride ?? 180,
      params: {
        space: 's2-axis',
        n: 12,
        seed: 12,
        initMode: 'fibonacci',
        pinIdentity: false,
        axisAngleMode: 'pi',
        wIso: 0.5,
        wRep: 0.05,
        tau: 0.05,
        lr: 0.03,
        viewMode: 'direct-s2',
        colorMode: 'defect',
      },
      summary: '12 points on S² invariant under 180° rotations around every vertex snap into the cuboctahedron (A₃ root system, minSep = 1.000, RMS < 1e-4, Latin Δ = 0%).',
    },
  ];

  console.log(`=== Almost-Group Lab Discovery (${candidates.length} canonical regimes) ===`);
  const recipes = [];

  for (const c of candidates) {
    const res = await runSimulation(c.params, { steps: c.steps, recordEvery: 0 });
    const m = res.metrics;
    const diffParams = diffFromDefaults(res.config, { useUrlKeys: false });
    const url = buildCanonicalShareUrl(res.config, {
      baseHref: '../../index.html',
      autoplay: true,
      warmup: c.steps,
    });
    const entry = {
      id: c.id,
      phenomenonId: c.phenomenonId,
      title: c.title,
      regime: c.regime,
      ...(c.preset ? { preset: c.preset } : {}),
      envelope: buildConfigEnvelope({
        experiment: EXP_SLUG,
        version: 1,
        name: c.title,
        params: diffParams,
      }),
      launchFlags: { autoplay: true, warmup: c.steps, seed: res.config.seed },
      url,
      metrics: {
        steps: m.steps,
        initialClosureRms: m.initialClosureRms,
        closureRms: m.closureRms,
        minSep: m.minSep,
        covRank: m.covRank,
        dim: m.dim,
        latinDefect: m.latinDefect,
        assocDefect: m.assocDefect,
        invDefect: m.invDefect,
        entropy: m.entropy,
        groupLabel: m.groupLabel,
      },
      summary: c.summary,
    };
    recipes.push(entry);
    console.log(
      `  [${c.phenomenonId}] ${c.id.padEnd(32)} RMS=${m.closureRms.toFixed(5)}  sep=${m.minSep.toFixed(3)}  rank=${m.covRank}/${m.dim}  Latin=${(m.latinDefect * 100).toFixed(0)}%  Assoc=${(m.assocDefect * 100).toFixed(0)}%  "${m.groupLabel}"`
    );
  }

  const catalog = {
    $schema: RECIPES_SCHEMA_URI,
    experiment: EXP_SLUG,
    recipes,
  };

  if (flags.out) {
    const outPath = flags.out.endsWith('.json')
      ? path.resolve(flags.out)
      : path.join(path.resolve(flags.out), 'recipes.json');
    writeRecipesFile(outPath, catalog);
    console.log(`\nWrote candidate recipes to ${outPath}`);
  }
}

async function cmdVerify(flags) {
  const recipesPath = path.resolve(
    EXP_ROOT,
    typeof flags.recipes === 'string' ? flags.recipes : 'docs/education/recipes.json'
  );
  const catalog = loadRecipesFile(recipesPath);
  assert.equal(catalog.$schema, RECIPES_SCHEMA_URI, `Unexpected $schema: ${catalog.$schema}`);
  assert.equal(catalog.experiment, EXP_SLUG, `Unexpected experiment: ${catalog.experiment}`);
  assert.ok(catalog.recipes.length >= 4, `Expected at least 4 recipes, got ${catalog.recipes.length}`);

  console.log(`=== Verifying ${catalog.recipes.length} recipes from ${path.relative(EXP_ROOT, recipesPath)} ===`);

  for (const recipe of catalog.recipes) {
    assert.equal(recipe.envelope?.$schema, CONFIG_SCHEMA_URI, `${recipe.id}: invalid envelope $schema`);
    assert.equal(recipe.envelope?.experiment, EXP_SLUG, `${recipe.id}: invalid envelope experiment`);
    assert.ok(recipe.url && recipe.url.includes('index.html'), `${recipe.id}: missing relative url`);

    // 1. Verify envelope <-> URL config round-trip parity
    const cfgFromEnv = resolveConfig({ rawParams: recipe.envelope.params });
    const parsedUrl = loadConfigInput(recipe.url);
    const cfgFromUrl = resolveConfig({ preset: parsedUrl.preset, rawParams: parsedUrl.params });
    for (const [k, def] of Object.entries(CONFIG_SCHEMA)) {
      if (def.category === 'camera') continue;
      assert.deepEqual(
        cfgFromUrl[k],
        cfgFromEnv[k],
        `${recipe.id}: URL vs envelope mismatch on "${k}": ${cfgFromUrl[k]} !== ${cfgFromEnv[k]}`
      );
    }

    // 2. Run simulation and check determinism + invariants
    const steps = flags.steps ? Number(flags.steps) : recipe.launchFlags?.warmup || recipe.metrics?.steps || 160;
    const run1 = await runSimulation(cfgFromEnv, { steps, recordEvery: 0 });
    const run2 = await runSimulation(cfgFromUrl, { steps, recordEvery: 0 });

    const m1 = run1.metrics;
    const m2 = run2.metrics;

    assert.ok(Number.isFinite(m1.closureRms), `${recipe.id}: closureRms must be finite`);
    assert.ok(m1.minSep > 0.05, `${recipe.id}: collapsed (minSep=${m1.minSep})`);
    assert.equal(m1.closureRms, m2.closureRms, `${recipe.id}: non-deterministic closureRms`);
    assert.equal(m1.minSep, m2.minSep, `${recipe.id}: non-deterministic minSep`);
    assert.equal(m1.covRank, m2.covRank, `${recipe.id}: non-deterministic covRank`);
    assert.equal(m1.latinDefect, m2.latinDefect, `${recipe.id}: non-deterministic latinDefect`);
    assert.equal(m1.assocDefect, m2.assocDefect, `${recipe.id}: non-deterministic assocDefect`);

    // 3. Check stored metrics match live run within tight tolerance (when using recipe's own step count)
    if (!flags.steps && recipe.metrics?.closureRms !== undefined) {
      assert.ok(
        Math.abs(m1.closureRms - recipe.metrics.closureRms) < 1e-4,
        `${recipe.id}: closureRms drift (${m1.closureRms} vs stored ${recipe.metrics.closureRms})`
      );
      assert.equal(
        m1.covRank,
        recipe.metrics.covRank,
        `${recipe.id}: covRank drift (${m1.covRank} vs stored ${recipe.metrics.covRank})`
      );
    }

    // 4. Regime-specific structural assertions
    if (recipe.regime === 'exact-3d-subgroup' || recipe.regime === 'exact-4d-polytope') {
      assert.ok(m1.closureRms < 0.02, `${recipe.id}: expected near-exact closure, got ${m1.closureRms}`);
      assert.equal(m1.covRank, 4, `${recipe.id}: expected full rank 4, got ${m1.covRank}`);
    } else if (recipe.regime === 'frustrated-almost-group' || recipe.regime === 'frustrated-polyhedral-boundary') {
      assert.ok(m1.closureRms > 0.02, `${recipe.id}: expected frustrated non-zero closureRms, got ${m1.closureRms}`);
      assert.equal(m1.covRank, 4, `${recipe.id}: expected full 3D rank 4, got ${m1.covRank}`);
    } else if (recipe.regime === 'axial-collapse-transition') {
      assert.ok(m1.covRank <= 2, `${recipe.id}: expected 1D cyclic collapse rank <= 2, got ${m1.covRank}`);
      assert.ok(m1.closureRms < 0.01, `${recipe.id}: expected exact 1D cyclic closure, got ${m1.closureRms}`);
    } else if (recipe.regime === 'exact-spherical-quandle') {
      assert.ok(m1.closureRms < 0.02, `${recipe.id}: expected exact cuboctahedron closure, got ${m1.closureRms}`);
      assert.equal(m1.covRank, 3, `${recipe.id}: expected full S^2 rank 3, got ${m1.covRank}`);
    }

    console.log(
      `  [PASS] ${recipe.id.padEnd(32)} RMS=${m1.closureRms.toFixed(5)}  sep=${m1.minSep.toFixed(3)}  rank=${m1.covRank}/${m1.dim}  Latin=${(m1.latinDefect * 100).toFixed(0)}%  Assoc=${(m1.assocDefect * 100).toFixed(0)}%  "${m1.groupLabel}"`
    );
  }

  console.log(`ALL ${catalog.recipes.length} RECIPES VERIFIED (round-trip, determinism, invariants)!`);
}

function parseCsvStrings(str, fallback) {
  if (!str) return fallback;
  return String(str)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function quantile(sorted, q) {
  if (sorted.length === 0) return NaN;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

/**
 * Stationarity Control: verify exact groups are stationary points of the full objective,
 * not merely zero-closure points (notes.md §6).
 */
async function cmdStationarity(flags) {
  await ensureTf();
  const groups = parseCsvStrings(flags.groups, ['C_12', 'D_6', 'T', 'O']);
  const wisos = parseCsvNumbers(flags.wiso, [0.0, 0.5]);
  const wreps = parseCsvNumbers(flags.wrep, [0.0, 0.04]);
  const taus = parseCsvNumbers(flags.tau, [0.05]);
  const driftSteps = flags['drift-steps'] ? Number(flags['drift-steps']) : 50;
  const opt = flags.opt || 'adam';
  const lr = flags.lr ? Number(flags.lr) : 0.02;

  console.log(`=== Stationarity Control (${groups.join(', ')}) ===`);
  console.log('group     | wIso |  wRep |   tau | closeRMS | ||∇L||_max | drift50  | status');
  console.log('----------+------+-------+-------+----------+------------+----------+----------------------------');

  const rows = [];
  for (const group of groups) {
    const space = subgroupSpace(group);
    const els = analyticalSubgroup(group);
    const diag = computeDiagnostics(els, space);
    for (const wIso of wisos) {
      for (const wRep of wreps) {
        for (const tau of taus) {
          const cfg = resolveConfig({
            rawParams: {
              space,
              n: els.length,
              wIso,
              wRep,
              tau,
              annealTau: false,
              pinIdentity: false,
              optimizer: opt,
              lr,
            },
          });
          const st = computeStationarity(els, cfg);
          const scenario = buildStabilityScenario({
            baseGroup: group,
            space,
            mode: 'perturb',
            epsilon: 0,
            seed: 1,
          });
          const driftRun = await runSimulation(cfg, {
            steps: driftSteps,
            recordEvery: 0,
            initialElements: els,
            scenario,
          });
          const drift = driftRun.metrics.stability.rmsDisplacement;
          const ok = st.isStationary && drift < 5e-3;
          const status = ok ? 'STATIONARY' : `NON-STATIONARY (${st.incompatibilityReason || 'drifted'})`;
          rows.push({
            group,
            space,
            n: els.length,
            wIso,
            wRep,
            tau,
            closureRms: round6(diag.closureRms),
            gradNormMax: round6(st.gradNormMax),
            gradNormRms: round6(st.gradNormRms),
            drift,
            isStationary: ok,
            reason: st.incompatibilityReason,
          });
          console.log(
            `${group.padEnd(9)} | ${wIso.toFixed(2).padStart(4)} | ${wRep.toFixed(3).padStart(5)} | ${tau.toFixed(3).padStart(5)} | ${diag.closureRms.toFixed(6)} | ${st.gradNormMax.toExponential(2).padStart(10)} | ${drift.toFixed(6)} | ${status}`
          );
        }
      }
    }
  }

  if (flags.out) {
    const outDir = path.resolve(flags.out);
    mkdirSync(outDir, { recursive: true });
    writeFileSync(
      path.join(outDir, 'stationarity.jsonl'),
      rows.map((r) => JSON.stringify(r)).join('\n') + '\n',
      'utf8'
    );
    console.log(`\nWrote ${rows.length} stationarity rows to ${outDir}`);
  }
}

/**
 * Basin Recovery Curve: P_recover(eps), eps_50, and basin-jump destination breakdown (notes.md §3).
 */
async function cmdBasinCurve(flags) {
  await ensureTf();
  const groups = parseCsvStrings(flags.groups || flags.group, ['C_12', 'D_6', 'T']);
  const epsList = parseCsvNumbers(flags.eps, [0.1, 0.2, 0.35, 0.5, 0.75, 1.0]);
  const trials = flags.trials ? Number(flags.trials) : 20;
  const steps = flags.steps ? Number(flags.steps) : 160;
  const wIso = flags.wiso !== undefined ? Number(flags.wiso) : 0.0;
  const wRep = flags.wrep !== undefined ? Number(flags.wrep) : 0.0;
  const opt = flags.opt || 'adam';
  const lr = flags.lr ? Number(flags.lr) : 0.03;
  const perturbMode = flags['perturb-mode'] || 'isotropic';

  console.log(`=== Basin Recovery Curve (trials=${trials}, steps=${steps}, opt=${opt}, wIso=${wIso}, wRep=${wRep}) ===`);
  const summaryRows = [];
  const trialRows = [];

  for (const group of groups) {
    const space = subgroupSpace(group);
    const baseEls = analyticalSubgroup(group);
    const stCheck = computeStationarity(
      baseEls,
      resolveConfig({ rawParams: { space, n: baseEls.length, wIso, wRep, pinIdentity: false } })
    );
    if (!stCheck.isStationary) {
      console.log(`  [WARN] ${group} is non-stationary under wIso=${wIso}, wRep=${wRep}: ${stCheck.incompatibilityReason}`);
    }

    console.log(`\nGroup: ${group} (${space}, N=${baseEls.length})`);
    console.log('   eps | P_rec  | P_jump | P_frust | P_coll | Destinations');
    console.log('-------+--------+--------+---------+--------+------------------------------------');

    const curve = [];
    for (const eps of epsList) {
      let rec = 0, jump = 0, frust = 0, coll = 0;
      const dests = {};
      for (let t = 0; t < trials; t++) {
        const seed = 1000 + t * 17 + Math.round(eps * 1000);
        const scenario = buildStabilityScenario({
          baseGroup: group,
          space,
          mode: 'perturb',
          epsilon: eps,
          perturbMode,
          seed,
          pinIdentity: false,
        });
        const res = await runSimulation(
          {
            space,
            n: baseEls.length,
            wIso,
            wRep,
            optimizer: opt,
            lr,
            pinIdentity: false,
            seed,
          },
          { steps, recordEvery: 0, scenario }
        );
        const rc = res.metrics.stability.responseClass;
        const code = res.metrics.groupCode;
        dests[code] = (dests[code] || 0) + 1;
        if (rc === 'recovered-original') rec++;
        else if (rc === 'basin-jump') jump++;
        else if (rc === 'collapsed') coll++;
        else frust++;
        trialRows.push({
          group,
          eps,
          trial: t,
          seed,
          responseClass: rc,
          finalGroupCode: code,
          closureRms: res.metrics.closureRms,
          rmsDisplacement: res.metrics.stability.rmsDisplacement,
        });
      }
      const pRec = rec / trials;
      curve.push({ eps, pRec });
      const destStr = Object.entries(dests)
        .sort((a, b) => b[1] - a[1])
        .map(([k, v]) => `${k}:${v}`)
        .join(', ');
      console.log(
        `${eps.toFixed(2).padStart(6)} | ${(pRec * 100).toFixed(1).padStart(5)}% | ${((jump / trials) * 100).toFixed(1).padStart(5)}% | ${((frust / trials) * 100).toFixed(1).padStart(6)}% | ${((coll / trials) * 100).toFixed(1).padStart(5)}% | ${destStr}`
      );
      summaryRows.push({
        group,
        eps,
        trials,
        pRecover: round6(pRec),
        pBasinJump: round6(jump / trials),
        pFrustrated: round6(frust / trials),
        pCollapsed: round6(coll / trials),
        destinations: dests,
      });
    }

    // Linearly interpolate eps_50
    let eps50 = null;
    for (let i = 1; i < curve.length; i++) {
      if (curve[i - 1].pRec >= 0.5 && curve[i].pRec <= 0.5) {
        const denom = curve[i - 1].pRec - curve[i].pRec;
        const frac = denom > 1e-9 ? (curve[i - 1].pRec - 0.5) / denom : 0;
        eps50 = curve[i - 1].eps + frac * (curve[i].eps - curve[i - 1].eps);
        break;
      }
    }
    console.log(`  Estimated eps_50(${group}): ${eps50 !== null ? eps50.toFixed(3) + ' rad' : 'outside sampled range'}`);
  }

  if (flags.out) {
    const outDir = path.resolve(flags.out);
    mkdirSync(outDir, { recursive: true });
    writeFileSync(path.join(outDir, 'basin-curve-summary.json'), JSON.stringify(summaryRows, null, 2) + '\n', 'utf8');
    writeFileSync(
      path.join(outDir, 'basin-curve-trials.jsonl'),
      trialRows.map((r) => JSON.stringify(r)).join('\n') + '\n',
      'utf8'
    );
    console.log(`\nWrote basin curve results to ${outDir}`);
  }
}

/**
 * Directional Anisotropy Boundary Search: binary-search eps_c(v) along M random
 * conjugation-orthogonal directions in the (3N-3) intrinsic tangent space (notes.md §4 & §6).
 */
async function cmdBasinBoundary(flags) {
  await ensureTf();
  const groups = parseCsvStrings(flags.groups || flags.group, ['C_12', 'D_6', 'T']);
  const directions = flags.directions ? Number(flags.directions) : 20;
  const epsMax = flags['eps-max'] ? Number(flags['eps-max']) : 2.0;
  const tol = flags.tol ? Number(flags.tol) : 0.02;
  const steps = flags.steps ? Number(flags.steps) : 150;
  const wIso = flags.wiso !== undefined ? Number(flags.wiso) : 0.0;
  const wRep = flags.wrep !== undefined ? Number(flags.wrep) : 0.0;
  const opt = flags.opt || 'adam';
  const lr = flags.lr ? Number(flags.lr) : 0.03;

  console.log(`=== Directional Basin Boundary Search (dirs=${directions}, tol=${tol}, opt=${opt}, wIso=${wIso}, wRep=${wRep}) ===`);
  console.log('group     |   min |   p10 |  p50  |   p90 |   max | p90/p10 | Escape Destinations');
  console.log('----------+-------+-------+-------+-------+-------+---------+------------------------------');

  const allDirs = [];
  const summary = [];

  for (const group of groups) {
    const space = subgroupSpace(group);
    const baseEls = analyticalSubgroup(group);
    const baseDiag = computeDiagnostics(baseEls, space);
    const baseCode = baseDiag.groupCode;
    const rng = createRng(777 + group.length * 31);
    const baseScenarioTemplate = buildStabilityScenario({
      baseGroup: group,
      space,
      mode: 'perturb',
      epsilon: 0,
      seed: 1,
    });

    const evalAlongRay = async (tangents, eps) => {
      const initEls = applyTangentsJS(baseEls, tangents, eps, space);
      const res = await runSimulation(
        {
          space,
          n: baseEls.length,
          wIso,
          wRep,
          optimizer: opt,
          lr,
          pinIdentity: false,
          seed: 42,
        },
        { steps, recordEvery: 0, initialElements: initEls, scenario: baseScenarioTemplate }
      );
      return {
        recovered: res.metrics.stability.responseClass === 'recovered-original',
        groupCode: res.metrics.groupCode,
        closureRms: res.metrics.closureRms,
        responseClass: res.metrics.stability.responseClass,
      };
    };

    const thresholds = [];
    const escapeDests = {};

    for (let d = 0; d < directions; d++) {
      const tangents = samplePerturbationTangents(baseEls, space, rng, {
        mode: 'conj-ortho',
        pinIdentity: false,
      });

      // Bracket first observed failure
      let lo = 0.0;
      let hi = 0.05;
      let failInfo = null;
      while (hi <= epsMax) {
        const probe = await evalAlongRay(tangents, hi);
        if (!probe.recovered) {
          failInfo = probe;
          break;
        }
        lo = hi;
        hi = Math.min(epsMax, hi * 1.8);
        if (hi === lo) break;
      }

      if (!failInfo) {
        thresholds.push(epsMax);
        allDirs.push({ group, dir: d, epsBoundary: epsMax, escaped: false, escapeDest: baseCode });
        continue;
      }

      // Binary search [lo, hi] to tolerance
      let lastFail = failInfo;
      while (hi - lo > tol) {
        const mid = 0.5 * (lo + hi);
        const probe = await evalAlongRay(tangents, mid);
        if (probe.recovered) {
          lo = mid;
        } else {
          hi = mid;
          lastFail = probe;
        }
      }
      const boundary = round6(0.5 * (lo + hi));
      thresholds.push(boundary);
      escapeDests[lastFail.groupCode] = (escapeDests[lastFail.groupCode] || 0) + 1;
      allDirs.push({
        group,
        dir: d,
        epsBoundary: boundary,
        escaped: true,
        escapeDest: lastFail.groupCode,
        escapeClosureRms: lastFail.closureRms,
        escapeClass: lastFail.responseClass,
      });
    }

    thresholds.sort((a, b) => a - b);
    const minV = thresholds[0];
    const p10 = quantile(thresholds, 0.1);
    const p50 = quantile(thresholds, 0.5);
    const p90 = quantile(thresholds, 0.9);
    const maxV = thresholds[thresholds.length - 1];
    const ratio = p90 / Math.max(1e-4, p10);
    const destStr = Object.entries(escapeDests)
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => `${k}:${v}`)
      .join(', ');

    console.log(
      `${group.padEnd(9)} | ${minV.toFixed(3)} | ${p10.toFixed(3)} | ${p50.toFixed(3)} | ${p90.toFixed(3)} | ${maxV.toFixed(3)} | ${ratio.toFixed(2).padStart(7)} | ${destStr || 'none'}`
    );
    summary.push({
      group,
      directions,
      min: round6(minV),
      p10: round6(p10),
      p50: round6(p50),
      p90: round6(p90),
      max: round6(maxV),
      anisotropyRatio: round6(ratio),
      escapeDestinations: escapeDests,
    });
  }

  if (flags.out) {
    const outDir = path.resolve(flags.out);
    mkdirSync(outDir, { recursive: true });
    writeFileSync(path.join(outDir, 'anisotropy-summary.json'), JSON.stringify(summary, null, 2) + '\n', 'utf8');
    writeFileSync(
      path.join(outDir, 'anisotropy-directions.jsonl'),
      allDirs.map((r) => JSON.stringify(r)).join('\n') + '\n',
      'utf8'
    );
    console.log(`\nWrote anisotropy boundary results to ${outDir}`);
  }
}

/**
 * Cardinality-Changing Stability Map: R(G, k, eps, omega) across add/delete ops & optimizers (notes.md Part 2).
 */
async function cmdStabilityMap(flags) {
  await ensureTf();
  const group = flags.group || 'T';
  const space = subgroupSpace(group);
  const opsRaw = parseCsvStrings(
    flags.ops,
    ['delete:1:identity', 'delete:1:order-3', 'add:1:random-haar', 'add:1:voronoi-hole', 'add:12:subgroup-O']
  );
  const optimizers = parseCsvStrings(flags.optimizers, ['adam', 'lbfgs']);
  const trials = flags.trials ? Number(flags.trials) : 5;
  const steps = flags.steps ? Number(flags.steps) : 180;
  const wIso = flags.wiso !== undefined ? Number(flags.wiso) : 0.5;
  const wRep = flags.wrep !== undefined ? Number(flags.wrep) : 0.02;
  const lr = flags.lr ? Number(flags.lr) : 0.025;

  console.log(`=== Stability Map for ${group} (${space}, trials=${trials}, steps=${steps}) ===`);
  console.log('operation              | opt   | closeRMS | rmsD  | nearD | farD  | locR | ret% | ||∇L||_max | response              | dest');
  console.log('-----------------------+-------+----------+-------+-------+-------+------+------+------------+-----------------------+------------');

  const rows = [];
  for (const opSpec of opsRaw) {
    const [mode, kStr = '1', detail = 'random'] = opSpec.split(':');
    const deltaK = Math.max(1, parseInt(kStr, 10) || 1);

    for (const opt of optimizers) {
      let sumClose = 0, sumRmsD = 0, sumNear = 0, sumFar = 0, sumLoc = 0, sumRet = 0, sumGrad = 0;
      const classCounts = {};
      const destCounts = {};

      for (let t = 0; t < trials; t++) {
        const seed = 500 + t * 23;
        const scenario = buildStabilityScenario({
          baseGroup: group,
          space,
          mode,
          deltaK,
          insertStrategy: mode === 'add' ? detail : 'random-haar',
          deleteTarget: mode === 'delete' ? detail : 'order-3',
          epsilon: mode === 'add' && detail.startsWith('subgroup-') ? 0.15 : 0.0,
          seed,
          pinIdentity: false,
        });
        const res = await runSimulation(
          {
            space,
            n: scenario.elements.length,
            wIso,
            wRep,
            optimizer: opt,
            lr,
            pinIdentity: false,
            seed,
          },
          { steps, recordEvery: 0, scenario, computeGrad: true }
        );
        const m = res.metrics;
        const s = m.stability;
        const gMax = m.stationarity?.gradNormMax ?? NaN;
        sumClose += m.closureRms;
        sumRmsD += s.rmsDisplacement;
        sumNear += s.nearRmsDisplacement;
        sumFar += s.farRmsDisplacement;
        sumLoc += s.localizationRatio;
        sumRet += s.neighborhoodRetention;
        sumGrad += gMax;
        classCounts[s.responseClass] = (classCounts[s.responseClass] || 0) + 1;
        destCounts[m.groupCode] = (destCounts[m.groupCode] || 0) + 1;
        rows.push({
          group,
          op: opSpec,
          optimizer: opt,
          trial: t,
          seed,
          closureRms: m.closureRms,
          ...s,
          gradNormMax: gMax,
          convergenceStatus: classifyConvergence(0, gMax),
          finalGroupCode: m.groupCode,
        });
      }

      const topClass = Object.entries(classCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || '-';
      const topDest = Object.entries(destCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || '-';
      console.log(
        `${opSpec.padEnd(22)} | ${opt.padEnd(5)} | ${(sumClose / trials).toFixed(6)} | ${(sumRmsD / trials).toFixed(3)} | ${(sumNear / trials).toFixed(3)} | ${(sumFar / trials).toFixed(3)} | ${(sumLoc / trials).toFixed(2).padStart(4)} | ${((sumRet / trials) * 100).toFixed(0).padStart(3)}% | ${(sumGrad / trials).toExponential(2).padStart(10)} | ${topClass.padEnd(21)} | ${topDest}`
      );
    }
  }

  if (flags.out) {
    const outDir = path.resolve(flags.out);
    mkdirSync(outDir, { recursive: true });
    writeFileSync(
      path.join(outDir, 'stability-map.jsonl'),
      rows.map((r) => JSON.stringify(r)).join('\n') + '\n',
      'utf8'
    );
    console.log(`\nWrote ${rows.length} stability-map rows to ${outDir}`);
  }
}

function printHelp() {
  console.log(`Almost-Group Lab CLI (rotational-closure)

Commands:
  run             --preset <id> | --config <file.json|url> [--steps 160] [--seed S] [--out dir] [--json]
  sweep           [--grid sweep.json] [--space so3] [--ns 12,13,20] [--wiso 0,0.5,1.0] [--steps 140] [--out dir]
  discover        [--steps 180] [--out docs/education/recipes.json]
  verify          [--recipes docs/education/recipes.json] [--steps N]
  stationarity    [--groups C_12,D_6,T,O] [--wiso 0,0.5] [--wrep 0,0.04] [--drift-steps 50] [--out dir]
  basin-curve     [--groups C_12,D_6,T] [--eps 0.1,0.2,0.4,0.6,0.8] [--trials 20] [--steps 160] [--out dir]
  basin-boundary  [--groups C_12,D_6,T] [--directions 20] [--tol 0.02] [--steps 150] [--out dir]
  stability-map   [--group T] [--ops delete:1:identity,add:1:voronoi-hole,add:12:subgroup-O] [--optimizers adam,lbfgs] [--out dir]
`);
}

// ── Entrypoint ──────────────────────────────────────────────────────────────

const { cmd, flags } = parseArgs(process.argv.slice(2));
if (cmd === 'run') {
  await cmdRun(flags);
} else if (cmd === 'sweep') {
  await cmdSweep(flags);
} else if (cmd === 'discover') {
  await cmdDiscover(flags);
} else if (cmd === 'verify') {
  await cmdVerify(flags);
} else if (cmd === 'stationarity') {
  await cmdStationarity(flags);
} else if (cmd === 'basin-curve') {
  await cmdBasinCurve(flags);
} else if (cmd === 'basin-boundary') {
  await cmdBasinBoundary(flags);
} else if (cmd === 'stability-map') {
  await cmdStabilityMap(flags);
} else {
  printHelp();
}
