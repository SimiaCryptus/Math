# Math Experiment Collection — UI & Usability Best Practices

> **Purpose:** This document is the canonical UI, UX, layout, theming, and CSS specification for every interactive experiment under `Math/experiments/`. Use it both when authoring new experiments and as the migration blueprint when upgrading existing ones.

---

## 1. Why This Standard Exists

Across the current `Math/experiments/` collection, UI architecture varies wildly: some experiments use permanent `<aside>` sidebars that consume a third of the viewport, others render bare unstyled `<div id="panel">` blocks, others spawn multiple overlapping floating windows, and several dump 25–36 raw inputs in a single unbroken scroll column. Stylesheet names, color tokens, and mobile behaviors are equally inconsistent.

Usability is currently the primary barrier to enjoying these experiments. Every experiment in the collection should feel like part of one cohesive, polished studio:

1. **Canvas First ("The Simulation Is the Hero")** — On load, at least 90% of the viewport is dedicated to the live, interactive visualization. No walls of prose, no permanent chrome walls, no page-level scrollbars.
2. **Extensive Settings Without Clutter** — Deep configurability is essential to mathematical exploration. We preserve every knob, parameter, preset, and diagnostic, but organize them behind a single centralized **Settings** button using **tabs** and **collapsible sections**.
3. **Pretty by Default** — Translucent glassmorphic surfaces, perceptually uniform OKLCH color themes (`css/themes.css`), crisp typography, tabular numerals for live telemetry, and smooth micro-interactions.
4. **Flexible Workspace** — Users can resize panels, drag the settings popup out of the way, or dock it to an edge when tuning parameters continuously.
5. **Standardized Markup & Stylesheets** — Every experiment uses the same `.exp-*` CSS class vocabulary, `--exp-*` design tokens, and shared stylesheet architecture.
6. **Mobile Compatible** — Every experiment works cleanly on phones and tablets via responsive bottom-sheet drawers, `44px` touch targets, `100dvh` viewports, and Pointer Events.

---

## 2. Page Shell & Visual Hierarchy

Every experiment page MUST use a full-viewport, zero-scroll application shell with three layers:

| Layer                                    | Z-Index Token        | Role                                                                                                                                                                                                |
| ---------------------------------------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Stage (Canvas)**                    | `--exp-z-stage: 1`   | Full-viewport (`100vw × 100dvh`) interactive canvas/WebGL/SVG surface. Always visible and live.                                                                                                     |
| **2. Minimal HUD Chrome**                | `--exp-z-hud: 100`   | Lightweight floating pills: compact title/home badge, essential transport controls (Play/Pause, Step, Reset, Quick Preset), optional compact telemetry readout, and the **single Settings button**. |
| **3. Settings Popup & Auxiliary Panels** | `--exp-z-popup: 200` | The centralized Settings popup `<div>` (floating or docked) and any opt-in floating inspector/plot panels.                                                                                          |
| **4. Tooltips & Toasts**                 | `--exp-z-toast: 400` | Transient status toasts, parameter tooltips, and keyboard shortcut overlays.                                                                                                                        |

### What Belongs on the HUD vs. Inside Settings

Keep the always-visible HUD strictly minimal so the canvas remains unobstructed:

- **Allowed in the HUD Bar (`.exp-hud`):**
  - Compact title / back-to-catalog link (optional, collapses to icon on mobile).
  - Primary playback/action controls: **Play / Pause**, **Step**, **Reset** (at most 3–4 icon+label buttons).
  - Optional **Quick Preset** `<select>` (if presets are central to first-run discovery).
  - Compact live telemetry pill (`.exp-telemetry`, e.g., `step 1,240 · FPS 60 · E -0.42`), hidden or condensed on mobile.
  - **The single Settings trigger button (`.exp-settings-btn`)**.
- **Must Live Inside the Settings Popup (`.exp-settings-popup`):**
  - All mathematical/physical parameters, sliders, numeric inputs, checkboxes, and rule selectors.
  - Visual/rendering options, color palettes, overlays, camera controls, and the **Theme** picker.
  - Drawing/brush tools, initial-condition generators, and Import/Export/Embed utilities.
  - Long descriptions, mathematical background, and keyboard-shortcut legends (never put a multi-paragraph `<p class="tagline">` above the canvas).

---

## 3. Centralized Settings Popup Architecture

All experiment configuration MUST be accessed through **one primary Settings button** that toggles a **non-modal popup `<div>`** (`.exp-settings-popup`).

### 3.1 Non-Modal Live Tuning

- **Do NOT use an opaque or dimmed full-screen backdrop on desktop.** Users must be able to see the simulation respond in real time as they drag sliders or toggle overlays, and they should be able to interact with the canvas without closing Settings.
- Clicking the Settings button toggles the popup (`hidden` attribute + `aria-expanded="true|false"`).
- Pressing `Escape` closes the popup when focus is inside it (or closes any open sub-popover first).
- Provide a standard keyboard shortcut (`,` or `S`, when not typing in an `<input>`) to toggle Settings.

### 3.2 Popup Anatomy

```text
┌──────────────────────────────────────────────────────────┐
│ [::]  ⚙ Settings          [Search…]  [Dock ◧]  [✕]      │  ← .exp-popup-header (drag handle)
├──────────────────────────────────────────────────────────┤
│  [ Simulation ]  [ Visuals ]  [ Tools ]  [ About ]       │  ← .exp-tab-list (scrollable on mobile)
├──────────────────────────────────────────────────────────┤
│  ▾ Presets                                               │  ← <details class="exp-section" open>
│     [Preset A]  [Preset B]  [Preset C]                   │
│  ▾ Core Dynamics                                         │  ← <details class="exp-section" open>
│     Gain Kp        [────●──────]  1.40                   │
│     Damping ζ      [──●────────]  0.25                   │
│  ▸ Numerical Solver & Bounds                             │  ← <details class="exp-section"> (collapsed)
│  ▸ Boundary Conditions                                   │  ← <details class="exp-section"> (collapsed)
├──────────────────────────────────────────────────────────┤
│  [↺ Reset Defaults]     [Copy JSON]  [Share Link]        │  ← .exp-popup-footer
└──────────────────────────────────────────────────────────┘
                                                       ◢   ← .exp-resize-handle
```

