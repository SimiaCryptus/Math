import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync, } from "node:fs";
import path from "node:path";
import { getTimelineForPage } from "./timeline.js";
import { capturePageConfig, formatParamValue, } from "./mathConfig.js";
export const DEFAULT_SCREENSHOT_MAX_WIDTH = 1280;
export const DEFAULT_SCREENSHOT_QUALITY = 82;
function parsePositiveIntEnv(name, fallback) {
    const raw = process.env[name]?.trim();
    if (!raw)
        return fallback;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}
function resolveScreenshotFormat(explicit) {
    if (explicit)
        return explicit;
    const env = process.env.DEMO_SCREENSHOT_FORMAT?.trim().toLowerCase();
    if (env === "png")
        return "png";
    return "webp";
}
/**
 * Encode a PNG screenshot buffer to a resolution-capped WebP file using ffmpeg's libwebp encoder.
 * Never upscales images narrower than `maxWidth`.
 */
export function encodeScreenshotWebp(pngBuffer, outPath, options) {
    const maxWidth = options?.maxWidth ?? DEFAULT_SCREENSHOT_MAX_WIDTH;
    const quality = Math.max(1, Math.min(100, options?.quality ?? DEFAULT_SCREENSHOT_QUALITY));
    const args = [
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-f",
        "image2pipe",
        "-vcodec",
        "png",
        "-i",
        "pipe:0",
    ];
    if (maxWidth > 0) {
        args.push("-vf", `scale='min(${maxWidth},iw)':-1:flags=lanczos`);
    }
    args.push("-c:v", "libwebp", "-quality", String(quality), "-frames:v", "1", outPath);
    execFileSync("ffmpeg", args, {
        input: pngBuffer,
        stdio: ["pipe", "ignore", "pipe"],
    });
}
export const SHARED_DEMO_CSS_PATH = path.resolve(import.meta.dirname, "..", "assets", "demo.css");
function escapeHtml(text) {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}
function formatInlineCode(text) {
    return escapeHtml(text).replace(/`([^`]+)`/g, "<code>$1</code>");
}
function toPosixRelPath(fromDir, targetFile) {
    return path.relative(fromDir, targetFile).split(path.sep).join("/");
}
export function syncDemoThemesCss(demoRoot, tokensCssPath) {
    if (!tokensCssPath || !existsSync(tokensCssPath))
        return;
    mkdirSync(demoRoot, { recursive: true });
    copyFileSync(tokensCssPath, path.join(demoRoot, "themes.css"));
}
export function syncDemoCss(demoRoot, options) {
    if (!existsSync(SHARED_DEMO_CSS_PATH))
        return;
    const target = path.join(demoRoot, "demo.css");
    if (options?.preserveExisting && existsSync(target))
        return;
    mkdirSync(demoRoot, { recursive: true });
    copyFileSync(SHARED_DEMO_CSS_PATH, target);
}
export class DemoReport {
    demoDir;
    demoRoot;
    slug;
    screenshotsDir;
    reportPath;
    manifestPath;
    themesCssHref;
    cssHref;
    themeJsHref;
    title;
    projectName;
    commandLabel;
    tokensCssPath;
    preserveDemoCss;
    screenshotFormat;
    screenshotMaxWidth;
    screenshotQuality;
    experimentHref;
    companionHref;
    autoCaptureConfig;
    sections = [];
    activeSection = null;
    screenshotIndex = 0;
    video = null;
    theme = undefined;
    timelineRelPath = undefined;
    timeline = null;
    constructor(options) {
        this.timeline = options.timeline ?? null;
        this.demoDir = path.resolve(options.demoDir);
        this.demoRoot = path.resolve(options.demoRoot ?? options.demoDir);
        this.slug = options.slug ?? path.basename(this.demoDir);
        this.screenshotsDir = path.join(this.demoDir, "screenshots");
        this.reportPath = path.join(this.demoDir, "index.html");
        this.manifestPath = path.join(this.demoDir, "episode.json");
        this.themesCssHref = toPosixRelPath(this.demoDir, path.join(this.demoRoot, "themes.css"));
        this.cssHref = toPosixRelPath(this.demoDir, path.join(this.demoRoot, "demo.css"));
        this.themeJsHref = toPosixRelPath(this.demoDir, path.join(this.demoRoot, "theme.js"));
        this.title = options.title;
        this.projectName = options.projectName ?? "Playwright Demo";
        this.commandLabel = options.commandLabel ?? "Executed command:";
        this.tokensCssPath = options.tokensCssPath;
        this.preserveDemoCss = options.preserveDemoCss ?? false;
        this.screenshotFormat = resolveScreenshotFormat(options.screenshotFormat);
        this.screenshotMaxWidth =
            options.screenshotMaxWidth ??
                parsePositiveIntEnv("DEMO_SCREENSHOT_MAX_WIDTH", DEFAULT_SCREENSHOT_MAX_WIDTH);
        this.screenshotQuality =
            options.screenshotQuality ??
                parsePositiveIntEnv("DEMO_SCREENSHOT_QUALITY", DEFAULT_SCREENSHOT_QUALITY);
        this.experimentHref = options.experimentHref;
        this.companionHref = options.companionHref;
        this.autoCaptureConfig = options.autoCaptureConfig ?? true;
    }
    init() {
        rmSync(this.screenshotsDir, { recursive: true, force: true });
        mkdirSync(this.screenshotsDir, { recursive: true });
        this.video = null;
    }
    setTheme(theme) {
        this.theme = theme && theme !== "system" ? theme : undefined;
    }
    setVideo(video) {
        this.video = video;
    }
    setTimeline(timeline) {
        this.timeline = timeline;
    }
    setTimelineFile(relPath) {
        this.timelineRelPath = relPath;
    }
    startSection(title, intro) {
        if (this.activeSection && this.activeSection.status === "running") {
            this.endSection("passed");
        }
        const section = {
            title,
            status: "running",
            entries: [],
        };
        this.sections.push(section);
        this.activeSection = section;
        this.timeline?.startSection(title);
        if (intro) {
            section.entries.push({ kind: "note", text: intro });
        }
        return section;
    }
    endSection(statusOrTitle, durationOrPassed) {
        if (!this.activeSection)
            return;
        let status = "passed";
        let durationMs;
        if (statusOrTitle === "passed" || statusOrTitle === "failed") {
            status = statusOrTitle;
            durationMs =
                typeof durationOrPassed === "number" ? durationOrPassed : undefined;
        }
        else if (typeof durationOrPassed === "boolean") {
            status = durationOrPassed ? "passed" : "failed";
        }
        this.activeSection.status = status;
        this.activeSection.durationMs = durationMs;
        this.activeSection = null;
        this.timeline?.endSection(status, durationMs);
    }
    log(text) {
        if (!this.activeSection) {
            this.startSection("General");
        }
        this.activeSection.entries.push({ kind: "note", text });
    }
    logNarration(text) {
        if (!text.trim())
            return;
        if (!this.activeSection) {
            this.startSection("General");
        }
        this.activeSection.entries.push({ kind: "narration", text: text.trim() });
    }
    logConfig(label, config) {
        if (!this.activeSection) {
            this.startSection("General");
        }
        this.activeSection.entries.push({
            kind: "config",
            text: label,
            config,
        });
    }
    logCommand(command, output) {
        if (!this.activeSection) {
            this.startSection("General");
        }
        this.activeSection.entries.push({
            kind: "command",
            text: command,
            output: output?.trim(),
        });
    }
    async capture(page, slug, narrative, options) {
        if (!this.activeSection) {
            this.startSection("General");
        }
        this.screenshotIndex += 1;
        const prefix = String(this.screenshotIndex).padStart(2, "0");
        const safeSlug = slug
            .replace(/[^a-zA-Z0-9_-]+/g, "-")
            .replace(/^-|-$/g, "");
        const ext = this.screenshotFormat === "png" ? "png" : "webp";
        const filename = `${prefix}-${safeSlug}.${ext}`;
        const absPath = path.join(this.screenshotsDir, filename);
        const relPath = `screenshots/${filename}`;
        // Hide the demo cursor overlay during static screenshots so captures stay clean
        await page
            .evaluate(() => {
            const el = document.getElementById("demo-cursor-layer");
            if (el)
                el.style.display = "none";
        })
            .catch(() => { });
        const tl = this.timeline ?? getTimelineForPage(page);
        const captureMs = tl?.nowMs() ?? 0;
        await tl?.syncViewport(page);
        try {
            if (ext === "webp") {
                const pngBuffer = await page.screenshot({
                    fullPage: options?.fullPage ?? true,
                });
                encodeScreenshotWebp(pngBuffer, absPath, {
                    maxWidth: this.screenshotMaxWidth,
                    quality: this.screenshotQuality,
                });
            }
            else {
                await page.screenshot({
                    path: absPath,
                    fullPage: options?.fullPage ?? true,
                });
            }
        }
        finally {
            await page
                .evaluate(() => {
                const el = document.getElementById("demo-cursor-layer");
                if (el)
                    el.style.display = "";
            })
                .catch(() => { });
        }
        const shouldCaptureConfig = options?.captureConfig ?? this.autoCaptureConfig;
        const config = shouldCaptureConfig
            ? await capturePageConfig(page, {
                experimentHref: options?.experimentHref ?? this.experimentHref,
                recipeId: options?.recipeId,
                label: options?.label ?? narrative,
                autoplay: options?.autoplay,
                warmup: options?.warmup,
                hud: options?.hud,
                includeCamera: options?.includeCamera,
                configUrl: options?.configUrl,
                paramsDiff: options?.paramsDiff,
                envelope: options?.envelope,
            })
            : null;
        tl?.recordEvent({
            kind: "screenshot",
            label: safeSlug,
            startMs: captureMs,
            endMs: tl.nowMs(),
            data: {
                slug: safeSlug,
                narrative,
                imageRelPath: relPath,
                index: this.screenshotIndex,
                ...(config ? { configUrl: config.url, recipeId: config.recipeId } : {}),
            },
        });
        this.activeSection.entries.push({
            kind: "screenshot",
            text: narrative,
            imageRelPath: relPath,
            alt: narrative,
            ...(config ? { config } : {}),
        });
        return absPath;
    }
    write() {
        mkdirSync(this.demoDir, { recursive: true });
        syncDemoCss(this.demoRoot, { preserveExisting: this.preserveDemoCss });
        syncDemoThemesCss(this.demoRoot, this.tokensCssPath);
        const hasThemesCss = existsSync(path.join(this.demoRoot, "themes.css"));
        const hasThemeJs = existsSync(path.join(this.demoRoot, "theme.js"));
        const now = new Date().toISOString();
        // If running in fast mode (DEMO_VIDEO=0) and a previously recorded video.mp4
        // exists in demoDir, preserve it in the HTML report and manifest.
        if (!this.video && existsSync(path.join(this.demoDir, "video.mp4"))) {
            let durationSec = 0;
            try {
                const raw = execFileSync("ffprobe", [
                    "-v",
                    "error",
                    "-show_entries",
                    "format=duration",
                    "-of",
                    "default=noprint_wrappers=1:nokey=1",
                    path.join(this.demoDir, "video.mp4"),
                ], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
                const parsed = Number.parseFloat(raw);
                if (Number.isFinite(parsed) && parsed > 0)
                    durationSec = parsed;
            }
            catch {
                /* ignore ffprobe failure */
            }
            this.video = {
                videoRelPath: "video.mp4",
                srtRelPath: "video.srt",
                vttRelPath: "video.vtt",
                ttsProvider: "preserved",
                durationSec,
                cueCount: 0,
            };
        }
        const total = this.sections.length;
        const passed = this.sections.filter((s) => s.status === "passed").length;
        const failed = this.sections.filter((s) => s.status === "failed").length;
        const manifest = {
            schemaVersion: 1,
            slug: this.slug,
            title: this.title,
            projectName: this.projectName,
            generatedAt: now,
            theme: this.theme,
            stats: {
                sectionsTotal: total,
                sectionsPassed: passed,
                sectionsFailed: failed,
                screenshots: this.screenshotIndex,
            },
            video: this.video,
            ...(this.timelineRelPath ? { timelineRelPath: this.timelineRelPath } : {}),
            sections: this.sections,
        };
        writeFileSync(this.manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
        const isSeriesEpisode = this.demoDir.startsWith(path.join(this.demoRoot, "series") + path.sep);
        const hasOverview = existsSync(path.join(this.demoRoot, "index.html"));
        const crumbs = [];
        if (this.companionHref) {
            crumbs.push(`<a href="${escapeHtml(this.companionHref)}">Overview</a>`);
        }
        if (this.experimentHref) {
            crumbs.push(`<a href="${escapeHtml(this.experimentHref)}">Live Experiment</a>`);
        }
        if (isSeriesEpisode) {
            if (hasOverview)
                crumbs.push(`<a href="../../">Suite Overview</a>`);
            crumbs.push(`<a href="../">Demo Series</a>`);
        }
        else {
            crumbs.push(`<a href="series/">Demo Video Series</a>`);
        }
        const navHtml = `<nav class="breadcrumbs">${crumbs.join(" / ")}</nav>`;
        const metaTags = [];
        if (this.video) {
            metaTags.push(`  <meta name="demo-duration" content="${this.video.durationSec.toFixed(1)}s" />`);
            metaTags.push(`  <meta name="demo-tts-provider" content="${escapeHtml(this.video.ttsProvider)}" />`);
            metaTags.push(`  <meta name="demo-cue-count" content="${this.video.cueCount}" />`);
        }
        if (this.timelineRelPath) {
            metaTags.push(`  <meta name="demo-timeline" content="${escapeHtml(this.timelineRelPath)}" />`);
        }
        const metaItems = [
            `<li><strong>Generated:</strong> ${escapeHtml(now)}</li>`,
            `<li><strong>Tests:</strong> ${passed}/${total} passed${failed > 0 ? `, ${failed} failed` : ""}</li>`,
            `<li><strong>Screenshots:</strong> ${this.screenshotIndex}</li>`,
        ];
        if (this.timelineRelPath) {
            metaItems.push(`<li><strong>Timeline Metadata:</strong> <a href="${escapeHtml(this.timelineRelPath)}">${escapeHtml(this.timelineRelPath)}</a></li>`);
        }
        if (this.video) {
            metaItems.push(`<li><strong>Video:</strong> <a href="${escapeHtml(this.video.videoRelPath)}">${escapeHtml(this.video.videoRelPath)}</a> (${this.video.durationSec.toFixed(1)}s, ${this.video.cueCount} cues via <code>${escapeHtml(this.video.ttsProvider)}</code>)</li>`);
            metaItems.push(`<li><strong>Subtitles:</strong> <a href="${escapeHtml(this.video.srtRelPath)}">SRT</a> / <a href="${escapeHtml(this.video.vttRelPath)}">VTT</a></li>`);
        }
        const videoSection = this.video
            ? [
                `    <section class="video-section">`,
                `      <h2>Narrated Video</h2>`,
                `      <video class="video-player" controls preload="metadata" src="${escapeHtml(this.video.videoRelPath)}">`,
                `        <track kind="subtitles" srclang="en" label="English" src="${escapeHtml(this.video.vttRelPath)}" />`,
                `      </video>`,
                `      <p class="video-links">Download: <a href="${escapeHtml(this.video.videoRelPath)}">${escapeHtml(this.video.videoRelPath)}</a> · Subtitles: <a href="${escapeHtml(this.video.srtRelPath)}">${escapeHtml(this.video.srtRelPath)}</a> / <a href="${escapeHtml(this.video.vttRelPath)}">${escapeHtml(this.video.vttRelPath)}</a></p>`,
                `    </section>`,
            ].join("\n")
            : "";
        const renderConfigBar = (cfg) => {
            const diffEntries = cfg.paramsDiff
                ? Object.entries(cfg.paramsDiff).slice(0, 6)
                : [];
            const pillsHtml = diffEntries.length > 0
                ? `<div class="config-pills">${diffEntries
                    .map(([k, v]) => `<span class="config-pill"><code>${escapeHtml(k)}=${escapeHtml(formatParamValue(v))}</code></span>`)
                    .join("")}</div>`
                : "";
            const jsonBtn = cfg.envelope
                ? `<button type="button" class="config-btn config-copy-btn" data-config-json="${escapeHtml(JSON.stringify(cfg.envelope))}">Copy Config JSON</button>`
                : "";
            const autoplayLink = cfg.autoplayUrl
                ? `<a class="config-btn config-btn-primary" href="${escapeHtml(cfg.autoplayUrl)}" target="_blank" rel="noopener">▶ Launch Autoplay</a>`
                : "";
            const openLink = `<a class="config-btn" href="${escapeHtml(cfg.url)}" target="_blank" rel="noopener">Open in Experiment</a>`;
            const recipeTag = cfg.recipeId
                ? `<span class="config-recipe-id">${escapeHtml(cfg.recipeId)}</span>`
                : "";
            return [
                `          <div class="config-bar">`,
                `            <div class="config-actions">${recipeTag}${openLink}${autoplayLink}${jsonBtn}</div>`,
                pillsHtml ? `            ${pillsHtml}` : "",
                `          </div>`,
            ]
                .filter(Boolean)
                .join("\n");
        };
        const collectedConfigs = [];
        this.sections.forEach((section, idx) => {
            for (const entry of section.entries) {
                if (entry.config) {
                    collectedConfigs.push({
                        sectionIdx: idx + 1,
                        sectionTitle: section.title,
                        label: entry.config.label || entry.text,
                        config: entry.config,
                    });
                }
            }
        });
        const configIndexSection = collectedConfigs.length > 0
            ? [
                `    <section class="config-index-section">`,
                `      <h2>Configurations Demonstrated</h2>`,
                `      <table class="config-index-table">`,
                `        <thead><tr><th>Section</th><th>Configuration</th><th>Key Parameters</th><th>Launch</th></tr></thead>`,
                `        <tbody>`,
                ...collectedConfigs.map((item) => {
                    const pills = item.config.paramsDiff
                        ? Object.entries(item.config.paramsDiff)
                            .slice(0, 4)
                            .map(([k, v]) => `<code>${escapeHtml(k)}=${escapeHtml(formatParamValue(v))}</code>`)
                            .join(" ")
                        : `<span class="muted">defaults</span>`;
                    const links = [
                        `<a href="${escapeHtml(item.config.url)}" target="_blank" rel="noopener">Open</a>`,
                        item.config.autoplayUrl
                            ? `<a href="${escapeHtml(item.config.autoplayUrl)}" target="_blank" rel="noopener">▶ Autoplay</a>`
                            : "",
                    ]
                        .filter(Boolean)
                        .join(" · ");
                    return `          <tr><td><a href="#section-${item.sectionIdx}">${item.sectionIdx}. ${escapeHtml(item.sectionTitle)}</a></td><td>${escapeHtml(item.label)}</td><td>${pills}</td><td>${links}</td></tr>`;
                }),
                `        </tbody>`,
                `      </table>`,
                `    </section>`,
            ].join("\n")
            : "";
        const sectionBlocks = this.sections.map((section, idx) => {
            const badge = section.status === "passed"
                ? "PASS"
                : section.status === "failed"
                    ? "FAIL"
                    : "RUNNING";
            const duration = section.durationMs !== undefined
                ? ` (${(section.durationMs / 1000).toFixed(1)}s)`
                : "";
            const entryHtml = section.entries.map((entry) => {
                if (entry.kind === "note") {
                    return `        <p class="report-note">${formatInlineCode(entry.text)}</p>`;
                }
                if (entry.kind === "narration") {
                    return `        <blockquote class="report-narration">${formatInlineCode(entry.text)}</blockquote>`;
                }
                if (entry.kind === "config" && entry.config) {
                    return [
                        `        <div class="config-card">`,
                        `          <div class="config-card-title">${formatInlineCode(entry.text)}</div>`,
                        renderConfigBar(entry.config),
                        `        </div>`,
                    ].join("\n");
                }
                if (entry.kind === "command") {
                    const snippet = entry.output
                        ? entry.output.split("\n").slice(0, 16).join("\n")
                        : "";
                    return [
                        `        <div class="command-block">`,
                        `          <div class="command-label">${escapeHtml(this.commandLabel)} <code>${escapeHtml(entry.text)}</code></div>`,
                        snippet
                            ? `          <pre><code>${escapeHtml(snippet)}</code></pre>`
                            : "",
                        `        </div>`,
                    ]
                        .filter(Boolean)
                        .join("\n");
                }
                if (entry.kind === "screenshot" && entry.imageRelPath) {
                    return [
                        `        <figure class="screenshot-card">`,
                        `          <figcaption>${formatInlineCode(entry.text)}</figcaption>`,
                        `          <img src="${escapeHtml(entry.imageRelPath)}" alt="${escapeHtml(entry.alt ?? entry.text)}" loading="lazy" />`,
                        entry.config ? renderConfigBar(entry.config) : "",
                        `        </figure>`,
                    ]
                        .filter(Boolean)
                        .join("\n");
                }
                return "";
            });
            return [
                `    <section class="report-section" id="section-${idx + 1}">`,
                `      <h2>${idx + 1}. ${escapeHtml(section.title)} <span class="status-badge ${section.status}">${badge}${escapeHtml(duration)}</span></h2>`,
                entryHtml.filter(Boolean).join("\n"),
                `    </section>`,
            ].join("\n");
        });
        const copyConfigScript = collectedConfigs.length > 0
            ? `  <script>document.addEventListener("click",function(e){var b=e.target&&e.target.closest&&e.target.closest(".config-copy-btn");if(!b)return;var j=b.getAttribute("data-config-json");if(!j||!navigator.clipboard)return;navigator.clipboard.writeText(j).then(function(){var orig=b.textContent;b.textContent="Copied!";setTimeout(function(){b.textContent=orig;},1400);});});</script>`
            : "";
        const themeAttr = this.theme
            ? ` data-theme="${escapeHtml(this.theme)}" data-default-theme="${escapeHtml(this.theme)}"`
            : ` data-default-theme="system"`;
        const themePickerHtml = hasThemeJs
            ? `<label class="theme-picker">Theme <select id="demo-theme-select" aria-label="Color theme"></select></label>`
            : "";
        const html = [
            `<!DOCTYPE html>`,
            `<html lang="en"${themeAttr}>`,
            `<head>`,
            `  <meta charset="utf-8" />`,
            `  <meta name="viewport" content="width=device-width, initial-scale=1" />`,
            `  <title>${escapeHtml(this.title)}</title>`,
            ...metaTags,
            hasThemesCss
                ? `  <link rel="stylesheet" href="${escapeHtml(this.themesCssHref)}" />`
                : "",
            `  <link rel="stylesheet" href="${escapeHtml(this.cssHref)}" />`,
            hasThemeJs
                ? `  <script src="${escapeHtml(this.themeJsHref)}"></script>`
                : "",
            `</head>`,
            `<body>`,
            `  <header class="site-header">`,
            `    <div class="site-header-inner">`,
            `      <div class="site-header-top">`,
            `        ${navHtml}`,
            `        ${themePickerHtml}`,
            `      </div>`,
            `      <h1>${escapeHtml(this.title)}</h1>`,
            `      <ul class="meta-list">`,
            ...metaItems.map((item) => `        ${item}`),
            `      </ul>`,
            `    </div>`,
            `  </header>`,
            `  <main>`,
            videoSection,
            configIndexSection,
            ...sectionBlocks,
            `  </main>`,
            `  <footer class="site-footer">Generated by <code>${escapeHtml(this.projectName)}</code> Playwright demo suite.</footer>`,
            copyConfigScript,
            `</body>`,
            `</html>`,
            ``,
        ]
            .filter((line) => line !== "")
            .join("\n");
        writeFileSync(this.reportPath, html + "\n", "utf8");
        return this.reportPath;
    }
}
//# sourceMappingURL=report.js.map