import assert from 'node:assert/strict';
import {
  analyticalSubgroup,
  groupDistSqJS,
  groupMulJS,
  initializeElements,
} from '../js/groups.js';
import {
  computeDiagnostics,
  computeMatrixPermutation,
  computeCovarianceRank,
} from '../js/diagnostics.js';
import { CONFIG_SCHEMA, PRESETS } from '../js/config.js';
import { elementTo3D } from '../js/renderer.js';

console.log('=== Almost-Group Lab: Automated Mathematical Verification ===');

// 1. Exact Subgroup Zero-Loss & Axiom Tests
const landmarks = [
  { name: 'T', space: 'so3', expectedN: 12, expectedRank: 4, labelMatch: /T — Tetrahedral/ },
  { name: 'O', space: 'so3', expectedN: 24, expectedRank: 4, labelMatch: /O — Octahedral/ },
  { name: 'I', space: 'so3', expectedN: 60, expectedRank: 4, labelMatch: /I — Icosahedral/ },
  { name: '2T', space: 's3', expectedN: 24, expectedRank: 4, labelMatch: /2T — 24-Cell/ },
  { name: '2O', space: 's3', expectedN: 48, expectedRank: 4, labelMatch: /2O — Binary Oct/ },
  { name: '2I', space: 's3', expectedN: 120, expectedRank: 4, labelMatch: /2I — 600-Cell/ },
  { name: 'cuboctahedron', space: 's2-axis', expectedN: 12, expectedRank: 3, labelMatch: /Icosa \/ Cubocta/ },
];

for (const lm of landmarks) {
  const els = analyticalSubgroup(lm.name);
  assert.equal(els.length, lm.expectedN, `${lm.name} should have ${lm.expectedN} elements`);
  const diag = computeDiagnostics(els, lm.space);
  assert.ok(diag.closureRms < 1e-6, `${lm.name} closureRms expected < 1e-6, got ${diag.closureRms}`);
  assert.equal(diag.latinDefect, 0, `${lm.name} latinDefect expected 0, got ${diag.latinDefect}`);
  assert.equal(diag.assocDefect, 0, `${lm.name} assocDefect expected 0, got ${diag.assocDefect}`);
  assert.equal(diag.covRank, lm.expectedRank, `${lm.name} covRank expected ${lm.expectedRank}, got ${diag.covRank}`);
  assert.match(diag.groupLabel, lm.labelMatch, `${lm.name} label mismatch: ${diag.groupLabel}`);
  console.log(
    `  [PASS] ${lm.name.padEnd(14)} N=${String(lm.expectedN).padEnd(3)}  RMS=${diag.closureRms.toExponential(1)}  rank=${diag.covRank}  label="${diag.groupLabel}"`
  );
}

// 2. Quotient-Invariance Tests (SO(3) & SO(4))
const tEls = analyticalSubgroup('T');
const tFlipped = tEls.map((q, idx) => (idx % 2 === 0 ? q.map((v) => -v) : q));
const diagOrig = computeDiagnostics(tEls, 'so3');
const diagFlip = computeDiagnostics(tFlipped, 'so3');
assert.ok(Math.abs(diagOrig.closureRms - diagFlip.closureRms) < 1e-12, 'SO(3) closure must be sign-invariant');
console.log('  [PASS] SO(3) sign-flip quotient invariance verified');

const so4A = initializeElements('so4', 12, 'random-uniform', 99, true);
const so4B = so4A.map((g, i) => (i % 2 === 1 ? g.map((v) => -v) : g));
for (let i = 0; i < 12; i++) {
  for (let j = 0; j < 12; j++) {
    const d1 = groupDistSqJS(so4A[i], so4A[j], 'so4');
    const d2 = groupDistSqJS(so4B[i], so4B[j], 'so4');
    assert.ok(Math.abs(d1 - d2) < 1e-12, `SO(4) distance sign-flip mismatch: ${d1} vs ${d2}`);
  }
}
// Inversion check: d^2((1,0,0,0, 1,0,0,0), (-1,0,0,0, 1,0,0,0)) == 2.0
assert.ok(
  Math.abs(groupDistSqJS([1, 0, 0, 0, 1, 0, 0, 0], [-1, 0, 0, 0, 1, 0, 0, 0], 'so4') - 2.0) < 1e-12,
  'SO(4) inversion distance should be 2.0'
);
console.log('  [PASS] SO(4) quotient invariance & inversion metric verified');

// 3. Anti-Cyclic Rank Separation Test
const c13 = initializeElements('so3', 13, 'great-circle', 13, true);
const { rank: c13Rank } = computeCovarianceRank(c13, 'so3');
assert.equal(c13Rank, 2, `1D cyclic C_13 should have covRank 2, got ${c13Rank}`);
console.log('  [PASS] Anti-cyclic rank separation verified (C_13 rank=2 vs 3D groups rank=4)');

// 4. Matrix Permutations & 3D Projections Sanity
for (const mode of ['none', 'order', 'defect', 'greedy-nn', 'spectral']) {
  const perm = computeMatrixPermutation(diagOrig, 12, mode);
  assert.equal(perm.length, 12);
  assert.equal(new Set(perm).size, 12, `Permutation ${mode} must be bijective`);
}
for (const viewMode of ['orbit-s2', 'axis-angle', 'stereo-4d', 'direct-s2']) {
  const p = elementTo3D(tEls[5], 'so3', viewMode);
  assert.equal(p.length, 3);
  assert.ok(p.every(Number.isFinite), `Projection ${viewMode} must return finite 3D coords`);
}
console.log('  [PASS] Matrix permutations & 3D/4D projections verified');

// 5. Schema & Presets Consistency
for (const [id, preset] of Object.entries(PRESETS)) {
  for (const key of Object.keys(preset.params)) {
    assert.ok(key in CONFIG_SCHEMA, `Preset "${id}" uses unknown schema key "${key}"`);
  }
}
console.log(`  [PASS] All ${Object.keys(PRESETS).length} presets match CONFIG_SCHEMA`);
console.log('ALL MATH VERIFICATION CHECKS PASSED!');
