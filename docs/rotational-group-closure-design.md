# Rotational Group Closure & Almost-Groups Lab — Experiment Design Specification

> **Working Title:** Almost-Group Lab (`Math/experiments/rotational-closure/`)  
> **Sibling Lab:** [Geometric Entropy Lab](../experiments/geometric-entropy/README.md)  
> **Standards:** [EXPERIMENT_UI_BEST_PRACTICES.md](../EXPERIMENT_UI_BEST_PRACTICES.md) · [EXPERIMENT_CONFIG_BEST_PRACTICES.md](../EXPERIMENT_CONFIG_BEST_PRACTICES.md)

---

## 1. Concept & Motivation

In [Geometric Entropy Lab](../experiments/geometric-entropy/README.md), $N$ points on a 3D manifold rearrange themselves via TensorFlow.js automatic differentiation to extremize the Shannon entropy of their pairwise-distance kernel densities. That objective captures _metric uniformity_, which is wildly degenerate on a sphere: infinitely many distinct point clouds hit the exact same entropy ceiling $\ln N$.

**Almost-Group Lab** replaces metric uniformity with **algebraic self-symmetry**:

> _Every point in the set is simultaneously interpreted as a rotation. Applying any point's rotation to the entire set should reproduce the same set — or come as close to doing so as geometry allows._

Formally, for a finite set of $N$ elements $G = \{g_1, \dots, g_N\}$ in a rotation group (or $N$ polyhedral axes acting on $S^2$), we apply **every** element $g_i$ as a test rotation to **every** element $g_j$, and sum the squared distances from each rotated point $g_i \cdot g_j$ to its nearest neighbor in $G$:

$$\mathcal{L}_{\text{close}}(G) = \frac{1}{N^2} \sum_{i=1}^{N} \sum_{j=1}^{N} \min_{k \in \{1,\dots,N\}} d^2(g_i \cdot g_j,\, g_k)$$

When $\mathcal{L}_{\text{close}}(G) = 0$ (and all $g_i$ are distinct), $G$ is closed under multiplication — which for any finite subset of a group automatically guarantees identity, inverses, and associativity, making $G$ an **exact finite subgroup**.

What makes this experiment rich is **geometric frustration at forbidden population counts**:

- In 2D ($SO(2) \cong S^1$), an exact rotational group $C_N$ exists for _every_ integer $N \ge 1$.
- In 3D ($SO(3)$), aside from the 1D cyclic rings $C_N$ and 2D-like dihedral pairs $D_{N/2}$, **only three genuinely 3D finite subgroups exist**: tetrahedral $T$ ($N=12$), octahedral $O$ ($N=24$), and icosahedral $I$ ($N=60$).
- In 4D ($S^3 \cong SU(2)$, the unit quaternions), the genuinely 4D finite subgroups are the **ADE / McKay binary polyhedral groups**: $2T$ ($N=24$, the **24-cell**), $2O$ ($N=48$), and $2I$ ($N=120$, the **600-cell**).

When we forbid trivial collapse and 1D/2D axial degeneracy (via repulsion, geometric entropy, or an isotropy regularizer) and run the optimizer at a **forbidden count** — such as $N = 13, 15, 20, 25, 36, 50$ in $SO(3)$, or $N = 30, 60, 100$ in $S^3$ — the system cannot reach $\mathcal{L}_{\text{close}} = 0$. Instead, it settles into **metastable almost-groups**: approximate finite subgroups with localized symmetry fault lines, defect-perturbed Platonic/4D polytopes, and sharp phase transitions between 3D almost-groups and collapsed 1D cyclic rings.

### Relationship to Geometric Entropy Lab

| Aspect                       | Geometric Entropy Lab                                                      | Almost-Group Lab (This Design)                                                                                         |
| ---------------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| **State space**              | $X \in \mathcal{M}^N \subset \mathbb{R}^{N \times 3}$ (12 surfaces/shells) | $G \in \mathcal{G}^N$ for $\mathcal{G} \in \{SO(3),\, S^3,\, SO(4),\, S^2\text{-axes},\, SO(2)\}$                      |
| **Primary objective**        | Shannon entropy $H(X)$ of pairwise Gaussian KDE                            | Self-closure loss $\mathcal{L}_{\text{close}}(G)$ (nearest-neighbor error of $g_i G$ to $G$)                           |
| **Degeneracy / frustration** | Underdetermined ceiling ($H = \ln N$ is a continuum)                       | Overdetermined at forbidden $N$ (frustrated competition between closure & isotropy)                                    |
| **Optimization engine**      | TFJS autodiff + `Adam` / `L-BFGS` / `QQN` + hard re-projection             | Identical TFJS stack + softmin temperature annealing + optional minibatching                                           |
| **Primary visual cue**       | Point color = local density (cyan $\to$ magenta)                           | Point color = per-element closure defect (cyan = exact, magenta = frustrated) + **interactive ghost-rotation overlay** |
| **Side-panel diagnostics**   | Density Histogram & Reordered Distance Matrix                              | **Approximate Cayley Table** ($N \times N$), Closure Error Heatmap, Element Order Spectrum, & Pareto Phase Plot        |

---

## 2. Mathematical Formulation

### 2.1 Smooth Self-Closure Objective

Let $G = \{g_1, \dots, g_N\}$ be $N$ elements in a compact Lie group $\mathcal{G}$ equipped with a smooth bi-invariant squared distance $d^2(\cdot, \cdot)$. For every ordered pair $(i, j) \in \{1, \dots, N\}^2$, form the left-translated product:

$$p_{ij} = g_i \cdot g_j$$

and compute the $N \times N \times N$ squared-distance tensor:

$$E_{ijk} = d^2(p_{ij},\, g_k)$$

#### Exact (Hard) Closure Error (Diagnostic Metric)

