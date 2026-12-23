/* ============================================================
   js/home-browse.js
   Renders the home page directly from the unified manifest
   (manifest.json, schema v2). Provides search, category tabs,
   tag facets, sorting, density toggle, per-group collapsing,
   lazy video/README loading and deep-linkable URL state.

   Replaces the old js/home-data.js (labs.json/games.json/…).
   ============================================================ */

import {
  CATEGORY_META,
  CATEGORY_ORDER,
  SECTION_LABEL,
  curatedCompare,
  dirOf,
  escapeHtml,
  handleShareAction,
  isExternal,
  landingPageHref,
  landingPageUrl,
  normalizeEntry,
  renderDemoSeriesEmbedHtml,
  renderOverviewIntroHtml,
  renderProjectMetaHtml,
  renderProjectShareHtml,
  renderProjectTabsHtml,
  resolveRef,
  typesetElement,
  wireTablistKeys,
} from './project-view.js';

const MANIFEST_URL = 'manifest.json';
/** Cards shown per group before the "show all" affordance appears. */
const PREVIEW_COUNT = 6;

/* ---------------------------------------------------------- *
 * Tiny helpers
 * ---------------------------------------------------------- */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const debounce = (fn, ms) => {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
};

/* ---------------------------------------------------------- *
 * State
 * ---------------------------------------------------------- */

const state = {
  q: '',
  cat: 'all',
  tags: new Set(),
  sort: 'curated',
  view: 'grid',
  expanded: new Set(), // group keys the user has expanded
  entry: null, // id of the entry whose notes are open (bookmarkable)
  tab: 'overview', // active modal document tab ('overview' | 'paper' | 'demo')
};

/** @type {Array<object>} normalized entries */
let ENTRIES = [];
/** @type {Map<string, object>} */
const BY_ID = new Map();
/** @type {Map<string, Promise<string>>} readme markdown cache */
const README_CACHE = new Map();

let videoObserver = null;

const el = {};

/* ---------------------------------------------------------- *
 * Search
 * ---------------------------------------------------------- */

function scoreEntry(entry, terms) {
  let score = 0;
  for (const term of terms) {
    if (!entry.haystack.includes(term)) return -1;
    if (entry.titleLower.startsWith(term)) score += 100;
    else if (entry.titleLower.includes(term)) score += 60;
    if (entry.tags.some((t) => t.toLowerCase().includes(term))) score += 25;
    if (entry.id.includes(term)) score += 15;
    score += 5;
  }
  return score;
}

function highlight(text, terms) {
  let html = escapeHtml(text);
  if (!terms.length) return html;
  const pattern = terms
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .sort((a, b) => b.length - a.length)
    .join('|');
  return html.replace(new RegExp(`(${pattern})`, 'gi'), '<mark>$1</mark>');
}

/* ---------------------------------------------------------- *
 * URL state
 * ---------------------------------------------------------- */

function parseTabParam(val) {
  return val === 'learn' || val === 'paper' || val === 'demo' ? val : 'overview';
}

function resolveEntryTab(entry, tab) {
  if (tab === 'learn' && entry.background) return 'learn';
  if (tab === 'paper' && entry.paper) return 'paper';
  if (tab === 'demo' && entry.demo) return 'demo';
  return 'overview';
}

function readUrlState() {
  const params = new URLSearchParams(location.search);
  state.q = params.get('q') || '';
  const cat = params.get('cat');
  state.cat = cat && (cat === 'all' || CATEGORY_META[cat]) ? cat : 'all';
  state.sort = ['curated', 'az', 'za', 'media'].includes(params.get('sort'))
    ? params.get('sort')
    : 'curated';
  state.view = params.get('view') === 'list' ? 'list' : 'grid';
  state.tags = new Set((params.get('tag') || '').split(',').filter(Boolean));
  state.entry = params.get('entry') || null;
  state.tab = parseTabParam(params.get('tab'));
}

