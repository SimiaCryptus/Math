#!/usr/bin/env node
/* ─────────────────────────────────────────────────────────────
     Sitemap generator for Mathematical Explorations
     - Driven by manifest.json + canonical top-level reference pages
       + linked subpages (demo series episodes & interactive subviews)
     - Excludes unlinked build/composition/research-report artifacts
     - Zero runtime dependencies (Node core only)
     Usage: node scripts/generate-sitemap.js [--base https://your.site]
     ───────────────────────────────────────────────────────────── */

import { createRequire } from 'module';
import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const { mapLocalPathToPublicKey, publicKeyToUrlPath } = require('./url-routes.cjs');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

// Base URL: override with `--base https://example.com`
const baseArgIdx = process.argv.indexOf('--base');
const BASE_URL = (
  baseArgIdx !== -1 && process.argv[baseArgIdx + 1]
    ? process.argv[baseArgIdx + 1]
    : 'https://math.cognotik.com'
).replace(/\/+$/, '');

function isExternal(u) {
  return /^[a-z][a-z0-9+.-]*:/i.test(String(u || '')) || String(u || '').startsWith('//');
}

function normalizePosix(p) {
  const out = [];
  for (const part of String(p || '').split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') {
      if (out.length) out.pop();
      continue;
    }
    out.push(part);
  }
  return out.join('/');
}

function resolveRef(dir, ref) {
  if (!ref || isExternal(ref)) return '';
  const clean = String(ref).split(/[?#]/)[0];
  if (!clean) return '';
  if (clean.startsWith('/')) return normalizePosix(clean.slice(1));
  return normalizePosix(dir ? `${dir}/${clean}` : clean);
}

function toCanonicalUrl(relFile) {
  const rel = relFile.split(path.sep).join('/').replace(/^\/+/, '');
  const mapped = mapLocalPathToPublicKey(rel);
  if (!mapped) return null;
  return BASE_URL + publicKeyToUrlPath(mapped);
}

function xmlEscape(s) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function fileLastmod(relFile) {
  try {
    const stat = await fs.stat(path.join(ROOT, relFile));
    if (!stat.isFile()) return null;
    return stat.mtime.toISOString().split('T')[0];
  } catch {
    return null;
  }
}

/** Extract local relative `.html` hrefs from an HTML file. */
async function extractLinkedHtmlFiles(relHtmlFile) {
  try {
    const html = await fs.readFile(path.join(ROOT, relHtmlFile), 'utf8');
    const dir = path.posix.dirname(relHtmlFile);
    const out = new Set();
    const re = /href\s*=\s*["']([^"'#?]+\.html?)(?:[?#][^"']*)?["']/gi;
    let m;
    while ((m = re.exec(html)) !== null) {
      const raw = m[1];
      if (!raw || isExternal(raw) || raw.startsWith('/')) continue;
      const resolved = resolveRef(dir === '.' ? '' : dir, raw);
      if (resolved) out.add(resolved);
    }
    return [...out];
  } catch {
    return [];
  }
}

async function main() {
  const urlMap = new Map();

  async function addUrl(relFile, priority, changefreq = 'monthly') {
    const lastmod = await fileLastmod(relFile);
    if (!lastmod) return;
    const loc = toCanonicalUrl(relFile);
    if (!loc) return;
    const existing = urlMap.get(loc);
    if (!existing || parseFloat(priority) > parseFloat(existing.priority)) {
      urlMap.set(loc, { loc, lastmod, priority, changefreq });
    }
  }

  // 1. Core hub & reference pages linked from global navigation
  await addUrl('index.html', '1.0', 'weekly');
  await addUrl('companion/index.html', '0.9', 'weekly');
  await addUrl('glossary/index.html', '0.7', 'monthly');
  await addUrl('analysis/theory/index.html', '0.7', 'monthly');
  await addUrl('analysis/knowledge/index.html', '0.7', 'monthly');

  // 2. Manifest-driven companion landing pages, video pages, live apps, and linked demo series
  const manifestPath = path.join(ROOT, 'manifest.json');
  const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
  const manifestEntries = (manifest.entries || []).filter(
    (e) => e && !e.hidden && e.id && e.href && e.title
  );

  for (const entry of manifestEntries) {
    const id = encodeURIComponent(entry.id);
    const dir = entry.dir || '';

    // Companion landing page
    const companionRel = `companion/${id}/index.html`;
    await addUrl(companionRel, '0.85', 'monthly');

    // Include linked research reports / sub-pages referenced from the companion landing page (e.g. results/*/report.html)
    const companionLinks = await extractLinkedHtmlFiles(companionRel);
    for (const sub of companionLinks) {
      if (dir && !sub.startsWith(dir + '/')) continue;
      if (sub.includes('/demo/main-video/') || sub.includes('/e2e/')) continue;
      await addUrl(sub, '0.6', 'monthly');
    }

    // Companion video page (if present)
    if (entry.video) {
      await addUrl(`companion/${id}/video/index.html`, '0.65', 'monthly');
    }

    // Live experiment / essay page
    if (entry.href && !isExternal(entry.href)) {
      const appRel = resolveRef(dir, entry.href);
      if (appRel) {
        await addUrl(appRel, '0.8', 'monthly');
        // Include direct sub-pages explicitly linked by the essay/app HTML (e.g. primegen views)
        const subLinks = await extractLinkedHtmlFiles(appRel);
        for (const sub of subLinks) {
          if (dir && !sub.startsWith(dir + '/')) continue;
          if (sub.includes('/demo/main-video/') || sub.includes('/e2e/')) continue;
          await addUrl(sub, '0.6', 'monthly');
        }
      }
    }

    // Demo series index + directly linked episode walkthrough pages
    if (entry.demo && !isExternal(entry.demo)) {
      const demoRel = resolveRef(dir, entry.demo);
      if (demoRel) {
        await addUrl(demoRel, '0.7', 'monthly');
        const seriesDirRel = path.posix.dirname(demoRel);
        try {
          const subs = await fs.readdir(path.join(ROOT, seriesDirRel), { withFileTypes: true });
          for (const sub of subs) {
            if (!sub.isDirectory()) continue;
            await addUrl(path.posix.join(seriesDirRel, sub.name, 'index.html'), '0.55', 'monthly');
          }
        } catch {
          // ignore
        }
      }
    }
  }

  const entries = [...urlMap.values()].sort(
    (a, b) => parseFloat(b.priority) - parseFloat(a.priority) || a.loc.localeCompare(b.loc)
  );

  const body = entries
    .map(
      (e) =>
        '  <url>\n' +
        `    <loc>${xmlEscape(e.loc)}</loc>\n` +
        `    <lastmod>${e.lastmod}</lastmod>\n` +
        `    <changefreq>${e.changefreq}</changefreq>\n` +
        `    <priority>${e.priority}</priority>\n` +
        '  </url>'
    )
    .join('\n');

  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    body +
    '\n</urlset>\n';

  const outPath = path.join(ROOT, 'sitemap.xml');
  await fs.writeFile(outPath, xml, 'utf8');
  console.log(`✓ sitemap.xml written with ${entries.length} URLs (base: ${BASE_URL})`);
}

main().catch((err) => {
  console.error('Sitemap generation failed:', err);
  process.exit(1);
});