$$e_{ij}^{\text{hard}} = \min_{k \in \{1,\dots,N\}} E_{ijk}, \qquad \mathcal{E}_{\text{close}}(G) = \sqrt{\frac{1}{N^2} \sum_{i=1}^{N} \sum_{j=1}^{N} e_{ij}^{\text{hard}}}$$

While $e_{ij}^{\text{hard}}$ is piecewise differentiable, its gradient flows exclusively through the single winning neighbor $k^* = \arg\min_k E_{ijk}$, causing discontinuous gradient jumps across Voronoi boundaries.

#### Differentiable Relaxations (Training Loss)

The lab supports two smooth relaxations parameterized by a closure temperature $\tau > 0$ (default $\tau = 0.05$, optionally annealed):

1. **Boltzmann Expected Nearest-Neighbor Distance (Default):**
   $$w_{ijk} = \frac{\exp(-E_{ijk} / \tau)}{\sum_{m=1}^{N} \exp(-E_{ijm} / \tau)}, \qquad \mathcal{L}_{\text{close}}^{\text{boltz}}(G) = \frac{1}{N^2} \sum_{i=1}^{N} \sum_{j=1}^{N} \sum_{k=1}^{N} w_{ijk}\, E_{ijk}$$
   _Advantage:_ Strictly non-negative ($\mathcal{L}_{\text{close}}^{\text{boltz}} \ge \min_k E_{ijk} \ge 0$), equals $0$ iff exact closure holds, and blends smoothly across competing neighbors near Voronoi faces.

2. **Log-Sum-Exp Softmin:**
   $$\mathcal{L}_{\text{close}}^{\text{lse}}(G) = \frac{1}{N^2} \sum_{i=1}^{N} \sum_{j=1}^{N} \left(-\tau \ln \sum_{k=1}^{N} \exp\!\left(-\frac{E_{ijk}}{\tau}\right)\right)$$
   _Note:_ Shifted by up to $-\tau \ln N$ when multiple neighbors tie; useful for sharper basin capture with L-BFGS.

#### Optional Symmetric (Two-Sided) Chamfer Closure

Because left-multiplication by $g_i$ is an isometry, if $G$ is well-separated then one-sided closure ($g_i G \subseteq G$) already implies surjectivity ($g_i G = G$). However, during early transients or on frustrated almost-groups, adding the reverse term penalizes "orphan" points that no product lands near:

$$\mathcal{L}_{\text{close}}^{\text{sym}}(G) = \frac{1}{2 N^2} \sum_{i=1}^{N} \left( \sum_{j=1}^{N} \operatorname{softmin}_k(E_{ijk}) + \sum_{k=1}^{N} \operatorname{softmin}_j(E_{ijk}) \right)$$

---

### 2.2 Supported Group & Polyhedral Manifolds

The experiment supports **five** geometric spaces unified under the same differentiable projection-and-closure pipeline.

#### Mode 1: $SO(3) \cong S^3 / \{\pm 1\}$ — 3D Rotational Groups (Default)

- **Parameterization:** Each rotation $R_i \in SO(3)$ is stored as a unit quaternion $q_i = (w_i, x_i, y_i, z_i) \in S^3 \subset \mathbb{R}^4$, projected via $\Pi_{S^3}(q) = q / (\|q\|_2 + \epsilon)$ ($\epsilon = 10^{-8}$).
- **Group Action:** Hamilton quaternion product $p_{ij} = q_i \otimes q_j$:
  $$(w_1, \mathbf{v}_1) \otimes (w_2, \mathbf{v}_2) = \big(w_1 w_2 - \mathbf{v}_1 \cdot \mathbf{v}_2,\; w_1 \mathbf{v}_2 + w_2 \mathbf{v}_1 + \mathbf{v}_1 \times \mathbf{v}_2\big)$$
- **Quotient-Invariant Squared Distance:** Because $+q$ and $-q$ represent the identical 3D rotation, we use the exact normalized Frobenius metric on $3 \times 3$ rotation matrices:
  $$d_{SO(3)}^2(u, v) = 1 - (u \cdot v)^2 = \frac{1}{8}\|R(u) - R(v)\|_F^2 \in [0, 1]$$
  This formula is $C^\infty$ smooth everywhere (no $|u \cdot v|$ cusp at $180^\circ$ separation) and invariant under $u \mapsto -u$ and $v \mapsto -v$.
- **Exact Finite Subgroups:** $C_n$ (any $N$), $D_n$ ($N = 2n$), $T$ ($N = 12$), $O$ ($N = 24$), $I$ ($N = 60$).

#### Mode 2: $S^3 \cong SU(2) \cong \mathrm{Spin}(3)$ — Binary Groups & 4D Regular Polytopes

- **Parameterization & Action:** Unit quaternions $q_i \in S^3 \subset \mathbb{R}^4$ under $p_{ij} = q_i \otimes q_j$, **without** antipodal identification ($+q \neq -q$).
- **Squared Distance:** Chordal distance on $S^3$:
  $$d_{S^3}^2(u, v) = \|u - v\|_2^2 = 2 - 2\,(u \cdot v) \in [0, 4]$$
- **Exact Finite Subgroups (ADE / McKay Classification):**
  - $C_n$ (any $N$), $2D_n$ ($N = 4n$)
  - $2T$ ($N = 24$): vertices of the **regular 24-cell**
  - $2O$ ($N = 48$): compound of two dual 24-cells
  - $2I$ ($N = 120$): vertices of the **regular 600-cell**

#### Mode 3: $SO(4) \cong (S^3_L \times S^3_R) / \{\pm(1,1)\}$ — Full 4D Rotational Groups

Every 4D rotation $R \in SO(4)$ acts on $v \in \mathbb{H} \cong \mathbb{R}^4$ as $v \mapsto q_L \otimes v \otimes q_R^{-1}$, where $(q_L, q_R) \in S^3 \times S^3$ and $(q_L, q_R) \sim (-q_L, -q_R)$.

