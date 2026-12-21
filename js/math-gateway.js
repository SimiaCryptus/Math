/**
 * js/math-gateway.js
 *
 * Orchestrates the Mathematical Explorations 3D Cyberpunk Research Pinboard:
 *   - Loads manifest.json and enriches entries with domain, formula, and living-ink metadata
 *   - Mounts the Three.js 3D Pinboard Wall (js/math-3d.js) with 2D fallback
 *   - Drives the Top HUD (inline board search spotlight, layout switcher,
 *     Reference / Theme Swatch / About popouts), Floating Pinned Card Inspector
 *     (with clickable Connected Thread jumps), Bottom-Right Board Controls,
 *     Full Catalog List Drawer, and Notes/Paper/Demo Showcase Modal.
 */

import { createPinboardStage } from './math-3d.js';
import {
  clearThumbCache,
  drawLivingInk,
  getEntryMeta,
  getRelatedIds,
  getThumbDataUrl,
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

const PROD_ORIGIN = 'https://math.cognotik.com/';

function resolveFallbackVideoUrl(url) {
  if (!url || /^https?:\/\//i.test(url)) return '';
  if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
    return `${PROD_ORIGIN}${url.replace(/^\/+/, '')}`;
  }
  return '';
}

function attachVideoFallback(videoEl, rawUrl, onFinalError) {
  let triedFallback = false;
  const onErr = () => {
    const fb = !triedFallback ? resolveFallbackVideoUrl(rawUrl) : '';
    if (fb) {
      triedFallback = true;
      videoEl.src = fb;
      videoEl.load();
      return;
    }
    videoEl.removeEventListener('error', onErr);
    onFinalError?.();
  };
  videoEl.addEventListener('error', onErr);
  return () => videoEl.removeEventListener('error', onErr);
}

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
  { id: 'information', label: 'Information', test: (e) => e.domain === 'information' },
  { id: 'video', label: 'Has Video', test: (e) => Boolean(e.video) },
  { id: 'paper', label: 'With Paper', test: (e) => Boolean(e.paper) },
  { id: 'demo', label: 'Demo Series', test: (e) => Boolean(e.demo) },
];

/* ── Application State ── */
let ALL_ENTRIES = [];
let CURRENT_ENTRY = null;
let THREADS_ON = true;
let DRAWER_FILTER = 'all';
let DRAWER_SORT = 'curated';
let SEARCH_QUERY = '';
let stage = null;
let modalEntry = null;
let modalTab = 'overview';

const DOC_CACHE = new Map();
const dom = {};

