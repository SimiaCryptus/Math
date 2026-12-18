---
name: cognotik-math-educational-exploration
description: >-
  Use this skill when the user wants to turn a project, experiment, or lab in
  this repository into a complete educational exploration. Captures needed
  background knowledge, builds and experiments with a headless CLI to confirm
  interesting parameter settings and phenomena, documents the phenomena and
  hands-on UI experiments for readers, and plans and executes a Playwright
  narrated video and walkthrough series.
---

# Educational Exploration

Transform any experiment or interactive lab in this repository into a cohesive,
verified **educational exploration**: accessible background material, an
empirically tested headless CLI, a catalog of confirmed phenomena, hands-on UI
experiments for readers, and an automated Playwright narrated video and HTML
walkthrough series.

This skill builds on the code-grounded rigor of `cognotik-math-analyze-experiment` and the
recording pipeline of `cognotik-math-playwright-demo-series`, oriented around teaching,
discovery, and interactive demonstration rather than academic paper writing.

## Output Layout

Unless the user specifies different paths, organize outputs under
`<experiment_dir>/`:

```text
<experiment_dir>/
├── docs/
│   └── education/
│       ├── README.md                 # Series hub linking all docs and video episodes
│       ├── 01-background.md          # Prerequisites, intuition, math, and control panel guide
│       ├── 02-cli-and-discovery.md   # CLI design, sweeps run, and confirmed parameter recipes
│       ├── 03-phenomena-catalog.md   # Documented phenomena, visual signatures, and explanations
│       ├── 04-ui-experiments.md      # Guided Predict-Observe-Explain labs for the reader
│       └── 05-series-plan.md         # Episode-by-episode video & walkthrough storyboard
├── tools/
│   └── cli.mjs                       # Working headless CLI (or existing CLI extended)
├── e2e/                              # Playwright narrated series harness & episode specs
└── demo/
    └── series/
        ├── index.html                # Generated multi-episode video & walkthrough hub
        └── 01-<slug>/                # Episode HTML report, video.mp4, .srt, .vtt, screenshots/
```

Rules for existing files:

- Never overwrite root documents (`README.md`, `idea.md`, `plan.md`,
  `theory.md`, `paper.md`) or existing `docs/algorithm-and-math.md`,
  `docs/prior-work.md`, `docs/cli-plan.md`, and `docs/research-agenda.md`.
- If `cognotik-math-analyze-experiment` documents already exist in `<experiment_dir>/docs/`,
  read and build on them (e.g., reuse the math specification and CLI strategy)
  rather than redoing work from scratch.
- If the user asks to stop at a specific milestone (for example, planning only or
  documents without video rendering), stop cleanly after that phase and note
  what remains.

## Workflow

### Phase 0: Locate and Inspect the Project

1. Resolve `<experiment_dir>`:
   - If given a path, verify it exists.
   - If given a name or id, look it up in `manifest.json` (`id`, `title`,
     `dir`).
1. Inventory all files in `<experiment_dir>`:
   - Prose and metadata: `entry.json`, `README.md`, `package.json`, existing
     `*.md` files, and any prior `docs/*`.
   - Source code: `index.html`, `js/`, `src/`, `css/`, shaders, Web Workers,
     WASM, `tools/`, `e2e/`, and `test/`.
1. Read the core simulation, math, and UI-control code thoroughly before writing
   or coding anything. Record:
   - Exact state variables, governing rules, parameters, defaults, presets, and
     UI control labels/ranges.
   - Update loops, integration/stepping methods, and stopping or reset logic.
   - Visual outputs, charts, readouts, and browser/DOM/WebGL/Worker couplings.
   - Randomness sources (`Math.random()` vs. seeded PRNG) and whether the UI
     supports URL parameters or deterministic seeding.

### Phase 1: Capture Needed Background Knowledge

Read [references/background-guide.md](./references/background-guide.md) and
write `<experiment_dir>/docs/education/01-background.md`.

Key requirements:

- Build from intuition and mental models to the actual governing mathematics
  (in LaTeX), grounded in the real source code.
- Translate every UI control and visual element into plain-language concepts so
  a learner knows what each knob means.
- Flag any simplifications or discrepancies between prose docs and actual code.
- Verify any cited further-reading resources via web search; never fabricate
  references.

### Phase 2: Build Out and Experiment with the CLI

Read [references/cli-discovery-guide.md](./references/cli-discovery-guide.md),
build or extend the headless CLI, run empirical parameter explorations, and
write `<experiment_dir>/docs/education/02-cli-and-discovery.md`.

Key requirements:

- Choose the right runtime strategy (**Pure Node.js**, **Playwright**, or
  **Hybrid**) based on Phase 0 couplings, keeping the web UI 100% intact.
- Implement a clean, deterministic CLI (e.g., `<experiment_dir>/tools/cli.mjs`)
  with `run` and `sweep` subcommands mapped directly to the project's real
  parameters and seeded PRNG where needed.