function writeUrlState(push = false) {
  const params = new URLSearchParams();
  if (state.q) params.set('q', state.q);
  if (state.cat !== 'all') params.set('cat', state.cat);
  if (state.sort !== 'curated') params.set('sort', state.sort);
  if (state.view !== 'grid') params.set('view', state.view);
  if (state.tags.size) params.set('tag', Array.from(state.tags).join(','));
  if (state.entry) params.set('entry', state.entry);
  if (state.entry && state.tab !== 'overview') params.set('tab', state.tab);
  const qs = params.toString();
  const url = `${location.pathname}${qs ? `?${qs}` : ''}${location.hash}`;
  if (push) history.pushState({ entry: state.entry, tab: state.tab }, '', url);
  else history.replaceState({ entry: state.entry, tab: state.tab }, '', url);
}

const filtersActive = () => Boolean(state.q || state.cat !== 'all' || state.tags.size);

/* ---------------------------------------------------------- *
 * Rendering — controls
 * ---------------------------------------------------------- */

function renderCatTabs() {
  const counts = { all: ENTRIES.length };
  for (const e of ENTRIES) counts[e.category] = (counts[e.category] || 0) + 1;

  const tabs = [{ key: 'all', label: 'All' }].concat(
    CATEGORY_ORDER.filter((c) => counts[c]).map((c) => ({
      key: c,
      label: CATEGORY_META[c].short,
    }))
  );

  el.catTabs.innerHTML = tabs
    .map(
      (t) => `
          <button type="button" class="cat-tab" role="tab"
                  data-cat="${t.key}"
                  aria-selected="${state.cat === t.key}">
            ${escapeHtml(t.label)}
            <span class="cat-count">${counts[t.key] || 0}</span>
          </button>`
    )
    .join('');
}

