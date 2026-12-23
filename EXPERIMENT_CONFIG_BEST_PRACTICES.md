# Math Experiment Collection — Config-Centric Best Practices

> **Purpose:** Companion specification to [EXPERIMENT_UI_BEST_PRACTICES.md](./EXPERIMENT_UI_BEST_PRACTICES.md). Defines the canonical architecture for schema-driven configuration, URL linkability, browser history & bookmarking, autoplay/presentation links, named favorites in `localStorage`, and two-way JSON import/export across every experiment in `Math/experiments/`.

---

## 1. Why Config-Centric Architecture Matters

Every experiment in `Math/experiments/` is a high-dimensional parameter playground (15 to 60+ knobs). Once a user discovers an interesting attractor, resonance, tiling, or failure mode, **the configuration _is_ the artifact**.

### Current Collection Audit

An audit of all 13 experiments shows wide inconsistency in how configurations are represented and shared:

| Capability                           | Current Coverage (13 Experiments)                                              | Observed Variance                                                                                                                             |
| ------------------------------------ | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| **URL Linkability**                  | 4 / 13 (`gravitic-portals`, `irrational_lattice`, `pid-ca`, `slingshot-field`) | 4 incompatible schemes: `?query`, `#key=val`, `#cfg=<json>`, and custom rational `p/q` hash encoding. 9 experiments have no URL state at all. |
| **Browser Back/Forward Nav**         | 2 / 13 (`gravitic-portals`, `irrational_lattice`)                              | Most experiments do not listen to `popstate` / `hashchange` or distinguish debounced `replaceState` from milestone `pushState`.               |
| **Autoplay / Launch Flags**          | 1 / 13 (`pid-ca` embed only)                                                   | No standardized `?autoplay=1`, `?hud=min`, `?preset=`, `?warmup=`, or `?theme=` flags across full-page experiments.                           |
| **Named Favorites (`localStorage`)** | 0 / 13                                                                         | Users cannot save, name, organize, or revisit their own discoveries locally.                                                                  |
| **Two-Way JSON Import/Export**       | 1 / 13 (`pid-ca`)                                                              | Most experiments only have a one-way `Copy JSON` button; no paste, file import/export, or drag-and-drop.                                      |

### Core Principle: Configuration as a Pure, Versioned Document

Every experiment MUST treat its tunable state as a **single, plain, JSON-serializable, schema-validated document**:

- **URLs, favorites, presets, clipboard JSON, `.json` files, and embedded widgets** are all projections of the _exact same_ config object.
- **Diff-from-Defaults:** Only non-default values are serialized into URLs and compact JSON, keeping links short, readable, and forward-compatible.
- **Deterministic Reproduction:** Any stochastic experiment includes an explicit `seed` in its config so opening a link reproduces the same run.

---

## 2. Schema-Driven Configuration Model

Rather than scattering `document.getElementById(...).value` reads across simulation code, every experiment SHOULD declare a single **Parameter Schema** (combining the strongest idioms from `pid-ca/js/config.js` and `gravitic-portals/src/urlSettings.js`).

### 2.1 Schema Field Definition

```js
export const CONFIG_SCHEMA = {
  // Core simulation parameters
  optimizer: {
    type: 'enum',
    options: ['adam', 'lbfgs', 'qqn'],
    default: 'adam',
    urlKey: 'opt', // optional short alias for compact URLs
  },
  lr: {
    type: 'float',
    min: 0.0001,
    max: 1.0,
    precision: 4, // strip noisy floating-point tails in URLs
    default: 0.02,
  },
  stepsPerFrame: {
    type: 'int',
    min: 1,
    max: 60,
    default: 1,
    urlKey: 'spf',
  },
  selfCollision: {
    type: 'bool',
    default: false,
    urlKey: 'selfcc',
  },
  seed: {
    type: 'string',
    default: 'default',
    structural: true, // changing this triggers simulation reset/re-init
  },
  // Optional camera / view state (excluded from URL unless user opts in or moves camera)
  camera: {
    type: 'json',
    category: 'camera',
    default: { rotY: 0.6, rotX: -0.3, zoom: 1.0 },
  },
};
```

### 2.2 Validation, Coercion & Resilience