function cacheDom() {
  dom.canvas = $('#pinboard-canvas');

  // Top HUD
  dom.boardSearch = $('#board-search');
  dom.boardSearchClear = $('#board-search-clear');
  dom.layoutBtns = Array.from(document.querySelectorAll('[data-layout]'));
  dom.openCatalogBtn = $('#open-catalog-btn');
  dom.shareSiteBtn = $('#share-site-btn');
  dom.gestureHint = $('#gesture-hint');

  // Popouts
  dom.popouts = [
    { toggle: $('#ref-toggle'), menu: $('#ref-menu') },
    { toggle: $('#settings-toggle'), menu: $('#settings-menu') },
    { toggle: $('#about-toggle'), menu: $('#about-menu') },
  ];

  // Board Controls (bottom-right)
  dom.btnFitBoard = $('#btn-fit-board');
  dom.btnZoomIn = $('#btn-zoom-in');
  dom.btnZoomOut = $('#btn-zoom-out');
  dom.btnToggleThreads = $('#btn-toggle-threads');
  dom.btnSurprise = $('#btn-surprise');

  // Selected Card Inspector (bottom center, shown when a card is pinned/focused)
  dom.inspector = $('#card-inspector');
  dom.inspThumb = $('#inspector-thumb');
  dom.inspVideo = $('#inspector-video');
  dom.inspVideoExpand = $('#inspector-video-expand');
  dom.inspDomain = $('#inspector-domain');
  dom.inspKind = $('#inspector-kind');
  dom.inspFormula = $('#inspector-formula');
  dom.inspTitle = $('#inspector-title');
  dom.inspPitch = $('#inspector-pitch');
  dom.inspThreads = $('#inspector-threads');
  dom.inspLaunch = $('#inspector-launch');
  dom.inspLaunchLabel = $('#inspector-launch-label');
  dom.inspPage = $('#inspector-page');
  dom.inspNotes = $('#inspector-notes');
  dom.inspVideoBtn = $('#inspector-video-btn');
  dom.inspPaper = $('#inspector-paper');
  dom.inspDemo = $('#inspector-demo');
  dom.inspShare = $('#inspector-share');
  dom.inspClose = $('#inspector-close');

  // Catalog List Drawer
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
    /* user cancelled */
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

function paintMiniCanvas(canvas, entry) {
  if (!canvas || !entry) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const darkPaper = document.documentElement.classList.contains('theme-light');
  ctx.fillStyle = darkPaper ? '#12192b' : '#faf6ec';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawLivingInk(ctx, entry, 0, 0, canvas.width, canvas.height, 1.4, { darkPaper });
}

/* ── Popouts ── */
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

/* ── Load Catalog ── */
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
  if (document.getElementById('static-catalog-jsonld')) return;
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

/* ── Inline Board Search Spotlight ── */
function applyBoardSearch(query) {
  const q = query.trim().toLowerCase();
  if (dom.boardSearchClear) dom.boardSearchClear.hidden = !q;

  if (!q) {
    stage?.setHighlightIds(null);
    return;
  }

  const terms = q.split(/\s+/).filter(Boolean);
  const matches = ALL_ENTRIES.filter((e) => terms.every((t) => e.haystack.includes(t)));
  const idSet = new Set(matches.map((e) => e.id));
  stage?.setHighlightIds(idSet);

  if (matches.length === 1) {
    stage?.focusEntry(matches[0].id);
  }
}

let inspectorRaf = 0;

function stopInspectorPreview() {
  if (inspectorRaf) {
    cancelAnimationFrame(inspectorRaf);
    inspectorRaf = 0;
  }
  if (dom.inspVideo) {
    dom.inspVideo.pause();
    dom.inspVideo.removeAttribute('src');
    dom.inspVideo.load();
    dom.inspVideo.hidden = true;
  }
  if (dom.inspVideoExpand) dom.inspVideoExpand.hidden = true;
  if (dom.inspThumb) dom.inspThumb.hidden = false;
}

function startInspectorPreview(entry) {
  stopInspectorPreview();
  if (!entry) return;

  // Start animated mathematical canvas preview immediately
  let t0 = performance.now();
  const loopCanvas = () => {
    if (CURRENT_ENTRY !== entry || !dom.inspThumb || dom.inspThumb.hidden) return;
    const sec = (performance.now() - t0) * 0.001;
    const ctx = dom.inspThumb.getContext('2d');
    if (ctx) {
      const darkPaper = document.documentElement.classList.contains('theme-light');
      ctx.fillStyle = darkPaper ? '#12192b' : '#f8f9fc';
      ctx.fillRect(0, 0, dom.inspThumb.width, dom.inspThumb.height);
      drawLivingInk(ctx, entry, 0, 0, dom.inspThumb.width, dom.inspThumb.height, sec, {
        darkPaper,
      });
    }
    inspectorRaf = requestAnimationFrame(loopCanvas);
  };
  loopCanvas();

  // If entry has a demo video, upgrade seamlessly to live looping video playback
  if (entry.video && dom.inspVideo) {
    const vid = dom.inspVideo;
    const onReady = () => {
      if (CURRENT_ENTRY !== entry) return;
      if (inspectorRaf) {
        cancelAnimationFrame(inspectorRaf);
        inspectorRaf = 0;
      }
      if (dom.inspThumb) dom.inspThumb.hidden = true;
      vid.hidden = false;
      if (dom.inspVideoExpand) dom.inspVideoExpand.hidden = false;
      vid.play().catch(() => {});
    };
    vid.addEventListener('loadeddata', onReady, { once: true });
    attachVideoFallback(vid, entry.video, () => {
      if (CURRENT_ENTRY !== entry) return;
      vid.hidden = true;
      if (dom.inspVideoExpand) dom.inspVideoExpand.hidden = true;
      if (dom.inspThumb) dom.inspThumb.hidden = false;
    });
    vid.src = entry.video;
    vid.load();
  }
}

/* ── Pinned Card Inspector ── */
function updateInspector(entry) {
  CURRENT_ENTRY = entry;
  if (!dom.inspector) return;

  if (!entry) {
    stopInspectorPreview();
    dom.inspector.hidden = true;
    return;
  }

  document.documentElement.style.setProperty('--entry-accent', entry.accent);
  startInspectorPreview(entry);

  dom.inspDomain.textContent = entry.domainLabel;
  dom.inspKind.textContent = entry.category === 'essay' ? 'Essay' : 'Interactive Lab';
  dom.inspFormula.textContent = entry.formula;
  dom.inspTitle.textContent = entry.title;
  dom.inspPitch.textContent =
    entry.plainPitch || 'Interactive mathematical exploration running natively in your browser.';

  dom.inspLaunch.href = entry.href || '#';
  dom.inspLaunchLabel.textContent = entry.category === 'essay' ? 'READ ESSAY' : 'OPEN LAB';
  dom.inspLaunch.setAttribute('aria-label', entry.launchLabel || `Open ${entry.title}`);
  if (dom.inspPage) {
    dom.inspPage.href = landingPageHref(entry);
    dom.inspPage.setAttribute('aria-label', `Standalone landing page for ${entry.title}`);
  }

  if (dom.inspVideoBtn) dom.inspVideoBtn.hidden = !entry.video;
  dom.inspPaper.hidden = !entry.paper;
  dom.inspDemo.hidden = !entry.demo;

  // Render clickable connected-thread jumps
  const relIds = getRelatedIds(entry.id);
  const relEntries = relIds.map((id) => ALL_ENTRIES.find((e) => e.id === id)).filter(Boolean);

  if (relEntries.length && dom.inspThreads) {
    dom.inspThreads.hidden = false;
    dom.inspThreads.innerHTML = `<span class="threads-label">Threads:</span>${relEntries
      .map(
        (re) =>
          `<button type="button" class="thread-jump" data-jump="${escapeHtml(re.id)}" style="--jump-accent:${escapeHtml(re.accent)}">↳ ${escapeHtml(re.title)}</button>`
      )
      .join('')}`;
    dom.inspThreads.querySelectorAll('[data-jump]').forEach((btn) => {
      btn.addEventListener('click', () => stage?.focusEntry(btn.dataset.jump));
    });
  } else if (dom.inspThreads) {
    dom.inspThreads.hidden = true;
    dom.inspThreads.innerHTML = '';
  }

  dom.inspector.hidden = false;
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

  if (DRAWER_SORT === 'video') {
    items.sort(
      (a, b) => Number(Boolean(b.video)) - Number(Boolean(a.video)) || curatedCompare(a, b)
    );
  } else if (DRAWER_SORT === 'az') items.sort((a, b) => a.title.localeCompare(b.title));
  else if (DRAWER_SORT === 'za') items.sort((a, b) => b.title.localeCompare(a.title));
  else if (DRAWER_SORT === 'paper') {
    items.sort(
      (a, b) => Number(Boolean(b.paper)) - Number(Boolean(a.paper)) || curatedCompare(a, b)
    );
  } else if (DRAWER_SORT === 'demo') {
    items.sort((a, b) => Number(Boolean(b.demo)) - Number(Boolean(a.demo)) || curatedCompare(a, b));
  }

  if (dom.drawerCount) {
    dom.drawerCount.textContent = `${items.length} of ${ALL_ENTRIES.length} pinned notes`;
  }

  if (!items.length) {
    dom.drawerGrid.innerHTML = `<div class="catalog-empty">
      <p class="catalog-empty-glyph">∅</p>
      <p>No pinned notes match that filter.</p>
    </div>`;
    return;
  }

  const darkPaper = document.documentElement.classList.contains('theme-light');

  dom.drawerGrid.innerHTML = items
    .map((entry) => {
      const thumb = getThumbDataUrl(entry, { darkPaper, width: 420, height: 220 });
      const badges = [
        `<span class="card-badge">${escapeHtml(entry.domainLabel)}</span>`,
        entry.video ? '<span class="card-badge">▶ Video</span>' : '',
        entry.category === 'essay' ? '<span class="card-badge card-badge-alt">Essay</span>' : '',
        entry.paper ? '<span class="card-badge card-badge-doc">Paper</span>' : '',
        entry.demo ? '<span class="card-badge card-badge-doc">Demo</span>' : '',
      ]
        .filter(Boolean)
        .join('');

      const videoMarkup = entry.video
        ? `<video class="catalog-card-video" muted loop playsinline preload="none" data-src="${escapeHtml(entry.video)}"></video>`
        : '';

      return `<article class="catalog-card" style="--card-accent:${escapeHtml(entry.accent)}" data-id="${escapeHtml(entry.id)}">
        <div class="catalog-card-media" data-action="focus">
          <img src="${thumb}" alt="" loading="lazy" />
          ${videoMarkup}
          <span class="catalog-card-formula">${escapeHtml(entry.formula)}</span>
        </div>
        <div class="catalog-card-body">
          <div class="catalog-card-badges">${badges}</div>
          <h3 class="catalog-card-title">${escapeHtml(entry.title)}</h3>
          <p class="catalog-card-pitch">${escapeHtml(entry.plainPitch || 'Interactive mathematical study.')}</p>
          <div class="catalog-card-actions">
            <a class="card-btn-primary" href="${escapeHtml(entry.href)}">${entry.category === 'essay' ? 'Read →' : 'Open →'}</a>
            <a class="card-btn-ghost" href="${escapeHtml(landingPageHref(entry))}" title="Open standalone landing page">Page</a>
            <button type="button" class="card-btn-ghost" data-action="notes">Notes</button>
            <button type="button" class="card-btn-ghost" data-action="focus" title="Locate on 3D Pinboard">Pin</button>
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
        stage?.focusEntry(entry.id);
      });
    });
    card.querySelector('[data-action="notes"]')?.addEventListener('click', () => {
      closeDrawer();
      openShowcase(entry, 'overview');
    });

    // Hover-play demo video inside catalog cards
    const vid = card.querySelector('.catalog-card-video');
    if (vid) {
      card.addEventListener('mouseenter', () => {
        if (!vid.src && vid.dataset.src) {
          attachVideoFallback(vid, vid.dataset.src);
          vid.src = vid.dataset.src;
          vid.addEventListener(
            'loadeddata',
            () => {
              vid.classList.add('is-ready');
              vid.play().catch(() => {});
            },
            { once: true }
          );
        } else if (vid.classList.contains('is-ready')) {
          vid.play().catch(() => {});
        }
      });
      card.addEventListener('mouseleave', () => {
        vid.pause();
      });
    }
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

  paintMiniCanvas(dom.modalThumb, entry);
  dom.modalTitle.textContent = entry.title;
  dom.modalSub.textContent = `${entry.domainLabel} · ${entry.formula}`;
  dom.modalLaunch.href = entry.href || '#';
  dom.modalLaunch.textContent = entry.category === 'essay' ? '▶ Read Essay' : '▶ Open Lab';

  if (dom.modalPage) dom.modalPage.href = landingPageHref(entry);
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
    const modalVid = dom.modalBody.querySelector('video');
    if (modalVid) attachVideoFallback(modalVid, entry.video);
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

/* ── Controls & Keyboard Wiring ── */
function wireControls() {
  wirePopouts();

  // Inline board search spotlight
  dom.boardSearch?.addEventListener('input', (e) => applyBoardSearch(e.target.value));
  dom.boardSearchClear?.addEventListener('click', () => {
    if (dom.boardSearch) dom.boardSearch.value = '';
    applyBoardSearch('');
    dom.boardSearch?.focus();
  });

  // Board layout switcher
  dom.layoutBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.layout;
      dom.layoutBtns.forEach((b) => {
        const act = b === btn;
        b.classList.toggle('is-active', act);
        b.setAttribute('aria-pressed', String(act));
      });
      stage?.setLayout(mode);
    });
  });

  // Board controls (bottom-right)
  dom.btnFitBoard?.addEventListener('click', () => stage?.fitBoard());
  dom.btnZoomIn?.addEventListener('click', () => stage?.zoomBy(-3.2));
  dom.btnZoomOut?.addEventListener('click', () => stage?.zoomBy(3.2));
  dom.btnToggleThreads?.addEventListener('click', () => {
    THREADS_ON = !THREADS_ON;
    dom.btnToggleThreads.classList.toggle('is-active', THREADS_ON);
    dom.btnToggleThreads.setAttribute('aria-pressed', String(THREADS_ON));
    stage?.setThreadsVisible(THREADS_ON);
  });
  dom.btnSurprise?.addEventListener('click', () => stage?.spinRandom());

  // Inspector actions
  dom.inspClose?.addEventListener('click', () => stage?.fitBoard());
  dom.inspNotes?.addEventListener('click', () => openShowcase(CURRENT_ENTRY, 'overview'));
  dom.inspVideoBtn?.addEventListener('click', () => openShowcase(CURRENT_ENTRY, 'video'));
  dom.inspVideoExpand?.addEventListener('click', () => openShowcase(CURRENT_ENTRY, 'video'));
  dom.inspPaper?.addEventListener('click', () => openShowcase(CURRENT_ENTRY, 'paper'));
  dom.inspDemo?.addEventListener('click', () => openShowcase(CURRENT_ENTRY, 'demo'));
  dom.inspShare?.addEventListener('click', () => {
    if (!CURRENT_ENTRY) return;
    shareUrl(CURRENT_ENTRY.title, CURRENT_ENTRY.plainPitch, landingPageUrl(CURRENT_ENTRY));
  });

  // Drawer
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

  // Site share
  dom.shareSiteBtn?.addEventListener('click', () => {
    closeAllPopouts();
    shareUrl(
      'Mathematical Explorations',
      'Interactive open-source mathematical experiments and visualizations.',
      'https://math.cognotik.com/'
    );
  });

  // Showcase modal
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

  // Dismiss hint on first pan/click
  dom.canvas?.addEventListener(
    'pointerdown',
    () => {
      if (dom.gestureHint) dom.gestureHint.classList.add('is-hidden');
    },
    { once: true }
  );

  // Theme change -> refresh 3D pinboard paper & headers
  document.addEventListener('themechange', () => {
    clearThumbCache();
    stage?.refreshTheme();
    if (CURRENT_ENTRY) paintMiniCanvas(dom.inspThumb, CURRENT_ENTRY);
    if (!dom.drawer.hidden) renderDrawerGrid();
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

    if (e.key === 'Escape') {
      if (!dom.modal.hidden) closeShowcase();
      else if (!dom.drawer.hidden) closeDrawer();
      else if (typing) {
        document.activeElement.blur();
      } else if (CURRENT_ENTRY) {
        stage?.fitBoard();
      } else {
        closeAllPopouts();
      }
      return;
    }

    if (typing) return;

    if (e.key === '/') {
      e.preventDefault();
      dom.boardSearch?.focus();
    } else if (!dom.modal.hidden || !dom.drawer.hidden) {
      return;
    } else if (e.key === '0') {
      stage?.fitBoard();
    } else if (e.key === '+' || e.key === '=') {
      stage?.zoomBy(-3);
    } else if (e.key === '-') {
      stage?.zoomBy(3);
    } else if (e.key === 'r' || e.key === 'R') {
      stage?.spinRandom();
    } else if ((e.key === 'i' || e.key === 'I') && CURRENT_ENTRY) {
      openShowcase(CURRENT_ENTRY, 'overview');
    } else if (e.key === 'Enter' && CURRENT_ENTRY) {
      launchEntry(CURRENT_ENTRY);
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
    showToast(`Catalog error: ${err.message || err}`);
    return;
  }

  stage = createPinboardStage(dom.canvas, {
    onSelect: (entry) => updateInspector(entry),
    onLaunch: (entry) => launchEntry(entry),
  });
  stage.setEntries(ALL_ENTRIES);

  // Deep-link support (?q=..., ?entry=..., ?tab=...)
  const params = new URLSearchParams(location.search);
  const initialQ = params.get('q');
  const initialEntryId = params.get('entry');
  const initialTab = params.get('tab') || 'overview';

  if (initialQ && dom.boardSearch) {
    dom.boardSearch.value = initialQ;
    applyBoardSearch(initialQ);
  }
  if (initialEntryId) {
    stage.focusEntry(initialEntryId);
    const found = ALL_ENTRIES.find((e) => e.id === initialEntryId);
    if (found) openShowcase(found, initialTab);
  }
}

init();