function renderTagChips() {
  const freq = new Map();
  for (const e of ENTRIES) {
    if (state.cat !== 'all' && e.category !== state.cat) continue;
    for (const tag of e.tags) freq.set(tag, (freq.get(tag) || 0) + 1);
  }
  // Keep any active tag visible even if the category filter hides it.
  for (const tag of state.tags) if (!freq.has(tag)) freq.set(tag, 0);

  const tags = Array.from(freq.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

  if (tags.length < 2) {
    el.tagRow.hidden = true;
    return;
  }
  el.tagRow.hidden = false;

  const VISIBLE = 12;
  el.tagChips.innerHTML = tags
    .map(
      ([tag, n], i) => `
          <button type="button" class="tag-chip${i >= VISIBLE ? ' is-overflow' : ''}"
                  data-tag="${escapeHtml(tag)}"
                  aria-pressed="${state.tags.has(tag)}"
                  ${i >= VISIBLE && !el.tagMore.dataset.open ? 'hidden' : ''}>
            ${escapeHtml(tag)}${n ? ` <span class="cat-count">${n}</span>` : ''}
          </button>`
    )
    .join('');

  el.tagMore.hidden = tags.length <= VISIBLE;
  el.tagMore.textContent = el.tagMore.dataset.open ? 'fewer ▴' : `more ▾`;
}

/* ---------------------------------------------------------- *
 * Rendering — cards
 * ---------------------------------------------------------- */

function cardMarkup(entry, terms) {
  const mediaHtml = entry.video
    ? `<div class="entry-media featured-card-media" data-video="${escapeHtml(entry.video)}">
           <button type="button" class="featured-card-play" aria-label="Play demo of ${escapeHtml(
             entry.title
           )}"></button>
         </div>`
    : '';

  const badges = [
    `<span class="entry-badge is-cat-${entry.category}">${escapeHtml(
      CATEGORY_META[entry.category].short
    )}</span>`,
  ];
  const sectionLabel = SECTION_LABEL[entry.section];
  if (
    sectionLabel &&
    sectionLabel.toLowerCase() !== CATEGORY_META[entry.category].short.toLowerCase()
  ) {
    badges.push(`<span class="entry-badge">${escapeHtml(sectionLabel)}</span>`);
  }
  if (entry.video) badges.push('<span class="entry-badge is-media">▶ demo</span>');
  if (entry.paper) badges.push('<span class="entry-badge is-paper">paper</span>');
  if (entry.demo) badges.push('<span class="entry-badge is-demo">demo series</span>');
  if (entry.external) badges.push('<span class="entry-badge">external ↗</span>');

  const subtitle = entry.subtitle
    ? `<p class="entry-sub">${highlight(entry.subtitle, terms)}</p>`
    : '';

  // The description may carry trusted inline HTML (links) authored in entry.json.
  const description = entry.description
    ? `<div class="entry-pitch">${entry.description}</div>`
    : '';

  return `
      <article class="entry-card" data-id="${escapeHtml(entry.id)}" tabindex="0"
               role="button" aria-label="Read notes for ${escapeHtml(entry.title)}">
        <div class="entry-card-top">
          <span class="entry-icon" aria-hidden="true">${escapeHtml(entry.icon)}</span>
          <div class="entry-heads">
            <h3 class="entry-title">${highlight(entry.title, terms)}</h3>
            ${subtitle}
          </div>
        </div>
        ${mediaHtml}
         ${description}
        <div class="entry-foot">
          ${badges.join('')}
          <div class="entry-actions">
            <a class="entry-page" href="${escapeHtml(landingPageHref(entry))}"
               aria-label="Open project page for ${escapeHtml(entry.title)}">Page</a>
            <a class="entry-open" href="${escapeHtml(entry.href)}"
               ${entry.external ? 'target="_blank" rel="noopener"' : ''}
               aria-label="${escapeHtml(entry.launchLabel)}">Open <span class="arrow">→</span></a>
          </div>
        </div>
      </article>`;
}

function render() {
  const terms = state.q.toLowerCase().split(/\s+/).filter(Boolean);

  // 1. filter
  let rows = ENTRIES.filter((e) => {
    if (state.cat !== 'all' && e.category !== state.cat) return false;
    for (const tag of state.tags) if (!e.tags.includes(tag)) return false;
    return true;
  });

  if (terms.length) {
    rows = rows
      .map((e) => ({ e, s: scoreEntry(e, terms) }))
      .filter((r) => r.s >= 0)
      .sort((a, b) => b.s - a.s || curatedCompare(a.e, b.e))
      .map((r) => r.e);
  } else {
    rows.sort(curatedCompare);
  }

  // 2. sort override
  if (state.sort === 'az') rows.sort((a, b) => a.title.localeCompare(b.title));
  else if (state.sort === 'za') rows.sort((a, b) => b.title.localeCompare(a.title));
  else if (state.sort === 'media')
    rows.sort((a, b) => Number(!!b.video) - Number(!!a.video) || curatedCompare(a, b));

  // 3. group (flat when searching or a single category is pinned)
  const flat = terms.length > 0 || state.cat !== 'all';
  const groups = flat
    ? [
        {
          key: state.cat === 'all' ? 'results' : state.cat,
          label: state.cat === 'all' ? 'Results' : CATEGORY_META[state.cat].label,
          blurb: state.cat === 'all' ? '' : CATEGORY_META[state.cat].blurb,
          items: rows,
        },
      ]
    : CATEGORY_ORDER.map((c) => ({
        key: c,
        label: CATEGORY_META[c].label,
        blurb: CATEGORY_META[c].blurb,
        items: rows.filter((e) => e.category === c),
      })).filter((g) => g.items.length);

  // 4. paint
  el.groups.innerHTML = groups
    .map((g) => {
      const collapsed = !flat && !state.expanded.has(g.key) && g.items.length > PREVIEW_COUNT;
      const shown = collapsed ? g.items.slice(0, PREVIEW_COUNT) : g.items;
      const more = collapsed
        ? `<button type="button" class="group-more" data-group="${escapeHtml(g.key)}">
               Show all ${g.items.length} ${escapeHtml(g.label.toLowerCase())} ▾
             </button>`
        : '';
      return `
          <section class="entry-group" id="group-${escapeHtml(g.key)}">
            <header class="entry-group-head">
              <h2>${escapeHtml(g.label)}</h2>
              <span class="entry-group-count">${g.items.length}</span>
              ${g.blurb ? `<p class="entry-group-sub">${escapeHtml(g.blurb)}</p>` : ''}
            </header>
            <div class="entry-grid">
              ${shown.map((e) => cardMarkup(e, terms)).join('')}
            </div>
            ${more}
          </section>`;
    })
    .join('');

  el.groups.hidden = rows.length === 0;
  el.empty.hidden = rows.length !== 0;

  el.status.innerHTML = rows.length
    ? `<strong>${rows.length}</strong> of ${ENTRIES.length} entries${
        filtersActive() ? ' · filtered' : ''
      }`
    : `no matches in ${ENTRIES.length} entries`;

  el.reset.hidden = !filtersActive();
  document.body.classList.toggle('view-list', state.view === 'list');
  el.browse.classList.toggle('view-list', state.view === 'list');

  observeVideos();
}

/* ---------------------------------------------------------- *
 * Lazy demo videos
 * ---------------------------------------------------------- */

function mountVideo(container) {
  if (container.dataset.mounted) return;
  container.dataset.mounted = '1';
  const src = container.dataset.video;
  const video = document.createElement('video');
  video.className = 'featured-card-video';
  video.src = src;
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.preload = 'metadata';
  video.setAttribute('aria-hidden', 'true');
  container.insertBefore(video, container.firstChild);

  const play = () => {
    const p = video.play();
    if (p && p.catch) p.catch(() => {});
    container.classList.add('is-playing');
  };
  const pause = () => {
    video.pause();
    container.classList.remove('is-playing');
  };

  const card = container.closest('.entry-card, .modal-media');
  if (card && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    card.addEventListener('mouseenter', play);
    card.addEventListener('mouseleave', pause);
  }
  const btn = container.querySelector('.featured-card-play');
  if (btn) {
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      ev.preventDefault();
      if (video.paused) play();
      else pause();
    });
  }
}

