# Guide: Needed Background Knowledge Document

Target file: `<experiment_dir>/docs/education/01-background.md`

## Purpose

Give a curious learner—without requiring them to read the raw source code or a
graduate textbook first—the intuition, prerequisites, conceptual vocabulary, and
essential mathematics needed to understand what the project simulates and why
its behaviors are surprising.

If `<experiment_dir>/docs/algorithm-and-math.md` already exists (from
`cognotik-math-analyze-experiment`), treat it as a technical reference and translate its
formalism into an accessible, intuition-first narrative rather than duplicating
it verbatim.

## Tone & Pedagogical Rules

- **Intuition before notation.** Introduce every mathematical object with a
  concrete mental model, physical analogy, or tiny worked example before writing
  equations.
- **Code-grounded honesty.** Every equation, rule, and parameter description
  must match the actual implementation (cite file paths and function names in a
  compact mapping). Call out where the interactive lab uses a simplified model
  or visual heuristic.
- **No fabricated references.** Verify every textbook, expository article,
  video, or foundational paper via web search before citing it.

## Required Sections

1. **Big Picture & Why It Matters**
   - Plain-language summary of the question, system, or mathematical idea this
     project explores.
   - Why it is interesting, counterintuitive, or connected to real-world
     phenomena (physics, biology, computer science, geometry, art, etc.).
   - A high-level visual or pipeline diagram (ASCII or Mermaid) showing what
     goes in (parameters / initial state), what evolves at each step, and what
     the learner sees on screen.

1. **Prerequisites & Mental Models**
   - Short list of assumed background (e.g., basic derivatives, vectors,
     probability, modular arithmetic) with brief self-contained refreshers for
     any non-obvious idea.
   - 2–4 core mental models or analogies that make the dynamics click
     immediately.

1. **Visual Vocabulary: Reading the Screen**
   - Explain every visual element in the UI: axes, colors, colormaps, particle
     trails, phase portraits, plots, counters, or HUD readouts.
   - Tell the reader what visual cues signal stability, oscillation, chaos,
     convergence, or pattern formation in this specific app.

1. **How It Works Under the Hood (Gentle Math)**
   - Walk through the state variables and governing update rule using clean
     LaTeX (`$...$` inline, `$$...$$` display), explaining what each term does
     physically or geometrically.
   - Note boundary conditions, initial conditions, conserved quantities (if
     any), and the numerical stepping method (e.g., Euler, RK4, cellular
     automaton rule, Monte Carlo step).
   - Include a compact **Concept-to-Code Map** table linking each key concept
     and equation to its source file and symbol name.
   - Explicitly flag any discrepancy between existing prose (`README.md`,
     `idea.md`) and the implemented code.

1. **Control Panel Decoded**
   - Table covering every interactive parameter/control exposed in the UI:
     - **UI Label** (exact text from the app)
     - **Symbol / Code Name**
     - **Default & Range**
     - **What Turning It Up / Down Does** (intuitive effect on the system)

1. **Further Reading & Accessible Resources**
   - 4–8 verified, learner-friendly references (classic papers, expository
     articles, interactive essays, textbooks, or lectures) with working URLs
     and a one-sentence note on why each is worth reading.
