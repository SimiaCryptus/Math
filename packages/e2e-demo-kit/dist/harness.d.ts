import type { DemoPage, DemoTestRunner } from "./playwrightTypes.js";
import { DemoNarrator, type NarratorOptions } from "./narrator.js";
import { DemoReport } from "./report.js";
import { type StaticServer, type StaticServerOptions } from "./server.js";
import { type IntroSplashOptions, type OutroSplashOptions } from "./splash.js";
import { DemoTimeline } from "./timeline.js";
export interface DemoHarnessConfig {
    /** Human-readable game/project name (used in reports, series index, splash cards) */
    projectName: string;
    /** Absolute path to the game root directory (usually `path.resolve(import.meta.dirname, "../..")`) */
    repoRoot: string;
    /** Optional custom demo output root (defaults to `<repoRoot>/demo`) */
    demoRoot?: string;
    /** Optional custom series output dir (defaults to `<demoRoot>/series`) */
    seriesDir?: string;
    /** Eyebrow label for splash cards (defaults to `projectName`) */
    brandLabel?: string;
    /** Public URL shown on outro splash cards and encoded in the QR code */
    repoUrl: string;
    /** Optional local run/install command shown on outro splash cards */
    installCmd?: string;
    /** Optional path to ThemeCAD tokens.css / themes.css to sync into `<demoRoot>/themes.css` */
    tokensCssPath?: string;
    /** Default report/series theme when DEMO_THEME is not set (e.g. "midnight", "dark") */
    defaultTheme?: string;
    /** If true, do not overwrite an existing `<demoRoot>/demo.css` */
    preserveDemoCss?: boolean;
    /** Optional default narrator/voice options for all episodes in this game */
    narrator?: NarratorOptions;
    /** Optional static server options (vendorMounts, htmlRewrites, mimeTypes, etc.) */
    server?: Omit<StaticServerOptions, "rootDir">;
    /** Optional custom server starter if the game needs a non-static dev server */
    startServer?: () => Promise<StaticServer>;
    /** Output image format for captured screenshots (default: "webp") */
    screenshotFormat?: "webp" | "png";
    /** Maximum width in pixels for WebP screenshots (default: 1280) */
    screenshotMaxWidth?: number;
    /** WebP encoding quality 0-100 (default: 82) */
    screenshotQuality?: number;
}
export interface SetupEpisodeOptions {
    slug: string;
    title: string;
    narrationLines: readonly string[];
    theme?: string;
    narrator?: NarratorOptions;
    commandLabel?: string;
}
export interface EpisodeContext {
    slug: string;
    title: string;
    appUrl: string;
    demo: DemoReport;
    narrator: DemoNarrator;
    timeline: DemoTimeline;
    paced: boolean;
    stopAll: (passed: boolean, rawVideoPath?: string) => Promise<void>;
}
export interface DefineEpisodeOptions extends SetupEpisodeOptions {
    /** Playwright test title (defaults to `title`) */
    testTitle?: string;
    /** Automatically install the visible demo cursor overlay (default: true) */
    autoCursor?: boolean;
    /** Automatically call `narrator.start()` before running the body (default: true) */
    autoStartNarrator?: boolean;
}
export interface DemoHarness {
    readonly config: DemoHarnessConfig;
    readonly DEMO_ROOT: string;
    readonly SERIES_DIR: string;
    showIntroSplash(page: DemoPage, narrator: DemoNarrator, options: IntroSplashOptions): Promise<void>;
    showOutroSplash(page: DemoPage, narrator: DemoNarrator, options?: OutroSplashOptions): Promise<void>;
    setupEpisode(options: SetupEpisodeOptions): Promise<EpisodeContext>;
    defineEpisode<TPage extends DemoPage = DemoPage>(test: DemoTestRunner<TPage>, options: DefineEpisodeOptions, body: (ctx: EpisodeContext & {
        page: TPage;
    }) => Promise<void>): void;
    buildSeriesIndex(): string;
}
export declare function createDemoHarness(config: DemoHarnessConfig): DemoHarness;
//# sourceMappingURL=harness.d.ts.map