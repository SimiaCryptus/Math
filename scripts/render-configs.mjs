#!/usr/bin/env node
/**
 * Standardized Bookmark Zoo renderer for Math/experiments/*.
 *
 * Reads every `experiments/<dir>/configs.json` (`cognotik-math-configs/v1`),
 * renders each parameter set in headless Chromium via Playwright into a crisp
 * WebP screenshot + live metrics + canonical share URLs, and writes:
 *   - `experiments/<dir>/configs/renders/<id>.webp`
 *   - `experiments/<dir>/configs/manifest.json`
 *   - `configs-index.json` (site-wide Bookmark Zoo index)
 *
 * Usage:
 *   node scripts/render-configs.mjs
 *   node scripts/render-configs.mjs --experiment magnet-lattice
 *   node scripts/render-configs.mjs --experiment magnet-lattice --id dimer-conservation
 *   node scripts/render-configs.mjs --only-missing
 */

import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { buildConfigEnvelope, buildShareUrl } from './lib/experiment-cli-kit.mjs';

const require = createRequire(import.meta.url);
const { canonicalSlug } = require('./url-routes.cjs');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MATH_ROOT = path.resolve(__dirname, '..');
const EXPERIMENTS_DIR = path.join(MATH_ROOT, 'experiments');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.wasm': 'application/wasm',
  '.bin': 'application/octet-stream',
  '.txt': 'text/plain; charset=utf-8',
};

function parseCliArgs(argv) {
  const opts = {
    experiments: null,
    ids: null,
    onlyMissing: false,
    width: 960,
    quality: 82,
    timeoutMs: 30_000,
    dryRun: false,
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--experiment' || a === '-e') {
      opts.experiments = new Set(String(argv[++i] || '').split(',').filter(Boolean));
    } else if (a === '--id') {
      opts.ids = new Set(String(argv[++i] || '').split(',').filter(Boolean));
    } else if (a === '--only-missing') {
      opts.onlyMissing = true;
    } else if (a === '--width') {
      opts.width = Number.parseInt(argv[++i], 10) || 960;
    } else if (a === '--quality') {
      opts.quality = Number.parseInt(argv[++i], 10) || 82;
    } else if (a === '--timeout') {
      opts.timeoutMs = Number.parseInt(argv[++i], 10) || 30_000;
    } else if (a === '--dry-run') {
      opts.dryRun = true;
    } else if (a === '--help' || a === '-h') {
      console.log(`Usage: node scripts/render-configs.mjs [options]
  --experiment, -e <slug[,slug]>   Render only listed experiment directory(s)
  --id <id[,id]>                   Render only listed config id(s)
  --only-missing                   Skip configs whose render & hash are up to date
  --width <px>                     Max WebP width (default 960)
  --quality <1-100>                WebP quality (default 82)
  --dry-run                        List configs to render without launching browser`);
      process.exit(0);
    }
  }
  return opts;
}

async function loadPlaywright() {
  const candidates = [
    path.join(MATH_ROOT, 'node_modules', 'playwright', 'index.mjs'),
    path.join(EXPERIMENTS_DIR, 'magnet-lattice', 'e2e', 'node_modules', 'playwright', 'index.mjs'),
    path.join(EXPERIMENTS_DIR, 'magnet-lattice', 'e2e', 'node_modules', '@playwright', 'test', 'index.mjs'),
  ];
  for (const c of candidates) {
    if (existsSync(c)) {
      const mod = await import(pathToFileURL(c).href);
      return mod.chromium ? mod : mod.default || mod;
    }
  }
  // Fallback: scan any experiment's e2e/node_modules
  for (const dir of readdirSync(EXPERIMENTS_DIR)) {
    const p = path.join(EXPERIMENTS_DIR, dir, 'e2e', 'node_modules', 'playwright', 'index.mjs');
    if (existsSync(p)) {
      const mod = await import(pathToFileURL(p).href);
      return mod.chromium ? mod : mod.default || mod;
    }
  }
  throw new Error('Could not find Playwright installation in Math/ or experiments/*/e2e/node_modules');
}

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = createServer((req, res) => {
      const rawUrl = req.url || '/';
      const pathname = decodeURIComponent(rawUrl.split('?')[0] || '/');
      const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      let filePath = path.resolve(MATH_ROOT, rel);
      if (!filePath.startsWith(MATH_ROOT)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      if (existsSync(filePath) && statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, 'index.html');
      }
      if (!existsSync(filePath) || !statSync(filePath).isFile()) {
        res.writeHead(404);
        res.end(`Not found: ${pathname}`);
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      res.end(readFileSync(filePath));
    });
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        baseUrl: `http://127.0.0.1:${addr.port}`,
        stop: () => new Promise((r) => server.close(() => r())),
      });
    });
  });
}

