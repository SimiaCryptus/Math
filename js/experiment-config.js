/* ==========================================================================
   Math/js/experiment-config.js — Shared config-centric controller for all
   interactive experiments under Math/experiments/.
   Implements schema validation, diff-from-defaults, hybrid URL linkability
   with deflate-raw compression fallback, history replaceState/pushState,
   reserved autoplay/hud/warmup/theme launch flags, named localStorage
   favorites, and two-way JSON copy/paste/import/export/drag-and-drop.
   See Math/EXPERIMENT_CONFIG_BEST_PRACTICES.md for the full specification.
   ========================================================================== */

export const CONFIG_SCHEMA_URI = 'cognotik-math-config/v1';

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

function isTypingTarget(el) {
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

function deepEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== typeof b || a === null || b === null) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    return a.every((v, i) => deepEqual(v, b[i]));
  }
  if (typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a);
    const kb = Object.keys(b);
    if (ka.length !== kb.length) return false;
    return ka.every((k) => Object.prototype.hasOwnProperty.call(b, k) && deepEqual(a[k], b[k]));
  }
  return false;
}

function cloneVal(v) {
  if (v === null || typeof v !== 'object') return v;
  if (typeof structuredClone === 'function') return structuredClone(v);
  return JSON.parse(JSON.stringify(v));
}

function roundPrecision(num, precision) {
  if (typeof precision !== 'number' || !Number.isFinite(num)) return num;
  const p = 10 ** precision;
  return Math.round(num * p) / p;
}

// ── Base64URL + native deflate-raw compression (zero dependencies) ────────

function bytesToBase64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(b64) {
  const norm = b64.replace(/-/g, '+').replace(/_/g, '/');
  const pad = norm.length % 4 === 0 ? '' : '='.repeat(4 - (norm.length % 4));
  const bin = atob(norm + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function encodeCompressedJson(obj) {
  const json = JSON.stringify(obj);
  const raw = new TextEncoder().encode(json);
  if (typeof CompressionStream === 'function') {
    try {
      const cs = new CompressionStream('deflate-raw');
      const writer = cs.writable.getWriter();
      writer.write(raw);
      writer.close();
      const buf = await new Response(cs.readable).arrayBuffer();
      return 'z:' + bytesToBase64Url(new Uint8Array(buf));
    } catch {
      /* fall back to uncompressed base64url JSON */
    }
  }
  return 'j:' + bytesToBase64Url(raw);
}

export async function decodeCompressedJson(token) {
  if (!token || typeof token !== 'string') return null;
  if (token.startsWith('z:') && typeof DecompressionStream === 'function') {
    const bytes = base64UrlToBytes(token.slice(2));
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    writer.write(bytes);
    writer.close();
    const buf = await new Response(ds.readable).arrayBuffer();
    return JSON.parse(new TextDecoder().decode(buf));
  }
  if (token.startsWith('j:')) {
    const bytes = base64UrlToBytes(token.slice(2));
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  // Legacy plain JSON in #cfg=
  return JSON.parse(token);
}

// ── Schema Coercion & Diff Utilities ──────────────────────────────────────

export function coerceField(def, raw) {
  if (raw === undefined || raw === null) return cloneVal(def.default);
  if (typeof def.parse === 'function') {
    try {
      const parsed = def.parse(raw);
      return parsed === undefined || parsed === null ? cloneVal(def.default) : parsed;
    } catch {
      return cloneVal(def.default);
    }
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
      return typeof def.precision === 'number' ? roundPrecision(out, def.precision) : out;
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
          return cloneVal(def.default);
        }
      }
      return raw && typeof raw === 'object' ? cloneVal(raw) : cloneVal(def.default);
    }
    case 'string':
    default:
      return String(raw);
  }
}

export function serializeField(def, val) {
  if (typeof def.serialize === 'function') return def.serialize(val);
  if (def.type === 'bool') return val ? '1' : '0';
  if (def.type === 'float' && typeof def.precision === 'number') {
    return String(roundPrecision(val, def.precision));
  }
  if (def.type === 'json') return JSON.stringify(val);
  return String(val);
}

export function defaultsFromSchema(schema) {
  const out = {};
  for (const [key, def] of Object.entries(schema)) {
    out[key] = cloneVal(def.default);
  }
  return out;
}

export function validateParams(schema, rawParams = {}, baseDefaults = null) {
  const base = baseDefaults ? cloneVal(baseDefaults) : defaultsFromSchema(schema);
  const unknownKeys = [];
  if (!rawParams || typeof rawParams !== 'object') return { params: base, unknownKeys };

  const aliasToProp = new Map();
  for (const [prop, def] of Object.entries(schema)) {
    aliasToProp.set(prop, prop);
    if (def.urlKey) aliasToProp.set(def.urlKey, prop);
  }

  for (const [k, v] of Object.entries(rawParams)) {
    const prop = aliasToProp.get(k);
    if (!prop) {
      if (!RESERVED_LAUNCH_KEYS.has(k)) unknownKeys.push(k);
      continue;
    }
    base[prop] = coerceField(schema[prop], v);
  }
  return { params: base, unknownKeys };
}

