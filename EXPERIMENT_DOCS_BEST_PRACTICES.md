# Math Experiment Collection — Documentation Curation & Presentation Best Practices

> **Purpose:** This document establishes the canonical standard for curating, structuring, and presenting documentation across all experiments in `Math/experiments/`. Because these experiments explore technical, niche, and unconventional mathematical systems, clear progressive-depth documentation is essential to making them understandable, reproducible, and compelling.
>
> Companion standard: [EXPERIMENT_UI_BEST_PRACTICES.md](EXPERIMENT_UI_BEST_PRACTICES.md) (interactive UI, layout, and controls).

---

## 1. Why This Standard Exists

Every experiment in `Math/experiments/` investigates an unusual mathematical or physical mechanism — such as $\mathbb{Z}_2$ orientation covers on polygon lattices, exact-CCD differentiable mesh shrink-wrapping, PID-regulated cellular automata, finite dipolar rotor energy landscapes, or circular restricted three-body slingshot fields. Without curated context, a visitor opening a live canvas sees intriguing motion but cannot tell:

- **What am I looking at?** (What do the shapes, colors, vectors, and numbers represent?)
- **Why is this interesting or unconventional?** (How does it differ from textbook models?)
- **What should I try first?** (Which knobs produce striking regimes or phase transitions?)
- **How does it actually work under the hood?** (Exact equations, algorithms, and code mapping.)
- **What did we discover?** (Empirical sweeps, confirmed phenomena, working results, and formal reports.)

At the same time, our repository already has strong building blocks — five experiments have full `docs/` + `results/` research suites and/or `docs/education/` guides, all 13 have `demo/series/` walkthroughs, `Math/glossary/` provides a 15-domain terminology dictionary, and `scripts/generate-seo-pages.cjs` compiles `companion/<id>/index.html` landing pages with **Overview**, **Paper Draft**, and **Demo Series** tabs. However, coverage across the 13 experiments is uneven, raw author notes (`idea.md`, `plan.md`) are mixed with reader-facing prose, and several finished reports are not surfaced in `entry.json` or inside the live experiment UI.

### The Progressive-Depth Documentation Pyramid

Every experiment's documentation MUST serve readers at four progressive depths, so novices are never dropped into a dense wall of equations and researchers can drill straight to code-grounded proofs and raw data:

| Layer                                         | Reader Goal                                                                  | Time      | Primary Artifacts                                                                                                 |
| --------------------------------------------- | ---------------------------------------------------------------------------- | --------- | ----------------------------------------------------------------------------------------------------------------- |
| **Layer 0 — Hook**                            | Understand what it is in one glance and start playing                        | 30 sec    | `entry.json` (`description`), in-app **About** tab, `demo/demo.mp4`                                               |
| **Layer 1 — Background & Guided Exploration** | Build intuition, decode the UI/visuals, run hands-on experiments             | 5–15 min  | `README.md`, `docs/education/01-background.md`, `03-phenomena-catalog.md`, `04-ui-experiments.md`, `demo/series/` |
| **Layer 2 — Technical Specification**         | Verify exact equations, algorithms, code-to-theory mapping, and prior work   | 15–45 min | `docs/algorithm-and-math.md`, `docs/prior-work.md`, `docs/cli-plan.md`, `tools/cli.mjs`                           |
| **Layer 3 — Working Results & Paper**         | Inspect empirical sweeps, statistical findings, figures, and reproducibility | 30+ min   | `results/` (`report.html`, `agenda-data.json`, `figures/`), `docs/research-agenda.md`, `docs/paper.md`            |

---

## 2. Canonical Directory & File Layout

Standardize every experiment under `Math/experiments/<slug>/` around this documentation layout:

```text
Math/experiments/<slug>/
├── entry.json                       # Site metadata source of truth (description, readme, paper, demo, video, tags)
├── README.md                        # Curated front door (rendered as Companion "Overview" tab)
├── docs/
│   ├── algorithm-and-math.md        # Formal math, algorithm, symbol table, and code-to-theory mapping
│   ├── prior-work.md                # Verified literature review, comparative matrix, novelty positioning
│   ├── cli-plan.md                  # Headless CLI architecture, parameter schema, determinism design
│   ├── research-agenda.md           # Hypotheses, experimental suites, metrics, paper blueprint
│   ├── paper.md                     # Synthesized research manuscript (rendered as Companion "Paper Draft" tab)
│   └── education/
│       ├── README.md                # Educational hub linking guides, CLI quickstart, and demo episodes
│       ├── 01-background.md         # Intuition, mental models, gentle math, visual & control-panel decoder
│       ├── 02-cli-and-discovery.md  # Empirical CLI sweeps and confirmed parameter recipes
│       ├── 03-phenomena-catalog.md  # Field guide to 4–8 confirmed regimes/phenomena with recipes & metrics
│       ├── 04-ui-experiments.md     # 4–7 guided Predict → Observe → Explain browser labs
│       └── 05-series-plan.md        # Episode-by-episode narrated video & walkthrough curriculum
├── results/
│   └── <suite>/
│       ├── report.html              # Self-contained automated experimental report (when generated)
│       ├── agenda-data.json         # Structured summary dataset backing paper tables/claims
│       └── figures/                 # Exported crisp vector/raster figures (.svg, .png)
├── tools/
│   └── cli.mjs                      # Deterministic headless CLI for verification and parameter sweeps
└── demo/
    ├── demo.mp4                     # Short showcase video
    └── series/
        └── index.html               # Multi-episode narrated walkthrough & screenshot hub
```

### Handling Author Scratchpads (`idea.md`, `plan.md`, `notes.md`, `arch.md`)

Many experiments begin with informal brainstorm or design notes (`idea.md`, `plan.md`, `notes.md`, `math_outline.md`, `Equipotential_idea.md`).

- **Preserve, do not delete** these files — they provide historical provenance and design rationale.
- **Never treat them as user-facing documentation.** Distill their insights into `README.md`, `docs/education/01-background.md`, and `docs/algorithm-and-math.md`, and explicitly flag any place where the implemented code diverged from the original `idea.md`.

---

## 3. Curating Background Information (Making Niche Topics Accessible)

Because our experiments sit outside mainstream textbook demos, background documentation (`README.md` + `docs/education/01-background.md` + `03-phenomena-catalog.md` + `04-ui-experiments.md`) must intentionally bridge the gap from everyday intuition to formal structure.

### 3.1 Intuition Before Formalism

- **Open with a concrete mental model or physical analogy** before introducing symbols or differential equations (e.g., _"imagine a shrink-wrap film tightening around a rigid sculpture without ever piercing it"_, or _"magnetic needles pinned to a pegboard that are free to spin"_).
- **State the core twist early:** In 1–2 sentences, explain _what makes this experiment unconventional_ compared to the nearest familiar concept (e.g., _"unlike Ising spin ice where spins are binary, these dipoles rotate continuously on $S^1$ with open boundaries"_).
- **Ramp prerequisites explicitly:** List what a reader needs to know (e.g., "basic vectors and derivatives — everything else is introduced inline") and link specialized terms to the site-wide glossary (`Math/glossary/index.html`).

### 3.2 Visual Vocabulary ("What Am I Looking At?")

Every experiment's background guide MUST include a short **Visual Decoder** table explaining every visual element on the canvas:

| Visual Element                | Meaning                                        | What Changes to Watch For                         |
| ----------------------------- | ---------------------------------------------- | ------------------------------------------------- |
| Color / hue / opacity         | Physical or mathematical quantity encoded      | Saturation, phase boundaries, sign flips          |
| Geometry / wireframe / arrows | State variables, constraints, or vector fields | Symmetry breaking, convergence, singularities     |
| HUD Telemetry & Metrics       | Live scalar observables                        | Conservation laws, monotone descent, bifurcations |

### 3.3 Control Panel Decoder

Pair every experiment's standardized `.exp-settings-popup` tabs and sections with a plain-language **Control Guide** in `01-background.md`:

- Reference the **exact UI tab, section, and control label** (e.g., _Simulation → Constraints & Topology → `δ_safe`_).
- Explain what happens visually when you push each knob **low** vs. **high**, not just its mathematical symbol name.

### 3.4 Guided Hands-On Recipes & Phenomena Catalog

Readers understand unconventional systems fastest by _seeing_ distinct regimes happen under their own hands:

- **Phenomena Catalog (`03-phenomena-catalog.md`):** Document **4–8 empirically confirmed regimes** covering baseline behavior, striking emergent patterns, phase transitions/bifurcations, and instructive failure/edge cases. Every entry MUST include an exact parameter recipe, quantitative signature from CLI/simulation runs, visual description, and explanation tied back to `01-background.md`.
- **Guided Labs (`04-ui-experiments.md`):** Provide **4–7 browser activities** ordered from introductory to advanced using the **Predict → Observe → Explain → Go Further** structure, complete with exact UI steps, timing cues (_"let it run ~150 steps"_), and troubleshooting tips.

---

## 4. Curating Technical Details (Rigorous & Code-Grounded)

Technical documentation (`docs/algorithm-and-math.md`, `docs/prior-work.md`, `docs/cli-plan.md`) exists so engineers, mathematicians, and future contributors can verify every claim directly against the implementation.

### 4.1 Code-to-Theory Grounding (`docs/algorithm-and-math.md`)

1. **Every equation MUST map to code:** Cite exact relative file paths and function/symbol names (e.g., `js/mesh-energy.js` → `MeshEnergy.energy()`).
2. **Complete Symbol & Parameter Table:** Include symbol (LaTeX), code variable/config key, UI label, default value, valid range, and physical/mathematical meaning.
3. **Discrepancy Audit:** Explicitly call out any approximation, clamp, heuristic, or mismatch between informal prose (`README.md`, `idea.md`) and the actual code.
4. **Algorithmic & Numerical Notes:** Include step-by-step pseudocode for the update loop, time/space complexity per step, numerical stability limits (CFL conditions, integrator symplectic properties, energy drift), and randomness/determinism notes (`Math.random()` vs. seeded PRNG).

### 4.2 Prior Work & Honest Novelty Positioning (`docs/prior-work.md`)

- **Verify every citation** (authors, year, title, venue/arXiv/DOI/URL). Never fabricate bibliographic entries; mark any unverified detail explicitly.
- **Include a Comparative Matrix** contrasting the experiment against foundational papers, textbook models, and comparable open-source labs.
- **Be candid about novelty:** Clearly separate standard mathematical machinery from the experiment's specific twist, parameterization, or empirical questions.

### 4.3 Reproducible Headless CLI (`docs/cli-plan.md` & `tools/cli.mjs`)

- Document the runtime strategy (**Pure Node.js**, **Playwright**, or **Hybrid**) and exact CLI subcommands (`verify`, `run`, `sweep`) so every confirmed phenomenon and paper figure can be regenerated deterministically from the command line.

---

## 5. Curating Working Results & Research Reports

When an experiment has completed empirical runs, sweeps, or a formal report (`results/` + `docs/paper.md`), present the findings with scientific rigor and high scannability.

### 5.1 Document & Data Provenance Map

Every `docs/paper.md` (and any results summary) MUST open with a **Document & Data Map** callout linking the exact artifacts and provenance:

```markdown
> **Document & Data Map.** This report synthesizes [results/agenda/report.html](../results/agenda/report.html)
> and [results/agenda/agenda-data.json](../results/agenda/agenda-data.json) (Suites 1–5 executed via
> `tools/run-agenda.mjs`, 6 vector figures in `results/agenda/figures/`, generated `YYYY-MM-DD`,
> Node `v22.x`, Git SHA `<sha>`, wall time `<N> s`).
```

### 5.2 Structured Findings & Honest Epistemics

- **Pre-Registered Hypotheses (`H1`–`Hn`):** State each hypothesis up front and report its verdict transparently — **Confirmed**, **Mixed**, or **Refuted** — alongside quantitative evidence (point estimates, 95% confidence intervals, effect sizes, sample sizes, and statistical tests). Refuted and mixed hypotheses are often the most scientifically valuable results!
- **Visual Results First:** Export publication-quality figures (`.svg` preferred for crisp scaling across dark/light themes, `.png` for dense rasters) into `results/<suite>/figures/`. Embed 2–4 signature figures in `docs/paper.md` and 1–2 headline figures in `README.md` with self-contained captions.
- **Reproducibility & Git Hygiene:** Commit curated summary datasets (`agenda-data.json`), self-contained HTML reports, and exported figures; `.gitignore` multi-megabyte raw sweep dumps and temporary caches (`e2e/.tts-cache/`).

---

## 6. Presentation Across the Three User Surfaces

Great documentation fails if readers never find it. Every experiment presents its curated docs across **three synchronized surfaces**:

### Surface 1 — Curated `README.md` (Rendered as Companion "Overview" Tab)