### 3.3 Required Popup Features

1. **Header (`.exp-popup-header`)**:
   - Title + subtle drag grip indicator (in floating mode).
   - **Dock / Undock toggle button** (`.exp-dock-btn`) to switch between floating popup and docked side panel (hidden on mobile).
   - **Close button** (`.exp-close-btn`, `aria-label="Close settings"`).
2. **Optional Filter Bar (`.exp-settings-search`)**:
   - Required for any experiment with **20 or more controls**. Typing filters visible `.exp-field` rows across sections and auto-expands matching `<details>` groups.
3. **Scrollable Body (`.exp-popup-body`)**:
   - Independently scrollable (`overflow-y: auto; overscroll-behavior: contain`) with sticky tab bar above and sticky footer below.
4. **Footer (`.exp-popup-footer`)**:
   - Always includes **Reset Defaults** (with undo or confirmation if destructive) and, where supported, **Export / Import JSON** or **Copy Share URL**.

---

## 4. Progressive Disclosure: Tabs & Collapsible Sections

To keep 15–50+ controls approachable without overwhelming the user, organize settings in a strict **two-level hierarchy**: **Tabs** at the top level, **Collapsible Sections** inside each tab.

### 4.1 Level 1 — Tabs (`.exp-tab-list` / `.exp-tab-panel`)

Use tabs to separate distinct mental models. Aim for **3 to 5 tabs** (never more than 6). Adopt this standard taxonomy, omitting tabs that do not apply:

| Standard Tab                  | Contents                                                                                                            |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| **Simulation** (or **Model**) | Presets, core math/physics parameters, rules, solver settings, time step, grid/lattice size.                        |
| **Visuals**                   | Color maps, overlays, trails, vectors, camera/projection, HUD visibility, and **Color Theme**.                      |
| **Tools** (or **Edit**)       | Brush/paint mode, initial condition stamps, seed editors, geometry import/export (STL, JSON, PNG).                  |
| **Analysis**                  | Metrics, live graphs/histograms, parameter sweeps, embed-widget generator.                                          |
| **About**                     | Concise overview (2–4 sentences), mathematical summary, keyboard/pointer shortcuts, links to companion docs/essays. |

**Accessibility & Behavior:**

- Use ARIA `role="tablist"`, `role="tab"` (`aria-selected`, `aria-controls`), and `role="tabpanel"` (`aria-labelledby`, `hidden`).
- Support `ArrowLeft` / `ArrowRight` / `Home` / `End` keyboard navigation between tabs.
- Persist the last active tab in `localStorage` under `exp:<slug>:ui`.

### 4.2 Level 2 — Collapsible Sections (`<details class="exp-section">`)

Inside each tab, group related controls into native `<details class="exp-section">` elements:

- **Default Open Budget:** Open at most **1–2 primary sections** per tab by default (e.g., _Presets_ and _Core Parameters_). Collapse secondary, expert, or rarely touched sections (e.g., _Solver Tolerances_, _Boundary Conditions_, _Advanced Overlays_).
- **Section Size:** Target **3 to 8 controls** per section. If a section exceeds ~10 controls, split it into two collapsible sections.
- **Native Semantics:** Prefer native `<details>` + `<summary class="exp-section-summary">` over custom JS accordions for built-in keyboard support, accessibility, and zero-JS resilience.
- **Persistence:** Save each section's `open` state by `data-section-id` in `localStorage`.

### 4.3 Control Ergonomics

- **Sliders (`.exp-slider-row`)**: Always pair `<input type="range">` with a live, monospaced, tabular-numeral readout (`.exp-value`). Double-clicking the label or value resets that single parameter to its default (`data-default`).
- **Numeric Inputs**: Allow direct numeric entry (or clicking the slider readout to type an exact value) for mathematical precision.
- **Tooltips (`data-tip`)**: Keep inline labels short (1–3 words). Put mathematical definitions, units, and ranges in a concise hover/focus/tap tooltip (`data-tip="..."`) rather than multi-line inline paragraphs.
- **Immediate Feedback**: Apply parameter changes on `input` (throttled to `requestAnimationFrame` if expensive) so the canvas updates smoothly without requiring an "Apply" button. Use an explicit "Apply / Rebuild" button only for destructive operations like resizing a huge mesh or regenerating a lattice.

---

## 5. Resizing, Floating, and Docking

Users explore experiments in two modes: _casual observation_ (full canvas, occasional tweaks) and _deep parameter tuning_ (continuous adjustment alongside live visual feedback). Supporting resizable floating and docked panels serves both modes seamlessly.

### 5.1 Floating Mode (`data-dock="float"` — Default on Desktop)

- Anchored near the top-right Settings button on first open (default size: `width: 360px`, `max-height: min(78dvh, 680px)`).
- **Draggable** via `.exp-popup-header` using Pointer Events (`setPointerCapture`).
- **Resizable** via `.exp-resize-handle` (bottom-right corner at minimum; left/bottom edges optional).
- **Viewport Clamping:** Both dragging and window `resize` events MUST clamp `(x, y, width, height)` so the header always remains reachable inside the viewport (at least `48px` visible on every edge).

### 5.2 Docked Mode (`data-dock="right"` or `"left"`)

- Clicking the header's Dock toggle pins `.exp-settings-popup` to the right (or left) edge as a full-height side pane (`height: 100dvh`, `border-radius: 0`).
- **Split-Pane Reflow:** When docked, the root `.exp-app` switches to a side-by-side layout (`.exp-app[data-dock="right"]`) so the canvas stage resizes cleanly beside the panel rather than being covered by it.
- **Resizable Splitter (`.exp-splitter`):** The inner edge of a docked panel acts as a `6px` hit-target drag handle (`cursor: col-resize`) that resizes `--exp-panel-width` between `280px` and `min(560px, 50vw)`.
- **Canvas Resize Observer:** Every experiment MUST observe its `.exp-stage` container with `ResizeObserver` and update `<canvas>` dimensions and DPR scaling smoothly whenever the panel docks, undocks, or resizes.

