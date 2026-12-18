# Guide: Phenomena Catalog Document

Target file: `<experiment_dir>/docs/education/03-phenomena-catalog.md`

## Purpose

Document every empirically confirmed phenomenon from Phase 2 as a clear,
memorable educational showcase—bridging what the learner sees on screen, the
exact reproducible parameters, the quantitative CLI evidence, and the underlying
mathematical explanation from `01-background.md`.

## Selection Criteria

Aim for **4–8 distinct phenomena** that tell a coherent story across the
system's behavior space, typically spanning:

- **The Baseline / Default Regime** — what happens under standard settings so
  learners have a reference point.
- **2–4 Signature Emergent Regimes** — the most visually compelling,
  mathematically rich behaviors (e.g., oscillations, waves, spirals, clusters,
  fractals, resonance, synchronization, chaos).
- **1–2 Transitions or Critical Boundaries** — parameter pairs right on either
  side of a bifurcation, phase transition, or stability threshold.
- **1 Instructive Extreme / Failure Mode** (optional) — e.g., numerical
  instability, saturation, or degeneracy that teaches a real lesson about the
  model or discretization.

Every phenomenon included here **must** correspond to a confirmed recipe in
`02-cli-and-discovery.md`.

## Required Sections

1. **Phenomena Overview Matrix**
   - Quick-reference Markdown table summarizing all cataloged phenomena:
     - **ID & Name** (e.g., `P1: Damped Equilibrium`, `P2: Limit-Cycle Oscillation`)
     - **Regime Category** (equilibrium, periodic, chaotic, pattern-forming,
       critical, numerical edge case)
     - **Key Parameter Setting** (compact summary)
     - **Visual Signature** (one-phrase description)
     - **Core Concept Illustrated** (linked to `01-background.md`)
     - **Hands-On Lab & Video Episode** (cross-links to `04-ui-experiments.md`
       and `05-series-plan.md`)

1. **Detailed Phenomenon Profiles**
   Create one structured subsection per phenomenon (`### P1: <Name>`, etc.)
   containing:
   - **What You See:** Vivid, concrete description of both the initial
     transient and the long-term behavior on screen (shapes, motion, colors,
     plot signatures, and approximate timing).
   - **Exact Parameter Recipe:** Table or list of every UI parameter value (and
     seed/preset if applicable), plus the exact CLI command from
     `02-cli-and-discovery.md` to reproduce it.
   - **Quantitative Signature:** Actual metrics recorded by the CLI (e.g.,
     amplitude, dominant frequency, convergence time, order parameter, entropy,
     energy drift) that objectively distinguish this phenomenon from others.
   - **Why It Happens:** Accessible mechanistic and mathematical explanation
     connecting the observed behavior back to the governing equations and mental
     models in `01-background.md`.
   - **Nearby Regimes & Sensitivity:** What happens if you nudge the main
     control parameter slightly up or down—pointing directly to neighboring
     phenomena or transition thresholds.

1. **Unified Picture: How the Regimes Connect**
   - Synthesize the cataloged phenomena into a single conceptual map (e.g., a
     Mermaid state/transition diagram or ASCII phase diagram) showing how
     adjusting 1–2 primary parameters moves the system from one phenomenon to
     another.
   - Highlight the 2–3 deepest "aha!" takeaways a learner should carry away
     after seeing all of these regimes side by side.