`Math/scripts/generate-seo-pages.cjs` compiles each experiment's `README.md` at build time into the **Overview** tab of `companion/<id>/index.html`. Therefore, `README.md` MUST be written as a polished, reader-facing front door — not an internal developer scratchpad.

**Canonical `README.md` Section Template:**

1. **Title & One-Sentence Hook** — Plain-language summary of what the system does and why it is fascinating.
2. **What You're Seeing (Quick Visual Guide)** — Concise 3–5 bullet visual decoder so a reader immediately understands the live canvas.
3. **Try These First (3 Signature Recipes)** — Compact table of 3 curated presets/parameter settings (Name, Settings, What to Watch For) that work immediately in the live UI.
4. **How It Works (Intuition & Core Math)** — 2–3 accessible paragraphs + the 1–3 governing equations in LaTeX, linking to `docs/education/01-background.md` and `docs/algorithm-and-math.md` for full derivations.
5. **Working Results & Key Findings** _(when `results/` or `docs/paper.md` exists)_ — Concise bullet summary of the main empirical findings, 1–2 embedded figures, and a link to the full Paper Draft (`docs/paper.md`).
6. **Documentation & Exploration Map** — Clean table linking every available document (`01-background.md`, `03-phenomena-catalog.md`, `04-ui-experiments.md`, `algorithm-and-math.md`, `prior-work.md`, `paper.md`, `demo/series/index.html`, and `Math/glossary/`).
7. **Running Locally / Headless CLI** — Short reproducible commands (`npm test`, `node tools/cli.mjs ...`) kept at the bottom so technical setup never blocks conceptual understanding.

### Surface 2 — Companion Landing Page (`entry.json` → `companion/<id>/index.html`)

The site build pipeline (`scripts/build-manifest.ts` → `scripts/generate-seo-pages.cjs` + `js/companion-page.js`) already renders standalone SEO-friendly landing pages with **Overview**, **Paper Draft (`?tab=paper`)**, and **Demo Series (`?tab=demo`)** tabs, plus MathJax and Mermaid typesetting.

**Required `entry.json` Standards:**

- Use `description` (not the deprecated `pitch` alias) with a crisp, jargon-light 1–2 sentence summary suitable for catalog cards and `<meta name="description">`.
- Always declare `readme: "README.md"`, `demo: "demo/series/index.html"`, and `video: "demo/demo.mp4"` when present.
- **Explicitly declare `paper: "docs/paper.md"`** whenever a paper/report exists so `generate-seo-pages.cjs` builds the **Paper Draft** tab and adds the `paper` badge in the catalog.
- Include accurate `tags` matching `Math/glossary/` domains for cross-discovery.

**Recommended Pipeline Enhancement (Next Step for `Math/scripts/`):**

- Extend `entry.json` / `manifest_schema.ts` and `generate-seo-pages.cjs` with an optional `background` (or `education`) field pointing to `docs/education/01-background.md` (or `docs/education/README.md`) so every companion page can render a dedicated **Background & Labs (`?tab=learn`)** tab alongside **Overview**, **Paper Draft**, and **Demo Series**.

### Surface 3 — In-App `About` Tab (Inside `.exp-settings-popup`)

Inside the live experiment (`index.html`, standardized by [EXPERIMENT_UI_BEST_PRACTICES.md](EXPERIMENT_UI_BEST_PRACTICES.md)), the **About** tab serves as the in-context bridge to deeper reading without cluttering the canvas:

1. **Overview (`<details open>`):** 2–3 plain-language sentences explaining what is on screen and the core mathematical idea.
2. **Try This (`<details open>`):** 2–3 one-line guided exploration hints (matching the top recipes in `README.md`).
3. **Controls & Shortcuts (`<details>`):** Pointer, touch, and keyboard shortcuts (`Space`, `S`/`,`, drag/pinch, double-click slider).
4. **Further Reading (`<details open>`):** Direct links to the companion landing page (`../../companion/<id>/index.html`), Paper Draft (`../../companion/<id>/index.html?tab=paper`, when available), Demo Video Series (`./demo/series/index.html`), Background Guide (`./docs/education/01-background.md`, when available), and the Math Glossary (`../../glossary/index.html`).

---

## 7. Formatting, Math, Diagrams & Link Conventions

