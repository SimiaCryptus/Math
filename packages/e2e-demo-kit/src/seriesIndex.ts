import {
  existsSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import {
  syncDemoCss,
  syncDemoThemesCss,
  type EpisodeManifest,
} from "./report.js";

export interface SeriesIndexOptions {
  projectName: string;
  demoRoot: string;
  seriesDir?: string;
  tokensCssPath?: string;
  defaultTheme?: string;
  preserveDemoCss?: boolean;
}

export interface EpisodeRow {
  slug: string;
  title: string;
  duration?: string;
  durationSec?: number;
  provider?: string;
  cueCount?: number;
  hasVideo: boolean;
  hasSrt: boolean;
  hasVtt: boolean;
  hasReport: boolean;
  hasManifest: boolean;
  hasTimeline: boolean;
}

export interface SeriesManifest {
  schemaVersion: 1;
  projectName: string;
  generatedAt: string;
  episodes: EpisodeRow[];
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function unescapeHtml(text: string): string {
  return text
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, ">")
    .replace(/&lt;/g, "<")
    .replace(/&amp;/g, "&");
}

function parseMeta(html: string, name: string): string | undefined {
  const m = html.match(
    new RegExp(`<meta\\s+name="${name}"\\s+content="([^"]+)"`, "i"),
  );
  return m ? unescapeHtml(m[1]) : undefined;
}

function parseTitle(html: string, fallback: string): string {
  const m = html.match(/<title>([^<]+)<\/title>/i);
  return m ? unescapeHtml(m[1].trim()) : fallback;
}

function resolveDefaultTheme(explicitDefault?: string): string | undefined {
  const envTheme = process.env.DEMO_THEME?.trim();
  if (envTheme && envTheme !== "system") return envTheme;
  if (explicitDefault && explicitDefault !== "system") return explicitDefault;
  return undefined;
}

function readEpisodeRow(seriesDir: string, slug: string): EpisodeRow {
  const epDir = path.join(seriesDir, slug);
  const reportPath = path.join(epDir, "index.html");
  const manifestPath = path.join(epDir, "episode.json");

  const hasVideo = existsSync(path.join(epDir, "video.mp4"));
  const hasSrt = existsSync(path.join(epDir, "video.srt"));
  const hasVtt = existsSync(path.join(epDir, "video.vtt"));
  const hasReport = existsSync(reportPath);
  const hasManifest = existsSync(manifestPath);
  const hasTimeline = existsSync(path.join(epDir, "timeline.json"));

  if (hasManifest) {
    try {
      const parsed = JSON.parse(
        readFileSync(manifestPath, "utf8"),
      ) as Partial<EpisodeManifest>;
      const durationSec = parsed.video?.durationSec;
      return {
        slug,
        title: parsed.title || slug,
        duration:
          typeof durationSec === "number"
            ? `${durationSec.toFixed(1)}s`
            : undefined,
        durationSec: typeof durationSec === "number" ? durationSec : undefined,
        provider: parsed.video?.ttsProvider,
        cueCount: parsed.video?.cueCount,
        hasVideo,
        hasSrt,
        hasVtt,
        hasReport,
        hasManifest: true,
        hasTimeline,
      };
    } catch {
      // Fall back to HTML parsing below
    }
  }

  const reportHtml = hasReport ? readFileSync(reportPath, "utf8") : "";
  const durationStr = parseMeta(reportHtml, "demo-duration");
  const parsedSec = durationStr ? Number.parseFloat(durationStr) : Number.NaN;
  const cueCountStr = parseMeta(reportHtml, "demo-cue-count");
  const parsedCues = cueCountStr ? Number.parseInt(cueCountStr, 10) : Number.NaN;

  return {
    slug,
    title: parseTitle(reportHtml, slug),
    duration: durationStr,
    durationSec: Number.isFinite(parsedSec) ? parsedSec : undefined,
    provider: parseMeta(reportHtml, "demo-tts-provider"),
    cueCount: Number.isFinite(parsedCues) ? parsedCues : undefined,
    hasVideo,
    hasSrt,
    hasVtt,
    hasReport,
    hasManifest: false,
    hasTimeline,
  };
}

export function buildSeriesIndex(options: SeriesIndexOptions): string {
  const demoRoot = path.resolve(options.demoRoot);
  const seriesDir = path.resolve(
    options.seriesDir ?? path.join(demoRoot, "series"),
  );

  if (!existsSync(seriesDir)) {
    throw new Error(`Series directory does not exist: ${seriesDir}`);
  }

  syncDemoCss(demoRoot, { preserveExisting: options.preserveDemoCss });
  syncDemoThemesCss(demoRoot, options.tokensCssPath);

  const hasThemesCss = existsSync(path.join(demoRoot, "themes.css"));
  const hasThemeJs = existsSync(path.join(demoRoot, "theme.js"));
  const hasOverview = existsSync(path.join(demoRoot, "index.html"));

  const dirs = readdirSync(seriesDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  const rows: EpisodeRow[] = dirs.map((slug) =>
    readEpisodeRow(seriesDir, slug),
  );

  const now = new Date().toISOString();

  const seriesManifest: SeriesManifest = {
    schemaVersion: 1,
    projectName: options.projectName,
    generatedAt: now,
    episodes: rows,
  };
  writeFileSync(
    path.join(seriesDir, "series.json"),
    JSON.stringify(seriesManifest, null, 2) + "\n",
    "utf8",
  );

  const tableRows = rows.map((row) => {
    const videoCell = row.hasVideo
      ? `<a href="${escapeHtml(row.slug)}/video.mp4">video.mp4</a>`
      : `<em>not recorded</em>`;
    const subs: string[] = [];
    if (row.hasSrt) {
      subs.push(`<a href="${escapeHtml(row.slug)}/video.srt">SRT</a>`);
    }
    if (row.hasVtt) {
      subs.push(`<a href="${escapeHtml(row.slug)}/video.vtt">VTT</a>`);
    }
    const reportCell = row.hasReport
      ? `<a href="${escapeHtml(row.slug)}/">Walkthrough</a>`
      : "—";

    return [
      `          <tr>`,
      `            <td><a href="#${escapeHtml(row.slug)}"><strong>${escapeHtml(row.title)}</strong></a></td>`,
      `            <td>${escapeHtml(row.duration ?? "—")}</td>`,
      `            <td>${videoCell}</td>`,
      `            <td>${subs.length > 0 ? subs.join(" / ") : "—"}</td>`,
      `            <td>${reportCell}</td>`,
      `          </tr>`,
    ].join("\n");
  });

  const episodeCards = rows.map((row) => {
    const videoHtml = row.hasVideo
      ? [
          `      <video class="video-player" controls preload="metadata" src="${escapeHtml(row.slug)}/video.mp4">`,
          row.hasVtt
            ? `        <track kind="subtitles" srclang="en" label="English" src="${escapeHtml(row.slug)}/video.vtt" />`
            : "",
          `      </video>`,
        ]
          .filter(Boolean)
          .join("\n")
      : "";

    const footerLinks: string[] = [];
    if (row.hasReport) {
      footerLinks.push(
        `<a href="${escapeHtml(row.slug)}/">Full walkthrough &amp; screenshots</a>`,
      );
    }
    if (row.hasVideo) {
      footerLinks.push(
        `<a href="${escapeHtml(row.slug)}/video.mp4">Download MP4</a>`,
      );
    }
    if (row.hasSrt) {
      footerLinks.push(`<a href="${escapeHtml(row.slug)}/video.srt">SRT</a>`);
    }
    if (row.hasVtt) {
      footerLinks.push(`<a href="${escapeHtml(row.slug)}/video.vtt">VTT</a>`);
    }
    if (row.hasTimeline) {
      footerLinks.push(
        `<a href="${escapeHtml(row.slug)}/timeline.json">Timeline JSON</a>`,
      );
    }

    return [
      `    <article class="episode-card" id="${escapeHtml(row.slug)}">`,
      `      <h2>${escapeHtml(row.title)}</h2>`,
      videoHtml,
      footerLinks.length > 0
        ? `      <p class="episode-card-footer">${footerLinks.join(" · ")}</p>`
        : "",
      `    </article>`,
    ]
      .filter(Boolean)
      .join("\n");
  });

  const defaultTheme = resolveDefaultTheme(options.defaultTheme);
  const themeAttr = defaultTheme
    ? ` data-theme="${escapeHtml(defaultTheme)}" data-default-theme="${escapeHtml(defaultTheme)}"`
    : ` data-default-theme="system"`;

  const html = [
    `<!DOCTYPE html>`,
    `<html lang="en"${themeAttr}>`,
    `<head>`,
    `  <meta charset="utf-8" />`,
    `  <meta name="viewport" content="width=device-width, initial-scale=1" />`,
    `  <title>${escapeHtml(options.projectName)} Narrated Demo Video Series</title>`,
    hasThemesCss ? `  <link rel="stylesheet" href="../themes.css" />` : "",
    `  <link rel="stylesheet" href="../demo.css" />`,
    hasThemeJs ? `  <script src="../theme.js"></script>` : "",
    `</head>`,
    `<body>`,
    `  <header class="site-header">`,
    `    <div class="site-header-inner">`,
    `      <div class="site-header-top">`,
    hasOverview
      ? `        <nav class="breadcrumbs"><a href="../">Suite Overview</a> / Demo Series</nav>`
      : `        <nav class="breadcrumbs">Demo Series</nav>`,
    hasThemeJs
      ? `        <label class="theme-picker">Theme <select id="demo-theme-select" aria-label="Color theme"></select></label>`
      : "",
    `      </div>`,
    `      <h1><code>${escapeHtml(options.projectName)}</code> Narrated Demo Video Series</h1>`,
    `      <ul class="meta-list">`,
    `        <li><strong>Generated:</strong> ${escapeHtml(now)}</li>`,
    `        <li><strong>Episodes:</strong> ${rows.length}</li>`,
    hasOverview
      ? `        <li><strong>Suite Overview:</strong> <a href="../">Overview Report</a> · <a href="../demo.mp4">demo.mp4</a></li>`
      : "",
    `      </ul>`,
    `    </div>`,
    `  </header>`,
    `  <main>`,
    `    <section>`,
    `      <h2>Episodes</h2>`,
    `      <table class="episode-table">`,
    `        <thead>`,
    `          <tr>`,
    `            <th>Episode</th>`,
    `            <th>Duration</th>`,
    `            <th>Video</th>`,
    `            <th>Subtitles</th>`,
    `            <th>Walkthrough</th>`,
    `          </tr>`,
    `        </thead>`,
    `        <tbody>`,
    ...tableRows,
    `        </tbody>`,
    `      </table>`,
    `    </section>`,
    `    <section>`,
    ...episodeCards,
    `    </section>`,
    `  </main>`,
    `  <footer class="site-footer">Generated by <code>${escapeHtml(options.projectName)}</code> Playwright demo suite.</footer>`,
    `</body>`,
    `</html>`,
    ``,
  ]
    .filter((line) => line !== "")
    .join("\n");

  const outPath = path.join(seriesDir, "index.html");
  writeFileSync(outPath, html, "utf8");
  console.log(`[series] Wrote ${outPath} (${rows.length} episode(s))`);
  return outPath;
}
