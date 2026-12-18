# Guide: Educational Video and Walkthrough Series (Plan & Execution)

Target artifacts:

- Series plan: `<experiment_dir>/docs/education/05-series-plan.md`
- Playwright harness & specs: `<experiment_dir>/e2e/`
- Rendered videos, subtitles & HTML walkthroughs: `<experiment_dir>/demo/series/`
- Series hub document: `<experiment_dir>/docs/education/README.md`

## Purpose

Plan and execute a cohesive multi-episode educational video and screenshot
walkthrough series using the `cognotik-math-playwright-demo-series` architecture. Each
episode teaches a concept from `01-background.md`, drives the live web UI to
CLI-confirmed parameter settings from `02-cli-and-discovery.md` and
`03-phenomena-catalog.md`, explains the unfolding phenomenon in plain language,
and invites the viewer to try the matching lab in `04-ui-experiments.md`.

---

## Part A: Planning the Series (`docs/education/05-series-plan.md`)

Design **3–8 focused episodes** (target **45–120 seconds** per episode so each
video stays crisp, watchable, and well-paced).

### Recommended Curriculum Arc

- **Episode 1 (`01-orientation`):** Hook, big-picture intuition, tour of the
  canvas/visuals and control panel, and the baseline phenomenon (`P1`).
- **Episodes 2..(N-1) (`02-<phenomenon>`, ...):** One core phenomenon or
  contrast per episode (e.g., comparing two sides of a bifurcation, exploring a
  signature emergent pattern, or walking through a key UI experiment).
- **Episode N (`NN-synthesis`):** Connecting the regimes across parameter space
  plus 1–2 "try this yourself" challenges pointing to `04-ui-experiments.md`.

### Required Sections for `05-series-plan.md`

1. **Series Overview & Learning Arc**
   - Target audience, total episode count, estimated total runtime, and the
     story arc across episodes.
   - Episode overview table:
     - **Episode Slug & Title**
     - **Learning Objective**
     - **Phenomena Covered** (`P1`, `P2`, ...)
     - **Confirmed Parameter Settings** (exact values & seed)
     - **Linked Reader Lab** (`Experiment N` in `04-ui-experiments.md`)
     - **Target Duration**

1. **Technical Harness Plan**
   - How the local app is served on an ephemeral port (e.g., static Node HTTP
     server for pure HTML/JS labs, or Vite preview/dev server for bundled apps).
   - How deterministic seeding is injected into the browser (e.g., URL query
     param `?seed=...`, `page.addInitScript()` overriding/seeding the PRNG, or
     a UI seed input) so every recorded video matches the CLI findings.
   - TTS provider selection, viewport (`1440x1000`), and theme configuration.

1. **Episode-by-Episode Storyboards**
   For each episode, write a structured storyboard:
   - **Intro Splash:** `badge`, `title`, `subtitle`, `commands` (3 short topic
     pills, e.g., `['Setup', 'Bifurcation', 'Try It']`).
   - **Beat Table:** Ordered beats with:
     - Beat ID & narration cue (1–2 concise sentences, 15–30 words)
     - Delivery mode (`say()` to orient/hold vs. `speakDuring()` to act/watch)
     - Exact UI action (selectors, parameter values, clicks, drags)
     - Simulation settle / wait strategy
     - Screenshot capture slug & caption (`demo.capture(...)`)
   - **Reader Callout:** Which experiment in `04-ui-experiments.md` to try
     next.

---

## Part B: Executing with `cognotik-math-playwright-demo-series`

Always reuse the canonical `cognotik-math-playwright-demo-series` stack—do **not** build a
parallel recording pipeline:

1. Read [../../cognotik-math-playwright-demo-series/SKILL.md](../../cognotik-math-playwright-demo-series/SKILL.md)
   and [../../cognotik-math-playwright-demo-series/references/episode-patterns.md](../../cognotik-math-playwright-demo-series/references/episode-patterns.md).
