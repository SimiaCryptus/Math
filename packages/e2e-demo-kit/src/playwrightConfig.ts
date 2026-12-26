import { existsSync } from "node:fs";
import type { DemoPlaywrightConfig } from "./playwrightTypes.js";

export interface DemoPlaywrightConfigOptions {
  /** Enable software WebGL (SwiftShader) flags for Three.js / WebGL games (default: false) */
  webgl?: boolean;
  /** Test directory (default: ".") */
  testDir?: string;
  /** Test match regex (default: /.*\.spec\.ts$/) */
  testMatch?: RegExp;
  /** Per-test timeout in ms (default: 300000) */
  timeout?: number;
  /** Expect assertion timeout in ms (default: 30000) */
  expectTimeout?: number;
  /** Viewport & recorded video dimensions (default: 1440x1000) */
  viewport?: { width: number; height: number };
  /** Extra Chromium launch arguments */
  launchArgs?: string[];
}

const SWIFTSHADER_ARGS = [
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
  "--ignore-gpu-blocklist",
];

export function createPlaywrightConfig(
  options?: DemoPlaywrightConfigOptions,
): DemoPlaywrightConfig {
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