### 5.3 Auxiliary Floating Panels (Opt-In Only)

Some experiments genuinely benefit from a separate live visualization panel (e.g., an energy/entropy plot, a phase-space portrait, or a selected-node inspector). When needed:

- Use the same `.exp-panel` base class and glassmorphic chrome as the Settings popup.
- Keep auxiliary panels **closed or collapsed by default** on first load (toggleable from the HUD or the _Analysis_ tab) — never clutter first paint with 4+ open windows.
- Support collapse-to-titlebar, drag-to-move, edge/corner resize, and viewport clamping.
- On mobile (`< 640px`), auxiliary panels render as collapsible cards inside the _Analysis_ tab or as a toggleable bottom sheet — never as overlapping floating windows.

### 5.4 State Persistence

Persist UI layout state per experiment in `localStorage` under `exp:<slug>:ui`:

```json
{
  "open": false,
  "dock": "float",
  "width": 360,
  "height": 560,
  "x": null,
  "y": null,
  "activeTab": "simulation",
  "sections": {
    "presets": true,
    "dynamics": true,
    "solver": false
  }
}
```

Always wrap `localStorage` access in `try / catch` so private browsing or sandboxed iframes never throw.

---

## 6. Standardized Stylesheets, Tokens & Classes

### 6.1 Shared Stylesheet Architecture

Every experiment MUST converge on a single shared styling stack instead of inventing ad-hoc CSS frameworks:

1. **Theme Tokens (`Math/css/themes.css` + `Math/js/theme.js`)** — Provides all 14 Point-CAD OKLCH themes (`auto`, `dark`, `midnight`, `dim`, `ocean`, `dusk`, `cyberpunk`, `jungle`, `sunset`, `highContrast`, `light`, `paper`, `tiedye`, `candy`) via `[data-theme]` on `<html>`, `html.theme-light`, `localStorage['mathx-theme']`, and the `themechange` custom event.
2. **Shared Experiment UI Stylesheet (`Math/css/experiment-ui.css`)** — Standardized layout shell, HUD bar, centralized settings popup, dock/float geometry, resize handles, tabs, `<details>` sections, form controls, tooltips, and mobile bottom-sheet rules.
3. **Shared Experiment UI Helper (`Math/js/experiment-ui.js`)** — Lightweight zero-dependency ES module that wires popup toggle, keyboard shortcuts, tab switching, drag/resize/dock with viewport clamping, search filtering, `localStorage` persistence, and mobile sheet snap points.
4. **Experiment-Local Stylesheet (`./styles.css`)** — Kept small and strictly limited to experiment-specific visual elements (custom legends, domain-specific SVG overlays, specialized canvas widgets). Never redefine reset, button, slider, or popup chrome locally.

> **Standalone Submodule Rule:** Because experiments under `Math/experiments/*` are git submodules that may be opened standalone, include fallback values in `var(--color-canvas, #12151f)` or load `../../css/themes.css` and `../../css/experiment-ui.css` with a lightweight local fallback block. Normalize all experiment theme storage to `mathx-theme` (listening for `themechange` to repaint canvas colors when the theme switches).

### 6.2 Canonical CSS Custom Properties (`--exp-*`)

All shared and experiment-local CSS MUST consume these tokens rather than hardcoding hex/rgb colors:

```css
:root {
  /* ── Surface & Color Mapping (from Math/css/themes.css) ── */
  --exp-bg: var(--color-canvas, #12151f);
  --exp-surface: var(--color-surface-1, #191e2b);
  --exp-surface-elevated: var(--color-surface-2, #22293a);
  --exp-glass: color-mix(in oklab, var(--exp-surface) 88%, transparent);
  --exp-glass-strong: color-mix(in oklab, var(--exp-surface) 95%, transparent);
  --exp-border: color-mix(in oklab, var(--color-border, #5a6578) 55%, transparent);
  --exp-border-strong: color-mix(in oklab, var(--color-border, #5a6578) 85%, transparent);

  /* ── Typography & Ink ── */
  --exp-text: var(--color-text, #edf0f7);
  --exp-text-muted: var(--color-text-muted, #9aa4b8);
  --exp-accent: var(--color-brand, #6aa6ff);
  --exp-accent-hover: var(--color-brand-hover, #8abaff);
  --exp-accent-2: var(--color-accent-2, #b48aff);
  --exp-on-accent: var(--color-on-accent, #0f131d);
  --exp-success: var(--color-success, #5fd38d);
  --exp-warning: var(--color-warning, #f0b35a);
  --exp-highlight: var(--color-highlight, #f2dd82);

  /* ── Fonts ── */
  --exp-font-sans: Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif;
  --exp-font-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;

  /* ── Geometry & Motion ── */
  --exp-radius-sm: 6px;
  --exp-radius-md: 10px;
  --exp-radius-lg: 14px;
  --exp-radius-pill: 999px;
  --exp-gap-xs: 4px;
  --exp-gap-sm: 8px;
  --exp-gap-md: 12px;
  --exp-gap-lg: 16px;
  --exp-panel-width: 360px;
  --exp-touch-min: 44px;
  --exp-shadow: 0 18px 48px -12px rgb(0 0 0 / 0.55);
  --exp-blur: blur(18px) saturate(140%);
  --exp-transition: 160ms cubic-bezier(0.2, 0.8, 0.2, 1);

  /* ── Z-Index Scale ── */
  --exp-z-stage: 1;
  --exp-z-hud: 100;
  --exp-z-popup: 200;
  --exp-z-sheet-backdrop: 190;
  --exp-z-toast: 400;
}

html.theme-light {
  --exp-glass: color-mix(in oklab, var(--exp-surface) 92%, transparent);
  --exp-glass-strong: color-mix(in oklab, var(--exp-surface) 97%, transparent);
  --exp-shadow: 0 14px 36px -10px rgb(0 0 0 / 0.18);
}
```

