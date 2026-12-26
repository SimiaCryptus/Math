# 03 — Phenomena Catalog (`P1`–`P6`)

This field guide documents the six empirically verified regimes of **Almost-Group Lab**, linking each mathematical phenomenon directly to its verified recipe in [`recipes.json`](recipes.json) and a one-click live launch URL.

---

## P1: Chiral Tetrahedral Self-Assembly ($T$, $N=12$)

- **Recipe:** `R1-tetrahedral-12` (`so3`, `n=12`, `seed=1`, `wIso=1.0`, `wRep=0.04`, `lr=0.03`)
- **Launch:** [Open Pre-Warmed & Autoplay](../../index.html?autoplay=1&warmup=250#seed=1&wi=1) · [Start From Random (step 0)](../../index.html?autoplay=1#seed=1&wi=1)
- **Quantitative Signature (step 250):** `closureRms = 0.00000`, `minSep = 0.8660` ($\sqrt{3}/2$), `covRank = 4/4`, `Latin Δ = 0%`, `Assoc Δ = 0%`, `Inv Def = 0.000`, `groupLabel = "T — Tetrahedral (12)"`.

**What You See:** Twelve Haar-random 3D rotations begin as a disordered magenta cloud (`RMS = 0.464`). Under Adam + Boltzmann closure + isotropy regularization, the points rapidly snap into four 3-fold vertex triples and three 2-fold edge axes, turning solid cyan. Clicking any point projects 12 ghost rings that land dead-center on the original 12 points.

**Mechanism:** $T \cong A_4$ is the smallest genuinely 3D finite subgroup of $SO(3)$. Because $T$ is a spherical 2-design on $S^3 / \{\pm 1\}$, its covariance matrix is exactly $\frac{1}{4} I_4$, so $\mathcal{L}_{\text{iso}}(T) = 0$ and $\mathcal{L}_{\text{close}}(T) = 0$ simultaneously.

**Neighboring Regimes:** Lowering `wIso` to `0.5` allows random starts to stall in metastable `Almost-Group (12)` local minima; bumping $N$ from `12` to `13` destroys exact closure entirely (**P3**).

---

## P2: Octahedral Symmetry Lock ($O$, $N=24$)

- **Recipe:** `R2-octahedral-24` (`so3`, `n=24`, `seed=24`, `initMode=perturbed-subgroup`, `tau=0.12`, `wRep=0.01`, `wIso=0.6`, `lr=0.015`, `colorMode=order`)
- **Launch:** [Open Pre-Warmed & Autoplay](../../index.html?autoplay=1&warmup=160#n=24&seed=24&init=perturbed-subgroup&tau=0.12&wr=0.01&wi=0.6&lr=0.015&col=order)
- **Quantitative Signature (step 160):** `closureRms = 0.00006`, `minSep = 0.7070` ($\sqrt{2}/2$), `covRank = 4/4`, `Latin Δ = 0%`, `Assoc Δ = 0%`, `groupLabel = "O — Octahedral (24)"`.

**What You See:** Colored by element order, the 24 rotations organize into distinct rotational shells: 1 identity, 9 half-turns (order 2), 8 face/vertex 3-fold rotations (order 3), and 6 cubic 4-fold rotations (order 4). The Cayley table snaps into a clean $24 \times 24$ Latin square.

**Mechanism:** A slightly broader initial Boltzmann temperature ($\tau = 0.12$) lets each perturbed product feel its true target vertex across the denser 24-element Voronoi tessellation before annealing sharpens the lock.

**Neighboring Regimes:** Pushing $N$ to `20` (the dodecahedron vertex count) enters a frustrated boundary where no 3D subgroup exists — only $C_{20}$ and $D_{10}$.

---

## P3: Forbidden $N=13$ Interstitial Almost-Group

- **Recipe:** `R3-forbidden-13-frustrated` (`so3`, `n=13`, `seed=13`, `wIso=1.0`, `wRep=0.05`, `viewMode=axis-angle`, `statsTab=defect-matrix`)
- **Launch:** [Open Pre-Warmed & Autoplay](../../index.html?autoplay=1&warmup=250#n=13&seed=13&wr=0.05&wi=1&view=axis-angle&stab=defect-matrix)
- **Quantitative Signature (step 250):** `closureRms = 0.09383`, `minSep = 0.2439`, `covRank = 4/4`, `Latin Δ = 92.3%`, `Assoc Δ = 1.0%`, `groupLabel = "Almost-Group (13)"`.

**What You See:** In the axis-angle ball $B^3_\pi$, the 13 rotations cannot close: glowing magenta points and bright off-diagonal hot spots in the **Defect** matrix persist indefinitely. Clicking any point reveals ghost rings visibly offset from their nearest neighbors.

**Mechanism:** By Klein's classification of finite subgroups of $SO(3)$, the only subgroup of prime order $p = 13$ is the 1D cyclic ring $C_{13}$ (which has covariance rank 2). Because `wIso = 1.0` penalizes rank-2 flattening, the optimizer is geometrically trapped in a full-rank (`4/4`) 3D almost-group where closure and isotropy balance in permanent frustration.

**Neighboring Regimes:** Dropping `wIso` to `0` removes the barrier to 1D collapse (**P4**); switching `Space` to `SO(2)` lets $N = 13$ snap effortlessly into exact $C_{13}$ (`RMS = 0.00028`, `Latin Δ = 0%`).

---

## P4: Isotropy-Guard Collapse ($N=13 \to$ 1D Ring)

- **Recipe:** `R4-forbidden-13-collapse` (`so3`, `n=13`, `seed=13`, `initMode=great-circle`, `wIso=0.0`, `wRep=0.02`, `lr=0.03`, `viewMode=axis-angle`, `statsTab=pareto`)
- **Launch:** [Open Pre-Warmed & Autoplay](../../index.html?autoplay=1&warmup=120#n=13&seed=13&init=great-circle&wr=0.02&wi=0&view=axis-angle&stab=pareto)
- **Quantitative Signature (step 120):** `closureRms = 0.00063`, `minSep = 0.2393`, `Latin Δ = 0%`, `Assoc Δ = 0%`, `groupLabel = "C_13 (Cyclic 1D)"`.

**What You See:** Starting from the exact same `seed=13` cloud as **P3**, setting `Isotropy Guard = 0` lets the 3D cloud collapse onto a single axis line inside the axis-angle ball $B^3_\pi$ (a 1D great circle in $S^3$). Watch `Cov Rank` drop from `4/4` to `2/4` as the badge switches to `Near-C_13 (1D)`.

**Mechanism:** Without the 2-design isotropy penalty, the optimizer discovers the dimensional escape hatch: any $N$ rotations sharing a common axis commute and can form $C_N$.

**Neighboring Regimes:** Setting `wRep = 0` as well triggers a second, more extreme degeneracy — **point collapse** ($\delta_{\min} \to 0$) where multiple points merge onto the identity.

---

## P5: 4D Regular 24-Cell Emergence ($S^3$, $2T$)

- **Recipe:** `R5-cell-24-4d` (`s3`, `n=24`, `seed=24`, `initMode=perturbed-subgroup`, `pinIdentity=false`, `tau=0.12`, `wIso=0.6`, `lr=0.025`, `viewMode=stereo-4d`, `colorMode=order`)
- **Launch:** [Open Pre-Warmed & Autoplay](../../index.html?autoplay=1&warmup=140#sp=s3&n=24&seed=24&init=perturbed-subgroup&pin=0&tau=0.12&wi=0.6&lr=0.025&view=stereo-4d&col=order)
- **Quantitative Signature (step 140):** `closureRms = 0.00015`, `minSep = 0.9996` ($= 1.000$), `covRank = 4/4`, `Latin Δ = 0%`, `Assoc Δ = 0%`, `groupLabel = "2T — 24-Cell (24)"`.

**What You See:** Projected from 4D $S^3$ into 3D via stereographic projection, 24 unit quaternions assemble into the concentric nested polyhedral shells of the **regular 24-cell** — a self-dual 4D polytope with no 3D analog. Adjust the `XW`, `YW`, and `ZW` sliders in the **View** tab to rotate the 4D crystal through the fourth dimension.

**Mechanism:** On $S^3 \cong SU(2)$, $+q$ and $-q$ are distinct points. The binary tetrahedral group $2T$ lifts the 12 elements of $T \subset SO(3)$ to 24 unit quaternions ($\pm 1, \pm i, \pm j, \pm k$, and $\frac{1}{2}(\pm 1 \pm i \pm j \pm k)$), whose nearest-neighbor chordal distance is exactly $1.000$.

**Neighboring Regimes:** Enabling `Pin Identity` on perturbed `2T` overwrites $-1$ with a second $+1$ and traps the cloud in a frustrated 4D almost-group; doubling $N$ to `48` or `120` explores $2O$ and the 4D **600-cell** ($2I$).

---

## P6: Half-Turn Cuboctahedron ($S^2$, $A_3$ Root System)

- **Recipe:** `R6-halfturn-cuboctahedron` (`s2-axis`, `n=12`, `seed=12`, `initMode=fibonacci`, `pinIdentity=false`, `axisAngleMode=pi`, `wRep=0.05`, `viewMode=direct-s2`)
- **Launch:** [Open Pre-Warmed & Autoplay](../../index.html?autoplay=1&warmup=180#sp=s2-axis&seed=12&init=fibonacci&pin=0&wr=0.05&view=direct-s2)
- **Quantitative Signature (step 180):** `closureRms = 0.00007`, `minSep = 0.9999` ($= 1.000$), `covRank = 3/3`, `Latin Δ = 0%`, `groupLabel = "Icosa / Cubocta (12)"`.

**What You See:** Starting from a uniform Fibonacci spiral on the 2-sphere, 12 points slide rapidly into the exact vertices of a **cuboctahedron** (three mutually orthogonal squares) with solid cyan symmetry. Hovering any vertex flips the entire sphere by $180^\circ$ around that vertex's axis and lands every ghost ring dead-center.

**Mechanism:** A subset $X \subset S^2$ invariant under $180^\circ$ rotations $R(x_i, \pi) x_j = 2(x_i \cdot x_j) x_i - x_j$ around every vertex is a **spherical symmetric space / involution quandle**. For $N = 12$, the unique non-planar solution is the $A_3$ root system (cuboctahedron, chordal edge length $1.000$).

**Neighboring Regimes:** Changing `S² Rotation Angle` from $\pi$ to $2\pi/5$ ($72^\circ$) transforms the $N=12$ minimizer from the cuboctahedron into the regular **icosahedron**!