function configHash(cfg) {
  return createHash('sha256')
    .update(JSON.stringify({ preset: cfg.preset, params: cfg.params, launch: cfg.launch }))
    .digest('hex')
    .slice(0, 12);
}

function readJsonIfExists(filePath) {
  if (!existsSync(filePath)) return null;
  try {
    return JSON.parse(readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function findLocalTfjsPath() {
  const candidates = [
    path.join(EXPERIMENTS_DIR, 'mesh', 'js', 'tf.min.js'),
    path.join(EXPERIMENTS_DIR, 'dihedral', 'js', 'tf.min.js'),
    path.join(EXPERIMENTS_DIR, 'rotational-closure', 'js', 'tf.min.js'),
  ];
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  return null;
}

function findLocalThreeDir(expDirName) {
  const candidates = [
    path.join(EXPERIMENTS_DIR, expDirName, 'e2e', 'node_modules', 'three'),
    path.join(EXPERIMENTS_DIR, 'gravitic-portals', 'e2e', 'node_modules', 'three'),
    path.join(EXPERIMENTS_DIR, 'slingshot-field', 'e2e', 'node_modules', 'three'),
  ];
  for (const c of candidates) {
    if (existsSync(path.join(c, 'build', 'three.module.js'))) return c;
  }
  return null;
}

async function renderOneConfig({ browser, baseUrl, expDirName, expSlug, cfg, outRenderPath, opts, localTfjs }) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  const consoleErrors = [];
  page.on('pageerror', (err) => consoleErrors.push(String(err.message || err)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

  // Fulfill CDN Three.js requests locally when offline so 3D experiments (gravitic-portals, slingshot-field, etc.) render cleanly
  const localThreeDir = findLocalThreeDir(expDirName);
  if (localThreeDir) {
    await page.route('https://unpkg.com/three@*/**', async (route) => {
      const url = route.request().url();
      const match = url.match(/^https:\/\/unpkg\.com\/three@[^/]+\/(.+)$/);
      if (match) {
        const rel = match[1].split('?')[0];
        const candidate = path.resolve(localThreeDir, rel);
        if (candidate.startsWith(localThreeDir) && existsSync(candidate) && statSync(candidate).isFile()) {
          const ext = path.extname(candidate).toLowerCase();
          await route.fulfill({
            status: 200,
            contentType: MIME_TYPES[ext] || 'application/javascript; charset=utf-8',
            body: readFileSync(candidate),
          });
          return;
        }
      }
      await route.continue();
    });
  }

  // Fulfill CDN TensorFlow.js requests locally when offline so TFJS experiments always render cleanly
  if (localTfjs) {
    await page.route('**/*tf*.js*', async (route) => {
      const url = route.request().url();
      if (/^https?:\/\/(cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com)/i.test(url) && /tf(\.min)?\.js/i.test(url)) {
        await route.fulfill({
          status: 200,
          contentType: 'application/javascript; charset=utf-8',
          body: readFileSync(localTfjs),
        });
        return;
      }
      await route.continue();
    });
  }

  const seed = cfg.launch?.seed ?? 101;
  await page.addInitScript((s) => {
    try {
      localStorage.clear();
    } catch {
      /* ignore */
    }
    let a = (Number(s) || 101) >>> 0;
    Math.random = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }, seed);

  const launch = cfg.launch || {};
  const shareUrlRel = buildShareUrl({
    baseHref: '',
    params: cfg.params || {},
    preset: cfg.preset,
    autoplay: launch.autoplay ?? true,
    warmup: launch.warmup,
    hud: launch.hud ?? 'min',
    seed: launch.seed,
  });

  const targetUrl = `${baseUrl}/experiments/${expDirName}/index.html${shareUrlRel}`;
  const t0 = Date.now();

  try {
    await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: opts.timeoutMs });

    // Wait for ExperimentConfig hydration & primary canvas/svg if present
    await page
      .evaluate(async () => {
        const w = window;
        const ec = w.__experimentConfig || w.ExperimentConfig;
        if (ec && ec.ready) {
          try {
            await ec.ready;
          } catch {
            /* ignore */
          }
        }
      })
      .catch(() => {});

    // Wait for first non-empty canvas or main content
    await page
      .waitForFunction(
        () => {
          const c = document.querySelector('canvas');
          if (c) return c.width > 0 && c.height > 0;
          return document.body && document.body.innerText.trim().length > 20;
        },
        undefined,
        { timeout: 10_000 },
      )
      .catch(() => {});

    // Wait for any active background worker/grid computation (e.g. slingshot-field) to finish
    await page
      .waitForFunction(
        () => {
          const st = document.querySelector('#status, #hud-status');
          if (!st) return true;
          const txt = (st.textContent || '').toLowerCase();
          return !txt.includes('comput') && !txt.includes('refin') && !txt.includes('working');
        },
        undefined,
        { timeout: 15_000 },
      )
      .catch(() => {});

    // Settle so dynamics/warmup visibly unfold
    const settleMs = typeof launch.settleMs === 'number' ? launch.settleMs : 1200;
    if (settleMs > 0) {
      await page.waitForTimeout(settleMs);
    }
    await page
      .evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
      .catch(() => {});

    // Extract canonical URLs, diff, and live DOM/telemetry metrics
    const extracted = await page
      .evaluate(async (optsIn) => {
        const w = window;
        const ec = w.__experimentConfig || w.ExperimentConfig;
        let urlSuffix = `${window.location.search}${window.location.hash}`;
        let autoplaySuffix = urlSuffix;
        let paramsDiff = null;
        let envelope = null;

        if (ec) {
          try {
            if (typeof ec.buildShareSuffix === 'function') {
              urlSuffix = await ec.buildShareSuffix({ autoplay: false, warmup: optsIn.warmup });
              autoplaySuffix = await ec.buildShareSuffix({ autoplay: true, warmup: optsIn.warmup });
            }
            if (typeof ec.getDiff === 'function') paramsDiff = ec.getDiff();
            if (typeof ec.toEnvelope === 'function') envelope = ec.toEnvelope({ diffOnly: true });
          } catch {
            /* ignore */
          }
        }

        const telemetrySelectors = [
          '#telemetry',
          '.exp-telemetry',
          '[data-telemetry]',
          '#hud-telemetry',
          '#status',
          '#hud-status',
          '#metrics',
        ];
        let telemetryText = '';
        for (const sel of telemetrySelectors) {
          const el = document.querySelector(sel);
          if (el && el.textContent && el.textContent.trim()) {
            telemetryText = el.textContent.replace(/\s+/g, ' ').trim().slice(0, 220);
            break;
          }
        }

        const canvas = document.querySelector('canvas');
        const canvasSize = canvas ? `${canvas.width}x${canvas.height}` : null;
        const customMetrics =
          typeof w.__experimentMetrics === 'function' ? w.__experimentMetrics() : null;

        return { urlSuffix, autoplaySuffix, paramsDiff, envelope, telemetryText, canvasSize, customMetrics };
      }, { warmup: launch.warmup })
      .catch(() => ({
        urlSuffix: shareUrlRel,
        autoplaySuffix: shareUrlRel,
        paramsDiff: cfg.params || {},
        envelope: null,
        telemetryText: '',
        canvasSize: null,
        customMetrics: null,
      }));

    // Capture crisp WebP screenshot via sharp
    const pngBuf = await page.screenshot({ fullPage: false });
    mkdirSync(path.dirname(outRenderPath), { recursive: true });
    await sharp(pngBuf)
      .resize({ width: opts.width, withoutEnlargement: true })
      .webp({ quality: opts.quality })
      .toFile(outRenderPath);

    const renderMs = Date.now() - t0;
    const envelope =
      extracted.envelope ||
      buildConfigEnvelope({
        experiment: expSlug,
        name: cfg.title,
        preset: cfg.preset,
        params: cfg.params || {},
      });

    const metrics = {
      ...(cfg.metrics || {}),
      ...(extracted.customMetrics || {}),
      ...(extracted.telemetryText ? { telemetry: extracted.telemetryText } : {}),
      ...(extracted.canvasSize ? { canvas: extracted.canvasSize } : {}),
      renderMs,
      consoleErrors: consoleErrors.length,
    };

    return {
      id: cfg.id,
      title: cfg.title,
      description: cfg.description || '',
      tags: Array.isArray(cfg.tags) ? cfg.tags : [],
      preset: cfg.preset || null,
      params: cfg.params || {},
      paramsDiff:
        extracted.paramsDiff && Object.keys(extracted.paramsDiff).length > 0
          ? extracted.paramsDiff
          : cfg.params || {},
      launch,
      envelope,
      urlSuffix: extracted.urlSuffix || shareUrlRel,
      autoplaySuffix: extracted.autoplaySuffix || shareUrlRel,
      render: `configs/renders/${cfg.id}.webp`,
      hash: configHash(cfg),
      metrics,
      renderedAt: new Date().toISOString(),
    };
  } finally {
    await context.close();
  }
}

async function main() {
  const opts = parseCliArgs(process.argv);
  const dirs = readdirSync(EXPERIMENTS_DIR)
    .filter((d) => statSync(path.join(EXPERIMENTS_DIR, d)).isDirectory())
    .filter((d) => !opts.experiments || opts.experiments.has(d) || opts.experiments.has(canonicalSlug(d)))
    .sort();

  const plan = [];
  for (const dir of dirs) {
    const cfgPath = path.join(EXPERIMENTS_DIR, dir, 'configs.json');
    const doc = readJsonIfExists(cfgPath);
    if (!doc || !Array.isArray(doc.configs)) continue;
    const entryDoc = readJsonIfExists(path.join(EXPERIMENTS_DIR, dir, 'entry.json')) || {};
    const expSlug = entryDoc.id || canonicalSlug(dir);
    const expTitle = entryDoc.title || dir;
    const prevManifest = readJsonIfExists(path.join(EXPERIMENTS_DIR, dir, 'configs', 'manifest.json'));
    const prevById = new Map((prevManifest?.configs || []).map((c) => [c.id, c]));

    const items = doc.configs.filter((c) => !opts.ids || opts.ids.has(c.id));
    plan.push({ dir, expSlug, expTitle, entryDoc, doc, items, prevById });
  }

  const totalConfigs = plan.reduce((acc, p) => acc + p.items.length, 0);
  console.log(`[render-configs] Found ${totalConfigs} config(s) across ${plan.length} experiment(s)`);
  if (opts.dryRun) {
    for (const p of plan) {
      console.log(`  ${p.dir} (${p.items.length}): ${p.items.map((c) => c.id).join(', ')}`);
    }
    return;
  }

  const pw = await loadPlaywright();
  const server = await startStaticServer();
  const localTfjs = findLocalTfjsPath();
  const browser = await pw.chromium.launch({
    headless: true,
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
    ],
  });

  let renderedCount = 0;
  let skippedCount = 0;

  try {
    for (const p of plan) {
      const expDir = path.join(EXPERIMENTS_DIR, p.dir);
      const rendersDir = path.join(expDir, 'configs', 'renders');
      mkdirSync(rendersDir, { recursive: true });
      const resultsById = new Map(p.prevById);

      for (const cfg of p.items) {
        const outRenderPath = path.join(rendersDir, `${cfg.id}.webp`);
        const h = configHash(cfg);
        const existing = p.prevById.get(cfg.id);
        if (opts.onlyMissing && existing && existing.hash === h && existsSync(outRenderPath)) {
          skippedCount += 1;
          continue;
        }
        process.stdout.write(`  [render] ${p.dir}/${cfg.id} ... `);
        const item = await renderOneConfig({
          browser,
          baseUrl: server.baseUrl,
          expDirName: p.dir,
          expSlug: p.expSlug,
          cfg,
          outRenderPath,
          opts,
          localTfjs,
        });
        resultsById.set(cfg.id, item);
        renderedCount += 1;
        console.log(`${item.metrics.renderMs}ms (err=${item.metrics.consoleErrors})`);
      }

      // Preserve order from configs.json
      const ordered = p.doc.configs
        .map((c) => resultsById.get(c.id))
        .filter(Boolean);

      const expManifest = {
        $schema: 'cognotik-math-configs-manifest/v1',
        experiment: p.expSlug,
        dir: p.dir,
        title: p.expTitle,
        generatedAt: new Date().toISOString(),
        configs: ordered,
      };
      writeFileSync(
        path.join(expDir, 'configs', 'manifest.json'),
        JSON.stringify(expManifest, null, 2) + '\n',
        'utf8',
      );
    }
  } finally {
    await browser.close();
    await server.stop();
  }

  // Build site-wide aggregated configs-index.json from ALL experiments' configs/manifest.json
  const allDirs = readdirSync(EXPERIMENTS_DIR)
    .filter((d) => statSync(path.join(EXPERIMENTS_DIR, d)).isDirectory())
    .sort();
  const zooExperiments = [];
  let totalIndexed = 0;

  for (const dir of allDirs) {
    const m = readJsonIfExists(path.join(EXPERIMENTS_DIR, dir, 'configs', 'manifest.json'));
    if (!m || !Array.isArray(m.configs) || m.configs.length === 0) continue;
    const entryDoc = readJsonIfExists(path.join(EXPERIMENTS_DIR, dir, 'entry.json')) || {};
    const slug = m.experiment || entryDoc.id || canonicalSlug(dir);
    zooExperiments.push({
      id: slug,
      dir,
      title: entryDoc.title || m.title || dir,
      icon: entryDoc.icon || '',
      description: entryDoc.description || entryDoc.pitch || '',
      localExploreHref: `experiments/${dir}/index.html`,
      publicExploreHref: `/${slug}/explore/`,
      localCompanionHref: `companion/${slug}/index.html`,
      publicCompanionHref: `/${slug}/`,
      configs: m.configs.map((c) => ({
        ...c,
        localRender: `experiments/${dir}/${c.render}`,
        publicRender: `/${slug}/explore/${c.render}`,
      })),
    });
    totalIndexed += m.configs.length;
  }

  const indexDoc = {
    $schema: 'cognotik-math-zoo-index/v1',
    generatedAt: new Date().toISOString(),
    experimentCount: zooExperiments.length,
    configCount: totalIndexed,
    experiments: zooExperiments,
  };
  writeFileSync(
    path.join(MATH_ROOT, 'configs-index.json'),
    JSON.stringify(indexDoc, null, 2) + '\n',
    'utf8',
  );

  console.log(
    `[render-configs] Done: ${renderedCount} rendered, ${skippedCount} skipped. Wrote configs-index.json (${totalIndexed} configs across ${zooExperiments.length} experiments).`,
  );
}

main().catch((err) => {
  console.error('[render-configs] Fatal:', err);
  process.exit(1);
});
