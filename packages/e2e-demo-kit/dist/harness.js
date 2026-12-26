import path from "node:path";
import { DemoNarrator } from "./narrator.js";
import { DemoReport } from "./report.js";
import { buildSeriesIndex } from "./seriesIndex.js";
import { startStaticServer, } from "./server.js";
import { createSplashHelpers, } from "./splash.js";
import { bindPageTimeline, DemoTimeline, setActiveTimeline, } from "./timeline.js";
import { installDemoCursor } from "./uiMotion.js";
export function createDemoHarness(config) {
    const repoRoot = path.resolve(config.repoRoot);
    const DEMO_ROOT = path.resolve(config.demoRoot ?? path.join(repoRoot, "demo"));
    const SERIES_DIR = path.resolve(config.seriesDir ?? path.join(DEMO_ROOT, "series"));
    const splash = createSplashHelpers({
        brandLabel: config.brandLabel ?? config.projectName,
        repoUrl: config.repoUrl,
        installCmd: config.installCmd,
        tokensCssPath: config.tokensCssPath,
    });
    async function setupEpisode(options) {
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
        const resolvedTheme = options.theme ??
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
            stopAll: async (passed, rawVideoPath) => {
                try {
                    if (passed && narrator.enabled && rawVideoPath) {
                        const composed = narrator.composeVideo(rawVideoPath, demo.demoDir, "video");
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
                }
                finally {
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
    function defineEpisode(test, options, body) {
        let ep;
        let rawVideoPath;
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
            if (!ep)
                throw new Error("Episode context not initialized");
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
        buildSeriesIndex: () => buildSeriesIndex({
            projectName: config.projectName,
            demoRoot: DEMO_ROOT,
            seriesDir: SERIES_DIR,
            tokensCssPath: config.tokensCssPath,
            defaultTheme: config.defaultTheme,
            preserveDemoCss: config.preserveDemoCss,
        }),
    };
}
//# sourceMappingURL=harness.js.map