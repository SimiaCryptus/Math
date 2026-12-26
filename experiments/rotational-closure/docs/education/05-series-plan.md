# 05 — Narrated Demo Series Plan

This plan defines a 4-episode narrated Playwright walkthrough series for **Almost-Group Lab**, built on `@cognotik/e2e-demo-kit`. Every screenshot in the generated HTML reports (`demo/series/*/index.html`) automatically captures the live configuration, parameter diff pills, and one-click **Open in Experiment** / **Launch Autoplay** links.

---

## Series Curriculum (4 Episodes)

| Episode | Slug | Recipes Driven | Pedagogical Arc | Target Duration |
| :---: | :--- | :--- | :--- | :---: |
| **1** | `01-tetrahedral-self-assembly` | `R1-tetrahedral-12` | Mental model: random $SO(3)$ cloud → exact chiral tetrahedral group $T(12)$ → Cayley table & test-rotation ghost overlay | ~55 s |
| **2** | `02-forbidden-13-and-collapse` | `R3-forbidden-13-frustrated`, `R4-forbidden-13-collapse` | Why $N=13$ is forbidden in 3D: frustrated rank-4 almost-group vs. turning off Isotropy Guard → 1D cyclic ring collapse (`rank 4→2`) | ~60 s |
| **3** | `03-octahedral-and-halfturns` | `R2-octahedral-24`, `R6-halfturn-cuboctahedron` | Order spectrum of $O(24)$ (`Orders` tab) contrasted with direct $S^2$ half-turn closure into the cuboctahedron ($A_3$ root system) | ~55 s |
| **4** | `04-four-dimensional-24-cell` | `R5-cell-24-4d` | Lifting from $SO(3)$ to 4D $S^3$: stereographic projection of the regular 24-cell ($2T$) and live 4D `XW`/`YW` plane rotation | ~50 s |

---

## Episode Storyboards

### Episode 1 — Self-Assembling a 3D Rotation Group (`01-tetrahedral-self-assembly`)

1. **Intro Splash:** Title card introducing Almost-Group Lab and $T(12)$.
2. **Disordered Start (`01-random-cloud`):** Load `R1` paused (`seed=1, wi=1`, `step 0`). Highlight `Close RMS ≈ 0.46` and magenta points.
3. **Self-Assembly (`02-tetrahedral-lock`):** Load pre-warmed `R1` (`warmup=250`) and let it run live. Highlight badge **`T — Tetrahedral (12)`**, `Close RMS = 0.0000`, `Min Sep = 0.866`, `Latin Δ = 0%`, `Assoc Δ = 0%`.
4. **Test-Rotation Ghost Overlay (`03-ghost-overlay`):** Pin test rotation `g₁` via `pinGhost(1)` to show all 12 ghost rings snapping dead-center onto existing vertices.

### Episode 2 — Forbidden $N=13$ & Dimensional Collapse (`02-forbidden-13-and-collapse`)

1. **Intro Splash:** Title card on forbidden population counts and the isotropy guard.
2. **Frustrated 3D Almost-Group (`01-forbidden-13-frustrated`):** Load `R3` (`warmup=250`, axis-angle ball + `Defect` heatmap). Point out `Cov Rank = 4/4`, `Close RMS ≈ 0.094`, and persistent magenta fault spots.
3. **Ghost Mismatch (`02-forbidden-13-ghost`):** Pin a frustrated element to show ghost rings missing their targets with residual defect arcs.
4. **Isotropy-Guard Collapse (`03-cyclic-collapse`):** Load `R4` (`wIso=0`, `warmup=300`, `Pareto` tab). Show `Cov Rank` dropping from `4/4` to `2/4` (`Near-C_13 (1D)`) as the cloud flattens onto a single axis line.

### Episode 3 — Octahedral Orders & $S^2$ Half-Turns (`03-octahedral-and-halfturns`)

1. **Intro Splash:** Title card contrasting $SO(3)$ subgroups with $S^2$ polyhedral axis quandles.
2. **Octahedral Group $O(24)$ (`01-octahedral-lock`):** Load `R2` (`warmup=160`, colored by order). Highlight `O — Octahedral (24)` and `Min Sep = 0.707`.
3. **Element Order Spectrum (`02-octahedral-orders`):** Switch diagnostics card to the `Orders` tab showing the exact 1 / 9 / 8 / 6 order distribution.
4. **Half-Turn Cuboctahedron (`03-halfturn-cuboctahedron`):** Load `R6` (`s2-axis`, `warmup=180`) and pin a vertex half-turn ghost to show $180^\circ$ closure on the $A_3$ root system.

### Episode 4 — The 4D Regular 24-Cell (`04-four-dimensional-24-cell`)

1. **Intro Splash:** Title card on $S^3 \cong SU(2)$ and the regular 4D 24-cell ($2T$).
2. **24-Cell Emergence (`01-cell-24-lock`):** Load `R5` (`s3`, `stereo-4d`, `warmup=140`). Highlight **`2T — 24-Cell (24)`**, `Min Sep = 1.000`, `Latin Δ = 0%`, `Assoc Δ = 0%`.
3. **4D Stereographic Rotation (`02-cell-24-4d-rotate`):** Open `Settings → View`, expand `4D Stereographic Rotation`, and adjust `XW` and `YW` sliders so the nested shells turn inside-out through 4D.
4. **Clean Full-Stage Finale (`03-cell-24-ghost`):** Close Settings and pin a quaternion multiplication ghost on the rotated 24-cell.

---

## Running the Series

```bash
cd experiments/rotational-closure/e2e

# Fast pass (no video encoding, generates screenshots + config-linked HTML reports + series index)
npm run demo:series:fast

# Full narrated video pass (MP4 + SRT + VTT + HTML reports + series index)
npm run demo:series
```
