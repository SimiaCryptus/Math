# Plan: Configuration-Driven Discovery, Narrative Demos, and Linkable HTML Reports for `Math/experiments/`

> **Goal:** Turn every experiment under `Math/experiments/` into an end-to-end **configuration → discovery → explanation → interactive demo** pipeline where interesting parameter configurations are systematically discovered and verified via CLI or Playwright, mapped to their emergent behaviors and dynamics, and woven into automated narrated videos and readable HTML walkthrough reports with screenshots and one-click links directly to every configuration discussed.

---

## 1. Current State Audit (14 Experiments)

An audit of `Math/` shows strong foundational infrastructure already in place, alongside specific gaps that block the full end-to-end workflow:

| Capability                     |           Current Coverage           | Existing Foundation                                                                                                                                                                            | Key Gaps                                                                                                                                                                                                                                             |
| :----------------------------- | :----------------------------------: | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Schema & Linkable Configs**  |             **14 / 14**              | Shared `Math/js/experiment-config.js` (`cognotik-math-config/v1` envelope, diff-from-defaults `#hash` + `deflate-raw` `#cfg=z:...`, `?preset=`, `?autoplay=1`, `?warmup=N`, `?hud=`, `?seed=`) | Not yet consumed/emitted directly by experiment CLIs or captured by Playwright demo reports.                                                                                                                                                         |
| **Headless CLI Packaging**     | **5 / 14** full, **1 / 14** partial  | `tools/cli.mjs` in `irrational_lattice`, `magnet-lattice`, `pentagon`, `pid-ca`, `slingshot-field`; partial `tools/{fit,tabulate}.js` in `gravitic-portals`                                    | 8 experiments have no CLI (`dihedral`, `geometric-entropy`, `gravity`, `layered_ca`, `mesh`, `number-circuits`, `penrose-demo`, `rotational-closure`). Existing CLIs use custom flags rather than a unified config-envelope / URL contract.          |
| **Discovery & Phenomena Docs** | **3 / 14** full, **10 / 14** partial | Full 6-file `docs/education/` in `magnet-lattice`, `pentagon`, `pid-ca`; `01-background.md` only in 10 others                                                                                  | 10 experiments lack `02-cli-and-discovery.md`, `03-phenomena-catalog.md`, `04-ui-experiments.md`, `05-series-plan.md`; `rotational-closure` has none. Recipes are plain text rather than clickable live URLs.                                        |
| **Playwright Narrated Demos**  |             **13 / 14**              | `e2e/demos/*.spec.ts` + `demo/series/*/video.mp4` + `index.html` across 13 experiments; `Math/run-demo-series.sh` batch runner                                                                 | `rotational-closure` has no `e2e/` or `demo/series/`. Every experiment duplicates `demoReport.ts` / `narrator.ts` instead of sharing `packages/e2e-demo-kit` (unlike `Games/` and `Tools/`).                                                         |
| **Config-Linked HTML Reports** |              **0 / 14**              | `demoReport.ts` renders video, SRT/VTT, notes, commands, and clean WebP/PNG screenshots                                                                                                        | Reports have **no clickable links to the live experiment configurations** shown in screenshots, no parameter-diff callouts, no "Launch / Autoplay / Copy JSON" controls, and `startSection()` leaves prior sections marked `RUNNING` (`0/N passed`). |

### Per-Experiment Inventory

