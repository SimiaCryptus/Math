#!/usr/bin/env node
/**
 * Repo-wide verification of all Math/experiments/* recipe catalogs, CLIs,
 * educational docs, and config-linked demo reports.
 *
 * Usage:
 *   node scripts/verify-recipes.mjs
 *   node scripts/verify-recipes.mjs --skip-cli
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MATH_ROOT = path.resolve(__dirname, '..');
const EXPERIMENTS_DIR = path.join(MATH_ROOT, 'experiments');
const SKIP_CLI = process.argv.includes('--skip-cli');

const slugs = readdirSync(EXPERIMENTS_DIR)
  .filter((name) => statSync(path.join(EXPERIMENTS_DIR, name)).isDirectory())
  .sort();

let passed = 0;
let failed = 0;

for (const slug of slugs) {
  const dir = path.join(EXPERIMENTS_DIR, slug);
  const issues = [];

  const cliPath = path.join(dir, 'tools', 'cli.mjs');
  const recipesPath = path.join(dir, 'docs', 'education', 'recipes.json');
  const demoIndexPath = path.join(dir, 'demo', 'series', 'index.html');

  if (!existsSync(cliPath)) issues.push('missing tools/cli.mjs');
  if (!existsSync(recipesPath)) issues.push('missing docs/education/recipes.json');
  if (!existsSync(demoIndexPath)) issues.push('missing demo/series/index.html');

  let recipeCount = 0;
  if (existsSync(recipesPath)) {
    try {
      const cat = JSON.parse(readFileSync(recipesPath, 'utf8'));
      if (cat.$schema !== 'cognotik-math-recipes/v1') {
        issues.push(`unexpected recipes $schema: ${cat.$schema}`);
      }
      if (!Array.isArray(cat.recipes) || cat.recipes.length < 4) {
        issues.push(`expected >= 4 recipes, found ${cat.recipes?.length ?? 0}`);
      } else {
        recipeCount = cat.recipes.length;
        for (const r of cat.recipes) {
          if (!r.id || !r.title || !r.envelope || !r.url) {
            issues.push(`recipe ${r.id || '(unnamed)'} missing required fields`);
          }
        }
      }
    } catch (err) {
      issues.push(`failed to parse recipes.json: ${err.message}`);
    }
  }

  if (!SKIP_CLI && existsSync(cliPath) && existsSync(recipesPath)) {
    try {
      execFileSync(
        process.execPath,
        [cliPath, 'verify', '--recipes', recipesPath],
        { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'], timeout: 180_000 },
      );
    } catch (err) {
      const stderr = err.stderr ? String(err.stderr).trim().split('\n').slice(-3).join(' | ') : err.message;
      issues.push(`CLI verify failed: ${stderr}`);
    }
  }

  // Verify at least one episode HTML report contains config links
  const seriesDir = path.join(dir, 'demo', 'series');
  if (existsSync(seriesDir)) {
    const epDirs = readdirSync(seriesDir).filter((n) =>
      statSync(path.join(seriesDir, n)).isDirectory(),
    );
    let linkedReports = 0;
    for (const ep of epDirs) {
      const htmlPath = path.join(seriesDir, ep, 'index.html');
      if (existsSync(htmlPath)) {
        const html = readFileSync(htmlPath, 'utf8');
        if (html.includes('Open in Experiment')) linkedReports += 1;
      }
    }
    if (epDirs.length > 0 && linkedReports === 0) {
      issues.push('demo/series episode HTML reports missing config links ("Open in Experiment")');
    }
  }

  if (issues.length === 0) {
    passed += 1;
    console.log(`PASS  ${slug} (${recipeCount} recipes)`);
  } else {
    failed += 1;
    console.error(`FAIL  ${slug}: ${issues.join('; ')}`);
  }
}

console.log(`\nRecipe & CLI verification: ${passed} passed, ${failed} failed (of ${slugs.length})`);
if (failed > 0) process.exit(1);
