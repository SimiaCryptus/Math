import type { DemoLocator as Locator, DemoPage as Page } from "./playwrightTypes.js";
/**
 * Installs a visible pointer cursor and click-ripple overlay in the page
 * (surviving navigations & reloads via addInitScript) so viewers of recorded
 * videos can clearly follow every click, hover, and typing action.
 */
export declare function installDemoCursor(page: Page, enabled: boolean): Promise<void>;
/**
 * Smoothly moves the visible demo cursor to `locator`, triggers a click ripple,
 * clicks the element, and holds briefly so viewers can follow the action.
 */
export declare function demoClick(page: Page, locator: Locator, enabled: boolean, postPauseMs?: number): Promise<void>;
/**
 * Glides to an input, focuses it, and types character-by-character so viewers
 * can read commands and form values as they are entered.
 */
export declare function demoType(page: Page, locator: Locator, text: string, enabled: boolean, postPauseMs?: number): Promise<void>;
/**
 * Glides to a `<select>` element, selects the option, and pauses briefly.
 */
export declare function demoSelect(page: Page, locator: Locator, value: string, enabled: boolean, postPauseMs?: number): Promise<void>;
/**
 * Presses a keyboard key with an optional post-key pause when paced.
 */
export declare function demoPressKey(page: Page, key: string, enabled: boolean, postPauseMs?: number): Promise<void>;
/**
 * Smoothly moves the cursor to a range slider (`<input type="range">`), sets
 * its value, and dispatches `input` and `change` events.
 */
export declare function demoSetRange(page: Page, locator: Locator, value: number | string, enabled: boolean, postPauseMs?: number): Promise<void>;
/**
 * Smoothly glides the visible cursor to viewport coordinates (x, y).
 */
export declare function demoHoverPoint(page: Page, x: number, y: number, enabled: boolean, postPauseMs?: number): Promise<void>;
/**
 * Smoothly glides the visible cursor to viewport coordinates (x, y), shows a
 * click ripple, and clicks.
 */
export declare function demoClickPoint(page: Page, x: number, y: number, enabled: boolean, options?: {
    button?: "left" | "right" | "middle";
    postPauseMs?: number;
}): Promise<void>;
/**
 * Smoothly moves the pointer (and visible demo cursor) to a normalized [x, y]
 * coordinate (0..1) inside a canvas element and clicks.
 */
export declare function demoClickCanvas(page: Page, canvasSelector: string, norm: [number, number], enabled: boolean, postPauseMs?: number): Promise<void>;
/**
 * Drags across a canvas from one normalized [x, y] point to another, moving
 * the visible demo cursor smoothly along the stroke (great for 3D camera orbits
 * and canvas drawing).
 */
export declare function demoDragCanvas(page: Page, canvasSelector: string, fromNorm: [number, number], toNorm: [number, number], enabled: boolean, options?: {
    steps?: number;
    stepDelayMs?: number;
    postPauseMs?: number;
}): Promise<void>;
//# sourceMappingURL=uiMotion.d.ts.map