| Experiment           | `experiment-config.js` |      Headless CLI (`tools/`)      |  `docs/education/`   | `docs/paper.md` | `e2e/` & `demo/series/` | Priority Work                                                       |
| :------------------- | :--------------------: | :-------------------------------: | :------------------: | :-------------: | :---------------------: | :------------------------------------------------------------------ |
| `magnet-lattice`     |          Yes           |         Full (`cli.mjs`)          |  Complete (6 files)  |       Yes       |       Yes (5 eps)       | Reference pilot for config-linked reports + CLI URL/envelope I/O    |
| `pentagon`           |          Yes           |         Full (`cli.mjs`)          |  Complete (6 files)  |       Yes       |       Yes (5 eps)       | Upgrade report links + CLI envelope/URL bridge                      |
| `pid-ca`             |          Yes           |         Full (`cli.mjs`)          |  Complete (6 files)  |       Yes       |       Yes (5 eps)       | Upgrade report links + CLI envelope/URL bridge                      |
| `irrational_lattice` |          Yes           |         Full (`cli.mjs`)          | `01-background` only |       Yes       |       Yes (5 eps)       | Add discovery/phenomena/labs (`02`–`05`) + config-linked reports    |
| `slingshot-field`    |          Yes           |         Full (`cli.mjs`)          | `01-background` only |       Yes       |       Yes (6 eps)       | Add discovery/phenomena/labs (`02`–`05`) + config-linked reports    |
| `gravitic-portals`   |          Yes           | Partial (`fit.js`, `tabulate.js`) | `01-background` only |       No        |       Yes (5 eps)       | Standardize `tools/cli.mjs` + discovery/phenomena + linked reports  |
| `dihedral`           |          Yes           |               None                | `01-background` only |       No        |       Yes (5 eps)       | Build CLI (Pure Node/Hybrid) + sweeps + phenomena + linked reports  |
| `geometric-entropy`  |          Yes           |               None                | `01-background` only |       No        |       Yes (5 eps)       | Build CLI + sweeps + phenomena + linked reports                     |
| `gravity`            |          Yes           |               None                | `01-background` only |       No        |       Yes (5 eps)       | Build CLI + sweeps + phenomena + linked reports                     |
| `layered_ca`         |          Yes           |               None                | `01-background` only |       No        |       Yes (5 eps)       | Build CLI + sweeps + phenomena + linked reports                     |
| `mesh`               |          Yes           |               None                | `01-background` only |       No        |       Yes (5 eps)       | Build CLI + sweeps + phenomena + linked reports                     |
| `number-circuits`    |          Yes           |               None                | `01-background` only |       No        |       Yes (4 eps)       | Build CLI + sweeps + phenomena + linked reports                     |
| `penrose-demo`       |          Yes           |               None                | `01-background` only |       No        |       Yes (5 eps)       | Build CLI + sweeps + phenomena + linked reports                     |
| `rotational-closure` |          Yes           |               None                |         None         |       No        |          None           | Full pipeline from scratch (`01`–`05`, CLI, `e2e/`, `demo/series/`) |

---

## 2. End-to-End Architecture

Treat the **configuration** (`cognotik-math-config/v1` + canonical URL) as the single currency connecting simulation, discovery, documentation, and narrated demos:

```mermaid
flowchart LR
    A["CONFIG_SCHEMA + experiment-config.js<br/>(Single Source of Truth)"] --> B["CLI / Playwright Runner<br/>(tools/cli.mjs: run, sweep, verify)"]
    B --> C["Discovery & Scoring<br/>(Sweeps, Bifurcations, Interestingness)"]
    C --> D["Curated Recipe Catalog<br/>(docs/education/recipes.json + 03-phenomena-catalog.md)"]
    D --> E["Narrative Storyboard<br/>(04-ui-experiments.md + 05-series-plan.md)"]
    E --> F["Playwright Demo Suite<br/>(e2e/demos/*.spec.ts + @cognotik/e2e-demo-kit)"]
    F --> G["Outputs:<br/>video.mp4 + .srt/.vtt + HTML Report<br/>(Screenshots + Live Config Links)"]
    G -. "One-click launch<br/>(?autoplay=1&warmup=N#...)" .-> A
```

---

## 3. Detailed Technical Plan

### Phase 1 — Canonical Configuration Contract (Shared Between UI, CLI, and Playwright)

**Objective:** Ensure every configuration discovered by a CLI sweep or driven by Playwright can be round-tripped losslessly into a shareable live experiment URL and `cognotik-math-config/v1` JSON envelope.

1. **Standardize the Browser Config Bridge (`Math/js/experiment-config.js`):**
   - Expose a read-only handle on `window.__experimentConfig` (or `cfg` export) so Playwright specs and headless browser bridges can query:
     - `getEnvelope({ diffOnly: true })` — canonical `cognotik-math-config/v1` JSON.
     - `getDiff()` — exact non-default parameter map (for concise report badges).
     - `buildShareUrl({ autoplay, warmup, hud, includeCamera })` — relative or absolute link to `index.html` with `?autoplay=1&warmup=N#...`.
     - `applyEnvelope(envelope, { push })` — deterministic programmatic loading without fragile slider-by-slider scraping when jumping to a recipe.
   - Verify all 14 experiments honor `?autoplay=1`, `?warmup=N`, `?hud=min|full`, and `?seed=` per `Math/EXPERIMENT_CONFIG_BEST_PRACTICES.md`.

