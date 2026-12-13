/**
 * js/math-gateway.js
 *
 * Orchestrates the Mathematical Explorations 3D Observatory Gateway:
 *   - Loads manifest.json and enriches entries with procedural math metadata
 *   - Mounts the Three.js 3D Observatory Stage (js/math-3d.js) with 2D fallback
 *   - Drives the Top Nav Popouts (Reference, Theme Swatch Picker, About/Sister Sites),
 *     Floating Filter Strip, Bottom Exploration Deck + Filmstrip Dock,
 *     All-Explorations Visual Library Drawer, and Notes/Paper/Demo Showcase Modal
 *     (with MathJax & Mermaid rendering).
 */

import { createMathStage } from './math-3d.js';
import {
  clearThumbCache,
  getEntryMeta,
  getThumbDataUrl,
  renderMathArtwork,
} from './math-artwork.js';
import {
  curatedCompare,
  escapeHtml,
  landingPageHref,
  landingPageUrl,
  normalizeEntry,
  plainText,
  renderDemoSeriesEmbedHtml,
  renderOverviewIntroHtml,
  typesetElement,
} from './project-view.js';

const MANIFEST_URL = 'manifest.json';

const $ = (sel, root = document) => root.querySelector(sel);

function normalizeRepoUrl(url) {
  if (!url) return '';
  let u = String(url).trim();
  const ssh = /^git@([^:]+):(.+?)(?:\.git)?$/i.exec(u);
  if (ssh) u = `https://${ssh[1]}/${ssh[2]}`;
  return u.replace(/\.git$/i, '').replace(/\/+$/, '');
}

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'lab', label: 'Labs', test: (e) => e.category === 'lab' },
  { id: 'essay', label: 'Essays', test: (e) => e.category === 'essay' },
  { id: 'geometry', label: 'Geometry', test: (e) => e.domain === 'geometry' },
  { id: 'dynamics', label: 'Dynamics', test: (e) => e.domain === 'dynamics' },
  { id: 'optimization', label: 'Optimization', test: (e) => e.domain === 'optimization' },
  { id: 'number-theory', label: 'Number Theory', test: (e) => e.domain === 'number-theory' },
  { id: 'paper', label: 'With Paper', test: (e) => Boolean(e.paper) },
  { id: 'demo', label: 'Demo Series', test: (e) => Boolean(e.demo) },
];

/* ── Application State ── */
let ALL_ENTRIES = [];
let FILTERED_ENTRIES = [];
let CURRENT_ENTRY = null;
let ACTIVE_FILTER = 'all';
let DRAWER_FILTER = 'all';
let DRAWER_SORT = 'curated';
let SEARCH_QUERY = '';
let stage = null;
let modalEntry = null;
let modalTab = 'overview';

const DOC_CACHE = new Map();
const dom = {};