function observeVideos() {
  const targets = $$('.entry-media[data-video]:not([data-mounted])');
  if (!targets.length) return;
  if (!('IntersectionObserver' in window)) {
    targets.forEach(mountVideo);
    return;
  }
  if (!videoObserver) {
    videoObserver = new IntersectionObserver(
      (entries) => {
        for (const it of entries) {
          if (it.isIntersecting) {
            mountVideo(it.target);
            videoObserver.unobserve(it.target);
          }
        }
      },
      { rootMargin: '200px 0px' }
    );
  }
  targets.forEach((t) => videoObserver.observe(t));
}

/* ---------------------------------------------------------- *
 * Modal
 * ---------------------------------------------------------- */

function fetchReadme(url) {
  if (!README_CACHE.has(url)) {
    README_CACHE.set(
      url,
      fetch(url)
        .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`HTTP ${r.status}`))))
        .catch(() => null)
    );
  }
  return README_CACHE.get(url);
}

function renderMarkdown(md, baseDir) {
  if (!window.marked) return `<pre>${escapeHtml(md)}</pre>`;
  // Drop YAML front-matter if present.
  const body = md.replace(/^---\n[\s\S]*?\n---\n/, '');
  const html =
    typeof window.marked.parse === 'function' ? window.marked.parse(body) : window.marked(body);

  const holder = document.createElement('div');
  holder.innerHTML = html;

  // Re-anchor relative links / images at the document's directory.
  for (const node of holder.querySelectorAll('[src], [href]')) {
    const attr = node.hasAttribute('src') ? 'src' : 'href';
    const value = node.getAttribute(attr);
    if (!value || value.startsWith('#') || isExternal(value) || value.startsWith('/')) {
      if (attr === 'href' && isExternal(value || '')) {
        node.setAttribute('target', '_blank');
        node.setAttribute('rel', 'noopener');
      }
      continue;
    }
    node.setAttribute(attr, resolveRef(baseDir, value));
  }

  // Mermaid fences → <div class="mermaid">
  for (const code of holder.querySelectorAll('pre > code.language-mermaid')) {
    const div = document.createElement('div');
    div.className = 'mermaid';
    div.textContent = code.textContent;
    code.parentElement.replaceWith(div);
  }
  return holder.innerHTML;
}