### 6.3 Standardized Class Catalog (`.exp-*`)

All class names use kebab-case (matching `Math/.htmlhintrc` `"id-class-value": "dash"`) and the `.exp-` prefix to prevent collisions with library or embedded widget styles:

| Category           | Class Name                                                             | Purpose                                                                                                     |
| ------------------ | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| **Shell**          | `.exp-app`                                                             | Root full-viewport container (`data-dock="float\|right\|left"`).                                            |
|                    | `.exp-stage`                                                           | Main interactive stage wrapping the `<canvas>` / `<svg>`.                                                   |
|                    | `.exp-canvas`                                                          | Full-bleed responsive canvas (`touch-action: none`).                                                        |
| **HUD**            | `.exp-hud`                                                             | Top floating translucent control bar (`pointer-events: none` wrapper with `pointer-events: auto` clusters). |
|                    | `.exp-hud-group`                                                       | Pill cluster inside `.exp-hud` (left: title/transport, right: telemetry + settings).                        |
|                    | `.exp-hud-btn`                                                         | Compact icon/label button inside the HUD.                                                                   |
|                    | `.exp-settings-btn`                                                    | The single standardized Settings trigger button (`aria-expanded`).                                          |
|                    | `.exp-telemetry`                                                       | Compact live readout strip (`font-variant-numeric: tabular-nums`).                                          |
|                    | `.exp-stage-hint`                                                      | Subtle bottom-left interaction hint (auto-fades or hides on mobile).                                        |
| **Settings Popup** | `.exp-settings-popup`                                                  | Centralized settings `<div>` (`role="dialog"`, `data-dock="float\|right\|left"`).                           |
|                    | `.exp-popup-header`                                                    | Draggable title bar with title, dock toggle, and close button.                                              |
|                    | `.exp-popup-title`                                                     | Heading text inside `.exp-popup-header`.                                                                    |
|                    | `.exp-popup-actions`                                                   | Right-aligned icon buttons (dock/undock, close).                                                            |
|                    | `.exp-settings-search`                                                 | Optional search/filter input for experiments with 20+ settings.                                             |
|                    | `.exp-popup-body`                                                      | Scrollable content region holding active tab panels.                                                        |
|                    | `.exp-popup-footer`                                                    | Sticky footer with Reset / Import / Export actions.                                                         |
| **Windowing**      | `.exp-panel`                                                           | Reusable floating/collapsible auxiliary panel (plots, inspectors).                                          |
|                    | `.exp-resize-handle`                                                   | Corner or edge resize grabber (`data-resize="se\|w\|e\|s"`).                                                |
|                    | `.exp-splitter`                                                        | Vertical resize splitter shown when `.exp-settings-popup` is docked.                                        |
|                    | `.exp-sheet-handle`                                                    | Visual pill grabber shown at top of popup in mobile bottom-sheet mode.                                      |
| **Tabs**           | `.exp-tab-list`                                                        | Horizontal tab bar (`role="tablist"`).                                                                      |
|                    | `.exp-tab`                                                             | Individual tab button (`role="tab"`, `aria-selected="true\|false"`).                                        |
|                    | `.exp-tab-panel`                                                       | Tab content container (`role="tabpanel"`, uses `hidden`).                                                   |
| **Sections**       | `.exp-section`                                                         | Native `<details>` collapsible parameter group.                                                             |
|                    | `.exp-section-summary`                                                 | `<summary>` header with chevron indicator and optional badge.                                               |
|                    | `.exp-section-body`                                                    | Flex/grid container for fields inside a section.                                                            |
| **Controls**       | `.exp-field`                                                           | Standardized label + control row.                                                                           |
|                    | `.exp-field-label`                                                     | Parameter label text (supports `data-tip` tooltip).                                                         |
|                    | `.exp-slider-row`                                                      | Label + `<input type="range">` + `.exp-value` readout.                                                      |
|                    | `.exp-value`                                                           | Monospace tabular-numeral live value badge.                                                                 |
|                    | `.exp-toggle`                                                          | Styled checkbox/switch row.                                                                                 |
|                    | `.exp-select`                                                          | Styled `<select>` dropdown.                                                                                 |
|                    | `.exp-input`                                                           | Styled numeric/text input.                                                                                  |
|                    | `.exp-btn` / `.exp-btn-primary` / `.exp-btn-ghost` / `.exp-btn-danger` | Standardized action buttons.                                                                                |
|                    | `.exp-btn-group`                                                       | Segmented or wrapped row of related buttons.                                                                |
|                    | `.exp-preset-grid`                                                     | 2-column grid of preset chips/cards.                                                                        |
|                    | `.exp-kbd`                                                             | Styled keyboard shortcut keycap.                                                                            |
| **Responsive**     | `.exp-hide-mobile`                                                     | Hidden below `640px` (e.g., verbose button text labels).                                                    |
|                    | `.exp-only-mobile`                                                     | Shown only below `640px` (e.g., `.exp-sheet-handle`).                                                       |

---

## 7. Mobile & Touch Compatibility

Every experiment MUST be genuinely usable on a `390×844` mobile phone in both portrait and landscape orientations.

### 7.1 Responsive Breakpoints

| Breakpoint  | Viewport        | Layout Behavior                                                                                                                                                                                  |
| ----------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Desktop** | `>= 960px`      | Full-bleed canvas, floating HUD pills, floating or side-docked resizable `.exp-settings-popup`.                                                                                                  |
| **Tablet**  | `640px – 959px` | Compact HUD, floating popup capped to `min(380px, 90vw)` (docking still available in landscape).                                                                                                 |
| **Mobile**  | `< 640px`       | Single-row compact HUD; `.exp-settings-popup` becomes a **bottom sheet** anchored to the bottom of the screen (`left: 0; right: 0; bottom: 0; max-height: 78dvh; border-radius: 16px 16px 0 0`). |

