# Almost-Group Lab (`rotational-closure`) — Basin Geometry & Structural Stability Improvements Plan

> **Source Motivation:** Derived from [notes.md](../notes.md) and grounded in the current implementation of `Math/experiments/rotational-closure/` and [Math/EXPERIMENT_CONFIG_BEST_PRACTICES.md](../../../EXPERIMENT_CONFIG_BEST_PRACTICES.md).
> **Goal:** Evolve Almost-Group Lab from a random-initialization self-assembly sandbox into a quantitative, reproducible instrument for studying **attraction-basin geometry**, **directional anisotropy**, **stationarity vs. objective incompatibility**, **cardinality-changing structural stability ($N \pm k$)**, **defect propagation**, and **subgroup completion ($T \subset O, I$)** across 3D and 4D rotation manifolds.

---

## 1. Gap Analysis: `notes.md` vs. Current Codebase

| Research Capability in `notes.md` | Current State in `rotational-closure` | Concrete Gap to Close |
| :--- | :--- | :--- |
| **Compare same-cardinality exact subgroups** ($C_{12}, D_6, T$ in $SO(3)$; $2D_n$ in $S^3$; product groups in $SO(4)$) | `analyticalSubgroup()` in [js/groups.js](../js/groups.js#L194-L275) only generates `T`, `O`, `I`, `2T`, `2O`, `2I`, `cuboctahedron`. | Add exact generators for $C_n$, $D_n$, $2C_n$, $2D_n$, and $SO(4) \cong (SU(2)\times SU(2))/\mathbb{Z}_2$ finite subgroups. |
| **Intrinsic Lie-algebra perturbation** $g_i' = \exp(\epsilon X_i) g_i$ & conjugation-free $3N-3$ tangent space | `initializeElements()` ([js/groups.js](../js/groups.js#L283-L295)) adds hardcoded `0.22 * randn` Euclidean noise in $\mathbb{R}^4$ and re-normalizes. | Implement exact exponential map $\exp(\epsilon X_i)g_i$ with tunable $\epsilon$, independent per-element directions, and orthogonal projection out of the 3D global conjugation gauge subspace. |
| **Stationarity control** (distinguish basin geometry from objective incompatibility) | No gradient-norm or stationarity check; `wIso = 0.5` actively destabilizes $C_N$ (rank 2), and `wRep` / finite $\tau$ can exert nonzero gradient on exact groups. | Add Riemannian tangent gradient norm $\|\nabla_{\mathcal{M}}\mathcal{L}(G)\|_F$, zero-perturbation drift test, and UI/CLI warnings when an exact group is non-stationary under the active loss. |
| **Cardinality-changing perturbations** (`Add +1`, `Add +2`, `Add +12` subgroup completion, `Delete -1` by role) | `n` is a fixed integer at init; `pinIdentity` hard-pins `rows[0] = e` and zeroes its gradient in [js/main.js](../js/main.js#L227-L258). | Add structured perturbation/edit operators (`perturb`, `add`, `delete`, `complete-subgroup`), role-aware deletion (including `delete-identity` with automatic unpinning), and interactive click-to-delete/insert. |
| **Conjugation-aligned structural displacement & defect propagation** ($D(t)$, near vs. far) | [js/diagnostics.js](../js/diagnostics.js) only computes single-frame closure, separation, Latin/Assoc defects, and orders up to $m \le 12$. | Add reference-group tracking $G(0)$, global conjugation alignment $h^* G(t) (h^*)^{-1}$ + optimal element matching, $D(t)$ split into $D_{\text{near}}(t)$ / $D_{\text{far}}(t)$, neighborhood retention, and arbitrary-$N$ order detection. |
| **Basin classification & outcome taxonomy** (recovery vs. basin jump vs. localized/collective/collapse) | `classifyGroup()` ([js/diagnostics.js](../js/diagnostics.js#L300-L349)) labels single snapshots; orders $>12$ fall into `0` (`∞`). | Fix order detection up to $\max(12, N)$, improve $D_n$/$C_n$/$SO(4)$ fingerprinting, and add trajectory outcome classifiers (`Recovered`, `Basin Jump`, `Localized Damage`, `Collective Relaxation`, `Structural Transition`, `Collapsed`). |
| **Interactive Stability Experiment Mode** (trajectories, vacancy/intruder markers, $D(t)$ chart) | Stage ([js/renderer.js](../js/renderer.js)) shows points, edges, triads, and $g_i \cdot G$ ghost; charts ([js/charts.js](../js/charts.js)) show Cayley, Defect, Orders, Pareto. | Add Stability Mode controls, element displacement trails, vacancy/intruder markers, `displacement` color mode, and a `Stability` diagnostics tab plotting $\mathcal{E}(t)$, $D_{\text{near}}(t)$, and $D_{\text{far}}(t)$. |
| **Statistical basin & stability sweeps** ($P_{\text{recover}}(\epsilon)$, $\epsilon_{50}$, directional $\epsilon_c(v)$ binary search, $R(G,k,\epsilon,\omega)$) | [tools/cli.mjs](../tools/cli.mjs) has `run`, `sweep`, `discover`, `verify`. | Add `stationarity`, `basin-curve`, `basin-boundary`, and `stability-map` subcommands with multi-optimizer comparison (`adam`, `lbfgs`, `qqn`) to separate intrinsic vs. dynamical stability. |

---

## 2. Workstream Architecture & Module Map

To keep browser and Node.js CLI 100% in sync (reusing the exact same pure-JS and TFJS math), introduce one new shared math module **`js/stability.js`** and extend existing modules cleanly:

```text
Math/experiments/rotational-closure/
├── js/
│   ├── groups.js          # + C_n, D_n, 2C_n, 2D_n, SO(4) exact subgroups; Lie exp() & conjugation projection
│   ├── stability.js       # [NEW] Perturbation/Add/Delete operators, conjugation alignment, D(t) near/far,
│   │                      #       stationarity & local-min checks, recovery & response classifiers
│   ├── diagnostics.js     # + Fix order detection (m <= max(12, N)), improve D_n/SO(4) fingerprinter
│   ├── config.js          # + Schema fields for Stability Mode + curated stability/basin presets
│   ├── renderer.js        # + Element trajectory trails, vacancy/intruder markers, 'displacement' colorMode
│   ├── charts.js          # + 'stability' tab: dual E(t) & D_near(t)/D_far(t) time-series chart
│   └── main.js            # + Stability Mode UI bindings, reference snapshot G(0), optimizer comparison
├── index.html             # + Stability tab in Settings + 'Stability' tab in Diagnostics Card
├── tools/
│   └── cli.mjs            # + stationarity, basin-curve, basin-boundary, stability-map subcommands
└── tests/
    └── verify-math.mjs    # + Unit tests for new subgroups, Lie exp, 3N-3 projection, alignment, stationarity
```

---

## 3. Detailed Implementation Plan (6 Workstreams)

### Workstream 1: Expanded Exact Subgroup Library & Intrinsic Lie Perturbations (`js/groups.js`)

#### 1.1 Exact Analytical Subgroup Generators
Extend `analyticalSubgroup(name, opts)` in [js/groups.js](../js/groups.js) to support parameterized families alongside exceptional groups:

| Name / Spec | Space | Order | Construction |
| :--- | :---: | :---: | :--- |
| `C_<n>` (e.g., `C_12`) | `so3` | $n$ | $q_k = [\cos(\pi k/n), 0, 0, \sin(\pi k/n)]$ for $k = 0 \dots n-1$ |
| `D_<n>` (e.g., `D_6`, `D_12`) | `so3` | $2n$ | $C_n$ around $z$-axis plus $n$ half-turns $[0, \cos(\pi k/n), \sin(\pi k/n), 0]$ |
| `T`, `O`, `I` | `so3` | $12, 24, 60$ | Already implemented; also export `subgroupComplement(superName, subName)` (e.g., $O \setminus T$ has exact 12 elements, $I \setminus T$ has exact 48 elements) |
| `2C_<n>` | `s3` | $2n$ | $[\cos(\pi k/n), 0, 0, \sin(\pi k/n)]$ for $k = 0 \dots 2n-1$ |
| `2D_<n>` | `s3` | $4n$ | $2C_n$ plus $2n$ elements $[0, \cos(\pi k/n), \sin(\pi k/n), 0]$ with $\pm$ signs |
| `2T`, `2O`, `2I` | `s3` | $24, 48, 120$ | Already implemented |
| `SO4_<L>x<R>` (e.g., `SO4_2TxC4`, `SO4_2Tx2T`) | `so4` | $\|L\|\|R\|/2$ | Pairs $(a, b) \in L \times R$ deduplicated modulo $\pm(a, b)$ when $(-1,-1) \in L \times R$; plus diagonal/fiber-product examples like $\text{diag}(2T)$ |

Also add a helper `listSubgroupsForSpace(space)` so both the UI dropdown and CLI `--group` parser share one authoritative catalog.

#### 1.2 Intrinsic Lie-Algebra Exponential Perturbation
Add pure-JS Lie exponential and tangent-space utilities to `js/groups.js`:

- **`expMapSO3(omega)`**: Given $\omega \in \mathbb{R}^3$ ($\mathfrak{so}(3)$ rotation vector of angle $\theta = \|\omega\|$), return unit quaternion:
  $$\exp(\omega) = \left[\cos\frac{\theta}{2},\; \frac{\sin(\theta/2)}{\theta}\omega_x,\; \frac{\sin(\theta/2)}{\theta}\omega_y,\; \frac{\sin(\theta/2)}{\theta}\omega_z\right]$$
  (with Taylor fallback $\sin(\theta/2)/\theta \approx \tfrac{1}{2} - \tfrac{\theta^2}{48}$ for $\theta < 10^{-6}$).
- **`perturbElementJS(g, tangentVec, space)`**:
  - `so3` / `s3`: left-multiply $g' = \exp(\omega) \cdot g$ (where $\omega \in \mathbb{R}^3$).
  - `so4`: left-multiply $(q_L', q_R') = (\exp(\omega_L) q_L, \exp(\omega_R) q_R)$ with $(\omega_L, \omega_R) \in \mathbb{R}^6$.
  - `so2`: rotate by angle $\omega \in \mathbb{R}$.
  - `s2-axis`: Rodrigues rotation of axis $x \in S^2$ by tangent vector $v \perp x$.
- **`projectOutConjugation(G, tangentList, space)`**:
  - For $SO(3)$ / $S^3$, an infinitesimal global conjugation by $\xi \in \mathfrak{so}(3)$ moves $g_i$ to $\exp(\xi) g_i \exp(-\xi)$. In left-trivialized coordinates ($\delta g_i = \omega_i g_i$), the induced tangent vector at $g_i$ is:
    $$\omega_i^{(\xi)} = \xi - \mathrm{Ad}_{g_i}(\xi) = \xi - R(g_i)\xi$$
  - Form the $3N \times 3$ gauge basis matrix $J_{\text{conj}} = [\omega^{(e_1)}, \omega^{(e_2)}, \omega^{(e_3)}]$ (using orthonormalized QR / Gram-Schmidt columns; for $C_n$ around $z$, the rank is 2 since conjugation around $z$ fixes $C_n$ pointwise — handle rank-deficient basis cleanly!).
  - Project any perturbation direction $V \in \mathbb{R}^{3N}$ onto the orthogonal complement $V_\perp = V - Q(Q^T V)$ and re-normalize $\|V_\perp\|_2 = 1$ (or per-element unit norm depending on mode).
  - This directly implements `notes.md` §4's $3N - 3$ (33D for $N=12$) intrinsic configuration space!

---

### Workstream 2: Stability Engine, Stationarity Control & Conjugation Alignment (`js/stability.js`)

Create a new zero-dependency module **`js/stability.js`** shared by `js/main.js` and `tools/cli.mjs`.

#### 2.1 Stationarity & Local Minimum Verification
Implements `notes.md` §6 ("One important control") and §7 ("Intrinsic vs. dynamical stability"):

- **`computeRiemannianGradNorm(elementsJS, config, tf)`**:
  - Evaluates `grads` of `computeCompositeLossTF` at `G` (with `effectiveTau = config.tau`).
  - Projects the ambient Euclidean gradient $\nabla_{\mathbb{R}^d} \mathcal{L}(g_i)$ onto the tangent space $T_{g_i} \mathcal{M}$ at each element:
    $$\nabla_{\mathcal{M}} \mathcal{L}(g_i) = \nabla \mathcal{L}(g_i) - \langle \nabla \mathcal{L}(g_i), g_i \rangle g_i$$
    (separately on $q_L, q_R$ for `so4`, and respecting `pinIdentity` if enabled).
  - Returns:
    - `gradNormRms`: RMS Riemannian tangent gradient norm across elements
    - `gradNormMax`: max per-element tangent gradient norm
    - `lossBreakdown`: `{ close, iso, rep, ent, inv, total }`
    - `isStationary`: boolean (`gradNormMax < 1e-3`)
    - `incompatibilityReason`: human-readable warning string if `!isStationary` (e.g., `"Isotropy Guard (wIso=0.50) destabilizes 1D group C_12"` or `"Riesz Repulsion (wRep=0.04) exerts nonzero gradient on non-uniform group D_6"`).
- **`checkConvergenceStatus(history, gradNormMax)`**:
  - Distinguishes `converged-minimum` ($\|\nabla_{\mathcal{M}}\mathcal{L}\| < 10^{-3}$ and step displacement $< 10^{-4}$) from `stalled-non-stationary` (step displacement $< 10^{-4}$ while $\|\nabla_{\mathcal{M}}\mathcal{L}\| > 10^{-2}$) and `still-moving`.

#### 2.2 Structured Perturbation & Cardinality Operators
Unified factory `buildStabilityScenario(spec)` returning `{ elements, baseElements, survivingIndices, defectOrigin, meta }`:

1. **`mode: 'perturb'`** ($k = 0$):
   - Given `baseGroup`, `epsilon` (radians), `directionMode` (`'isotropic-random'`, `'conjugation-orthogonal-unit'`, `'single-element'`), and `seed`.
   - Applies $g_i' = \exp(\epsilon X_i) g_i$ independently per element.
   - Records `survivingIndices = [0, 1, ..., N-1]`.
2. **`mode: 'add'`** ($k \in \{+1, +2, \dots, +48\}$):
   - Placement strategies (`insertStrategy`):
     - `'random-haar'`: $k$ Haar-random elements on the manifold.
     - `'voronoi-hole'`: greedily pick $k$ points maximizing $\min_{g \in G} d(x, g)$ (sampled over 2,000 Haar candidates) — probes the largest symmetry gap.
     - `'near-element'`: place $k$ elements at small geodesic offset $\epsilon_{\text{ins}}$ from a chosen target element.
     - `'subgroup-completion'`: draw $k$ elements from `subgroupComplement(targetSupergroup, baseGroup)` (e.g., `T -> O` adds up to 12 elements from $O \setminus T$; `T -> I` adds up to 48 elements from $I \setminus T$). Optionally jitter the added elements by `insertJitter` $\epsilon$.
   - Records `survivingIndices = [0..N_0-1]`, `addedIndices = [N_0..N_0+k-1]`, `defectOrigin = { type: 'add', elements: addedElements }`.
3. **`mode: 'delete'`** ($k \in \{-1, -2, \dots\}$):
   - Deletion target selectors (`deleteTarget`):
     - `'identity'`: deletes $g_0 = e$ (and returns `forceUnpinIdentity: true` so `pinIdentity` does not silently re-insert $e$!).
     - `'order-2'`, `'order-3'`, `'order-4'`, `'order-5'`: deletes an element of that exact order.
     - `'index'`: deletes explicit `deleteIndex` (used by interactive click-to-delete on canvas).
     - `'random'`: deterministic random selection from `seed`.
   - Records `survivingIndices` (mapping each remaining index back to its original index in `baseElements`), `deletedElements`, and `defectOrigin = { type: 'delete', elements: deletedElements }`.

#### 2.3 Global Conjugation Alignment & Structural Displacement $D(t)$
Implements `notes.md` §5 ("Defect propagation"):

- **`alignByConjugationSO3(current, reference, survivingIndices)`**:
  - For $SO(3)$ / $S^3$, global conjugation $g_i \mapsto h g_i h^{-1}$ leaves scalar part $w_i$ invariant and rotates the 3D imaginary axis vector $\mathbf{v}_i = (x_i, y_i, z_i)$ by $R(h) \in SO(3)$ (up to $\pm$ sign for $SO(3)$).
  - Compute optimal rotation $R^* \in SO(3)$ minimizing $\sum_{i} \| R \mathbf{v}_i(t) - \mathbf{v}_i(0) \|^2$ via 3×3 SVD / Kabsch algorithm (with $\det(R^*) = +1$ enforcement; for $SO(3)$ where $q \sim -q$, canonicalize hemisphere sign using $w_i \ge 0$ or iterative sign-alignment with 3 alternating steps).
  - Convert $R^*$ to unit quaternion $h^*$ and return aligned elements $\tilde{g}_i(t) = h^* g_i(t) (h^*)^{-1}$.
  - Also provide a **permutation-invariant distance** `alignedSetDistance(current, reference, space)` using greedy/Hungarian assignment on geodesic distances for measuring recovery when elements swap indices during optimization.
- **`computeStabilityMetrics(current, scenario, diag)`**:
  - Computes:
    - `totalDisplacement` $D(t) = \sum_{i \in S} d(\tilde{g}_i(t), g_i(0))^2$ and `rmsDisplacement` $\sqrt{D(t)/|S|}$.
    - `perElementDisplacement`: `Float64Array` of $d(\tilde{g}_i(t), g_i(0))$ for every element (drives the `displacement` color mode!).
    - **Near vs. Far Defect Split**:
      - Partition surviving elements by their initial geodesic distance to `defectOrigin` (nearest 50% vs. farthest 50%, or within the 1st nearest-neighbor shell of the deleted/inserted element vs. outer shell).
      - Compute `nearRmsDisplacement` $D_{\text{near}}(t)$ and `farRmsDisplacement` $D_{\text{far}}(t)$, plus `localizationRatio = nearRms / (farRms + 1e-6)`.
    - **Neighborhood Retention**: fraction of surviving elements whose nearest-neighbor set (top-$k$ neighbors in $G(0)$) remains preserved in $G(t)$ within tolerance.
    - **Outcome Classification**:
      - When $k = 0$ (`perturb`):
        - `'recovered-original'`: exact closure (`closureRms < 0.015`, `latinDefect < 0.02`) AND `alignedSetDistance < 0.08` AND same group family.
        - `'basin-jump'`: exact closure (`closureRms < 0.015`, `latinDefect < 0.02`) AND different group label (e.g., $C_{12} \to T$ or $D_6 \to T$).
        - `'frustrated-almost-group'`: `minSep >= 0.04` and not exact.
        - `'collapsed'`: `minSep < 0.04`.
      - When $k \neq 0$ (`add` / `delete`):
        - `'structural-transition'`: converged to an exact group at the new cardinality $N \pm k$ (e.g., $T - 1 \to C_{11}$, or $T + 12 \to O$).
        - `'localized-damage'`: `farRmsDisplacement < 0.08` and `localizationRatio > 2.0` (most of the original core stays intact).
        - `'collective-relaxation'`: `rmsDisplacement >= 0.08` and `localizationRatio <= 2.0` and `neighborhoodRetention >= 0.5`.
        - `'structural-collapse'`: `minSep < 0.04` or `neighborhoodRetention < 0.5` without reaching an exact group.

---

### Workstream 3: Diagnostics & Group Fingerprinter Upgrades (`js/diagnostics.js`)

Small, high-leverage fixes in [js/diagnostics.js](../js/diagnostics.js):

1. **Remove the $m \le 12$ element-order ceiling** ([js/diagnostics.js](../js/diagnostics.js#L246)):
   - Change `for (let m = 1; m <= 12; m++)` to `const maxOrder = Math.max(12, Math.min(N * 2, 120));` so $C_{13}$, $D_{10}$, $C_{24}$, etc. report their true element orders instead of `0` (`∞`).
2. **Tighten `classifyGroup()`** ([js/diagnostics.js](../js/diagnostics.js#L300-L349)):
   - For `so3`, explicitly check exact order histograms:
     - $C_N$: `covRank <= 2` and exact closure.
     - $D_{N/2}$: even $N$, `orderCounts[2] >= N/2` (plus exact $N/2 + 1$ when $N/2$ is even).
     - $T$ ($N=12$): 1 identity, 3 order-2, 8 order-3.
     - $O$ ($N=24$): 1 identity, 9 order-2, 8 order-3, 6 order-4.
     - $I$ ($N=60$): 1 identity, 15 order-2, 20 order-3, 24 order-5.
   - Return both a human-readable `groupLabel` and a machine-readable canonical `groupCode` (e.g., `'T'`, `'O'`, `'I'`, `'C_12'`, `'D_6'`, `'2T'`, `'almost'`, `'collapsed'`) for clean aggregation in CLI basin/stability tables.

---

### Workstream 4: Schema-Driven Config & Presets (`js/config.js`)

Following [Math/EXPERIMENT_CONFIG_BEST_PRACTICES.md](../../../EXPERIMENT_CONFIG_BEST_PRACTICES.md), declare all Stability Mode parameters in `CONFIG_SCHEMA` so every stability experiment is 100% URL-linkable, bookmarkable, and identical between browser and CLI:

```js
// Additions to CONFIG_SCHEMA in js/config.js
stabilityMode:    { type: 'enum', options: ['off', 'perturb', 'add', 'delete'], default: 'off', urlKey: 'stabm', structural: true },
baseGroup:        { type: 'enum', options: ['T', 'O', 'I', 'C_12', 'D_6', 'C_24', 'D_12', '2T', '2O', '2I', '2D_6', 'SO4_2TxC4', 'SO4_2Tx2T'], default: 'T', urlKey: 'bg', structural: true },
perturbEps:       { type: 'float', min: 0.0, max: 3.1416, precision: 4, default: 0.25, urlKey: 'eps', structural: true },
perturbMode:      { type: 'enum', options: ['isotropic', 'conj-ortho', 'single'], default: 'conj-ortho', urlKey: 'pm', structural: true },
deltaK:           { type: 'int', min: 1, max: 48, default: 1, urlKey: 'dk', structural: true },
insertStrategy:   { type: 'enum', options: ['random-haar', 'voronoi-hole', 'near-element', 'subgroup-O', 'subgroup-I'], default: 'random-haar', urlKey: 'ins', structural: true },
deleteTarget:     { type: 'enum', options: ['identity', 'order-2', 'order-3', 'order-4', 'order-5', 'random', 'index'], default: 'order-3', urlKey: 'del', structural: true },
deleteIndex:      { type: 'int', min: 0, max: 239, default: 1, urlKey: 'deli', structural: true },
showTrails:       { type: 'bool', default: true, urlKey: 'trails' },
```

Also extend:
- `colorMode.options`: add `'displacement'` (cool blue = anchored, amber/red = displaced from $G(0)$).
- `statsTab.options`: add `'stability'`.

Add **5 new curated presets** to `PRESETS` in [js/config.js](../js/config.js):
1. `basin-t-perturb`: $T (12)$ with $\epsilon = 0.45$ rad geodesic perturbation (`wIso=0`, `wRep=0`, `statsTab='stability'`, `colorMode='displacement'`).
2. `basin-d6-vs-t`: $D_6 (12)$ with $\epsilon = 0.25$ rad perturbation (`wIso=0`, `wRep=0`) — probes whether $D_6$ recovers or jumps into $T$'s basin!
3. `stability-t-plus-1`: $T + 1$ (`stabilityMode='add'`, `deltaK=1`, `insertStrategy='voronoi-hole'`, `wIso=0.8`).
4. `stability-t-minus-1`: $T - 1$ (`stabilityMode='delete'`, `deleteTarget='identity'`, `pinIdentity=false`, `wIso=0.5`).
5. `stability-t-to-o`: $T + 12$ (`stabilityMode='add'`, `deltaK=12`, `insertStrategy='subgroup-O'`, `perturbEps=0.15`) — tests whether the optimizer preserves the tetrahedral core while completing $O$.

---

### Workstream 5: Interactive Stability Mode UI, Trajectory Trails & Diagnostics Chart (`index.html`, `js/main.js`, `js/renderer.js`, `js/charts.js`)

#### 5.1 Settings Panel: New `Stability` Tab (`index.html` + `js/main.js`)
Add a 5th tab **`Stability`** in `#settings-popup` (`id="t-stability"`, `aria-controls="tab-stability"`):
- **Base Exact Group** dropdown (`T`, `D_6`, `C_12`, `O`, `D_12`, `I`, `2T`, `2O`, `2I`, `SO(4)` groups).
- **Operation** segmented control / dropdown: `Off (Standard Init)` | `Perturb (ε)` | `Add (+k)` | `Delete (-k)`.
- Conditional parameter controls:
  - When `Perturb`: $\epsilon$ slider (`0..π` rad + degree readout) and direction mode (`Conjugation-Orthogonal`, `Isotropic`, `Single Element`).
  - When `Add`: `k` selector (`+1`, `+2`, `+12 (T→O)` quick pills + numeric input) and `Placement` dropdown (`Haar Random`, `Voronoi Hole`, `Near Element`, `Subgroup O\T`, `Subgroup I\T`).
  - When `Delete`: `Target` dropdown (`Identity e`, `2-fold`, `3-fold`, `4-fold`, `Random`, `Click Point on Stage`).
- **Stationarity Control Card** (live badge updated whenever `baseGroup` or loss weights change):
  - Shows exact base group closure RMS (`0.0000`), Riemannian gradient norm $\|\nabla_{\mathcal{M}}\mathcal{L}(G_0)\|_{\max}$, and a green **Stationary** or amber **Non-Stationary Objective** warning banner with a one-click **"Zero Destabilizing Terms (`wIso=0, wRep=0`)"** button.
- **Action Row**: `Apply & Reset` | `Run 200 Steps` | `Compare Optimizers (Adam / L-BFGS / QQN)` (runs a fast headless comparison of all 3 optimizers from the exact same initial configuration and displays a compact inline comparison table of final `closureRms`, `alignedD`, `gradNorm`, `groupLabel`).

#### 5.2 Stage Visual Enhancements (`js/renderer.js`)
- **Element Trajectory Trails** (`cfg.showTrails && state.stabilityScenario`):
  - Maintain a circular buffer of conjugation-aligned 3D positions (every 2 steps, up to 60 samples per surviving element) in `state.trails`.
  - Render smooth fading polylines from $g_i(0)$ to $g_i(t)$, colored by displacement magnitude so the user literally watches **localized damage** vs. **collective relaxation** unfold in 3D/4D.
- **Defect Origin Markers**:
  - For `delete`: render a dashed white/magenta **vacancy ring** at the deleted element's original position $g_{\text{del}}(0)$ (aligned into the current frame).
  - For `add`: render an amber **diamond halo** around inserted element(s) so they stay visually distinguishable from the original group core during relaxation.
- **`displacement` Color Mode**:
  - Maps `perElementDisplacement[i]` from deep cyan/blue (`0.0` rad = anchored) through amber (`0.25` rad) to crimson/magenta (`≥ 0.6` rad = strongly displaced).

#### 5.3 Diagnostics Card: New `Stability` Tab (`js/charts.js` + `index.html`)
- Add a **`Stability`** tab button to `.ag-stats-tabs` in `index.html`.
- In `DiagnosticsCharts.drawStability(ctx, w, h, state)`:
  - Top panel: **Closure RMS $\mathcal{E}(t)$** (cyan curve, log or auto-scaled).
  - Bottom panel: **Aligned Displacement $D_{\text{near}}(t)$** (magenta curve) vs. **$D_{\text{far}}(t)$** (amber/blue curve) over optimization step $t$.
  - Footer caption: `Response: <Localized|Collective|Transition|Collapsed> · Core Retained: XX% · ||∇L||: X.XXe-X`.

---

### Workstream 6: Headless CLI Basin & Stability Experiment Suite (`tools/cli.mjs`)

Extend [tools/cli.mjs](../tools/cli.mjs) with 4 new research subcommands that reuse `js/stability.js` and output machine-readable JSONL/CSV + summary tables:

#### 6.1 `stationarity` — Objective Compatibility Control (`notes.md` §6)
```bash
node tools/cli.mjs stationarity \
  --groups C_12,D_6,T,O \
  --wiso 0,0.5 \
  --wrep 0,0.04 \
  --tau 0.01,0.05 \
  --drift-steps 50 \
  --out results/stationarity
```
- For each `(group, wIso, wRep, tau)`:
  - Computes exact `closureRms` (should be `< 1e-6`), Riemannian `gradNormMax`, `gradNormRms`, and runs 50 steps of `adam` + `lbfgs` from the unperturbed exact group to measure `drift50` ($D_{\text{aligned}}$ after 50 steps).
  - Flags any combination where `gradNormMax > 1e-3` or `drift50 > 1e-3` as **Objective-Incompatible**.

#### 6.2 `basin-curve` — Recovery Probability $P_{\text{recover}}(\epsilon)$ & $\epsilon_{50}$ (`notes.md` §3)
```bash
node tools/cli.mjs basin-curve \
  --groups C_12,D_6,T \
  --eps 0.05,0.1,0.2,0.3,0.4,0.6,0.8,1.0,1.2 \
  --trials 100 \
  --steps 200 \
  --wiso 0 --wrep 0 \
  --opt lbfgs \
  --out results/basin-curve-n12
```
- For each `(group, eps)`, runs `trials` independent Lie-algebra perturbations.
- Records:
  - `pRecover`: fraction returning to original group up to conjugation
  - `pBasinJump`: fraction converging to a *different* exact group (with breakdown by destination group, e.g., `D_6 -> T: 42%`)
  - `pFrustrated`, `pCollapsed`
  - Interpolated **$\epsilon_{50}$** (perturbation magnitude where $P_{\text{recover}}(\epsilon) = 0.5$) per group.

#### 6.3 `basin-boundary` — Directional Anisotropy Binary Search (`notes.md` §4 & §6 — Prioritized Experiment)
```bash
node tools/cli.mjs basin-boundary \
  --groups C_12,D_6,T \
  --directions 100 \
  --eps-max 2.0 \
  --tol 0.01 \
  --steps 200 \
  --wiso 0 --wrep 0 \
  --opt lbfgs \
  --out results/basin-anisotropy-n12
```
- For each exact group $G$:
  1. Runs the stationarity control first (aborts or warns if $G$ is not stationary under the chosen loss).
  2. Samples `directions` random unit vectors $v$ in the $3N-3$ conjugation-orthogonal tangent space.
  3. Along each ray $G(\epsilon) = \exp(\epsilon v) \cdot G$, brackets the first observed failure $\epsilon_{\text{fail}}$ (exponential doubling from `0.02` up to `eps-max`), then binary-searches to tolerance `tol` to estimate $\epsilon_c(v)$.
  4. Records for each direction: `epsBoundary`, `firstFailureOutcome`, `escapeDestinationGroup`, `escapeClosureRms`.
  5. Outputs summary distribution per group: `min`, `p10`, `median (p50)`, `p90`, `max`, and **anisotropy ratio `p90 / p10`**.

#### 6.4 `stability-map` — Cardinality-Change Structural Response $R(G, k, \epsilon, \omega)$ (`notes.md` Part 2)
```bash
node tools/cli.mjs stability-map \
  --group T \
  --ops delete:1:identity,delete:1:order-2,delete:1:order-3,add:1:random-haar,add:1:voronoi-hole,add:2:random-haar,add:12:subgroup-O \
  --trials 30 \
  --steps 250 \
  --optimizers adam,lbfgs,qqn \
  --out results/stability-T
```
- Evaluates the full response vector $R(G, k, \epsilon, \omega)$ across operations, insertion/deletion placements, and optimizers (directly separating **intrinsic structural stability** from **dynamical/optimizer stability**).
- Outputs per-trial JSONL + aggregated CSV with: `closureRms`, `alignedRmsDisp`, `nearRmsDisp`, `farRmsDisp`, `localizationRatio`, `neighborhoodRetention`, `gradNormMax`, `convergenceStatus`, `responseClass`, `finalGroupCode`, `stepsToConverge`.

---

## 4. Prioritized Rollout Order

| Phase | Scope | Key Files | Why This Order |
| :---: | :--- | :--- | :--- |
| **Phase 1** | Exact subgroups ($C_n, D_n, 2D_n, SO(4)$), Lie $\exp()$, conjugation-orthogonal $3N-3$ projection, order-ceiling fix | `js/groups.js`, `js/diagnostics.js`, `tests/verify-math.mjs` | Pure math foundation; zero UI risk; immediately testable in Node. |
| **Phase 2** | Stability engine: stationarity check, `perturb`/`add`/`delete` operators, Kabsch conjugation alignment, $D_{\text{near}}/D_{\text{far}}$, outcome classifiers | `js/stability.js`, `tests/verify-math.mjs` | Core measurement engine shared by both CLI and browser. |
| **Phase 3** | CLI research suite (`stationarity`, `basin-curve`, `basin-boundary`, `stability-map`) | `tools/cli.mjs` | Lets us immediately run the prioritized `C_12` vs `D_6` vs `T` anisotropy experiment and `T ± k` stability maps to verify hypotheses and find the best presets! |
| **Phase 4** | Config schema & curated stability presets | `js/config.js` | Anchors URL-linkable browser presets on empirically verified CLI discoveries. |
| **Phase 5** | Browser Stability Mode UI, trajectory trails, vacancy/intruder markers, `displacement` color mode, `Stability` diagnostics chart | `index.html`, `js/main.js`, `js/renderer.js`, `js/charts.js`, `css/styles.css` | Brings the full interactive Stability Experiment mode to the web app. |
| **Phase 6** | Educational docs & recipe verification (`docs/education/`) | `docs/education/recipes.json`, `tests/verify-browser.mjs` | Publishes verified findings and ensures zero regressions across existing presets and E2E demos. |

---

## 5. Verification & Definition of Done

1. **Mathematical Unit Tests (`node tests/verify-math.mjs`):**
   - Exact subgroups `C_12`, `D_6`, `D_12`, `2D_6`, `SO4_2TxC4`, `SO4_2Tx2T` all satisfy `closureRms < 1e-6`, `latinDefect === 0`, `assocDefect === 0`, and match expected `groupCode`.
   - `expMapSO3` round-trip: geodesic distance between $g$ and $\exp(\epsilon X) g$ equals $\epsilon$ within $10^{-6}$ for unit $X$.
   - `projectOutConjugation`: projected tangent vector has inner product $< 10^{-10}$ with all 3 conjugation generators.
   - `alignByConjugationSO3`: applying a random global conjugation $h G h^{-1}$ yields aligned displacement $D_{\text{aligned}} < 10^{-6}$.
   - `computeRiemannianGradNorm`: returns `isStationary === true` for $T$ with `wIso=0, wRep=0` and `isStationary === false` for $C_{12}$ with `wIso=0.5`.
   - `deleteTarget: 'identity'` unpins identity and yields $N-1$ elements without $e$.
2. **CLI Reproducibility & Parity (`node tools/cli.mjs`):**
   - Existing `node tools/cli.mjs verify --recipes docs/education/recipes.json` continues to pass 100%.
   - `stationarity`, `basin-curve`, `basin-boundary`, and `stability-map` produce deterministic JSONL/CSV outputs for a fixed seed.
3. **Browser & Config Parity (`tests/verify-browser.mjs`):**
   - All new Stability Mode URL flags round-trip cleanly via `experiment-config.js` (`#stabm=...&bg=...&eps=...`).
   - Selecting `Perturb`, `Add`, or `Delete` updates the stage, renders trails and vacancy/intruder markers, and plots $\mathcal{E}(t)$, $D_{\text{near}}(t)$, and $D_{\text{far}}(t)$ in the `Stability` diagnostics tab without console errors or TFJS tensor leaks (`tf.memory().numTensors` remains bounded).
