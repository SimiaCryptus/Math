# Guide: Algorithm and Mathematics Document

Target file: `<experiment_dir>/docs/algorithm-and-math.md`

## Purpose

Provide a rigorous, code-grounded mathematical and algorithmic specification of
the experiment so that a mathematician or engineer can understand, verify, and
re-implement the system without reading the entire UI codebase.

## Required Sections

1. **Overview & Problem Statement**
   - Concise summary of the mathematical object, dynamical system, or
     computational problem explored by the lab.
   - High-level pipeline diagram (ASCII or Mermaid) from inputs/parameters to
     state evolution to rendered outputs/metrics.

1. **Notation & Parameter Reference**
   - Table mapping every mathematical symbol to:
     - Code identifier and source file (e.g., `js/sim.js:step()`)
     - Domain / units
     - Default value and UI slider/control bounds (if exposed)
     - Physical or mathematical interpretation

1. **Mathematical Formulation**
   - State space definition (continuous, discrete, lattice, graph, manifold,
     etc.).
   - Governing equations (recurrences, ODEs, PDEs, optimization objectives,
     energy/Lyapunov functionals, algebraic or geometric constructions) using
     LaTeX (`$...$` inline, `$$...$$` display).
   - Boundary conditions, initial conditions, constraints, and conserved
     quantities or invariants.
   - Derived observables and metrics computed from the state.

1. **Algorithmic Specification**
   - Step-by-step pseudocode for initialization, single update step / solver
     iteration, and termination/reset logic.
   - Exact numerical methods used (e.g., Euler, RK4, Verlet, finite differences,
     FFT, Monte Carlo, spatial hashing, shader passes).
   - Reference exact file paths and function names for each algorithmic block.

1. **Complexity & Numerical Properties**
   - Time and space complexity per step (and per frame) in terms of problem size
     parameters (e.g., grid size $N \times M$, particle count $P$, iterations
     $K$).
   - Numerical stability conditions (CFL, step-size bounds, stiffness, clamping,
     regularization).
   - Precision and determinism: floating-point types (`Float32Array` vs.
     `Float64Array` vs. WebGL half-float), PRNG implementation (seeded vs.
     `Math.random()`), and order-of-operations sensitivity.

1. **Implementation Notes & Discrepancies**
   - Distinction between exact analytical formulas, numerical approximations,
     and purely visual/aesthetic heuristics.
   - Any discrepancies found between `README.md` / `idea.md` / comments and the
     actual implemented code, plus known edge cases or limitations.