### 7.2 Mobile Mandatory Rules

1. **Dynamic Viewport Height:** Use `height: 100dvh` (with `100vh` fallback) and `padding-bottom: env(safe-area-inset-bottom)` so mobile browser toolbars and iOS home indicators never clip controls.
2. **Touch Targets:** Every interactive control (buttons, tabs, `<summary>`, checkboxes, slider thumbs) MUST have a minimum hit target of `44×44px` on coarse pointers (`@media (pointer: coarse)`).
3. **Bottom Sheet UX:**
   - Hide desktop dock/undock and corner-resize handles on `< 640px`.
   - Show `.exp-sheet-handle` at the top of the sheet; tapping or dragging it cycles between `half` (`50dvh`), `full` (`82dvh`), and `closed` so users can still watch the live canvas above the sheet.
   - Lock background scroll with `overscroll-behavior: contain` on `.exp-popup-body`.
4. **Canvas Touch Handling:**
   - Set `touch-action: none` on `.exp-canvas` so dragging or painting never triggers pull-to-refresh or page pan.
   - Use unified **Pointer Events** (`pointerdown`, `pointermove`, `pointerup`, `pointercancel`) rather than separate mouse/touch listeners.
   - Support 2-finger pinch-to-zoom and drag-to-pan on zoomable 2D/3D canvases.
5. **HUD Compaction:**
   - Hide secondary text labels (`.exp-hide-mobile`) inside HUD buttons on `< 640px`, keeping clear icons and `aria-label` attributes.
   - Collapse verbose telemetry readouts to 1–2 essential metrics on mobile.