Never throw or render a broken canvas when loading an old bookmark, a hand-edited URL, or a pasted JSON snippet:

1. **Type Coercion & Clamping:** Coerce strings from URL params (`"1"`/`"true"` → `true`, numeric strings → clamped `Number`), falling back to `default` if `NaN` or out of enum range.
2. **Unknown Keys:** Ignore unknown keys gracefully (do not crash) and surface a non-blocking toast (`"Loaded with 2 unrecognized keys ignored"`) during manual JSON import.
3. **Structural vs. Live Keys:** Mark parameters that require buffer/mesh/grid reallocation with `structural: true`. Live parameters patch smoothly without resetting the simulation; structural parameters trigger a clean re-initialization.
4. **Canonical Rounding:** Round floats to `precision` significant/decimal digits when serializing to URLs so `0.30000000000000004` becomes `0.3`.

### 2.3 Canonical JSON Envelope & Schema Versioning

All exported JSON (clipboard, `.json` files, and `localStorage` favorites) MUST use a self-describing versioned envelope:

```json
{
  "$schema": "cognotik-math-config/v1",
  "experiment": "mesh",
  "v": 1,
  "name": "Tight Octahedral Wrap",
  "preset": "default",
  "params": {
    "optimizer": "lbfgs",
    "lr": 0.015,
    "weights": { "area": 0.9, "smooth": 0.25 }
  }
}
```

- **`v` (Schema Version):** Integer starting at `1`. When an experiment renames or rescales a parameter in the future, register a `migrations: { 1: (params) => ... }` function so every historical bookmark and exported `.json` file upgrades transparently.
- **Bare-Object Tolerance on Import:** When importing/pasting JSON, accept _both_ the full envelope (`{ experiment, v, params }`) and a raw flat parameter object (`{ lr: 0.015, ... }`). Warn (with a confirm or toast) if `envelope.experiment` does not match the current experiment slug.

---

## 3. URL Linkability, Encoding & Compression

Every experiment MUST be linkable: copying the browser address bar or clicking **Copy Link** MUST reproduce the user's configuration on another machine.

### 3.1 Hash vs. Query String — The Hybrid Rule

Both query strings (`?a=1&b=2`) and URL hashes (`#a=1&b=2`) have distinct strengths:

| Location           | Strengths                                                                                                                                                                                                 | Weaknesses                                                    |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| **Hash (`#...`)**  | Never sent to servers/CDNs (zero cache fragmentation); `location.hash` updates never trigger full reloads; handles larger payloads safely; works identically on `file://` and static S3/CloudFront hosts. | Not visible to server-side analytics or OG-tag crawlers.      |
| **Query (`?...`)** | Familiar for short launch flags (`?preset=chaos&autoplay=1&theme=ocean`); preserved cleanly across redirects.                                                                                             | Long parameter lists bust CDN caches and clutter server logs. |

**Standardized Convention ("Read Both, Write Clean"):**

1. **Launch & Chrome Flags live in Query Params (`?...`)** when generating links (e.g., `?preset=chaos&autoplay=1&hud=min`), though the loader MUST accept them in _either_ `?search` or `#hash`.
2. **Live Parameter State writes to the URL Hash (`#...`)** by default (e.g., `#opt=lbfgs&lr=0.015&v=1`), omitting all default values and preserving any existing `?search` parameters (such as `?theme=`, `?utm_*`, or `?autoplay=1`).
3. **Reader Merges Both:** On page load, read `?search` first, then overlay `#hash` on top — so hand-typed `?lr=0.05` links work just as seamlessly as generated `#lr=0.05` links.

### 3.2 Two-Tier Serialization (Readable → Compressed Fallback)

1. **Tier 1 — Human-Readable Key/Value Pairs (Default, `< 1,200` chars):**
   - Use `URLSearchParams` over `diffFromDefaults(state)` using short `urlKey` aliases where defined.
   - Example: `https://math.cognotik.com/mesh/explore/?autoplay=1#opt=qqn&lr=0.015&dsafe=0.08`
