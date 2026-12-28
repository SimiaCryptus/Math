import assert from 'node:assert/strict';
import {
  analyticalSubgroup,
  applyTangentsJS,
  createRng,
  expMapSO3,
  geodesicAngleJS,
  groupDistSqJS,
  groupMulJS,
  initializeElements,
  projectOutConjugation,
  quatConjJS,
  quatMulJS,
  quatRotateVec3JS,
  samplePerturbationTangents,
  subgroupComplement,
} from '../js/groups.js';
import {
  computeDiagnostics,
  computeMatrixPermutation,
  computeCovarianceRank,
} from '../js/diagnostics.js';
import {
  alignByConjugation,
  buildStabilityScenario,
  computeStabilityMetrics,
} from '../js/stability.js';
import { CONFIG_SCHEMA, PRESETS } from '../js/config.js';
import { elementTo3D, detectCoplanarSets, computeCoplanarFloorStats, detectSharedAxes } from '../js/renderer.js';

console.log('=== Almost-Group Lab: Automated Mathematical Verification ===');

// 1. Exact Subgroup Zero-Loss & Axiom Tests
const landmarks = [
  { name: 'C_12', space: 'so3', expectedN: 12, expectedRank: 2, labelMatch: /C_12/ },
  { name: 'D_6', space: 'so3', expectedN: 12, expectedRank: 4, labelMatch: /D_6/ },
  { name: 'T', space: 'so3', expectedN: 12, expectedRank: 4, labelMatch: /T — Tetrahedral/ },
  { name: 'O', space: 'so3', expectedN: 24, expectedRank: 4, labelMatch: /O — Octahedral/ },
  { name: 'D_12', space: 'so3', expectedN: 24, expectedRank: 4, labelMatch: /D_12/ },
  { name: 'I', space: 'so3', expectedN: 60, expectedRank: 4, labelMatch: /I — Icosahedral/ },
  { name: '2C_12', space: 's3', expectedN: 24, expectedRank: 2, labelMatch: /2C_12/ },
  { name: '2D_6', space: 's3', expectedN: 24, expectedRank: 4, labelMatch: /2D_6/ },
  { name: '2T', space: 's3', expectedN: 24, expectedRank: 4, labelMatch: /2T — 24-Cell/ },
  { name: '2O', space: 's3', expectedN: 48, expectedRank: 4, labelMatch: /2O — Binary Oct/ },
  { name: '2I', space: 's3', expectedN: 120, expectedRank: 4, labelMatch: /2I — 600-Cell/ },
  { name: 'SO4_diag2T', space: 'so4', expectedN: 12, expectedRank: 4, labelMatch: /SO\(4\) Subgroup \(12\)/ },
  { name: 'SO4_2TxC4', space: 'so4', expectedN: 48, expectedRank: 4, labelMatch: /SO\(4\) Subgroup \(48\)/ },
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

// 6. Intrinsic Lie Exponential, Geodesic Angle & Conjugation-Orthogonal Projection
{
  const eps = 0.37;
  const rng = createRng(99);
  const isoTangents = samplePerturbationTangents(tEls, 'so3', rng, { mode: 'isotropic' });
  const perturbed = applyTangentsJS(tEls, isoTangents, eps, 'so3');
  for (let i = 0; i < tEls.length; i++) {
    const ang = geodesicAngleJS(tEls[i], perturbed[i], 'so3');
    assert.ok(Math.abs(ang - eps) < 1e-6, `Expected exact geodesic angle ${eps}, got ${ang}`);
  }

  // Verify projectOutConjugation is orthogonal to all 3 global conjugation generators
  const raw = new Float64Array(tEls.length * 3);
  for (let i = 0; i < raw.length; i++) raw[i] = rng() - 0.5;
  const proj = projectOutConjugation(tEls, raw, 'so3');
  for (const xi of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) {
    let dot = 0;
    for (let i = 0; i < tEls.length; i++) {
      const rxi = quatRotateVec3JS(tEls[i], xi);
      dot += proj[3 * i + 0] * (xi[0] - rxi[0]) +
        proj[3 * i + 1] * (xi[1] - rxi[1]) +
        proj[3 * i + 2] * (xi[2] - rxi[2]);
    }
    assert.ok(Math.abs(dot) < 1e-10, `Conjugation-orthogonal projection leaked: dot=${dot}`);
  }
  console.log('  [PASS] Lie exp(), geodesic angle, and 3N-3 conjugation-orthogonal projection verified');
}

// 7. Conjugation Alignment (Horn's Method) & Subgroup Complements
{
  const h = expMapSO3([0.7, -0.4, 0.5]);
  const conjugated = tEls.map((q) => quatMulJS(quatMulJS(h, q), quatConjJS(h)));
  const { aligned } = alignByConjugation(conjugated, tEls, 'so3');
  let maxErr = 0;
  for (let i = 0; i < tEls.length; i++) {
    const err = geodesicAngleJS(aligned[i], tEls[i], 'so3');
    if (err > maxErr) maxErr = err;
  }
  assert.ok(maxErr < 1e-6, `Conjugation alignment error too large: ${maxErr}`);

  const oMinusT = subgroupComplement('O', 'T');
  assert.equal(oMinusT.length, 12, `Expected |O \\ T| = 12, got ${oMinusT.length}`);
  const iMinusT = subgroupComplement('I', 'T');
  assert.equal(iMinusT.length, 48, `Expected |I \\ T| = 48, got ${iMinusT.length}`);

  // Stability scenarios: delete identity unpins, add subgroup-O reaches 24 exact
  const delId = buildStabilityScenario({ baseGroup: 'T', mode: 'delete', deleteTarget: 'identity', deltaK: 1 });
  assert.equal(delId.elements.length, 11);
  assert.equal(delId.forceUnpinIdentity, true);

  const addO = buildStabilityScenario({
    baseGroup: 'T',
    mode: 'add',
    deltaK: 12,
    insertStrategy: 'subgroup-O',
    epsilon: 0,
  });
  assert.equal(addO.elements.length, 24);
  const addODiag = computeDiagnostics(addO.elements, 'so3');
  assert.ok(addODiag.closureRms < 1e-6, `T + (O\\T) should have zero closure, got ${addODiag.closureRms}`);
  assert.equal(addODiag.groupCode, 'O');
  const sm = computeStabilityMetrics(addO.elements, addO, addODiag);
  assert.equal(sm.responseClass, 'structural-transition');
  console.log('  [PASS] Horn conjugation alignment, O\\T & I\\T complements, and stability scenarios verified');
}

// 8. Coplanar Plane Detection & Triangulation
{
  // Cube (8 vertices): 6 square faces + 6 diagonal rectangular planes = 12 coplanar 4-point sets, 0 with minPts=5
  const cube = [];
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) cube.push([x, y, z]);
  const cube4 = detectCoplanarSets(cube, 4, 0.01);
  assert.equal(cube4.length, 12, `Expected 12 coplanar 4-pt planes in cube (6 faces + 6 diagonals), got ${cube4.length}`);
  assert.ok(cube4.every((p) => p.indices.length === 4 && p.triangles.length === 2), 'Each 4-pt plane should triangulate into 2 triangles');
  const cube5 = detectCoplanarSets(cube, 5, 0.01);
  assert.equal(cube5.length, 0, 'Cube should have 0 coplanar 5-pt planes');

  // Cuboctahedron (12 vertices): 4 hexagonal equatorial planes (minPts=6)
  const cubocta = analyticalSubgroup('cuboctahedron');
  const hexes = detectCoplanarSets(cubocta, 6, 0.01);
  assert.equal(hexes.length, 4, `Expected 4 coplanar 6-pt hexagons in cuboctahedron, got ${hexes.length}`);
  assert.ok(hexes.every((p) => p.indices.length === 6 && p.triangles.length === 4), 'Each 6-pt hexagon should triangulate into 4 triangles');

  // Tolerance sensitivity on a slightly warped square + adaptive log floor stats
  const warped = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0.03]];
  assert.equal(detectCoplanarSets(warped, 4, 0.005).length, 0, 'Warped square should be rejected at tight tol=0.005');
  assert.equal(detectCoplanarSets(warped, 4, 0.05).length, 1, 'Warped square should be detected at tol=0.05');

  const cubeStats = computeCoplanarFloorStats(cube, 4);
  assert.ok(cubeStats.rawMin < 1e-10, `Cube floor residual should be ~0, got ${cubeStats.rawMin}`);
  assert.ok(cubeStats.sliderMin >= 1e-6 && cubeStats.sliderMax > cubeStats.sliderMin * 10, 'Adaptive log bounds should span >1 decade');
  assert.equal(cubeStats.logBins.length, 12);

  const warpedStats = computeCoplanarFloorStats(warped, 4);
  assert.ok(warpedStats.sliderMin < warpedStats.minErr && warpedStats.sliderMax > warpedStats.minErr, 'Adaptive log bounds should bracket empirical floor');
  console.log('  [PASS] Coplanar 4+ point detection, adaptive log floor stats, and triangulation verified');

  // 9. Shared Axis Detection from Coplanar Planes (Pencil + Parallel-Normal)
  // Cube (12 planes: 6 faces + 6 diagonals) has 16 exact 3-plane pencil axes:
  // 12 edges (2 faces + 1 diagonal) + 4 body diagonals (3 diagonals each, e.g. x=y=z)
  const cubeAxes = detectSharedAxes(cube4, 3, 0.01);
  const cubePencil = cubeAxes.filter((a) => a.kind === 'pencil');
  assert.equal(cubePencil.length, 16, `Expected 16 cube 3-plane pencil axes (12 edges + 4 body diagonals), got ${cubePencil.length}`);
  assert.equal(detectSharedAxes(cube4, 4, 0.01).length, 0, 'Cube should have 0 axes shared by 4 planes');

  // 3 parallel twisted horizontal planes stacked along z -> 1 'normal' axis along [0, 0, 1]
  const stackPts = [];
  for (const [layerIdx, z] of [[-1, -1], [0, 0], [1, 1]]) {
    const phi = layerIdx * 0.43;
    for (let k = 0; k < 4; k++) {
      const a = phi + (k * Math.PI) / 2;
      stackPts.push([Math.cos(a), Math.sin(a), z]);
    }
  }
  const stackPlanes = detectCoplanarSets(stackPts, 4, 0.01);
  const stackAxes = detectSharedAxes(stackPlanes, 3, 0.01);
  const zNormalAxes = stackAxes.filter((a) => a.kind === 'normal' && Math.abs(a.dir[2]) > 0.99);
  assert.equal(zNormalAxes.length, 1, `Expected 1 parallel-normal z-axis from 3 stacked planes, got ${zNormalAxes.length}`);
  assert.equal(zNormalAxes[0].planeIndices.length, 3);
  console.log('  [PASS] Shared axis detection (pencil & parallel-normal, minPlanes, tolerance) verified');
}

console.log('ALL MATH VERIFICATION CHECKS PASSED!');