function cacheDom() {
  dom.canvas = $('#observatory-canvas');
  dom.prevBtn = $('#btn-prev-entry');
  dom.nextBtn = $('#btn-next-entry');

  // Deck
  dom.deckThumb = $('#deck-thumb');
  dom.deckDomain = $('#deck-domain');
  dom.deckKind = $('#deck-kind');
  dom.deckFormula = $('#deck-formula');
  dom.deckCounter = $('#deck-counter');
  dom.deckTitle = $('#deck-title');
  dom.deckPitch = $('#deck-pitch');
  dom.deckLaunch = $('#deck-launch');
  dom.deckLaunchLabel = $('#deck-launch-label');
  dom.deckNotes = $('#deck-notes');
  dom.deckPaper = $('#deck-paper');
  dom.deckDemo = $('#deck-demo');
  dom.deckShare = $('#deck-share');
  dom.filmstrip = $('#filmstrip');

  // Top nav
  dom.openCatalogBtn = $('#open-catalog-btn');
  dom.randomBtn = $('#random-entry-btn');
  dom.shareSiteBtn = $('#share-site-btn');
  dom.filterStrip = $('#filter-strip');
  dom.gestureHint = $('#gesture-hint');

  // Popouts
  dom.popouts = [
    { toggle: $('#ref-toggle'), menu: $('#ref-menu') },
    { toggle: $('#theme-toggle'), menu: $('#theme-popout-menu') },
    { toggle: $('#about-toggle'), menu: $('#about-menu') },
  ];

  // Catalog Drawer
  dom.drawer = $('#catalog-drawer');
  dom.drawerClose = $('#catalog-close');
  dom.drawerSearch = $('#catalog-search');
  dom.drawerSort = $('#catalog-sort');
  dom.drawerFilters = $('#catalog-filters');
  dom.drawerGrid = $('#catalog-grid');
  dom.drawerCount = $('#catalog-count');

  // Showcase Modal
  dom.modal = $('#showcase-modal');
  dom.modalClose = $('#showcase-close');
  dom.modalThumb = $('#showcase-thumb');
  dom.modalTitle = $('#showcase-title');
  dom.modalSub = $('#showcase-sub');
  dom.modalLaunch = $('#showcase-launch');
  dom.modalPage = $('#showcase-page');
  dom.modalRepo = $('#showcase-repo');
  dom.modalShare = $('#showcase-share');
  dom.modalTabs = $('#showcase-tabs');
  dom.modalBody = $('#showcase-body');

  // Toast
  dom.toast = $('#gateway-toast');
}

let toastTimer = null;
function showToast(msg) {
  if (!dom.toast) return;
  dom.toast.textContent = msg;
  dom.toast.hidden = false;
  dom.toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    dom.toast.classList.remove('is-visible');
    setTimeout(() => {
      dom.toast.hidden = true;
    }, 240);
  }, 2400);
}

async function shareUrl(title, text, url) {
  try {
    if (navigator.share) {
      await navigator.share({ title, text, url });
      return;
    }
    await navigator.clipboard.writeText(url);
    showToast('Link copied to clipboard');
  } catch {
    /* user cancelled or clipboard blocked */
  }
}

function launchEntry(entry) {
  if (!entry || !entry.href) return;
  if (entry.external) {
    window.open(entry.href, '_blank', 'noopener,noreferrer');
  } else {
    window.location.href = entry.href;
  }
}

/* ── Popout Management ── */
function closeAllPopouts(except = null) {
  for (const p of dom.popouts) {
    if (p === except || !p.toggle || !p.menu) continue;
    p.toggle.setAttribute('aria-expanded', 'false');
    p.menu.hidden = true;
  }
}

function wirePopouts() {
  for (const p of dom.popouts) {
    if (!p.toggle || !p.menu) continue;
    p.toggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = p.menu.hidden;
      closeAllPopouts(willOpen ? p : null);
      p.menu.hidden = !willOpen;
      p.toggle.setAttribute('aria-expanded', String(willOpen));
    });
    p.menu.addEventListener('click', (e) => e.stopPropagation());
  }

  document.addEventListener('click', () => closeAllPopouts());
}

/* ── Load & Enrich Catalog ── */
async function loadCatalog() {
  const res = await fetch(MANIFEST_URL);
  if (!res.ok) throw new Error(`Manifest load failed (${res.status})`);
  const manifest = await res.json();

  const normalized = (manifest.entries || []).map((raw, idx) => {
    const base = normalizeEntry(raw);
    const meta = getEntryMeta(base, idx);
    return {
      ...base,
      accent: meta.accent,
      domain: meta.domain,
      domainLabel: meta.domainLabel,
      formula: meta.formula,
      shape: meta.shape,
      art: meta.art,
      plainPitch: plainText(base.description, 220),
      repoUrl: normalizeRepoUrl(base.repo?.url || ''),
      haystack: `${base.haystack} ${meta.domainLabel.toLowerCase()} ${meta.formula.toLowerCase()}`,
    };
  });

  normalized.sort(curatedCompare);
  ALL_ENTRIES = normalized;
  emitItemListJsonLd(ALL_ENTRIES);
}