2. **Standardize Curated Recipe Storage (`docs/education/recipes.json`):**
   - Store each experiment's confirmed interesting configurations in a machine-readable catalog alongside `02-cli-and-discovery.md` and `03-phenomena-catalog.md`:

     ```json
     {
       "$schema": "cognotik-math-recipes/v1",
       "experiment": "magnet-lattice",
       "recipes": [
         {
           "id": "R5-frustrated-bistability",
           "phenomenonId": "P5",
           "title": "3x3 Frustrated Bistability & Stiffness Inversion",
           "regime": "multistable-landscape",
           "envelope": { "$schema": "cognotik-math-config/v1", "experiment": "magnet-lattice", "v": 1, "params": { ... } },
           "launchFlags": { "autoplay": true, "warmup": 200 },
           "url": "../../index.html?autoplay=1&warmup=200#...",
           "metrics": { "groundEnergy": -16.5086, "groundBasinShare": 0.676 },
           "summary": "Soft striped ground state (68% basin) competes with a 4x stiffer microvortex (32%)."
         }
       ]
     }
     ```

   - This single file feeds CLI regression tests (`verify --recipes`), documentation tables, and Playwright demo episodes so parameter values never drift across docs, code, and videos.

---

### Phase 2 — Standardized Experiment CLI Packaging (`tools/cli.mjs`)

**Objective:** Make every experiment's configurations testable, sweepable, and reproducible from the command line, using the right execution backend for each experiment's architecture.

1. **Choose Runtime Strategy per Experiment (per `cognotik-math-educational-exploration` Phase 2):**
   - **Pure Node.js** (fast, parallel via `worker_threads`) when simulation logic is decoupled from DOM/WebGL (e.g., `pid-ca`, `magnet-lattice`, `pentagon`, `irrational_lattice`, `slingshot-field`, `layered_ca`, `number-circuits`, `dihedral`, `rotational-closure`).
   - **Playwright Headless** when rendering or physics depends tightly on Canvas/WebGL/Three.js or DOM layout (e.g., `mesh`, `gravity`, `geometric-entropy`, `penrose-demo`, `gravitic-portals`).
   - **Hybrid** (Pure Node for high-throughput sweeps + Playwright for visual rendering and browser-parity verification).

2. **Common CLI Subcommand & Flag Contract (`node tools/cli.mjs <cmd>`):**
   - `run --config <file.json | url> [--steps N] [--seed S] [--out dir]` — Executes one configuration (accepting either a `cognotik-math-config/v1` JSON file or a copied `#...` experiment URL) and outputs `summary.json`, `timeseries.jsonl`, and the canonical shareable URL.
   - `sweep --grid <sweep.json> [--concurrency K] [--out dir]` — Runs multi-seed parameter grids or Latin-hypercube / Sobol sampling across worker threads (or parallel Playwright contexts) and writes tabular `results.jsonl` / `results.csv`.
   - `discover [--budget N] [--out dir]` — Runs automated interestingness search (see Phase 3) and emits candidate `recipes.json` ranked by behavioral diversity and novelty.
   - `verify [--recipes docs/education/recipes.json] [--playwright]` — Verifies determinism (identical seed → identical metrics), physical/mathematical invariants, UI reachability of every recipe, and optional Node-vs-Browser parity.
   - `render --config <file.json | url> --out <img.webp>` — Produces a deterministic headless snapshot for quick visual inspection.

3. **Rollout Order for Missing CLIs:**
   - **Wave A (Adapter Upgrade):** Add `--config <envelope|url>` and `verify --recipes` support to the 5 existing CLIs (`magnet-lattice`, `pid-ca`, `pentagon`, `irrational_lattice`, `slingshot-field`) and consolidate `gravitic-portals/tools/`.
   - **Wave B (New CLIs):** Implement `tools/cli.mjs` for `rotational-closure`, `layered_ca`, `number-circuits`, `dihedral`, `mesh`, `gravity`, `geometric-entropy`, and `penrose-demo`.

