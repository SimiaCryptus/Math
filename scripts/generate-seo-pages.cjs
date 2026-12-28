#!/usr/bin/env node
/* ─────────────────────────────────────────────────────────────
   scripts/generate-seo-pages.cjs

   Builds SEO-friendly standalone landing pages for every entry
   in manifest.json, using the shared HTML generators in
   js/project-view.js so each landing page mirrors the main
   page's non-embedded project view (theme, nav, header, meta,
   share strip, demo video, and tabbed Overview / Paper Draft).

   For every manifest entry it emits:
     - <out>/<id>/index.html   (standalone project landing page,
                                with build-time rendered README
                                and optional Paper Draft tab)
     - <out>/<id>/video.html   (dedicated video landing page
                                with VideoObject JSON-LD, when
                                entry.video is declared)

   Plus:
     - <out>/index.html        (hub linking to every landing page)
     - <out>/sitemap.xml       (all generated companion URLs)

   Usage:
     node scripts/generate-seo-pages.cjs
     node scripts/generate-seo-pages.cjs --out companion --base https://math.cognotik.com
   ───────────────────────────────────────────────────────────── */

'use strict';

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { marked } = require('marked');
const { mapLocalPathToPublicKey, publicKeyToUrlPath } = require('./url-routes.cjs');

/* ── CLI args ──────────────────────────────────────────────── */

function parseArgs(argv) {
  const args = {
    root: process.cwd(),
    out: 'companion',
    base: 'https://math.cognotik.com',
    siteName: 'Mathematical Explorations',
    author: 'SimiaCryptus',
    prune: true,
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--out') args.out = argv[++i];
    else if (a === '--base') args.base = argv[++i];
    else if (a === '--root') args.root = argv[++i];
    else if (a === '--site-name') args.siteName = argv[++i];
    else if (a === '--author') args.author = argv[++i];
    else if (a === '--no-prune') args.prune = false;
    else if (a === '--help' || a === '-h') {
      printHelp();
      process.exit(0);
    }
  }
  args.base = args.base.replace(/\/+$/, '');
  return args;
}

function printHelp() {
  console.log(`generate-seo-pages.cjs

Options:
  --root <dir>        Project root (default: cwd)
  --out <dir>         Output folder, relative to root (default: companion)
  --base <url>        Canonical base URL (default: https://math.cognotik.com)
  --site-name <str>   Site name for OG / titles
  --author <str>      Author meta value
  --no-prune          Keep stale subdirectories in output folder
  -h, --help          Show this help`);
}

/* ── Small utilities ───────────────────────────────────────── */