function emitItemListJsonLd(entries) {
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Mathematical Explorations',
    numberOfItems: entries.length,
    itemListElement: entries.map((e, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: e.title,
      url: landingPageUrl(e),
    })),
  };
  const script = document.createElement('script');
  script.type = 'application/ld+json';
  script.textContent = JSON.stringify(ld);
  document.head.appendChild(script);
}

/* ── Filter Strip & Filmstrip ── */
function applyStageFilter(filterId, initialEntryId = null) {
  ACTIVE_FILTER = filterId;
  const f = FILTERS.find((item) => item.id === filterId) || FILTERS[0];
  FILTERED_ENTRIES = f.test ? ALL_ENTRIES.filter(f.test) : [...ALL_ENTRIES];

  renderFilterStrip();
  renderFilmstrip();

  let startIdx = 0;
  if (initialEntryId) {
    const found = FILTERED_ENTRIES.findIndex((e) => e.id === initialEntryId);
    if (found >= 0) startIdx = found;
  } else if (CURRENT_ENTRY) {
    const found = FILTERED_ENTRIES.findIndex((e) => e.id === CURRENT_ENTRY.id);
    if (found >= 0) startIdx = found;
  }

  stage?.setEntries(FILTERED_ENTRIES, startIdx);
}

function renderFilterStrip() {
  if (!dom.filterStrip) return;
  dom.filterStrip.innerHTML = FILTERS.map((f) => {
    const count = f.test ? ALL_ENTRIES.filter(f.test).length : ALL_ENTRIES.length;
    if (count === 0 && f.id !== 'all') return '';
    const active = f.id === ACTIVE_FILTER;
    return `<button type="button" class="filter-chip${active ? ' is-active' : ''}" data-filter="${escapeHtml(f.id)}" aria-pressed="${active}">
      <span>${escapeHtml(f.label)}</span>
      <span class="filter-chip-count">${count}</span>
    </button>`;
  }).join('');

  dom.filterStrip.querySelectorAll('.filter-chip').forEach((btn) => {
    btn.addEventListener('click', () => applyStageFilter(btn.dataset.filter));
  });
}

function renderFilmstrip() {
  if (!dom.filmstrip) return;
  dom.filmstrip.innerHTML = FILTERED_ENTRIES.map((entry, idx) => {
    const active = CURRENT_ENTRY && entry.id === CURRENT_ENTRY.id;
    return `<button type="button" class="filmstrip-item${active ? ' is-active' : ''}" data-idx="${idx}" style="--item-accent:${escapeHtml(entry.accent)}" title="${escapeHtml(entry.title)}">
      <span class="filmstrip-glyph" aria-hidden="true">${escapeHtml(entry.icon || '∑')}</span>
      <span class="filmstrip-label">${escapeHtml(entry.title)}</span>
    </button>`;
  }).join('');

  dom.filmstrip.querySelectorAll('.filmstrip-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.idx);
      stage?.focusIndex(idx);
    });
  });
}

