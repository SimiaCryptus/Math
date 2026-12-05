# Guide: Hands-On UI Experiments for Readers

Target file: `<experiment_dir>/docs/education/04-ui-experiments.md`

## Purpose

Turn the confirmed phenomena into engaging, self-guided hands-on experiments
that any reader can perform directly in the interactive web UI. Each activity
should feel like a crisp, rewarding mini-lab—never vague ("play around with the
sliders") and never a dry wall of parameters.

## Pedagogical Pattern

Structure every experiment around the **Predict → Observe → Explain → Go
Further** cycle:

1. **Predict:** Prompt the reader to form a hypothesis before running or
   changing a parameter (active learning dramatically improves retention).
1. **Observe:** Give exact UI steps and tell the reader *what* to watch for
   and *when* it appears.
1. **Explain:** Connect the visual result back to the mechanism in
   `01-background.md` and `03-phenomena-catalog.md`.
1. **Go Further:** Offer 2–3 bite-sized variations or mini-challenges for
   self-directed discovery.

## Accuracy Rules

- **Verify every UI label against the live DOM/HTML.** Use the exact button
  text, slider labels, dropdown option names, and checkbox labels from
  `<experiment_dir>/index.html` and UI scripts.
- **Use only confirmed, UI-reachable values** from `02-cli-and-discovery.md`
  (respecting actual slider min/max/step increments).
- **Include reset instructions** at the start of every experiment so prior
  tweaks never contaminate the next lab.

## Required Sections

1. **Getting Started in the UI**
   - How to open the interactive app (local dev/static server command or live
     URL).
   - Brief orientation to essential controls: Start/Pause, Reset, Presets,
     Speed/Step controls, and where to read live metrics or plots.
   - Quick note on reproducibility (how to set a seed if the UI supports it, or
     what small variations to expect if runs are randomized).

1. **Guided Experiments (`Experiment 1` through `Experiment N`)**
   Design **4–7 experiments** ordered from foundational to advanced, covering
   the key phenomena in `03-phenomena-catalog.md`. For each experiment include:
   - **Header Metadata:** Difficulty (`Introductory` / `Intermediate` /
     `Advanced`), Estimated Time (e.g., `3–5 min`), Related Phenomenon (`P1`,
     etc.), and Video Episode link (`Episode N`).
   - **Goal:** One sentence stating what the reader will discover.
   - **Starting Setup:** Exact reset step and parameter table (exact UI label
     and value).
   - **Before You Run (Predict):** 1–2 short prediction questions.
   - **Steps:** Clear numbered UI actions (click X, drag Y to Z, wait ~N
     seconds, then adjust W).
   - **What to Observe:** Specific visual patterns, transitions, or numeric
     readouts confirming the experiment worked.
   - **What Just Happened (Explain):** Concise 1-paragraph explanation linking
     the observation to the math/intuition in `01-background.md`.
   - **Try This Next (Go Further):** 2–3 concrete follow-up tweaks or
     mini-challenges (e.g., "Find the smallest value of $k$ where oscillation
     still survives").

1. **Open-Ended Exploration Challenges**
   - 2–4 capstone "sandbox quests" that combine multiple controls without a
     step-by-step recipe, encouraging the reader to apply their new intuition.

1. **Troubleshooting & UI Tips**
   - Short FAQ for common snags (blank canvas, simulation running too fast/slow,
     numerical blow-up recovery, browser performance tips).
