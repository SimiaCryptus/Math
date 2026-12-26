# Almost-Group Lab — Educational Exploration Guide

Welcome to the educational companion for **Almost-Group Lab** (`rotational-closure`). Every document in this folder is backed by reproducible headless CLI runs (`tools/cli.mjs`), empirically verified parameter recipes (`recipes.json`), and one-click links that launch the exact configuration in the live browser lab.

## Reading & Exploration Order

1. **[01 — Background & Mental Models](01-background.md)** — What it means for a point cloud to be a *rotation group*, why 3D and 4D have forbidden population counts, the governing loss equations, and how to read every visual and diagnostic readout.
2. **[02 — Headless CLI & Discovery Sweeps](02-cli-and-discovery.md)** — How `tools/cli.mjs` runs the exact same TensorFlow.js 4.15.0 engine headlessly, the multi-manifold discovery sweeps that uncovered our six canonical regimes, and exact reproducible commands.
3. **[03 — Phenomena Catalog (`P1`–`P6`)](03-phenomena-catalog.md)** — Field guide to exact 3D/4D group self-assembly, forbidden-$N$ frustration, dimensional collapse, and spherical root systems, with direct launch links.
4. **[04 — Hands-On UI Experiments](04-ui-experiments.md)** — Five guided **Predict → Observe → Explain → Go Further** browser labs.
5. **[05 — Narrated Demo Series Plan](05-series-plan.md)** — Storyboard and production plan for the 4-episode automated Playwright walkthrough series (`demo/series/`).

## Quick-Launch Recipe Index

Every recipe below is stored in [`recipes.json`](recipes.json) and verified by `node tools/cli.mjs verify --recipes docs/education/recipes.json`.

| ID | Phenomenon | Manifold & $N$ | Confirmed Label | Closure RMS | Rank | Launch |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- |
| **R1** | [P1: Chiral Tetrahedral Self-Assembly](03-phenomena-catalog.md#p1-chiral-tetrahedral-self-assembly-t-n12) | $SO(3)$, $N=12$ | `T — Tetrahedral (12)` | `0.00000` | `4/4` | [Launch Live](../../index.html?autoplay=1&warmup=250#seed=1&wi=1) |
| **R2** | [P2: Octahedral Symmetry Lock](03-phenomena-catalog.md#p2-octahedral-symmetry-lock-o-n24) | $SO(3)$, $N=24$ | `O — Octahedral (24)` | `0.00006` | `4/4` | [Launch Live](../../index.html?autoplay=1&warmup=160#n=24&seed=24&init=perturbed-subgroup&tau=0.12&wr=0.01&wi=0.6&lr=0.015&col=order) |
| **R3** | [P3: Forbidden $N=13$ Interstitial](03-phenomena-catalog.md#p3-forbidden-n13-interstitial-almost-group) | $SO(3)$, $N=13$ | `Almost-Group (13)` | `0.09383` | `4/4` | [Launch Live](../../index.html?autoplay=1&warmup=250#n=13&seed=13&wr=0.05&wi=1&view=axis-angle&stab=defect-matrix) |
| **R4** | [P4: 1D Cyclic Escape Hatch](03-phenomena-catalog.md#p4-isotropy-guard-collapse-n13--1d-ring) | $SO(3)$, $N=13$ | `C_13 (Cyclic 1D)` | `0.00063` | `1/4` | [Launch Live](../../index.html?autoplay=1&warmup=120#n=13&seed=13&init=great-circle&wr=0.02&wi=0&view=axis-angle&stab=pareto) |
| **R5** | [P5: 4D Regular 24-Cell Emergence](03-phenomena-catalog.md#p5-4d-regular-24-cell-emergence-s3-2t) | $S^3$, $N=24$ | `2T — 24-Cell (24)` | `0.00015` | `4/4` | [Launch Live](../../index.html?autoplay=1&warmup=140#sp=s3&n=24&seed=24&init=perturbed-subgroup&pin=0&tau=0.12&wi=0.6&lr=0.025&view=stereo-4d&col=order) |
| **R6** | [P6: Half-Turn Cuboctahedron](03-phenomena-catalog.md#p6-half-turn-cuboctahedron-s2-a3-root-system) | $S^2$ axes, $N=12$ | `Icosa / Cubocta (12)` | `0.00007` | `3/3` | [Launch Live](../../index.html?autoplay=1&warmup=180#sp=s2-axis&seed=12&init=fibonacci&pin=0&wr=0.05&view=direct-s2) |

## Reproducing Everything Locally

```bash
cd experiments/rotational-closure

# 1. Verify exact mathematical landmarks & quotient invariance
node tests/verify-math.mjs

# 2. Verify all 6 curated recipes (URL/envelope round-trip + determinism + invariants)
node tools/cli.mjs verify --recipes docs/education/recipes.json

# 3. Run the fast Playwright walkthrough suite (screenshots + config-linked HTML reports)
cd e2e && npm run demo:series:fast
```