function renderModalTabs(entry) {
  if (!el.modalTabs) return;
  if (!entry.background && !entry.paper && !entry.demo) {
    el.modalTabs.hidden = true;
    el.modalTabs.innerHTML = '';
    return;
  }
  el.modalTabs.hidden = false;
  el.modalTabs.innerHTML = renderProjectTabsHtml(entry, state.tab);
}

function syncModalLinks(entry) {
  if (el.modalPageLink) {
    el.modalPageLink.href = landingPageHref(entry, { tab: state.tab });
    el.modalPageLink.setAttribute('aria-label', `Open standalone project page for ${entry.title}`);
  }
  renderShare(entry);
}

async function renderModalTabContent(entry, tab) {
  const activeTab = resolveEntryTab(entry, tab);
  state.tab = activeTab;
  syncModalLinks(entry);
  el.modalBody.classList.toggle('is-demo-tab', activeTab === 'demo');
  if (el.modalTabs && !el.modalTabs.hidden) {
    $$('.modal-tab', el.modalTabs).forEach((btn) =>
      btn.setAttribute('aria-selected', String(btn.dataset.tab === activeTab))
    );
  }

  if (activeTab === 'demo') {
    el.modalBody.innerHTML = renderDemoSeriesEmbedHtml(entry);
    return;
  }

  if (activeTab === 'learn') {
    el.modalBody.innerHTML = '<p class="readme-loading">Loading background guide…</p>';
    const md = await fetchReadme(entry.background);
    if (!el.overlay.classList.contains('open') || state.entry !== entry.id || state.tab !== 'learn')
      return;
    if (md == null) {
      el.modalBody.innerHTML = `<p class="readme-loading">Background guide unavailable — <a href="${escapeHtml(
        entry.background
      )}">open the raw file</a>.</p>`;
    } else {
      el.modalBody.innerHTML = renderMarkdown(md, dirOf(entry.background));
      typesetModal();
    }
    return;
  }

  if (activeTab === 'paper') {
    el.modalBody.innerHTML = '<p class="readme-loading">Loading paper draft…</p>';
    const md = await fetchReadme(entry.paper);
    if (!el.overlay.classList.contains('open') || state.entry !== entry.id || state.tab !== 'paper')
      return;
    if (md == null) {
      el.modalBody.innerHTML = `<p class="readme-loading">Paper draft unavailable — <a href="${escapeHtml(
        entry.paper
      )}">open the raw file</a>.</p>`;
    } else {
      el.modalBody.innerHTML = renderMarkdown(md, dirOf(entry.paper));
      typesetModal();
    }
    return;
  }

  el.modalBody.innerHTML = renderOverviewIntroHtml(entry);
  if (entry.readme) {
    el.modalBody.insertAdjacentHTML('beforeend', '<p class="readme-loading">Loading notes…</p>');
    const md = await fetchReadme(entry.readme);
    if (
      !el.overlay.classList.contains('open') ||
      state.entry !== entry.id ||
      state.tab !== 'overview'
    )
      return;
    const loading = el.modalBody.querySelector('.readme-loading');
    if (loading) loading.remove();
    if (md == null) {
      el.modalBody.insertAdjacentHTML(
        'beforeend',
        `<p class="readme-loading">Notes unavailable — <a href="${escapeHtml(
          entry.readme
        )}">open the raw file</a>.</p>`
      );
    } else {
      el.modalBody.insertAdjacentHTML('beforeend', renderMarkdown(md, dirOf(entry.readme)));
      typesetModal();
    }
  }
}

let lastFocus = null;