function readJSONIfExists(file) {
  try {
    if (!fs.existsSync(file)) return null;
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    console.warn('Warning: failed to parse', file, '-', err.message);
    return null;
  }
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function fitTitle(base, siteName, maxLen = 60) {
  const clean = String(base || '').replace(/\s+/g, ' ').trim();
  const candidates = [
    `${clean} — ${siteName}`,
    `${clean} · Cognotik Math`,
    `${clean} · Math`,
    clean,
  ];
  for (const c of candidates) {
    if (c.length <= maxLen) return c;
  }
  const cut = clean.slice(0, maxLen - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > maxLen * 0.55 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

function fitDescription(text, pv, maxLen = 155) {
  return pv.plainText(text, maxLen);
}

function resolveVideoPoster(root, videoRel, rootPrefix) {
  if (videoRel) {
    const dir = path.posix.dirname(videoRel);
    for (const name of ['poster.webp', 'poster.png', 'poster.jpg']) {
      const rel = dir && dir !== '.' ? `${dir}/${name}` : name;
      if (fs.existsSync(path.join(root, rel))) {
        return `${rootPrefix}${rel}`;
      }
    }
  }
  return `${rootPrefix}og-image.png`;
}

/* ── Markdown rendering (build-time) ───────────────────────── */

function configureMarked(escapeHtml) {
  marked.setOptions({
    gfm: true,
    breaks: false,
  });
  const renderer = new marked.Renderer();
  const defaultCode = renderer.code.bind(renderer);
  renderer.code = function (code, infostring, escaped) {
    const lang = (infostring || '').trim().split(/\s+/)[0];
    if (lang === 'mermaid') {
      return '<div class="mermaid">' + escapeHtml(code) + '</div>';
    }
    return defaultCode(code, infostring, escaped);
  };
  marked.use({ renderer });
}

function stripFrontMatter(md) {
  return String(md || '').replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '');
}

function rewriteMarkdownLinks(html, baseDir, rootPrefix, pv) {
  return String(html || '')
    .replace(/(\s(?:src|href))=("|')([^"']+)(\2)/gi, (m, attr, q, url) => {
      if (!url || url.startsWith('#') || url.startsWith('data:')) return m;
      if (pv.isExternal(url)) return m;
      if (url.startsWith('/')) {
        return `${attr}=${q}${rootPrefix}${url.replace(/^\/+/, '')}${q}`;
      }
      const resolved = pv.resolveRef(baseDir, url);
      return `${attr}=${q}${rootPrefix}${resolved.replace(/^\/+/, '')}${q}`;
    })
    .replace(/<a\s+([^>]*href=("|')(?:https?:)?\/\/[^"']+\2[^>]*)>/gi, (m, attrs) => {
      if (/\btarget=/i.test(attrs)) return m;
      return `<a ${attrs} target="_blank" rel="noopener">`;
    });
}

function loadMarkdownHtml(root, relPath, rootPrefix, pv) {
  if (!relPath || pv.isExternal(relPath)) return '';
  const file = path.join(root, relPath);
  if (!fs.existsSync(file)) {
    console.warn('  Markdown not found:', relPath);
    return '';
  }
  const md = stripFrontMatter(fs.readFileSync(file, 'utf8'));
  const rawHtml = marked.parse(md);
  return rewriteMarkdownLinks(rawHtml, pv.dirOf(relPath), rootPrefix, pv);
}

/* ── Shared page chrome (mirrors index.html) ───────────────── */

function headBlock({
  title,
  description,
  canonical,
  image,
  type = 'article',
  siteName,
  author,
  keywords,
  jsonLd,
  rootPrefix,
  includeMath = false,
  includeMermaid = false,
  extraHead = '',
  esc,
}) {
  const kw = Array.isArray(keywords) ? keywords.join(', ') : keywords || '';
  const mathTags = includeMath
    ? `    <script src="${rootPrefix}js/index.js"></script>
    <script
      id="MathJax-script"
      async
      src="https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-mml-chtml.js"
    ></script>`
    : '';
  // Mermaid is loaded on demand by js/project-view.js (ensureMermaid) with
  // startOnLoad: false only when a tab containing .mermaid blocks is visible.
  // Eagerly loading mermaid.min.js in <head> triggers startOnLoad against
  // hidden (display: none) tab panels, causing SVG transform NaN errors.
  const mermaidTag = includeMermaid ? '' : '';

  return `    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta
      name="robots"
      content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1"
    />
    <meta name="author" content="${esc(author)}" />
    ${kw ? `<meta name="keywords" content="${esc(kw)}" />` : ''}
    <meta name="description" content="${esc(description)}" />
    <title>${esc(title)}</title>
    <link rel="canonical" href="${esc(canonical)}" />
    <meta name="theme-color" content="#0a0a14" />
    <meta name="color-scheme" content="dark light" />
    <link rel="icon" type="image/png" href="${rootPrefix}icon.png" />
    <link rel="apple-touch-icon" sizes="180x180" href="${rootPrefix}icon.png" />
    <meta property="og:type" content="${esc(type)}" />
    <meta property="og:site_name" content="${esc(siteName)}" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:url" content="${esc(canonical)}" />
    ${
      image
        ? `<meta property="og:image" content="${esc(image)}" />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${esc(title)}" />`
        : ''
    }
    <meta property="og:locale" content="en_US" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(title)}" />
    <meta name="twitter:description" content="${esc(description)}" />
    ${
      image
        ? `<meta name="twitter:image" content="${esc(image)}" />
    <meta name="twitter:image:alt" content="${esc(title)}" />`
        : ''
    }
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,600;0,9..144,800;1,9..144,400&family=JetBrains+Mono:wght@400;500;600&display=swap"
      rel="stylesheet"
    />
    <link rel="stylesheet" href="${rootPrefix}css/themes.css" />
    <link rel="stylesheet" href="${rootPrefix}css/style.css" />
    <link rel="stylesheet" href="${rootPrefix}css/home.css" />
    <link rel="stylesheet" href="${rootPrefix}css/videos.css" />
    <link rel="stylesheet" href="${rootPrefix}css/browse.css" />
    <link rel="stylesheet" href="${rootPrefix}css/theme-bridge.css" />
    <link rel="stylesheet" href="${rootPrefix}css/detail-nav.css" />
    <link rel="stylesheet" href="${rootPrefix}css/cognotik-ring.css" />
    <script src="${rootPrefix}js/theme.js"></script>
${mathTags}
${mermaidTag}
    ${jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>` : ''}
    ${extraHead}`;
}

function ambientBackdrop() {
  return `    <div class="aurora" aria-hidden="true">
      <div class="aurora-blob aurora-blob-1"></div>
      <div class="aurora-blob aurora-blob-2"></div>
      <div class="aurora-blob aurora-blob-3"></div>
    </div>
    <div class="grid-overlay" aria-hidden="true"></div>`;
}

function navBlock(rootPrefix, { isHub = false } = {}) {
  const switchLink = isHub
    ? `<a class="nav-pill" href="${rootPrefix}" title="Open the interactive 3D Research Pinboard">
        <span aria-hidden="true">⌂</span>
        <span class="hide-mobile">Pinboard</span>
      </a>`
    : `<a class="nav-pill" href="/directory/" title="Browse static directory of all project landing pages">
        <span aria-hidden="true">☰</span>
        <span class="hide-mobile">Directory</span>
      </a>`;
  return `    <nav class="detail-nav" aria-label="Primary">
      <a class="brand" href="${rootPrefix}" aria-label="Mathematical Explorations Home">
        <span class="brand-glyph" aria-hidden="true">∑</span>
        <span class="brand-text">Mathematical Explorations</span>
      </a>
      <span class="spacer"></span>
      ${switchLink}
      <div class="nav-popout">
        <button
          type="button"
          class="nav-pill nav-popout-toggle"
          id="settings-toggle"
          aria-haspopup="true"
          aria-expanded="false"
          aria-controls="settings-menu"
          title="Colour theme settings (T)"
        >
          <span aria-hidden="true">⚙</span>
          <span class="hide-mobile">Settings</span>
          <span class="popout-arrow" aria-hidden="true">▾</span>
        </button>
        <div
          class="nav-popout-panel nav-popout-settings"
          id="settings-menu"
          role="dialog"
          aria-label="Settings"
          hidden
        >
          <div class="popout-section">
            <div
              class="theme-menu-inline"
              id="theme-menu"
              data-inline="true"
              role="menu"
              aria-label="Colour theme"
            ></div>
          </div>
        </div>
      </div>
      <div class="nav-popout">
        <button
          type="button"
          class="nav-pill nav-popout-toggle"
          id="about-toggle"
          aria-haspopup="true"
          aria-expanded="false"
          aria-controls="about-menu"
          title="About Mathematical Explorations &amp; sister sites"
        >
          <span aria-hidden="true">ⓘ</span>
          <span class="hide-mobile">About</span>
          <span class="popout-arrow" aria-hidden="true">▾</span>
        </button>
        <div
          class="nav-popout-panel"
          id="about-menu"
          role="dialog"
          aria-label="About Mathematical Explorations"
          hidden
        >
          <div class="popout-header">
            <p class="popout-section-title">Mathematical Explorations</p>
            <p class="popout-blurb">
              AI-generated, open-source (Apache 2.0) breadcrumb trail of interactive math
              experiments — clone it, fork it, or explore it with your favorite agent.
            </p>
          </div>
          <div class="popout-links">
            <button type="button" class="popout-action-row" id="share-site-btn">
              <span class="popout-row-left">
                <span class="popout-row-icon" aria-hidden="true">⇪</span>
                <span>
                  <span class="popout-row-label">Share Page</span>
                  <span class="popout-row-sub">Copy link or share</span>
                </span>
              </span>
            </button>
            <div class="popout-divider" aria-hidden="true"></div>
            <a
              class="popout-action-row"
              href="https://games.cognotik.com/"
              target="_blank"
              rel="noopener"
            >
              <span class="popout-row-left">
                <span class="popout-row-icon" aria-hidden="true">⚄</span>
                <span>
                  <span class="popout-row-label">Cognotik Games</span>
                  <span class="popout-row-sub">games.cognotik.com</span>
                </span>
              </span>
              <span class="popout-row-ext" aria-hidden="true">↗</span>
            </a>
            <a
              class="popout-action-row"
              href="https://tools.cognotik.com/"
              target="_blank"
              rel="noopener"
            >
              <span class="popout-row-left">
                <span class="popout-row-icon" aria-hidden="true">⬡</span>
                <span>
                  <span class="popout-row-label">Cognotik Tools</span>
                  <span class="popout-row-sub">tools.cognotik.com</span>
                </span>
              </span>
              <span class="popout-row-ext" aria-hidden="true">↗</span>
            </a>
            <a
              class="popout-action-row"
              href="https://essays.cognotik.com/"
              target="_blank"
              rel="noopener"
            >
              <span class="popout-row-left">
                <span class="popout-row-icon" aria-hidden="true">§</span>
                <span>
                  <span class="popout-row-label">Cognotik Essays</span>
                  <span class="popout-row-sub">essays.cognotik.com</span>
                </span>
              </span>
              <span class="popout-row-ext" aria-hidden="true">↗</span>
            </a>
            <div class="popout-divider" aria-hidden="true"></div>
            <a
              class="popout-action-row"
              href="https://github.com/SimiaCryptus/Fun_With_Math"
              target="_blank"
              rel="noopener"
            >
              <span class="popout-row-left">
                <span class="popout-row-icon" aria-hidden="true">⌘</span>
                <span>
                  <span class="popout-row-label">GitHub Source</span>
                  <span class="popout-row-sub">SimiaCryptus/Fun_With_Math · Apache 2.0</span>
                </span>
              </span>
              <span class="popout-row-ext" aria-hidden="true">↗</span>
            </a>
          </div>
        </div>
      </div>
    </nav>`;
}

function footerBlock(rootPrefix) {
  return `    <footer>
      <div class="footer-divider" aria-hidden="true"></div>
      <nav class="cognotik-ring-footer" aria-label="Cognotik Web Ring">
        <a class="cognotik-ring-footer-nav" href="https://games.cognotik.com/" title="Previous: Cognotik Games">← Games</a>
        <span class="cognotik-ring-footer-label" aria-hidden="true">◎ Cognotik Ring</span>
        <span class="cognotik-ring-footer-nodes">
          <a class="cognotik-ring-footer-link" href="https://games.cognotik.com/"><span aria-hidden="true">⚄</span> Games</a>
          <a class="cognotik-ring-footer-link is-current" href="https://math.cognotik.com/" aria-current="page"><span aria-hidden="true">∑</span> Math</a>
          <a class="cognotik-ring-footer-link" href="https://tools.cognotik.com/"><span aria-hidden="true">⬡</span> Tools</a>
          <a class="cognotik-ring-footer-link" href="https://essays.cognotik.com/"><span aria-hidden="true">§</span> Essays</a>
        </span>
        <a class="cognotik-ring-footer-nav" href="https://tools.cognotik.com/" title="Next: Cognotik Tools">Tools →</a>
      </nav>
      <p>
        Part of <a href="${rootPrefix}">Mathematical Explorations</a> — open source under
        the
        <a
          href="https://github.com/SimiaCryptus/Fun_With_Math/blob/main/LICENSE"
          target="_blank"
          rel="noopener"
          >Apache 2.0 License</a
        >
        &middot;
        <a href="https://games.cognotik.com/" target="_blank" rel="noopener">Games ↗</a>
        &middot;
        <a href="https://tools.cognotik.com/" target="_blank" rel="noopener">Tools ↗</a>
        &middot;
        <a href="https://essays.cognotik.com/" target="_blank" rel="noopener">Essays ↗</a>
        &middot;
        <a href="https://github.com/SimiaCryptus/Fun_With_Math" target="_blank" rel="noopener"
          >GitHub</a
        >
      </p>
      <p class="footer-mark">∑</p>
    </footer>
    <button
      type="button"
      class="back-to-top"
      id="backToTop"
      aria-label="Back to top"
      title="Back to top"
    >
      ↑
    </button>
    <script type="module" src="${rootPrefix}js/companion-page.js"></script>`;
}

/* ── Page builders ─────────────────────────────────────────── */

function buildLandingPage(entry, ctx, related, pv) {
  const esc = pv.escapeHtml;
  const rootPrefix = '/';
  const canonical = pv.landingPageUrl(entry, { base: ctx.base });
  const catMeta = pv.CATEGORY_META[entry.category] || pv.CATEGORY_META.lab;

  const overviewHtml = entry.readmeHtml || '';
  const backgroundHtml = entry.backgroundHtml || '';
  const paperHtml = entry.paperHtml || '';
  let description = entry.description ? fitDescription(entry.description, pv, 155) : '';
  if (!description && overviewHtml) description = fitDescription(overviewHtml, pv, 155);
  if (!description) {
    description = fitDescription(`${entry.title} — interactive mathematical exploration.`, pv, 155);
  }

  const title = fitTitle(entry.title, ctx.siteName, 60);
  const image = `${ctx.base}/og-image.png`;
  const hasMermaid =
    /class="mermaid"/.test(overviewHtml) ||
    /class="mermaid"/.test(backgroundHtml) ||
    /class="mermaid"/.test(paperHtml);
  const keywords = [entry.title, catMeta.label, ...(entry.tags || [])].filter(Boolean);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': entry.category === 'essay' ? 'Article' : 'TechArticle',
        headline: entry.title,
        description,
        url: canonical,
        inLanguage: 'en',
        author: { '@type': 'Person', name: ctx.author },
        publisher: { '@type': 'Organization', name: ctx.siteName, url: ctx.base + '/' },
        mainEntityOfPage: canonical,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: ctx.siteName, item: ctx.base + '/' },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Directory',
            item: `${ctx.base}/${ctx.out}/`,
          },
          { '@type': 'ListItem', position: 3, name: entry.title, item: canonical },
        ],
      },
    ],
  };

  if (entry.video) {
    jsonLd['@graph'].push({
      '@type': 'VideoObject',
      name: `${entry.title} — demonstration`,
      description,
      thumbnailUrl: image,
      contentUrl: `${ctx.base}/${entry.video}`,
      uploadDate: ctx.buildDate,
    });
  }

  const cardHtml = pv.renderProjectCardHtml(entry, {
    rootPrefix,
    shareUrl: canonical,
    videoPageHref: entry.video ? `/${encodeURIComponent(entry.id)}/video/` : '',
    overviewHtml,
    backgroundHtml,
    paperHtml,
    activeTab: 'overview',
    siteName: ctx.siteName,
  });

  const relatedBlock =
    related && related.length
      ? `      <section class="project-related" aria-label="Related projects">
        <header class="entry-group-head">
          <h2>More ${esc(catMeta.label)}</h2>
          <span class="entry-group-count">${related.length}</span>
        </header>
        <div class="entry-grid">
          ${related
            .map(
              (r) => `<a class="entry-card" href="../${encodeURIComponent(r.id)}/">
            <div class="entry-card-top">
              <span class="entry-icon" aria-hidden="true">${esc(r.icon)}</span>
              <div class="entry-heads">
                <h3 class="entry-title">${esc(r.title)}</h3>
                ${r.subtitle ? `<p class="entry-sub">${esc(r.subtitle)}</p>` : ''}
              </div>
            </div>
            ${
              r.description
                ? `<div class="entry-pitch">${esc(pv.plainText(r.description, 150))}</div>`
                : ''
            }
          </a>`
            )
            .join('\n')}
        </div>
      </section>`
      : '';

  const head = headBlock({
    title,
    description,
    canonical,
    image,
    type: 'article',
    siteName: ctx.siteName,
    author: ctx.author,
    keywords,
    jsonLd,
    rootPrefix,
    includeMath: true,
    includeMermaid: hasMermaid,
    esc,
  });

  return `<!doctype html>
<html lang="en">
  <head>
${head}
  </head>
  <body>
${ambientBackdrop()}
${navBlock(rootPrefix)}
    <main class="project-page">
      <div class="project-crumbs" aria-label="Breadcrumb">
        <a href="${rootPrefix}">Home</a>
        <span class="crumb-sep" aria-hidden="true">›</span>
        <a href="../">Directory</a>
        <span class="crumb-sep" aria-hidden="true">›</span>
        <span>${esc(entry.title)}</span>
      </div>
      ${cardHtml}
${relatedBlock}
    </main>
${footerBlock(rootPrefix)}
  </body>
</html>
`;
}

