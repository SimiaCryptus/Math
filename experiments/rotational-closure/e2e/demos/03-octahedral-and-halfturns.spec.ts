import { expect, test } from "@playwright/test";
import {
  demoClick,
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
    "Scaling up to twenty-four rotations in SO(3) unlocks the octahedral group O, the chiral symmetries of a cube.",
  orders:
    "Switching the diagnostics panel to the Orders tab reveals the exact conjugacy structure: one identity, nine half-turns, eight three-fold axes, and six four-fold rotations.",
  halfturn:
    "We can also work directly on the 2-sphere by letting every vertex rotate the cloud by one hundred eighty degrees around its own axis. Twelve points on S2 snap directly into the cuboctahedron — the A3 root system.",
  outro:
    "Try Lab 5 to change the S2 rotation angle from one hundred eighty degrees to seventy-two degrees and watch the cuboctahedron morph into an icosahedron.",
} as const;

let ep: EpisodeHandle | undefined;
let rawVideoPath: string | undefined;

test.describe("Episode 3: Octahedral Orders & S² Half-Turns", () => {
  test.beforeAll(async () => {
    ep = await setupEpisode({
      slug: "03-octahedral-and-halfturns",
      title: "Episode 3 — Octahedral Orders & S² Half-Turns",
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

  test("Octahedral group O(24) order spectrum and S² half-turn cuboctahedron", async ({ page }) => {
    const { url, demo, narrator } = ep!;
    const paced = narrator.enabled;

    await installOfflineRoutes(page);
    narrator.start();

    await showIntroSplash(page, narrator, {
      badge: "Episode 3",
      title: "Octahedral Orders & S² Half-Turns",
      subtitle: "Conjugacy spectrum of O(24) and the spherical A₃ cuboctahedron quandle",
      commands: ["O (24)", "Orders Tab", "S² Half-Turns (12)"],
    });

    demo.startSection(
      "Octahedral Group O (N=24)",
      "24 rotations in SO(3) lock into exact octahedral symmetry (RMS < 1e-4, δ = 0.707, Latin Δ = 0%, Assoc Δ = 0%).",
    );
    await page.goto(getRecipeUrl(url, "R2-octahedral-24", { autoplay: false, warmup: 160 }));
    await waitForAppReady(page);
    await installDemoCursor(page, paced);
    await expect(page.locator("#group-badge")).toContainText("O — Octahedral");
    await expect(page.locator("#m-latin")).toHaveText("0%");
    await narrator.say(page, NARRATION.intro);
    await demo.capture(
      page,
      "01-octahedral-lock",
      "Exact octahedral group O (N=24) colored by rotational order.",
      { recipeId: "R2-octahedral-24", autoplay: true, warmup: 160 },
    );

    demo.startSection(
      "Element Order Spectrum",
      "The Orders histogram displays the exact 1 / 9 / 8 / 6 distribution of 1-, 2-, 3-, and 4-fold rotations.",
    );
    await narrator.speakDuring(page, NARRATION.orders, async () => {
      await demoClick(page, page.locator('.ag-tab-btn[data-stab="histogram"]'), paced);
      await waitForRender(page);
      await page.waitForTimeout(paced ? 1000 : 200);
    });
    await demo.capture(
      page,
      "02-octahedral-orders",
      "Element Order Spectrum of O(24): 1 identity, 9 order-2, 8 order-3, 6 order-4.",
      { recipeId: "R2-octahedral-24", autoplay: true, warmup: 160 },
    );

    demo.startSection(
      "Half-Turn Cuboctahedron (S², N=12)",
      "12 points on S² invariant under 180° rotations around every vertex snap into the cuboctahedron (A₃ root system, δ = 1.000).",
    );
    await narrator.speakDuring(page, NARRATION.halfturn, async () => {
      await page.goto(getRecipeUrl(url, "R6-halfturn-cuboctahedron", { autoplay: false, warmup: 180 }));
      await waitForAppReady(page);
      await installDemoCursor(page, paced);
      await page.evaluate(() => {
        (window as unknown as { __almostGroupApp: { pinGhost: (i: number) => void } })
          .__almostGroupApp.pinGhost(0);
      });
      await waitForRender(page);
      await page.waitForTimeout(paced ? 1200 : 200);
    });
    await expect(page.locator("#group-badge")).toContainText("Cubocta");
    await expect(page.locator("#m-latin")).toHaveText("0%");
    await demo.capture(
      page,
      "03-halfturn-cuboctahedron",
      "Half-turn cuboctahedron on S² (A₃ root system, RMS < 1e-4, minSep = 1.000) with pinned 180° ghost.",
      { recipeId: "R6-halfturn-cuboctahedron", autoplay: true, warmup: 180 },
    );

    await narrator.say(page, NARRATION.outro);
    await showOutroSplash(page, narrator);
  });
});
