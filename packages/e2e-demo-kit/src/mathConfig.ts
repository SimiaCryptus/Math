import { existsSync, readFileSync } from "node:fs";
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
export function loadRecipeCatalog(recipesPath: string): RecipeCatalog | null {
  if (!existsSync(recipesPath)) return null;
  const raw = readFileSync(recipesPath, "utf8");
  const parsed = JSON.parse(raw) as RecipeCatalog;
  if (!parsed || !Array.isArray(parsed.recipes)) return null;
  return parsed;
}

/**
 * Find a recipe by id in a loaded catalog.
 */
export function findRecipe(
  catalog: RecipeCatalog | null | undefined,
  recipeId: string,
): RecipeEntry | undefined {
  return catalog?.recipes.find((r) => r.id === recipeId);
}

/**
 * Extract the active experiment configuration from a live Playwright page
 * using `window.__experimentConfig` / `window.ExperimentConfig` (with fallback
 * to the page's current query/hash).
 */
export async function capturePageConfig(
  page: Page,
  options: CaptureConfigOptions = {},
): Promise<ConfigSnapshot | null> {
  const baseHref = options.experimentHref ?? "../../../index.html";

  if (options.configUrl) {
    return {
      recipeId: options.recipeId,
      label: options.label,
      url: options.configUrl,
      autoplayUrl: appendAutoplayFlag(options.configUrl, options.warmup),
      paramsDiff: options.paramsDiff,
      envelope: options.envelope,
    };
  }

  const evalFn = async (opts: {
    warmup?: number;
    hud?: string;
    includeCamera?: boolean;
  }) => {
    const w = window as unknown as {
      __experimentConfig?: {
        slug?: string;
        getDiff?: (o?: { includeCamera?: boolean }) => Record<string, unknown>;
        toEnvelope?: (o?: {
          diffOnly?: boolean;
          includeCamera?: boolean;
        }) => Record<string, unknown>;
        buildShareSuffix?: (o?: Record<string, unknown>) => Promise<string>;
        buildShareUrl?: (o?: Record<string, unknown>) => Promise<string>;
      };
      ExperimentConfig?: {
        slug?: string;
        getDiff?: (o?: { includeCamera?: boolean }) => Record<string, unknown>;
        toEnvelope?: (o?: {
          diffOnly?: boolean;
          includeCamera?: boolean;
        }) => Record<string, unknown>;
        buildShareSuffix?: (o?: Record<string, unknown>) => Promise<string>;
        buildShareUrl?: (o?: Record<string, unknown>) => Promise<string>;
      };
    };

    const cfg = w.__experimentConfig ?? w.ExperimentConfig;
    const extractSuffix = (full: string): string => {
      const q = full.indexOf("?");
      const h = full.indexOf("#");
      const cut = q !== -1 ? q : h;
      return cut === -1 ? "" : full.slice(cut);
    };

    if (cfg) {
      let suffix = "";
      let autoplaySuffix = "";
      const baseOpts = {
        autoplay: false,
        warmup: opts.warmup,
        hud: opts.hud,
        includeCamera: Boolean(opts.includeCamera),
      };
      const autoOpts = {
        autoplay: true,
        warmup: opts.warmup,
        hud: opts.hud,
        includeCamera: Boolean(opts.includeCamera),
      };
      if (typeof cfg.buildShareSuffix === "function") {
        suffix = await cfg.buildShareSuffix(baseOpts);
        autoplaySuffix = await cfg.buildShareSuffix(autoOpts);
      } else if (typeof cfg.buildShareUrl === "function") {
        suffix = extractSuffix(await cfg.buildShareUrl(baseOpts));
        autoplaySuffix = extractSuffix(await cfg.buildShareUrl(autoOpts));
      } else {
        suffix = `${window.location.search}${window.location.hash}`;
        autoplaySuffix = suffix;
      }

      const envelope =
        typeof cfg.toEnvelope === "function"
          ? cfg.toEnvelope({
              diffOnly: true,
              includeCamera: Boolean(opts.includeCamera),
            })
          : undefined;
      const paramsDiff =
        typeof cfg.getDiff === "function"
          ? cfg.getDiff({ includeCamera: Boolean(opts.includeCamera) })
          : envelope &&
              typeof envelope.params === "object" &&
              envelope.params !== null
            ? (envelope.params as Record<string, unknown>)
            : undefined;

      return {
        experimentSlug: cfg.slug,
        suffix,
        autoplaySuffix,
        paramsDiff,
        envelope,
      };
    }

    const fallbackSuffix = `${window.location.search}${window.location.hash}`;
    return {
      experimentSlug: undefined,
      suffix: fallbackSuffix,
      autoplaySuffix: fallbackSuffix,
      paramsDiff: undefined,
      envelope: undefined,
    };
  };

  try {
    const raw = await page.evaluate(evalFn, {
      warmup: options.warmup,
      hud: options.hud,
      includeCamera: options.includeCamera,
    });
    if (!raw) return null;

    const url = joinHref(baseHref, raw.suffix);
    const autoplayUrl = raw.autoplaySuffix
      ? joinHref(baseHref, raw.autoplaySuffix)
      : appendAutoplayFlag(url, options.warmup);

    return {
      recipeId: options.recipeId,
      label: options.label,
      experimentSlug: raw.experimentSlug,
      url,
      autoplayUrl,
      paramsDiff: options.paramsDiff ?? raw.paramsDiff,
      envelope: options.envelope ?? raw.envelope,
    };
  } catch {
    return null;
  }
}

function joinHref(baseHref: string, suffix: string): string {
  if (!suffix) return baseHref;
  if (suffix.startsWith("?") || suffix.startsWith("#")) {
    return `${baseHref}${suffix}`;
  }
  return `${baseHref}#${suffix}`;
}

function appendAutoplayFlag(url: string, warmup?: number): string {
  const hashIdx = url.indexOf("#");
  const beforeHash = hashIdx === -1 ? url : url.slice(0, hashIdx);
  const hash = hashIdx === -1 ? "" : url.slice(hashIdx);
  const qIdx = beforeHash.indexOf("?");
  const pathname = qIdx === -1 ? beforeHash : beforeHash.slice(0, qIdx);
  const sp = new URLSearchParams(qIdx === -1 ? "" : beforeHash.slice(qIdx + 1));
  sp.set("autoplay", "1");
  if (typeof warmup === "number" && warmup > 0) {
    sp.set("warmup", String(Math.round(warmup)));
  }
  const qs = sp.toString();
  return `${pathname}${qs ? `?${qs}` : ""}${hash}`;
}

/**
 * Format a parameter value compactly for HTML badge pills.
 */
export function formatParamValue(val: unknown): string {
  if (val === null || val === undefined) return String(val);
  if (typeof val === "number") {
    if (Number.isInteger(val)) return String(val);
    return Number(val.toPrecision(4)).toString();
  }
  if (typeof val === "boolean") return val ? "on" : "off";
  if (typeof val === "string") {
    return val.length > 24 ? `${val.slice(0, 21)}...` : val;
  }
  if (Array.isArray(val)) return `[${val.length}]`;
  if (typeof val === "object") return `{${Object.keys(val).length} keys}`;
  return String(val);
}
