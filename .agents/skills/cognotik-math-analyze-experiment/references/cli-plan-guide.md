# Guide: Headless CLI and Automation Plan Document

Target file: `<experiment_dir>/docs/cli-plan.md`

## Purpose

Design an actionable, reproducible command-line interface (CLI) and headless
execution harness—using **Node.js**, **Playwright**, or a **Hybrid** of
both—so the experiment can be run in batch mode to gather quantitative data,
sweep parameters, and capture visual artifacts without manual browser
interaction.

## Required Sections

1. **Architecture & Runtime Strategy**
   - Audit every browser dependency found in the experiment's source files:
     DOM reads/writes, `requestAnimationFrame`, Canvas 2D, WebGL/WebGPU
     shaders, Web Audio, Web Workers, `localStorage`, `window`/`document`
     globals.
   - Choose and justify one primary strategy:
     - **Pure Node.js:** Best when simulation math is pure JS/TS (or easily
       extracted into an ES module) and high-throughput sweeps are needed.
     - **Playwright Headless Browser:** Best when simulation runs on GPU
       shaders (WebGL/WebGPU), depends on Canvas pixel readback / DOM layout,
       or requires pixel-exact visual parity with the live web app.
     - **Hybrid (Node.js Engine + Playwright Verifier/Renderer):** Node.js runs
       large parameter sweeps; Playwright validates UI parity and captures
       publication figures/videos.
   - Include a concise trade-off table (throughput, refactoring effort, GPU
     support, parity risk).

1. **Code Decoupling & Refactoring Plan**
   - List exact files and symbols to extract or wrap (e.g., moving core step
     logic into `src/core/engine.js` or exposing a `window.__LAB_API__` hook
     for Playwright).
   - Specify how to keep `index.html` and the interactive UI 100% functional
     with zero behavioral regressions.
   - Note any required packages (`commander` or `node:util` `parseArgs`,
     `playwright`, `canvas` / `sharp`, worker threads) and `package.json`
     scripts.

1. **CLI Specification**
   - Proposed invocation (e.g., `node tools/cli.mjs <subcommand> [options]` or
     `npm run cli -- ...`).
   - Subcommands tailored to this experiment, typically covering:
     - `run` — Execute a single configured simulation and emit metrics/state.
     - `sweep` — Execute a parameter grid or Latin-hypercube / Monte Carlo
       batch across seeds and parameter combinations (with `--concurrency`).
     - `render` / `snapshot` — Capture deterministic PNG/SVG frames or short
       videos (via Playwright or offscreen canvas) for key regimes.
     - `verify` — Run parity checks (e.g., Node.js core vs. Playwright live
       page) and invariant assertions.
   - Full flag reference table mapping directly to the mathematical parameters
     documented in `docs/algorithm-and-math.md`, plus standard flags:
     `--config`, `--seed`, `--steps`, `--sample-every`, `--out`, `--format`
     (`jsonl` | `csv` | `json`), `--headless`, `--timeout`, `--quiet`.
   - Example JSON config schema for `sweep` jobs and standard exit codes.

1. **Determinism, Reproducibility & Observability**
   - PRNG replacement/injection plan if the codebase currently calls
     `Math.random()` (e.g., Mulberry32 or xoshiro128\*\* seeded by `--seed`).
   - Fixed-timestep vs. frame-delta handling so results are independent of wall
     clock or FPS.
   - Run manifest (`run-meta.json`) recording git commit SHA, timestamp,
     Node/Playwright versions, full parameter payload, and wall-clock runtime.

1. **Data Output Schema**
   - Exact schema for time-series rows (`timeseries.jsonl` / `.csv`) and
     per-run summary rows (`summary.jsonl` / `.csv`), naming every observable
     metric to be recorded.
   - Directory layout for batch outputs (e.g., `results/<run-id>/...`) and
     `.gitignore` guidance so large data dumps are not accidentally committed.

1. **Implementation & Verification Checklist**
   - Phased build steps (MVP single-run CLI -> sweep runner -> Playwright
     visual/parity harness).
   - Concrete smoke-test commands and expected assertions (determinism check:
     same seed yields identical output; invariant check; performance budget).
