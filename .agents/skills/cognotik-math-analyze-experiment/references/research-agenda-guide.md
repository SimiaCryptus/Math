# Guide: Publishable Research and Experiment Agenda Document

Target file: `<experiment_dir>/docs/research-agenda.md`

## Purpose

Chart a concrete, scientifically rigorous path from the current interactive
lab to an interesting, publishable research paper—connecting the math from
`docs/algorithm-and-math.md`, the gaps from `docs/prior-work.md`, and the
headless data-collection pipeline from `docs/cli-plan.md`.

## Required Sections

1. **Research Thesis & Target Venues**
   - Clear statement of the central scientific or mathematical question that
     makes this lab paper-worthy.
   - 2–4 realistic target publication venues matched to the experiment's nature
     (e.g., domain journals, _Physical Review E_, _Chaos_, _Complex Systems_,
     _Experimental Mathematics_, _Bridges_, _JOSS_, _ACM TOMS_, or specific
     arXiv subject classes), noting what each venue expects (proofs vs.
     empirical scaling vs. software rigor).

1. **Research Questions & Falsifiable Hypotheses**
   - 3–6 numbered research questions (RQ1, RQ2, ...) and concrete, falsifiable
     hypotheses (H1, H2, ...), explicitly tied to gaps in `docs/prior-work.md`.
   - For each hypothesis, state what empirical or analytical evidence would
     **confirm** vs. **refute** it.

1. **Experimental Program (CLI-Driven Studies)**
   - Design 4–6 concrete experiment suites runnable via the CLI planned in
     `docs/cli-plan.md`:
     - **Baseline & Validation Suite:** Reproduce known analytical or
       literature benchmarks to establish credibility.
     - **Phase Diagram / Regime Mapping:** Systematic parameter sweeps mapping
       qualitative and quantitative behavioral regimes.
     - **Scaling & Convergence Studies:** Grid/system-size scaling, timestep
       refinement, finite-size effects, or asymptotic rate estimation.
     - **Ablation & Comparative Baselines:** Compare against standard methods
       or simplified variants from `docs/prior-work.md`.
     - **Robustness & Failure-Mode Probes:** Noise sensitivity, boundary
       conditions, extreme parameter corners, and numerical artifacts.
   - For each suite, specify: independent variables & sweep ranges, fixed
     controls, number of random seeds, dependent metrics, and rough compute
     budget.

1. **Metrics, Statistical Analysis & Figure Plan**
   - Exact quantitative metrics and order parameters (defining any new
     observables that must be added to the codebase/CLI).
   - Statistical methodology: confidence intervals / bootstrap resampling,
     hypothesis tests, power-law / regression fitting with goodness-of-fit
     checks, multiple-comparison control.
   - Planned figures and tables for the paper (e.g., Figure 1: system schematic;
     Figure 2: phase diagram; Figure 3: scaling collapse; Table 1: baseline
     comparison), specifying the exact CLI command / dataset feeding each one.

1. **Theoretical & Analytical Extensions**
   - Analytical work that would elevate the paper beyond pure empirics:
     stability/linearization analysis, continuum limits, conservation laws,
     complexity bounds, special-case proofs, or formal verification (e.g.,
     Lean) where appropriate.

1. **Paper Blueprint**
   - 2–3 working title candidates.
   - Draft abstract pitch (4–6 sentences).
   - Section-by-section outline (Introduction, Background, Model/Method,
     Experimental Setup, Results, Analysis/Discussion, Limitations & Future
     Work, Reproducibility Statement).

1. **Threats to Validity, Risks & Execution Roadmap**
   - Key technical and scientific risks (e.g., discretization artifacts
     masquerading as novel physics, parameter cherry-picking, lack of
     distinctiveness from prior work) and concrete mitigations.
   - Phased milestone plan (Phase 1: CLI & validation -> Phase 2: pilot sweeps
     -> Phase 3: full experiments & theory -> Phase 4: figures, writing &
     reproducibility package).
