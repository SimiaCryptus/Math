import { existsSync } from "node:fs";
const SWIFTSHADER_ARGS = [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
];
export function createPlaywrightConfig(options) {
    const hasSystemChrome = existsSync("/opt/google/chrome/chrome");
    const recordVideo = process.env.DEMO_VIDEO !== "0";
    const viewport = options?.viewport ?? { width: 1440, height: 1000 };
    const args = [
        ...(options?.webgl ? SWIFTSHADER_ARGS : []),
        ...(options?.launchArgs ?? []),
    ];
    return {
        testDir: options?.testDir ?? ".",
        testMatch: options?.testMatch ?? /.*\.spec\.ts$/,
        timeout: options?.timeout ?? 300_000,
        expect: {
            timeout: options?.expectTimeout ?? 30_000,
        },
        use: {
            channel: !process.env.CI && hasSystemChrome ? "chrome" : undefined,
            viewport,
            ...(args.length > 0 ? { launchOptions: { args } } : {}),
            video: recordVideo ? { mode: "on", size: viewport } : "off",
            trace: "retain-on-failure",
        },
        workers: 1,
    };
}
//# sourceMappingURL=playwrightConfig.js.map