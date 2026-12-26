import { expect, test } from "@playwright/test";
import {
  getRecipeUrl,
  installDemoCursor,
  installOfflineRoutes,
  setupEpisode,
  showIntroSplash,
  showOutroSplash,
  waitForAppReady,
  waitForRender,
  type EpisodeHandle,
} from "../fixtures/demoHarness";

const NARRATION = {
  intro:
    "Welcome to Almost-Group Lab, where every point in a 3D cloud is simultaneously a rotation acting on the whole set. We begin with twelve Haar-random rotations in SO(3).",
  assemble:
    "Minimizing smooth multiplication closure alongside the 2-design isotropy guard drives all twelve points into the exact chiral tetrahedral group T, dropping closure RMS to zero.",
  ghost:
    "Pinning any element as a test rotation overlays the rotated ghost cloud. Every ghost ring lands dead-center on an existing vertex, confirming zero Latin-square and associativity defects.",
  outro:
    "Open the linked configuration below to watch T assemble live from step zero or explore Lab 1 in the hands-on guide.",
} as const;

let ep: EpisodeHandle | undefined;
let rawVideoPath: string | undefined;

test.describe("Episode 1: Self-Assembling a 3D Rotation Group (T, N=12)", () => {
  test.beforeAll(async () => {
    ep = await setupEpisode({
      slug: "01-tetrahedral-self-assembly",
      title: "Episode 1 — Self-Assembling a 3D Rotation Group (T)",
      narrationLines: Object.values(NARRATION),
    });
  });

  test.afterEach(async ({ page }, testInfo) => {
    rawVideoPath = (await page.video()?.path()) ?? rawVideoPath;
    ep?.demo.endSection(testInfo.title, testInfo.status === "passed");
  });

  test.afterAll(async ({}, testInfo) => {
    await ep?.stopAll(testInfo.status === "passed", rawVideoPath);
  });

  test("Random SO(3) cloud self-assembles into chiral tetrahedral group T", async ({ page }) => {
    const { url, demo, narrator } = ep!;
    const paced = narrator.enabled;

    await installOfflineRoutes(page);
    narrator.start();

    await showIntroSplash(page, narrator, {
      badge: "Episode 1",
      title: "Self-Assembling a 3D Rotation Group",
      subtitle: "Twelve random rotations in SO(3) snap into the chiral tetrahedral group T",
      commands: ["SO(3)", "N = 12", "wIso = 1.0"],
    });

    demo.startSection(
      "Disordered Random Start (Step 0)",
      "Twelve Haar-random 3D rotations start with high closure error (RMS ≈ 0.46) and glowing magenta defect.",
    );
    await page.goto(getRecipeUrl(url, "R1-tetrahedral-12", { autoplay: false, warmup: 0 }));
    await waitForAppReady(page);
    await installDemoCursor(page, paced);
    await narrator.say(page, NARRATION.intro);
    await demo.capture(
      page,
      "01-random-start",
      "Disordered initial cloud of 12 Haar-random SO(3) rotations (step 0).",
      { recipeId: "R1-tetrahedral-12", autoplay: true },
    );

    demo.startSection(
      "Exact Tetrahedral Lock (T, N=12)",
      "After 250 steps of Adam optimization, the cloud locks onto T with RMS = 0.0000, δ = 0.866, Latin Δ = 0%, and Assoc Δ = 0%.",
    );
    await narrator.speakDuring(page, NARRATION.assemble, async () => {
      await page.goto(getRecipeUrl(url, "R1-tetrahedral-12", { autoplay: false, warmup: 250 }));
      await waitForAppReady(page);
      await installDemoCursor(page, paced);
      await page.waitForTimeout(paced ? 1400 : 200);
    });
    await expect(page.locator("#group-badge")).toContainText("T — Tetrahedral");
    await expect(page.locator("#m-latin")).toHaveText("0%");
    await expect(page.locator("#m-assoc")).toHaveText("0%");
    await demo.capture(
      page,
      "02-tetrahedral-lock",
      "Exact chiral tetrahedral group T (N=12, RMS=0.0000, minSep=0.866, rank 4/4).",
      { recipeId: "R1-tetrahedral-12", autoplay: true, warmup: 250 },
    );

    demo.startSection(
      "Interactive Test-Rotation Ghost Overlay",
      "Pinning element g₁ applies its 3D rotation to the entire cloud — all 12 ghost rings land dead-center.",
    );
    await narrator.speakDuring(page, NARRATION.ghost, async () => {
      await page.evaluate(() => {
        (window as unknown as { __almostGroupApp: { pinGhost: (i: number) => void } })
          .__almostGroupApp.pinGhost(1);
      });
      await waitForRender(page);
      await page.waitForTimeout(paced ? 1200 : 200);
    });
    await demo.capture(
      page,
      "03-ghost-overlay",
      "Test-rotation ghost overlay g₁·G landing dead-center on every vertex of T.",
      { recipeId: "R1-tetrahedral-12", autoplay: true, warmup: 250 },
    );

    await narrator.say(page, NARRATION.outro);
    await showOutroSplash(page, narrator);
  });
});
