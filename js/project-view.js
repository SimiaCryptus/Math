/* ============================================================
   js/project-view.js
   Shared, isomorphic HTML generation and interactivity for
   Mathematical Explorations project views — used both in the
   embedded home-page modal (js/home-browse.js) and in the
   build-time generated standalone landing pages
   (scripts/generate-seo-pages.cjs + js/companion-page.js).
   ============================================================ */

export const SHARE_BASE = 'https://math.cognotik.com/';

export const CATEGORY_META = {
  lab: {
    label: 'Laboratories',
    short: 'Labs',
    blurb: 'Extended interactive studies — each with notes on the underlying mathematics.',
  },
  game: {
    label: 'Games',
    short: 'Games',
    blurb:
      'Playable sister projects built on the same browser-native tooling — now hosted at games.cognotik.com.',
  },
  essay: {
    label: 'Essays',
    short: 'Essays',
    blurb: 'Long-form investigations into the foundations of computational mathematics.',
  },
};

export const CATEGORY_ORDER = ['lab', 'game', 'essay'];

export const SECTION_ORDER = {
  lab: ['featured', 'essays', 'demos'],
  game: ['games'],
  essay: ['essays'],
};

export const SECTION_LABEL = {
  featured: 'Featured',
  demos: 'Demo',
  essays: 'Essay',
  games: 'Game',
};

export const SHARE_ICONS = {
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18.9 2H22l-6.8 7.8L23 22h-6.2l-4.8-6.3L6.4 22H3.3l7.3-8.3L1 2h6.3l4.4 5.8L18.9 2Zm-1.1 18h1.7L6.3 3.9H4.5L17.8 20Z"/></svg>',
  bluesky:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.2 3.6C7.9 5.6 10.8 9.7 12 12c1.2-2.3 4.1-6.4 6.8-8.4 2-1.4 5.2-2.6 5.2 1 0 .7-.4 6.1-.7 7-.9 3.1-4.1 3.9-7 3.4 5 .9 6.3 3.7 3.5 6.5-5.2 5.4-7.5-1.4-8.1-3.1l-.2-.6-.2.6c-.6 1.7-2.9 8.5-8.1 3.1-2.8-2.8-1.5-5.6 3.5-6.5-2.9.5-6.1-.3-7-3.4-.3-.9-.7-6.3-.7-7 0-3.6 3.2-2.4 5.2-1Z"/></svg>',
  reddit:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 12.1a2.2 2.2 0 0 0-3.7-1.6 10.7 10.7 0 0 0-5.8-1.8l1-4.6 3.2.7a1.6 1.6 0 1 0 .2-1l-3.6-.8a.5.5 0 0 0-.6.4l-1.1 5.3a10.8 10.8 0 0 0-5.9 1.8 2.2 2.2 0 1 0-2.4 3.6v.6c0 3.4 3.9 6.1 8.7 6.1s8.7-2.7 8.7-6.1v-.6a2.2 2.2 0 0 0 1.3-2Zm-14.9 1.6a1.6 1.6 0 1 1 1.6 1.6 1.6 1.6 0 0 1-1.6-1.6Zm8.7 4.1a5.7 5.7 0 0 1-3.8 1.2 5.7 5.7 0 0 1-3.8-1.2.4.4 0 0 1 .6-.6 4.9 4.9 0 0 0 3.2.9 4.9 4.9 0 0 0 3.2-.9.4.4 0 1 1 .6.6Zm-.3-2.5a1.6 1.6 0 1 1 1.6-1.6 1.6 1.6 0 0 1-1.6 1.6Z"/></svg>',
  linkedin:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.4 20.5h-3.6v-5.6c0-1.3 0-3-1.8-3s-2.1 1.4-2.1 2.9v5.7H9.3V9h3.4v1.6h.1a3.8 3.8 0 0 1 3.4-1.9c3.6 0 4.3 2.4 4.3 5.5v6.3ZM5.3 7.4a2.1 2.1 0 1 1 2.1-2.1 2.1 2.1 0 0 1-2.1 2.1Zm1.8 13.1H3.5V9h3.6v11.5ZM22.2 0H1.8A1.8 1.8 0 0 0 0 1.7v20.6A1.8 1.8 0 0 0 1.8 24h20.4a1.8 1.8 0 0 0 1.8-1.7V1.7A1.8 1.8 0 0 0 22.2 0Z"/></svg>',
  email:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm9 7.2L4.3 7H4v.6l8 5.4 8-5.4V7h-.3L12 12.2Z"/></svg>',
  copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.6 13.4a1 1 0 0 1 0-1.4l3.5-3.5a3 3 0 1 1 4.3 4.3l-2 2a1 1 0 1 1-1.5-1.4l2-2a1 1 0 1 0-1.4-1.5l-3.5 3.5a1 1 0 0 1-1.4 0Zm2.8-2.8a1 1 0 0 1 0 1.4l-3.5 3.5a3 3 0 1 1-4.3-4.3l2-2a1 1 0 1 1 1.5 1.4l-2 2a1 1 0 1 0 1.4 1.5l3.5-3.5a1 1 0 0 1 1.4 0Z"/></svg>',
  native:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 16a3 3 0 0 0-2.2 1l-7-4a3 3 0 0 0 0-2l7-4A3 3 0 1 0 15 5l-7 4a3 3 0 1 0 0 6l7 4a3 3 0 1 0 3-3Z"/></svg>',
};

