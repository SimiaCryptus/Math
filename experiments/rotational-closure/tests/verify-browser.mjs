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

  // 4. Verify Test-Rotation Ghost Overlay & Settings Popup toggle
  await page.evaluate(() => window.__almostGroupApp.pinGhost(1));
  await page.click('#btn-settings');
  const popupVisible = await page.evaluate(() => !document.getElementById('settings-popup').hidden);
  assert.equal(popupVisible, true, 'Settings popup should open on click');

  // 5. Verify zero console/page errors
  assert.equal(errors.length, 0, `Unexpected browser errors: ${errors.join('; ')}`);
  console.log('ALL BROWSER + TFJS VERIFICATION CHECKS PASSED!');
} finally {
  await browser.close();
  server.close();
}
