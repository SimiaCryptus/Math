/* ============================================================
   js/cognotik-ring.js
   Shared Cognotik Web Ring widget & ring metadata.
   Canonical closed loop: Games → Math → Tools → Essays → Games
   ============================================================ */
(() => {
  const SITES = Object.freeze([
    Object.freeze({
      id: 'games',
      name: 'Cognotik Games',
      shortName: 'Games',
      glyph: '⚄',
      url: 'https://games.cognotik.com/',
      host: 'games.cognotik.com',
      tagline: 'Interactive 3D Browser Arcade',
      accent: '#00e5ff',
    }),
    Object.freeze({
      id: 'math',
      name: 'Mathematical Explorations',
      shortName: 'Math',
      glyph: '∑',
      url: 'https://math.cognotik.com/',
      host: 'math.cognotik.com',
      tagline: 'Living 3D Research Pinboard',
      accent: '#a78bfa',
    }),
    Object.freeze({
      id: 'tools',
      name: 'Cognotik Tools',
      shortName: 'Tools',
      glyph: '⬡',
      url: 'https://tools.cognotik.com/',
      host: 'tools.cognotik.com',
      tagline: 'Local-First 3D Workbench',
      accent: '#38bdf8',
    }),
    Object.freeze({
      id: 'essays',
      name: 'Cognotik Essays',
      shortName: 'Essays',
      glyph: '§',
      url: 'https://essays.cognotik.com/',
      host: 'essays.cognotik.com',
      tagline: '3D Library & Idea Constellation',
      accent: '#f59e0b',
    }),
  ]);

  function esc(str) {
    return String(str ?? '').replace(
      /[&<>"']/g,
      (ch) =>
        ({
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;',
        })[ch]
    );
  }

  function detectCurrentId(explicitId) {
    if (explicitId && SITES.some((s) => s.id === explicitId)) return explicitId;
    const host = (window.location.hostname || '').toLowerCase();
    for (const site of SITES) {
      if (host === site.host || host.startsWith(site.id + '.')) return site.id;
    }
    return SITES[0].id;
  }

  function getNeighbors(currentId) {
    const idx = Math.max(
      0,
      SITES.findIndex((s) => s.id === currentId)
    );
    const prev = SITES[(idx - 1 + SITES.length) % SITES.length];
    const next = SITES[(idx + 1) % SITES.length];
    const current = SITES[idx];
    return { idx, current, prev, next };
  }

  function pickRandomSibling(currentId) {
    const others = SITES.filter((s) => s.id !== currentId);
    return others[Math.floor(Math.random() * others.length)] || SITES[0];
  }

  function mountNavRing(container) {
    const currentId = detectCurrentId(container.dataset.ringCurrent);
    const align = container.dataset.ringAlign === 'left' ? 'left' : 'right';
    const { prev, next } = getNeighbors(currentId);
    const panelId = 'cognotik-ring-panel-' + Math.random().toString(36).slice(2, 7);

    container.classList.add('cognotik-ring');
    container.innerHTML = `
      <div class="cognotik-ring-pill" role="group" aria-label="Cognotik Web Ring">
        <a
          class="cognotik-ring-step"
          href="${esc(prev.url)}"
          aria-label="Previous in Cognotik Ring: ${esc(prev.name)}"
          title="Previous in Cognotik Ring: ${esc(prev.name)}"
        >‹</a>
        <button
          type="button"
          class="cognotik-ring-toggle"
          aria-haspopup="true"
          aria-expanded="false"
          aria-controls="${esc(panelId)}"
          title="Cognotik Web Ring (4 connected sites)"
        >
          <span class="cognotik-ring-mark" aria-hidden="true">◎</span>
          <span class="cognotik-ring-label">Ring</span>
          <span class="cognotik-ring-caret" aria-hidden="true">▾</span>
        </button>
        <a
          class="cognotik-ring-step"
          href="${esc(next.url)}"
          aria-label="Next in Cognotik Ring: ${esc(next.name)}"
          title="Next in Cognotik Ring: ${esc(next.name)}"
        >›</a>
      </div>
      <div
        class="cognotik-ring-panel"
        id="${esc(panelId)}"
        data-align="${esc(align)}"
        role="dialog"
        aria-label="Cognotik Web Ring"
        hidden
      >
        <div class="cognotik-ring-head">
          <p class="cognotik-ring-title">Cognotik Web Ring</p>
          <p class="cognotik-ring-sub">Four interconnected browser spaces — play, compute, build, and read.</p>
        </div>
        <div class="cognotik-ring-list">
          ${SITES.map((site) => {
            const isCurrent = site.id === currentId;
            return `<a
              class="cognotik-ring-item${isCurrent ? ' is-current' : ''}"
              style="--ring-accent: ${esc(site.accent)}"
              href="${esc(site.url)}"
              ${isCurrent ? 'aria-current="page"' : ''}
            >
              <span class="cognotik-ring-item-left">
                <span class="cognotik-ring-glyph" aria-hidden="true">${esc(site.glyph)}</span>
                <span class="cognotik-ring-item-text">
                  <span class="cognotik-ring-item-name">${esc(site.name)}</span>
                  <span class="cognotik-ring-item-meta">${esc(site.tagline)}</span>
                </span>
              </span>
              ${
                isCurrent
                  ? '<span class="cognotik-ring-badge">Here</span>'
                  : '<span class="cognotik-ring-ext" aria-hidden="true">↗</span>'
              }
            </a>`;
          }).join('')}
        </div>
        <div class="cognotik-ring-actions">
          <a class="cognotik-ring-act" href="${esc(prev.url)}" title="${esc(prev.name)}">← ${esc(prev.shortName)}</a>
          <button type="button" class="cognotik-ring-act" data-ring-random title="Jump to a random sibling site">✦ Random</button>
          <a class="cognotik-ring-act" href="${esc(next.url)}" title="${esc(next.name)}">${esc(next.shortName)} →</a>
        </div>
      </div>
    `;

    const toggle = container.querySelector('.cognotik-ring-toggle');
    const panel = container.querySelector('.cognotik-ring-panel');
    const randomBtn = container.querySelector('[data-ring-random]');

    function setOpen(open, refocus) {
      if (!toggle || !panel) return;
      panel.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      if (!open && refocus) toggle.focus();
    }

    toggle?.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const willOpen = Boolean(panel?.hidden);
      if (willOpen) {
        // Close any other open popouts in the top bar
        document.querySelectorAll('.nav-popout-panel:not([hidden])').forEach((other) => {
          other.hidden = true;
        });
        document
          .querySelectorAll('.nav-popout-toggle[aria-expanded="true"]')
          .forEach((btn) => btn.setAttribute('aria-expanded', 'false'));
      }
      setOpen(willOpen, false);
    });

    randomBtn?.addEventListener('click', () => {
      const target = pickRandomSibling(currentId);
      window.location.href = target.url;
    });

    document.addEventListener('click', (ev) => {
      if (panel && !panel.hidden && !container.contains(ev.target)) {
        setOpen(false, false);
      }
    });

    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && panel && !panel.hidden) {
        ev.stopPropagation();
        setOpen(false, true);
      }
    });
  }

  function mountFooterRing(container) {
    const currentId = detectCurrentId(container.dataset.ringCurrent);
    const { prev, next } = getNeighbors(currentId);
    container.classList.add('cognotik-ring-footer');
    container.setAttribute('aria-label', 'Cognotik Web Ring');
    container.innerHTML = `
      <a class="cognotik-ring-footer-nav" href="${esc(prev.url)}" title="Previous: ${esc(prev.name)}">← ${esc(prev.shortName)}</a>
      <span class="cognotik-ring-footer-label" aria-hidden="true">◎ Ring</span>
      <span class="cognotik-ring-footer-nodes">
        ${SITES.map((site) => {
          const isCurrent = site.id === currentId;
          return `<a
            class="cognotik-ring-footer-link${isCurrent ? ' is-current' : ''}"
            href="${esc(site.url)}"
            ${isCurrent ? 'aria-current="page"' : ''}
          ><span aria-hidden="true">${esc(site.glyph)}</span> ${esc(site.shortName)}</a>`;
        }).join('')}
      </span>
      <a class="cognotik-ring-footer-nav" href="${esc(next.url)}" title="Next: ${esc(next.name)}">${esc(next.shortName)} →</a>
    `;
  }

  function init() {
    document.querySelectorAll('[data-cognotik-ring]').forEach((el) => {
      if (el.dataset.ringMounted === 'true') return;
      el.dataset.ringMounted = 'true';
      const mode = el.dataset.cognotikRing || 'nav';
      if (mode === 'footer') {
        mountFooterRing(el);
      } else {
        mountNavRing(el);
      }
    });
  }

  window.CognotikRing = Object.freeze({
    SITES,
    getNeighbors,
    pickRandomSibling,
    init,
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
