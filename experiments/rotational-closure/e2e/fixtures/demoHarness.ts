import { createServer, type Server } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import type { AddressInfo } from "node:net";
import path from "node:path";
import type { Locator, Page } from "@playwright/test";
import {
  DemoNarrator,
  DemoReport,
  createSplashHelpers,
  demoClick,
  demoSelect,
  demoType,
  findRecipe,
  installDemoCursor,
  loadRecipeCatalog,
} from "../../../../packages/e2e-demo-kit/dist/index.js";

export { demoClick, demoSelect, demoType, installDemoCursor };

const PROJECT_NAME = "Almost-Group Lab";
const REPO_ROOT = path.resolve(import.meta.dirname, "..", "..");
const MATH_ROOT = path.resolve(REPO_ROOT, "..", "..");
const LOCAL_TFJS_PATH = path.join(MATH_ROOT, "experiments", "mesh", "js", "tf.min.js");
export const DEMO_ROOT = path.join(REPO_ROOT, "demo");
export const SERIES_DIR = path.join(DEMO_ROOT, "series");
export const RECIPES_PATH = path.join(REPO_ROOT, "docs", "education", "recipes.json");

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".wasm": "application/wasm",
  ".txt": "text/plain; charset=utf-8",
};

const splash = createSplashHelpers({
  brandLabel: "Almost-Group Lab",
  repoUrl: "https://math.cognotik.com/rotational-closure/explore/",
  installCmd: "cd Math && npx serve .",
});

export const { showIntroSplash, showOutroSplash } = splash;

export function getRecipeUrl(baseUrl: string, recipeId: string, opts: { autoplay?: boolean; warmup?: number } = {}): string {
  const catalog = loadRecipeCatalog(RECIPES_PATH);
  const recipe = findRecipe(catalog, recipeId);
  if (!recipe) throw new Error(`Recipe not found: ${recipeId}`);
  const hashIdx = recipe.url.indexOf("#");
  const queryIdx = recipe.url.indexOf("?");
  const hash = hashIdx >= 0 ? recipe.url.slice(hashIdx) : "";
  const rawQuery = queryIdx >= 0
    ? recipe.url.slice(queryIdx + 1, hashIdx >= 0 ? hashIdx : undefined)
    : "";
  const sp = new URLSearchParams(rawQuery);
  if (opts.autoplay !== undefined) sp.set("autoplay", opts.autoplay ? "1" : "0");
  if (opts.warmup !== undefined) {
    if (opts.warmup > 0) sp.set("warmup", String(opts.warmup));
    else sp.delete("warmup");
  }
  const q = sp.toString();
  return `${baseUrl}${q ? `?${q}` : ""}${hash}`;
}

interface StaticServer {
  url: string;
  stop: () => Promise<void>;
}

async function startStaticAppServer(): Promise<StaticServer> {
  const server: Server = createServer((req, res) => {
    const rawUrl = req.url ?? "/";
    const pathname = decodeURIComponent(rawUrl.split("?")[0] ?? "/");
    const rel =
      pathname === "/"
        ? "experiments/rotational-closure/index.html"
        : pathname.replace(/^\/+/, "");
    let filePath = path.resolve(MATH_ROOT, rel);

    if (!filePath.startsWith(MATH_ROOT)) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }

    if (existsSync(filePath) && statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, "index.html");
    }

    if (!existsSync(filePath) || !statSync(filePath).isFile()) {
      res.writeHead(404);
      res.end(`Not found: ${pathname}`);
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] ?? "application/octet-stream";
    const body = readFileSync(filePath);
    res.writeHead(200, {
      "Content-Type": contentType,
      "Cache-Control": "no-store",
    });
    res.end(body);
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });

  const addr = server.address() as AddressInfo;
  const url = `http://127.0.0.1:${addr.port}/experiments/rotational-closure/index.html`;

  return {
    url,
    stop: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
      }),
  };
}

/**
 * Route CDN TensorFlow.js to the local 4.15.0 bundle and stub external fonts/d3
 * so Playwright episodes run deterministically with or without network access.
 */