1. Copy the reusable templates from `../../cognotik-math-playwright-demo-series/resources/`
   into `<experiment_dir>/e2e/` and `<experiment_dir>/demo/`:
   - `playwright.config.ts`, `narrator.ts`, `demoReport.ts`,
     `buildSeriesIndex.ts`
   - `fixtures/uiMotion.ts`, `fixtures/splash.ts`
   - `demo/demo.css` (and `demo/theme.js` if applicable)
1. Configure `<experiment_dir>/e2e/package.json` with `demo:series`,
   `demo:series:fast`, `demo:ep`, and `demo:index`, and add `e2e/.tts-cache/`
   and `e2e/test-results/` to `.gitignore`.
1. Implement `<experiment_dir>/e2e/fixtures/demoHarness.ts`:
   - Start an isolated local server for `<experiment_dir>` on port `0`.
   - Prerender all `NARRATION` lines in `beforeAll` before video capture begins.
   - Provide any small experiment-specific helpers (e.g., `setSlider()`,
     deterministic PRNG init script, or `waitForSimSteps()`).

### Simulation-Specific Playwright Patterns

Interactive math/physics labs differ from CRUD apps in a few important ways:

- **Driving range sliders visibly:** Move the demo cursor to the slider with
  `demoClick` or cursor glide, then set the value and dispatch both `input` and
  `change` events so reactive UI readouts and simulation state update cleanly:

  ```ts
  async function demoSetRange(
    page: Page,
    locator: Locator,
    value: number | string,
    paced: boolean,
  ): Promise<void> {
    if (paced) {
      await demoClick(page, locator, true, 250);
    }
    await locator.evaluate((el, val) => {
      const input = el as HTMLInputElement;
      input.value = String(val);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }, value);
  }
  ```

- **Letting dynamics unfold on screen:** Use `narrator.speakDuring()` while a
  transient evolves so the narration explains *what is emerging* right as the
  viewer watches it happen. In fast headless mode (`DEMO_VIDEO=0`), still wait
  briefly (or step the simulation deterministically) before `demo.capture()` so
  static screenshots show the real phenomenon rather than frame 0.
- **Keep spoken cues crisp and pedagogical:** 1–2 sentences (15–30 words) per
  beat. Explain *why* a parameter change matters, not just "now I click the
  slider."
- **Capture before/during/after screenshots:** Every episode's HTML walkthrough
  (`demo/series/<slug>/index.html`) should read like a standalone illustrated
  lesson even without playing the video.

### Verification Sequence

1. **Fast E2E & screenshot pass (no TTS/video):**

   ```bash
   cd <experiment_dir>/e2e && npm run demo:series:fast
   ```

   Confirm every spec passes and every episode's `index.html` and
   `screenshots/*.png` render cleanly.

1. **Single-episode recorded smoke test:**

   ```bash
   cd <experiment_dir>/e2e && npm run demo:ep -- demos/01-<slug>.spec.ts && npm run demo:index
   ```

   Verify `video.mp4`, `video.srt`, and `video.vtt` exist and probe cleanly
   with `ffprobe`.

1. **Full narrated series build:**

   ```bash
   cd <experiment_dir>/e2e && npm run demo:series
   ```

   Verify `demo/series/index.html` lists every episode with duration, subtitle
   tracks, and screenshots.

---

## Part C: Assembling the Hub (`docs/education/README.md`)

Create `<experiment_dir>/docs/education/README.md` tying the entire exploration
together:

- Short overview of what learners will discover in this project.
- Reading order table linking `01-background.md` through `05-series-plan.md`.
- CLI quickstart snippet pointing to `tools/cli.mjs`.
- Episode index linking to `../../demo/series/index.html` and each episode's
  `../../demo/series/<slug>/index.html` (noting that serving `demo/` over local
  HTTP enables WebVTT subtitle tracks in browsers).