- Run systematic sweeps and targeted probes to discover and **empirically
  confirm** parameter settings (and seeds) that produce distinct, visually
  compelling phenomena.
- Verify that every confirmed parameter setting is reachable through the web UI
  controls and unfolds cleanly within interactive timeframes.
- Keep large sweep data dumps out of git (add `results/` or scratch output paths
  to `.gitignore` if generated).

### Phase 3: Document the Phenomena

Read [references/phenomena-catalog-guide.md](./references/phenomena-catalog-guide.md)
and write `<experiment_dir>/docs/education/03-phenomena-catalog.md`.

Key requirements:

- Catalog 4–8 confirmed, distinct phenomena (covering baseline behavior,
  striking emergent regimes, transitions/bifurcations, and instructive edge
  cases).
- Ground every entry in an exact parameter recipe, quantitative evidence from
  the Phase 2 CLI runs, a vivid visual description, and an accessible
  explanation tied back to `01-background.md`.
- Show how neighboring regimes connect (what happens when you push a parameter
  slightly past a threshold).

### Phase 4: Document Hands-On UI Experiments for the Reader

Read [references/ui-experiments-guide.md](./references/ui-experiments-guide.md)
and write `<experiment_dir>/docs/education/04-ui-experiments.md`.

Key requirements:

- Design 4–7 structured, hands-on lab activities ordered from introductory to
  advanced using a **Predict → Observe → Explain → Go Further** flow.
- Reference exact UI control labels, slider values, presets, and buttons
  verified against the live DOM/HTML.
- Include timing cues ("let it run for ~10 seconds") and troubleshooting tips so
  readers succeed on the first try.

### Phase 5: Plan the Educational Video and Walkthrough Series

Read [references/video-series-guide.md](./references/video-series-guide.md) and
write `<experiment_dir>/docs/education/05-series-plan.md`.

Key requirements:

- Map the background concepts (`01-background.md`), confirmed phenomena
  (`03-phenomena-catalog.md`), and reader labs (`04-ui-experiments.md`) into a
  coherent 3–8 episode curriculum (45–120 seconds per episode).
- Specify each episode's learning objective, exact confirmed parameter settings,
  beat-by-beat narration script outline, UI interactions, simulation settle
  points, and screenshot captures.

### Phase 6: Execute the Playwright Educational Video Series

Read and follow the
[cognotik-math-playwright-demo-series](../cognotik-math-playwright-demo-series/SKILL.md) skill (and its
templates in `../cognotik-math-playwright-demo-series/resources/` and patterns in
`../cognotik-math-playwright-demo-series/references/episode-patterns.md`), together with the
simulation-specific guidance in
[references/video-series-guide.md](./references/video-series-guide.md).

Key requirements:

- Scaffold `<experiment_dir>/e2e/` and `<experiment_dir>/demo/` by copying the
  reusable templates from `../cognotik-math-playwright-demo-series/resources/` (do not invent
  a parallel recording stack).
- Build `e2e/fixtures/demoHarness.ts` to serve the experiment locally on an
  ephemeral port, prerender TTS lines, and handle deterministic seeding.
- Author `e2e/demos/01-<slug>.spec.ts` through `NN-<slug>.spec.ts` matching
  `05-series-plan.md`, driving the live UI to the CLI-confirmed parameter
  settings, pacing narration with `say()` and `speakDuring()`, and capturing
  clean screenshots with `demo.capture()`.
- Validate with a fast headless pass first (`DEMO_VIDEO=0`), then record the
  full narrated series (`DEMO_VIDEO=1`) and generate `demo/series/index.html`.
- Ensure `e2e/.tts-cache/` and `e2e/test-results/` are git-ignored.

### Phase 7: Assemble the Exploration Hub and Validate

1. Write `<experiment_dir>/docs/education/README.md` as a clear entry point
   linking all five educational documents, the CLI quickstart, and the generated
   video series hub (`../../demo/series/index.html`) plus each episode's title
   and summary.
1. Cross-check consistency across every artifact:
   - Parameter names, defaults, and ranges match across `01-background.md`,
     `tools/cli.mjs`, `02-cli-and-discovery.md`, `03-phenomena-catalog.md`,
     `04-ui-experiments.md`, `05-series-plan.md`, and `e2e/demos/*.spec.ts`.
   - Every confirmed parameter recipe in `03-phenomena-catalog.md` and
     `04-ui-experiments.md` was actually verified via the CLI and/or Playwright.
   - All file paths, UI labels, and symbol names exist in `<experiment_dir>`.
1. Verify outputs mechanically:
   - Run the CLI determinism smoke check (same seed produces identical metrics).
   - Run `npm run demo:series:fast` (or verify the full recorded `demo:series`
     pass) and probe generated `demo/series/*/video.mp4` files with `ffprobe`
     when video recording was executed.
   - Run markdown lint on all generated educational documents and resolve any
     issues:

```bash
npx markdownlint-cli2 --no-globs "<experiment_dir>/docs/education/*.md"
```