2. **Tier 2 — Compressed Envelope Fallback (`>= 1,200` chars or nested binary/grid data):**
   - For rich configs (e.g., `pid-ca` custom neighborhood masks, palettes, painted target fields, or `magnet-lattice` dipole arrays), serialize the minimal diff JSON and compress using the zero-dependency Web Streams API (`CompressionStream('deflate-raw')` + URL-safe Base64 without `=` padding):
   - Format: `#cfg=z:<base64url>` (compressed) or `#cfg=j:<base64url>` (uncompressed JSON fallback if `CompressionStream` is unavailable).
3. **URL Length Guard (`> 2,000` chars):**
   - Most browsers support longer URLs, but chat apps, email clients, and QR codes truncate around 2,000–4,000 characters.
   - If a generated link exceeds **2,000 characters**, still copy it (it will work in modern browsers) _and_ show a toast warning: `"Link is long (2.4 KB) — consider Export JSON for sharing"`.

### 3.3 Exact Numeric & Rational Precision

- Experiments with mathematically sensitive coordinates (like `irrational_lattice` pan/zoom or `slingshot-field` Jacobi constants) MAY declare custom `serialize` / `parse` codecs (e.g., exact `p/q` rational strings or `toPrecision(10)`) directly in the schema field.

---

## 4. Navigation, Bookmarking & History Discipline

A great configurable experiment works _with_ the browser's Back/Forward buttons and Bookmarks bar instead of fighting them.

### 4.1 `replaceState` vs. `pushState` Rules

| User Action                                                                           | History Method                                          | Rationale                                                                                                                                                   |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dragging a slider, typing a number, orbiting/panning camera                           | **Debounced `history.replaceState`** (`300ms` debounce) | Keeps the address bar continuously bookmarkable (`Ctrl+D` / `Cmd+D` always saves current state) without polluting Back history with 100 intermediate ticks. |
| Selecting a Preset, loading a Favorite, importing JSON/paste, clicking Reset Defaults | **`history.pushState`**                                 | Creates an intentional checkpoint so the user can press **Browser Back** to return to their previous configuration and **Forward** to compare!              |
| Navigating via Browser Back / Forward (`popstate` / `hashchange`)                     | **Hydrate state silently** (no new history write)       | Restores exact parameters (and re-inits if any `structural` key changed) without reloading the page.                                                        |

### 4.2 Bookmarkable Document Title

When a named Preset or Favorite is active, optionally reflect it in `document.title` (e.g., `Tight Octahedral Wrap — Mesh Enclosure Lab`) so browser bookmarks get meaningful names automatically instead of 10 identical bookmarks all titled `Mesh Enclosure Lab`.

---

## 5. Reserved Launch & Autoplay Link Flags

Standardize a small, reserved set of cross-experiment URL flags so companion essays, catalog cards, social posts, and user-shared links behave identically across all 13 experiments:

| Flag                        | Values                                               | Default              | Behavior                                                                                                                                                                |
| --------------------------- | ---------------------------------------------------- | -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `preset`                    | `<preset-id>`                                        | _(none)_             | Applies a built-in named preset as the base before individual parameter overrides.                                                                                      |
| `autoplay` _(alias `play`)_ | `1` \| `0` \| `true` \| `false`                      | Experiment default   | `1` starts simulation playback immediately on load; `0` forces paused initial state.                                                                                    |
| `warmup` _(alias `steps`)_  | non-negative integer (`0..10000`)                    | `0`                  | Advances the simulation `N` steps synchronously (or in a fast chunked burst) before revealing the steady-state frame. Great for linking directly to an emerged pattern! |
| `hud`                       | `full` \| `min` \| `hidden`                          | `full`               | `full`: standard HUD. `min`: only Play/Pause + Settings icon. `hidden`: clean full-bleed presentation/kiosk canvas (press `H` or hover top-right corner to reveal HUD). |
| `settings`                  | `open` \| `dock` \| `closed`                         | `closed`             | Opens the Settings popup (or docks it to the right on desktop) on load.                                                                                                 |
| `tab`                       | `<tab-id>` (e.g. `sim`, `vis`, `analysis`)           | First tab            | Selects a specific Settings tab on load (implies `settings=open` if not set).                                                                                           |
| `theme`                     | Any `themes.css` ID (e.g. `ocean`, `paper`, `light`) | User's `mathx-theme` | Applies the theme for this session **without** overwriting the user's saved `localStorage['mathx-theme']` preference.                                                   |
| `seed`                      | string / integer                                     | Schema default       | Seeds the experiment's PRNG for deterministic reproduction.                                                                                                             |