---

### Phase 3 — Discovering Interesting Configurations & Relating Them to Dynamics

**Objective:** Move beyond manual guesswork by combining automated sweeps with domain-specific observables so we systematically uncover baseline regimes, emergent patterns, phase transitions, and instructive failure modes.

1. **Define Per-Experiment Observables & Behavioral Signatures:**
   Every experiment's CLI computes a compact vector of quantitative metrics per run:
   - **Stability & Convergence:** energy drift $\Delta E / E_0$, Lyapunov/divergence proxy, convergence time, blow-up/NaN detection.
   - **Structure & Complexity:** spatial/spectral entropy, order parameters (e.g., circulation $|\Gamma|$, net moment $M_{\text{net}}$, closure defect, symmetry group order), active fraction, attractor period.
   - **Dynamics:** oscillation amplitude/frequency, transient-to-steady-state ratio, sensitivity to small perturbations ($\partial \text{metric} / \partial \theta$).

2. **Three-Stage Discovery Loop:**
   - **Stage 1 — Coarse Exploration:** Latin-hypercube or structured grid sweep across normalized parameter bounds + built-in presets, recording observable vectors for 100–1,000 runs.
   - **Stage 2 — Regime Clustering & Boundary Probing:**
     - Identify distinct behavioral clusters (e.g., fixed point, periodic oscillation, chaotic/turbulent, multistable, numerical instability cliff).
     - Run binary-search / fine-grid probes between adjacent clusters to pinpoint **bifurcations and phase transitions** (where a small knob change causes a qualitative shift).
   - **Stage 3 — Curated Selection & UI Reachability Check:**
     - Select **4–8 canonical configurations** per experiment spanning: (1) clean baseline, (2) 2–3 striking emergent regimes, (3) 1–2 sharp transitions/bifurcations, and (4) 1 instructive edge case or numerical failure mode.
     - Verify every selected configuration is reachable through the live UI controls, unfolds clearly within interactive timeframes (5–20 seconds), and reproduces identically from its generated `#...` share URL.

3. **Documenting the Configuration → Effect → Dynamics Relationship:**
   - **`01-background.md`:** Plain-language mental models, governing equations, visual decoder, and control-panel decoder.
   - **`02-cli-and-discovery.md`:** Sweep methodology, summary tables, exact reproducible CLI commands, and confirmed recipes.
   - **`03-phenomena-catalog.md`:** Field guide linking each phenomenon (`P1`–`Pn`) to its exact recipe (`R1`–`Rn`), **clickable live experiment URL** (`?autoplay=1&warmup=N#...`), quantitative signature, visual description, physical/mathematical mechanism, and neighboring regimes ("push knob X past threshold Y to trigger Z").
   - **`04-ui-experiments.md`:** Hands-on **Predict → Observe → Explain → Go Further** browser labs with direct "Start this lab" configuration links.

---

### Phase 4 — Shared Demo Kit & Config-Linked HTML Report Upgrade

**Objective:** Eliminate duplicated `e2e/` boilerplate across 14 experiments and upgrade the generated HTML walkthrough reports so every screenshot and section links directly to the exact experiment configuration being demonstrated.

1. **Create Shared `Math/packages/e2e-demo-kit` (mirroring `Games/` and `Tools/`):**
   - `Math/run-demo-series.sh` already checks for `packages/e2e-demo-kit/tsconfig.json` and runs `npm run demo-kit:build`.
   - Extract and unify `narrator.ts`, `demoReport.ts`, `buildSeriesIndex.ts`, `uiMotion.ts`, `splash.ts`, and `playwrightConfig.ts` into `Math/packages/e2e-demo-kit/` (or import from a shared workspace package) so fixes propagate to all 14 experiments at once.