function syncFilmstripActive(index) {
  if (!dom.filmstrip) return;
  const items = dom.filmstrip.querySelectorAll('.filmstrip-item');
  items.forEach((item, i) => {
    const isAct = i === index;
    item.classList.toggle('is-active', isAct);
    if (isAct) {
      item.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  });
}

/* ── Bottom Control Deck ── */
function updateDeck(entry, index) {
  CURRENT_ENTRY = entry;
  if (!entry) return;

  document.documentElement.style.setProperty('--entry-accent', entry.accent);

  // Render crisp mini procedural artwork on deck canvas
  if (dom.deckThumb) {
    const isLight = document.documentElement.classList.contains('theme-light');
    renderMathArtwork(dom.deckThumb, entry, { isLight, showLabels: false });
  }

  dom.deckDomain.textContent = entry.domainLabel;
  dom.deckKind.textContent = entry.category === 'essay' ? 'Essay' : 'Interactive Lab';
  dom.deckFormula.textContent = entry.formula;
  dom.deckCounter.textContent = `${index + 1} / ${FILTERED_ENTRIES.length}`;
  dom.deckTitle.textContent = entry.title;
  dom.deckPitch.textContent =
    entry.plainPitch || 'Interactive mathematical exploration running natively in your browser.';

  dom.deckLaunch.href = entry.href || '#';
  dom.deckLaunchLabel.textContent = entry.category === 'essay' ? 'READ ESSAY' : 'OPEN LAB';
  dom.deckLaunch.setAttribute('aria-label', entry.launchLabel || `Open ${entry.title}`);

  dom.deckPaper.hidden = !entry.paper;
  dom.deckDemo.hidden = !entry.demo;

  syncFilmstripActive(index);
}

/* ── Catalog Visual Library Drawer ── */
function openDrawer() {
  closeAllPopouts();
  dom.drawer.hidden = false;
  renderDrawerFilters();
  renderDrawerGrid();
  requestAnimationFrame(() => dom.drawerSearch?.focus());
}

function closeDrawer() {
  dom.drawer.hidden = true;
}

function renderDrawerFilters() {
  if (!dom.drawerFilters) return;
  dom.drawerFilters.innerHTML = FILTERS.map((f) => {
    const active = f.id === DRAWER_FILTER;
    return `<button type="button" class="filter-chip${active ? ' is-active' : ''}" data-dfilter="${escapeHtml(f.id)}">
      ${escapeHtml(f.label)}
    </button>`;
  }).join('');

  dom.drawerFilters.querySelectorAll('.filter-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      DRAWER_FILTER = btn.dataset.dfilter;
      renderDrawerFilters();
      renderDrawerGrid();
    });
  });
}

function renderDrawerGrid() {
  if (!dom.drawerGrid) return;
  const f = FILTERS.find((item) => item.id === DRAWER_FILTER) || FILTERS[0];
  const terms = SEARCH_QUERY.trim().toLowerCase().split(/\s+/).filter(Boolean);

  let items = f.test ? ALL_ENTRIES.filter(f.test) : [...ALL_ENTRIES];
  if (terms.length) {
    items = items.filter((e) => terms.every((t) => e.haystack.includes(t)));
  }

  if (DRAWER_SORT === 'az') items.sort((a, b) => a.title.localeCompare(b.title));
  else if (DRAWER_SORT === 'za') items.sort((a, b) => b.title.localeCompare(a.title));
  else if (DRAWER_SORT === 'paper') {
    items.sort(
      (a, b) => Number(Boolean(b.paper)) - Number(Boolean(a.paper)) || curatedCompare(a, b)
    );
  } else if (DRAWER_SORT === 'demo') {
    items.sort((a, b) => Number(Boolean(b.demo)) - Number(Boolean(a.demo)) || curatedCompare(a, b));
  }

  if (dom.drawerCount) {
    dom.drawerCount.textContent = `${items.length} of ${ALL_ENTRIES.length} explorations`;
  }

  if (!items.length) {
    dom.drawerGrid.innerHTML = `<div class="catalog-empty">
      <p class="catalog-empty-glyph">∅</p>
      <p>No explorations match that filter.</p>
    </div>`;
    return;
  }

  const isLight = document.documentElement.classList.contains('theme-light');

  dom.drawerGrid.innerHTML = items
    .map((entry) => {
      const thumb = getThumbDataUrl(entry, { isLight, width: 420, height: 220 });
      const badges = [
        `<span class="card-badge">${escapeHtml(entry.domainLabel)}</span>`,
        entry.category === 'essay' ? '<span class="card-badge card-badge-alt">Essay</span>' : '',
        entry.paper ? '<span class="card-badge card-badge-doc">Paper</span>' : '',
        entry.demo ? '<span class="card-badge card-badge-doc">Demo</span>' : '',
      ]
        .filter(Boolean)
        .join('');

      return `<article class="catalog-card" style="--card-accent:${escapeHtml(entry.accent)}" data-id="${escapeHtml(entry.id)}">
        <div class="catalog-card-media" data-action="focus">
          <img src="${thumb}" alt="" loading="lazy" />
          <span class="catalog-card-formula">${escapeHtml(entry.formula)}</span>
        </div>
        <div class="catalog-card-body">
          <div class="catalog-card-badges">${badges}</div>
          <h3 class="catalog-card-title">${escapeHtml(entry.title)}</h3>
          <p class="catalog-card-pitch">${escapeHtml(entry.plainPitch || 'Interactive mathematical study.')}</p>
          <div class="catalog-card-actions">
            <a class="card-btn-primary" href="${escapeHtml(entry.href)}">${entry.category === 'essay' ? 'Read →' : 'Open →'}</a>
            <button type="button" class="card-btn-ghost" data-action="notes">Notes</button>
            <button type="button" class="card-btn-ghost" data-action="focus" title="Show on 3D Observatory">3D</button>
          </div>
        </div>
      </article>`;
    })
    .join('');

  dom.drawerGrid.querySelectorAll('.catalog-card').forEach((card) => {
    const entry = ALL_ENTRIES.find((e) => e.id === card.dataset.id);
    if (!entry) return;
    card.querySelectorAll('[data-action="focus"]').forEach((el) => {
      el.addEventListener('click', () => {
        closeDrawer();
        const idx = FILTERED_ENTRIES.findIndex((e) => e.id === entry.id);
        if (idx >= 0) stage?.focusIndex(idx);
        else applyStageFilter('all', entry.id);
      });
    });
    card.querySelector('[data-action="notes"]')?.addEventListener('click', () => {
      closeDrawer();
      openShowcase(entry, 'overview');
    });
  });
}

