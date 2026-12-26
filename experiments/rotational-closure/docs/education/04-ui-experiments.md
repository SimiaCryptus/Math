# 04 — Hands-On UI Experiments

Each lab below follows the **Predict → Observe → Explain → Go Further** cycle and includes a direct launch link that pre-loads the exact starting configuration in the browser.

---

## Lab 1 — Watching a Group Self-Assemble From Noise

**Start this lab:** [Launch Lab 1 (SO(3), N=12, seed=1, wIso=1.0)](../../index.html?autoplay=0#seed=1&wi=1)

1. **Predict:** Twelve completely random 3D rotations have `Close RMS ≈ 0.46` and `Latin Δ = 100%`. When you press `Space` to start optimization, will the closure error decrease smoothly to zero, or stall at a positive floor? What will happen to `Min Sep δ`?
2. **Observe:** Press `Space` and watch for ~5 seconds (200–250 steps). Notice the points turn from magenta to solid cyan, `Close RMS` plunges to `0.0000`, `Min Sep δ` rises to `0.866`, and the badge switches to **`T — Tetrahedral (12)`**. Click any cyan point to trigger the ghost-rotation overlay.
3. **Explain:** Every ghost ring lands dead-center on an existing point because the set is now closed under quaternion multiplication ($g_i G = G$). In `Cayley` tab, every color appears once per row and column (`Latin Δ = 0%`).
4. **Go Further:** Open `Settings → Group`, change `Random Seed` from `1` to `42`, and lower `Isotropy Guard` (`Loss` tab) to `0.50`. Reset and run — you just discovered **multistability** in the closure landscape!

---

## Lab 2 — The Forbidden $N=13$ Barrier & Escape Hatch

**Start this lab:** [Launch Lab 2 (Forbidden N=13, wIso=1.0)](../../index.html?autoplay=1&warmup=250#n=13&seed=13&wr=0.05&wi=1&view=axis-angle&stab=defect-matrix)

1. **Predict:** You are looking at 13 rotations in the axis-angle ball $B^3_\pi$ with `Isotropy Guard = 1.0`. Why can't the optimizer reach `Close RMS = 0`? What do you predict will happen to `Cov Rank` if you drag `Isotropy Guard` all the way down to `0`?
2. **Observe:** First inspect the `Defect` heatmap and click a magenta point to see its mismatched ghost rings (`Close RMS ≈ 0.094`, `Cov Rank = 4/4`). Now open `Settings → Loss`, drag `Isotropy Guard` to `0.00`, lower `Riesz Repulsion` to `0.01`, and press `Space` to let it evolve.
3. **Explain:** No 3D rotation group of order 13 exists, so `wIso = 1.0` traps a full-rank 3D almost-group. Setting `wIso = 0` opens the 1D escape hatch: the points migrate onto a single axis line (`Cov Rank` drops `4/4 → 2/4`, `Near-C_13 (1D)`).
4. **Go Further:** Switch `Space` to `SO(2) — 2D Circle Baseline` with `N = 13` and `Riesz Repulsion = 0.20` — watch $N = 13$ snap effortlessly into `C_13 (Exact)` with `Latin Δ = 0%`.

---

## Lab 3 — The Octahedral Order Spectrum ($O$, $N=24$)

**Start this lab:** [Launch Lab 3 (Octahedral O, N=24)](../../index.html?autoplay=1&warmup=160#n=24&seed=24&init=perturbed-subgroup&tau=0.12&wr=0.01&wi=0.6&lr=0.015&col=order)

1. **Predict:** The chiral symmetries of a cube have order 24. How many 4-fold, 3-fold, and 2-fold rotations should appear in the `Orders` histogram?
2. **Observe:** Click the **`Orders`** tab on the diagnostics card. Verify the exact counts: 1 identity (order 1), 9 half-turns (order 2: 6 edge-to-edge + 3 face-to-face $180^\circ$ turns), 8 vertex/face 3-fold turns (order 3), and 6 face 4-fold turns (order 4).
3. **Explain:** $1 + 9 + 8 + 6 = 24$, matching the conjugacy classes of the octahedral group $O \cong S_4$. Notice `Min Sep δ = 0.707` ($\sqrt{2}/2$, corresponding to the smallest $90^\circ$ rotation angle $\sin(\pi/4)$).
4. **Go Further:** Change `Population N` from `24` to `20` (the dodecahedron vertex count) and `Init` to `Haar Random Uniform` with `wIso = 1.2` to explore the frustrated **Dodecahedron Trap**.

---

## Lab 4 — Rotating a 4D Crystal: The Regular 24-Cell ($S^3$)

**Start this lab:** [Launch Lab 4 (4D 24-Cell, S³)](../../index.html?autoplay=1&warmup=140#sp=s3&n=24&seed=24&init=perturbed-subgroup&pin=0&tau=0.12&wi=0.6&lr=0.025&view=stereo-4d&col=order)

1. **Predict:** In $S^3$, $+q$ and $-q$ are distinct points. How does the stereographic 3D projection change when you rotate the 24-cell in the 4D `XW` or `YW` planes?
2. **Observe:** Confirm the badge reads **`2T — 24-Cell (24)`** with `Min Sep δ = 1.000` and `Latin Δ = 0%`. Open `Settings → View → 4D Stereographic Rotation` and slowly drag the `XW Plane` and `YW Plane` sliders. Watch the inner octahedron and outer cuboctahedral shells turn inside-out through the fourth dimension.
3. **Explain:** Every vertex of the 24-cell has 8 equidistant neighbors at chordal distance $1.000$ on $S^3$. Multiplying any two vertices as unit quaternions lands exactly on another vertex.
4. **Go Further:** Check `Pin Identity` (`Group` tab) and press `Reset` — observe how overwriting $-1$ with a second $+1$ breaks the 24-cell symmetry and traps the optimizer in a frustrated 4D almost-group!

---

## Lab 5 — Half-Turns vs. 5-Fold Turns on the 2-Sphere ($S^2$)

**Start this lab:** [Launch Lab 5 (S² Half-Turn Cuboctahedron)](../../index.html?autoplay=1&warmup=180#sp=s2-axis&seed=12&init=fibonacci&pin=0&wr=0.05&view=direct-s2)

1. **Predict:** Twelve points on $S^2$ invariant under $180^\circ$ half-turns around every vertex form a **cuboctahedron**. What 12-vertex polyhedron should emerge if you keep $N = 12$ but change the rotation angle from $\pi$ ($180^\circ$) to $2\pi/5$ ($72^\circ$)?
2. **Observe:** First hover a vertex of the converged cuboctahedron (`Close RMS = 0.0001`, `Min Sep = 1.000`) to watch the $180^\circ$ half-turn overlay. Next open `Settings → Group`, change `S² Rotation Angle` to `2pi/5 (72° 5-Fold)`, and watch the 12 vertices morph!
3. **Explain:** A cuboctahedron has 4-fold and 3-fold symmetry, not 5-fold. Requiring $72^\circ$ closure around every vertex selects the **regular icosahedron**, whose 12 vertices are the six 5-fold axes of the icosahedral group $I$.
4. **Go Further:** Try `N = 6` with `π (180° Half-Turns)` to discover the regular **octahedron**, or `N = 10` (forbidden!) to see a frustrated spherical almost-design.
