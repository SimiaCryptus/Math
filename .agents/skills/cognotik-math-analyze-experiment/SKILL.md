---
name: cognotik-math-analyze-experiment
description: >-
  Use this skill when the user asks to analyze an experiment or lab in this
  repository. Produces four structured documents in the experiment's docs/
  directory: (1) algorithm and mathematical formulation, (2) prior and related
  work research, (3) a Node.js/Playwright headless CLI automation plan, and
  (4) a research and experiment agenda toward a publishable paper.
---

# Analyze Experiment

Produce a comprehensive four-document research and engineering analysis for any
experiment or lab in this repository.

## Output Files

Unless the user specifies a different output path, write all four documents into
`<experiment_dir>/docs/`:

1. `<experiment_dir>/docs/algorithm-and-math.md` — Formal math, algorithm, and
   code-to-theory mapping.
1. `<experiment_dir>/docs/prior-work.md` — Verified literature review, related
   implementations, and novelty positioning.
1. `<experiment_dir>/docs/cli-plan.md` — Architectural plan for headless data
   collection via Node.js and/or Playwright.
1. `<experiment_dir>/docs/research-agenda.md` — Hypotheses, experimental suites,
   metrics, and blueprint for a publishable paper.

Never overwrite existing root documents such as `README.md`, `idea.md`,
`plan.md`, `theory.md`, or `paper.md`; read them as primary context and note
how the new documents build on or clarify them.

## Workflow

### Phase 0: Locate and Inspect the Experiment

1. Resolve `<experiment_dir>`:
   - If given a path, verify it exists.
   - If given an experiment name or id, look it up in `manifest.json` (fields
     `id`, `title`, `dir`).
1. Inventory all files in `<experiment_dir>`:
   - Metadata and prose: `entry.json`, `README.md`, `package.json`, and any
     existing `*.md` files (`idea.md`, `theory.md`, `plan.md`, `paper.md`,
     `docs/*`).
   - Source code: `index.html`, `js/`, `src/`, `css/`, shaders, Web Workers,
     WASM, `tools/`, and `test/`.
1. Read the core simulation, math, and UI-control code thoroughly before writing
   any document. Record:
   - Exact mathematical state variables, parameters, defaults, and UI ranges.
   - Update loops, discretization/integration methods, and stopping criteria.
   - Observables and metrics currently computed or rendered.
   - Browser/DOM/Canvas/WebGL/WebGPU/Worker couplings and randomness sources
     (`Math.random` vs. seeded PRNG).

### Phase 1: Document 1 — Algorithm and Mathematics

Read [references/algorithm-and-math-guide.md](./references/algorithm-and-math-guide.md)
and write `<experiment_dir>/docs/algorithm-and-math.md`.

Key requirements:

- Ground every equation and algorithmic step in the actual source code, citing
  file paths and function/symbol names.
- Explicitly flag any discrepancy between existing prose (`README.md`,
  `idea.md`) and the implemented code.
- Include a complete symbol/notation table, mathematical formulation in LaTeX,
  step-by-step pseudocode, complexity analysis, and numerical stability /
  determinism notes.

### Phase 2: Document 2 — Prior and Related Work

Read [references/prior-work-guide.md](./references/prior-work-guide.md) and
write `<experiment_dir>/docs/prior-work.md`.

Key requirements:

- Use web search to find genuine foundational papers, textbooks, related
  mathematical models, and comparable open-source labs/software.
- Verify every citation (authors, year, title, venue/arXiv/DOI/URL). Never
  fabricate references; if a bibliographic detail cannot be verified, state so
  explicitly.
- Include a comparative matrix contrasting this lab against prior work and a
  candid assessment of what is standard vs. potentially novel.

### Phase 3: Document 3 — Headless CLI and Automation Plan

Read [references/cli-plan-guide.md](./references/cli-plan-guide.md) and write
`<experiment_dir>/docs/cli-plan.md`.

Key requirements:

- Recommend a concrete runtime strategy (**Pure Node.js**, **Playwright**, or
  **Hybrid**) justified by the exact browser couplings found in Phase 0.
- Specify the minimal decoupling/refactoring seams needed without breaking the
  interactive web UI.
- Define the exact CLI surface (subcommands, flags mapped to the experiment's
  actual parameters, config schema, exit codes), determinism/seeding design,
  structured output schemas (JSONL/CSV/artifacts), and smoke-test plan.

### Phase 4: Document 4 — Publishable Research and Experiment Agenda

Read [references/research-agenda-guide.md](./references/research-agenda-guide.md)
and write `<experiment_dir>/docs/research-agenda.md`.

Key requirements:

- Connect directly to the mathematical properties in Document 1, the literature
  gaps in Document 2, and the CLI capabilities planned in Document 3.
- Propose falsifiable research hypotheses, concrete experimental suites
  (parameter sweeps, phase diagrams, scaling laws, baselines/ablations),
  statistical methods, target figures/tables, and analytical/theoretical
  extensions.
- Identify realistic target venues, draft a section-by-section paper blueprint,
  and outline risks/threats to validity and a phased execution roadmap.

## Validation

Before finishing:

1. Confirm all four files exist under `<experiment_dir>/docs/` and are complete.
1. Cross-check consistency across all four documents:
   - Parameter names and defaults in Document 1 match CLI flags in Document 3
     and sweep grids in Document 4.
   - Literature gaps identified in Document 2 motivate the hypotheses in
     Document 4.
   - All file paths and function names cited in Documents 1 and 3 exist in the
     experiment directory.
1. Run markdown lint on the new documents and resolve any issues:

```bash
npx markdownlint-cli2 --no-globs "<experiment_dir>/docs/*.md"
```
