/**
 * Shared Node.js helpers for Math experiment CLIs (`tools/cli.mjs`):
 * - Parses `cognotik-math-config/v1` JSON envelopes, flat JSON files, or share URLs (`#...` / `#cfg=z:...`)
 * - Builds canonical `cognotik-math-config/v1` envelopes and relative live experiment URLs
 * - Loads/saves/validates `docs/education/recipes.json` (`cognotik-math-recipes/v1`)
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { deflateRawSync, inflateRawSync } from 'node:zlib';

export const CONFIG_SCHEMA_URI = 'cognotik-math-config/v1';
export const RECIPES_SCHEMA_URI = 'cognotik-math-recipes/v1';

const RESERVED_LAUNCH_KEYS = new Set([
  'preset',
  'autoplay',
  'play',
  'warmup',
  'steps',
  'hud',
  'settings',
  'tab',
  'theme',
  'seed',
  'cfg',
  'v',
]);

function base64UrlEncode(buf) {
  return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(str) {
  const norm = str.replace(/-/g, '+').replace(/_/g, '/');
  const pad = norm.length % 4 === 0 ? '' : '='.repeat(4 - (norm.length % 4));
  return Buffer.from(norm + pad, 'base64');
}

export function decodeCompressedToken(token) {
  if (!token || typeof token !== 'string') return null;
  if (token.startsWith('z:')) {
    const raw = inflateRawSync(base64UrlDecode(token.slice(2)));
    return JSON.parse(raw.toString('utf8'));
  }
  if (token.startsWith('j:')) {
    return JSON.parse(base64UrlDecode(token.slice(2)).toString('utf8'));
  }
  return JSON.parse(token);
}

export function encodeCompressedToken(obj) {
  const raw = deflateRawSync(Buffer.from(JSON.stringify(obj), 'utf8'));
  return 'z:' + base64UrlEncode(raw);
}

function coerceScalar(v) {
  if (v === 'true') return true;
  if (v === 'false') return false;
  if (v !== '' && !Number.isNaN(Number(v)) && /^-?\d+(\.\d+)?(e[+-]?\d+)?$/i.test(v)) {
    return Number(v);
  }
  return v;
}

/**
 * Parse a share URL (`https://...#a=1`, `index.html?preset=x#a=1`, `#a=1`, or `?a=1`)
 * into `{ params, preset, launchFlags, version }`.
 */
