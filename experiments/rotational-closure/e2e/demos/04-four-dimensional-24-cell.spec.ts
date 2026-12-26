import { expect, test } from "@playwright/test";
import {
  closeSettings,
  demoClick,
  demoSetInput,
  getRecipeUrl,
  installDemoCursor,
  installOfflineRoutes,
  openSettings,
  setupEpisode,
  showIntroSplash,
  showOutroSplash,
  waitForAppReady,
  waitForRender,
  type EpisodeHandle,
} from "../fixtures/demoHarness";

const NARRATION = {
  intro:
    "Finally, lift from 3D rotations to the unit quaternions S3 in four dimensions, where plus q and minus q are distinct vertices. Twenty-four quaternions assemble into the regular 4D 24-cell.",
  rotate4d:
    "Opening the View tab reveals 4D stereographic rotation sliders. Turning the XW and YW planes rotates the 24-cell through the fourth dimension, turning its concentric shells inside out.",
  ghost:
    "Closing Settings and pinning a quaternion multiplication ghost confirms exact 4D closure with minimum separation one point zero zero zero and zero Latin-square or associativity defects.",
  outro:
    "Launch any recipe from the report below to explore 3D subgroups, forbidden almost-groups, and 4D polytopes interactively.",
} as const;

let ep: EpisodeHandle | undefined;
let rawVideoPath: string | undefined;

test.describe("Episode 4: The 4D Regular 24-Cell (S³, 2T)", () => {
  test.beforeAll(async () => {
    ep = await setupEpisode({
      slug: "04-four-dimensional-24-cell",
      title: "Episode 4 — The 4D Regular 24-Cell (2T)",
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

  test("4D regular 24-cell emergence and stereographic 4D rotation", async ({ page }) => {
    const { url, demo, narrator } = ep!;
    const paced = narrator.enabled;

    await installOfflineRoutes(page);
    narrator.start();

    await showIntroSplash(page, narrator, {
      badge: "Episode 4",
      title: "The 4D Regular 24-Cell",
      subtitle: "Binary tetrahedral group 2T on S³ projected stereographically into 3D",
      commands: ["S³ / SU(2)", "N = 24", "4D XW/YW Rotation"],
    });

    demo.startSection(
      "4D Regular 24-Cell Emergence (2T)",
      "24 unit quaternions assemble into the exact 4D regular 24-cell (minSep = 1.000, RMS < 2e-4, Latin Δ = 0%, Assoc Δ = 0%).",
    );
    await page.goto(getRecipeUrl(url, "R5-cell-24-4d", { autoplay: false, warmup: 140 }));
    await waitForAppReady(page);
    await installDemoCursor(page, paced);
    await expect(page.locator("#group-badge")).toContainText("2T — 24-Cell");
    await expect(page.locator("#m-latin")).toHaveText("0%");
    await expect(page.locator("#m-assoc")).toHaveText("0%");
    await narrator.say(page, NARRATION.intro);
    await demo.capture(
      page,
      "01-cell-24-lock",
      "Exact 4D regular 24-cell (2T, N=24) in stereographic 4D projection.",
      { recipeId: "R5-cell-24-4d", autoplay: true, warmup: 140 },
    );

    demo.startSection(
      "4D Stereographic Plane Rotation",
      "Adjusting XW and YW plane angles rotates the 24-cell smoothly through the fourth dimension.",
    );
    await narrator.speakDuring(page, NARRATION.rotate4d, async () => {
      await openSettings(page, paced, { dock: true });
      await demoClick(page, page.locator("#t-view"), paced);
      const rotDetails = page.locator("#tab-view details.exp-section").nth(1);
      const isOpen = await rotDetails.evaluate((el) => (el as HTMLDetailsElement).open);
      if (!isOpen) {
        await demoClick(page, rotDetails.locator("> summary"), paced);
      }
      await demoSetInput(page, page.locator("#cfg-xw"), 0.85, paced);
      await demoSetInput(page, page.locator("#cfg-yw"), 0.55, paced);
      await page.waitForTimeout(paced ? 1000 : 200);
    });
    await demo.capture(
      page,
      "02-cell-24-4d-rotate",
      "4D stereographic rotation (XW = 0.85, YW = 0.55) turning the 24-cell shells inside out.",
      { recipeId: "R5-cell-24-4d", autoplay: true, warmup: 140 },
    );

    demo.startSection(
      "Quaternion Closure Verification",
      "Pinning a quaternion ghost on the rotated 24-cell verifies exact multiplication closure in S³.",
    );
    await narrator.speakDuring(page, NARRATION.ghost, async () => {
      await closeSettings(page, paced);
      await page.evaluate(() => {
        (window as unknown as { __almostGroupApp: { pinGhost: (i: number) => void } })
          .__almostGroupApp.pinGhost(3);
      });
      await waitForRender(page);
      await page.waitForTimeout(paced ? 1000 : 200);
    });
    await demo.capture(
      page,
      "03-cell-24-ghost",
      "Rotated 24-cell with pinned quaternion multiplication ghost confirming exact 4D closure.",
      { recipeId: "R5-cell-24-4d", autoplay: true, warmup: 140 },
    );

    await narrator.say(page, NARRATION.outro);
    await showOutroSplash(page, narrator);
  });
});