export function diffFromDefaults(schema, state, { base = null, includeCamera = false } = {}) {
  const ref = base || defaultsFromSchema(schema);
  const diff = {};
  for (const [prop, def] of Object.entries(schema)) {
    if (def.persist === false) continue;
    if (def.category === 'camera' && !includeCamera) continue;
    if (!(prop in state)) continue;
    const val = coerceField(def, state[prop]);
    if (!deepEqual(val, ref[prop])) {
      diff[prop] = val;
    }
  }
  return diff;
}

export function parseLaunchFlags(searchStr = '', hashStr = '') {
  const sp = new URLSearchParams(searchStr.replace(/^\?/, ''));
  const hp = new URLSearchParams(hashStr.replace(/^#/, ''));
  const get = (k) => (hp.has(k) ? hp.get(k) : sp.has(k) ? sp.get(k) : null);

  const rawPlay = get('autoplay') ?? get('play');
  let autoplay = null;
  if (rawPlay !== null) {
    const s = rawPlay.trim().toLowerCase();
    if (s === '1' || s === 'true' || s === 'yes') autoplay = true;
    else if (s === '0' || s === 'false' || s === 'no') autoplay = false;
  }

  const rawWarmup = get('warmup') ?? get('steps');
  const warmup =
    rawWarmup !== null && Number.isFinite(Number.parseInt(rawWarmup, 10))
      ? Math.max(0, Math.min(10000, Number.parseInt(rawWarmup, 10)))
      : 0;

  const rawHud = get('hud');
  const hud = ['full', 'min', 'hidden'].includes(rawHud) ? rawHud : null;

  const rawSettings = get('settings');
  const settings = ['open', 'dock', 'closed'].includes(rawSettings) ? rawSettings : null;

  return {
    preset: get('preset') || null,
    autoplay,
    warmup,
    hud,
    settings,
    tab: get('tab') || null,
    theme: get('theme') || null,
    seed: get('seed') || null,
  };
}

// ── Favorites Store (localStorage) ────────────────────────────────────────

function loadFavoritesStore(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return { v: 1, items: [] };
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.items)) return parsed;
  } catch {
    /* ignore */
  }
  return { v: 1, items: [] };
}