export function parseShareUrl(urlStr) {
  const trimmed = String(urlStr || '').trim();
  const u = /^https?:\/\//i.test(trimmed)
    ? new URL(trimmed)
    : new URL(trimmed.startsWith('?') || trimmed.startsWith('#') ? trimmed : `?${trimmed}`, 'https://local.invalid/');
  const sp = u.searchParams;
  const hp = new URLSearchParams(u.hash.replace(/^#/, ''));

  const launchFlags = {};
  const preset = hp.get('preset') || sp.get('preset') || undefined;
  const autoplayRaw = hp.get('autoplay') ?? sp.get('autoplay') ?? hp.get('play') ?? sp.get('play');
  if (autoplayRaw !== null) launchFlags.autoplay = autoplayRaw === '1' || autoplayRaw === 'true';
  const warmupRaw = hp.get('warmup') ?? sp.get('warmup') ?? hp.get('steps') ?? sp.get('steps');
  if (warmupRaw !== null && Number.isFinite(Number(warmupRaw))) {
    launchFlags.warmup = Math.max(0, Math.round(Number(warmupRaw)));
  }
  const hud = hp.get('hud') || sp.get('hud');
  if (hud) launchFlags.hud = hud;
  const seed = hp.get('seed') || sp.get('seed');
  if (seed !== null) launchFlags.seed = coerceScalar(seed);

  let params = {};
  let version = Number.parseInt(hp.get('v') || sp.get('v') || '1', 10) || 1;
  let effectivePreset = preset;

  const cfgToken = hp.get('cfg') || sp.get('cfg');
  if (cfgToken) {
    const decoded = decodeCompressedToken(cfgToken);
    if (decoded && typeof decoded === 'object') {
      if (decoded.v) version = decoded.v;
      if (decoded.preset && !effectivePreset) effectivePreset = decoded.preset;
      params = decoded.params && typeof decoded.params === 'object' ? { ...decoded.params } : { ...decoded };
    }
  }

  for (const [k, v] of sp.entries()) {
    if (!RESERVED_LAUNCH_KEYS.has(k)) params[k] = coerceScalar(v);
  }
  for (const [k, v] of hp.entries()) {
    if (!RESERVED_LAUNCH_KEYS.has(k)) params[k] = coerceScalar(v);
  }
  if (launchFlags.seed !== undefined && params.seed === undefined) {
    params.seed = launchFlags.seed;
  }

  return { params, preset: effectivePreset, launchFlags, version };
}

/**
 * Load a configuration from either a JSON file path (envelope or flat params),
 * inline JSON string, or a share URL (`#...` / `?preset=...`).
 */
export function loadConfigInput(input) {
  const raw = String(input || '').trim();
  if (!raw) throw new Error('Empty --config input');

  if (/^https?:\/\//i.test(raw) || raw.startsWith('#') || raw.startsWith('?') || raw.includes('#')) {
    if (!existsSync(raw)) {
      return parseShareUrl(raw);
    }
  }

  let text = raw;
  if (!raw.startsWith('{')) {
    const resolved = path.resolve(raw);
    if (!existsSync(resolved)) {
      throw new Error(`Config file not found: ${resolved}`);
    }
    text = readFileSync(resolved, 'utf8');
  }

  const parsed = JSON.parse(text);
  if (parsed && typeof parsed === 'object' && parsed.params && typeof parsed.params === 'object') {
    return {
      experiment: parsed.experiment,
      version: parsed.v || 1,
      name: parsed.name,
      preset: parsed.preset || undefined,
      params: { ...parsed.params },
      launchFlags: parsed.launchFlags || {},
    };
  }
  if (parsed && typeof parsed === 'object') {
    return {
      version: 1,
      params: { ...parsed },
      launchFlags: {},
    };
  }
  throw new Error('Invalid config JSON: expected an object');
}

/**
 * Build a canonical cognotik-math-config/v1 envelope.
 */
export function buildConfigEnvelope({ experiment, version = 1, name, preset, params = {} }) {
  return {
    $schema: CONFIG_SCHEMA_URI,
    experiment,
    v: version,
    ...(name ? { name } : {}),
    ...(preset ? { preset } : {}),
    params,
  };
}

/**
 * Build a relative share URL (e.g. `../../index.html?autoplay=1#k=1&gamma=0.25`)
 * from a parameter diff and optional launch flags.
 */
export function buildShareUrl({
  baseHref = '../../index.html',
  params = {},
  preset,
  autoplay,
  warmup,
  hud,
  seed,
  version = 1,
  compressThreshold = 1200,
}) {
  const sp = new URLSearchParams();
  if (preset) sp.set('preset', String(preset));
  if (autoplay === true) sp.set('autoplay', '1');
  else if (autoplay === false) sp.set('autoplay', '0');
  if (typeof warmup === 'number' && warmup > 0) sp.set('warmup', String(Math.round(warmup)));
  if (hud) sp.set('hud', String(hud));
  if (seed !== undefined && seed !== null && params.seed === undefined) sp.set('seed', String(seed));

  const hp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null) continue;
    if (typeof v === 'object') {
      hp.set(k, JSON.stringify(v));
    } else if (typeof v === 'boolean') {
      hp.set(k, v ? '1' : '0');
    } else {
      hp.set(k, String(v));
    }
  }

  let hashStr = hp.toString();
  if (hashStr.length >= compressThreshold) {
    hashStr = `cfg=${encodeCompressedToken({ v: version, ...(preset ? { preset } : {}), params })}`;
  }
  const q = sp.toString();
  return `${baseHref}${q ? `?${q}` : ''}${hashStr ? `#${hashStr}` : ''}`;
}

export function loadRecipesFile(filePath) {
  const resolved = path.resolve(filePath);
  if (!existsSync(resolved)) {
    throw new Error(`Recipes file not found: ${resolved}`);
  }
  const parsed = JSON.parse(readFileSync(resolved, 'utf8'));
  if (!parsed || !Array.isArray(parsed.recipes)) {
    throw new Error(`Invalid recipes catalog at ${resolved}`);
  }
  return parsed;
}

export function writeRecipesFile(filePath, catalog) {
  const resolved = path.resolve(filePath);
  mkdirSync(path.dirname(resolved), { recursive: true });
  writeFileSync(resolved, JSON.stringify(catalog, null, 2) + '\n', 'utf8');
  return resolved;
}