- **Parameterization:** Pairs $g_i = (q_{L,i}, q_{R,i}) \in \mathbb{R}^8$, projected componentwise onto $S^3 \times S^3$:
  $$\Pi_{S^3 \times S^3}(q_L, q_R) = \left(\frac{q_L}{\|q_L\|_2 + \epsilon},\; \frac{q_R}{\|q_R\|_2 + \epsilon}\right)$$
- **Group Action:** Independent quaternion multiplication in each factor:
  $$(a_L, a_R) \cdot (b_L, b_R) = (a_L \otimes b_L,\; a_R \otimes b_R)$$
- **Exact Quotient-Invariant Squared Distance:** Using $\operatorname{tr}(R(q_L, q_R)) = 4 (q_L)_w (q_R)_w$, the trace of $R_1^\top R_2$ is $4(a_L \cdot b_L)(a_R \cdot b_R)$, giving the exact normalized Frobenius metric on $SO(4)$:
  $$d_{SO(4)}^2\big((a_L, a_R),\, (b_L, b_R)\big) = 1 - (a_L \cdot b_L)(a_R \cdot b_R) = \frac{1}{8}\|R_1 - R_2\|_F^2 \in [0, 2]$$
  _Sanity checks:_ invariant under $(b_L, b_R) \mapsto (-b_L, -b_R)$; equals $2$ for inversion $-I_4 = (-1, 1)$; restricts identically to $d_{SO(3)}^2$ on the diagonal subgroup $q_L = q_R$.
- **Exact Finite Subgroups:** Rich Conway–Smith classification (duoprismatic, chiral/achiral 4D polyhedral products like $(2T \times 2T)/\{\pm 1\}$ of order $288$, $(C_n \times 2T)/\{\pm 1\}$, etc.) plus genuinely 4D double-rotation almost-groups at small $N$ (e.g., $N = 16, 20, 36$).

#### Mode 4: $S^2$ Polyhedral Axis-Rotation Mode (Direct 3D Polyhedra)

Directly mirrors the $S^2$ point cloud of `geometric-entropy`: each point $x_i \in S^2 \subset \mathbb{R}^3$ is a vertex on the unit sphere, and also defines a 3D rotation $R(x_i, \theta_i)$ around axis $x_i$ by angle $\theta_i$ via **Rodrigues' formula**:

$$p_{ij} = R(x_i, \theta_i)\, x_j = x_j \cos\theta_i + (x_i \times x_j)\sin\theta_i + x_i (x_i \cdot x_j)(1 - \cos\theta_i)$$

with chordal squared distance $d_{S^2}^2(u, v) = 2 - 2(u \cdot v)$.

Three angle sub-modes are exposed:

- **Fixed Half-Turns ($\theta = \pi$, Default):** $R(x_i, \pi) x_j = 2(x_i \cdot x_j) x_i - x_j$. Minimizers are **spherical symmetric sets / root systems** — e.g. octahedron ($N=6$), cuboctahedron ($N=12$), icosidodecahedron ($N=30$), and antipodal prisms.
- **Fixed $k$-Fold Rotation ($\theta = 2\pi/k$):** E.g., $\theta = 2\pi/3$ discovers the tetrahedron ($N=4$) and cube ($N=8$); $\theta = 2\pi/4$ discovers the octahedron ($N=6$); $\theta = 2\pi/5$ discovers the icosahedron ($N=12$).
- **Learnable Global or Per-Point Angle ($\theta$ or $\theta_i$):** Jointly optimizes angles alongside vertex positions, constrained to $\theta_i \in [\theta_{\min}, \pi]$ (default $\theta_{\min} = 0.25\text{ rad}$) to prevent trivial collapse to $\theta_i = 0$ ($R = I$).

_(Pedagogical note for docs: Unlike $SO(3)$, a point $x_i \in S^2$ alone cannot encode a general 3D rotation without choosing a twist angle $\theta_i$ — geometrically reflecting the Hopf fibration $S^1 \hookrightarrow S^3 \to S^2$ and spherical holonomy.)_

#### Mode 5: $SO(2) \cong S^1$ — 2D Pedagogical Baseline

Points $z_i = (\cos\phi_i, \sin\phi_i) \in S^1$ under complex multiplication, $d_{S^1}^2(u, v) = 2 - 2(u \cdot v)$. Every $N \ge 1$ converges cleanly to the exact regular $N$-gon $C_N$, providing an immediate visual contrast to the forbidden counts of 3D and 4D.

---

### 2.3 Preventing Collapse & Axial Degeneracy: The Composite Loss

Minimizing $\mathcal{L}_{\text{close}}$ alone has **two severe degeneracies**:

1. **Point-Collapse Degeneracy:** Collapsing all $N$ points to the identity $e$ (or duplicating points onto a smaller subgroup of size $M < N$) yields $\mathcal{L}_{\text{close}} = 0$ trivially.
2. **Axial / Low-Dimensional Degeneracy:** In $SO(3)$ and $S^3$, the 1D cyclic subgroup $C_N$ exists for _every_ $N$, and the dihedral subgroup $D_{N/2}$ exists for _every_ even $N$. Without a dimensionality or uniform-spreading pressure, a forbidden-count run (e.g., $N=17$) will simply flatten onto a single great circle $C_{17}$ to achieve zero closure error.

To force genuine 3D/4D **almost-groups** at forbidden $N$, the lab minimizes a modular composite objective:

$$\mathcal{L}(G) = w_{\text{close}}\,\mathcal{L}_{\text{close}}(G) + w_{\text{rep}}\,\mathcal{L}_{\text{rep}}(G) + w_{\text{ent}}\,\mathcal{L}_{\text{ent}}(G) + w_{\text{iso}}\,\mathcal{L}_{\text{iso}}(G) + w_{\text{inv}}\,\mathcal{L}_{\text{inv}}(G) + \mathcal{L}_{\text{custom}}(G)$$