function saveFavoritesStore(key, store) {
  try {
    localStorage.setItem(key, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}

// ── Main Factory: createExperimentConfig ──────────────────────────────────

export function createExperimentConfig(options) {
  const {
    slug,
    version = 1,
    schema = {},
    presets = {},
    migrations = {},
    getState,
    applyState,
    onLaunchFlags,
    onVisibilityPause,
    onVisibilityResume,
    isRunning,
    debounceMs = 300,
    compressThreshold = 1200,
    warnLength = 2000,
  } = options;

  if (!slug) throw new Error('createExperimentConfig: slug is required');
  if (typeof getState !== 'function' || typeof applyState !== 'function') {
    throw new Error('createExperimentConfig: getState and applyState callbacks are required');
  }

  const favStorageKey = `exp:${slug}:favorites`;
  const baseTitle = typeof document !== 'undefined' ? document.title : slug;
  let activePreset = null;
  let activeFavoriteName = null;
  let currentSnapshot = defaultsFromSchema(schema);
  let debounceTimer = null;
  let suppressUrlSync = false;

  const toast = (msg, actionLabel, actionFn) => {
    if (typeof document === 'undefined') return;
    if (!actionLabel && window.ExperimentUI?.toast) {
      window.ExperimentUI.toast(msg);
      return;
    }
    let el = document.querySelector('.exp-toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'exp-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = '';
    const span = document.createElement('span');
    span.textContent = msg;
    el.appendChild(span);
    if (actionLabel && typeof actionFn === 'function') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'exp-toast-btn';
      btn.textContent = actionLabel;
      btn.addEventListener('click', () => {
        el.hidden = true;
        actionFn();
      });
      el.appendChild(btn);
    }
    el.hidden = false;
    clearTimeout(el._timer);
    el._timer = setTimeout(
      () => {
        el.hidden = true;
      },
      actionLabel ? 4500 : 2200
    );
  };

  function updateTitle(label) {
    if (typeof document === 'undefined') return;
    document.title = label ? `${label} — ${baseTitle}` : baseTitle;
  }

  function runMigrations(rawParams, fromVersion) {
    let params = cloneVal(rawParams || {});
    let v = Number.isFinite(fromVersion) ? fromVersion : 1;
    while (v < version) {
      if (typeof migrations[v] === 'function') {
        params = migrations[v](params) || params;
      }
      v++;
    }
    return params;
  }

  function presetBase(presetId) {
    const def = defaultsFromSchema(schema);
    if (!presetId || !presets[presetId]) return def;
    const p = presets[presetId].params || presets[presetId];
    return validateParams(schema, p, def).params;
  }

  function hasStructuralChange(prev, next) {
    for (const [prop, def] of Object.entries(schema)) {
      if (def.structural && !deepEqual(prev[prop], next[prop])) return true;
    }
    return false;
  }

  // ── URL Serialization & Deserialization ─────────────────────────────────

  function paramsToHashSync(state, { includeCamera = false } = {}) {
    const base = presetBase(activePreset);
    const diff = diffFromDefaults(schema, state, { base, includeCamera });
    const hp = new URLSearchParams();
    if (activePreset) hp.set('preset', activePreset);
    for (const [prop, val] of Object.entries(diff)) {
      const def = schema[prop];
      const key = def.urlKey || prop;
      hp.set(key, serializeField(def, val));
    }
    if (version > 1 && hp.toString()) hp.set('v', String(version));
    return hp.toString();
  }

  async function buildShareUrl({
    state = null,
    preset = activePreset,
    autoplay = false,
    hud = null,
    includeCamera = false,
    theme = null,
  } = {}) {
    const s = state || getState();
    const base = presetBase(preset);
    const diff = diffFromDefaults(schema, s, { base, includeCamera });

    const sp = new URLSearchParams();
    if (preset) sp.set('preset', preset);
    if (autoplay) sp.set('autoplay', '1');
    if (hud && hud !== 'full') sp.set('hud', hud);
    if (theme) sp.set('theme', theme);

    const hp = new URLSearchParams();
    for (const [prop, val] of Object.entries(diff)) {
      const def = schema[prop];
      hp.set(def.urlKey || prop, serializeField(def, val));
    }
    if (version > 1 && hp.toString()) hp.set('v', String(version));

    let hashStr = hp.toString();
    if (hashStr.length >= compressThreshold) {
      const payload = { v: version, ...(preset ? { preset } : {}), params: diff };
      const encoded = await encodeCompressedJson(payload);
      hashStr = `cfg=${encoded}`;
    }

    const origin =
      typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
    const q = sp.toString();
    return `${origin}${q ? `?${q}` : ''}${hashStr ? `#${hashStr}` : ''}`;
  }

  async function readFromUrl(searchStr = '', hashStr = '') {
    const flags = parseLaunchFlags(searchStr, hashStr);
    const sp = new URLSearchParams(searchStr.replace(/^\?/, ''));
    const hp = new URLSearchParams(hashStr.replace(/^#/, ''));

    let rawParams = {};
    let fromVersion = Number.parseInt(hp.get('v') || sp.get('v') || String(version), 10);
    let presetId = flags.preset;

    // 1. Compressed or JSON #cfg= payload
    const cfgToken = hp.get('cfg') || sp.get('cfg');
    if (cfgToken) {
      try {
        const decoded = await decodeCompressedJson(cfgToken);
        if (decoded && typeof decoded === 'object') {
          if (decoded.v) fromVersion = decoded.v;
          if (decoded.preset && !presetId) presetId = decoded.preset;
          rawParams =
            decoded.params && typeof decoded.params === 'object' ? decoded.params : decoded;
        }
      } catch {
        /* malformed #cfg= ignored gracefully */
      }
    }

    // 2. Flat query params (lower precedence) + hash params (higher precedence)
    for (const [k, v] of sp.entries()) {
      if (!RESERVED_LAUNCH_KEYS.has(k)) rawParams[k] = v;
    }
    for (const [k, v] of hp.entries()) {
      if (!RESERVED_LAUNCH_KEYS.has(k)) rawParams[k] = v;
    }
    if (flags.seed !== null && 'seed' in schema) {
      rawParams.seed = flags.seed;
    }

    const migrated = runMigrations(rawParams, fromVersion);
    const base = presetBase(presetId);
    const { params, unknownKeys } = validateParams(schema, migrated, base);
    return { params, preset: presetId, flags, unknownKeys };
  }

  function syncUrlNow({ push = false } = {}) {
    if (suppressUrlSync || typeof window === 'undefined') return;
    const state = getState();
    currentSnapshot = validateParams(schema, state).params;
    const hashStr = paramsToHashSync(currentSnapshot);
    const nextUrl = `${window.location.pathname}${window.location.search}${hashStr ? `#${hashStr}` : ''}`;
    const curUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextUrl === curUrl) return;
    try {
      if (push) window.history.pushState({ expConfig: true }, '', nextUrl);
      else window.history.replaceState({ expConfig: true }, '', nextUrl);
    } catch {
      /* restricted history API (e.g. file://) */
    }
  }

  function notifyChange({ push = false } = {}) {
    if (suppressUrlSync) return;
    if (push) {
      clearTimeout(debounceTimer);
      syncUrlNow({ push: true });
      return;
    }
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => syncUrlNow({ push: false }), debounceMs);
  }

  // ── Envelope Export & Import ────────────────────────────────────────────

  function toEnvelope({ diffOnly = true, includeCamera = false, name = activeFavoriteName } = {}) {
    const state = validateParams(schema, getState()).params;
    const base = diffOnly ? presetBase(activePreset) : null;
    const params = diffOnly ? diffFromDefaults(schema, state, { base, includeCamera }) : state;
    const env = {
      $schema: CONFIG_SCHEMA_URI,
      experiment: slug,
      v: version,
      ...(name ? { name } : {}),
      ...(activePreset ? { preset: activePreset } : {}),
      params,
    };
    return env;
  }

  function applyValidated(nextParams, { preset = null, label = null, push = true } = {}) {
    const structural = hasStructuralChange(currentSnapshot, nextParams);
    activePreset = preset;
    activeFavoriteName = label;
    currentSnapshot = cloneVal(nextParams);
    suppressUrlSync = true;
    try {
      applyState(cloneVal(nextParams), { structural, preset, label });
    } finally {
      suppressUrlSync = false;
    }
    updateTitle(label || (preset && presets[preset]?.label) || null);
    syncUrlNow({ push });
  }

  async function importFromText(text, { push = true } = {}) {
    const trimmed = String(text || '').trim();
    if (!trimmed) return { ok: false, error: 'Empty input' };

    // Accept full share URLs or hash strings directly!
    if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('#') || trimmed.startsWith('?')) {
      try {
        const u = trimmed.startsWith('http')
          ? new URL(trimmed)
          : new URL(trimmed, 'https://local.invalid/');
        const { params, preset, unknownKeys } = await readFromUrl(u.search, u.hash);
        applyValidated(params, { preset, push });
        toast(
          unknownKeys.length
            ? `Loaded link (${unknownKeys.length} unknown keys ignored)`
            : 'Configuration loaded from link'
        );
        return { ok: true, unknownKeys };
      } catch (err) {
        return { ok: false, error: err.message };
      }
    }

    // Parse JSON (envelope or bare flat object)
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return { ok: false, error: 'Invalid JSON' };
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: 'Expected a JSON object' };
    }
    if (parsed.experiment && parsed.experiment !== slug) {
      toast(`Warning: config is for "${parsed.experiment}", attempting import anyway`);
    }
    const rawParams = parsed.params && typeof parsed.params === 'object' ? parsed.params : parsed;
    const migrated = runMigrations(rawParams, parsed.v || 1);
    const base = presetBase(parsed.preset || null);
    const { params, unknownKeys } = validateParams(schema, migrated, base);
    applyValidated(params, { preset: parsed.preset || null, label: parsed.name || null, push });
    toast(
      unknownKeys.length
        ? `Imported JSON (${unknownKeys.length} unknown keys ignored)`
        : parsed.name
          ? `Loaded "${parsed.name}"`
          : 'Configuration imported'
    );
    return { ok: true, unknownKeys };
  }

  function applyPreset(presetId, { push = true } = {}) {
    if (!presets[presetId]) return false;
    const params = presetBase(presetId);
    applyValidated(params, { preset: presetId, label: presets[presetId].label || presetId, push });
    toast(`Preset: ${presets[presetId].label || presetId}`);
    return true;
  }

  function resetDefaults({ push = true } = {}) {
    const params = defaultsFromSchema(schema);
    applyValidated(params, { preset: null, label: null, push });
    toast('Defaults restored');
  }

  // ── Named Favorites API ─────────────────────────────────────────────────

  let favListeners = new Set();
  function emitFavs() {
    for (const fn of favListeners) {
      try {
        fn(favorites.list());
      } catch {
        /* ignore */
      }
    }
  }

  const favorites = {
    list() {
      const store = loadFavoritesStore(favStorageKey);
      return [...store.items].sort((a, b) => {
        if (Boolean(b.pinned) !== Boolean(a.pinned)) return b.pinned ? 1 : -1;
        return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
      });
    },
    save({ name, notes = '', id = null } = {}) {
      const store = loadFavoritesStore(favStorageKey);
      const cleanName = String(name || '').trim() || `Custom #${store.items.length + 1}`;
      const env = toEnvelope({ diffOnly: true, name: cleanName });
      const now = new Date().toISOString();
      const existing = id
        ? store.items.find((x) => x.id === id)
        : store.items.find((x) => x.name.toLowerCase() === cleanName.toLowerCase());
      let record;
      if (existing) {
        existing.name = cleanName;
        existing.notes = notes;
        existing.updatedAt = now;
        existing.v = env.v;
        existing.preset = env.preset || null;
        existing.params = env.params;
        record = existing;
      } else {
        record = {
          id: `fav-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: cleanName,
          notes,
          pinned: false,
          createdAt: now,
          updatedAt: now,
          v: env.v,
          preset: env.preset || null,
          params: env.params,
        };
        store.items.push(record);
      }
      if (!saveFavoritesStore(favStorageKey, store)) {
        toast('Could not save favorite (storage full or blocked)');
        return null;
      }
      activeFavoriteName = record.name;
      updateTitle(record.name);
      emitFavs();
      toast(`Saved "${record.name}"`);
      return record;
    },
    load(id) {
      const store = loadFavoritesStore(favStorageKey);
      const item = store.items.find((x) => x.id === id);
      if (!item) return false;
      const migrated = runMigrations(item.params, item.v || 1);
      const base = presetBase(item.preset || null);
      const { params } = validateParams(schema, migrated, base);
      applyValidated(params, { preset: item.preset || null, label: item.name, push: true });
      toast(`Loaded "${item.name}"`);
      return true;
    },
    togglePin(id) {
      const store = loadFavoritesStore(favStorageKey);
      const item = store.items.find((x) => x.id === id);
      if (!item) return;
      item.pinned = !item.pinned;
      saveFavoritesStore(favStorageKey, store);
      emitFavs();
    },
    remove(id) {
      const store = loadFavoritesStore(favStorageKey);
      const idx = store.items.findIndex((x) => x.id === id);
      if (idx === -1) return;
      const [removed] = store.items.splice(idx, 1);
      saveFavoritesStore(favStorageKey, store);
      emitFavs();
      toast(`Deleted "${removed.name}"`, 'Undo', () => {
        const s2 = loadFavoritesStore(favStorageKey);
        s2.items.push(removed);
        saveFavoritesStore(favStorageKey, s2);
        emitFavs();
      });
    },
    async copyLink(id, { autoplay = false } = {}) {
      const store = loadFavoritesStore(favStorageKey);
      const item = store.items.find((x) => x.id === id);
      if (!item) return '';
      const base = presetBase(item.preset || null);
      const { params } = validateParams(schema, runMigrations(item.params, item.v || 1), base);
      const url = await buildShareUrl({ state: params, preset: item.preset || null, autoplay });
      await copyText(url, autoplay ? 'Autoplay link copied' : 'Favorite link copied', url.length);
      return url;
    },
    exportLibrary() {
      const store = loadFavoritesStore(favStorageKey);
      const payload = { $schema: CONFIG_SCHEMA_URI, experiment: slug, kind: 'favorites', ...store };
      downloadJson(payload, `${slug}-favorites.json`);
      toast(`Exported ${store.items.length} favorite(s)`);
    },
    importLibrary(jsonText) {
      try {
        const parsed = JSON.parse(jsonText);
        if (!parsed || !Array.isArray(parsed.items)) return false;
        const store = loadFavoritesStore(favStorageKey);
        const byId = new Map(store.items.map((x) => [x.id, x]));
        let added = 0;
        for (const item of parsed.items) {
          if (!item || !item.name) continue;
          const id = item.id || `fav-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          byId.set(id, { ...item, id });
          added++;
        }
        store.items = [...byId.values()];
        saveFavoritesStore(favStorageKey, store);
        emitFavs();
        toast(`Imported ${added} favorite(s)`);
        return true;
      } catch {
        toast('Invalid favorites JSON file');
        return false;
      }
    },
    subscribe(fn) {
      favListeners.add(fn);
      return () => favListeners.delete(fn);
    },
  };

  // ── Clipboard & File Helpers ────────────────────────────────────────────

  async function copyText(text, okMsg, urlLen = 0) {
    try {
      await navigator.clipboard.writeText(text);
      if (urlLen > warnLength) {
        toast(`Link copied (${(urlLen / 1024).toFixed(1)} KB — consider Export JSON)`);
      } else {
        toast(okMsg);
      }
      return true;
    } catch {
      window.prompt('Copy to clipboard:', text);
      return false;
    }
  }

  function downloadJson(obj, filename) {
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ── Browser Integration (Hydration, History, Launch Flags, UI Wiring) ──

  async function hydrateFromLocation({ runLaunch = false } = {}) {
    if (typeof window === 'undefined') return;
    const { params, preset, flags } = await readFromUrl(
      window.location.search,
      window.location.hash
    );

    // Apply session-only theme override without overwriting mathx-theme
    if (flags.theme && typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', flags.theme);
      const lightSet = new Set(['light', 'paper', 'tiedye', 'candy']);
      document.documentElement.classList.toggle('theme-light', lightSet.has(flags.theme));
      document.dispatchEvent(
        new CustomEvent('themechange', {
          detail: { theme: flags.theme, light: lightSet.has(flags.theme) },
        })
      );
    }

    const app = document.querySelector('.exp-app');
    if (app && flags.hud) {
      app.dataset.hud = flags.hud;
    }
    if (window.ExperimentUI) {
      if (flags.settings === 'dock') {
        window.ExperimentUI.setDock('right');
        window.ExperimentUI.open();
      } else if (flags.settings === 'open' || flags.tab) {
        window.ExperimentUI.open();
      } else if (flags.settings === 'closed') {
        window.ExperimentUI.close();
      }
      if (flags.tab) {
        window.ExperimentUI.selectTab(
          flags.tab.startsWith('tab-') ? flags.tab : `tab-${flags.tab}`
        );
      }
    }

    activePreset = preset;
    currentSnapshot = cloneVal(params);
    suppressUrlSync = true;
    try {
      applyState(cloneVal(params), { structural: true, preset, initial: runLaunch });
    } finally {
      suppressUrlSync = false;
    }
    updateTitle(preset && presets[preset]?.label ? presets[preset].label : null);

    if (runLaunch && typeof onLaunchFlags === 'function') {
      const reducedMotion =
        window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      let effectiveAutoplay = flags.autoplay;
      if (effectiveAutoplay === true && reducedMotion) {
        effectiveAutoplay = false;
        toast('Autoplay paused (reduced motion) — press Space or ▶ to run');
      }
      onLaunchFlags({ ...flags, autoplay: effectiveAutoplay });
    }
  }

  function wireUI() {
    if (typeof document === 'undefined') return;
    const app = document.querySelector('.exp-app');
    if (!app) return;

    // 1. Preset grid mount (#exp-presets-mount)
    const presetMount = document.getElementById('exp-presets-mount');
    if (presetMount && Object.keys(presets).length) {
      presetMount.textContent = '';
      for (const [id, p] of Object.entries(presets)) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'exp-btn';
        btn.textContent = p.label || id;
        if (p.description) btn.dataset.tip = p.description;
        btn.addEventListener('click', () => applyPreset(id, { push: true }));
        presetMount.appendChild(btn);
      }
    }

    // 2. Favorites UI mount (#exp-favorites-mount)
    const favMount = document.getElementById('exp-favorites-mount');
    if (favMount) {
      favMount.innerHTML = `
        <div class="exp-fav-save-row">
          <input class="exp-input" id="exp-fav-name" type="text" placeholder="Favorite name…" aria-label="Favorite name" />
          <button class="exp-btn exp-btn-primary" id="exp-fav-save" type="button">★ Save</button>
        </div>
        <div class="exp-fav-list" id="exp-fav-list"></div>
        <div class="exp-btn-group">
          <button class="exp-btn exp-btn-ghost" id="exp-fav-export" type="button">Export Library</button>
          <button class="exp-btn exp-btn-ghost" id="exp-fav-import" type="button">Import Library</button>
          <input id="exp-fav-file" type="file" accept="application/json,.json" hidden />
        </div>
      `;
      const nameInp = favMount.querySelector('#exp-fav-name');
      const listEl = favMount.querySelector('#exp-fav-list');
      const favFile = favMount.querySelector('#exp-fav-file');

      const renderFavs = (items) => {
        listEl.textContent = '';
        if (!items.length) {
          const empty = document.createElement('p');
          empty.className = 'exp-note';
          empty.textContent = 'No saved favorites yet. Tune parameters and click ★ Save.';
          listEl.appendChild(empty);
          return;
        }
        for (const item of items) {
          const row = document.createElement('div');
          row.className = `exp-fav-item${item.pinned ? ' is-pinned' : ''}`;

          const loadBtn = document.createElement('button');
          loadBtn.type = 'button';
          loadBtn.className = 'exp-fav-load';
          loadBtn.textContent = `${item.pinned ? '📌 ' : ''}${item.name}`;
          loadBtn.title = `Load "${item.name}"`;
          loadBtn.addEventListener('click', () => favorites.load(item.id));

          const actions = document.createElement('div');
          actions.className = 'exp-fav-actions';

          const mkAct = (label, title, fn) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'exp-btn exp-btn-ghost';
            b.textContent = label;
            b.title = title;
            b.setAttribute('aria-label', title);
            b.addEventListener('click', fn);
            return b;
          };

          actions.appendChild(mkAct('📌', 'Pin or unpin', () => favorites.togglePin(item.id)));
          actions.appendChild(
            mkAct('🔗', 'Copy link', () => favorites.copyLink(item.id, { autoplay: false }))
          );
          actions.appendChild(
            mkAct('▶', 'Copy autoplay link', () => favorites.copyLink(item.id, { autoplay: true }))
          );
          actions.appendChild(mkAct('✕', 'Delete favorite', () => favorites.remove(item.id)));

          row.appendChild(loadBtn);
          row.appendChild(actions);
          listEl.appendChild(row);
        }
      };

      const doSave = () => {
        favorites.save({ name: nameInp.value });
        nameInp.value = '';
      };
      favMount.querySelector('#exp-fav-save').addEventListener('click', doSave);
      nameInp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') doSave();
      });
      favMount
        .querySelector('#exp-fav-export')
        .addEventListener('click', () => favorites.exportLibrary());
      favMount.querySelector('#exp-fav-import').addEventListener('click', () => favFile.click());
      favFile.addEventListener('change', async (e) => {
        const f = e.target.files?.[0];
        e.target.value = '';
        if (f) favorites.importLibrary(await f.text());
      });

      favorites.subscribe(renderFavs);
      renderFavs(favorites.list());
    }

    // 3. Share & JSON footer popovers (if present in .exp-popup-footer)
    const shareBtn = document.getElementById('btn-share-menu');
    const jsonBtn = document.getElementById('btn-json-menu');
    const popovers = [];

    function closePopovers() {
      for (const p of popovers) p.hidden = true;
    }

    if (shareBtn) {
      const anchor = shareBtn.parentElement;
      anchor.classList.add('exp-popover-anchor');
      const pop = document.createElement('div');
      pop.className = 'exp-share-popover';
      pop.hidden = true;
      pop.innerHTML = `
        <button class="exp-btn exp-btn-ghost" data-act="copy-link" type="button">🔗 Copy Link</button>
        <button class="exp-btn exp-btn-ghost" data-act="copy-autoplay" type="button">▶ Copy Autoplay Link</button>
        <div class="exp-popover-divider"></div>
        <label class="exp-popover-check"><input type="checkbox" data-opt="camera" /> Include camera view</label>
        <label class="exp-popover-check"><input type="checkbox" data-opt="clean-hud" /> Minimal HUD (?hud=min)</label>
      `;
      anchor.appendChild(pop);
      popovers.push(pop);

      shareBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const wasHidden = pop.hidden;
        closePopovers();
        pop.hidden = !wasHidden;
      });
      pop.addEventListener('click', async (e) => {
        const btn = e.target.closest('button[data-act]');
        if (!btn) return;
        const includeCamera = Boolean(pop.querySelector('[data-opt="camera"]').checked);
        const hud = pop.querySelector('[data-opt="clean-hud"]').checked ? 'min' : null;
        const autoplay = btn.dataset.act === 'copy-autoplay';
        const url = await buildShareUrl({ autoplay, hud, includeCamera });
        await copyText(url, autoplay ? 'Autoplay link copied' : 'Share link copied', url.length);
        pop.hidden = true;
      });
    }

    if (jsonBtn) {
      const anchor = jsonBtn.parentElement;
      anchor.classList.add('exp-popover-anchor');
      const pop = document.createElement('div');
      pop.className = 'exp-share-popover';
      pop.hidden = true;
      pop.innerHTML = `
        <button class="exp-btn exp-btn-ghost" data-act="copy-json" type="button">📋 Copy JSON</button>
        <button class="exp-btn exp-btn-ghost" data-act="paste-json" type="button">📥 Paste JSON / Link</button>
        <div class="exp-popover-divider"></div>
        <button class="exp-btn exp-btn-ghost" data-act="export-json" type="button">⭳ Export .json</button>
        <button class="exp-btn exp-btn-ghost" data-act="import-json" type="button">⭱ Import .json</button>
        <input type="file" accept="application/json,.json" hidden />
      `;
      anchor.appendChild(pop);
      popovers.push(pop);
      const fileInp = pop.querySelector('input[type="file"]');

      jsonBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const wasHidden = pop.hidden;
        closePopovers();
        pop.hidden = !wasHidden;
      });
      fileInp.addEventListener('change', async (e) => {
        const f = e.target.files?.[0];
        e.target.value = '';
        if (f) await importFromText(await f.text(), { push: true });
      });
      pop.addEventListener('click', async (e) => {
        const btn = e.target.closest('button[data-act]');
        if (!btn) return;
        const act = btn.dataset.act;
        pop.hidden = true;
        if (act === 'copy-json') {
          await copyText(
            JSON.stringify(toEnvelope({ diffOnly: true }), null, 2),
            'Config JSON copied'
          );
        } else if (act === 'paste-json') {
          let txt = '';
          try {
            txt = await navigator.clipboard.readText();
          } catch {
            txt = window.prompt('Paste config JSON or share link:') || '';
          }
          if (txt) {
            const res = await importFromText(txt, { push: true });
            if (!res.ok) toast(`Import failed: ${res.error}`);
          }
        } else if (act === 'export-json') {
          const env = toEnvelope({ diffOnly: false });
          const safeName = (activeFavoriteName || activePreset || 'config')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-');
          downloadJson(env, `${slug}-${safeName}.json`);
          toast('Exported config JSON');
        } else if (act === 'import-json') {
          fileInp.click();
        }
      });
    }

    document.addEventListener('click', (e) => {
      if (!e.target.closest?.('.exp-popover-anchor')) closePopovers();
    });

    // 4. Global Ctrl/Cmd+V paste (when not typing in an input)
    document.addEventListener('paste', async (e) => {
      if (isTypingTarget(e.target)) return;
      const txt = e.clipboardData?.getData('text/plain');
      if (!txt) return;
      const trimmed = txt.trim();
      if (trimmed.startsWith('{') || trimmed.includes('#') || trimmed.includes('?')) {
        const res = await importFromText(trimmed, { push: true });
        if (res.ok) e.preventDefault();
      }
    });

    // 5. Drag-and-drop .json file onto the experiment
    const dropOverlay = document.createElement('div');
    dropOverlay.className = 'exp-drop-overlay';
    dropOverlay.hidden = true;
    dropOverlay.innerHTML = '<div class="exp-drop-card">Drop .json config to load</div>';
    document.body.appendChild(dropOverlay);

    let dragDepth = 0;
    const isJsonDrag = (e) =>
      e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');

    document.addEventListener('dragenter', (e) => {
      if (!isJsonDrag(e)) return;
      dragDepth++;
      dropOverlay.hidden = false;
    });
    document.addEventListener('dragover', (e) => {
      if (!isJsonDrag(e)) return;
      e.preventDefault();
    });
    document.addEventListener('dragleave', () => {
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) dropOverlay.hidden = true;
    });
    document.addEventListener('drop', async (e) => {
      dragDepth = 0;
      dropOverlay.hidden = true;
      const file = e.dataTransfer?.files?.[0];
      if (!file || !file.name.toLowerCase().endsWith('.json')) return;
      e.preventDefault();
      const res = await importFromText(await file.text(), { push: true });
      if (!res.ok) toast(`Import failed: ${res.error}`);
    });

    // 6. H key toggles hidden HUD mode
    document.addEventListener('keydown', (e) => {
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key.toLowerCase() === 'h') {
        app.dataset.hud = app.dataset.hud === 'hidden' ? 'full' : 'hidden';
      }
    });

    // 7. Browser Back/Forward + cross-tab favorites sync + visibility auto-pause
    window.addEventListener('popstate', () => hydrateFromLocation({ runLaunch: false }));
    window.addEventListener('hashchange', () => hydrateFromLocation({ runLaunch: false }));
    window.addEventListener('storage', (e) => {
      if (e.key === favStorageKey) emitFavs();
    });

    let wasRunningBeforeHide = false;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (typeof isRunning === 'function' && isRunning()) {
          wasRunningBeforeHide = true;
          if (typeof onVisibilityPause === 'function') onVisibilityPause();
        }
      } else if (wasRunningBeforeHide) {
        wasRunningBeforeHide = false;
        if (typeof onVisibilityResume === 'function') onVisibilityResume();
      }
    });
  }

  wireUI();
  const ready = hydrateFromLocation({ runLaunch: true });

  function getDiff({ includeCamera = false } = {}) {
    const state = validateParams(schema, getState()).params;
    return diffFromDefaults(schema, state, { includeCamera });
  }

  async function buildShareSuffix(opts = {}) {
    const full = await buildShareUrl(opts);
    const qIdx = full.indexOf('?');
    const hIdx = full.indexOf('#');
    const cut = qIdx !== -1 ? qIdx : hIdx;
    return cut === -1 ? '' : full.slice(cut);
  }

  async function applyEnvelope(envelope, { push = false } = {}) {
    if (!envelope || typeof envelope !== 'object') {
      return { ok: false, error: 'Expected envelope object' };
    }
    return importFromText(JSON.stringify(envelope), { push });
  }

  const api = {
    slug,
    version,
    schema,
    presets,
    ready,
    getState: () => validateParams(schema, getState()).params,
    getDiff,
    notifyChange,
    syncUrlNow,
    buildShareUrl,
    buildShareSuffix,
    toEnvelope,
    getEnvelope: toEnvelope,
    applyEnvelope,
    importFromText,
    applyPreset,
    resetDefaults,
    favorites,
  };
  if (typeof window !== 'undefined') {
    window.ExperimentConfig = api;
    window.__experimentConfig = api;
  }
  return api;
}
