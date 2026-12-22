#!/usr/bin/env node
'use strict';

/**
 * Fast, incremental S3 sync for math.cognotik.com.
 *
 * - Recursively walks the project tree, honoring gitignore-style patterns
 *   (`name/` matches at any depth, including inside submodules).
 * - Skips no-op uploads using S3 object Size + ETag (MD5), accelerated by a
 *   local mtime+size hash cache in os.tmpdir() so unchanged files are neither
 *   re-read nor re-uploaded.
 * - Uploads changed/new files with bounded concurrency and streams large files.
 * - Optionally prunes remote objects that no longer exist locally (--prune).
 *
 * Usage:
 *   node scripts/s3-sync.cjs [--prune] [--dry-run] [--verbose] [--no-cache]
 *
 * Env:
 *   DEPLOY_BUCKET      - override target bucket (default: math.cognotik.com)
 *   DEPLOY_CONCURRENCY - parallel upload workers (default: 16)
 *   DEPLOY_VERBOSE     - same as --verbose when set to 1
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const ignore = require('ignore');
const mime = require('mime-types');
const { mapLocalPathToPublicKey } = require('./url-routes.cjs');
const {
  S3Client,
  ListObjectsV2Command,
  PutObjectCommand,
  DeleteObjectsCommand,
  PutBucketCorsCommand,
} = require('@aws-sdk/client-s3');

const ROOT = path.resolve(__dirname, '..');
const BUCKET = process.env.DEPLOY_BUCKET || 'math.cognotik.com';
const PRUNE = process.argv.includes('--prune');
const DRY_RUN = process.argv.includes('--dry-run');
const VERBOSE = process.argv.includes('--verbose') || process.env.DEPLOY_VERBOSE === '1';
const NO_CACHE = process.argv.includes('--no-cache');
const CONCURRENCY = Math.max(1, Number(process.env.DEPLOY_CONCURRENCY) || 16);
const STREAM_THRESHOLD = 5 * 1024 * 1024; // 5 MiB

// gitignore semantics:
// - `name/` (trailing slash only) matches a directory at ANY depth.
// - `name/**` (slash in the middle) is anchored to the repo root.
const IGNORE_PATTERNS = [
  // Directories excluded at ANY depth (including inside submodules)
  'node_modules/',
  '.pnpm/',
  '.git/',
  '.lake/',
  '.venv/',
  '.agents/',
  '.tts-cache/',
  '.fixture-cache/',
  '.cache/',
  '__pycache__/',
  'target/',
  'e2e/',
  'test/',
  'tests/',
  '__tests__/',
  'test-results/',
  'playwright-report/',
  'coverage/',
  'logs/',
  'terraform/',
  'android-twa/',
  'scripts/',
  'compositions/',
  // Root-only directories (nested submodule demo/ and docs/ are published)
  'public/**',
  'docs/**',
  'demo/**',
  // Hidden files & directories at any depth
  '.*/',
  '.*',
  // Dev/build/repo metadata files at any depth
  'package.json',
  'package-lock.json',
  'pnpm-lock.yaml',
  'yarn.lock',
  'tsconfig.json',
  'tsconfig.*.json',
  'webpack.config.js',
  'vite.config.*',
  'vitest.config.*',
  'playwright.config.*',
  'eslint.config.*',
  'Cargo.toml',
  'Cargo.lock',
  '*.sh',
  '*.iml',
  'LICENSE',
];

const ig = ignore().add(IGNORE_PATTERNS);
const s3 = new S3Client({});

const log = (...a) => console.log(...a);
const vlog = (...a) => VERBOSE && console.log('  [verbose]', ...a);
const walkStats = { ignored: 0, brokenLinks: 0, cycles: 0 };

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
}

function walk(dir, base = '', ancestors = new Set()) {
  let real;
  try {
    real = fs.realpathSync(dir);
  } catch {
    return [];
  }
  if (ancestors.has(real)) {
    walkStats.cycles++;
    console.warn(`  warn: skipping symlink cycle: ${base || '.'}`);
    return [];
  }
  const chain = new Set(ancestors).add(real);

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const relPath = path.posix.join(base, entry.name);
    const fullPath = path.join(dir, entry.name);

    let isDir = entry.isDirectory();
    let isFile = entry.isFile();
    if (entry.isSymbolicLink()) {
      try {
        const st = fs.statSync(fullPath);
        isDir = st.isDirectory();
        isFile = st.isFile();
      } catch {
        walkStats.brokenLinks++;
        console.warn(`  warn: skipping broken symlink: ${relPath}`);
        continue;
      }
    }

    const checkPath = isDir ? `${relPath}/` : relPath;
    if (ig.ignores(relPath) || ig.ignores(checkPath)) {
      walkStats.ignored++;
      vlog(`ignored ${checkPath}`);
      continue;
    }
    if (isDir) {
      files.push(...walk(fullPath, relPath, chain));
    } else if (isFile) {
      files.push(relPath);
    }
  }
  return files;
}

function cacheFilePath() {
  const key = crypto.createHash('sha1').update(`${ROOT}|${BUCKET}`).digest('hex').slice(0, 12);
  return path.join(os.tmpdir(), `cognotik-s3-sync-${key}.json`);
}

function loadHashCache() {
  if (NO_CACHE) return {};
  try {
    return JSON.parse(fs.readFileSync(cacheFilePath(), 'utf8')) || {};
  } catch {
    return {};
  }
}

