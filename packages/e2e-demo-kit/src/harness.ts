import path from "node:path";
import type { DemoPage, DemoTestRunner } from "./playwrightTypes.js";
import { DemoNarrator, type NarratorOptions } from "./narrator.js";
import { DemoReport } from "./report.js";
import { buildSeriesIndex } from "./seriesIndex.js";
import {
  startStaticServer,
  type StaticServer,
  type StaticServerOptions,
} from "./server.js";
import {
  createSplashHelpers,
  type IntroSplashOptions,
  type OutroSplashOptions,
} from "./splash.js";
import {
  bindPageTimeline,
  DemoTimeline,
  setActiveTimeline,
} from "./timeline.js";
import { installDemoCursor } from "./uiMotion.js";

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
  showIntroSplash(
    page: DemoPage,
    narrator: DemoNarrator,
    options: IntroSplashOptions,
  ): Promise<void>;
  showOutroSplash(
    page: DemoPage,
    narrator: DemoNarrator,
    options?: OutroSplashOptions,
  ): Promise<void>;
  setupEpisode(options: SetupEpisodeOptions): Promise<EpisodeContext>;
  defineEpisode<TPage extends DemoPage = DemoPage>(
    test: DemoTestRunner<TPage>,
    options: DefineEpisodeOptions,
    body: (ctx: EpisodeContext & { page: TPage }) => Promise<void>,
  ): void;
  buildSeriesIndex(): string;
}

export function createDemoHarness(config: DemoHarnessConfig): DemoHarness {
  const repoRoot = path.resolve(config.repoRoot);
  const DEMO_ROOT = path.resolve(
    config.demoRoot ?? path.join(repoRoot, "demo"),
  );
  const SERIES_DIR = path.resolve(
    config.seriesDir ?? path.join(DEMO_ROOT, "series"),
  );

  const splash = createSplashHelpers({
    brandLabel: config.brandLabel ?? config.projectName,
    repoUrl: config.repoUrl,
    installCmd: config.installCmd,
    tokensCssPath: config.tokensCssPath,
  });

  async function setupEpisode(
    options: SetupEpisodeOptions,
  ): Promise<EpisodeContext> {
    const episodeDir = path.join(SERIES_DIR, options.slug);
    const timeline = new DemoTimeline({
      slug: options.slug,
      title: options.title,
      projectName: config.projectName,
    });
    const demo = new DemoReport({
      demoDir: episodeDir,
      demoRoot: DEMO_ROOT,
      slug: options.slug,
      title: options.title,
      projectName: config.projectName,
      commandLabel: options.commandLabel,
      tokensCssPath: config.tokensCssPath,
      preserveDemoCss: config.preserveDemoCss,
      timeline,
      screenshotFormat: config.screenshotFormat,
      screenshotMaxWidth: config.screenshotMaxWidth,
      screenshotQuality: config.screenshotQuality,
    });
    const narrator = new DemoNarrator({
      ...config.narrator,
      ...options.narrator,
      timeline,
    });

    demo.init();
    setActiveTimeline(timeline);
    // Prerender all TTS clips BEFORE Playwright starts recording video
    await narrator.prerender(options.narrationLines);

    const resolvedTheme =
      options.theme ??
      process.env.DEMO_THEME?.trim() ??
      config.defaultTheme;
    if (resolvedTheme) {
      demo.setTheme(resolvedTheme);
    }

    const server = config.startServer
      ? await config.startServer()
      : await startStaticServer({
          rootDir: repoRoot,
          ...config.server,
        });

    return {
      slug: options.slug,
      title: options.title,
      appUrl: server.url,
      demo,
      narrator,
      timeline,
      paced: narrator.enabled,
      stopAll: async (passed: boolean, rawVideoPath?: string) => {
        try {
          if (passed && narrator.enabled && rawVideoPath) {
            const composed = narrator.composeVideo(
              rawVideoPath,
              demo.demoDir,
              "video",
            );
            demo.setVideo({
              videoRelPath: path.basename(composed.videoPath),
              srtRelPath: path.basename(composed.srtPath),
              vttRelPath: path.basename(composed.vttPath),
              ttsProvider: composed.provider,
              ttsVoice: composed.voice,
              ttsModel: composed.model,
              durationSec: composed.durationSec,
              cueCount: composed.cueCount,
            });
            timeline.setVideoInfo({
              videoRelPath: path.basename(composed.videoPath),
              srtRelPath: path.basename(composed.srtPath),
              vttRelPath: path.basename(composed.vttPath),
              durationMs: Math.round(composed.durationSec * 1000),
              rawVideoDurationMs: composed.rawVideoDurationMs,
            });
          }
        } finally {
          const timelinePath = timeline.write(demo.demoDir, "timeline.json");
          demo.setTimelineFile(path.basename(timelinePath));
          setActiveTimeline(null);
          narrator.cleanup();
          demo.write();
          await server.stop();
        }
      },
    };
  }

  function defineEpisode<TPage extends DemoPage = DemoPage>(
    test: DemoTestRunner<TPage>,
    options: DefineEpisodeOptions,
    body: (ctx: EpisodeContext & { page: TPage }) => Promise<void>,
  ): void {
    let ep: EpisodeContext | undefined;
    let rawVideoPath: string | undefined;
    let passed = false;

    test.beforeAll(async () => {
      ep = await setupEpisode(options);
    });

    test.beforeEach(({}, testInfo) => {
      ep?.demo.startSection(testInfo.title);
    });

    test.afterEach(async ({ page }, testInfo) => {
      const video = page.video();
      if (video) {
        rawVideoPath = await video.path();
      }
      passed = testInfo.status === "passed";
      ep?.demo.endSection(passed ? "passed" : "failed", testInfo.duration);
    });

    test.afterAll(async () => {
      await ep?.stopAll(passed, rawVideoPath);
    });

    test(options.testTitle ?? options.title, async ({ page }) => {
      if (!ep) throw new Error("Episode context not initialized");
      bindPageTimeline(page, ep.timeline);
      if (options.autoStartNarrator !== false) {
        ep.narrator.start();
      }
      if (options.autoCursor !== false) {
        await installDemoCursor(page, ep.paced);
      }
      await body({ ...ep, page });
    });
  }

  return {
    config,
    DEMO_ROOT,
    SERIES_DIR,
    showIntroSplash: splash.showIntroSplash,
    showOutroSplash: splash.showOutroSplash,
    setupEpisode,
    defineEpisode,
    buildSeriesIndex: () =>
      buildSeriesIndex({
        projectName: config.projectName,
        demoRoot: DEMO_ROOT,
        seriesDir: SERIES_DIR,
        tokensCssPath: config.tokensCssPath,
        defaultTheme: config.defaultTheme,
        preserveDemoCss: config.preserveDemoCss,
      }),
  };
}