async function openModal(id, { push = true, tab } = {}) {
  const entry = BY_ID.get(id);
  if (!entry) return;
  if (!el.overlay.classList.contains('open')) lastFocus = document.activeElement;

  const requestedTab = tab !== undefined ? tab : state.entry === id ? state.tab : 'overview';
  const activeTab = resolveEntryTab(entry, requestedTab);

  // Reflect the open entry in the URL so it can be linked / bookmarked.
  if (
    state.entry !== id ||
    state.tab !== activeTab ||
    !new URLSearchParams(location.search).has('entry')
  ) {
    state.entry = id;
    state.tab = activeTab;
    writeUrlState(push);
  }

  el.modalIcon.textContent = entry.icon;
  el.modalTitle.textContent = entry.title;
  el.modalSubtitle.textContent = entry.subtitle || '';
  el.modalLaunch.href = entry.href;
  el.modalLaunch.setAttribute('aria-label', entry.launchLabel);
  if (entry.external) {
    el.modalLaunch.target = '_blank';
    el.modalLaunch.rel = 'noopener';
  } else {
    el.modalLaunch.removeAttribute('target');
    el.modalLaunch.removeAttribute('rel');
  }

  // Meta strip: badges + repository provenance (shared with standalone landing pages).
  el.modalMeta.innerHTML = renderProjectMetaHtml(entry);
  syncModalLinks(entry);

  if (entry.video) {
    el.modalMedia.dataset.video = entry.video;
    el.modalMedia.innerHTML = `<button type="button" class="featured-card-play" aria-label="Play demo"></button>`;
    delete el.modalMedia.dataset.mounted;
    mountVideo(el.modalMedia);
  } else {
    delete el.modalMedia.dataset.video;
    delete el.modalMedia.dataset.mounted;
    el.modalMedia.innerHTML = '';
  }

  renderModalTabs(entry);

  el.overlay.classList.add('open');
  el.overlay.setAttribute('aria-hidden', 'false');
  document.body.classList.add('modal-open');
  el.modalCard.scrollTop = 0;
  el.modalClose.focus();

  await renderModalTabContent(entry, activeTab);
}
/* ---------------------------------------------------------- *
 * Share buttons (delegated to shared js/project-view.js)
 * ---------------------------------------------------------- */
function shareUrlFor(entry) {
  return landingPageUrl(entry, { tab: state.tab });
}
function renderShare(entry) {
  if (!el.modalShare) return;
  el.modalShare.innerHTML = renderProjectShareHtml(entry, {
    shareUrl: shareUrlFor(entry),
    includeNative: Boolean(navigator.share),
  });
  el.modalShare.dataset.id = entry.id;
}
async function onShareClick(ev) {
  const btn = ev.target.closest('button[data-share]');
  if (!btn) return;
  const entry = BY_ID.get(el.modalShare.dataset.id);
  if (!entry) return;
  await handleShareAction(btn, {
    title: entry.title,
    subtitle: entry.subtitle || entry.title,
    url: shareUrlFor(entry),
  });
}

function typesetModal() {
  typesetElement(el.modalBody);
}

function closeModal() {
  el.overlay.classList.remove('open');
  el.overlay.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('modal-open');
  if (el.modalTabs) {
    el.modalTabs.innerHTML = '';
    el.modalTabs.hidden = true;
  }
  el.modalBody.classList.remove('is-demo-tab');
  el.modalBody.innerHTML = '';
  el.modalMedia.innerHTML = '';
  state.tab = 'overview';
  if (state.entry) {
    state.entry = null;
    writeUrlState();
  }
  if (lastFocus && lastFocus.focus) lastFocus.focus();
}

/* ---------------------------------------------------------- *
 * Structured data (ItemList) from the manifest
 * ---------------------------------------------------------- */

function emitItemList() {
  const base = 'https://math.cognotik.com/';
  const script = document.createElement('script');
  script.type = 'application/ld+json';
  script.textContent = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Mathematical Explorations — all entries',
    itemListOrder: 'https://schema.org/ItemListOrderAscending',
    numberOfItems: ENTRIES.length,
    itemListElement: ENTRIES.map((e, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: e.title,
      url: e.external ? e.href : base + e.href,
    })),
  });
  document.head.appendChild(script);
}

