/* ==========================================================================
   Math/js/zoo-viewer.js — Standardized Configuration Bookmark Zoo Viewer
   Loads `../configs-index.json`, supports filtering by experiment / tag /
   search query, renders screenshot cards + metrics + parameter diffs, and
   provides direct Open / Autoplay / Copy JSON / Copy Link actions.
   ========================================================================== */

const isLocalDev =
  window.location.hostname === 'localhost' ||
  window.location.hostname === '127.0.0.1' ||
  window.location.protocol === 'file:';

const state = {
  experiment: 'all',
  tag: '',
  q: '',
  selectedId: '',
};

let INDEX = null;
let ALL_ITEMS = [];

const $ = (id) => document.getElementById(id);

function escapeHtml(s) {
  return String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
}

function formatVal(v) {
  if (v === null || v === undefined) return String(v);
  if (typeof v === 'number') {
    if (Number.isInteger(v)) return String(v);
    return Number(v.toPrecision(4)).toString();
  }
  if (typeof v === 'boolean') return v ? 'on' : 'off';
  if (typeof v === 'string') return v.length > 26 ? `${v.slice(0, 23)}…` : v;
  if (Array.isArray(v)) return `[${v.length}]`;
  if (typeof v === 'object') return `{${Object.keys(v).length}}`;
  return String(v);
}

function showToast(msg) {
  const el = $('zoo-toast');
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => {
    el.hidden = true;
  }, 1800);
}

function resolveAssetHref(exp, cfg) {
  const baseExplore = isLocalDev ? `../${exp.localExploreHref}` : exp.publicExploreHref;
  const renderSrc = isLocalDev ? `../${cfg.localRender}` : cfg.publicRender;
  const companionHref = isLocalDev ? `../${exp.localCompanionHref}` : exp.publicCompanionHref;
  const openUrl = `${baseExplore}${cfg.urlSuffix || ''}`;
  const autoplayUrl = `${baseExplore}${cfg.autoplaySuffix || cfg.urlSuffix || ''}`;
  return { baseExplore, renderSrc, companionHref, openUrl, autoplayUrl };
}

function readUrlState() {
  const sp = new URLSearchParams(window.location.search);
  state.experiment = sp.get('experiment') || sp.get('exp') || 'all';
  state.tag = sp.get('tag') || '';
  state.q = sp.get('q') || '';
  state.selectedId = sp.get('id') || '';
  const searchEl = $('zoo-search');
  if (searchEl) searchEl.value = state.q;
}

function syncUrlState() {
  const sp = new URLSearchParams();
  if (state.experiment && state.experiment !== 'all') sp.set('experiment', state.experiment);
  if (state.tag) sp.set('tag', state.tag);
  if (state.q) sp.set('q', state.q);
  if (state.selectedId) sp.set('id', state.selectedId);
  const qs = sp.toString();
  const next = `${window.location.pathname}${qs ? `?${qs}` : ''}`;
  try {
    window.history.replaceState(null, '', next);
  } catch {
    /* ignore */
  }
}