### Autoplay Safety & Accessibility Rules

1. **Respect `prefers-reduced-motion: reduce`:** When a user has OS reduced motion enabled, honor `?autoplay=1` by loading the configured state paused and showing a non-intrusive toast (`"Autoplay paused (reduced motion) — press Space or ▶ to run"`).
2. **Pause When Hidden:** Always pause continuous animation loops on `document.visibilitychange` (`document.hidden === true`) and resume only if the simulation was actively running before the tab lost visibility.
3. **Audio Policy:** For experiments with procedural sound (e.g., `irrational_lattice`), never attempt unmuted autoplay; require an explicit user gesture to unlock `AudioContext`.

---

## 6. Hydration Precedence (Single Source of Truth)

On page load, every experiment MUST resolve its initial configuration in this exact, deterministic order (later layers override earlier layers):

```text
1. Schema Defaults
2. Built-in Preset         (if ?preset=<id> is present)
3. URL Parameters / Hash   (?key=val, #key=val, or #cfg=z:...)
4. Reserved Launch Flags   (?autoplay=, ?warmup=, ?hud=, ?settings=, ?tab=, ?theme=)
```

> **Critical Rule:** An incoming URL with parameters MUST **always** win over any saved local session or last-used UI state. Opening a colleague's shared link must never be silently altered by your own previous `localStorage` state.

---

## 7. Named Favorites & User Library in `localStorage`

Every experiment SHOULD let users save, name, revisit, and share their own discoveries locally.

### 7.1 Storage Schema

Store favorites under a dedicated key per experiment slug — **strictly separate** from UI layout state (`exp:<slug>:ui`) and theme (`mathx-theme`):

- **Key:** `exp:<slug>:favorites`
- **Format:**

```json
{
  "v": 1,
  "items": [
    {
      "id": "fav-1766504120-a4f2",
      "name": "Spiral Breather (High Damping)",
      "notes": "Emerges around step 400 with toroidal wrap.",
      "pinned": true,
      "createdAt": "2026-12-23T15:30:00.000Z",
      "updatedAt": "2026-12-23T15:30:00.000Z",
      "v": 1,
      "preset": "default",
      "params": { "lr": 0.012, "dsafe": 0.08 }
    }
  ]
}
```

### 7.2 Favorite Management UX

Surface favorites inside `.exp-settings-popup` (either as a collapsible **★ Favorites** section at the top of the primary tab or inside a dedicated **Library / Presets** tab):

- **Save Current (`★ Save`)**: Inline name input (pre-filled with a helpful suggestion like `"Custom #3"` or `"<Active Preset> (edited)"`) + optional note. Saving with an existing name offers to overwrite or save as new.
- **Each Favorite Card (`.exp-fav-item`) provides:**
  - Click title → **Load** (pushes browser history state, updates URL, applies config, shows toast).
  - **Pin (`📌`)** → Keeps favorite at the top of the list (and optionally exposes top pinned favorites in a quick-switcher).
  - **Share (`🔗`)** → Copies direct link (or autoplay link) for that favorite without even loading it first.
  - **Rename / Update with Current / Delete (`✕`)** → With an undo toast (`"Deleted 'Spiral Breather' — Undo"`) so accidental clicks are painless.
- **Library Backup:** Provide **Export All Favorites (`.json`)** and **Import Library (`.json`)** (merges by `id` without clobbering existing entries).
- **Cross-Tab Sync & Quota Safety:** Listen to `window.addEventListener('storage', ...)` to keep favorites in sync across open tabs, and wrap all reads/writes in `try / catch` for private browsing or quota-full environments.

---

## 8. JSON Copy, Paste, Import, Export & Share UX

Replace scattered one-way `Copy JSON` buttons with a unified **Share & Config** workflow anchored in `.exp-popup-footer` (and/or a collapsible **Share & Data** section):

### 8.1 Standard Footer Actions

