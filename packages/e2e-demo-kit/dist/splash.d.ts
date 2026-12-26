import type { DemoPage as Page } from "./playwrightTypes.js";
import type { DemoNarrator } from "./narrator.js";
export interface SplashBranding {
    /** Eyebrow label shown on intro cards, e.g. "MyProject · Studio" */
    brandLabel: string;
    /** Repository or homepage URL shown on outro cards (and encoded in QR) */
    repoUrl: string;
    /** Optional install / launch command shown on outro cards */
    installCmd?: string;
    /** Optional path to a tokens.css file providing --color-* CSS variables */
    tokensCssPath?: string;
}
export declare function loadTokensCss(tokensCssPath?: string): string;
export declare function resolveEnvTheme(): string | undefined;
export declare function readLivePageTheme(page: Page): Promise<string | undefined>;
export declare function generateQrSvg(url: string): string;
export interface IntroSplashOptions {
    badge?: string;
    title: string;
    subtitle: string;
    commands?: string[];
    theme?: string;
    durationMs?: number;
}
export interface OutroSplashOptions {
    heading?: string;
    subtitle?: string;
    repoUrl?: string;
    installCmd?: string;
    theme?: string;
    durationMs?: number;
}
export interface SplashHelpers {
    showIntroSplash(page: Page, narrator: DemoNarrator, options: IntroSplashOptions): Promise<void>;
    showOutroSplash(page: Page, narrator: DemoNarrator, options?: OutroSplashOptions): Promise<void>;
}
export declare function createSplashHelpers(branding: SplashBranding): SplashHelpers;
//# sourceMappingURL=splash.d.ts.map