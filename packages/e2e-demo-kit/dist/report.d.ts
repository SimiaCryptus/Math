import type { DemoPage as Page } from "./playwrightTypes.js";
import { type DemoTimeline } from "./timeline.js";
import { type CaptureConfigOptions, type ConfigSnapshot } from "./mathConfig.js";
export interface ReportEntry {
    kind: "note" | "narration" | "command" | "screenshot" | "config";
    text: string;
    output?: string;
    imageRelPath?: string;
    alt?: string;
    config?: ConfigSnapshot;
}
export interface ReportSection {
    title: string;
    status: "passed" | "failed" | "running";
    durationMs?: number;
    entries: ReportEntry[];
}
export interface VideoMetadata {
    videoRelPath: string;
    srtRelPath: string;
    vttRelPath: string;
    ttsProvider: string;
    ttsVoice?: string;
    ttsModel?: string;
    durationSec: number;
    cueCount: number;
}
export interface EpisodeManifest {
    schemaVersion: 1;
    slug: string;
    title: string;
    projectName: string;
    generatedAt: string;
    theme?: string;
    stats: {
        sectionsTotal: number;
        sectionsPassed: number;
        sectionsFailed: number;
        screenshots: number;
    };
    video: VideoMetadata | null;
    timelineRelPath?: string;
    sections: ReportSection[];
}
export interface DemoReportOptions {
    /** Output directory for this report (e.g. `demo/` or `demo/series/01-intro`) */
    demoDir: string;
    /** Root `demo/` directory where shared `demo.css`, `themes.css`, and `theme.js` live */
    demoRoot?: string;
    /** Optional episode slug (defaults to basename of `demoDir`) */
    slug?: string;
    /** Page `<title>` and `<h1>` */
    title: string;
    /** Project name shown in the footer */
    projectName?: string;
    /** Label shown above logged commands (default: "Executed command:") */
    commandLabel?: string;
    /** Optional path to the app's tokens.css to sync into `<demoRoot>/themes.css` */
    tokensCssPath?: string;
    /** If true, do not overwrite an existing `<demoRoot>/demo.css` with the package default. */
    preserveDemoCss?: boolean;
    /** Optional episode timeline for recording screenshot timestamps & emitting timeline.json links. */
    timeline?: DemoTimeline;
    /** Output image format for captured screenshots (default: "webp", overridable via DEMO_SCREENSHOT_FORMAT). */
    screenshotFormat?: "webp" | "png";
    /** Maximum width in pixels for WebP screenshots; preserves aspect ratio without upscaling (default: 1280, overridable via DEMO_SCREENSHOT_MAX_WIDTH; 0 disables resizing). */
    screenshotMaxWidth?: number;
    /** WebP encoding quality 0-100 (default: 82, overridable via DEMO_SCREENSHOT_QUALITY). */
    screenshotQuality?: number;
    /** Relative link from this report to the live experiment HTML (e.g. "../../../index.html"). */
    experimentHref?: string;
    /** Relative link from this report to the companion overview page (e.g. "../../../../../companion/magnet-lattice/index.html"). */
    companionHref?: string;
    /** Whether to auto-capture active experiment configuration on every capture() (default: true). */
    autoCaptureConfig?: boolean;
}
export declare const DEFAULT_SCREENSHOT_MAX_WIDTH = 1280;
export declare const DEFAULT_SCREENSHOT_QUALITY = 82;
/**
 * Encode a PNG screenshot buffer to a resolution-capped WebP file using ffmpeg's libwebp encoder.
 * Never upscales images narrower than `maxWidth`.
 */
export declare function encodeScreenshotWebp(pngBuffer: Buffer, outPath: string, options?: {
    maxWidth?: number;
    quality?: number;
}): void;
export declare const SHARED_DEMO_CSS_PATH: string;
export declare function syncDemoThemesCss(demoRoot: string, tokensCssPath?: string): void;
export declare function syncDemoCss(demoRoot: string, options?: {
    preserveExisting?: boolean;
}): void;
export declare class DemoReport {
    readonly demoDir: string;
    readonly demoRoot: string;
    readonly slug: string;
    readonly screenshotsDir: string;
    readonly reportPath: string;
    readonly manifestPath: string;
    readonly themesCssHref: string;
    readonly cssHref: string;
    readonly themeJsHref: string;
    readonly title: string;
    readonly projectName: string;
    readonly commandLabel: string;
    readonly tokensCssPath?: string;
    readonly preserveDemoCss: boolean;
    readonly screenshotFormat: "webp" | "png";
    readonly screenshotMaxWidth: number;
    readonly screenshotQuality: number;
    readonly experimentHref?: string;
    readonly companionHref?: string;
    readonly autoCaptureConfig: boolean;
    private sections;
    private activeSection;
    private screenshotIndex;
    private video;
    private theme;
    private timelineRelPath;
    private timeline;
    constructor(options: DemoReportOptions);
    init(): void;
    setTheme(theme?: string): void;
    setVideo(video: VideoMetadata): void;
    setTimeline(timeline: DemoTimeline | null): void;
    setTimelineFile(relPath?: string): void;
    startSection(title: string, intro?: string): ReportSection;
    endSection(statusOrTitle: "passed" | "failed" | string, durationOrPassed?: number | boolean): void;
    log(text: string): void;
    logNarration(text: string): void;
    logConfig(label: string, config: ConfigSnapshot): void;
    logCommand(command: string, output?: string): void;
    capture(page: Page, slug: string, narrative: string, options?: {
        fullPage?: boolean;
        captureConfig?: boolean;
    } & CaptureConfigOptions): Promise<string>;
    write(): string;
}
//# sourceMappingURL=report.d.ts.map