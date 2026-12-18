# Guide: Prior and Related Work Document

Target file: `<experiment_dir>/docs/prior-work.md`

## Purpose

Situate the experiment within existing mathematical, scientific, and software
literature, separating established theory from potentially novel contributions.

## Research Rules

- Actively search the web for primary literature (peer-reviewed papers, arXiv
  preprints, textbooks, Wikipedia/MathWorld/nLab overviews for terminology
  checks, and open-source implementations).
- **Never fabricate citations.** Every reference must have been retrieved and
  verified during research. Include full title, authors, year, venue or arXiv
  ID, and a working URL/DOI where found. If a detail is uncertain, mark it
  explicitly rather than guessing.
- Prefer primary sources over secondary summaries.

## Required Sections

1. **Executive Positioning**
   - One-paragraph summary of the field(s) this experiment belongs to (e.g.,
     cellular automata, geometric topology, numerical optimization, nonlinear
     dynamics, computational number theory) and its closest known relatives.

1. **Foundational Literature**
   - Classic papers, theorems, and textbooks that define the underlying theory.
   - For each work: citation, core result, and direct connection to this lab's
     formulation.

1. **Closely Related Models & Recent Work**
   - Modern papers, variants, or generalizations that tackle similar dynamics,
     constructions, or algorithms.
   - Highlight methodological overlaps and mathematical differences.

1. **Comparable Software, Benchmarks & Interactive Labs**
   - Existing open-source libraries, simulators, visualizations, or benchmark
     suites covering similar territory.
   - Note what they support (headless runs, formal proofs, GPU acceleration,
     standard datasets) compared to this lab.

1. **Comparative Matrix**
   - Markdown table comparing this lab against 3–6 closest prior works across
     meaningful technical axes (e.g., state space, governing rule, invariants,
     dimensionality, computational complexity, available empirical evidence).

1. **Novelty, Gaps & Open Questions**
   - **What is well-established:** Aspects of this lab that reproduce known
     results.
   - **What appears novel or underexplored:** Specific twists, parameter
     regimes, hybridizations, or empirical questions not directly answered in
     the surveyed literature.
   - **Research gaps:** Concrete openings that feed directly into
     `docs/research-agenda.md`.

1. **Annotated Bibliography**
   - Clean, numbered list of all verified references with URLs/DOIs and a
     one-sentence relevance note for each.
