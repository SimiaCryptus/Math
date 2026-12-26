# 01 — Background & Mental Models

> **Core Idea:** Every point in the cloud is simultaneously an *object* and a *rotation*. When you apply any point's rotation to the entire cloud, the rotated cloud should land right back on top of the original points.

---

## 1. Plain-Language Mental Model

Imagine placing $N$ beads on a sphere. Normally, a bead is just a location. In **Almost-Group Lab**, each bead $g_i$ also encodes a **rotation** in 2D, 3D, or 4D space.

Pick any bead $g_i$ and apply its rotation to the entire set $G = \{g_1, \dots, g_N\}$, producing a "ghost" copy $g_i \cdot G = \{g_i g_1, \dots, g_i g_N\}$.

- If every ghost bead lands **dead-center** on an existing bead of $G$, then $G$ is **closed under multiplication**. For a finite set of distinct rotations, closure alone automatically implies all four group axioms (closure, associativity, identity, and inverses): the point cloud has self-assembled into a **finite rotation group**.
- If some ghost beads miss their targets, the missed distance is the **closure defect**. Optimizing the beads to minimize this defect turns abstract group theory into a continuous physics simulation.

### Why Forbidden Population Counts Exist

In 2D ($SO(2)$, rotations of a circle), you can build an exact rotation group for **any** integer $N \ge 1$: just place $N$ equally spaced points around the circle (the cyclic group $C_N$).

In 3D ($SO(3)$), geometry becomes dramatically stricter. Apart from flat 1D rings ($C_N$) and 2D-like dihedral double-rings ($D_{N/2}$ for even $N$), **only three genuinely 3D finite rotation groups exist**:

| Group | Order $N$ | Geometric Realization | Minimum Separation $\delta_{\min}$ |
| :--- | :---: | :--- | :---: |
| **Tetrahedral $T$** | 12 | Chiral symmetries of a regular tetrahedron | $\sqrt{3}/2 \approx 0.866$ |
| **Octahedral $O$** | 24 | Chiral symmetries of a cube / octahedron | $\sqrt{2}/2 \approx 0.707$ |
| **Icosahedral $I$** | 60 | Chiral symmetries of an icosahedron / dodecahedron | $\approx 0.500$ |

In 4D ($S^3 \cong SU(2)$, the unit quaternions without antipodal identification), the genuinely 4D finite subgroups follow the **ADE / McKay classification**:

- **$2T$ ($N = 24$):** Vertices of the regular 4D **24-cell** ($\delta_{\min} = 1.000$).
- **$2O$ ($N = 48$):** Compound of two dual 24-cells.
- **$2I$ ($N = 120$):** Vertices of the regular 4D **600-cell**.

When you ask the optimizer for a **forbidden count** — such as $N = 13$ or $N = 20$ in 3D — no exact 3D group exists. If you prevent the cloud from cheating by flattening into a 1D ring $C_N$, the system settles into a **frustrated almost-group**: an approximate symmetry structure with permanent geometric tension and glowing defect lines.

---

## 2. Supported Manifolds & Distance Metrics

The lab unifies five manifolds under the same differentiable TensorFlow.js pipeline:

1. **$SO(3) \cong S^3 / \{\pm 1\}$ (`so3`, default):** Each 3D rotation is stored as a unit quaternion $q_i \in S^3 \subset \mathbb{R}^4$. Because $+q$ and $-q$ represent the identical 3D rotation, squared distance uses the smooth quotient-invariant Frobenius metric:
   $$d_{SO(3)}^2(u, v) = 1 - (u \cdot v)^2 \in [0, 1]$$
2. **$S^3 \cong SU(2)$ (`s3`):** Unit quaternions *without* sign identification ($+q \neq -q$), using chordal squared distance:
   $$d_{S^3}^2(u, v) = \|u - v\|_2^2 = 2 - 2(u \cdot v) \in [0, 4]$$