function buildVideoPage(entry, ctx, pv) {
  const esc = pv.escapeHtml;
  const rootPrefix = '/';
  const canonical = `${ctx.base}/${encodeURIComponent(entry.id)}/video/`;
  const landingCanonical = pv.landingPageUrl(entry, { base: ctx.base });
  const description = entry.description
    ? fitDescription(entry.description, pv, 155)
    : fitDescription(`Demonstration video for ${entry.title}.`, pv, 155);
  const title = fitTitle(`${entry.title} — Video`, ctx.siteName, 60);
  const image = `${ctx.base}/og-image.png`;
  const mappedVideo = mapLocalPathToPublicKey(entry.video);
  const posterHref = resolveVideoPoster(ctx.root, entry.video, rootPrefix);
  const contentUrl = `${ctx.base}/${mappedVideo || entry.video}`;
  const launchHref = pv.resolveSiteHref(entry.href, rootPrefix);
  const extAttrs = entry.external ? ' target="_blank" rel="noopener"' : '';

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'VideoObject',
        name: `${entry.title} — Demonstration`,
        description,
        thumbnailUrl: [image],
        uploadDate: ctx.buildDate,
        contentUrl,
        embedUrl: canonical,
        publisher: { '@type': 'Organization', name: ctx.siteName, url: ctx.base + '/' },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: ctx.siteName, item: ctx.base + '/' },
          { '@type': 'ListItem', position: 2, name: entry.title, item: landingCanonical },
          { '@type': 'ListItem', position: 3, name: 'Video', item: canonical },
        ],
      },
    ],
  };

  const head = headBlock({
    title,
    description,
    canonical,
    image,
    type: 'video.other',
    siteName: ctx.siteName,
    author: ctx.author,
    keywords: entry.tags,
    jsonLd,
    rootPrefix,
    extraHead: `<meta property="og:video" content="${esc(contentUrl)}" />
    <meta property="og:video:type" content="video/mp4" />
    <meta name="twitter:player" content="${esc(canonical)}" />`,
    esc,
  });

  return `<!doctype html>
<html lang="en">
  <head>
${head}
  </head>
  <body>
${ambientBackdrop()}
${navBlock(rootPrefix)}
    <main class="project-page">
      <div class="project-crumbs" aria-label="Breadcrumb">
        <a href="${rootPrefix}">Home</a>
        <span class="crumb-sep" aria-hidden="true">›</span>
        <a href="/directory/">Directory</a>
        <span class="crumb-sep" aria-hidden="true">›</span>
        <a href="/${encodeURIComponent(entry.id)}/">${esc(entry.title)}</a>
        <span class="crumb-sep" aria-hidden="true">›</span>
        <span>Video</span>
      </div>
      <div class="modal-card project-card">
        <div class="modal-header">
          <div class="modal-icon" aria-hidden="true">${esc(entry.icon || '▶')}</div>
          <div class="modal-heads">
            <h1 class="modal-title">${esc(entry.title)} — Video</h1>
            <p class="modal-subtitle">A short demonstration of the interactive project.</p>
          </div>
          <a class="modal-page-link" href="/${encodeURIComponent(entry.id)}/">Notes <span class="arrow">→</span></a>
          <a class="modal-launch" href="${esc(launchHref)}"${extAttrs}>Open <span class="arrow">→</span></a>
        </div>
        <div class="modal-meta">${pv.renderProjectMetaHtml(entry)}</div>
        <div class="modal-media project-media">
          <video
            controls
            preload="metadata"
            poster="${esc(posterHref)}"
            playsinline
            muted
            loop
            aria-label="${esc(entry.title)} demonstration video"
          >
            <source src="${esc(pv.resolveSiteHref(mappedVideo || entry.video, rootPrefix))}" type="video/mp4" />
          </video>
        </div>
        ${entry.description ? `<article class="modal-body">${pv.renderOverviewIntroHtml(entry)}</article>` : ''}
      </div>
    </main>
${footerBlock(rootPrefix)}
  </body>
</html>
`;
}