```text
┌──────────────────────────────────────────────────────────┐
│  [↺ Defaults]    [★ Save]  [🔗 Share ▾]  [ { } JSON ▾ ]  │  ← .exp-popup-footer
└──────────────────────────────────────────────────────────┘
```

- **`🔗 Share` Popover (or Section):**
  - **Copy Link** (copies canonical URL with current diff-from-defaults).
  - **Copy Autoplay Link** (appends `autoplay=1`; plus optional checkboxes for _Include camera_ and _Clean HUD (`hud=min`)_).
  - **Copy Embed Snippet** (optional, for experiments with `embed.js` or iframe support).
- **`{ } JSON` Popover (or Section):**
  - **Copy JSON** — Copies pretty-printed versioned envelope JSON to clipboard.
  - **Paste JSON / Link** — Reads clipboard via `navigator.clipboard.readText()` (with a fallback modal `<textarea>` if clipboard read permission is denied), accepts _either_ a JSON config _or_ a full share URL!
  - **Export `.json`** — Downloads `<slug>-<name-or-date>.json`.
  - **Import `.json`** — Opens a hidden `<input type="file" accept="application/json,.json">`.

### 8.2 Power-User Shortcuts

- **Global Paste (`Ctrl+V` / `Cmd+V`):** When focus is _not_ inside a text input/textarea, pasting a valid config JSON object or experiment share URL onto the page loads it immediately (pushing history state and showing a confirmation toast).
- **Drag-and-Drop `.json`:** Dragging a `.json` config file onto `.exp-stage` or `.exp-settings-popup` highlights a subtle drop overlay (`.exp-drop-overlay`) and imports the config on drop.

---

## 9. Proposed Shared Module (`Math/js/experiment-config.js`)

Just as `Math/js/experiment-ui.js` standardized layout, tabs, docking, and mobile sheets, a companion zero-dependency ES module `Math/js/experiment-config.js` SHOULD implement the entire config lifecycle once for all 13 experiments:

```js
import { createExperimentConfig } from '../../js/experiment-config.js';

const cfg = createExperimentConfig({
  slug: 'mesh',
  version: 1,
  schema: CONFIG_SCHEMA,
  presets: PRESETS, // optional: { id: { label, params } }
  migrations: {}, // optional: { 1: (params) => ... }
  getState: () => readDomState(),
  applyState: (state, { structural }) => {
    writeDomState(state);
    if (structural) initLab();
  },
  onLaunchFlags: ({ autoplay, warmup, hud, theme }) => {
    if (warmup > 0) for (let i = 0; i < warmup; i++) step();
    if (autoplay === true) startRun();
    if (autoplay === false) stopRun();
  },
});

// Continuous slider change -> debounced history.replaceState
slider.addEventListener('input', () => cfg.notifyChange());

// Discrete preset / reset -> immediate history.pushState
presetBtn.addEventListener('click', () => cfg.applyPreset('tight-wrap', { push: true }));

// Built-in helpers
cfg.buildShareUrl({ autoplay: true, hud: 'min', includeCamera: false });
cfg.toEnvelope({ diffOnly: true });
cfg.importFromText(clipboardText); // accepts JSON envelope, raw JSON, or share URL
cfg.favorites.list();
cfg.favorites.save({ name: 'My Favorite', notes: '' });
cfg.favorites.load(id);
cfg.favorites.remove(id);
cfg.favorites.exportLibrary();
cfg.favorites.importLibrary(jsonText);
```

### Standard `.exp-*` CSS Additions (for `Math/css/experiment-ui.css`)

| Class                         | Purpose                                                                                                        |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `.exp-fav-list`               | Vertical list of saved favorite cards inside Settings.                                                         |
| `.exp-fav-item`               | Single favorite row/card (title, timestamp/note, pin, share, delete).                                          |
| `.exp-fav-save-row`           | Compact input + `★ Save` button bar.                                                                           |
| `.exp-share-popover`          | Lightweight anchored popover above `.exp-popup-footer` for Share / JSON actions.                               |
| `.exp-drop-overlay`           | Translucent full-stage drop-target overlay shown while dragging a `.json` file over the canvas.                |
| `.exp-app[data-hud='min']`    | Hides title, telemetry, and secondary HUD buttons; keeps only Play/Pause + Settings.                           |
| `.exp-app[data-hud='hidden']` | Hides `.exp-hud` and `.exp-stage-hint` cleanly for presentation/embed mode (reveals on `H` key or hover edge). |

