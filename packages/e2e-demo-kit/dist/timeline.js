import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
function round1(n) {
    return Math.round(n * 10) / 10;
}
function round4(n) {
    return Math.round(n * 10000) / 10000;
}
export class DemoTimeline {
    slug;
    title;
    projectName;
    viewport;
    startEpochMs = 0;
    started = false;
    nextEventId = 1;
    events = [];
    sections = [];
    activeSection = null;
    videoInfo = {
        durationMs: 0,
    };
    constructor(options) {
        this.slug = options.slug;
        this.title = options.title;
        this.projectName = options.projectName;
        this.viewport = options.viewport ?? { width: 1440, height: 1000 };
    }
    start(epochMs = Date.now()) {
        this.startEpochMs = epochMs;
        this.started = true;
    }
    get isStarted() {
        return this.started;
    }
    get originEpochMs() {
        return this.startEpochMs;
    }
    nowMs() {
        if (!this.started) {
            this.start();
        }
        return Math.max(0, Date.now() - this.startEpochMs);
    }
    setViewport(width, height) {
        if (width > 0 && height > 0) {
            this.viewport = { width: Math.round(width), height: Math.round(height) };
        }
    }
    async syncViewport(page) {
        try {
            const size = await page.evaluate(() => ({
                width: window.innerWidth,
                height: window.innerHeight,
            }));
            if (size && size.width > 0 && size.height > 0) {
                this.setViewport(size.width, size.height);
            }
        }
        catch {
            // Ignore if page is closed or not ready
        }
    }
    toPoint(x, y) {
        const w = this.viewport.width || 1440;
        const h = this.viewport.height || 1000;
        return {
            x: round1(x),
            y: round1(y),
            normX: round4(x / w),
            normY: round4(y / h),
        };
    }
    toRect(box) {
        const w = this.viewport.width || 1440;
        const h = this.viewport.height || 1000;
        return {
            x: round1(box.x),
            y: round1(box.y),
            width: round1(box.width),
            height: round1(box.height),
            normX: round4(box.x / w),
            normY: round4(box.y / h),
            normWidth: round4(box.width / w),
            normHeight: round4(box.height / h),
        };
    }
    recordEvent(event) {
        const startMs = Math.max(0, Math.round(event.startMs));
        const endMs = Math.max(startMs, Math.round(event.endMs));
        const entry = {
            ...event,
            id: this.nextEventId++,
            startMs,
            endMs,
            durationMs: event.durationMs ?? endMs - startMs,
        };
        this.events.push(entry);
        return entry;
    }
    /**
     * Records a point-in-time custom marker (e.g. for post-process transitions,
     * zoom cues, or highlight effects).
     */
    mark(label, data, position) {
        const t = this.nowMs();
        return this.recordEvent({
            kind: "marker",
            label,
            startMs: t,
            endMs: t,
            point: position?.point,
            box: position?.box,
            data,
        });
    }
    /**
     * Measures a timed span around an async operation and records it as a marker.
     */
    async span(label, fn, data) {
        const startMs = this.nowMs();
        const result = await fn();
        const endMs = this.nowMs();
        this.recordEvent({
            kind: "marker",
            label,
            startMs,
            endMs,
            data,
        });
        return result;
    }
    /**
     * Snapshots a DOM element's current bounding box & metadata at the current
     * timestamp so post-processors can place callouts, spotlights, or zooms on it.
     */
    async trackElement(page, selectorOrLocator, label, data) {
        await this.syncViewport(page);
        const locator = typeof selectorOrLocator === "string"
            ? page.locator(selectorOrLocator)
            : selectorOrLocator;
        const rawBox = await locator.boundingBox().catch(() => null);
        if (!rawBox)
            return null;
        const target = await describeLocator(locator, typeof selectorOrLocator === "string" ? selectorOrLocator : undefined);
        const rect = this.toRect(rawBox);
        const center = this.toPoint(rawBox.x + rawBox.width / 2, rawBox.y + rawBox.height / 2);
        const t = this.nowMs();
        return this.recordEvent({
            kind: "element",
            label: label ?? target.id ?? target.ariaLabel ?? target.tag ?? "element",
            startMs: t,
            endMs: t,
            point: center,
            box: rect,
            target,
            data,
        });
    }
    startSection(title) {
        const startMs = this.nowMs();
        const seg = {
            title,
            status: "running",
            startMs,
            endMs: startMs,
            durationMs: 0,
        };
        this.sections.push(seg);
        this.activeSection = seg;
    }
    endSection(status, durationMs) {
        if (!this.activeSection)
            return;
        const endMs = this.nowMs();
        this.activeSection.status = status;
        this.activeSection.endMs = Math.max(this.activeSection.startMs, endMs);
        this.activeSection.durationMs =
            durationMs ?? this.activeSection.endMs - this.activeSection.startMs;
        this.activeSection = null;
    }
    setVideoInfo(info) {
        this.videoInfo = {
            ...info,
            durationMs: Math.max(0, Math.round(info.durationMs)),
            rawVideoDurationMs: info.rawVideoDurationMs !== undefined
                ? Math.max(0, Math.round(info.rawVideoDurationMs))
                : undefined,
        };
    }
    buildManifest() {
        const sortedEvents = [...this.events].sort((a, b) => a.startMs - b.startMs || a.id - b.id);
        const lastEventEndMs = sortedEvents.reduce((max, ev) => Math.max(max, ev.endMs), 0);
        const totalDurationMs = this.videoInfo.durationMs > 0
            ? this.videoInfo.durationMs
            : Math.max(lastEventEndMs, this.started ? this.nowMs() : 0);
        const introEvent = sortedEvents.find((e) => e.kind === "splash_intro");
        const outroEvent = [...sortedEvents]
            .reverse()
            .find((e) => e.kind === "splash_outro");
        const introSplash = introEvent
            ? {
                startMs: introEvent.startMs,
                endMs: introEvent.endMs,
                durationMs: introEvent.durationMs,
                label: introEvent.label,
            }
            : null;
        const outroSplash = outroEvent
            ? {
                startMs: outroEvent.startMs,
                endMs: outroEvent.endMs,
                durationMs: outroEvent.durationMs,
                label: outroEvent.label,
            }
            : null;
        const gameplayStartMs = introSplash ? introSplash.endMs : 0;
        const gameplayEndMs = outroSplash ? outroSplash.startMs : totalDurationMs;
        const gameplay = gameplayEndMs >= gameplayStartMs
            ? {
                startMs: gameplayStartMs,
                endMs: gameplayEndMs,
                durationMs: gameplayEndMs - gameplayStartMs,
                label: "gameplay",
            }
            : null;
        return {
            schemaVersion: 1,
            slug: this.slug,
            title: this.title,
            projectName: this.projectName,
            generatedAt: new Date().toISOString(),
            clockOriginEpochMs: this.startEpochMs,
            viewport: { ...this.viewport },
            video: {
                ...this.videoInfo,
                durationMs: totalDurationMs,
            },
            segments: {
                introSplash,
                gameplay,
                outroSplash,
                sections: this.sections,
            },
            events: sortedEvents,
        };
    }
    write(outputDir, filename = "timeline.json") {
        mkdirSync(outputDir, { recursive: true });
        const outPath = path.join(outputDir, filename);
        const manifest = this.buildManifest();
        writeFileSync(outPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
        return outPath;
    }
}
/**
 * Extracts lightweight descriptive metadata from a Playwright locator so
 * post-processing scripts can identify which UI element was interacted with.
 */
export async function describeLocator(locator, selector) {
    try {
        const info = await locator.evaluate((el) => {
            const htmlEl = el;
            const rawText = (htmlEl.innerText || htmlEl.textContent || "")
                .replace(/\s+/g, " ")
                .trim();
            return {
                tag: el.tagName ? el.tagName.toLowerCase() : undefined,
                id: el.id || undefined,
                className: typeof el.className === "string" && el.className.trim()
                    ? el.className.trim().slice(0, 80)
                    : undefined,
                role: el.getAttribute("role") || undefined,
                ariaLabel: el.getAttribute("aria-label") || undefined,
                text: rawText ? rawText.slice(0, 80) : undefined,
            };
        }, undefined);
        return {
            ...info,
            ...(selector ? { selector } : {}),
        };
    }
    catch {
        return selector ? { selector } : {};
    }
}
// Active timeline registry so uiMotion / splash / report helpers automatically
// log events without requiring callers to thread `timeline` through every call.
const pageTimelines = new WeakMap();
let activeEpisodeTimeline = null;
export function setActiveTimeline(timeline) {
    activeEpisodeTimeline = timeline;
}
export function bindPageTimeline(page, timeline) {
    pageTimelines.set(page, timeline);
}
export function getTimelineForPage(page) {
    if (page) {
        const bound = pageTimelines.get(page);
        if (bound)
            return bound;
    }
    return activeEpisodeTimeline;
}
//# sourceMappingURL=timeline.js.map