- **MathJax Compatibility:** Use `$...$` for inline math and `$$...$$` on its own lines for display equations. Avoid custom LaTeX macros not supported by standard MathJax v3.
- **Mermaid Diagrams:** Fenced ` ```mermaid ` blocks are automatically rendered on companion landing pages by `generate-seo-pages.cjs` — use them for pipeline architectures, state machines, and update loops.
- **Relative Links:** Always use relative paths inside Markdown (`./docs/paper.md`, `../results/agenda/figures/fig1.svg`) so links resolve identically in GitHub, local previews, and after `rewriteMarkdownLinks()` compiles `companion/<id>/index.html`.
- **Accessibility & Alt Text:** Every embedded image/figure MUST have descriptive `alt` text explaining the takeaway (not just `"figure 1"`).
- **Markdown Linting:** All curated Markdown files MUST pass `npx markdownlint-cli2 --no-globs "<path>"` using `Math/.markdownlint-cli2.jsonc`.

---

## 8. Current Collection Documentation Inventory & Gap Matrix

Audit of all 13 experiments under `Math/experiments/` as of this standard:

| Experiment           | `README.md` |             `docs/` Technical Suite              | `docs/paper.md` | `docs/education/`  | `results/` | `demo/series/` | `entry.json` `paper` Wired? | Priority Next Steps                                                                                             |
| -------------------- | :---------: | :----------------------------------------------: | :-------------: | :----------------: | :--------: | :------------: | :-------------------------: | --------------------------------------------------------------------------------------------------------------- |
| `magnet-lattice`     |     Yes     |                  Complete (4/4)                  |       Yes       | Complete (6 files) |    Yes     |      Yes       |           **No**            | Wire `paper` in `entry.json`; add About-tab deep-dive links; refresh `README.md` to canonical template.         |
| `pentagon`           |     Yes     |                 Complete (4/4+)                  |       Yes       | Complete (6 files) |    Yes     |      Yes       |           **No**            | Wire `paper` in `entry.json`; consolidate extra `docs/` notes in `README.md` map; verify About-tab links.       |
| `pid-ca`             |     Yes     |                  Complete (4/4)                  |       Yes       | Complete (6 files) |    Yes     |      Yes       |           **No**            | Wire `paper` in `entry.json`; add About-tab deep-dive links; ensure `README.md` highlights working results.     |
| `irrational_lattice` |     Yes     |                  Complete (4/4)                  |       Yes       |      Missing       |    Yes     |      Yes       |           **No**            | Wire `paper` in `entry.json`; run `cognotik-math-educational-exploration` (Phases 1–4) for background & labs.   |
| `slingshot-field`    |     Yes     |                  Complete (4/4)                  |       Yes       |      Missing       |    Yes     |      Yes       |           **No**            | Wire `paper` in `entry.json`; run `cognotik-math-educational-exploration` (Phases 1–4) for background & labs.   |
| `mesh`               |     Yes     |    Scratchpads (`math_outline.md`, `idea.md`)    |       No        |      Missing       |     No     |      Yes       |             N/A             | Run `cognotik-math-analyze-experiment` + CLI/results + `docs/education/`; distill scratchpads into `README.md`. |
| `penrose-demo`       |     Yes     |  Scratchpads (`arch.md`, `idea.md`, `plan.md`)   |       No        |      Missing       |     No     |      Yes       |             N/A             | Run `cognotik-math-analyze-experiment` + `docs/education/`; refresh `README.md` with visual decoder & recipes.  |
| `gravitic-portals`   |     Yes     | Scratchpads (`idea.md`, `Equipotential_idea.md`) |       No        |      Missing       |     No     |      Yes       |             N/A             | Run `cognotik-math-analyze-experiment` + `docs/education/`; refresh `README.md` with physics & level guide.     |
| `number-circuits`    |     Yes     |              Scratchpad (`idea.md`)              |       No        |      Missing       |     No     |      Yes       |             N/A             | Run `cognotik-math-analyze-experiment` + CLI/results + `docs/education/`; refresh `README.md`.                  |
| `dihedral`           |     Yes     |                       None                       |       No        |      Missing       |     No     |      Yes       |             N/A             | Full curation: analyze-experiment → CLI/results → paper → educational background & labs.                        |
| `geometric-entropy`  |     Yes     |                       None                       |       No        |      Missing       |     No     |      Yes       |             N/A             | Full curation: analyze-experiment → CLI/results → paper → educational background & labs.                        |
| `gravity`            |     Yes     |                       None                       |       No        |      Missing       |     No     |      Yes       |             N/A             | Full curation: analyze-experiment → CLI/results → paper → educational background & labs.                        |
| `layered_ca`         |     Yes     |                       None                       |       No        |      Missing       |     No     |      Yes       |             N/A             | Full curation: analyze-experiment → CLI/results → paper → educational background & labs.                        |

> **Immediate Quick Win:** Wiring `"paper": "docs/paper.md"` into `entry.json` for the 5 experiments that _already_ have finished papers (`irrational_lattice`, `magnet-lattice`, `pentagon`, `pid-ca`, `slingshot-field`) and rebuilding `manifest.json` + `companion/` immediately unlocks tabbed Paper Draft pages and catalog badges for 5 experiments with zero new writing!

---

## 9. Curation Workflow & Existing Repo Automation

When bringing an experiment up to this standard, execute the pipeline in order using the repository's built-in skills and scripts:

1. **Technical & Research Analysis** — Run the `cognotik-math-analyze-experiment` skill to produce `docs/algorithm-and-math.md`, `docs/prior-work.md`, `docs/cli-plan.md`, and `docs/research-agenda.md` grounded in the live source code.
2. **Headless CLI, Empirical Results & Paper** — Implement `tools/cli.mjs` (and sweep runner), execute the planned suites into `results/`, export crisp `.svg`/`.png` figures, and synthesize `docs/paper.md` with a Document & Data Map and honest hypothesis verdicts.
3. **Educational Background & Hands-On Labs** — Run the `cognotik-math-educational-exploration` skill to create `docs/education/01-background.md` through `05-series-plan.md` + `docs/education/README.md` (building directly on Step 1's math and Step 2's CLI).
4. **Curate the Front Door & In-App Links** — Update `README.md` to the canonical 7-section template (§6, Surface 1), update the live experiment's **About** tab with _Further Reading_ links (§6, Surface 3), and add explicit `description`, `readme`, `paper`, `demo`, `video`, and `tags` to `entry.json`.
5. **Rebuild Site Manifest & Companion Pages** — From `Math/`, rebuild `manifest.json` and `companion/` (`scripts/build-manifest.ts` and `node scripts/generate-seo-pages.cjs`) and verify that Overview, Paper Draft, and Demo Series tabs render cleanly with MathJax and Mermaid.

---

## 10. Definition of Done (Per-Experiment Documentation Checklist)

Before marking an experiment's documentation complete, verify every item:

- [ ] **Accessible Front Door:** `README.md` follows the canonical template (plain-language hook, visual decoder, 3 signature UI recipes, intuition + core math, working results summary, full documentation map).
- [ ] **Background & Labs:** `docs/education/01-background.md`, `03-phenomena-catalog.md`, and `04-ui-experiments.md` exist, match the live `.exp-settings-popup` UI labels, and link niche terms to `Math/glossary/`.
- [ ] **Code-Grounded Technical Spec:** `docs/algorithm-and-math.md` cites exact file paths and symbols, includes a complete parameter/default table, and flags any prose-vs.-code discrepancies.
- [ ] **Verified Prior Work:** `docs/prior-work.md` contains only verified citations, a comparative matrix, and a candid novelty assessment.
- [ ] **Reproducible Working Results:** `docs/paper.md` (when empirical suites are complete) includes a Document & Data Map, links to committed `results/` datasets/figures, and reports Confirmed/Mixed/Refuted hypotheses honestly with uncertainty bounds.
- [ ] **Metadata Wired:** `entry.json` uses `description` (not deprecated `pitch`) and declares `readme`, `paper` (when present), `demo`, `video`, and `tags`.
- [ ] **Companion Page Verified:** Rebuilt `companion/<id>/index.html` renders Overview, Paper Draft (`?tab=paper`), and Demo Series (`?tab=demo`) with valid links, MathJax equations, and figures.
- [ ] **In-App Bridge:** The experiment's **About** tab inside `.exp-settings-popup` includes plain-language overview, quick recipes, shortcuts, and working links to the companion page, paper, demo series, and glossary.
- [ ] **Lint Clean:** Passes `npx markdownlint-cli2` with zero errors across `README.md` and `docs/**/*.md`.
