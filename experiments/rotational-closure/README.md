# Almost-Group Lab (Rotational Group Closure)

> **Self-symmetric point clouds on 3D & 4D rotation manifolds** — every point is simultaneously interpreted as a rotation that, when applied to the entire set, should reproduce the set itself. Watch TensorFlow.js self-assemble Platonic rotational groups ($T, O, I$), 4D regular polytopes (the 24-cell and 600-cell), and frustrated **almost-groups** at forbidden population counts.

Sibling to [Geometric Entropy Lab](../geometric-entropy/README.md). For the full mathematical specification, see [docs/rotational-group-closure-design.md](../../docs/rotational-group-closure-design.md).

---

## What You're Seeing

- **3D/4D Stage:** Points represent rotations in $SO(3)$, unit quaternions in $S^3$, double rotations in $SO(4)$, polyhedral axes on $S^2$, or 2D rotations in $SO(2)$. Color encodes per-element closure defect (**cyan** = exact symmetry, **magenta** = frustrated defect), element order ($m$-fold axes), or local KDE density.
- **Interactive Test-Rotation Ghost Overlay:** **Hover or click** any point $g_i$ (or any row of the Cayley table) to apply $g_i$ to the entire set in real time, rendering the rotated ghost cloud $g_i G$ and residual defect vectors to each point's nearest neighbor.
- **Live Diagnostics Card:** Inspect the induced $N \times N$ **Cayley Table** (with Latin-square and associativity defect scores), **Closure Error Heatmap**, **Element Order Spectrum**, and **Closure vs. Entropy Pareto Trajectory**.

---

## Try These First (3 Signature Recipes)

1. **Chiral Tetrahedral Emergence (`Chiral Tetrahedral T (12)`):** Press `Space` and watch 12 random 3D rotations snap into the exact chiral tetrahedral group $T$ ($\mathcal{E}_{\text{close}} \to 0$, Latin $\Delta = 0\%$, Assoc $\Delta = 0\%$). Hover any point to see all 12 ghost rings land dead-center.
2. **Forbidden $N = 13$ Frustration (`Forbidden N=13 Frustration`):** No genuinely 3D rotation group of order 13 exists. With `Isotropy Guard` on, the optimizer gets trapped in a strained tetrahedral+1 almost-group with glowing magenta fault lines. Drag `Isotropy Guard` down to `0` and watch it collapse into a 1D cyclic ring $C_{13}$!
3. **24-Cell in 4D (`24-Cell in 4D (2T)`):** Switch to $S^3$ (`stereo-4d` view) and watch 24 unit quaternions self-assemble into the regular 4D 24-cell purely from multiplication closure.

---

## Running Locally

Serve the `Math/` root over any static HTTP server so shared stylesheets and scripts (`../../css/`, `../../js/`) resolve cleanly:

```bash
# From Math/
npx serve .
# Open http://localhost:3000/experiments/rotational-closure/
```