function buildHubPage(entries, ctx, pv) {
  const esc = pv.escapeHtml;
  const canonical = `${ctx.base}/directory/`;
  const rootPrefix = '/';
  const description =
    'Static project landing pages for every Mathematical Explorations lab and essay — write-ups, paper drafts, demo videos, and live experiment links.';
  const title = `Directory — ${ctx.siteName}`;

  const sections = pv.CATEGORY_ORDER.map((cat) => {
    const list = entries.filter((e) => e.category === cat);
    if (!list.length) return '';
    const meta = pv.CATEGORY_META[cat];
    const cards = list
      .map((e) => {
        const launchHref = pv.resolveSiteHref(e.href, rootPrefix);
        const extAttrs = e.external ? ' target="_blank" rel="noopener"' : '';
        const badges = [
          `<span class="entry-badge is-cat-${esc(e.category)}">${esc(meta.short)}</span>`,
        ];
        if (e.video) badges.push('<span class="entry-badge is-media">▶ demo</span>');
        if (e.paper) badges.push('<span class="entry-badge is-paper">paper</span>');
        if (e.demo) badges.push('<span class="entry-badge is-demo">demo series</span>');
        return `<article class="entry-card">
          <div class="entry-card-top">
            <span class="entry-icon" aria-hidden="true">${esc(e.icon)}</span>
            <div class="entry-heads">
              <h3 class="entry-title"><a href="/${encodeURIComponent(e.id)}/" style="color:inherit;text-decoration:none">${esc(e.title)}</a></h3>
              ${e.subtitle ? `<p class="entry-sub">${esc(e.subtitle)}</p>` : ''}
            </div>
          </div>
          ${e.description ? `<div class="entry-pitch">${esc(pv.plainText(e.description, 170))}</div>` : ''}
          <div class="entry-foot">
            ${badges.join('')}
            <div class="entry-actions">
              <a class="entry-page" href="/${encodeURIComponent(e.id)}/">Page</a>
              <a class="entry-open" href="${esc(launchHref)}"${extAttrs}>Open <span class="arrow">→</span></a>
            </div>
          </div>
        </article>`;
      })
      .join('\n');

    return `<section class="entry-group" id="group-${esc(cat)}">
      <header class="entry-group-head">
        <h2>${esc(meta.label)}</h2>
        <span class="entry-group-count">${list.length}</span>
        <p class="entry-group-sub">${esc(meta.blurb)}</p>
      </header>
      <div class="entry-grid">
        ${cards}
      </div>
    </section>`;
  })
    .filter(Boolean)
    .join('\n');

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    url: canonical,
    name: title,
    description,
    isPartOf: { '@type': 'WebSite', url: ctx.base + '/', name: ctx.siteName },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: entries.length,
      itemListElement: entries.map((e, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: e.title,
        url: pv.landingPageUrl(e, { base: ctx.base, outDir: ctx.out }),
      })),
    },
  };

  const head = headBlock({
    title,
    description,
    canonical,
    image: `${ctx.base}/og-image.png`,
    type: 'website',
    siteName: ctx.siteName,
    author: ctx.author,
    jsonLd,
    rootPrefix,
    esc,
  });

  return `<!doctype html>
<html lang="en">
  <head>
${head}
  </head>
  <body>
${ambientBackdrop()}
${navBlock(rootPrefix, { isHub: true })}
    <main class="hub-page">
      <div class="project-crumbs" aria-label="Breadcrumb">
        <a href="${rootPrefix}">Home</a>
        <span class="crumb-sep" aria-hidden="true">›</span>
        <span>Directory</span>
      </div>
      <header class="hub-header">
        <h1>Project Landing Pages</h1>
        <p>
          Static, build-time rendered landing pages for every lab and essay — including full
          write-ups, tabbed paper drafts, demonstration videos, and direct links to the live
          interactive experiments.
        </p>
      </header>
      <div class="entry-groups">
        ${sections}
      </div>
    </main>
${footerBlock(rootPrefix)}
  </body>
</html>
`;
}