/* ── Showcase Modal (Overview / Paper / Demo Series / Video) ── */
async function fetchMarkdown(url) {
  if (!url) return '';
  if (DOC_CACHE.has(url)) return DOC_CACHE.get(url);
  const p = fetch(url)
    .then((r) => (r.ok ? r.text() : ''))
    .catch(() => '');
  DOC_CACHE.set(url, p);
  return p;
}

function renderMarkdownHtml(md) {
  if (!md) return '';
  if (window.marked && typeof window.marked.parse === 'function') {
    return window.marked.parse(md);
  }
  return `<pre>${escapeHtml(md)}</pre>`;
}

function openShowcase(entry, tab = 'overview') {
  if (!entry) return;
  closeAllPopouts();
  modalEntry = entry;
  modalTab = tab;

  const isLight = document.documentElement.classList.contains('theme-light');
  if (dom.modalThumb) {
    renderMathArtwork(dom.modalThumb, entry, { isLight, showLabels: false });
  }

  dom.modalTitle.textContent = entry.title;
  dom.modalSub.textContent = `${entry.domainLabel} · ${entry.formula}`;
  dom.modalLaunch.href = entry.href || '#';
  dom.modalLaunch.textContent = entry.category === 'essay' ? '▶ Read Essay' : '▶ Open Lab';

  if (dom.modalPage) {
    dom.modalPage.href = landingPageHref(entry);
  }
  if (dom.modalRepo) {
    if (entry.repoUrl) {
      dom.modalRepo.href = entry.repoUrl;
      dom.modalRepo.hidden = false;
    } else {
      dom.modalRepo.hidden = true;
    }
  }

  const tabs = [{ id: 'overview', label: 'Overview' }];
  if (entry.paper) tabs.push({ id: 'paper', label: 'Paper' });
  if (entry.demo) tabs.push({ id: 'demo', label: 'Demo Series' });
  if (entry.video) tabs.push({ id: 'video', label: 'Video' });

  if (!tabs.some((t) => t.id === modalTab)) modalTab = 'overview';

  dom.modalTabs.innerHTML = tabs
    .map(
      (t) =>
        `<button type="button" class="showcase-tab${t.id === modalTab ? ' is-active' : ''}" role="tab" aria-selected="${t.id === modalTab}" data-tab="${t.id}">${escapeHtml(t.label)}</button>`
    )
    .join('');

  dom.modalTabs.querySelectorAll('.showcase-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      modalTab = btn.dataset.tab;
      dom.modalTabs.querySelectorAll('.showcase-tab').forEach((b) => {
        const act = b.dataset.tab === modalTab;
        b.classList.toggle('is-active', act);
        b.setAttribute('aria-selected', String(act));
      });
      renderShowcaseTab(modalEntry, modalTab);
    });
  });

  dom.modal.hidden = false;
  syncUrl(entry.id, modalTab);
  renderShowcaseTab(entry, modalTab);
}