function getFilteredItems() {
  const q = state.q.trim().toLowerCase();
  return ALL_ITEMS.filter(({ exp, cfg }) => {
    if (state.experiment !== 'all' && exp.id !== state.experiment && exp.dir !== state.experiment) {
      return false;
    }
    if (state.tag && !(cfg.tags || []).includes(state.tag)) {
      return false;
    }
    if (q) {
      const hay = [
        exp.title,
        exp.id,
        cfg.id,
        cfg.title,
        cfg.description,
        ...(cfg.tags || []),
        JSON.stringify(cfg.paramsDiff || cfg.params || {}),
        JSON.stringify(cfg.metrics || {}),
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function pickKeyMetrics(metrics) {
  if (!metrics || typeof metrics !== 'object') return [];
  const skip = new Set(['renderMs', 'consoleErrors', 'canvas', 'telemetry']);
  const out = [];
  for (const [k, v] of Object.entries(metrics)) {
    if (skip.has(k) || v === null || v === undefined || typeof v === 'object') continue;
    out.push([k, v]);
    if (out.length >= 4) break;
  }
  return out;
}

function renderFilters() {
  const expWrap = $('zoo-exp-pills');
  const tagWrap = $('zoo-tag-row');
  if (!expWrap || !tagWrap || !INDEX) return;

  const pills = [
    `<button type="button" class="zoo-pill ${state.experiment === 'all' ? 'active' : ''}" data-exp="all">All Experiments<span class="zoo-pill-count">${ALL_ITEMS.length}</span></button>`,
    ...INDEX.experiments.map(
      (exp) =>
        `<button type="button" class="zoo-pill ${state.experiment === exp.id || state.experiment === exp.dir ? 'active' : ''}" data-exp="${escapeHtml(exp.id)}">${escapeHtml(exp.title)}<span class="zoo-pill-count">${exp.configs.length}</span></button>`
    ),
  ];
  expWrap.innerHTML = pills.join('');

  // Collect tags within active experiment scope
  const tagCounts = new Map();
  for (const { exp, cfg } of ALL_ITEMS) {
    if (state.experiment !== 'all' && exp.id !== state.experiment && exp.dir !== state.experiment) {
      continue;
    }
    for (const t of cfg.tags || []) {
      tagCounts.set(t, (tagCounts.get(t) || 0) + 1);
    }
  }
  const topTags = [...tagCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 18);

  tagWrap.innerHTML = topTags
    .map(
      ([t, count]) =>
        `<button type="button" class="zoo-pill zoo-tag-pill ${state.tag === t ? 'active' : ''}" data-tag="${escapeHtml(t)}">#${escapeHtml(t)}<span class="zoo-pill-count">${count}</span></button>`
    )
    .join('');
}

function renderGrid() {
  const grid = $('zoo-grid');
  const empty = $('zoo-empty');
  const countLabel = $('zoo-count-label');
  const clearBtn = $('zoo-clear-filters');
  if (!grid) return;

  const items = getFilteredItems();
  const hasFilter = state.experiment !== 'all' || Boolean(state.tag) || Boolean(state.q.trim());
  if (clearBtn) clearBtn.hidden = !hasFilter;
  if (countLabel) {
    countLabel.textContent = `Showing ${items.length} of ${ALL_ITEMS.length} configuration${ALL_ITEMS.length === 1 ? '' : 's'}`;
  }

  if (items.length === 0) {
    grid.innerHTML = '';
    if (empty) empty.hidden = false;
    return;
  }
  if (empty) empty.hidden = true;

  grid.innerHTML = items
    .map(({ exp, cfg }) => {
      const { renderSrc, openUrl, autoplayUrl } = resolveAssetHref(exp, cfg);
      const metrics = pickKeyMetrics(cfg.metrics);
      const paramEntries = Object.entries(cfg.paramsDiff || cfg.params || {}).slice(0, 5);
      const key = `${exp.id}::${cfg.id}`;

      return `<article class="zoo-card" data-key="${escapeHtml(key)}">
        <button type="button" class="zoo-thumb-btn" data-open-detail="${escapeHtml(key)}" aria-label="Inspect ${escapeHtml(cfg.title)}">
          <img src="${escapeHtml(renderSrc)}" alt="${escapeHtml(cfg.title)} — ${escapeHtml(exp.title)}" loading="lazy" />
          <span class="zoo-exp-badge">${escapeHtml(exp.title)}</span>
        </button>
        <div class="zoo-card-body">
          <div class="zoo-card-head">
            <h2 class="zoo-card-title">${escapeHtml(cfg.title)}</h2>
            <span class="zoo-card-id">${escapeHtml(cfg.id)}</span>
          </div>
          <p class="zoo-card-desc">${escapeHtml(cfg.description)}</p>
          ${
            metrics.length
              ? `<div class="zoo-metrics-row">${metrics
                  .map(
                    ([k, v]) =>
                      `<span class="zoo-metric-chip">${escapeHtml(k)}=${escapeHtml(formatVal(v))}</span>`
                  )
                  .join('')}</div>`
              : ''
          }
          ${
            paramEntries.length
              ? `<div class="zoo-params-row">${paramEntries
                  .map(
                    ([k, v]) =>
                      `<span class="zoo-param-chip">${escapeHtml(k)}=${escapeHtml(formatVal(v))}</span>`
                  )
                  .join('')}</div>`
              : ''
          }
          <div class="zoo-card-actions">
            <a class="zoo-btn zoo-btn-primary" href="${escapeHtml(autoplayUrl)}" target="_blank" rel="noopener">▶ Launch</a>
            <a class="zoo-btn" href="${escapeHtml(openUrl)}" target="_blank" rel="noopener">Open</a>
            <button type="button" class="zoo-btn" data-copy-json="${escapeHtml(key)}">Copy JSON</button>
            <button type="button" class="zoo-btn" data-open-detail="${escapeHtml(key)}">Details</button>
          </div>
        </div>
      </article>`;
    })
    .join('');
}

function findItemByKey(key) {
  return ALL_ITEMS.find(({ exp, cfg }) => `${exp.id}::${cfg.id}` === key) || null;
}

function openDetailModal(item) {
  const modal = $('zoo-modal');
  const titleEl = $('zoo-modal-title');
  const expEl = $('zoo-modal-exp');
  const bodyEl = $('zoo-modal-body');
  if (!modal || !item) return;

  const { exp, cfg } = item;
  const { renderSrc, openUrl, autoplayUrl, companionHref } = resolveAssetHref(exp, cfg);
  state.selectedId = `${exp.id}:${cfg.id}`;
  syncUrlState();

  expEl.textContent = `${exp.title} · ${cfg.id}`;
  titleEl.textContent = cfg.title;

  const paramRows = Object.entries(cfg.params || {})
    .map(
      ([k, v]) =>
        `<tr><td>${escapeHtml(k)}</td><td>${escapeHtml(typeof v === 'object' ? JSON.stringify(v) : String(v))}</td></tr>`
    )
    .join('');
  const metricRows = Object.entries(cfg.metrics || {})
    .map(
      ([k, v]) =>
        `<tr><td>${escapeHtml(k)}</td><td>${escapeHtml(typeof v === 'object' ? JSON.stringify(v) : String(v))}</td></tr>`
    )
    .join('');

  const key = `${exp.id}::${cfg.id}`;
  bodyEl.innerHTML = `
    <img class="zoo-modal-img" src="${escapeHtml(renderSrc)}" alt="${escapeHtml(cfg.title)}" />
    <p>${escapeHtml(cfg.description)}</p>
    <div class="zoo-card-actions">
      <a class="zoo-btn zoo-btn-primary" href="${escapeHtml(autoplayUrl)}" target="_blank" rel="noopener">▶ Launch Autoplay</a>
      <a class="zoo-btn" href="${escapeHtml(openUrl)}" target="_blank" rel="noopener">Open Paused</a>
      <a class="zoo-btn" href="${escapeHtml(companionHref)}">Experiment Overview</a>
      <button type="button" class="zoo-btn" data-copy-json="${escapeHtml(key)}">Copy Config JSON</button>
      <button type="button" class="zoo-btn" data-copy-link="${escapeHtml(key)}">Copy Share Link</button>
    </div>
    <div class="zoo-detail-grid">
      <div class="zoo-detail-box">
        <h3>Parameters</h3>
        <table class="zoo-kv-table"><tbody>${paramRows || '<tr><td>(defaults)</td><td>—</td></tr>'}</tbody></table>
      </div>
      <div class="zoo-detail-box">
        <h3>Metrics &amp; Telemetry</h3>
        <table class="zoo-kv-table"><tbody>${metricRows || '<tr><td>(none)</td><td>—</td></tr>'}</tbody></table>
      </div>
    </div>
    <div class="zoo-detail-box">
      <h3>Config Envelope (cognotik-math-config/v1)</h3>
      <pre class="zoo-json-pre"><code>${escapeHtml(JSON.stringify(cfg.envelope, null, 2))}</code></pre>
    </div>
  `;

  if (!modal.open) modal.showModal();
}

async function copyText(text, label) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(label);
  } catch {
    showToast('Copy failed (clipboard blocked)');
  }
}

function wireEvents() {
  const searchEl = $('zoo-search');
  if (searchEl) {
    searchEl.addEventListener('input', () => {
      state.q = searchEl.value;
      syncUrlState();
      renderGrid();
    });
  }

  $('zoo-clear-filters')?.addEventListener('click', () => {
    state.experiment = 'all';
    state.tag = '';
    state.q = '';
    if (searchEl) searchEl.value = '';
    syncUrlState();
    renderFilters();
    renderGrid();
  });

  document.addEventListener('click', (e) => {
    const expBtn = e.target.closest?.('[data-exp]');
    if (expBtn) {
      state.experiment = expBtn.dataset.exp;
      state.tag = '';
      syncUrlState();
      renderFilters();
      renderGrid();
      return;
    }

    const tagBtn = e.target.closest?.('[data-tag]');
    if (tagBtn) {
      const t = tagBtn.dataset.tag;
      state.tag = state.tag === t ? '' : t;
      syncUrlState();
      renderFilters();
      renderGrid();
      return;
    }

    const detailBtn = e.target.closest?.('[data-open-detail]');
    if (detailBtn) {
      const item = findItemByKey(detailBtn.dataset.openDetail);
      if (item) openDetailModal(item);
      return;
    }

    const copyJsonBtn = e.target.closest?.('[data-copy-json]');
    if (copyJsonBtn) {
      const item = findItemByKey(copyJsonBtn.dataset.copyJson);
      if (item) {
        copyText(
          JSON.stringify(item.cfg.envelope, null, 2),
          'Config JSON copied (Ctrl+V in experiment)'
        );
      }
      return;
    }

    const copyLinkBtn = e.target.closest?.('[data-copy-link]');
    if (copyLinkBtn) {
      const item = findItemByKey(copyLinkBtn.dataset.copyLink);
      if (item) {
        const { autoplayUrl } = resolveAssetHref(item.exp, item.cfg);
        const abs = new URL(autoplayUrl, window.location.href).href;
        copyText(abs, 'Share link copied');
      }
    }
  });

  const modal = $('zoo-modal');
  $('zoo-modal-close')?.addEventListener('click', () => modal?.close());
  modal?.addEventListener('click', (e) => {
    if (e.target === modal) modal.close();
  });
  modal?.addEventListener('close', () => {
    state.selectedId = '';
    syncUrlState();
  });
}

async function init() {
  readUrlState();
  wireEvents();
  try {
    const res = await fetch('../configs-index.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    INDEX = await res.json();
    ALL_ITEMS = [];
    for (const exp of INDEX.experiments || []) {
      for (const cfg of exp.configs || []) {
        ALL_ITEMS.push({ exp, cfg });
      }
    }
    const summaryEl = $('zoo-summary');
    if (summaryEl) {
      summaryEl.textContent = `${INDEX.configCount} verified bookmarks across ${INDEX.experimentCount} interactive experiments — click any card to inspect metrics or launch live.`;
    }
    renderFilters();
    renderGrid();

    if (state.selectedId) {
      const [expId, cfgId] = state.selectedId.split(':');
      const match = ALL_ITEMS.find(
        ({ exp, cfg }) => (exp.id === expId || exp.dir === expId) && cfg.id === cfgId
      );
      if (match) openDetailModal(match);
    }
  } catch (err) {
    const summaryEl = $('zoo-summary');
    if (summaryEl) {
      summaryEl.textContent = `Could not load configs-index.json (${err.message}). Run npm run configs:render first.`;
    }
  }
}

init();