function buildSitemap(entries, ctx, esc) {
  const urls = [{ loc: `${ctx.base}/directory/`, priority: '0.8' }];
  for (const e of entries) {
    urls.push({
      loc: `${ctx.base}/${encodeURIComponent(e.id)}/`,
      priority: '0.8',
    });
    if (e.video) {
      urls.push({
        loc: `${ctx.base}/${encodeURIComponent(e.id)}/video/`,
        priority: '0.6',
      });
    }
  }
  const body = urls
    .map(
      (u) =>
        `  <url>\n    <loc>${esc(u.loc)}</loc>\n    <lastmod>${ctx.buildDate}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemap.org/schemas/sitemap/0.9">
${body}
</urlset>
`;
}

/* ── Data loading ──────────────────────────────────────────── */

function loadManifestEntries(root, pv) {
  const manifestPath = path.join(root, 'manifest.json');
  const manifest = readJSONIfExists(manifestPath);
  if (!manifest || !Array.isArray(manifest.entries)) {
    return [];
  }
  return manifest.entries
    .filter((e) => e && !e.hidden && e.id && e.href && e.title)
    .map((raw) => {
      const e = pv.normalizeEntry(raw);
      const localJoin = (rel) =>
        rel && !pv.isExternal(rel)
          ? rel.startsWith('/')
            ? rel.replace(/^\/+/, '')
            : path.posix.join(raw.dir || '', rel)
          : '';
      e._localReadme = localJoin(raw.readme);
      e._localBackground = localJoin(raw.background);
      e._localPaper = localJoin(raw.paper);
      if (e.href && !pv.isExternal(e.href)) {
        const mapped = mapLocalPathToPublicKey(e.href);
        if (mapped) e.href = publicKeyToUrlPath(mapped);
      }
      if (e.demo && !pv.isExternal(e.demo)) {
        const mapped = mapLocalPathToPublicKey(e.demo);
        if (mapped) e.demo = publicKeyToUrlPath(mapped);
      }
      if (e.video && !pv.isExternal(e.video)) {
        const mapped = mapLocalPathToPublicKey(e.video);
        if (mapped) e.video = mapped;
      }
      return e;
    })
    .sort(pv.curatedCompare);
}

function pruneStaleDirs(outRoot, validIds) {
  let removed = 0;
  for (const dirent of fs.readdirSync(outRoot, { withFileTypes: true })) {
    if (!dirent.isDirectory()) continue;
    if (!validIds.has(dirent.name)) {
      fs.rmSync(path.join(outRoot, dirent.name), { recursive: true, force: true });
      removed++;
    }
  }
  return removed;
}

function syncHomePage(root, entries, ctx, pv) {
  const indexPath = path.join(root, 'index.html');
  if (!fs.existsSync(indexPath)) return false;
  let html = fs.readFileSync(indexPath, 'utf8');
  const orig = html;
  const esc = pv.escapeHtml;

  // 1. Update static ItemList JSON-LD managed block if markers exist
  const jsonLdRe =
    /(<!--\s*companion:jsonld:start[^>]*-->)[\s\S]*?(<!--\s*companion:jsonld:end\s*-->)/;
  if (jsonLdRe.test(html)) {
    const itemList = {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      '@id': `${ctx.base}/#catalog`,
      name: `${ctx.siteName} — Project Directory`,
      numberOfItems: entries.length,
      itemListElement: entries.map((e, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: e.title,
        url: pv.landingPageUrl(e, { base: ctx.base, outDir: ctx.out }),
      })),
    };
    const jsonBlock = JSON.stringify(itemList, null, 2)
      .split('\n')
      .map((line) => '      ' + line)
      .join('\n');
    html = html.replace(
      jsonLdRe,
      `$1\n    <script type="application/ld+json" id="static-catalog-jsonld">\n${jsonBlock}\n    </script>\n    $2`
    );
  }

  // 2. Update static crawlable index nav (visible to JS-enabled crawlers & screen readers)
  const staticNavRe =
    /(<!--\s*companion:static-index:start[^>]*-->)[\s\S]*?(<!--\s*companion:static-index:end\s*-->)/;
  if (staticNavRe.test(html)) {
    const navLinks = entries
      .map((e) => {
        const href = `/${encodeURIComponent(e.id)}/`;
        return `        <li><a href="${href}">${esc(e.title)}</a></li>`;
      })
      .join('\n');
    html = html.replace(
      staticNavRe,
      `$1\n    <nav class="sr-only" aria-label="All Mathematical Explorations">\n      <h2>Project Directory</h2>\n      <ul>\n        <li><a href="/directory/">Complete Project Directory</a></li>\n${navLinks}\n      </ul>\n    </nav>\n    $2`
    );
  }

  // 3. Update static <noscript> landing-page links managed block if markers exist
  const linksRe =
    /(<!--\s*companion:links:start[^>]*-->)[\s\S]*?(<!--\s*companion:links:end\s*-->)/;
  if (linksRe.test(html)) {
    const listItems = entries
      .map((e) => {
        const href = `/${encodeURIComponent(e.id)}/`;
        const summary = e.description ? ` — ${esc(pv.plainText(e.description, 120))}` : '';
        return `          <li><a href="${href}">${esc(e.title)}</a>${summary}</li>`;
      })
      .join('\n');
    html = html.replace(linksRe, `$1\n        <ul>\n${listItems}\n        </ul>\n        $2`);
  }

  if (html !== orig) {
    fs.writeFileSync(indexPath, html, 'utf8');
    return true;
  }
  return false;
}