3. **$SO(4) \cong (S^3_L \times S^3_R) / \{\pm(1,1)\}$ (`so4`):** Pairs of unit quaternions $(q_L, q_R) \in \mathbb{R}^8$ acting by left/right multiplication with metric:
   $$d_{SO(4)}^2\big((a_L, a_R), (b_L, b_R)\big) = 1 - (a_L \cdot b_L)(a_R \cdot b_R) \in [0, 2]$$
4. **$S^2$ Polyhedral Axis Mode (`s2-axis`):** Points $x_i \in S^2 \subset \mathbb{R}^3$ act on each other by Rodrigues rotation $R(x_i, \theta_i) x_j$ around axis $x_i$ by angle $\theta_i$ (default $\theta = \pi$, half-turns). Exact minimizers are spherical root systems / quandles such as the octahedron ($N = 6$) and cuboctahedron ($N = 12$).
5. **$SO(2) \cong S^1$ (`so2`):** 2D complex unit vectors $z_i = (\cos\phi_i, \sin\phi_i)$ — a clean baseline where every $N$ converges to the regular $N$-gon $C_N$.

---

## 3. Governing Objective & Regularizers

For every ordered pair $(i, j)$, form the product $p_{ij} = g_i \cdot g_j$ and the $N \times N \times N$ squared-distance tensor $E_{ijk} = d^2(p_{ij}, g_k)$.

### Hard Closure RMS (Diagnostic)

$$\mathcal{E}_{\text{close}}(G) = \sqrt{\frac{1}{N^2} \sum_{i=1}^{N} \sum_{j=1}^{N} \min_{k} E_{ijk}}$$

### Differentiable Composite Loss (Training)

$$\mathcal{L}(G) = w_{\text{close}}\,\mathcal{L}_{\text{close}} + w_{\text{rep}}\,\mathcal{L}_{\text{rep}} + w_{\text{ent}}\,\mathcal{L}_{\text{ent}} + w_{\text{iso}}\,\mathcal{L}_{\text{iso}} + w_{\text{inv}}\,\mathcal{L}_{\text{inv}}$$

- **Smooth Closure ($\mathcal{L}_{\text{close}}$):** Uses Boltzmann expected nearest-neighbor distance (default) or Log-Sum-Exp softmin at temperature $\tau$ (optionally annealed $\tau_t = \max(0.004, \tau_0 \cdot 0.996^t)$):
  $$w_{ijk} = \frac{\exp(-E_{ijk}/\tau)}{\sum_m \exp(-E_{ijm}/\tau)}, \qquad \mathcal{L}_{\text{close}}^{\text{boltz}} = \frac{1}{N^2}\sum_{i,j,k} w_{ijk} E_{ijk}$$
- **Riesz Repulsion ($\mathcal{L}_{\text{rep}}$):** $\frac{1}{N(N-1)}\sum_{i \neq j}(d^2(g_i, g_j) + 0.01)^{-s/2}$ prevents trivial collapse where all $N$ points merge onto the identity $e$.
- **Isotropy Guard ($\mathcal{L}_{\text{iso}}$):** $\big\|\frac{1}{N} G^\top G - \frac{1}{d} I_d\big\|_F^2$ equals $0$ for genuinely 3D/4D groups ($T, O, I, 2T, 2O, 2I$) and is strictly positive when the cloud flattens onto a 1D great circle $C_N$ (rank 2).
- **Geometric Entropy ($\mathcal{L}_{\text{ent}}$):** Negative Shannon entropy $-H(G)$ of pairwise Gaussian kernel densities (shared with Geometric Entropy Lab).
- **Inverse & Identity Prior ($\mathcal{L}_{\text{inv}}$):** Optional explicit pressure keeping $e \in G$ and $g_i^{-1} \in G$ even at frustrated $N$.

After each gradient step, every point is hard-projected back onto its manifold ($S^3$, $S^3 \times S^3$, $S^2$, or $S^1$), and if `Pin Identity` is checked, $g_0$ is held fixed at $e$.

