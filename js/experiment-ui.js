/* ==========================================================================
   Math/js/experiment-ui.js — Standardized UI controller for Math experiments.
   Handles centralized Settings popup, tabs, collapsible sections, search
   filtering, floating drag/resize, docking split-pane, mobile bottom-sheet
   snapping, tooltips, slider double-click reset, and localStorage state.
   ========================================================================== */

const MOBILE_QUERY = '(max-width: 640px)';

function isTypingTarget(el) {
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function loadState(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveState(key, state) {
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {
    /* private mode or quota exceeded */
  }
}

export function initExperimentUI(options = {}) {
  const app = options.root || document.querySelector('.exp-app');
  if (!app) return null;
  if (app._expUI) return app._expUI;

  const slug = options.slug || app.dataset.experiment || location.pathname.replace(/\W+/g, '-');
  const storageKey = `exp:${slug}:ui`;
  const state = Object.assign(
    {
      open: false,
      dock: app.dataset.dock || 'float',
      width: 360,
      height: 580,
      x: null,
      y: null,
      activeTab: null,
      sections: {},
    },
    loadState(storageKey)
  );

  const popup = app.querySelector('.exp-settings-popup');
  const settingsBtn = app.querySelector('.exp-settings-btn');
  const closeBtn = popup ? popup.querySelector('.exp-close-btn') : null;
  const dockBtn = popup ? popup.querySelector('.exp-dock-btn') : null;
  const dragHandle = popup ? popup.querySelector('.exp-popup-header') : null;
  const resizeHandle = popup ? popup.querySelector('.exp-resize-handle') : null;
  const sheetHandle = popup ? popup.querySelector('.exp-sheet-handle') : null;
  const splitter = app.querySelector('.exp-splitter');
  const filterInput = popup ? popup.querySelector('.exp-settings-search input') : null;

  const tabs = popup ? [...popup.querySelectorAll('[role="tab"]')] : [];
  const tabPanels = popup ? [...popup.querySelectorAll('[role="tabpanel"]')] : [];
  const sections = popup ? [...popup.querySelectorAll('details.exp-section')] : [];
  const mobileMQ = window.matchMedia ? window.matchMedia(MOBILE_QUERY) : null;

  const isMobile = () => Boolean(mobileMQ && mobileMQ.matches);

  function persist() {
    saveState(storageKey, state);
  }

  // ── Geometry & Viewport Clamping ────────────────────────────────────────

  function clampFloatingPosition() {
    if (!popup || state.dock !== 'float' || isMobile()) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = clamp(state.width || 360, 280, Math.min(640, vw - 24));
    const h = clamp(state.height || 580, 240, vh - 72);
    popup.style.width = `${w}px`;
    popup.style.height = `${h}px`;

    if (state.x !== null && state.y !== null) {
      const x = clamp(state.x, 12 - w + 80, vw - 80);
      const y = clamp(state.y, 12, vh - 56);
      state.x = x;
      state.y = y;
      popup.style.left = `${x}px`;
      popup.style.top = `${y}px`;
      popup.style.right = 'auto';
    } else {
      popup.style.left = '';
      popup.style.top = '';
      popup.style.right = '';
    }
  }

  function applyDock() {
    const dock = isMobile() ? 'float' : state.dock;
    app.dataset.dock = dock;
    const docked = dock === 'right' || dock === 'left';
    const open = Boolean(state.open);
    app.classList.toggle('is-settings-open', open);

    if (docked) {
      const maxW = Math.min(560, Math.floor(window.innerWidth * 0.5));
      const w = clamp(state.width || 360, 280, Math.max(280, maxW));
      app.style.setProperty('--exp-panel-width', `${w}px`);
    } else {
      app.style.removeProperty('--exp-panel-width');
      clampFloatingPosition();
    }

    if (splitter) {
      splitter.hidden = !(docked && open && !isMobile());
    }
    if (dockBtn) {
      dockBtn.setAttribute('aria-pressed', String(docked));
      dockBtn.title = docked ? 'Undock to floating window' : 'Dock to right side';
      dockBtn.textContent = docked ? '❐' : '◧';
    }
  }

  function setOpen(nextOpen) {
    state.open = Boolean(nextOpen);
    if (popup) popup.hidden = !state.open;
    if (settingsBtn) settingsBtn.setAttribute('aria-expanded', String(state.open));
    applyDock();
    persist();
    app.dispatchEvent(
      new CustomEvent('exp:settings-toggle', { detail: { open: state.open, dock: state.dock } })
    );
  }

  function toggleOpen() {
    setOpen(!state.open);
  }

  function toggleDock() {
    if (isMobile()) return;
    state.dock = state.dock === 'float' ? 'right' : 'float';
    applyDock();
    persist();
  }

  // ── Tabs ────────────────────────────────────────────────────────────────

  function selectTab(tabId, { focus = false } = {}) {
    if (!tabs.length) return;
    const target = tabs.find((t) => t.id === tabId) || tabs[0];
    state.activeTab = target.id;
    for (const t of tabs) {
      const active = t === target;
      t.setAttribute('aria-selected', String(active));
      t.tabIndex = active ? 0 : -1;
    }
    for (const p of tabPanels) {
      p.hidden = p.id !== target.getAttribute('aria-controls');
    }
    if (focus) target.focus();
    persist();
  }

  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => selectTab(tab.id));
    tab.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        selectTab(tabs[(idx + 1) % tabs.length].id, { focus: true });
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        selectTab(tabs[(idx - 1 + tabs.length) % tabs.length].id, { focus: true });
      } else if (e.key === 'Home') {
        e.preventDefault();
        selectTab(tabs[0].id, { focus: true });
      } else if (e.key === 'End') {
        e.preventDefault();
        selectTab(tabs[tabs.length - 1].id, { focus: true });
      }
    });
  });

  // ── Collapsible Sections Persistence ────────────────────────────────────

  sections.forEach((sec) => {
    const id = sec.dataset.sectionId;
    if (id && Object.prototype.hasOwnProperty.call(state.sections, id)) {
      sec.open = Boolean(state.sections[id]);
    }
    sec.addEventListener('toggle', () => {
      if (!id) return;
      state.sections[id] = sec.open;
      persist();
    });
  });

  // ── Search / Filter ─────────────────────────────────────────────────────

  if (filterInput && popup) {
    filterInput.addEventListener('input', () => {
      const q = filterInput.value.trim().toLowerCase();
      if (!q) {
        popup.querySelectorAll('[data-filter-hidden]').forEach((el) => {
          el.hidden = false;
          delete el.dataset.filterHidden;
        });
        selectTab(state.activeTab);
        return;
      }

      // Show all tab panels during search so any matching setting is discoverable
      for (const panel of tabPanels) {
        let panelMatches = false;
        const panelSections = panel.querySelectorAll('details.exp-section');
        for (const sec of panelSections) {
          const items = sec.querySelectorAll('.exp-field, .exp-btn, .exp-note');
          let secMatches = sec.querySelector('summary')?.textContent.toLowerCase().includes(q);
          for (const item of items) {
            const hit = item.textContent.toLowerCase().includes(q);
            if (hit) secMatches = true;
            item.hidden = !hit && !secMatches;
            if (item.hidden) item.dataset.filterHidden = '1';
          }
          sec.hidden = !secMatches;
          if (sec.hidden) sec.dataset.filterHidden = '1';
          else {
            sec.open = true;
            panelMatches = true;
          }
        }
        panel.hidden = !panelMatches;
        if (panel.hidden) panel.dataset.filterHidden = '1';
      }
    });
  }

  // ── Floating Drag-to-Move ───────────────────────────────────────────────

  if (dragHandle && popup) {
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let origX = 0;
    let origY = 0;

    dragHandle.addEventListener('pointerdown', (e) => {
      if (state.dock !== 'float' || isMobile()) return;
      if (e.target.closest('button')) return;
      const rect = popup.getBoundingClientRect();
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      origX = rect.left;
      origY = rect.top;
      popup.classList.add('is-dragging');
      try {
        dragHandle.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
    });

    dragHandle.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      state.x = origX + (e.clientX - startX);
      state.y = origY + (e.clientY - startY);
      clampFloatingPosition();
    });

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      popup.classList.remove('is-dragging');
      persist();
    };
    dragHandle.addEventListener('pointerup', endDrag);
    dragHandle.addEventListener('pointercancel', endDrag);
  }

  // ── Floating Corner Resize ──────────────────────────────────────────────

  if (resizeHandle && popup) {
    let resizing = false;
    let startX = 0;
    let startY = 0;
    let origW = 0;
    let origH = 0;

    resizeHandle.addEventListener('pointerdown', (e) => {
      if (state.dock !== 'float' || isMobile()) return;
      const rect = popup.getBoundingClientRect();
      resizing = true;
      startX = e.clientX;
      startY = e.clientY;
      origW = rect.width;
      origH = rect.height;
      state.x = rect.left;
      state.y = rect.top;
      try {
        resizeHandle.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      e.preventDefault();
    });

    resizeHandle.addEventListener('pointermove', (e) => {
      if (!resizing) return;
      state.width = origW + (e.clientX - startX);
      state.height = origH + (e.clientY - startY);
      clampFloatingPosition();
    });

    const endResize = () => {
      if (!resizing) return;
      resizing = false;
      persist();
    };
    resizeHandle.addEventListener('pointerup', endResize);
    resizeHandle.addEventListener('pointercancel', endResize);
  }

  // ── Docked Splitter Resize ──────────────────────────────────────────────

  if (splitter) {
    let splitting = false;
    splitter.addEventListener('pointerdown', (e) => {
      if (isMobile() || state.dock === 'float') return;
      splitting = true;
      splitter.classList.add('is-dragging');
      try {
        splitter.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      e.preventDefault();
    });

    splitter.addEventListener('pointermove', (e) => {
      if (!splitting) return;
      const raw = state.dock === 'left' ? e.clientX : window.innerWidth - e.clientX;
      const maxW = Math.min(560, Math.floor(window.innerWidth * 0.5));
      state.width = clamp(raw, 280, Math.max(280, maxW));
      app.style.setProperty('--exp-panel-width', `${state.width}px`);
    });

    const endSplit = () => {
      if (!splitting) return;
      splitting = false;
      splitter.classList.remove('is-dragging');
      persist();
    };
    splitter.addEventListener('pointerup', endSplit);
    splitter.addEventListener('pointercancel', endSplit);
  }

  // ── Mobile Bottom-Sheet Snap Handle ─────────────────────────────────────

  if (sheetHandle && popup) {
    sheetHandle.addEventListener('click', () => {
      const cur = popup.dataset.sheetSnap || 'default';
      if (cur === 'half') popup.dataset.sheetSnap = 'full';
      else if (cur === 'full') popup.dataset.sheetSnap = 'half';
      else popup.dataset.sheetSnap = 'half';
    });
  }

  // ── Double-click Slider Reset (`data-default`) ──────────────────────────

  if (popup) {
    popup.addEventListener('dblclick', (e) => {
      const row = e.target.closest('.exp-slider-row');
      if (!row) return;
      const inp = row.querySelector('input[type="range"][data-default]');
      if (!inp) return;
      inp.value = inp.dataset.default;
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      inp.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }

  // ── Tooltips (`[data-tip]`) ─────────────────────────────────────────────

  let tipEl = null;
  function showTip(target) {
    const text = target?.dataset?.tip;
    if (!text) return;
    if (!tipEl) {
      tipEl = document.createElement('div');
      tipEl.className = 'exp-tooltip';
      tipEl.role = 'tooltip';
      document.body.appendChild(tipEl);
    }
    tipEl.textContent = text;
    tipEl.hidden = false;
    const r = target.getBoundingClientRect();
    const tw = tipEl.offsetWidth;
    const th = tipEl.offsetHeight;
    const left = clamp(r.left, 10, window.innerWidth - tw - 10);
    const top = r.top > th + 12 ? r.top - th - 8 : r.bottom + 8;
    tipEl.style.left = `${left}px`;
    tipEl.style.top = `${top}px`;
  }

  function hideTip() {
    if (tipEl) tipEl.hidden = true;
  }

  app.addEventListener(
    'pointerenter',
    (e) => {
      const t = e.target.closest?.('[data-tip]');
      if (t) showTip(t);
    },
    true
  );
  app.addEventListener(
    'pointerleave',
    (e) => {
      if (e.target.closest?.('[data-tip]')) hideTip();
    },
    true
  );

  // ── Toast Helper ────────────────────────────────────────────────────────

  let toastEl = null;
  let toastTimer = null;
  function toast(message, durationMs = 2000) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'exp-toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      if (toastEl) toastEl.hidden = true;
    }, durationMs);
  }

  // ── Buttons & Keyboard Shortcuts ────────────────────────────────────────

  if (settingsBtn) settingsBtn.addEventListener('click', toggleOpen);
  if (closeBtn) closeBtn.addEventListener('click', () => setOpen(false));
  if (dockBtn) dockBtn.addEventListener('click', toggleDock);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.open) {
      setOpen(false);
      if (settingsBtn) settingsBtn.focus();
      return;
    }
    if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === ',' || e.key.toLowerCase() === 's') {
      e.preventDefault();
      toggleOpen();
    }
  });

  window.addEventListener('resize', () => applyDock());
  if (mobileMQ && typeof mobileMQ.addEventListener === 'function') {
    mobileMQ.addEventListener('change', () => applyDock());
  }

  // ── Initial State ───────────────────────────────────────────────────────

  selectTab(state.activeTab);
  setOpen(state.open);

  const api = {
    open: () => setOpen(true),
    close: () => setOpen(false),
    toggle: toggleOpen,
    setDock: (mode) => {
      state.dock = mode;
      applyDock();
      persist();
    },
    selectTab,
    toast,
  };
  app._expUI = api;
  window.ExperimentUI = api;
  return api;
}

if (typeof document !== 'undefined') {
  const boot = () => initExperimentUI();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
}
