import type { DemoPage as Page } from "./playwrightTypes.js";
export interface ConfigSnapshot {
    recipeId?: string;
    label?: string;
    experimentSlug?: string;
    /** Relative or absolute URL opening the experiment at this configuration. */
    url: string;
    /** Relative or absolute URL opening the experiment with autoplay=1 (and optional warmup). */
    autoplayUrl?: string;
    /** Non-default parameter values active in this configuration. */
    paramsDiff?: Record<string, unknown>;
    /** Full cognotik-math-config/v1 envelope JSON. */
    envelope?: Record<string, unknown>;
}
export interface RecipeEntry {
    id: string;
    phenomenonId?: string;
    title: string;
    regime?: string;
    envelope: Record<string, unknown>;
    launchFlags?: {
        autoplay?: boolean;
        warmup?: number;
        hud?: "full" | "min" | "hidden";
        seed?: string | number;
    };
    url?: string;
    metrics?: Record<string, unknown>;
    summary?: string;
}
export interface RecipeCatalog {
    $schema: "cognotik-math-recipes/v1";
    experiment: string;
    recipes: RecipeEntry[];
}
export interface CaptureConfigOptions {
    /** Base relative href to the live experiment HTML (e.g. "../../../index.html"). */
    experimentHref?: string;
    recipeId?: string;
    label?: string;
    autoplay?: boolean;
    warmup?: number;
    hud?: "full" | "min" | "hidden";
    includeCamera?: boolean;
    /** Explicit override URL (skips auto-extraction if provided). */
    configUrl?: string;
    /** Explicit override non-default parameters. */
    paramsDiff?: Record<string, unknown>;
    /** Explicit override envelope. */
    envelope?: Record<string, unknown>;
}
/**
 * Load a curated docs/education/recipes.json catalog if present.
 */
export declare function loadRecipeCatalog(recipesPath: string): RecipeCatalog | null;
/**
 * Find a recipe by id in a loaded catalog.
 */
export declare function findRecipe(catalog: RecipeCatalog | null | undefined, recipeId: string): RecipeEntry | undefined;
/**
 * Extract the active experiment configuration from a live Playwright page
 * using `window.__experimentConfig` / `window.ExperimentConfig` (with fallback
 * to the page's current query/hash).
 */
export declare function capturePageConfig(page: Page, options?: CaptureConfigOptions): Promise<ConfigSnapshot | null>;
/**
 * Format a parameter value compactly for HTML badge pills.
 */
export declare function formatParamValue(val: unknown): string;
//# sourceMappingURL=mathConfig.d.ts.map