---

## 4. Visual & Diagnostics Decoder

### 3D / 4D Stage

- **Point Color (Defect Mode):** **Cyan** means the element's row closure error is near zero; **magenta** highlights frustrated elements whose products miss the set.
- **Point Color (Order Mode):** Colors elements by their rotational order $m$ ($1, 2, 3, 4, 5, \dots$-fold axes).
- **Test-Rotation Ghost Overlay:** Hover or click any point $g_i$ (or any row of the Cayley table) to animate $g_i \cdot G$ as translucent rings with residual vectors pointing to each ghost's nearest neighbor. When $G$ is an exact group, every ring snaps dead-center onto an existing point.

### Floating Diagnostics Card

- **Group Badge:** Automatic fingerprinter classifying exact subgroups (`T — Tetrahedral (12)`, `O — Octahedral (24)`, `2T — 24-Cell (24)`, `Icosa / Cubocta (12)`), collapsed 1D rings (`Near-C_13 (1D)`), or frustrated `Almost-Group (N)`.
- **Cayley / Defect / Orders / Pareto Tabs:**
  - **Cayley:** Induced $N \times N$ multiplication table $M_{ij} = \arg\min_k E_{ijk}$.
  - **Defect:** Heatmap of pairwise closure errors $e_{ij}^{\text{hard}}$.
  - **Orders:** Histogram of element rotational orders $m \in \{1, \dots, 12\}$.
  - **Pareto:** Trajectory plotting Closure RMS vs. Geometric Entropy $H$.
- **Six Algebraic Metrics:**
  - `Close RMS`: Hard closure error $\mathcal{E}_{\text{close}}$ ($0$ for exact groups).
  - `Min Sep δ`: Smallest pairwise distance $\delta_{\min}$ (flags collapse if $\to 0$).
  - `Cov Rank`: Effective rank of the covariance matrix $\frac{1}{N}G^\top G$ (`4/4` for 3D/4D groups, `2/4` for 1D cyclic collapse).
  - `Latin Δ`: Fraction of Cayley rows/columns with duplicate entries (`0%` iff every $g_i$ acts bijectively).
  - `Assoc Δ`: Fraction of triples $(i, j, k)$ violating $M_{M_{ij}, k} = M_{i, M_{jk}}$ (`0%` for exact groups; non-zero when nearest-neighbor rounding breaks associativity!).
  - `Inv Def`: RMS distance from each $g_i^{-1}$ to its nearest neighbor in $G$.

---

## 5. Control-Panel Decoder

- **Top HUD:** `Start/Pause` (`Space`), `Step`, `Reset` (`R`), quick `Preset` selector, live telemetry (`E`, `δ`, `step`), and `Settings` (`S`).
- **Group Tab:** `Space`, `Population N`, `Initialization` (`Haar Random Uniform`, `Perturbed Subgroup`, `Great Circle`, `Fibonacci Spiral`), `Random Seed`, `Pin Identity`, and `S² Rotation Angle`.
- **Loss Tab:** `Closure Weight`, `Softmin Mode`, `Temperature τ`, `Auto-Anneal τ`, `Symmetric Chamfer`, `Isotropy Guard`, `Riesz Repulsion`, `Geometric Entropy`, `Inverse Prior`, `Optimizer` (`Adam`, `L-BFGS`, `QQN`), `Learning Rate`, `Minibatch B`, and `Custom TFJS`.
- **View Tab:** `Projection` (`Orbit Polyhedron (S²)`, `Axis-Angle Ball`, `Stereographic 4D`, `Direct S²`), `Color By`, `Matrix Ordering`, wireframe/triad toggles, and 4D stereographic rotation planes (`XW`, `YW`, `ZW`).
- **Data Tab:** One-click `Copy Share URL`, `Copy Config JSON`, `Export Cayley CSV`, and `Export Coords JSON`.