export async function installOfflineRoutes(page: Page): Promise<void> {
  const tfBody = existsSync(LOCAL_TFJS_PATH) ? readFileSync(LOCAL_TFJS_PATH) : null;
  await page.route("**/*", async (route) => {
    const reqUrl = route.request().url();
    if (reqUrl.startsWith("http://127.0.0.1") || reqUrl.startsWith("http://localhost") || reqUrl.startsWith("data:") || reqUrl.startsWith("about:")) {
      return route.continue();
    }
    if (tfBody && reqUrl.includes("@tensorflow/tfjs")) {
      return route.fulfill({
        status: 200,
        contentType: "application/javascript; charset=utf-8",
        body: tfBody,
      });
    }
    if (reqUrl.includes("fonts.googleapis.com") || reqUrl.includes("fonts.gstatic.com")) {
      return route.fulfill({ status: 200, contentType: "text/css", body: "" });
    }
    if (reqUrl.includes("cdn.jsdelivr.net/npm/d3-")) {
      return route.fulfill({ status: 200, contentType: "application/javascript", body: "" });
    }
    return route.abort();
  });
}

export async function waitForRender(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

export async function waitForAppReady(page: Page): Promise<void> {
  await page.waitForFunction(
    () => {
      const w = window as unknown as {
        __almostGroupApp?: { state?: { diagnostics?: unknown } };
      };
      const loading = document.getElementById("loading");
      const canvas = document.getElementById("viz-canvas") as HTMLCanvasElement | null;
      return (
        Boolean(w.__almostGroupApp?.state?.diagnostics) &&
        Boolean(loading?.classList.contains("hidden")) &&
        Boolean(canvas && canvas.width > 0 && canvas.height > 0)
      );
    },
    undefined,
    { timeout: 30_000 },
  );
  await waitForRender(page);
}

export async function openSettings(page: Page, paced: boolean, opts: { dock?: boolean } = {}): Promise<void> {
  const hidden = await page.locator("#settings-popup").isHidden();
  if (hidden) {
    await demoClick(page, page.locator("#btn-settings"), paced);
    await page.locator("#settings-popup").waitFor({ state: "visible" });
  }
  if (opts.dock !== undefined) {
    const currentDock = await page.locator("#app").getAttribute("data-dock");
    const isDocked = currentDock === "right" || currentDock === "left";
    if (isDocked !== opts.dock) {
      await demoClick(page, page.locator("#btn-dock"), paced);
    }
  }
  await waitForRender(page);
}

export async function closeSettings(page: Page, paced: boolean): Promise<void> {
  if (!(await page.locator("#settings-popup").isHidden())) {
    await demoClick(page, page.locator("#btn-close-settings"), paced);
    await page.locator("#settings-popup").waitFor({ state: "hidden" });
    await waitForRender(page);
  }
}

export async function demoSetInput(
  page: Page,
  locator: Locator,
  value: number | string,
  paced: boolean,
): Promise<void> {
  await locator.scrollIntoViewIfNeeded();
  if (paced) {
    await demoClick(page, locator, true, 180);
  }
  await locator.evaluate((el, val) => {
    const input = el as HTMLInputElement;
    input.value = String(val);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }, value);
  await waitForRender(page);
}

export interface EpisodeHandle {
  url: string;
  demo: DemoReport;
  narrator: DemoNarrator;
  stopAll: (passed: boolean, rawVideoPath?: string) => Promise<void>;
}

export interface SetupEpisodeOptions {
  slug: string;
  title: string;
  narrationLines: readonly string[];
}

export async function setupEpisode(options: SetupEpisodeOptions): Promise<EpisodeHandle> {
  const demoDir = path.join(SERIES_DIR, options.slug);
  const demo = new DemoReport({
    demoDir,
    demoRoot: DEMO_ROOT,
    title: options.title,
    projectName: PROJECT_NAME,
    experimentHref: "../../../index.html",
    companionHref: "../../../../../companion/rotational-closure/index.html",
  });
  demo.init();

  const narrator = new DemoNarrator({
    onSpeak: (text) => demo.logNarration(text),
  });
  await narrator.prerender([...options.narrationLines]);

  const server = await startStaticAppServer();

  return {
    url: server.url,
    demo,
    narrator,
    stopAll: async (passed: boolean, rawVideoPath?: string) => {
      try {
        if (rawVideoPath && narrator.enabled) {
          const composed = narrator.composeVideo(rawVideoPath, demo.demoDir, "video");
          if (composed) {
            demo.setVideo({
              videoRelPath: path.basename(composed.videoPath),
              srtRelPath: path.basename(composed.srtPath),
              vttRelPath: path.basename(composed.vttPath),
              durationSec: composed.durationSec,
              ttsProvider: composed.provider,
              cueCount: composed.cueCount,
            });
          }
        }
        demo.write();
      } finally {
        narrator.cleanup();
        await server.stop();
      }
      if (!passed) {
        // Report is still written for inspection.
      }
    },
  };
}
