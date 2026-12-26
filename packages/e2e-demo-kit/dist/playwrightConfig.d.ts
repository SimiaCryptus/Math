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
    viewport?: {
        width: number;
        height: number;
    };
    /** Extra Chromium launch arguments */
    launchArgs?: string[];
}
export declare function createPlaywrightConfig(options?: DemoPlaywrightConfigOptions): DemoPlaywrightConfig;
//# sourceMappingURL=playwrightConfig.d.ts.map