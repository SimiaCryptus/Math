'use strict';

/**
 * Single source of truth for canonical URL path mapping on math.cognotik.com.
 *
 * Maps repository/build paths to clean, shallow public S3 keys / URLs:
 *   companion/index.html                                  -> directory/index.html         (/directory/)
 *   companion/<slug>/index.html                           -> <slug>/index.html            (/<slug>/)
 *   companion/<slug>/video/index.html | video.html        -> <slug>/video/index.html      (/<slug>/video/)
 *   experiments/<dir>/demo/series/<rest>                  -> <slug>/demos/<rest>          (/<slug>/demos/<rest>)
 *   experiments/<dir>/demo/<top-level-file>               -> <slug>/<top-level-file>      (/<slug>/<file>)
 *   experiments/<dir>/results/research-agenda/report.html -> <slug>/research/index.html   (/<slug>/research/)
 *   experiments/<dir>/<rest>                              -> <slug>/explore/<rest>        (/<slug>/explore/<rest>)
 *   essays/<DIR>/<rest>                                   -> <slug>/explore/<rest>        (/<slug>/explore/<rest>)
 */

const DIR_TO_SLUG = {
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

function canonicalSlug(idOrDir) {
  const raw = String(idOrDir || '').trim();
  if (DIR_TO_SLUG[raw]) return DIR_TO_SLUG[raw];
  return raw
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function mapLocalPathToPublicKey(relPosix) {
  const p = String(relPosix || '').replace(/^\/+/, '');
  if (!p) return p;

  if (p === 'companion/sitemap.xml') return null;
  if (p === 'companion/index.html') return 'directory/index.html';

  const compMatch = p.match(/^companion\/([^/]+)\/(.+)$/);
  if (compMatch) {
    const slug = canonicalSlug(compMatch[1]);
    const rest = compMatch[2];
    if (rest === 'video.html') return `${slug}/video/index.html`;
    return `${slug}/${rest}`;
  }

  const expDemoSeries = p.match(/^experiments\/([^/]+)\/demo\/series\/(.+)$/);
  if (expDemoSeries) {
    const slug = canonicalSlug(expDemoSeries[1]);
    return `${slug}/demos/${expDemoSeries[2]}`;
  }

  const expDemoFile = p.match(/^experiments\/([^/]+)\/demo\/([^/]+)$/);
  if (expDemoFile) {
    if (expDemoFile[2].toLowerCase() === 'index.html') return null;
    const slug = canonicalSlug(expDemoFile[1]);
    return `${slug}/${expDemoFile[2]}`;
  }

  const expResearch = p.match(/^experiments\/([^/]+)\/results\/research-agenda\/(.+)$/);
  if (expResearch) {
    const slug = canonicalSlug(expResearch[1]);
    const rest = expResearch[2];
    if (rest === 'report.html') return `${slug}/research/index.html`;
    return `${slug}/research/${rest}`;
  }

  const expMatch = p.match(/^experiments\/([^/]+)\/(.+)$/);
  if (expMatch) {
    const slug = canonicalSlug(expMatch[1]);
    return `${slug}/explore/${expMatch[2]}`;
  }

  const essayMatch = p.match(/^essays\/([^/]+)\/(.+)$/);
  if (essayMatch) {
    const slug = canonicalSlug(essayMatch[1]);
    if (slug === 'primegen' && essayMatch[2].startsWith('analysis/')) {
      const rest = essayMatch[2].slice('analysis/'.length);
      if (rest === 'theory_browser.html') return 'primegen/theory/index.html';
      return `primegen/theory/${rest}`;
    }
    return `${slug}/explore/${essayMatch[2]}`;
  }

  return p;
}

function publicKeyToUrlPath(key) {
  let k = String(key || '').replace(/^\/+/, '');
  if (!k || k === 'index.html') return '/';
  if (k.endsWith('/index.html')) {
    return '/' + k.slice(0, -'index.html'.length);
  }
  return '/' + k;
}

function localPathToUrlPath(relPosix) {
  const key = mapLocalPathToPublicKey(relPosix);
  if (!key) return null;
  return publicKeyToUrlPath(key);
}

module.exports = {
  DIR_TO_SLUG,
  canonicalSlug,
  mapLocalPathToPublicKey,
  publicKeyToUrlPath,
  localPathToUrlPath,
};