| Term                                                        | Formula                                                                                                                                        | Role                                                                                                                                                     |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Closure** $\mathcal{L}_{\text{close}}$                    | Boltzmann or LSE softmin of $d^2(g_i g_j, g_k)$                                                                                                | Drives algebraic self-closure ($g_i G \approx G$)                                                                                                        |
| **Pairwise Repulsion** $\mathcal{L}_{\text{rep}}$           | $\frac{1}{N(N-1)} \sum_{i \neq j} \big(d^2(g_i, g_j) + \epsilon_{\text{rep}}\big)^{-s/2}$ (default $s = 2$)                                    | Prevents point collapse & duplicate points; encourages Thomson-like uniform packing across the full manifold                                             |
| **Geometric Entropy** $\mathcal{L}_{\text{ent}}$            | $-H(G)$ from Gaussian KDE $\rho_i = \sum_j \exp(-d^2(g_i, g_j)/\tau_{\text{ent}})$                                                             | Direct bridge to `geometric-entropy`: equalizes local neighborhood densities without forcing rigid crystal spacing                                       |
| **Isotropy / Anti-Cyclic Guard** $\mathcal{L}_{\text{iso}}$ | On $S^3$/$SO(3)$: $\big\|\frac{1}{N} \sum_i q_i q_i^\top - \frac{1}{4} I_4\big\|_F^2$ (2-design isotropy) or $-\ln\det(\Sigma_G + \epsilon I)$ | Penalizes flattening onto a 1D great circle ($C_N$, rank-2 covariance in $\mathbb{R}^4$) or dihedral pair ($D_n$), forcing genuinely 3D/4D almost-groups |
| **Inverse & Identity Prior** $\mathcal{L}_{\text{inv}}$     | $\frac{1}{N}\sum_i \operatorname{softmin}_k d^2(g_i^{-1}, g_k) + \operatorname{softmin}_k d^2(e, g_k)$                                         | Optional ($w_{\text{inv}} = 0$ by default, since exact closure implies both; useful at forbidden $N$ to enforce symmetric almost-groups containing $e$)  |
| **Custom TFJS Formula** $\mathcal{L}_{\text{custom}}$       | User JS expression with `(G, P, D, E, tf)`                                                                                                     | Mirrors `geometric-entropy`'s live custom potential sandbox                                                                                              |

**Optional Identity Pinning:** A toggle `pinIdentity` (default `true` for $SO(3)/S^3/SO(4)$) fixes $g_0 \equiv e$ by zeroing the gradient on index `0`. This removes the global left-coset gauge freedom ($G \mapsto h G$ is not closed unless $h = e$, while global conjugation $G \mapsto h G h^{-1}$ remains a symmetry) and anchors the visualization cleanly.

---

### 2.4 Algebraic Diagnostics & "Almost-Group" Metrics

Alongside the smooth training loss, every evaluation step computes exact algebraic invariants:

1. **Hard Closure RMS Error ($\mathcal{E}_{\text{close}}$):** Exact $\sqrt{\frac{1}{N^2}\sum_{i,j} \min_k d^2(g_i g_j, g_k)}$.
2. **Minimum Pairwise Separation ($\delta_{\min}$):** $\min_{i \neq j} d(g_i, g_j)$ — immediately flags point collapse if $\delta_{\min} \to 0$.
3. **Identity & Inverse Defects:** $\mathcal{E}_{\text{id}} = \min_k d(e, g_k)$ and $\mathcal{E}_{\text{inv}} = \sqrt{\frac{1}{N}\sum_i \min_k d^2(g_i^{-1}, g_k)}$.
4. **Induced Cayley Table ($M \in \{0, \dots, N-1\}^{N \times N}$):**
   $$M_{ij} = \arg\min_{k \in \{0,\dots,N-1\}} d^2(g_i \cdot g_j,\, g_k)$$
   From $M$, we compute two discrete group-axiom defect scores:
   - **Latin-Square Defect ($\Delta_{\text{Latin}} \in [0, 1]$):** Fraction of rows/columns of $M$ with duplicate entries (0 iff every $g_i$ acts bijectively on $G$).
   - **Associativity Defect ($\Delta_{\text{assoc}} \in [0, 1]$):** Fraction of sampled triples $(i, j, k)$ (exact for $N \le 32$, 2,000 random triples for $N > 32$) where $M_{M_{ij}, k} \neq M_{i, M_{jk}}$. _(Even though ambient Lie multiplication is associative, rounding to nearest neighbors breaks associativity on frustrated almost-groups!)_
5. **Element Order Spectrum:** For each $g_i$, find the smallest $m \in \{1, \dots, 12\}$ such that $d(g_i^m, e) < \delta_{\text{tol}}$ (or label as "aperiodic / frustrated").
6. **Automatic Group Fingerprinter:** When $\mathcal{E}_{\text{close}} < 10^{-3}$ and $\delta_{\min} > 0.05$, classifies the converged set by $(N, \text{rank}(\Sigma_G), \text{order histogram})$ as `C_N`, `D_{N/2}`, `T (12)`, `O (24)`, `I (60)`, `2T / 24-cell (24)`, `2O (48)`, `2I / 600-cell (120)`, or `Almost-Group (Defect = ...)`.

---

## 3. Forbidden Population Counts & Emergent Phenomena

This experiment is designed to make the following phenomena directly observable and reproducible:

| Regime                                | Manifold & $N$                                                              | Expected Emergent Behavior                                                                                                                                                                                                                                    |
| ------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Exact 3D Landmarks**                | $SO(3)$, $N \in \{12, 24, 60\}$                                             | Snaps cleanly to $T$, $O$, or $I$ ($\mathcal{E}_{\text{close}} < 10^{-4}$, $\Delta_{\text{Latin}} = 0$, $\Delta_{\text{assoc}} = 0$).                                                                                                                         |
| **Exact 4D Polytopes**                | $S^3$, $N \in \{24, 48, 120\}$                                              | Self-assembles the **24-cell** ($2T$), compound 24-cell ($2O$), and **600-cell** ($2I$) purely from algebraic closure!                                                                                                                                        |
| **Forbidden "+1 Interstitial"**       | $SO(3)$, $N = 13$ (isotropy on)                                             | Forms a distorted tetrahedral group $T$ plus a frustrated 13th element (or splits into a strained 3D defect cluster with localized magenta fault arcs).                                                                                                       |
| **The Dodecahedron Trap**             | $SO(3)$, $N = 20$ (isotropy on)                                             | 20 is the vertex count of a dodecahedron, but **no** 3D subgroup of order 20 exists in $SO(3)$ (only $C_{20}$ and $D_{10}$). Produces a rich frustrated almost-group or a phase transition into $D_{10}$ as $w_{\text{iso}}$ is lowered!                      |
| **Closure–Isotropy Phase Transition** | $SO(3)$, $N = 15$ or $N = 30$, sweeping $w_{\text{close}} / w_{\text{iso}}$ | First-order-like collapse: high $w_{\text{iso}}$ yields a 3D Thomson-like cloud with high $\mathcal{E}_{\text{close}}$; lowering $w_{\text{iso}}$ triggers a sudden jump into a 1D $C_N$ ring or $D_{N/2}$ double-ring with $\mathcal{E}_{\text{close}} = 0$. |
| **Polyhedral Half-Turn Root Systems** | $S^2$ axes, $\theta = \pi$, $N \in \{6, 12, 30\}$ vs. $N = 10, 14$          | Exact octahedron ($6$), cuboctahedron ($12$), and icosidodecahedron ($30$); frustrated spherical almost-designs at forbidden $N$.                                                                                                                             |
| **4D Double-Rotation Almost-Groups**  | $SO(4)$, $N = 16, 24, 36$                                                   | Explores coupled left/right isoclinic rotations $(q_L, q_R)$, discovering Clifford-torus subgroups and genuinely 4D almost-groups.                                                                                                                            |

---

## 4. TensorFlow.js Architecture & Performance Budget

### 4.1 Vectorized $O(N^3)$ Tensor Contraction

The core closure computation avoids all JavaScript loops and reduces to a single batched `tf.matMul`, running entirely on the WebGL backend inside `tf.tidy()`:

```js
// Quaternions G: shape [N, 4] (unit normalized)
function quaternionProducts(G) {
  // Split components: each [N, 1] and [1, N]
  const [w, x, y, z] = tf.split(G, 4, 1); // each [N, 1]
  const wt = w.transpose(),
    xt = x.transpose(),
    yt = y.transpose(),
    zt = z.transpose();

  const pw = w.mul(wt).sub(x.mul(xt)).sub(y.mul(yt)).sub(z.mul(zt));
  const px = w.mul(xt).add(x.mul(wt)).add(y.mul(zt)).sub(z.mul(yt));
  const py = w.mul(yt).sub(x.mul(zt)).add(y.mul(wt)).add(z.mul(xt));
  const pz = w.mul(zt).add(x.mul(yt)).sub(y.mul(xt)).add(z.mul(wt));

  return tf.stack([pw, px, py, pz], 2); // [N, N, 4]
}

function computeClosureLoss(G, mode, tau, lossType) {
  const N = G.shape[0];
  const P = quaternionProducts(G); // [N, N, 4]
  const PFlat = P.reshape([N * N, 4]); // [N^2, 4]
  const dots = tf.matMul(PFlat, G, false, true); // [N^2, N]

  // Quotient-invariant SO(3) or chordal S^3 squared distance
  const distSq =
    mode === 'so3'
      ? tf.sub(1.0, tf.square(dots)) // [N^2, N] in [0, 1]
      : tf.sub(2.0, tf.mul(2.0, dots)); // [N^2, N] in [0, 4]

  if (lossType === 'lse') {
    const lse = tf.logSumExp(tf.div(tf.neg(distSq), tau), 1);
    return tf.mean(tf.mul(-tau, lse));
  }
  // Boltzmann expected nearest-neighbor distance (default)
  const weights = tf.softmax(tf.div(tf.neg(distSq), tau), 1);
  return tf.mean(tf.sum(tf.mul(weights, distSq), 1));
}
```

For **$SO(4)$**, we compute `dotsL = P_L @ G_L^T` and `dotsR = P_R @ G_R^T` (two `[N^2, N]` matmuls) and form `distSq = 1 - dotsL * dotsR`.

### 4.2 Memory & Throughput Budget + Stochastic Minibatching

| Population $N$          | Tensor Size `[N^2, N]` (float32)                 | Exact Full-Batch Cost                | Recommended Execution Mode                                                                                   |
| ----------------------- | ------------------------------------------------ | ------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| $N = 12$ ($T$)          | $1{,}728$ floats ($\approx 7\text{ KB}$)         | Trivial ($>60\text{ FPS}$)           | Full batch (`Adam`, `L-BFGS`, `QQN`)                                                                         |
| $N = 24$ ($O$, 24-cell) | $13{,}824$ floats ($\approx 55\text{ KB}$)       | Very fast ($60\text{ FPS}$)          | Full batch (`Adam`, `L-BFGS`, `QQN`)                                                                         |
| $N = 60$ ($I$)          | $216{,}000$ floats ($\approx 0.86\text{ MB}$)    | Fast ($45\text{–}60\text{ FPS}$)     | Full batch (`Adam`, `L-BFGS`, `QQN`)                                                                         |
| $N = 120$ (600-cell)    | $1{,}728{,}000$ floats ($\approx 6.9\text{ MB}$) | Moderate ($15\text{–}30\text{ FPS}$) | Full batch or Minibatch ($B = 24\text{–}32$)                                                                 |
| $N > 120$ (up to $240$) | $> 6.9\text{ MB}$                                | Heavy in full batch                  | **Stochastic Test-Rotation Minibatching** ($B$ sampled rows $g_i$ per step $\implies O(B N^2)$, `Adam` only) |

