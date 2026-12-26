import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { DemoReport, DemoTimeline, buildSeriesIndex, buildSrt, buildVtt, computeTtsCacheKey, createPlaywrightConfig, startStaticServer, } from "../index.js";
describe("@cognotik/e2e-demo-kit", () => {
    it("preserves legacy v:1 TTS cache key format when no extra voice overrides are set", () => {
        const legacyPayload = JSON.stringify({
            v: 1,
            provider: "elevenlabs",
            voice: "abc123",
            model: "eleven_multilingual_v2",
            text: "Hello world",
        });
        const expected = createHash("sha256")
            .update(legacyPayload)
            .digest("hex")
            .slice(0, 20);
        const actual = computeTtsCacheKey({
            provider: "elevenlabs",
            voice: "abc123",
            model: "eleven_multilingual_v2",
            text: "Hello world",
        });
        assert.equal(actual, expected);
        const withSpeed = computeTtsCacheKey({
            provider: "elevenlabs",
            voice: "abc123",
            model: "eleven_multilingual_v2",
            text: "Hello world",
            speed: 1.15,
        });
        assert.notEqual(withSpeed, expected);
    });
    it("formats SRT and WebVTT subtitles accurately", () => {
        const cues = [
            {
                index: 1,
                text: "Welcome to the demo.",
                audioPath: "/tmp/a.wav",
                startMs: 500,
                durationMs: 2250,
                endMs: 2750,
            },
        ];
        const srt = buildSrt(cues);
        assert.match(srt, /00:00:00,500 --> 00:00:02,750/);
        assert.match(srt, /Welcome to the demo\./);
        const vtt = buildVtt(cues);
        assert.ok(vtt.startsWith("WEBVTT\n\n"));
        assert.match(vtt, /00:00:00\.500 --> 00:00:02\.750/);
    });
    it("writes DemoReport HTML + episode.json and syncs demo.css & themes.css", () => {
        const tmp = mkdtempSync(path.join(os.tmpdir(), "demo-kit-report-"));
        try {
            const tokensPath = path.join(tmp, "tokens.css");
            writeFileSync(tokensPath, ":root { --color-canvas: #111; }\n", "utf8");
            const demoRoot = path.join(tmp, "demo");
            const epDir = path.join(demoRoot, "series", "01-intro");
            const report = new DemoReport({
                demoDir: epDir,
                demoRoot,
                slug: "01-intro",
                title: "Episode 1 — Intro",
                projectName: "Test Game",
                tokensCssPath: tokensPath,
            });
            report.init();
            report.setTheme("midnight");
            report.startSection("Intro section");
            report.log("Testing `inline code` formatting.");
            report.logCommand("npm run test", "ok");
            report.endSection("passed", 1234);
            report.setVideo({
                videoRelPath: "video.mp4",
                srtRelPath: "video.srt",
                vttRelPath: "video.vtt",
                ttsProvider: "elevenlabs",
                ttsVoice: "voice-1",
                ttsModel: "eleven_multilingual_v2",
                durationSec: 12.5,
                cueCount: 3,
            });
            const htmlPath = report.write();
            assert.ok(existsSync(htmlPath));
            assert.ok(existsSync(path.join(demoRoot, "demo.css")));
            assert.ok(existsSync(path.join(demoRoot, "themes.css")));
            assert.ok(existsSync(report.manifestPath));
            const html = readFileSync(htmlPath, "utf8");
            assert.match(html, /Episode 1 — Intro/);
            assert.match(html, /<code>inline code<\/code>/);
            assert.match(html, /meta name="demo-duration" content="12\.5s"/);
            const manifest = JSON.parse(readFileSync(report.manifestPath, "utf8"));
            assert.equal(manifest.schemaVersion, 1);
            assert.equal(manifest.slug, "01-intro");
            assert.equal(manifest.stats.sectionsPassed, 1);
            assert.equal(manifest.video?.durationSec, 12.5);
        }
        finally {
            rmSync(tmp, { recursive: true, force: true });
        }
    });
    it("builds series index HTML + series.json from both episode.json and legacy HTML", () => {
        const tmp = mkdtempSync(path.join(os.tmpdir(), "demo-kit-series-"));
        try {
            const demoRoot = path.join(tmp, "demo");
            const seriesDir = path.join(demoRoot, "series");
            // Episode 1: modern episode.json
            const ep1 = path.join(seriesDir, "01-modern");
            mkdirSync(ep1, { recursive: true });
            writeFileSync(path.join(ep1, "index.html"), "<title>Ep 1</title>");
            writeFileSync(path.join(ep1, "video.mp4"), "fake-mp4");
            writeFileSync(path.join(ep1, "episode.json"), JSON.stringify({
                schemaVersion: 1,
                slug: "01-modern",
                title: "Episode 1 — Modern",
                projectName: "Test Game",
                generatedAt: new Date().toISOString(),
                stats: { sectionsTotal: 1, sectionsPassed: 1, sectionsFailed: 0, screenshots: 2 },
                video: {
                    videoRelPath: "video.mp4",
                    srtRelPath: "video.srt",
                    vttRelPath: "video.vtt",
                    ttsProvider: "elevenlabs",
                    durationSec: 42.3,
                    cueCount: 7,
                },
                sections: [],
            }));
            // Episode 2: legacy HTML only
            const ep2 = path.join(seriesDir, "02-legacy");
            mkdirSync(ep2, { recursive: true });
            writeFileSync(path.join(ep2, "index.html"), '<html><head><title>Episode 2 — Legacy</title><meta name="demo-duration" content="19.0s" /><meta name="demo-tts-provider" content="edge-tts" /></head></html>');
            const indexPath = buildSeriesIndex({
                projectName: "Test Game",
                demoRoot,
                defaultTheme: "midnight",
            });
            assert.ok(existsSync(indexPath));
            const html = readFileSync(indexPath, "utf8");
            assert.match(html, /Episode 1 — Modern/);
            assert.match(html, /Episode 2 — Legacy/);
            assert.match(html, /42\.3s/);
            assert.match(html, /19\.0s/);
            const seriesManifest = JSON.parse(readFileSync(path.join(seriesDir, "series.json"), "utf8"));
            assert.equal(seriesManifest.episodes.length, 2);
            assert.equal(seriesManifest.episodes[0].hasManifest, true);
            assert.equal(seriesManifest.episodes[1].hasManifest, false);
            assert.equal(seriesManifest.episodes[1].provider, "edge-tts");
        }
        finally {
            rmSync(tmp, { recursive: true, force: true });
        }
    });
    it("serves static files with vendor mounts and HTML rewrites", async () => {
        const tmp = mkdtempSync(path.join(os.tmpdir(), "demo-kit-server-"));
        const vendorDir = path.join(tmp, "vendor");
        const appDir = path.join(tmp, "app");
        mkdirSync(vendorDir, { recursive: true });
        mkdirSync(appDir, { recursive: true });
        writeFileSync(path.join(appDir, "index.html"), '<script src="https://cdn.example.com/lib/mod.js"></script>', "utf8");
        writeFileSync(path.join(vendorDir, "mod.js"), "export const ok = 1;", "utf8");
        const server = await startStaticServer({
            rootDir: appDir,
            vendorMounts: [{ urlPrefix: "/__vendor/lib/", dir: vendorDir }],
            htmlRewrites: [
                { from: "https://cdn.example.com/lib/", to: "/__vendor/lib/" },
            ],
        });
        try {
            const indexRes = await fetch(server.url);
            assert.equal(indexRes.status, 200);
            const html = await indexRes.text();
            assert.match(html, /\/__vendor\/lib\/mod\.js/);
            const modRes = await fetch(`${server.url}__vendor/lib/mod.js`);
            assert.equal(modRes.status, 200);
            assert.match(await modRes.text(), /export const ok = 1;/);
            const missingRes = await fetch(`${server.url}does-not-exist.txt`);
            assert.equal(missingRes.status, 404);
        }
        finally {
            await server.stop();
            rmSync(tmp, { recursive: true, force: true });
        }
    });
    it("builds Playwright config with optional WebGL SwiftShader flags", () => {
        const plain = createPlaywrightConfig();
        assert.equal(plain.workers, 1);
        assert.equal(plain.use?.launchOptions, undefined);
        const webgl = createPlaywrightConfig({ webgl: true });
        assert.ok(webgl.use?.launchOptions?.args?.includes("--use-angle=swiftshader"));
    });
    it("emits timeline.json with intro/gameplay/outro cut segments and normalized element positions", () => {
        const tmp = mkdtempSync(path.join(os.tmpdir(), "demo-kit-timeline-"));
        try {
            const timeline = new DemoTimeline({
                slug: "01-intro",
                title: "Episode 1 — Intro",
                projectName: "Test Game",
                viewport: { width: 1440, height: 1000 },
            });
            timeline.start(1000);
            timeline.recordEvent({
                kind: "splash_intro",
                label: "Episode 1",
                startMs: 0,
                endMs: 2400,
                box: timeline.toRect({ x: 160, y: 200, width: 1120, height: 600 }),
            });
            timeline.recordEvent({
                kind: "click",
                label: "btn-primary",
                startMs: 3200,
                endMs: 3550,
                point: timeline.toPoint(720, 500),
                box: timeline.toRect({ x: 640, y: 475, width: 160, height: 50 }),
                target: { tag: "button", id: "btn-primary", text: "Play" },
            });
            timeline.recordEvent({
                kind: "splash_outro",
                label: "Explore Test Game",
                startMs: 12000,
                endMs: 15800,
            });
            timeline.setVideoInfo({
                videoRelPath: "video.mp4",
                srtRelPath: "video.srt",
                vttRelPath: "video.vtt",
                durationMs: 16000,
                rawVideoDurationMs: 15500,
            });
            const outPath = timeline.write(tmp);
            assert.ok(existsSync(outPath));
            const parsed = JSON.parse(readFileSync(outPath, "utf8"));
            assert.equal(parsed.schemaVersion, 1);
            assert.deepEqual(parsed.viewport, { width: 1440, height: 1000 });
            assert.equal(parsed.video.durationMs, 16000);
            assert.equal(parsed.video.rawVideoDurationMs, 15500);
            // Cut segments cleanly isolate intro poster, gameplay, and outro poster
            assert.deepEqual(parsed.segments.introSplash, {
                startMs: 0,
                endMs: 2400,
                durationMs: 2400,
                label: "Episode 1",
            });
            assert.deepEqual(parsed.segments.gameplay, {
                startMs: 2400,
                endMs: 12000,
                durationMs: 9600,
                label: "gameplay",
            });
            assert.deepEqual(parsed.segments.outroSplash, {
                startMs: 12000,
                endMs: 15800,
                durationMs: 3800,
                label: "Explore Test Game",
            });
            const clickEv = parsed.events.find((e) => e.kind === "click");
            assert.ok(clickEv);
            assert.equal(clickEv.point?.normX, 0.5);
            assert.equal(clickEv.point?.normY, 0.5);
            assert.equal(clickEv.target?.id, "btn-primary");
        }
        finally {
            rmSync(tmp, { recursive: true, force: true });
        }
    });
    it("captures screenshots as resolution-capped WebP by default and preserves aspect ratio without upscaling", async () => {
        const tmp = mkdtempSync(path.join(os.tmpdir(), "demo-kit-webp-"));
        try {
            const makePng = (w, h) => execFileSync("ffmpeg", [
                "-hide_banner",
                "-loglevel",
                "error",
                "-f",
                "lavfi",
                "-i",
                `color=c=#336699:s=${w}x${h}`,
                "-frames:v",
                "1",
                "-f",
                "image2pipe",
                "-vcodec",
                "png",
                "pipe:1",
            ]);
            const probeDims = (filePath) => {
                const out = execFileSync("ffprobe", [
                    "-v",
                    "error",
                    "-select_streams",
                    "v:0",
                    "-show_entries",
                    "stream=width,height",
                    "-of",
                    "csv=s=x:p=0",
                    filePath,
                ], { encoding: "utf8" }).trim();
                const [w, h] = out.split("x").map((n) => Number.parseInt(n, 10));
                return [w, h];
            };
            const bigPng = makePng(1600, 900);
            const smallPng = makePng(640, 360);
            const buffers = [bigPng, smallPng];
            let call = 0;
            const fakePage = {
                mouse: {},
                keyboard: {},
                locator: () => ({}),
                waitForTimeout: async () => { },
                setContent: async () => { },
                screenshot: async () => buffers[call++],
                addInitScript: async () => { },
                evaluate: async () => undefined,
                video: () => null,
            };
            const demoRoot = path.join(tmp, "demo");
            const epDir = path.join(demoRoot, "series", "01-webp");
            const report = new DemoReport({
                demoDir: epDir,
                demoRoot,
                slug: "01-webp",
                title: "WebP Capture Test",
                projectName: "Test Game",
            });
            report.init();
            report.startSection("Shots");
            const firstPath = await report.capture(fakePage, "wide-board", "Wide board");
            const secondPath = await report.capture(fakePage, "small-board", "Small board");
            report.endSection("passed", 100);
            const htmlPath = report.write();
            assert.ok(firstPath.endsWith("01-wide-board.webp"));
            assert.ok(secondPath.endsWith("02-small-board.webp"));
            assert.deepEqual(probeDims(firstPath), [1280, 720]);
            assert.deepEqual(probeDims(secondPath), [640, 360]);
            const html = readFileSync(htmlPath, "utf8");
            assert.match(html, /screenshots\/01-wide-board\.webp/);
            assert.match(html, /screenshots\/02-small-board\.webp/);
            const manifest = JSON.parse(readFileSync(report.manifestPath, "utf8"));
            assert.equal(manifest.sections[0]?.entries[0]?.imageRelPath, "screenshots/01-wide-board.webp");
        }
        finally {
            rmSync(tmp, { recursive: true, force: true });
        }
    });
});
//# sourceMappingURL=kit.test.js.map