6. **Reduced Motion:**
   - Respect `@media (prefers-reduced-motion: reduce)` by disabling CSS transitions/animations on UI chrome (never disable the user's explicit simulation playback).

---

## 8. Reference HTML Skeleton

Use this canonical structure as the starting template when creating or upgrading any experiment's `index.html`:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <meta name="theme-color" content="#12151f" />
    <title>Experiment Name — Mathematical Explorations</title>
    <link rel="icon" type="image/png" href="../../icon.png" />
    <link rel="stylesheet" href="../../css/themes.css" />
    <link rel="stylesheet" href="../../css/experiment-ui.css" />
    <link rel="stylesheet" href="./styles.css" />
    <script src="../../js/theme.js"></script>
  </head>
  <body>
    <div class="exp-app" id="app" data-dock="float" data-experiment="my-experiment">
      <!-- 1. Full-viewport interactive stage -->
      <main class="exp-stage" id="stage">
        <canvas class="exp-canvas" id="canvas" aria-label="Interactive simulation canvas"></canvas>
        <div class="exp-stage-hint" id="stage-hint">
          Drag to pan · Scroll to zoom · Press <kbd class="exp-kbd">Space</kbd> to play/pause
        </div>
      </main>

      <!-- 2. Minimal floating HUD bar -->
      <header class="exp-hud" role="banner">
        <div class="exp-hud-group">
          <a class="exp-hud-btn" href="../../index.html" aria-label="Back to Math Explorations"
            >←</a
          >
          <span class="exp-hud-title">Experiment Name</span>
          <button
            class="exp-hud-btn exp-btn-primary"
            id="btn-play"
            type="button"
            aria-label="Play or pause"
          >
            ▶ <span class="exp-hide-mobile">Play</span>
          </button>
          <button class="exp-hud-btn" id="btn-step" type="button" aria-label="Step forward">
            ⏭ <span class="exp-hide-mobile">Step</span>
          </button>
          <button class="exp-hud-btn" id="btn-reset" type="button" aria-label="Reset simulation">
            ↺ <span class="exp-hide-mobile">Reset</span>
          </button>
        </div>

        <div class="exp-hud-group">
          <div class="exp-telemetry" id="telemetry" aria-live="off">step 0 · 60 fps</div>
          <button
            class="exp-hud-btn exp-settings-btn"
            id="btn-settings"
            type="button"
            aria-expanded="false"
            aria-controls="settings-popup"
            aria-haspopup="dialog"
            aria-label="Toggle settings"
          >
            ⚙ <span class="exp-hide-mobile">Settings</span>
          </button>
        </div>
      </header>

      <!-- 3. Docked splitter (visible only when data-dock="right" or "left") -->
      <div
        class="exp-splitter"
        id="settings-splitter"
        role="separator"
        aria-orientation="vertical"
        hidden
      ></div>

      <!-- 4. Centralized Settings Popup -->
      <div
        class="exp-settings-popup"
        id="settings-popup"
        role="dialog"
        aria-label="Experiment settings"
        aria-modal="false"
        hidden
      >
        <div class="exp-sheet-handle exp-only-mobile" aria-hidden="true"></div>

        <div class="exp-popup-header" id="settings-drag-handle">
          <h2 class="exp-popup-title">⚙ Settings</h2>
          <div class="exp-popup-actions">
            <button
              class="exp-hud-btn exp-dock-btn exp-hide-mobile"
              id="btn-dock"
              type="button"
              title="Dock or undock panel"
              aria-label="Dock or undock settings panel"
            >
              ◧
            </button>
            <button
              class="exp-hud-btn exp-close-btn"
              id="btn-close-settings"
              type="button"
              aria-label="Close settings"
            >
              ✕
            </button>
          </div>
        </div>

        <!-- Optional filter for experiments with 20+ controls -->
        <div class="exp-settings-search">
          <input
            class="exp-input"
            id="settings-filter"
            type="search"
            placeholder="Filter settings…"
            aria-label="Filter settings"
          />
        </div>

        <!-- Level 1: Tabs -->
        <div class="exp-tab-list" role="tablist" aria-label="Settings categories">
          <button
            class="exp-tab"
            role="tab"
            id="tab-sim"
            aria-selected="true"
            aria-controls="panel-sim"
            type="button"
          >
            Simulation
          </button>
          <button
            class="exp-tab"
            role="tab"
            id="tab-vis"
            aria-selected="false"
            aria-controls="panel-vis"
            type="button"
          >
            Visuals
          </button>
          <button
            class="exp-tab"
            role="tab"
            id="tab-tools"
            aria-selected="false"
            aria-controls="panel-tools"
            type="button"
          >
            Tools
          </button>
          <button
            class="exp-tab"
            role="tab"
            id="tab-about"
            aria-selected="false"
            aria-controls="panel-about"
            type="button"
          >
            About
          </button>
        </div>

        <!-- Level 2: Collapsible sections inside each tab -->
        <div class="exp-popup-body">
          <section class="exp-tab-panel" role="tabpanel" id="panel-sim" aria-labelledby="tab-sim">
            <details class="exp-section" data-section-id="presets" open>
              <summary class="exp-section-summary">Presets</summary>
              <div class="exp-section-body exp-preset-grid">
                <button class="exp-btn" type="button" data-preset="default">Default</button>
                <button class="exp-btn" type="button" data-preset="chaotic">Chaotic</button>
              </div>
            </details>

            <details class="exp-section" data-section-id="dynamics" open>
              <summary class="exp-section-summary">Core Parameters</summary>
              <div class="exp-section-body">
                <label class="exp-field exp-slider-row">
                  <span
                    class="exp-field-label"
                    data-tip="Proportional gain controlling convergence speed."
                    >Gain</span
                  >
                  <input
                    type="range"
                    id="param-gain"
                    min="0"
                    max="5"
                    step="0.05"
                    value="1.2"
                    data-default="1.2"
                  />
                  <output class="exp-value" for="param-gain">1.20</output>
                </label>
              </div>
            </details>

            <details class="exp-section" data-section-id="solver">
              <summary class="exp-section-summary">Solver &amp; Bounds</summary>
              <div class="exp-section-body">
                <!-- Advanced controls collapsed by default -->
              </div>
            </details>
          </section>

          <section
            class="exp-tab-panel"
            role="tabpanel"
            id="panel-vis"
            aria-labelledby="tab-vis"
            hidden
          >
            <details class="exp-section" data-section-id="theme" open>
              <summary class="exp-section-summary">Color Theme</summary>
              <div class="exp-section-body">
                <div
                  class="theme-menu-inline"
                  id="theme-menu"
                  role="menu"
                  aria-label="Color theme"
                ></div>
              </div>
            </details>
          </section>

          <section
            class="exp-tab-panel"
            role="tabpanel"
            id="panel-tools"
            aria-labelledby="tab-tools"
            hidden
          >
            <!-- Brushes, initial conditions, import/export -->
          </section>

          <section
            class="exp-tab-panel"
            role="tabpanel"
            id="panel-about"
            aria-labelledby="tab-about"
            hidden
          >
            <!-- Concise description & keyboard shortcuts -->
          </section>
        </div>

        <div class="exp-popup-footer">
          <button class="exp-btn exp-btn-ghost" id="btn-reset-defaults" type="button">
            ↺ Defaults
          </button>
          <div class="exp-btn-group">
            <button class="exp-btn exp-btn-ghost" id="btn-copy-config" type="button">
              Copy JSON
            </button>
          </div>
        </div>

        <div class="exp-resize-handle exp-hide-mobile" data-resize="se" aria-hidden="true"></div>
      </div>
    </div>

    <script type="module" src="../../js/experiment-ui.js"></script>
    <script type="module" src="./js/main.js"></script>
  </body>
</html>
```

---

## 9. Reference CSS Starter (`Math/css/experiment-ui.css`)

When implementing `Math/css/experiment-ui.css`, include these core layout and responsive rules so every experiment gets consistent geometry, glassmorphism, docking, and mobile bottom-sheet behavior out of the box:

```css
*,
*::before,
*::after {
  box-sizing: border-box;
}

html,
body {
  margin: 0;
  height: 100%;
  overflow: hidden;
  background: var(--exp-bg);
  color: var(--exp-text);
  font: 400 13px / 1.45 var(--exp-font-sans);
  -webkit-font-smoothing: antialiased;
  overscroll-behavior: none;
  accent-color: var(--exp-accent);
}

/* ── Application Shell ── */
.exp-app {
  position: relative;
  display: grid;
  grid-template-columns: 1fr;
  width: 100vw;
  height: 100dvh;
  overflow: hidden;
}

.exp-app[data-dock='right'].is-settings-open {
  grid-template-columns: 1fr auto var(--exp-panel-width);
}

.exp-app[data-dock='left'].is-settings-open {
  grid-template-columns: var(--exp-panel-width) auto 1fr;
}

.exp-stage {
  position: relative;
  z-index: var(--exp-z-stage);
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

.exp-canvas {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
}

/* ── Floating Minimal HUD ── */
.exp-hud {
  position: fixed;
  inset: 12px 12px auto 12px;
  z-index: var(--exp-z-hud);
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--exp-gap-sm);
  pointer-events: none;
}

.exp-hud-group {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 8px;
  border-radius: var(--exp-radius-pill);
  border: 1px solid var(--exp-border);
  background: var(--exp-glass);
  backdrop-filter: var(--exp-blur);
  box-shadow: var(--exp-shadow);
  pointer-events: auto;
}

/* ── Centralized Settings Popup (Floating & Docked) ── */
.exp-settings-popup {
  position: fixed;
  top: 64px;
  right: 12px;
  z-index: var(--exp-z-popup);
  display: flex;
  flex-direction: column;
  width: var(--exp-panel-width);
  min-width: 280px;
  max-width: min(640px, calc(100vw - 24px));
  max-height: calc(100dvh - 80px);
  border-radius: var(--exp-radius-lg);
  border: 1px solid var(--exp-border-strong);
  background: var(--exp-glass-strong);
  backdrop-filter: var(--exp-blur);
  box-shadow: var(--exp-shadow);
  overflow: hidden;
}

.exp-settings-popup[hidden] {
  display: none;
}

.exp-app[data-dock='right'] .exp-settings-popup,
.exp-app[data-dock='left'] .exp-settings-popup {
  position: relative;
  inset: auto;
  width: 100%;
  height: 100dvh;
  max-height: 100dvh;
  border-radius: 0;
  border-top: 0;
  border-bottom: 0;
  box-shadow: none;
}

.exp-popup-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--exp-gap-sm);
  padding: 10px 12px;
  border-bottom: 1px solid var(--exp-border);
  cursor: grab;
  user-select: none;
}

