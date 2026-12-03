# Standalone Project & SEO Page Generator

`scripts/generate-seo-pages.cjs` produces build-time rendered, crawler-friendly
standalone landing pages for every entry in `manifest.json`.

Each landing page mirrors the main page's project modal as a full non-embedded
project view, sharing its HTML generation and interactive helpers with the main
index via [`js/project-view.js`](../js/project-view.js) and
[`js/companion-page.js`](../js/companion-page.js).

## What it generates

For each non-hidden entry in `manifest.json`:

- `companion/<id>/index.html` — standalone project landing page with the site's
  theme system, navigation, header, metadata badges, repository provenance,
  share strip, demo video, build-time rendered Overview (description + README),
  and (when `paper` is declared) a pre-rendered **Paper Draft** tab with
  `?tab=paper` deep-linking. Includes full `<head>` SEO metadata (title,
  description, canonical, OpenGraph, Twitter cards) and `TechArticle` /
  `Article` + `BreadcrumbList` (+ optional `VideoObject`) JSON-LD.
- `companion/<id>/video.html` — dedicated video landing page with
  `VideoObject` structured data (only when the entry declares a `video`).

Plus:

- `companion/index.html` — hub page linking to every project landing page.
- `companion/sitemap.xml` — sitemap of all generated companion URLs.

Stale subdirectories in the output folder that no longer correspond to an entry
in `manifest.json` are pruned automatically (pass `--no-prune` to keep them).

## Usage

```bash
npm run build:seo        # writes to ./companion
npm run build:seo:prod   # writes to ./companion with https://math.cognotik.com base
```

Options:

```bash
node scripts/generate-seo-pages.cjs \
  --out companion \
  --base https://math.cognotik.com \
  --site-name "Mathematical Explorations" \
  --author "SimiaCryptus"
```

| Flag          | Default                     | Description                      |
| ------------- | --------------------------- | -------------------------------- |
| `--out`       | `companion`                 | Output folder (relative to root) |
| `--base`      | `https://math.cognotik.com` | Canonical base URL               |
| `--root`      | `process.cwd()`             | Project root                     |
| `--site-name` | `Mathematical Explorations` | Used in titles / OG / JSON-LD    |
| `--author`    | `SimiaCryptus`              | `author` meta + JSON-LD author   |
| `--no-prune`  | `false`                     | Keep stale subdirectories        |