_Optimizer compatibility rule:_ When stochastic minibatching ($B < N$) is enabled, force or warn against `L-BFGS` and `QQN` (which assume a deterministic objective for curvature pairs and line search) and default to `Adam`.

### 4.3 Differentiable Projection & Training Loop

Directly mirrors `geometric-entropy/docs/algorithm-and-math.md` §3.1:

```mermaid
flowchart LR
    A["state.elements (tf.Variable [N, d])"] --> B["projectToGroup (S3 / S3xS3 / S2 / S1)"]
    B --> C["computeClosureLoss (Group Action -> MatMul -> Softmin)"]
    C --> D["Composite Loss (Closure + Repulsion + Entropy + Isotropy + Custom)"]
    D --> E["computeGradients (TFJS Autodiff + optional pinIdentity mask)"]
    E --> F["optimizer.applyGradients (Adam / L-BFGS / QQN)"]
    F --> G["Hard Post-Step Projection & Temperature Anneal"]
    G --> H["Exact Diagnostics (Hard RMS, Cayley Table, Order Spectrum)"]
    H --> A
```

---

## 5. Visualization, Interaction & UI Specification

The UI strictly follows [EXPERIMENT_UI_BEST_PRACTICES.md](../EXPERIMENT_UI_BEST_PRACTICES.md): a full-viewport (`100vw × 100dvh`), zero-scroll, canvas-first studio with a minimal floating `.exp-hud` pill and a single non-modal `.exp-settings-popup`.

### 5.1 3D Stage & Projection Views

Because $SO(3)$, $S^3$, and $SO(4)$ are 3- to 6-dimensional manifolds, the user can switch seamlessly between four live 3D projections on the main canvas (without resetting the simulation):

1. **Orbit Polyhedron View ($S^2$, Default for $SO(3)$):**
   Applies every rotation $g_i$ to a movable **probe vector** $v_0 \in S^2$ (default generic position $(0.31, 0.57, 0.76)$ so no stabilizer collapses the orbit) and renders the resulting polyhedron $\{g_i v_0\} \subset S^2$ with optional spherical Delaunay wireframe (`d3-geo-voronoi`) and miniature local RGB orientation triads $(g_i e_x, g_i e_y, g_i e_z)$ at each vertex so the full $SO(3)$ frame is visible.
2. **Axis-Angle Ball ($B^3_\pi$, for $SO(3)$):**
   Maps each rotation $(u_i, \theta_i)$ ($\theta_i \in [0, \pi]$) to $\frac{\theta_i}{\pi} u_i$ inside the translucent unit ball, with identity at the origin and $180^\circ$ involutions on the boundary sphere. Clearly separates 1D cyclic $C_N$ lines from 3D polyhedral shells!
3. **Stereographic 4D Projection ($S^3 \to \mathbb{R}^3$, Default for $S^3$ & $SO(4)$):**
   Projects $q = (w, x, y, z) \in S^3$ via $(x, y, z) / (1.15 - w)$ with interactive 4D rotation planes (`xw`, `yw`, `zw`) and nearest-neighbor polytope edges — making the **24-cell** and **600-cell** immediately recognizable in 3D. For $SO(4)$, displays either the left/right factor projections side-by-side or the stereographic orbit $\{R_i v_0\} \subset S^3$.
4. **Direct $S^2$ Polyhedron View (Default for $S^2$ Axis Mode):**
   Identical aesthetic to `geometric-entropy`, adding optional rotation-axis spikes through each vertex.

### 5.2 Signature Interaction: Live Test-Rotation Ghost Overlay

- **Hover or click** any point $g_i$ on the canvas (or select row $i$ in the Cayley table) to activate the **Test-Rotation Inspector**:
  1. Smoothly animates a rigid-body interpolation from $G$ to the rotated **ghost cloud** $g_i G = \{g_i g_1, \dots, g_i g_N\}$ (rendered as translucent rings).
  2. Draws glowing **defect vectors** connecting each ghost point $g_i g_j$ to its nearest target $g_k \in G$, colored by error magnitude.
  3. On an exact group ($T, O, I, 2T, 2I$), every ghost ring snaps dead-center onto an existing point with zero residual vectors. On a forbidden-$N$ almost-group, the user immediately sees _which_ elements snap cleanly and _where_ the geometric frustration concentrates.

### 5.3 Visual Encoding & Color Modes

- **Closure Defect (Default):** Linearly maps per-element mean closure error $\bar{e}_i$ from **Cyan** `rgb(0, 210, 255)` ($\bar{e}_i = 0$, exact symmetry) to **Magenta** `rgb(255, 0, 255)` (highest defect) — maintaining visual continuity with `geometric-entropy`.
- **Element Order:** Categorical OKLCH palette keyed by detected order $m \in \{1, 2, 3, 4, 5, 6, \text{other}\}$, instantly highlighting 2-fold, 3-fold, 4-fold, and 5-fold symmetry axes.
- **Local Density:** Matches `geometric-entropy`'s KDE density coloring.

### 5.4 HUD & Centralized Settings Popup

- **Minimal Top `.exp-hud` Bar:**
  - Compact title/home pill (`Almost-Group Lab`)
  - Transport buttons: **Play/Pause** (`Space`), **Step**, **Reset** (`R`)
  - **Quick Preset** `<select>`
  - Compact tabular telemetry pill: `step · E_close · δ_min · Group ID`
  - Single **⚙ Settings** button (`S` or `,`)