function buildLlmsTxt(entries, ctx, pv) {
  const lines = [
    `# ${ctx.siteName}`,
    '',
    '> Open-source (Apache 2.0) interactive browser math experiments, visualizations, research notes, and essays.',
    '',
    `- Home (3D Research Pinboard): ${ctx.base}/`,
    `- Static Project Directory: ${ctx.base}/directory/`,
    `- Machine-Readable Catalog: ${ctx.base}/manifest.json`,
    `- Mathematical Glossary: ${ctx.base}/glossary/`,
    `- Theory Browser: ${ctx.base}/analysis/theory/`,
    `- Knowledge Graph: ${ctx.base}/analysis/knowledge/`,
    `- Sitemap: ${ctx.base}/sitemap.xml`,
    '',
  ];

  for (const cat of pv.CATEGORY_ORDER) {
    const list = entries.filter((e) => e.category === cat);
    if (!list.length) continue;
    const meta = pv.CATEGORY_META[cat];
    lines.push(`## ${meta.label}`);
    lines.push('');
    if (meta.blurb) {
      lines.push(meta.blurb);
      lines.push('');
    }
    for (const e of list) {
      const landingUrl = pv.landingPageUrl(e, { base: ctx.base, outDir: ctx.out });
      const desc = e.description ? pv.plainText(e.description, 220) : '';
      lines.push(`- [${e.title}](${landingUrl})${desc ? `: ${desc}` : ''}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

/* ── Main ──────────────────────────────────────────────────── */

async function main() {
  const args = parseArgs(process.argv);
  const pvUrl = pathToFileURL(path.join(__dirname, '..', 'js', 'project-view.js')).href;
  const pv = await import(pvUrl);
  configureMarked(pv.escapeHtml);

  const ctx = {
    base: args.base,
    out: args.out.replace(/^\/+|\/+$/g, ''),
    siteName: args.siteName,
    author: args.author,
    root: args.root,
    buildDate: new Date().toISOString().slice(0, 10),
  };

  const outRoot = path.join(args.root, ctx.out);
  ensureDir(outRoot);

  console.log('Generating standalone project landing pages → ' + outRoot);

  const entries = loadManifestEntries(args.root, pv);
  if (!entries.length) {
    console.error('No entries found in manifest.json');
    process.exit(1);
  }

  const rootPrefix = '/';
  for (const entry of entries) {
    entry.readmeHtml = entry._localReadme
      ? loadMarkdownHtml(args.root, entry._localReadme, rootPrefix, pv)
      : '';
    const expLocalDir = entry._localReadme ? pv.dirOf(entry._localReadme) : `experiments/${entry.id}`;
    const bgCandidate =
      entry._localBackground ||
      (fs.existsSync(path.join(args.root, expLocalDir, 'docs', 'education', '01-background.md'))
        ? `${expLocalDir}/docs/education/01-background.md`
        : '');
    let bgHtml = bgCandidate ? loadMarkdownHtml(args.root, bgCandidate, rootPrefix, pv) : '';
    const cfgManifestPath = path.join(args.root, expLocalDir, 'configs', 'manifest.json');
    const cfgManifest = readJSONIfExists(cfgManifestPath);
    if (cfgManifest && Array.isArray(cfgManifest.configs) && cfgManifest.configs.length > 0) {
      const esc = pv.escapeHtml;
      const expHref = entry.href || `/${encodeURIComponent(entry.id)}/explore/`;
      const zooHref = `${rootPrefix}zoo/?experiment=${encodeURIComponent(entry.id)}`;
      const cards = cfgManifest.configs
        .map((c) => {
          const launchUrl = `${expHref}${c.autoplaySuffix || c.urlSuffix || ''}`;
          const renderUrl = `/${encodeURIComponent(entry.id)}/explore/${c.render}`;
          return `<figure style="margin:0;border:1px solid var(--border-subtle,#273145);border-radius:10px;overflow:hidden;background:var(--bg-surface,#131823)"><a href="${esc(launchUrl)}" target="_blank" rel="noopener"><img src="${esc(renderUrl)}" alt="${esc(c.title)}" loading="lazy" style="width:100%;aspect-ratio:16/10;object-fit:cover;display:block"/></a><figcaption style="padding:0.65rem 0.75rem"><strong>${esc(c.title)}</strong> <small style="opacity:.7">(${esc(c.id)})</small><p style="margin:0.3rem 0 0.45rem;font-size:0.86rem">${esc(c.description || '')}</p><a href="${esc(launchUrl)}" target="_blank" rel="noopener">▶ Launch Live</a></figcaption></figure>`;
        })
        .join('\n');
      const zooBlock = `<section class="verified-recipes"><h2>Configuration Bookmark Zoo (<a href="${esc(zooHref)}">Open Full Viewer ◈</a>)</h2><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:0.85rem;margin-bottom:1.5rem">${cards}</div></section>`;
      bgHtml = zooBlock + bgHtml;
    }
    entry.backgroundHtml = bgHtml;
    entry.paperHtml = entry._localPaper
      ? loadMarkdownHtml(args.root, entry._localPaper, rootPrefix, pv)
      : '';
  }

  let pageCount = 0;
  let videoCount = 0;
  let backgroundCount = 0;
  let paperCount = 0;
  let demoCount = 0;
  const validIds = new Set();

  for (const entry of entries) {
    validIds.add(entry.id);
    const related = entries
      .filter((r) => r.id !== entry.id && r.category === entry.category)
      .slice(0, 6);

    const dir = path.join(outRoot, entry.id);
    ensureDir(dir);

    fs.writeFileSync(
      path.join(dir, 'index.html'),
      buildLandingPage(entry, ctx, related, pv),
      'utf8'
    );
    pageCount++;
    if (entry.backgroundHtml) backgroundCount++;
    if (entry.paperHtml) paperCount++;
    if (entry.demo) demoCount++;

    const legacyVideoFile = path.join(dir, 'video.html');
    if (fs.existsSync(legacyVideoFile)) fs.unlinkSync(legacyVideoFile);
    const videoDir = path.join(dir, 'video');
    if (entry.video) {
      ensureDir(videoDir);
      fs.writeFileSync(path.join(videoDir, 'index.html'), buildVideoPage(entry, ctx, pv), 'utf8');
      videoCount++;
    } else if (fs.existsSync(videoDir)) {
      fs.rmSync(videoDir, { recursive: true, force: true });
    }
  }

  let pruned = 0;
  if (args.prune) {
    pruned = pruneStaleDirs(outRoot, validIds);
  }

  fs.writeFileSync(path.join(outRoot, 'index.html'), buildHubPage(entries, ctx, pv), 'utf8');
  fs.writeFileSync(
    path.join(outRoot, 'sitemap.xml'),
    buildSitemap(entries, ctx, pv.escapeHtml),
    'utf8'
  );
  fs.writeFileSync(path.join(args.root, 'llms.txt'), buildLlmsTxt(entries, ctx, pv), 'utf8');

  const homeUpdated = syncHomePage(args.root, entries, ctx, pv);

  console.log(
    `  ${pageCount} landing pages (${backgroundCount} with background guides, ${paperCount} with tabbed paper drafts, ${demoCount} with demo series)`
  );
  console.log(`  ${videoCount} video pages`);
  if (pruned) console.log(`  pruned ${pruned} stale directories`);
  console.log(`  1 hub page + sitemap.xml + llms.txt${homeUpdated ? ' + synced index.html' : ''}`);
  console.log('Done.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