/* ---------------------------------------------------------- *
 * Pure string / path / manifest helpers
 * ---------------------------------------------------------- */

export function escapeHtml(s) {
  return String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
}

export function stripHtml(s) {
  return String(s ?? '').replace(/<[^>]*>/g, ' ');
}

export function plainText(html, maxLen) {
  let t = String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
  if (maxLen && t.length > maxLen) {
    t = t.slice(0, maxLen - 1).replace(/\s+\S*$/, '') + '…';
  }
  return t;
}

export function isExternal(p) {
  return /^[a-z][a-z0-9+.-]*:/i.test(String(p || '')) || String(p || '').startsWith('//');
}

export function normalizePosix(p) {
  const str = String(p || '');
  const abs = str.startsWith('/');
  const out = [];
  for (const part of str.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') {
      if (out.length && out[out.length - 1] !== '..') out.pop();
      else if (!abs) out.push('..');
      continue;
    }
    out.push(part);
  }
  return (abs ? '/' : '') + out.join('/');
}

const MATH_DIR_TO_SLUG = {
  dihedral: 'dihedral-attractors',
  irrational_lattice: 'irrational-lattice',
  layered_ca: 'layered-ca',
  pentagon: 'pentagon-lattice-geometry',
  NAM: 'nam',
  PI_RCC: 'pi-rcc',
  'QQN-Visuals': 'qqn-visuals',
  RCC: 'rcc',
  TEL: 'tel',
};