async function renderShowcaseTab(entry, tab) {
  if (!entry || !dom.modalBody) return;

  if (tab === 'demo' && entry.demo) {
    dom.modalBody.innerHTML = renderDemoSeriesEmbedHtml(entry);
    return;
  }

  if (tab === 'video' && entry.video) {
    dom.modalBody.innerHTML = `<div class="showcase-video-wrap">
      <video controls playsinline autoplay muted loop src="${escapeHtml(entry.video)}"></video>
    </div>`;
    return;
  }

  dom.modalBody.innerHTML = '<p class="showcase-loading">Loading mathematical notes…</p>';

  const url = tab === 'paper' ? entry.paper : entry.readme;
  const md = await fetchMarkdown(url);
  if (modalEntry !== entry || modalTab !== tab) return;

  const intro = tab === 'overview' ? renderOverviewIntroHtml(entry) : '';
  const body = md
    ? renderMarkdownHtml(md)
    : `<p>${escapeHtml(entry.plainPitch || 'Open the interactive lab to explore this concept directly.')}</p>`;

  dom.modalBody.innerHTML = `<article class="showcase-prose">${intro}${body}</article>`;
  typesetElement(dom.modalBody);
}

function closeShowcase() {
  dom.modal.hidden = true;
  modalEntry = null;
  syncUrl(null, null);
}

function syncUrl(entryId, tab) {
  const params = new URLSearchParams(location.search);
  if (entryId) {
    params.set('entry', entryId);
    if (tab && tab !== 'overview') params.set('tab', tab);
    else params.delete('tab');
  } else {
    params.delete('entry');
    params.delete('tab');
  }
  const qs = params.toString();
  history.replaceState(null, '', `${location.pathname}${qs ? `?${qs}` : ''}`);
}

