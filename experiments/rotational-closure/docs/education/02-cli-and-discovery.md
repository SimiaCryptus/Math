# 02 — Headless CLI & Discovery Sweeps

> **Single Source of Truth:** `tools/cli.mjs` runs the exact same TensorFlow.js 4.15.0 loss, projection, and optimizer modules as `index.html` on Node's CPU backend, and round-trips canonical `cognotik-math-config/v1` JSON envelopes and `#hash` share URLs.

---

## 1. CLI Architecture & Commands

`tools/cli.mjs` imports `js/config.js`, `js/groups.js`, `js/loss.js`, `js/diagnostics.js`, and the three optimizers (`Adam`, `L-BFGS`, `QQN`), paired with `Math/scripts/lib/experiment-cli-kit.mjs` for URL/envelope serialization.

### Available Subcommands

```bash
cd experiments/rotational-closure

# Run a single preset or live share URL
node tools/cli.mjs run --preset tetrahedral-12 --steps 250
node tools/cli.mjs run --config "../../index.html?autoplay=1&warmup=250#seed=1&wi=1" --json

# Sweep population counts, isotropy weights, and seeds
node tools/cli.mjs sweep --space so3 --ns 12,13,20 --wiso 0,0.5,1.0 --seeds 1,13 --steps 200

# Run the curated 6-regime discovery suite and write recipes.json
node tools/cli.mjs discover --out docs/education/recipes.json

# Verify round-trip URL/envelope parity, determinism, and structural invariants
node tools/cli.mjs verify --recipes docs/education/recipes.json
```

---

## 2. Empirical Sweep Findings

Running systematic parameter sweeps uncovered four non-obvious behaviors that shaped our curated recipes and educational narrative.

### Sweep A — Multistability of $SO(3)$ at $N = 12$ (`wIso` × `seed`)

Command:

```bash
node tools/cli.mjs sweep --space so3 --ns 12 --wiso 0.5,1.0,1.5,2.0 --seeds 1,7,17,42 --steps 250
```

| `wIso` | `seed` | `closureRms` | `minSep` | `covRank` | `Latin Δ` | `Assoc Δ` | Fingerprinted Regime |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `0.50` | `1` | `0.360056` | `0.3084` | `4/4` | `91.7%` | `40.6%` | `Almost-Group (12)` |
| `0.50` | `42` | `0.114873` | `0.2831` | `4/4` | `91.7%` | `6.5%` | `Almost-Group (12)` |
| **`1.00`** | **`1`** | **`0.000000`** | **`0.8660`** | **`4/4`** | **`0.0%`** | **`0.0%`** | **`T — Tetrahedral (12)`** |
| `1.00` | `42` | `0.126251` | `0.4339` | `2/4` | `58.3%` | `18.6%` | `Near-C_12 (1D)` |
| **`1.50`** | **`1`** | **`0.000000`** | **`0.8660`** | **`4/4`** | **`0.0%`** | **`0.0%`** | **`T — Tetrahedral (12)`** |
| **`2.00`** | **`17`** | **`0.000000`** | **`0.8660`** | **`4/4`** | **`0.0%`** | **`0.0%`** | **`T — Tetrahedral (12)`** |

**Takeaway:** Even at an *allowed* group order ($N = 12$), the non-convex closure landscape has competing metastable basins! At `wIso = 0.5`, Haar-random clouds frequently stall in frustrated almost-groups; raising `wIso >= 1.0` opens clean capture basins into the exact chiral tetrahedral group $T$ (`minSep = √3/2 ≈ 0.8660`, zero closure error, zero Latin and associativity defects).

### Sweep B — Forbidden $N = 13$ vs. 2D Baseline & Isotropy Collapse

| Manifold | $N$ | `wIso` | `wRep` | `lr` | Steps | `closureRms` | `minSep` | `covRank` | `Latin Δ` | Label |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **`so2`** | `13` | `0.50` | `0.20` | `0.04` | `160` | **`0.000284`** | `0.4783` | `2/2` | **`0.0%`** | **`C_13 (Exact)`** |
| **`so3`** | `13` | `1.00` | `0.05` | `0.03` | `250` | `0.093827` | `0.2439` | **`4/4`** | `92.3%` | `Almost-Group (13)` |
| **`so3`** | `13` | **`0.00`** | `0.01` | `0.05` | `300` | `0.124732` | `0.1835` | **`2/4`** | `92.3%` | **`Near-C_13 (1D)`** |
| `so3` | `20` | `1.20` | `0.04` | `0.03` | `220` | `0.147572` | `0.2247` | `4/4` | `95.0%` | `Almost-Group (20)` |