function mathCanonicalSlug(dir) {
  const raw = String(dir || '').trim();
  if (MATH_DIR_TO_SLUG[raw]) return MATH_DIR_TO_SLUG[raw];
  return raw
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function isLocalHost() {
  return (
    typeof location !== 'undefined' &&
    (location.hostname === 'localhost' ||
      location.hostname === '127.0.0.1' ||
      location.protocol === 'file:')
  );
}

function toCanonicalMathUrl(relPosix) {
  if (isLocalHost()) return relPosix;
  const p = String(relPosix || '').replace(/^\/+/, '');
  const stripIndex = (s) => s.replace(/(^|\/)index\.html$/i, '$1');
  let m = p.match(/^experiments\/([^/]+)\/demo\/series\/(.+)$/);
  if (m) return `/${mathCanonicalSlug(m[1])}/demos/${stripIndex(m[2])}`;
  m = p.match(/^experiments\/([^/]+)\/demo\/([^/]+)$/);
  if (m && m[2].toLowerCase() !== 'index.html') return `/${mathCanonicalSlug(m[1])}/${m[2]}`;
  m = p.match(/^experiments\/([^/]+)\/results\/research-agenda\/(.+)$/);
  if (m) {
    const slug = mathCanonicalSlug(m[1]);
    return m[2] === 'report.html' ? `/${slug}/research/` : `/${slug}/research/${stripIndex(m[2])}`;
  }
  m = p.match(/^experiments\/([^/]+)\/(.+)$/);
  if (m) return `/${mathCanonicalSlug(m[1])}/explore/${stripIndex(m[2])}`;
  m = p.match(/^essays\/([^/]+)\/(.+)$/);
  if (m) {
    const slug = mathCanonicalSlug(m[1]);
    if (slug === 'primegen' && m[2].startsWith('analysis/')) {
      const rest = m[2].slice('analysis/'.length);
      return rest === 'theory_browser.html'
        ? '/primegen/theory/'
        : `/primegen/theory/${stripIndex(rest)}`;
    }
    return `/${slug}/explore/${stripIndex(m[2])}`;
  }
  if (/^glossary\/index\.html$/i.test(p)) return '/glossary/';
  return stripIndex(relPosix);
}

export function resolveRef(dir, value) {
  if (!value) return '';
  if (isExternal(value)) return value;
  const m = /^([^?#]*)([?#][\s\S]*)?$/.exec(value);
  const pathPart = m ? m[1] : value;
  const suffix = (m && m[2]) || '';
  if (pathPart.startsWith('/')) {
    return toCanonicalMathUrl(normalizePosix(pathPart).replace(/^\/+/, '')) + suffix;
  }
  return toCanonicalMathUrl(normalizePosix(`${dir}/${pathPart}`)) + suffix;
}

export function dirOf(p) {
  const idx = String(p || '').lastIndexOf('/');
  return idx < 0 ? '' : String(p).slice(0, idx);
}

/** Normalize git@ / .git URLs into browsable HTTPS repository URLs. */
export function normalizeRepoUrl(url) {
  if (!url) return '';
  let u = String(url).trim();
  const sshMatch = /^git@([^:]+):(.+)$/.exec(u);
  if (sshMatch) {
    u = `https://${sshMatch[1]}/${sshMatch[2]}`;
  }
  return u.replace(/\.git$/i, '').replace(/\/+$/, '');
}

export function repoLabel(repo) {
  if (!repo) return 'source';
  if (repo.slug) return repo.slug;
  const norm = normalizeRepoUrl(repo.url);
  const m = /^https?:\/\/[^/]+\/(.+)$/i.exec(norm);
  return m ? m[1] : 'source';
}

export function repoBrowseUrl(repo, subpath) {
  if (!repo || !repo.url) return '';
  const baseUrl = normalizeRepoUrl(repo.url);
  if (!baseUrl) return '';
  const rel = normalizePosix(subpath || repo.subpath || '');
  if (!rel) return baseUrl;
  const ref = repo.commit || repo.branch || 'HEAD';
  const verb = /bitbucket/i.test(repo.host || '') ? 'src' : 'tree';
  return `${baseUrl}/${verb}/${ref}/${rel}`;
}

export function landingPageHref(entry, { rootPrefix = '/', tab = '' } = {}) {
  const id = typeof entry === 'string' ? entry : entry.id;
  const prefix = rootPrefix === '' ? '/' : rootPrefix;
  const base = `${prefix}${encodeURIComponent(id)}/`;
  return tab && tab !== 'overview' ? `${base}?tab=${encodeURIComponent(tab)}` : base;
}

export function landingPageUrl(entry, { base = SHARE_BASE, tab = '' } = {}) {
  const origin = String(base || SHARE_BASE).replace(/\/+$/, '');
  const id = typeof entry === 'string' ? entry : entry.id;
  const url = `${origin}/${encodeURIComponent(id)}/`;
  return tab && tab !== 'overview' ? `${url}?tab=${encodeURIComponent(tab)}` : url;
}

export function normalizeEntry(raw) {
  const dir = raw.dir || '';
  const category = CATEGORY_META[raw.category] ? raw.category : 'lab';
  const section = raw.section || SECTION_ORDER[category][0];
  const description = raw.description || raw.pitch || '';
  const descriptionText = stripHtml(description);
  const tags = Array.isArray(raw.tags) ? raw.tags.filter(Boolean) : [];

  return {
    id: raw.id,
    category,
    section,
    order: Number.isFinite(raw.order) ? raw.order : Number.MAX_SAFE_INTEGER,
    icon: raw.icon || '·',
    title: raw.title || raw.id,
    subtitle: raw.subtitle || '',
    description,
    /** @deprecated alias kept for older consumers; use `description`. */
    pitch: description,
    launchLabel: raw.launchLabel || `Open ${raw.title || raw.id}`,
    href: resolveRef(dir, raw.href),
    readme: raw.readme ? resolveRef(dir, raw.readme) : '',
    background: raw.background ? resolveRef(dir, raw.background) : '',
    paper: raw.paper ? resolveRef(dir, raw.paper) : '',
    demo: raw.demo ? resolveRef(dir, raw.demo) : '',
    video: raw.video ? resolveRef(dir, raw.video) : '',
    dir,
    tags,
    repo: raw.repo || null,
    external: isExternal(raw.href),
    haystack: [
      raw.title,
      raw.subtitle,
      descriptionText,
      tags.join(' '),
      raw.id,
      category,
      section,
      CATEGORY_META[category] ? CATEGORY_META[category].label : '',
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase(),
    titleLower: String(raw.title || '').toLowerCase(),
  };
}

export function curatedCompare(a, b) {
  const cr = CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category);
  if (cr) return cr;
  const secs = SECTION_ORDER[a.category] || [];
  const sa = secs.indexOf(a.section);
  const sb = secs.indexOf(b.section);
  const sr = (sa < 0 ? 1e9 : sa) - (sb < 0 ? 1e9 : sb);
  if (sr) return sr;
  if (a.order !== b.order) return a.order - b.order;
  return a.title.localeCompare(b.title);
}

/* ---------------------------------------------------------- *
 * Shared HTML generators (used in browser modal AND SSG)
 * ---------------------------------------------------------- */

export function resolveSiteHref(href, rootPrefix = '') {
  if (!href) return '#';
  if (isExternal(href) || href.startsWith('/') || href.startsWith('#')) return href;
  const m = /^([^?#]*)([?#][\s\S]*)?$/.exec(href);
  let pathPart = m ? m[1] : href;
  const suffix = (m && m[2]) || '';
  if (pathPart === 'index.html') {
    pathPart = rootPrefix ? '' : './';
  } else if (pathPart.endsWith('/index.html')) {
    pathPart = pathPart.slice(0, -'index.html'.length);
  }
  return `${rootPrefix}${pathPart}${suffix}`;
}

export function renderProjectMetaHtml(entry) {
  const catMeta = CATEGORY_META[entry.category] || CATEGORY_META.lab;
  const meta = [
    `<span class="entry-badge is-cat-${escapeHtml(entry.category)}">${escapeHtml(
      catMeta.label
    )}</span>`,
  ];
  const sectionLabel = SECTION_LABEL[entry.section];
  if (sectionLabel && sectionLabel.toLowerCase() !== catMeta.short.toLowerCase()) {
    meta.push(`<span class="entry-badge">${escapeHtml(sectionLabel)}</span>`);
  }
  if (entry.video) meta.push('<span class="entry-badge is-media">▶ demo</span>');
  if (entry.background) meta.push('<span class="entry-badge is-guide">guide</span>');
  if (entry.paper) meta.push('<span class="entry-badge is-paper">paper</span>');
  if (entry.demo) meta.push('<span class="entry-badge is-demo">demo series</span>');
  for (const tag of entry.tags || []) {
    meta.push(`<span class="entry-badge">${escapeHtml(tag)}</span>`);
  }
  const src = repoBrowseUrl(entry.repo, entry.repo && entry.repo.subpath);
  if (src) {
    const ref = entry.repo.commit ? entry.repo.commit.slice(0, 7) : entry.repo.branch || '';
    meta.push(
      `<a class="modal-source" href="${escapeHtml(src)}" target="_blank" rel="noopener">${escapeHtml(
        repoLabel(entry.repo)
      )}${ref ? ` @ ${escapeHtml(ref)}` : ''} ↗</a>`
    );
  }
  return meta.join('');
}

export function renderProjectShareHtml(
  entry,
  { shareUrl, includeNative = false, siteName = 'Mathematical Explorations' } = {}
) {
  const targetUrl = shareUrl || landingPageUrl(entry);
  const url = encodeURIComponent(targetUrl);
  const text = encodeURIComponent(
    `${entry.title}${entry.subtitle ? ' — ' + entry.subtitle : ''} · ${siteName}`
  );
  const links = [
    ['x', 'X', `https://twitter.com/intent/tweet?url=${url}&text=${text}`],
    ['bluesky', 'Bluesky', `https://bsky.app/intent/compose?text=${text}%20${url}`],
    ['reddit', 'Reddit', `https://www.reddit.com/submit?url=${url}&title=${text}`],
    ['linkedin', 'LinkedIn', `https://www.linkedin.com/sharing/share-offsite/?url=${url}`],
    ['email', 'Email', `mailto:?subject=${text}&body=${url}`],
  ];
  const native = includeNative
    ? `<button type="button" class="share-btn" data-share="native">${SHARE_ICONS.native}<span class="share-name">Share…</span></button>`
    : '';
  return (
    '<span class="share-label">Share</span>' +
    native +
    `<button type="button" class="share-btn" data-share="copy">${SHARE_ICONS.copy}<span class="share-name">Copy link</span></button>` +
    links
      .map(
        ([key, name, href]) =>
          `<a class="share-btn" data-net="${key}" href="${escapeHtml(href)}" target="_blank" rel="noopener" title="Share on ${name}" aria-label="Share ${escapeHtml(
            entry.title
          )} on ${name}">${SHARE_ICONS[key]}<span class="share-name">${name}</span></a>`
      )
      .join('')
  );
}

export function renderProjectTabsHtml(entry, activeTab = 'overview', { controlsFor } = {}) {
  const tabs = [{ key: 'overview', label: 'Overview' }];
  if (entry.background) tabs.push({ key: 'learn', label: 'Background & Guide' });
  if (entry.paper) tabs.push({ key: 'paper', label: 'Paper Draft' });
  if (entry.demo) tabs.push({ key: 'demo', label: 'Demo Series' });
  if (tabs.length < 2) return '';
  const selected = tabs.some((t) => t.key === activeTab) ? activeTab : 'overview';
  return tabs
    .map((t) => {
      const controls = typeof controlsFor === 'function' ? controlsFor(t.key) : 'modalBody';
      return `<button type="button" class="modal-tab" role="tab" id="tab-${t.key}" data-tab="${t.key}" aria-controls="${escapeHtml(
        controls
      )}" aria-selected="${selected === t.key}">${escapeHtml(t.label)}</button>`;
    })
    .join('');
}

export function renderDemoSeriesEmbedHtml(entry, { rootPrefix = '' } = {}) {
  if (!entry.demo) return '';
  const src = resolveSiteHref(entry.demo, rootPrefix);
  return `<div class="demo-series-bar">
      <span class="demo-series-hint">Interactive demo series &amp; episode walkthroughs</span>
      <a class="demo-series-open" href="${escapeHtml(src)}" target="_blank" rel="noopener">Open full page <span class="arrow">↗</span></a>
    </div>
    <iframe class="demo-series-frame" src="${escapeHtml(src)}" title="${escapeHtml(
      entry.title
    )} demo series" loading="lazy"></iframe>`;
}

export function renderProjectMediaHtml(
  entry,
  { mode = 'native', rootPrefix = '', videoPageHref = '' } = {}
) {
  if (!entry.video) return '';
  const src = resolveSiteHref(entry.video, rootPrefix);
  if (mode === 'lazy') {
    return `<button type="button" class="featured-card-play" aria-label="Play demo of ${escapeHtml(
      entry.title
    )}"></button>`;
  }
  const videoLink = videoPageHref
    ? `<div class="project-media-bar"><a class="project-video-link" href="${escapeHtml(
        videoPageHref
      )}">Dedicated video page <span class="arrow">→</span></a></div>`
    : '';
  return `<div class="modal-media project-media">
      <video controls preload="metadata" playsinline aria-label="${escapeHtml(
        entry.title
      )} demonstration video">
        <source src="${escapeHtml(src)}" type="video/mp4" />
      </video>
      ${videoLink}
    </div>`;
}

export function renderOverviewIntroHtml(entry) {
  if (!entry.description) return '';
  return `<div class="entry-pitch project-intro">${entry.description}</div>`;
}

export function renderProjectHeaderHtml(
  entry,
  { embedded = false, rootPrefix = '', fullPageHref = '' } = {}
) {
  const launchHref = resolveSiteHref(entry.href, rootPrefix);
  const extAttrs = entry.external ? ' target="_blank" rel="noopener"' : '';
  const headingTag = embedded ? 'h2' : 'h1';
  const pageLink =
    embedded && fullPageHref
      ? `<a class="modal-page-link" id="modalPageLink" href="${escapeHtml(
          fullPageHref
        )}" title="Open standalone project page" aria-label="Open standalone project page for ${escapeHtml(
          entry.title
        )}">Page <span class="arrow">↗</span></a>`
      : '';
  const zooLink =
    entry.category === 'lab'
      ? `<a class="modal-page-link" href="${escapeHtml(
          `${rootPrefix}zoo/?experiment=${encodeURIComponent(entry.id)}`
        )}" title="Browse rendered configuration bookmarks for ${escapeHtml(
          entry.title
        )}">Zoo <span class="arrow">◈</span></a>`
      : '';
  const closeBtn = embedded
    ? '<button type="button" class="modal-close" id="modalClose" aria-label="Close">✕</button>'
    : '';
  return `<div class="modal-header">
      <div class="modal-icon" aria-hidden="true">${escapeHtml(entry.icon)}</div>
      <div class="modal-heads">
        <${headingTag} class="modal-title">${escapeHtml(entry.title)}</${headingTag}>
        ${entry.subtitle ? `<p class="modal-subtitle">${escapeHtml(entry.subtitle)}</p>` : ''}
      </div>
      ${zooLink}
      ${pageLink}
      <a class="modal-launch" href="${escapeHtml(launchHref)}"${extAttrs} aria-label="${escapeHtml(
        entry.launchLabel
      )}">Open <span class="arrow">→</span></a>
      ${closeBtn}
    </div>`;
}

/**
 * Renders the full non-embedded standalone project card HTML, mirroring
 * the modal structure in index.html so it shares the same CSS and UX.
 */
export function renderProjectCardHtml(
  entry,
  {
    rootPrefix = '../../',
    shareUrl,
    videoPageHref = '',
    overviewHtml = '',
    backgroundHtml = '',
    paperHtml = '',
    activeTab = 'overview',
    siteName = 'Mathematical Explorations',
  } = {}
) {
  const hasBackground = Boolean(entry.background && backgroundHtml);
  const hasPaper = Boolean(entry.paper && paperHtml);
  const hasDemo = Boolean(entry.demo);
  const hasTabs = hasBackground || hasPaper || hasDemo;
  const selected =
    activeTab === 'learn' && hasBackground
      ? 'learn'
      : activeTab === 'paper' && hasPaper
        ? 'paper'
        : activeTab === 'demo' && hasDemo
          ? 'demo'
          : 'overview';
  const targetShareUrl = shareUrl || landingPageUrl(entry);

  const headerHtml = renderProjectHeaderHtml(entry, {
    embedded: false,
    rootPrefix,
  });
  const metaHtml = renderProjectMetaHtml(entry);
  const shareHtml = renderProjectShareHtml(entry, {
    shareUrl: targetShareUrl,
    includeNative: false,
    siteName,
  });
  const mediaHtml = renderProjectMediaHtml(entry, {
    mode: 'native',
    rootPrefix,
    videoPageHref,
  });
  const tabEntry = {
    ...entry,
    background: hasBackground ? entry.background : '',
    paper: hasPaper ? entry.paper : '',
  };
  const tabsHtml = hasTabs
    ? `<div class="modal-tabs" id="projectTabs" role="tablist" aria-label="Project documents">${renderProjectTabsHtml(
        tabEntry,
        selected,
        { controlsFor: (key) => `panel-${key}` }
      )}</div>`
    : '';

  const introHtml = renderOverviewIntroHtml(entry);
  const fallbackOverview =
    !introHtml && !overviewHtml
      ? '<p>Open the interactive project to explore this experiment directly.</p>'
      : '';

  const overviewPanel = `<article class="modal-body project-panel" id="panel-overview" data-panel="overview" role="tabpanel" aria-labelledby="tab-overview"${
    selected === 'overview' ? '' : ' hidden'
  }>
      ${introHtml}
      ${overviewHtml || fallbackOverview}
    </article>`;

  const backgroundPanel = hasBackground
    ? `<article class="modal-body project-panel" id="panel-learn" data-panel="learn" role="tabpanel" aria-labelledby="tab-learn"${
        selected === 'learn' ? '' : ' hidden'
      }>
      ${backgroundHtml}
    </article>`
    : '';

  const paperPanel = hasPaper
    ? `<article class="modal-body project-panel" id="panel-paper" data-panel="paper" role="tabpanel" aria-labelledby="tab-paper"${
        selected === 'paper' ? '' : ' hidden'
      }>
      ${paperHtml}
    </article>`
    : '';

  const demoPanel = hasDemo
    ? `<article class="modal-body modal-body-demo project-panel" id="panel-demo" data-panel="demo" role="tabpanel" aria-labelledby="tab-demo"${
        selected === 'demo' ? '' : ' hidden'
      }>
      ${renderDemoSeriesEmbedHtml(entry, { rootPrefix })}
    </article>`
    : '';

  return `<div class="modal-card project-card" data-entry-id="${escapeHtml(entry.id)}">
      ${headerHtml}
      <div class="modal-meta">${metaHtml}</div>
      <div class="modal-share" id="projectShare" role="group" aria-label="Share this entry" data-share-url="${escapeHtml(
        targetShareUrl
      )}" data-share-title="${escapeHtml(entry.title)}" data-share-subtitle="${escapeHtml(
        entry.subtitle || ''
      )}">${shareHtml}</div>
      ${mediaHtml}
      ${tabsHtml}
      ${overviewPanel}
      ${backgroundPanel}
      ${paperPanel}
      ${demoPanel}
    </div>`;
}

/* ---------------------------------------------------------- *
 * Shared browser-side interactivity helpers
 * ---------------------------------------------------------- */

export async function handleShareAction(btn, { title, subtitle, url }) {
  if (!btn || !url) return;
  if (btn.dataset.share === 'native' && typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({ title, text: subtitle || title, url });
    } catch {
      /* user cancelled */
    }
    return;
  }
  let ok = false;
  try {
    await navigator.clipboard.writeText(url);
    ok = true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = url;
    document.body.appendChild(ta);
    ta.select();
    try {
      ok = document.execCommand('copy');
    } catch {
      /* ignore */
    }
    ta.remove();
  }
  const label = btn.querySelector('.share-name') || btn;
  label.textContent = ok ? 'Copied ✓' : 'Copy failed';
  btn.classList.toggle('is-copied', ok);
  btn.classList.toggle('is-failed', !ok);
  clearTimeout(btn._resetTimer);
  btn._resetTimer = setTimeout(() => {
    label.textContent = 'Copy link';
    btn.classList.remove('is-copied', 'is-failed');
  }, 1600);
}

export function injectNativeShareButton(container) {
  if (!container || typeof navigator === 'undefined' || !navigator.share) return;
  if (container.querySelector('[data-share="native"]')) return;
  const copyBtn = container.querySelector('[data-share="copy"]');
  if (!copyBtn) return;
  const nativeBtn = document.createElement('button');
  nativeBtn.type = 'button';
  nativeBtn.className = 'share-btn';
  nativeBtn.dataset.share = 'native';
  nativeBtn.innerHTML = `${SHARE_ICONS.native}<span class="share-name">Share…</span>`;
  copyBtn.before(nativeBtn);
}

export function wireTablistKeys(tabsEl) {
  if (!tabsEl) return;
  tabsEl.addEventListener('keydown', (ev) => {
    if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
    const tabs = Array.from(tabsEl.querySelectorAll('.modal-tab'));
    const idx = tabs.indexOf(document.activeElement);
    if (idx < 0 || tabs.length < 2) return;
    ev.preventDefault();
    const next = tabs[(idx + (ev.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
    next.focus();
    next.click();
  });
}

let _mathJaxPromise = null;
let _mermaidPromise = null;

function ensureMathJax() {
  const win = /** @type {any} */ (window);
  if (win.MathJax && win.MathJax.typesetPromise) return Promise.resolve(win.MathJax);
  if (!_mathJaxPromise) {
    _mathJaxPromise = new Promise((resolve, reject) => {
      const existing =
        document.getElementById('MathJax-script') ||
        document.getElementById('mathjax-script') ||
        document.querySelector('script[src*="mathjax"]');
      if (existing) {
        if (win.MathJax && win.MathJax.typesetPromise) {
          resolve(win.MathJax);
          return;
        }
        if (win.MathJax && win.MathJax.startup && win.MathJax.startup.promise) {
          win.MathJax.startup.promise.then(() => resolve(win.MathJax), reject);
          return;
        }
        existing.addEventListener('load', () => resolve(win.MathJax), { once: true });
        existing.addEventListener('error', reject, { once: true });
        return;
      }
      const s = document.createElement('script');
      s.id = 'MathJax-script';
      s.async = true;
      s.src = 'https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-mml-chtml.js';
      s.onload = () => resolve(win.MathJax);
      s.onerror = reject;
      document.head.appendChild(s);
    }).catch(() => null);
  }
  return _mathJaxPromise;
}

function ensureMermaid() {
  const win = /** @type {any} */ (window);
  if (win.mermaid) return Promise.resolve(win.mermaid);
  if (!_mermaidPromise) {
    _mermaidPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.async = true;
      s.src = 'https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js';
      s.onload = () => {
        if (win.mermaid && win.mermaid.initialize) {
          win.mermaid.initialize({ startOnLoad: false, theme: 'dark' });
        }
        resolve(win.mermaid);
      };
      s.onerror = reject;
      document.head.appendChild(s);
    }).catch(() => null);
  }
  return _mermaidPromise;
}

export function typesetElement(target) {
  if (!target || typeof window === 'undefined') return;
  const text = target.textContent || '';
  if (/\$\$|\$[^$\n]+\$|\\\(|\\\[/.test(text)) {
    ensureMathJax().then((mj) => {
      if (mj && mj.typesetPromise) {
        if (mj.typesetClear) mj.typesetClear([target]);
        mj.typesetPromise([target]).catch(() => {});
      }
    });
  }
  const diagrams = target.querySelectorAll('.mermaid:not([data-processed])');
  if (diagrams.length) {
    ensureMermaid().then((mm) => {
      if (!mm) return;
      try {
        mm.initialize({ startOnLoad: false, theme: 'dark' });
        mm.init(undefined, diagrams);
      } catch {
        /* diagram rendering is best-effort */
      }
    });
  }
}
