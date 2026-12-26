/**
 * Version-agnostic structural interfaces compatible with `@playwright/test`.
 * Using structural types prevents TypeScript nominal/private-field conflicts
 * when multiple game submodules install slightly different Playwright versions.
 */
export interface DemoMouse {
    move(x: number, y: number, options?: {
        steps?: number;
    }): Promise<void>;
    click(x: number, y: number, options?: {
        button?: "left" | "right" | "middle";
    }): Promise<void>;
    down(): Promise<void>;
    up(): Promise<void>;
}
export interface DemoKeyboard {
    press(key: string): Promise<void>;
}
export interface DemoVideo {
    path(): Promise<string>;
}
export interface DemoLocator {
    scrollIntoViewIfNeeded(): Promise<void>;
    boundingBox(): Promise<{
        x: number;
        y: number;
        width: number;
        height: number;
    } | null>;
    click(): Promise<void>;
    fill(value: string): Promise<void>;
    pressSequentially(text: string, options?: {
        delay?: number;
    }): Promise<void>;
    selectOption(values: string): Promise<string[]>;
    evaluate<R, Arg>(fn: (el: any, arg: Arg) => R | Promise<R>, arg: Arg): Promise<R>;
}
export interface DemoPage {
    readonly mouse: DemoMouse;
    readonly keyboard: DemoKeyboard;
    locator(selector: string): DemoLocator;
    waitForTimeout(timeout: number): Promise<void>;
    setContent(html: string, options?: {
        waitUntil?: "load" | "domcontentloaded" | "networkidle" | "commit";
    }): Promise<void>;
    screenshot(options?: {
        path?: string;
        fullPage?: boolean;
    }): Promise<Buffer>;
    addInitScript(fn: () => void): Promise<void>;
    evaluate<R>(fn: () => R | Promise<R>): Promise<R>;
    evaluate<R, Arg>(fn: (arg: Arg) => R | Promise<R>, arg: Arg): Promise<R>;
    video(): DemoVideo | null;
}
export interface DemoTestInfo {
    readonly title: string;
    readonly status?: string;
    readonly duration: number;
}
export interface DemoTestRunner<TPage extends DemoPage = DemoPage> {
    (title: string, body: (args: {
        page: TPage;
    }, testInfo: DemoTestInfo) => Promise<void>): void;
    beforeAll(hook: () => Promise<void> | void): void;
    beforeEach(hook: (args: {
        page: TPage;
    }, testInfo: DemoTestInfo) => Promise<void> | void): void;
    afterEach(hook: (args: {
        page: TPage;
    }, testInfo: DemoTestInfo) => Promise<void> | void): void;
    afterAll(hook: () => Promise<void> | void): void;
}
export interface DemoPlaywrightConfig {
    testDir: string;
    testMatch: RegExp;
    timeout: number;
    expect: {
        timeout: number;
    };
    use: {
        channel?: string;
        viewport: {
            width: number;
            height: number;
        };
        launchOptions?: {
            args: string[];
        };
        video: "off" | {
            mode: "on";
            size: {
                width: number;
                height: number;
            };
        };
        trace: "retain-on-failure";
    };
    workers: number;
}
//# sourceMappingURL=playwrightTypes.d.ts.map