2. **Upgrade `DemoReport` (`report.ts`) with First-Class Configuration Links:**
   - **Auto-Capture Live Config on Every `demo.capture()`:**
     - Inside `demo.capture(page, slug, narrative, options)`, automatically query `window.__experimentConfig` (with fallback to `page.url()` hash/query) to extract:
       - Relative live link to the experiment (`../../../index.html?autoplay=1#...` from `demo/series/<ep>/index.html`, rewritten cleanly for `math.cognotik.com` by `scripts/apply-seo.ts`).
       - Optional `warmup` / `autoplay` variant link (`Open Paused` vs. `Launch & Autoplay`).
       - Compact non-default parameter diff (`{ gamma: 0.25, h: 0.02 }`) and full `cognotik-math-config/v1` JSON envelope.
     - Allow specs to pass explicit metadata via `options`: `{ recipeId, label, autoplay, warmup, configUrl, paramsDiff }`.
   - **Enhanced HTML Report Rendering:**
     - Under each `<figure class="screenshot-card">` (and optionally at the top of each `<section class="report-section">`), render a clean **Configuration Action Bar**:
       - **Open in Experiment** (`<a href="...">`) — opens the exact configuration paused at that state.
       - **Launch Autoplay** (`<a href="...?autoplay=1#...">`) — opens and runs the dynamics immediately.
       - **Parameter Pills** — concise badges showing only the non-default parameters active in that screenshot (e.g., `γ = 0.25`, `h = 0.020`, `preset = square:3`).
       - **Copy Config JSON** button — copies the `cognotik-math-config/v1` JSON envelope to clipboard (can be pasted directly into the live experiment via `Ctrl+V`).
     - Add an **Episode Configuration Index** table near the top of each episode's `index.html` listing every configuration demonstrated in the episode with timestamp/section anchor, key parameters, and direct launch links.
     - Add cross-links in the header/breadcrumbs to: **Live Experiment**, **Companion Overview** (`companion/<id>/`), **Phenomena Catalog**, and **Demo Series Hub**.
   - **Fix Existing Report Bugs:**
     - Automatically close any open section when `startSection()` is called again (eliminating the `0/3 passed` / `RUNNING` badge bug currently visible in generated episode reports).
     - Embed spoken narration text (from `narrator.say` / `speakDuring`) as collapsible or inline **Transcript / Explanation** blocks alongside the screenshots so the HTML report reads as a complete standalone educational article even without playing the video.

---

### Phase 5 — Narrative Educational Video & Walkthrough Authoring

**Objective:** String together the experiment, its configurations, its visual effects, and its underlying dynamics into cohesive, paced narrated episodes.

1. **Episode Curriculum Design (`05-series-plan.md`):**
   - Structure 4–6 focused episodes per experiment (45–120 seconds each) following a deliberate pedagogical arc:
     1. **Episode 1 — Foundations & Baseline:** Mental model, visual decoder, and baseline configuration (`R1`).
     2. **Episodes 2–3 — Core Effects & Emergent Regimes:** Contrasting configurations (`R2`–`R4`), live knob manipulation, and observing qualitative changes in telemetry/visuals.
     3. **Episode 4 — Phase Transitions & Sensitivity:** Crossing a bifurcation or structural threshold live on screen (`R5`–`R6`).
     4. **Episode 5 — Edge Cases, Limits & Going Further:** Failure modes, numerical limits, or open research questions (`R7`), inviting readers to open the linked configurations and try `04-ui-experiments.md`.

2. **Data-Driven Playwright Episode Specs (`e2e/demos/NN-<slug>.spec.ts`):**
   - Load confirmed parameters from `docs/education/recipes.json` (instead of duplicating magic numbers in specs).
   - Alternate between:
     - `narrator.say(page, line)` — explain the mechanism and what to watch for.
     - `narrator.speakDuring(page, line, async () => { ... })` — perform smooth cursor-guided UI adjustments (`demoClick`, `demoSetInput`) or load a recipe URL, letting the simulation visibly transition between regimes.
     - `demo.capture(page, slug, caption, { recipeId, autoplay: true })` — capture a clean cursor-free WebP/PNG screenshot paired with its live configuration link and transcript.
   - Generate outputs per episode under `demo/series/<NN-slug>/`:
     - `video.mp4` (H.264/AAC + embedded `mov_text` subtitles)
     - `video.srt` and `video.vtt`
     - `screenshots/*.webp`
     - `index.html` (readable educational walkthrough with embedded video, transcript, screenshots, parameter pills, and live configuration links)
   - Regenerate `demo/series/index.html` hub and run `Math/run-demo-series.sh` + `npm run build` to refresh `manifest.json`, `companion/<id>/`, and SEO metadata.