.exp-tab-list {
  display: flex;
  gap: 4px;
  padding: 6px 10px;
  border-bottom: 1px solid var(--exp-border);
  overflow-x: auto;
  scrollbar-width: none;
}

.exp-tab {
  flex: 0 0 auto;
  padding: 6px 10px;
  border: 1px solid transparent;
  border-radius: var(--exp-radius-sm);
  background: transparent;
  color: var(--exp-text-muted);
  font: 600 12px / 1 var(--exp-font-sans);
  cursor: pointer;
}

.exp-tab[aria-selected='true'] {
  color: var(--exp-on-accent);
  background: var(--exp-accent);
}

.exp-popup-body {
  flex: 1 1 auto;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: var(--exp-gap-sm);
}

/* ── Collapsible Sections ── */
.exp-section {
  border: 1px solid var(--exp-border);
  border-radius: var(--exp-radius-md);
  background: color-mix(in oklab, var(--exp-surface-elevated) 55%, transparent);
}

.exp-section-summary {
  padding: 9px 12px;
  font-weight: 600;
  font-size: 12px;
  letter-spacing: 0.02em;
  cursor: pointer;
  list-style: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.exp-section-summary::after {
  content: '▸';
  transition: transform var(--exp-transition);
  color: var(--exp-text-muted);
}

.exp-section[open] > .exp-section-summary::after {
  transform: rotate(90deg);
}

.exp-section-body {
  padding: 0 12px 12px;
  display: flex;
  flex-direction: column;
  gap: var(--exp-gap-sm);
}

/* ── Resize Handles & Splitter ── */
.exp-resize-handle[data-resize='se'] {
  position: absolute;
  right: 0;
  bottom: 0;
  width: 16px;
  height: 16px;
  cursor: nwse-resize;
}

.exp-splitter {
  width: 6px;
  cursor: col-resize;
  background: transparent;
  transition: background var(--exp-transition);
}

.exp-splitter:hover,
.exp-splitter.is-dragging {
  background: color-mix(in oklab, var(--exp-accent) 45%, transparent);
}

/* ── Mobile Bottom Sheet (< 640px) ── */
.exp-only-mobile {
  display: none;
}

@media (max-width: 640px) {
  .exp-hide-mobile {
    display: none !important;
  }

  .exp-only-mobile {
    display: block;
  }

  .exp-app[data-dock] {
    grid-template-columns: 1fr !important;
  }

  .exp-settings-popup {
    position: fixed !important;
    inset: auto 0 0 0 !important;
    width: 100% !important;
    max-width: 100% !important;
    max-height: 78dvh !important;
    border-radius: 16px 16px 0 0 !important;
    border-left: 0;
    border-right: 0;
    border-bottom: 0;
    padding-bottom: env(safe-area-inset-bottom);
  }

  .exp-sheet-handle {
    width: 40px;
    height: 4px;
    margin: 8px auto 2px;
    border-radius: 999px;
    background: var(--exp-border-strong);
  }
}

@media (pointer: coarse) {
  .exp-hud-btn,
  .exp-tab,
  .exp-btn,
  .exp-section-summary {
    min-height: var(--exp-touch-min);
  }
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    transition-duration: 0.01ms !important;
    animation-duration: 0.01ms !important;
  }
}
```

---

## 10. Current Experiment Collection — Migration Inventory

Use this inventory to plan and track updates across all 13 experiments under `Math/experiments/`:

| Experiment           | Current UI Pattern                                                     | Control Load   | Key Migration Work                                                                                                                                                                              |
| -------------------- | ---------------------------------------------------------------------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dihedral`           | Fixed `<aside>` sidebar, `./styles.css`                                | ~15 controls   | Move sidebar into `.exp-settings-popup` (Simulation / Visuals / About tabs), connect `themes.css`, add mobile bottom sheet.                                                                     |
| `geometric-entropy`  | Heavy `<aside>`, 32 inputs, custom dark CSS                            | ~38 controls   | High priority: add search filter + tabs + collapsed `<details>` sections; replace fixed sidebar with floating/dockable popup; add `ResizeObserver` for 3D/sphere canvas.                        |
| `gravitic-portals`   | JS-rendered `#hud`, `cognotik:theme` + `tokens.css`                    | JS-built       | Align theme key/tokens with `mathx-theme` & `css/themes.css`; adopt `.exp-settings-btn` + `.exp-settings-popup` chrome.                                                                         |
| `gravity`            | JS-rendered `<aside>`, `styles/main.css`                               | JS-built       | Mount JS-generated controls inside `.exp-settings-popup` tabs/sections; support float/dock + mobile sheet.                                                                                      |
| `irrational_lattice` | Heavy `<aside>`, 25 inputs + 28 buttons, 2 CSS files                   | ~53 controls   | High priority: consolidate duplicate CSS (`styles.css` + `experiments-fractal_learning-index.css`), add search filter, group buttons into Presets/Tools tabs + collapsible sections.            |
| `layered_ca`         | Flat layout, no aside/tabs/details                                     | ~18 controls   | Wrap in full-viewport `.exp-app` shell, move controls into `.exp-settings-popup`, wire `themes.css` + touch painting.                                                                           |
| `magnet-lattice`     | `<aside id="sidebar">` with mode tabs + `⚙ Settings`                   | ~36 controls   | Already has good mental model (Draw/Simulate/Analyze); migrate sidebar into dockable `.exp-settings-popup` + compact HUD mode switcher.                                                         |
| `mesh`               | Bare `<div id="panel">` with inline widths                             | ~18 controls   | Full UI upgrade: remove inline styles, move Run/Geometry I/O/Optimizer controls into tabbed `.exp-settings-popup`, add `ResizeObserver` for WebGL canvas.                                       |
| `number-circuits`    | Custom non-aside layout, `styles.css`                                  | ~23 controls   | Adopt `.exp-app` full-viewport stage, centralize configuration into `.exp-settings-popup` with `<details>` groups, verify touch dragging.                                                       |
| `penrose-demo`       | `<aside>` sidebar, `styles.css`                                        | ~25 controls   | Move `<aside>` into floating/dockable `.exp-settings-popup` with Simulation/Visuals/About tabs and collapsible sections.                                                                        |
| `pentagon`           | `<aside>` with `<details>` + tabs, `style.css`                         | ~58 controls   | Already uses `<details>` + tabs; move `<aside>` into `.exp-settings-popup`, add filter bar, replace top `<header>` with compact `.exp-hud`, connect `themes.css`.                               |
| `pid-ca`             | Long tagline `<header>` + JS `<aside>`, `./styles.css`                 | Heavy JS-built | Move verbose tagline into _About_ tab; render JS control schema into `.exp-settings-popup` tabs & `<details>`; keep `embed.js` lightweight.                                                     |
| `slingshot-field`    | Full-window canvas + multiple floating `.panel` divs, `css/themes.css` | ~49 controls   | Closest to target aesthetic; consolidate scattered floating `.panel` divs into the single `.exp-settings-popup` (keeping live plot/readout as opt-in `.exp-panel`), add docking + mobile sheet. |