function saveHashCache(cache) {
  if (NO_CACHE) return;
  try {
    const p = cacheFilePath();
    const tmp = `${p}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(cache));
    fs.renameSync(tmp, p);
  } catch {
    // Non-fatal: cache is purely an optimization
  }
}

function md5File(filePath, size) {
  if (size <= STREAM_THRESHOLD) {
    return Promise.resolve(crypto.createHash('md5').update(fs.readFileSync(filePath)).digest('hex'));
  }
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('md5');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

async function listRemoteObjects() {
  const objects = new Map();
  let ContinuationToken;
  do {
    const res = await s3.send(
      new ListObjectsV2Command({
        Bucket: BUCKET,
        ContinuationToken,
      })
    );
    for (const obj of res.Contents || []) {
      objects.set(obj.Key, {
        etag: (obj.ETag || '').replace(/"/g, ''),
        size: obj.Size,
      });
    }
    ContinuationToken = res.IsTruncated ? res.NextContinuationToken : undefined;
  } while (ContinuationToken);
  return objects;
}

async function upload(key, filePath, size, reason) {
  const contentType = mime.lookup(filePath) || 'application/octet-stream';
  if (DRY_RUN) {
    log(`  [dry-run] would upload (${reason}): ${key}`);
    return;
  }
  const body = size > STREAM_THRESHOLD ? fs.createReadStream(filePath) : fs.readFileSync(filePath);
  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: body,
      ContentLength: size,
      ContentType: contentType,
    })
  );
  log(`uploaded (${reason}): ${key}`);
}

async function ensureCors() {
  if (DRY_RUN) {
    log('[dry-run] would apply CORS configuration.');
    return;
  }
  await s3.send(
    new PutBucketCorsCommand({
      Bucket: BUCKET,
      CORSConfiguration: {
        CORSRules: [
          {
            AllowedOrigins: ['*'],
            AllowedMethods: ['GET', 'HEAD'],
            AllowedHeaders: ['*'],
            ExposeHeaders: ['ETag'],
            MaxAgeSeconds: 3600,
          },
        ],
      },
    })
  );
  log('CORS configuration applied.');
}

async function runPool(items, concurrency, worker) {
  let next = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (true) {
      const idx = next++;
      if (idx >= items.length) break;
      await worker(items[idx]);
    }
  });
  await Promise.all(workers);
}

async function main() {
  const startMs = Date.now();
  log(`s3-sync: root=${ROOT} bucket=${BUCKET} prune=${PRUNE} dry-run=${DRY_RUN} concurrency=${CONCURRENCY}`);

  const localFiles = walk(ROOT);
  log(`Scanned ${localFiles.length} local file(s) (${walkStats.ignored} ignored).`);

  await ensureCors();
  const remoteObjects = await listRemoteObjects();
  log(`Remote bucket has ${remoteObjects.size} object(s).`);

  const prevCache = loadHashCache();
  const nextCache = {};
  const toUpload = [];
  let skipped = 0;
  let cacheHits = 0;

  for (const relPath of localFiles) {
    const fullPath = path.join(ROOT, relPath);
    const mappedKey = mapLocalPathToPublicKey(relPath.split(path.sep).join('/'));
    if (!mappedKey) continue;
    const key = mappedKey;
    const st = fs.statSync(fullPath);
    const remote = remoteObjects.get(key);

    if (!remote) {
      toUpload.push({ key, fullPath, size: st.size, reason: 'new' });
      continue;
    }

    if (remote.size !== st.size) {
      toUpload.push({ key, fullPath, size: st.size, reason: 'changed' });
      continue;
    }

    const cached = prevCache[relPath];
    let localHash;
    if (cached && cached.size === st.size && cached.mtimeMs === st.mtimeMs && cached.md5) {
      localHash = cached.md5;
      cacheHits++;
    } else {
      localHash = await md5File(fullPath, st.size);
    }
    nextCache[relPath] = { size: st.size, mtimeMs: st.mtimeMs, md5: localHash };

    // ETag matches MD5 for single-part PutObject uploads.
    if (remote.etag === localHash) {
      skipped++;
      continue;
    }

    toUpload.push({ key, fullPath, size: st.size, reason: 'changed' });
  }

  let uploadedBytes = 0;
  await runPool(toUpload, CONCURRENCY, async (item) => {
    await upload(item.key, item.fullPath, item.size, item.reason);
    uploadedBytes += item.size;
  });

  saveHashCache(nextCache);

  const elapsed = ((Date.now() - startMs) / 1000).toFixed(1);
  log(
    `Sync ${DRY_RUN ? 'plan' : 'complete'}: uploaded=${toUpload.length} (${formatBytes(uploadedBytes)}) ` +
    `skipped=${skipped} (hash-cache-hits=${cacheHits}) in ${elapsed}s`
  );

  if (PRUNE) {
    const localKeys = new Set(
      localFiles
        .map((f) => mapLocalPathToPublicKey(f.split(path.sep).join('/')))
        .filter(Boolean)
    );
    const toDelete = [...remoteObjects.keys()].filter((k) => !localKeys.has(k));

    if (toDelete.length === 0) {
      log('Nothing to prune.');
    } else if (DRY_RUN) {
      log(`[dry-run] would prune ${toDelete.length} stale object(s).`);
      for (const k of toDelete.slice(0, 50)) log(`  [dry-run] would delete: ${k}`);
      if (toDelete.length > 50) log(`  ... and ${toDelete.length - 50} more`);
    } else {
      log(`Pruning ${toDelete.length} stale object(s)...`);
      for (let i = 0; i < toDelete.length; i += 1000) {
        const chunk = toDelete.slice(i, i + 1000);
        await s3.send(
          new DeleteObjectsCommand({
            Bucket: BUCKET,
            Delete: { Objects: chunk.map((Key) => ({ Key })) },
          })
        );
        for (const key of chunk) {
          log(`deleted: ${key}`);
        }
      }
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
