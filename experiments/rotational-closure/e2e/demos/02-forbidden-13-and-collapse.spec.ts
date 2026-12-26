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
    "What happens if we add just one extra point and ask for thirteen 3D rotations? By Klein's classification, no genuinely 3D rotation group of order thirteen exists.",
  frustrated:
    "With the isotropy guard active at one point zero, the optimizer is trapped in a strained full-rank almost-group. Glowing magenta spots in the defect matrix and offset ghost rings show permanent geometric tension.",
  collapse:
    "Now drop the isotropy guard to zero. Removing the barrier opens a dimensional escape hatch: covariance rank collapses from four down to two as all thirteen rotations flatten onto a one-dimensional great circle.",
  outro:
    "Compare both configurations below or switch Space to SO(2) in Lab 2 to see why N equals thirteen closes effortlessly in two dimensions.",
} as const;

let ep: EpisodeHandle | undefined;
let rawVideoPath: string | undefined;

test.describe("Episode 2: Forbidden N=13 & Dimensional Collapse", () => {
  test.beforeAll(async () => {
    ep = await setupEpisode({
      slug: "02-forbidden-13-and-collapse",
      title: "Episode 2 — Forbidden N=13 & Dimensional Collapse",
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

  test("Forbidden N=13 frustrated 3D almost-group vs 1D cyclic collapse", async ({ page }) => {
    const { url, demo, narrator } = ep!;
    const paced = narrator.enabled;

    await installOfflineRoutes(page);
    narrator.start();

    await showIntroSplash(page, narrator, {
      badge: "Episode 2",
      title: "Forbidden N=13 & Dimensional Collapse",
      subtitle: "Frustrated 3D almost-groups vs. the 1D cyclic escape hatch",
      commands: ["N = 13", "wIso = 1.0 → 0.0", "Rank 4/4 → 2/4"],
    });

    demo.startSection(
      "Frustrated 3D Almost-Group (wIso = 1.0)",
      "In the axis-angle ball B³_π, 13 rotations stay full rank (4/4) with persistent closure error (RMS ≈ 0.094) and bright defect hotspots.",
    );
    await page.goto(getRecipeUrl(url, "R3-forbidden-13-frustrated", { autoplay: false, warmup: 250 }));
    await waitForAppReady(page);
    await installDemoCursor(page, paced);
    await expect(page.locator("#m-rank")).toHaveText("4/4");
    await expect(page.locator("#group-badge")).toContainText("Almost-Group (13)");
    await narrator.say(page, NARRATION.intro);
    await demo.capture(
      page,
      "01-forbidden-13-frustrated",
      "Forbidden N=13 frustrated 3D almost-group with Defect heatmap (rank 4/4, RMS ≈ 0.094).",
      { recipeId: "R3-forbidden-13-frustrated", autoplay: true, warmup: 250 },
    );

    demo.startSection(
      "Frustrated Ghost Overlay",
      "Pinning a frustrated element reveals ghost rings missing their targets with visible residual defect vectors.",
    );
    await narrator.speakDuring(page, NARRATION.frustrated, async () => {
      await page.evaluate(() => {
        (window as unknown as { __almostGroupApp: { pinGhost: (i: number) => void } })
          .__almostGroupApp.pinGhost(2);
      });
      await waitForRender(page);
      await page.waitForTimeout(paced ? 1200 : 200);
    });
    await demo.capture(
      page,
      "02-forbidden-13-ghost",
      "Ghost overlay on frustrated N=13 showing residual closure defect vectors.",
      { recipeId: "R3-forbidden-13-frustrated", autoplay: true, warmup: 250 },
    );

    demo.startSection(
      "1D Cyclic Escape Hatch (wIso = 0.0 → C₁₃)",
      "Setting wIso = 0 lets N=13 collapse onto a single 1D great circle and lock into exact C₁₃ (RMS < 1e-3, Latin Δ = 0%, Assoc Δ = 0%).",
    );
    await narrator.speakDuring(page, NARRATION.collapse, async () => {
      await page.goto(getRecipeUrl(url, "R4-forbidden-13-collapse", { autoplay: false, warmup: 120 }));
      await waitForAppReady(page);
      await installDemoCursor(page, paced);
      await page.waitForTimeout(paced ? 1200 : 200);
    });
    await expect(page.locator("#group-badge")).toContainText("C_13");
    await expect(page.locator("#m-latin")).toHaveText("0%");
    await demo.capture(
      page,
      "03-cyclic-collapse",
      "With wIso = 0, N=13 escapes onto a 1D great circle C₁₃ with exact closure (Latin Δ = 0%, Assoc Δ = 0%).",
      { recipeId: "R4-forbidden-13-collapse", autoplay: true, warmup: 120 },
    );

    await narrator.say(page, NARRATION.outro);
    await showOutroSplash(page, narrator);
  });
});