---

## 11. Step-by-Step Upgrade Playbook (Per Experiment)

When updating an experiment to conform to this standard, follow these steps in order:

1. **Audit Existing Controls & IDs**
   - List every `<input>`, `<select>`, `<button>`, and live readout currently wired in JS.
   - Preserve existing element `id`s (and any `data-*` selectors used by `e2e/` Playwright demo scripts) whenever possible to avoid breaking tests or demos.
2. **Adopt the Shared Shell & Stylesheets**
   - Link `../../css/themes.css`, `../../css/experiment-ui.css`, and `../../js/theme.js` in `<head>`.
   - Replace page-level `<header>` taglines and fixed `<aside>` layouts with `.exp-app` → `.exp-stage` + `.exp-hud` + `.exp-settings-popup`.
   - Strip redundant reset, panel, button, and input chrome from local `./styles.css`, keeping only experiment-specific rules.
3. **Partition Controls into HUD, Tabs, and Collapsible Sections**
   - Keep only Play/Pause, Step, Reset, optional Quick Preset, compact Telemetry, and the single `⚙ Settings` button in `.exp-hud`.
   - Organize all other controls into 3–5 `.exp-tab-panel`s and `<details class="exp-section">` groups (1–2 open by default per tab).
   - Add `.exp-settings-search` if the experiment has 20+ controls.
   - Move introductory prose and keyboard shortcuts into the **About** tab.
4. **Wire Windowing, Docking & Canvas Reflow**
   - Initialize `experiment-ui.js` with the experiment's slug (`data-experiment="<slug>"`).
   - Attach a `ResizeObserver` to `.exp-stage` so `<canvas>` resizes cleanly on window resize, panel dock/undock, and splitter drag.
   - Listen for `document.addEventListener('themechange', ...)` to update canvas background/foreground colors from computed CSS variables (`getComputedStyle(document.documentElement).getPropertyValue('--color-canvas')`).
5. **Verify Mobile & Touch**
   - Ensure `.exp-canvas` has `touch-action: none` and uses Pointer Events.
   - Test at `390×844` (portrait) and `844×390` (landscape): verify the bottom sheet opens/closes cleanly, no horizontal overflow occurs, and all touch targets are `>= 44px`.
6. **Run Validation & E2E Checks**
   - Run `Math/validate.sh` (or the experiment's local `validate.sh`) to verify HTMLHint, Stylelint, ESLint, and Prettier compliance.
   - Update or re-run any `e2e/` Playwright tests so automated demos open `#btn-settings` before interacting with moved controls.

---

## 12. Definition of Done (Per-Experiment Checklist)

Before marking an experiment upgrade complete, verify every item:

- [ ] **Canvas-First Load:** On desktop (`1440×900`), the canvas occupies `>= 90%` of the viewport on initial load with zero page scrollbars.
- [ ] **Single Settings Entry Point:** All configuration is reachable from one `.exp-settings-btn` toggling `.exp-settings-popup`.
- [ ] **Live Non-Modal Tuning:** Adjusting sliders inside Settings updates the visible canvas in real time without an opaque backdrop blocking the view.
- [ ] **Manageable Hierarchy:** Controls are organized into 3–5 ARIA-compliant tabs and native `<details class="exp-section">` groups (at most 1–2 open by default per tab); search filter included if `>= 20` controls.
- [ ] **Resizable & Dockable:** Floating popup can be dragged and resized (clamped to viewport); Dock button switches cleanly to a resizable split-pane with smooth canvas reflow; layout persists in `localStorage`.
- [ ] **Standardized CSS & Themes:** Uses `.exp-*` classes, `--exp-*` tokens, and `Math/css/themes.css`; looks crisp in `dark`, `light`, `paper`, and `highContrast` themes.
- [ ] **Mobile Ready:** Tested at `390×844`; popup renders as a bottom sheet with safe-area padding, `>= 44px` touch targets, `100dvh` height, and working touch interaction on the canvas.
- [ ] **Accessible & Linted:** Keyboard navigation works (`Escape` closes popup, arrow keys switch tabs, `Space` toggles play/pause); passes HTMLHint, Stylelint, and ESLint with zero errors.