---

## 4. Phased Implementation Roadmap

### Milestone 1 — Core Infrastructure & Pilot (`magnet-lattice`)

1. Expose `window.__experimentConfig` helper API in `Math/js/experiment-config.js` (non-breaking).
2. Create `Math/packages/e2e-demo-kit/` with upgraded `DemoReport` (auto-captured config links, autoplay links, parameter diff pills, narration transcript blocks, Copy JSON button, fixed section status accounting).
3. Add `docs/education/recipes.json` and CLI `--config <envelope|url>` + `verify --recipes` support to `magnet-lattice/tools/cli.mjs`.
4. Migrate `magnet-lattice/e2e/` to `@cognotik/e2e-demo-kit`, re-run `demo:series:fast` and `demo:series`, and verify every link in `demo/series/*/index.html` launches the exact demonstrated configuration in a fresh browser tab.

### Milestone 2 — Complete `rotational-closure` (Newest Experiment)

1. Run `cognotik-math-analyze-experiment` + build `tools/cli.mjs` + discovery sweeps + `recipes.json`.
2. Author `docs/education/01-background.md` through `05-series-plan.md` with clickable configuration links.
3. Author `e2e/demos/` using `@cognotik/e2e-demo-kit` and generate `demo/series/`.

### Milestone 3 — Upgrade Existing CLI Experiments (4 Experiments)

- `pid-ca`, `pentagon`, `irrational_lattice`, `slingshot-field`:
  - Add `recipes.json` + CLI envelope/URL bridge (`verify --recipes`).
  - Complete missing `docs/education/02`–`05` for `irrational_lattice` and `slingshot-field`.
  - Migrate `e2e/` to `@cognotik/e2e-demo-kit` and regenerate config-linked HTML reports & videos.

### Milestone 4 — Build CLIs, Discovery & Linked Reports for Remaining 8 Experiments

- `gravitic-portals` (consolidate existing `tools/`), `layered_ca`, `number-circuits`, `dihedral`, `mesh`, `gravity`, `geometric-entropy`, `penrose-demo`:
  - Implement `tools/cli.mjs` (Pure Node, Playwright, or Hybrid as appropriate).
  - Run discovery sweeps → `recipes.json` + `docs/education/02`–`05`.
  - Migrate `e2e/` to `@cognotik/e2e-demo-kit` and regenerate config-linked HTML reports & videos.

### Milestone 5 — Site-Wide Integration & CI Validation

1. Wire `companion/<id>/index.html` (`scripts/generate-seo-pages.cjs`) to surface a **Background & Labs** tab (`docs/education/`) alongside Overview, Paper Draft, and Demo Series.
2. Add a repo-wide verification script (`npm run verify:recipes`) that validates every `recipes.json` link resolves cleanly without console errors and passes CLI determinism checks.
3. Run `npm run validate` and `npm run build` in `Math/`.

---

## 5. Definition of Done (Per Experiment)

- [ ] **Testable Configs:** `tools/cli.mjs` supports `run`, `sweep`, and `verify` and accepts/emits canonical `cognotik-math-config/v1` envelopes and `#...` share URLs.
- [ ] **Empirically Confirmed Recipes:** `docs/education/recipes.json` contains 4–8 verified configurations covering baseline, emergent regimes, transitions, and edge cases, all passing `verify --recipes`.
- [ ] **Linked Documentation:** `docs/education/01-background.md` through `05-series-plan.md` explain the configurations, effects, and dynamics, with clickable live URLs for every recipe and passing `markdownlint-cli2`.
- [ ] **Automated Narrated Video:** `demo/series/*/video.mp4` (+ `.srt`, `.vtt`) renders cleanly via `npm run demo:series` and probes valid with `ffprobe`.
- [ ] **Readable, Config-Linked HTML Report:** Every episode's `demo/series/<ep>/index.html` displays clean screenshots, narrative explanation/transcript, non-default parameter badges, and working **Open in Experiment** / **Launch Autoplay** / **Copy Config JSON** links that reproduce each demonstrated state in a fresh tab.
- [ ] **Clean Validation:** `demo:series:fast` passes with 100% `PASS` section badges, and `Math/` passes `npm run validate` and `npm run build`.