/* ---------------------------------------------------------- *
 * Wiring
 * ---------------------------------------------------------- */

function bind() {
  // Search
  const onSearch = debounce(() => {
    state.q = el.search.value.trim();
    el.searchClear.hidden = !state.q;
    writeUrlState();
    render();
  }, 140);
  el.search.addEventListener('input', onSearch);
  el.searchClear.addEventListener('click', () => {
    el.search.value = '';
    state.q = '';
    el.searchClear.hidden = true;
    writeUrlState();
    render();
    el.search.focus();
  });

  // Category tabs
  el.catTabs.addEventListener('click', (ev) => {
    const btn = ev.target.closest('.cat-tab');
    if (!btn) return;
    state.cat = btn.dataset.cat;
    renderCatTabs();
    renderTagChips();
    writeUrlState();
    render();
  });

  // Tag chips
  el.tagChips.addEventListener('click', (ev) => {
    const chip = ev.target.closest('.tag-chip');
    if (!chip) return;
    const tag = chip.dataset.tag;
    if (state.tags.has(tag)) state.tags.delete(tag);
    else state.tags.add(tag);
    renderTagChips();
    writeUrlState();
    render();
  });
  el.tagMore.addEventListener('click', () => {
    if (el.tagMore.dataset.open) delete el.tagMore.dataset.open;
    else el.tagMore.dataset.open = '1';
    renderTagChips();
  });

  // Sort + view
  el.sort.addEventListener('change', () => {
    state.sort = el.sort.value;
    writeUrlState();
    render();
  });
  $$('.view-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.view = btn.dataset.view;
      $$('.view-btn').forEach((b) =>
        b.setAttribute('aria-pressed', String(b.dataset.view === state.view))
      );
      writeUrlState();
      render();
    });
  });

  // Reset
  const reset = () => {
    state.q = '';
    state.cat = 'all';
    state.tags.clear();
    el.search.value = '';
    el.searchClear.hidden = true;
    renderCatTabs();
    renderTagChips();
    writeUrlState();
    render();
  };
  el.reset.addEventListener('click', reset);
  el.emptyReset.addEventListener('click', reset);

  // Cards: click / keyboard → modal; the Open button is a real link.
  el.groups.addEventListener('click', (ev) => {
    const more = ev.target.closest('.group-more');
    if (more) {
      state.expanded.add(more.dataset.group);
      render();
      return;
    }
    if (ev.target.closest('a, button')) return;
    const card = ev.target.closest('.entry-card');
    if (card) openModal(card.dataset.id);
  });
  el.groups.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    const card = ev.target.closest('.entry-card');
    if (!card || ev.target !== card) return;
    ev.preventDefault();
    openModal(card.dataset.id);
  });

  // Modal
  el.modalClose.addEventListener('click', closeModal);
  if (el.modalShare) el.modalShare.addEventListener('click', onShareClick);
  if (el.modalTabs) {
    el.modalTabs.addEventListener('click', (ev) => {
      const btn = ev.target.closest('.modal-tab');
      if (!btn || !state.entry) return;
      const entry = BY_ID.get(state.entry);
      const nextTab = btn.dataset.tab;
      if (!entry || !nextTab || state.tab === nextTab) return;
      state.tab = nextTab;
      writeUrlState(false);
      renderModalTabContent(entry, nextTab);
    });
    wireTablistKeys(el.modalTabs);
  }
  el.overlay.addEventListener('click', (ev) => {
    if (ev.target === el.overlay) closeModal();
  });
  // Back / forward: restore (or dismiss) the bookmarked entry window.
  window.addEventListener('popstate', () => {
    const params = new URLSearchParams(location.search);
    const wanted = params.get('entry');
    const tab = parseTabParam(params.get('tab'));
    if (wanted && BY_ID.has(wanted)) {
      openModal(wanted, { push: false, tab });
    } else if (el.overlay.classList.contains('open')) {
      state.entry = null;
      closeModal();
    }
  });

  // Nav category jumps
  $$('[data-jump-cat]').forEach((a) => {
    a.addEventListener('click', () => {
      state.cat = a.dataset.jumpCat;
      renderCatTabs();
      renderTagChips();
      writeUrlState();
      render();
    });
  });

  // Global keys
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      if (el.overlay.classList.contains('open')) closeModal();
      else if (document.activeElement === el.search && state.q) {
        el.search.value = '';
        state.q = '';
        el.searchClear.hidden = true;
        writeUrlState();
        render();
      }
      return;
    }
    if (ev.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) {
      ev.preventDefault();
      el.search.focus();
      el.search.select();
    }
  });

  // Sticky-bar shadow + back-to-top
  const sentinel = document.createElement('div');
  el.browse.prepend(sentinel);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([it]) => el.bar.classList.toggle('is-stuck', !it.isIntersecting), {
      rootMargin: '-70px 0px 0px 0px',
    }).observe(sentinel);
  }

  const toTop = $('#backToTop');
  if (toTop) {
    toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
    window.addEventListener(
      'scroll',
      () => toTop.classList.toggle('is-visible', window.scrollY > 600),
      { passive: true }
    );
  }
}