**Takeaway:** In 2D (`so2`), $N = 13$ effortlessly snaps to exact $C_{13}$ (`Latin Δ = 0%`). In 3D (`so3`), `wIso = 1.0` forces a full-rank (`4/4`) frustrated almost-group (`RMS ≈ 0.094`), whereas turning off `wIso = 0.0` triggers dimensional collapse from rank `4/4` down to a rank-`2/4` 1D great-circle ring.

### Sweep C — Metric Scaling, Identity Pinning & Point-Collapse Edge Case

Testing `s3` ($N = 24$, 24-cell $2T$) and `so3` ($N = 24$, octahedral $O$) revealed two subtle engineering insights:

1. **Identity-Pinning Collision in `s3` Perturbed Init:** On $S^3$, `analyticalSubgroup('2T')` places $-1 = (-1, 0, 0, 0)$ at index `0` and $+1 = (1, 0, 0, 0)$ at index `1`. Enabling `pinIdentity = true` overwrites index `0` with $+1$, creating a duplicate identity and missing $-1$! Setting `pinIdentity = false` (`pin=0`) lets the 24-cell snap cleanly to **`2T — 24-Cell (24)`** (`closureRms = 0.000151`, `minSep = 0.9996`, `Latin Δ = 0%`, `Assoc Δ = 0%`) in just 140 steps.
2. **Point-Collapse Degeneracy (`wRep = 0`):** On $S^3$ with `wRep = 0.0`, `minSep` collapses to `0.0028` (`Collapsed (δ=0.00)`), demonstrating directly why off-diagonal Riesz repulsion is essential.

---

## 3. Confirmed Canonical Recipes (`recipes.json`)

All six recipes pass `node tools/cli.mjs verify --recipes docs/education/recipes.json` with 100% deterministic metrics and exact URL-to-envelope round-trip parity:

1. **[`R1-tetrahedral-12`](../../index.html?autoplay=1&warmup=250#seed=1&wi=1)** — Exact $T(12)$ from Haar random (`RMS = 0.00000`, `minSep = 0.866`, `rank 4/4`).
2. **[`R2-octahedral-24`](../../index.html?autoplay=1&warmup=160#n=24&seed=24&init=perturbed-subgroup&tau=0.12&wr=0.01&wi=0.6&lr=0.015&col=order)** — Exact $O(24)$ (`RMS = 0.00006`, `minSep = 0.707`, `rank 4/4`).
3. **[`R3-forbidden-13-frustrated`](../../index.html?autoplay=1&warmup=250#n=13&seed=13&wr=0.05&wi=1&view=axis-angle&stab=defect-matrix)** — Forbidden $N=13$ frustrated 3D almost-group (`RMS = 0.09383`, `rank 4/4`).
4. **[`R4-forbidden-13-collapse`](../../index.html?autoplay=1&warmup=120#n=13&seed=13&init=great-circle&wr=0.02&wi=0&view=axis-angle&stab=pareto)** — 1D cyclic escape hatch at $N=13$ (`RMS = 0.00063`, `Latin Δ = 0%`, `C_13 (Cyclic 1D)`).
5. **[`R5-cell-24-4d`](../../index.html?autoplay=1&warmup=140#sp=s3&n=24&seed=24&init=perturbed-subgroup&pin=0&tau=0.12&wi=0.6&lr=0.025&view=stereo-4d&col=order)** — Exact 4D regular 24-cell $2T$ (`RMS = 0.00015`, `minSep = 1.000`, `rank 4/4`).
6. **[`R6-halfturn-cuboctahedron`](../../index.html?autoplay=1&warmup=180#sp=s2-axis&seed=12&init=fibonacci&pin=0&wr=0.05&view=direct-s2)** — Exact $S^2$ half-turn cuboctahedron / $A_3$ root system (`RMS = 0.00007`, `minSep = 1.000`, `rank 3/3`).