- **Centralized Non-Modal `.exp-settings-popup` (4 Tabs):**
  1. **Group & Manifold:** Space (`so3`, `s3`, `so4`, `s2-axis`, `so2`), Population $N$ (`3–240`), $S^2$ axis angle mode/value, `pinIdentity`, Initialization (`random-uniform`, `perturbed-subgroup`, `great-circle`, `fibonacci`).
  2. **Loss & Optimizer:** Closure weight $w_{\text{close}}$, Softmin mode (`boltzmann` / `lse`), Temperature $\tau$ & auto-anneal, Symmetric Chamfer toggle, Repulsion weight $w_{\text{rep}}$ & exponent $s$, Geometric Entropy weight $w_{\text{ent}}$, Isotropy guard $w_{\text{iso}}$, Inverse prior $w_{\text{inv}}$, Optimizer (`adam` / `lbfgs` / `qqn`), Learning rate, Minibatch size $B$, Custom TFJS potential.
  3. **View & Overlay:** 3D Projection mode, Color mode, Show Triangulation / Polytope Edges, Show Orientation Triads, Test-Rotation Ghost Overlay toggle & animation speed, 4D rotation angles (`xw`, `yw`, `zw`), Theme picker (`css/themes.css`).
  4. **Data & Export:** Copy/Paste JSON config, Shareable URL, Named Favorites (`localStorage`), Export Cayley Table CSV, Export Coordinates JSON / ASCII STL (for $S^2$ orbit or polyhedron).
- **Opt-In Floating Diagnostic Panel (Right / Bottom Drawer):**
  - Tab 1: **Cayley Table & Closure Error Matrix** ($N \times N$ heatmap with `None`, `Spectral (Fiedler)`, `Element Order`, and `Greedy NN` reorderings; clicking a row triggers the Test-Rotation Ghost Overlay).
  - Tab 2: **Error & Order Histogram** (distribution of $e_{ij}$ + bar chart of element orders).
  - Tab 3: **Pareto Trajectory** (live scatter trace of $(\mathcal{E}_{\text{close}},\, \mathcal{L}_{\text{iso}} \text{ or } H)$ over steps).

---

## 6. Schema-Driven Configuration & Curated Presets

Following [EXPERIMENT_CONFIG_BEST_PRACTICES.md](../EXPERIMENT_CONFIG_BEST_PRACTICES.md), all tunable parameters live in a single versioned `CONFIG_SCHEMA` with short `urlKey` aliases, diff-from-defaults URL serialization, `popstate` support, and a deterministic `seed` for exact reproduction:

```js
export const CONFIG_SCHEMA = {
  space: {
    type: 'enum',
    options: ['so3', 's3', 'so4', 's2-axis', 'so2'],
    default: 'so3',
    urlKey: 'sp',
  },
  n: { type: 'int', min: 3, max: 240, default: 12, urlKey: 'n' },
  seed: { type: 'int', min: 1, max: 999999, default: 42, urlKey: 'seed' },
  pinIdentity: { type: 'bool', default: true, urlKey: 'pin' },
  axisAngleMode: {
    type: 'enum',
    options: ['pi', '2pi/3', '2pi/4', '2pi/5', 'learn-global', 'learn-each'],
    default: 'pi',
    urlKey: 'ang',
  },
  closureLoss: { type: 'enum', options: ['boltzmann', 'lse'], default: 'boltzmann', urlKey: 'cl' },
  symmetric: { type: 'bool', default: false, urlKey: 'sym' },
  tau: { type: 'float', min: 0.002, max: 1.0, precision: 4, default: 0.05, urlKey: 'tau' },
  annealTau: { type: 'bool', default: true, urlKey: 'ann' },
  wClose: { type: 'float', min: 0, max: 10, precision: 3, default: 1.0, urlKey: 'wc' },
  wRep: { type: 'float', min: 0, max: 10, precision: 4, default: 0.05, urlKey: 'wr' },
  repExp: { type: 'float', min: 0.5, max: 6.0, precision: 2, default: 2.0, urlKey: 're' },
  wEnt: { type: 'float', min: 0, max: 10, precision: 3, default: 0.0, urlKey: 'we' },
  wIso: { type: 'float', min: 0, max: 10, precision: 3, default: 0.5, urlKey: 'wi' },
  wInv: { type: 'float', min: 0, max: 10, precision: 3, default: 0.0, urlKey: 'winv' },
  optimizer: { type: 'enum', options: ['adam', 'lbfgs', 'qqn'], default: 'adam', urlKey: 'opt' },
  lr: { type: 'float', min: 0.0005, max: 0.5, precision: 4, default: 0.03, urlKey: 'lr' },
  batchSize: { type: 'int', min: 0, max: 128, default: 0, urlKey: 'bs' }, // 0 = full batch
  viewMode: {
    type: 'enum',
    options: ['orbit-s2', 'axis-angle', 'stereo-4d', 'direct-s2'],
    default: 'orbit-s2',
    urlKey: 'view',
  },
  colorMode: {
    type: 'enum',
    options: ['defect', 'order', 'density'],
    default: 'defect',
    urlKey: 'col',
  },
};
```

### Curated Signature Presets

