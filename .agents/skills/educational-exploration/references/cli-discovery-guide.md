# Guide: Building and Experimenting with the CLI

Target artifacts:

- Working CLI script: `<experiment_dir>/tools/cli.mjs` (or existing CLI extended)
- Discovery report: `<experiment_dir>/docs/education/02-cli-and-discovery.md`

## Purpose

Build a reliable, deterministic headless CLI for the project, use it to
systematically explore the parameter space, and **empirically confirm** exact
parameter settings (and seeds) that reliably reveal interesting, distinct
phenomena—verified to be reproducible in the live web UI.

## Part A: Building or Extending the Working CLI

1. **Choose the Runtime Strategy** (if `docs/cli-plan.md` already exists, start
   from its architecture):
   - **Pure Node.js:** Best when simulation math is pure JS/TS or cleanly
     extractable into an ES module. Fastest for broad parameter sweeps.
   - **Playwright Headless Browser:** Best when the simulation depends on
     WebGL/WebGPU shaders, Canvas 2D pixel readback, or DOM layout.
   - **Hybrid (Node.js Engine + Playwright Parity/Snapshots):** Run broad sweeps
     in Node.js, then confirm finalist parameter recipes directly in the live
     web UI via Playwright.
1. **Minimal Decoupling Without Breaking the UI:**
   - Extract or import only the seams needed to step the simulation headlessly.
   - Keep `index.html` and interactive browser behavior 100% intact.
   - If the simulation uses `Math.random()`, inject a lightweight seeded PRNG
     (e.g., Mulberry32) controlled by `--seed` (defaulting to deterministic
     behavior in CLI mode and preserving interactive UX in the browser).
   - Ensure fixed-timestep stepping so results do not depend on wall-clock FPS.
1. **Required CLI Capabilities:**
   - `run` — Execute a single parameter configuration for `--steps` (or
     `--duration`), printing structured JSON metrics/summary (and optional
     time-series via `--sample-every`).
   - `sweep` — Evaluate a grid or list of parameter combinations across one or
     more seeds, emitting JSONL or CSV summary rows so interesting regimes can
     be ranked and compared programmatically.
   - Optional `verify` / `snapshot` — Confirm parity between CLI metrics and
     the live web UI, or capture quick diagnostic frames.
   - Map CLI flags directly to the real UI parameter names and defaults.
1. **Smoke-Test the CLI Before Sweeping:**
   - **Determinism check:** Running `run` twice with the same parameters and
     `--seed` yields identical output.
   - **Sanity check:** Default UI parameters run cleanly without NaN, Infinity,
     or unhandled exceptions.

## Part B: Empirical Exploration Protocol

Run targeted CLI experiments to move beyond guesswork and **prove** which
parameter settings produce the best educational demonstrations:

1. **Define Quantitative Interest Signals:**
   Choose 3–6 observables suited to the system that distinguish boring regimes
   (instant decay, static equilibrium, numerical blow-up) from rich regimes
   (sustained oscillation, bifurcations, traveling waves, clustering, chaos,
   symmetry breaking, multi-scale patterns, slow transients).
1. **Run Structured Probes:**
   - **Baseline probe:** Run the app's default settings and any built-in presets
     to establish reference metrics.
   - **Coarse parameter sweep:** Scan the primary control parameters across
     their actual UI bounds to map out qualitative regimes.
   - **Boundary & transition refinement:** Zoom in around sharp changes in
     observables (phase transitions, stability thresholds, bifurcation points).
   - **Seed & robustness check:** Test each candidate setting across multiple
     seeds (if stochastic) to distinguish reliable phenomena from lucky
     one-off initializations; if a specific seed is especially clear, record it.
1. **Verify UI Reachability & Pacing:**
   For every finalist parameter recipe, confirm:
   - Every parameter value is reachable via the actual UI controls (respecting
     slider min/max/step or input precision).
   - The phenomenon becomes visually unmistakable within an interactive
     timeframe (typically 5–30 seconds of live viewing).
   - It is genuinely the mathematical/physical phenomenon—not a numerical
     instability or clipping artifact (unless an instability itself is being
     taught intentionally as a cautionary regime).

## Part C: Required Sections for `02-cli-and-discovery.md`

1. **CLI Architecture & Quickstart**
   - Chosen runtime strategy (Pure Node.js / Playwright / Hybrid) and why.
   - Files created or modified (e.g., `tools/cli.mjs`, refactored core module),
     noting zero regressions to the web UI.
   - Exact CLI invocation examples (`run`, `sweep`), full flag reference table
     mapped to UI controls, and determinism/seeding notes.

1. **Exploration Design & Observables**
   - List of quantitative metrics computed by the CLI and what each metric
     detects.
   - Summary of the sweeps and targeted probes executed (parameter ranges,
     step counts, seeds, and exact commands run).

1. **Parameter Space Map**
   - Concise table or ASCII/Mermaid regime diagram summarizing how the system's
     behavior changes across the explored parameter space.

1. **Confirmed Parameter Recipes**
   - Master table of the 4–8 confirmed interesting settings ready for
     `03-phenomena-catalog.md`, `04-ui-experiments.md`, and the video series:
     - **Recipe ID & Phenomenon Name**
     - **Exact Parameters & Seed** (matching UI controls)
     - **Reproducible CLI Command**
     - **Key Observed Metrics** (actual numbers from CLI output)
     - **UI Verification Status** (reachable in UI, approximate time to emerge)

1. **Rejected Candidates, Numerical Artifacts & Caveats**
   - Briefly document interesting-looking metric spikes that turned out to be
     numerical blow-up, grid aliasing, extreme slowness, or seed fragility—so
     future educators and readers know where the pitfalls are.