---

## 10. Collection Migration Roadmap

| Experiment                                                                               | Existing Foundation                                                                      | Needed to Reach Full Config Parity                                                                                                                                       |
| ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pid-ca`                                                                                 | Already has `SCHEMA`, `diffFromDefaults`, `#cfg=` hash, presets, and `embed.js` autoplay | Add `CompressionStream` tier, `?autoplay=1` / `?hud=` on main page, named favorites in `localStorage`, JSON paste/drop.                                                  |
| `gravitic-portals`                                                                       | Already has `createUrlSettings`, `?theme=`, presets, and `Share Link`                    | Migrate to shared `experiment-config.js`, add `?autoplay=1` / `?hud=`, named favorites, two-way JSON import/export.                                                      |
| `slingshot-field`                                                                        | Already has `#` URL params, presets, and `Copy Link`                                     | Add `experiment-config.js` schema + `pushState` milestones, `?autoplay=1` / `?hud=`, named favorites, two-way JSON import/export.                                        |
| `irrational_lattice`                                                                     | Already has `#` URL params with exact rational `p/q` codecs + `hashchange`               | Plug custom rational codecs into `experiment-config.js`, add `?hud=` / `?theme=`, named favorites, two-way JSON import/export.                                           |
| `pentagon`                                                                               | Has presets + `Copy JSON`                                                                | Add full `experiment-config.js` schema, URL linkability, `?autoplay=1` / `?warmup=`, named favorites, JSON paste/import/drop.                                            |
| `magnet-lattice`                                                                         | Has `localStorage` + presets + JSON                                                      | Add `CompressionStream` URL encoding (for dipole grids), `?autoplay=1` / `?hud=`, named favorites, drag-and-drop JSON.                                                   |
| `gravity`                                                                                | Has presets + `Copy JSON`                                                                | Add `experiment-config.js` schema, URL linkability, `?autoplay=1` / `?warmup=`, named favorites, two-way JSON.                                                           |
| `mesh`, `dihedral`, `geometric-entropy`, `layered_ca`, `number-circuits`, `penrose-demo` | Currently have `Copy JSON` only (no URL state or favorites)                              | Declare `CONFIG_SCHEMA`, wire `experiment-config.js` for URL linkability, Back/Forward nav, `?autoplay=1` / `?warmup=`, named favorites, and two-way JSON import/export. |

---

## 11. Definition of Done (Per-Experiment Config Checklist)

Before marking an experiment's config-centric upgrade complete, verify every item:

- [ ] **Schema & Validation:** All tunable parameters are declared in a versioned schema (`v: 1`) with clamping/coercion; malformed URLs or JSON never crash the app.
- [ ] **Clean Linkability:** Changing parameters updates the URL via debounced `replaceState` (omitting defaults, preserving unrelated query params); opening the link in a fresh tab reproduces the exact state.
- [ ] **Large-Config Compression:** Payloads `>= 1,200` chars automatically use `#cfg=z:<base64url>` (`deflate-raw`); links `> 2,000` chars trigger a helpful Export JSON toast.
- [ ] **Back/Forward & Bookmarking:** Loading a preset, favorite, or JSON pushes a history entry; Browser Back/Forward restores prior states cleanly via `popstate`/`hashchange` without page reload.
- [ ] **Launch & Autoplay Flags:** Supports `?preset=`, `?autoplay=1|0`, `?warmup=N`, `?hud=full|min|hidden`, `?settings=open|dock`, `?tab=`, `?theme=`, and `?seed=`; respects `prefers-reduced-motion` and `visibilitychange`.
- [ ] **Named Favorites:** Users can save, load, rename, pin, share-link, delete (with undo), and export/import named favorites in `localStorage` (`exp:<slug>:favorites`).
- [ ] **Two-Way JSON:** Supports Copy JSON, Paste JSON/URL (button + global `Ctrl/Cmd+V`), Export `.json` file, and Import `.json` file (picker + drag-and-drop onto stage).
- [ ] **Precedence Guarantee:** Incoming URL parameters always override defaults and local session state.