| Preset ID        | Name                                | Key Settings                               | What to Watch For                                                                                                                                       |
| ---------------- | ----------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tetrahedral-12` | **Chiral Tetrahedral ($T$)**        | `so3`, $N=12$, `wIso=0.5`, `orbit-s2`      | Random cloud snaps into the 12-element chiral tetrahedral group; Cayley table becomes a clean Latin square with $\mathcal{E}_{\text{close}} \to 0$.     |
| `icosahedral-60` | **Icosahedral 60-Group ($I$)**      | `so3`, $N=60$, `wIso=0.8`, `tau=0.04`      | Emergent 5-fold, 3-fold, and 2-fold axes color-coded by element order; hover any point to see all 60 ghost frames snap into place.                      |
| `forbidden-13`   | **Forbidden $N=13$ Frustration**    | `so3`, $N=13$, `wIso=1.0`, `axis-angle`    | Impossible 3D group count: forms a strained tetrahedral core with a glowing magenta defect fault line. Lower `wIso` to watch it collapse into $C_{13}$! |
| `forbidden-20`   | **The Dodecahedron Trap ($N=20$)**  | `so3`, $N=20$, `wIso=1.2`, `orbit-s2`      | 20 vertices cannot form a 3D rotation group; explores the frustrated boundary between $D_{10}$ and an isotropic 3D almost-group.                        |
| `cell-24`        | **24-Cell in 4D ($2T$)**            | `s3`, $N=24$, `wIso=0.6`, `stereo-4d`      | Unit quaternions self-assemble into the regular 4D 24-cell purely from multiplication closure.                                                          |
| `cell-600`       | **600-Cell in 4D ($2I$)**           | `s3`, $N=120$, `batchSize=32`, `stereo-4d` | Stochastic test-rotation minibatching discovers the 120-vertex 600-cell in real time.                                                                   |
| `halfturn-12`    | **Half-Turn Cuboctahedron**         | `s2-axis`, $N=12$, `axisAngleMode=pi`      | 12 points on $S^2$ invariant under $180^\circ$ rotations around every point snap into the cuboctahedron (the $A_3$ root system).                        |
| `so4-almost-36`  | **4D Double-Rotation Almost-Group** | `so4`, $N=36$, `wIso=0.8`, `stereo-4d`     | Coupled $(q_L, q_R)$ 4D rotations balancing closure against 4D isotropy.                                                                                |

---

## 7. Proposed File Structure & Integration

```text
Math/experiments/rotational-closure/
├── index.html                  # Full-viewport canvas-first shell (.exp-hud + .exp-settings-popup)
├── entry.json                  # Catalog metadata for Math/manifest.json
├── README.md                   # Quick visual guide, 3 signature recipes, intuition & links
├── css/
│   └── styles.css              # Thin experiment-specific overrides on top of ../../css/themes.css
├── js/
│   ├── main.js                 # App bootstrap, animation loop, HUD & settings wiring
│   ├── config.js               # CONFIG_SCHEMA, URL sync, favorites, presets
│   ├── groups.js               # TFJS group actions, projections & distances (SO3, S3, SO4, S2, SO2)
│   ├── loss.js                 # Softmin closure, repulsion, entropy, isotropy, custom formula
│   ├── diagnostics.js          # Exact RMS error, Cayley table, Latin/assoc defects, order classifier
│   ├── renderer.js             # 3D/4D canvas projections, Delaunay wireframe, ghost-rotation overlay
│   ├── charts.js               # Cayley matrix, error/order histogram, Pareto phase plot
│   ├── optimizer-adam.js       # Shared TFJS Adam wrapper (from geometric-entropy)
│   ├── optimizer-lbfgs.js      # Shared L-BFGS wrapper (from geometric-entropy)
│   └── optimizer-qqn.js        # Shared QQN wrapper (from geometric-entropy)
└── docs/
    ├── algorithm-and-math.md   # Code-grounded specification (post-implementation)
    └── education/
        └── 01-background.md    # Plain-language intuition & guided Predict-Observe-Explain labs
```

---

## 8. Implementation Milestones & Verification Plan

### Phase 1: Core Engine & $SO(3) / S^3$ MVP

- Implement `groups.js` (`so3`, `s3`, `so2`) and `loss.js` (Boltzmann & LSE closure + repulsion + isotropy guard).
- Reuse `optimizer-adam.js`, `optimizer-lbfgs.js`, `optimizer-qqn.js` from `geometric-entropy`.
- Build `renderer.js` with `orbit-s2`, `axis-angle`, and `stereo-4d` views + **Hover/Click Test-Rotation Ghost Overlay**.
- _Exit gate:_ Random initialization reliably converges to $T(12)$, $O(24)$, and $2T(24)$ with $\mathcal{E}_{\text{close}} < 10^{-3}$.

### Phase 2: Generalizations ($SO(4)$ & $S^2$ Polyhedral Axis Mode)

- Add `so4` ($S^3 \times S^3$ product + exact $1 - (a_L \cdot b_L)(a_R \cdot b_R)$ metric) and `s2-axis` (Rodrigues action with fixed and learnable angles).
- Add stochastic test-rotation minibatching (`batchSize`) for $N = 120$ (600-cell) and $N \le 240$.

### Phase 3: Algebraic Diagnostics & UI Polish

- Build `diagnostics.js` (Cayley table, $\Delta_{\text{Latin}}$, $\Delta_{\text{assoc}}$, order spectrum, group fingerprinter) and `charts.js`.
- Complete `config.js` schema, URL serialization, favorites, and all 8 curated presets.

### Automated Verification Suite (Unit + Headless Playwright)

1. **Exact-Subgroup Zero-Loss Tests:** Load analytical coordinates for $T(12)$, $O(24)$, $I(60)$, $2T(24)$, $2I(120)$, and cuboctahedron half-turns ($N=12$); assert $\mathcal{E}_{\text{close}} < 10^{-6}$, $\Delta_{\text{Latin}} = 0$, and $\Delta_{\text{assoc}} = 0$.
2. **Quotient-Invariance Tests:** Randomly flip signs $q_i \mapsto -q_i$ in $SO(3)$ and $(q_{L,i}, q_{R,i}) \mapsto (-q_{L,i}, -q_{R,i})$ in $SO(4)$; assert $\mathcal{L}_{\text{close}}$ and its gradients are invariant to machine precision.
3. **Gradient Check:** Compare TFJS autodiff gradients of `computeClosureLoss` against central finite differences on $SO(3)$, $S^3$, $SO(4)$, and $S^2$-axis modes (relative error $< 10^{-4}$).
4. **Forbidden-$N$ Non-Collapse Test:** Run `forbidden-13` and `forbidden-20` for 300 steps; assert $\delta_{\min} > 0.1$ (no point collapse), $\operatorname{rank}(\Sigma_G) = 4$ (no collapse to 1D $C_N$), and $\mathcal{E}_{\text{close}}$ strictly decreases from initialization.
5. **UI & URL Round-Trip Test:** Playwright smoke test verifying zero console errors, canvas-first layout, ghost-overlay activation on click, and deterministic URL config reload.
