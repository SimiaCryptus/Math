import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('../../geometric-entropy/e2e/node_modules/playwright');

const MATH_ROOT = path.resolve(import.meta.dirname, '../../..');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = (req.url || '/').split('?')[0];
      let filePath = path.join(MATH_ROOT, cleanUrl === '/' ? 'index.html' : cleanUrl);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, 'index.html');
      }
      if (!fs.existsSync(filePath)) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      const ext = path.extname(filePath);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, port: server.address().port });
    });
  });
}

const { server, port } = await startServer();
const browser = await chromium.launch({ headless: true });

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  const url = `http://127.0.0.1:${port}/experiments/rotational-closure/index.html`;
  await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForFunction(() => Boolean(window.__almostGroupApp), { timeout: 20000 });

  console.log('=== Almost-Group Lab: Headless Browser + TFJS Verification ===');

  // 1. Verify SO(3) N=12 convergence from random initialization
  const tRes = await page.evaluate(() => {
    const app = window.__almostGroupApp;
    app.applyPreset('tetrahedral-12');
    const initialRms = app.state.diagnostics.closureRms;
    for (let i = 0; i < 160; i++) app.trainStep(true);
    app.trainStep(false);
    const d = app.state.diagnostics;
    return { initialRms, finalRms: d.closureRms, minSep: d.minSep, rank: d.covRank, label: d.groupLabel };
  });
  console.log('  SO(3) T(12) training:', tRes);
  assert.ok(tRes.finalRms < tRes.initialRms * 0.5, 'T(12) closure RMS should drop substantially');
  assert.ok(tRes.minSep > 0.1, 'T(12) should not collapse');
  assert.equal(tRes.rank, 4, 'T(12) should remain full 3D rank=4');

  // 2. Verify Forbidden N=13 non-collapse & rank=4
  const f13 = await page.evaluate(() => {
    const app = window.__almostGroupApp;
    app.applyPreset('forbidden-13');
    const initialRms = app.state.diagnostics.closureRms;
    for (let i = 0; i < 100; i++) app.trainStep(true);
    app.trainStep(false);
    const d = app.state.diagnostics;
    return { initialRms, finalRms: d.closureRms, minSep: d.minSep, rank: d.covRank, label: d.groupLabel };
  });
  console.log('  Forbidden N=13 training:', f13);
  assert.ok(f13.finalRms < f13.initialRms, 'Forbidden N=13 closure RMS should decrease');
  assert.ok(f13.minSep > 0.1, 'Forbidden N=13 must not collapse');
  assert.equal(f13.rank, 4, 'Forbidden N=13 must stay genuinely 3D (rank=4)');

  // 3. Verify S^3 (24-cell), SO(4), and S^2-axis presets run cleanly with TFJS autodiff
  for (const presetId of ['cell-24', 'halfturn-12', 'so4-almost-36']) {
    const res = await page.evaluate((id) => {
      const app = window.__almostGroupApp;
      app.applyPreset(id);
      const initRms = app.state.diagnostics.closureRms;
      for (let i = 0; i < 40; i++) app.trainStep(true);
      app.trainStep(false);
      return {
        id,
        initRms,
        finalRms: app.state.diagnostics.closureRms,
        minSep: app.state.diagnostics.minSep,
        label: app.state.diagnostics.groupLabel,
      };
    }, presetId);
    console.log(`  Preset ${presetId}:`, res);
    assert.ok(Number.isFinite(res.finalRms), `${presetId} finalRms must be finite`);
    assert.ok(res.finalRms <= res.initRms, `${presetId} closure RMS should decrease`);
  }

  // 4. Verify Stability Mode presets, trails, displacement metrics, and optimizer compare
  for (const presetId of ['basin-t-perturb', 'stability-t-plus-1', 'stability-t-minus-1', 'stability-t-to-o']) {
    const res = await page.evaluate((id) => {
      const app = window.__almostGroupApp;
      app.applyPreset(id);
      const tBefore = window.tf.memory().numTensors;
      for (let i = 0; i < 20; i++) app.trainStep(true);
      app.trainStep(false);
      const tAfter = window.tf.memory().numTensors;
      return {
        id,
        n: app.state.elementsJS.length,
        rms: app.state.diagnostics.closureRms,
        response: app.state.stabilityMetrics?.responseClass,
        rmsDisp: app.state.stabilityMetrics?.rmsDisplacement,
        trails: app.state.stabilityTrails.length,
        tensorDelta: tAfter - tBefore,
      };
    }, presetId);
    console.log(`  Stability preset ${presetId}:`, res);
    assert.ok(Number.isFinite(res.rms), `${presetId} rms must be finite`);
    assert.ok(res.response, `${presetId} should compute stabilityMetrics.responseClass`);
    assert.ok(res.trails >= 2, `${presetId} should record trajectory trails`);
    assert.ok(res.tensorDelta <= 10, `${presetId} leaked tensors: delta=${res.tensorDelta}`);
  }

  // 5. Verify Test-Rotation Ghost Overlay & Settings Popup + Stability tab toggle
  await page.evaluate(() => window.__almostGroupApp.pinGhost(1));
  await page.click('#btn-settings');
  const popupVisible = await page.evaluate(() => !document.getElementById('settings-popup').hidden);
  assert.equal(popupVisible, true, 'Settings popup should open on click');
  await page.click('#t-stability');
  const stabTabVisible = await page.evaluate(() => !document.getElementById('tab-stability').hidden);
  assert.equal(stabTabVisible, true, 'Stability settings tab should open on click');

  // Verify View tab adaptive log-scale coplanar controls & floor stats
  await page.click('#t-view');
  const coplOk = await page.evaluate(() => {
    const chk = document.getElementById('cfg-coplanar');
    const minEl = document.getElementById('cfg-coplanar-min');
    const tolEl = document.getElementById('cfg-coplanar-tol');
    const floorBtn = document.getElementById('btn-coplanar-floor');
    const histEl = document.getElementById('coplanar-log-hist');
    minEl.value = '6';
    minEl.dispatchEvent(new Event('input'));
    tolEl.value = '0.1';
    tolEl.dispatchEvent(new Event('input'));
    const tolLow = window.__almostGroupApp.state.config.coplanarTol;
    tolEl.value = '0.9';
    tolEl.dispatchEvent(new Event('input'));
    const tolHigh = window.__almostGroupApp.state.config.coplanarTol;
    floorBtn.click();
    const tolFloor = window.__almostGroupApp.state.config.coplanarTol;
    const axMinEl = document.getElementById('cfg-axis-min');
    const axTolEl = document.getElementById('cfg-axis-tol');
    axMinEl.value = '4';
    axMinEl.dispatchEvent(new Event('input'));
    axTolEl.value = '0.06';
    axTolEl.dispatchEvent(new Event('input'));
    return Boolean(
      chk &&
      window.__almostGroupApp.state.config.coplanarMinPts === 6 &&
      tolLow > 0 &&
      tolHigh > tolLow * 5 &&
      tolFloor > 0 &&
      histEl.children.length === 12 &&
      window.__almostGroupApp.state.config.axisMinPlanes === 4 &&
      window.__almostGroupApp.state.config.axisTol === 0.06
    );
  });
  assert.equal(coplOk, true, 'Adaptive log-scale coplanar controls & floor histogram should work cleanly');

  // 6. Verify zero console/page errors
  assert.equal(errors.length, 0, `Unexpected browser errors: ${errors.join('; ')}`);
  console.log('ALL BROWSER + TFJS VERIFICATION CHECKS PASSED!');
} finally {
  await browser.close();
  server.close();
}
