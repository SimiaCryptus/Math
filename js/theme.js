/* ─────────────────────────────────────────────────────────────
   theme.js — persists the active theme (css/themes.css), exposes
   it via [data-theme] on <html>, and populates either the visual
   swatch picker (#themeMenu) or legacy <select id="themeSelect">.

   Loaded synchronously in <head> so the attribute is present
   before first paint (no flash of the wrong palette).
   ───────────────────────────────────────────────────────────── */

(() => {
  'use strict';

  const KEY = 'mathx-theme';
  const DEFAULT = 'dark';

  const THEMES = [
    { id: 'auto', name: 'System', note: 'Follow OS', isAuto: true },
    { id: 'dark', name: 'Dark', note: 'Default' },
    { id: 'midnight', name: 'Midnight', note: 'Deep OLED' },
    { id: 'dim', name: 'Dim', note: 'Soft slate' },
    { id: 'ocean', name: 'Ocean', note: 'Teal abyss' },
    { id: 'dusk', name: 'Dusk', note: 'Plum twilight' },
    { id: 'cyberpunk', name: 'Cyberpunk', note: 'Neon magenta' },
    { id: 'jungle', name: 'Jungle', note: 'Emerald night' },
    { id: 'sunset', name: 'Sunset', note: 'Warm amber' },
    { id: 'highContrast', name: 'High contrast', note: 'Max legibility' },
    { id: 'light', name: 'Light', note: 'Crisp studio' },
    { id: 'paper', name: 'Paper', note: 'Warm editorial' },
    { id: 'tiedye', name: 'Tie-dye', note: 'Vibrant pastel' },
    { id: 'candy', name: 'Candy', note: 'Mint & rose' },
  ];

  const LIGHT = new Set(['light', 'paper', 'tiedye', 'candy']);
  const VALID = new Set(THEMES.map((t) => t.id));

  const root = document.documentElement;
  const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;

  function read() {
    try {
      const v = localStorage.getItem(KEY);
      return VALID.has(v) ? v : DEFAULT;
    } catch {
      return DEFAULT;
    }
  }

  function save(v) {
    try {
      localStorage.setItem(KEY, v);
    } catch {
      /* private mode — session-only theming */
    }
  }

  function isLight(theme) {
    if (theme === 'auto') return Boolean(mq && mq.matches);
    return LIGHT.has(theme);
  }

  function syncMetaColor() {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) return;
    const c = getComputedStyle(root).getPropertyValue('--color-canvas').trim();
    if (c) meta.setAttribute('content', c);
  }

  function syncPickerUi(theme) {
    const sel = document.getElementById('themeSelect');
    if (sel) sel.value = theme;

    const menu = document.getElementById('theme-menu') || document.getElementById('themeMenu');
    if (menu) {
      menu.querySelectorAll('.theme-option').forEach((btn) => {
        btn.setAttribute('aria-checked', String(btn.dataset.themeChoice === theme));
      });
    }
  }

  function apply(theme) {
    if (theme === 'auto') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', theme);

    const light = isLight(theme);
    root.classList.toggle('theme-light', light);
    root.dataset.themeScheme = light ? 'light' : 'dark';
    root.dataset.themeChoice = theme;
    root.style.colorScheme = light ? 'light' : 'dark';

    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(syncMetaColor);
    else syncMetaColor();

    syncPickerUi(theme);
    document.dispatchEvent(new CustomEvent('themechange', { detail: { theme, light } }));
  }

  let current = read();
  apply(current);

  if (mq && typeof mq.addEventListener === 'function') {
    mq.addEventListener('change', () => {
      if (current === 'auto') apply('auto');
    });
  }

  function buildSwatchMenu(menu) {
    if (!menu || menu.dataset.built === '1') return;
    menu.dataset.built = '1';

    const title = document.createElement('p');
    title.className = 'theme-menu-title';
    title.textContent = 'Colour Theme';
    menu.appendChild(title);

    for (const t of THEMES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `theme-option${t.isAuto ? ' is-auto' : ''}`;
      btn.setAttribute('role', 'menuitemradio');
      btn.setAttribute('aria-checked', String(t.id === current));
      btn.dataset.themeChoice = t.id;
      if (!t.isAuto) btn.setAttribute('data-theme', t.id);

      btn.innerHTML = `
        <span class="theme-option-head">
          <span class="theme-option-name">${t.name}</span>
          <span class="theme-option-note">${t.note}</span>
        </span>
        <span class="theme-swatches" aria-hidden="true">
          <span class="theme-dot theme-dot-1"></span>
          <span class="theme-dot theme-dot-2"></span>
          <span class="theme-dot theme-dot-3"></span>
          <span class="theme-dot theme-dot-4"></span>
          <span class="theme-dot theme-dot-5"></span>
        </span>
      `;

      btn.addEventListener('click', () => {
        current = t.id;
        save(current);
        apply(current);
      });

      menu.appendChild(btn);
    }
  }

  function wire() {
    const select = document.getElementById('themeSelect');
    if (select) {
      select.value = current;
      select.addEventListener('change', () => {
        current = VALID.has(select.value) ? select.value : DEFAULT;
        save(current);
        apply(current);
      });
    }

    const menu = document.getElementById('theme-menu') || document.getElementById('themeMenu');
    if (menu) buildSwatchMenu(menu);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', wire, { once: true });
  } else {
    wire();
  }

  window.setTheme = (t) => {
    if (!VALID.has(t)) return false;
    current = t;
    save(t);
    apply(t);
    return true;
  };
})();
