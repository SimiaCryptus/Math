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
  createRng,
  identityElement,
  initializeElements,
  projectElementsTF,
} from '../js/groups.js';
import { computeCompositeLossTF, resolveAxisAnglesTF } from '../js/loss.js';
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

export async function runSimulation(rawConfig, { steps = 160, recordEvery = 20 } = {}) {
  const tf = await ensureTf();
  const cfg = resolveConfig({ rawParams: rawConfig });
  const N = cfg.n;

  const initArr = initializeElements(cfg.space, N, cfg.initMode, cfg.seed, cfg.pinIdentity);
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
      orderCounts: finalDiag.orderCounts,
      elapsedMs,
    };

    return {
      config: cfg,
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

function printHelp() {
  console.log(`Almost-Group Lab CLI (rotational-closure)

Commands:
  run       --preset <id> | --config <file.json|url> [--steps 160] [--seed S] [--out dir] [--json]
  sweep     [--grid sweep.json] [--space so3] [--ns 12,13,20] [--wiso 0,0.5,1.0] [--steps 140] [--out dir]
  discover  [--steps 180] [--out docs/education/recipes.json]
  verify    [--recipes docs/education/recipes.json] [--steps N]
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
} else {
  printHelp();
}