/* ---------------------------------------------------------- *
 * Boot
 * ---------------------------------------------------------- */

async function boot() {
  Object.assign(el, {
    browse: $('#browse'),
    bar: $('#browseBar'),
    search: $('#searchInput'),
    searchClear: $('#searchClear'),
    catTabs: $('#catTabs'),
    tagRow: $('#tagRow'),
    tagChips: $('#tagChips'),
    tagMore: $('#tagMore'),
    sort: $('#sortSelect'),
    status: $('#browseStatus'),
    reset: $('#resetFilters'),
    groups: $('#entryGroups'),
    empty: $('#emptyState'),
    emptyReset: $('#emptyReset'),
    overlay: $('#modalOverlay'),
    modalCard: $('#modalCard'),
    modalIcon: $('#modalIcon'),
    modalTitle: $('#modalTitle'),
    modalSubtitle: $('#modalSubtitle'),
    modalMeta: $('#modalMeta'),
    modalShare: $('#modalShare'),
    modalMedia: $('#modalMedia'),
    modalTabs: $('#modalTabs'),
    modalBody: $('#modalBody'),
    modalPageLink: $('#modalPageLink'),
    modalLaunch: $('#modalLaunch'),
    modalClose: $('#modalClose'),
  });

  // Skeletons while the manifest is in flight.
  el.groups.innerHTML = `<div class="entry-grid">${'<div class="skeleton-card"></div>'.repeat(
    6
  )}</div>`;

  readUrlState();
  el.search.value = state.q;
  el.searchClear.hidden = !state.q;
  el.sort.value = state.sort;
  $$('.view-btn').forEach((b) =>
    b.setAttribute('aria-pressed', String(b.dataset.view === state.view))
  );

  let manifest;
  try {
    const res = await fetch(MANIFEST_URL, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    manifest = await res.json();
  } catch {
    el.groups.innerHTML = '';
    el.status.textContent = 'Could not load manifest.json.';
    el.empty.hidden = false;
    $('.empty-title', el.empty).textContent = 'The manifest failed to load.';
    $('.empty-sub', el.empty).innerHTML =
      'Try a hard refresh, or browse <a href="manifest.json">manifest.json</a> directly.';
    return;
  }

  ENTRIES = (manifest.entries || [])
    .filter((e) => e && !e.hidden && e.href && e.title)
    .map(normalizeEntry);
  ENTRIES.sort(curatedCompare);
  for (const e of ENTRIES) BY_ID.set(e.id, e);

  renderCatTabs();
  renderTagChips();
  bind();
  render();
  emitItemList();

  // Deep link: ?entry=<id> opens that entry's notes immediately.
  const wanted = state.entry;
  if (wanted && BY_ID.has(wanted)) {
    openModal(wanted, { push: false, tab: state.tab });
  } else if (wanted) {
    state.entry = null;
    state.tab = 'overview';
    writeUrlState();
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