/* ── Keyboard & UI Wiring ── */
function wireControls() {
  wirePopouts();

  dom.prevBtn?.addEventListener('click', () => stage?.step(-1));
  dom.nextBtn?.addEventListener('click', () => stage?.step(1));

  dom.openCatalogBtn?.addEventListener('click', openDrawer);
  dom.drawerClose?.addEventListener('click', closeDrawer);
  dom.drawer?.addEventListener('click', (e) => {
    if (e.target === dom.drawer) closeDrawer();
  });

  dom.drawerSearch?.addEventListener('input', (e) => {
    SEARCH_QUERY = e.target.value;
    renderDrawerGrid();
  });
  dom.drawerSort?.addEventListener('change', (e) => {
    DRAWER_SORT = e.target.value;
    renderDrawerGrid();
  });

  dom.randomBtn?.addEventListener('click', () => {
    closeAllPopouts();
    stage?.spinRandom();
  });

  dom.deckNotes?.addEventListener('click', () => openShowcase(CURRENT_ENTRY, 'overview'));
  dom.deckPaper?.addEventListener('click', () => openShowcase(CURRENT_ENTRY, 'paper'));
  dom.deckDemo?.addEventListener('click', () => openShowcase(CURRENT_ENTRY, 'demo'));
  dom.deckShare?.addEventListener('click', () => {
    if (!CURRENT_ENTRY) return;
    shareUrl(CURRENT_ENTRY.title, CURRENT_ENTRY.plainPitch, landingPageUrl(CURRENT_ENTRY));
  });

  dom.shareSiteBtn?.addEventListener('click', () => {
    closeAllPopouts();
    shareUrl(
      'Mathematical Explorations',
      'Interactive open-source mathematical experiments and visualizations.',
      'https://math.cognotik.com/'
    );
  });

  dom.modalClose?.addEventListener('click', closeShowcase);
  dom.modal?.addEventListener('click', (e) => {
    if (e.target === dom.modal) closeShowcase();
  });
  dom.modalShare?.addEventListener('click', () => {
    if (!modalEntry) return;
    shareUrl(
      modalEntry.title,
      modalEntry.plainPitch,
      landingPageUrl(modalEntry, { tab: modalTab })
    );
  });

  // Hide gesture hint after first interaction
  const dismissHint = () => {
    if (dom.gestureHint) dom.gestureHint.classList.add('is-hidden');
  };
  dom.canvas?.addEventListener('pointerdown', dismissHint, { once: true });

  // Theme change -> refresh 3D observatory & cached thumbnails
  document.addEventListener('themechange', () => {
    clearThumbCache();
    stage?.refreshTheme();
    if (CURRENT_ENTRY && dom.deckThumb) {
      const isLight = document.documentElement.classList.contains('theme-light');
      renderMathArtwork(dom.deckThumb, CURRENT_ENTRY, { isLight, showLabels: false });
    }
    if (!dom.drawer.hidden) renderDrawerGrid();
  });

  // Global keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

    if (e.key === 'Escape') {
      if (!dom.modal.hidden) closeShowcase();
      else if (!dom.drawer.hidden) closeDrawer();
      else closeAllPopouts();
      return;
    }

    if (typing) return;

    if (e.key === '/') {
      e.preventDefault();
      openDrawer();
    } else if (!dom.modal.hidden || !dom.drawer.hidden) {
      return;
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stage?.step(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      stage?.step(1);
    } else if (e.key === 'Enter' && CURRENT_ENTRY) {
      launchEntry(CURRENT_ENTRY);
    } else if (e.key === 'r' || e.key === 'R') {
      stage?.spinRandom();
    } else if ((e.key === 'i' || e.key === 'I') && CURRENT_ENTRY) {
      openShowcase(CURRENT_ENTRY, 'overview');
    } else if (e.key === 't' || e.key === 'T') {
      dom.popouts[1]?.toggle?.click();
    }
  });
}

/* ── Boot ── */
async function init() {
  cacheDom();
  wireControls();

  try {
    await loadCatalog();
  } catch (err) {
    if (dom.deckTitle) dom.deckTitle.textContent = 'Could not load catalog';
    if (dom.deckPitch) dom.deckPitch.textContent = String(err.message || err);
    return;
  }

  stage = createMathStage(dom.canvas, {
    onFocusChange: (entry, idx) => updateDeck(entry, idx),
    onLaunch: (entry) => launchEntry(entry),
  });

  // Respect URL deep-links (?cat=..., ?q=..., ?entry=..., ?tab=...)
  const params = new URLSearchParams(location.search);
  const initialCat = params.get('cat');
  const initialQ = params.get('q');
  const initialEntryId = params.get('entry');
  const initialTab = params.get('tab') || 'overview';

  const startFilter = initialCat && FILTERS.some((f) => f.id === initialCat) ? initialCat : 'all';
  applyStageFilter(startFilter, initialEntryId);

  if (initialQ) {
    SEARCH_QUERY = initialQ;
    if (dom.drawerSearch) dom.drawerSearch.value = initialQ;
    openDrawer();
  } else if (initialEntryId) {
    const found = ALL_ENTRIES.find((e) => e.id === initialEntryId);
    if (found) openShowcase(found, initialTab);
  }
}

init();
