/* ============================================================
   js/companion-page.js
   Progressive enhancement for build-time generated standalone
   project landing pages (companion/<id>/index.html).
   Wires Overview / Paper Draft / Demo Series tabs, ?tab= deep-linking,
   Share strip actions, MathJax/Mermaid typesetting, and
   back-to-top scrolling using the shared js/project-view.js.
   ============================================================ */

import {
  handleShareAction,
  injectNativeShareButton,
  typesetElement,
  wireTablistKeys,
} from './project-view.js';

function boot() {
  const shareEl = document.getElementById('projectShare');
  const tabsEl = document.getElementById('projectTabs');
  const panels = Array.from(document.querySelectorAll('.project-panel[data-panel]'));
  const toTop = document.getElementById('backToTop');

  // Share strip: inject native share button when supported and wire copy/share clicks.
  if (shareEl) {
    injectNativeShareButton(shareEl);
    shareEl.addEventListener('click', (ev) => {
      const btn = ev.target.closest('button[data-share]');
      if (!btn) return;
      const baseUrl = shareEl.dataset.shareUrl || window.location.href;
      const activeTab = new URLSearchParams(window.location.search).get('tab');
      const hasTab =
        activeTab && activeTab !== 'overview' && panels.some((p) => p.dataset.panel === activeTab);
      const url =
        hasTab && !baseUrl.includes(`tab=${encodeURIComponent(activeTab)}`)
          ? `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}tab=${encodeURIComponent(activeTab)}`
          : baseUrl;
      handleShareAction(btn, {
        title: shareEl.dataset.shareTitle || document.title,
        subtitle: shareEl.dataset.shareSubtitle || '',
        url,
      });
    });
  }

  // Tabbed Overview / Paper Draft switching.
  function activateTab(key, { push = false } = {}) {
    const hasRequested = panels.some((p) => p.dataset.panel === key);
    const active = hasRequested ? key : 'overview';

    if (tabsEl) {
      for (const btn of tabsEl.querySelectorAll('.modal-tab')) {
        btn.setAttribute('aria-selected', String(btn.dataset.tab === active));
      }
    }

    let activePanel = null;
    for (const panel of panels) {
      const show = panel.dataset.panel === active;
      panel.hidden = !show;
      if (show) activePanel = panel;
    }

    const params = new URLSearchParams(window.location.search);
    if (active && active !== 'overview') params.set('tab', active);
    else params.delete('tab');
    const qs = params.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
    if (nextUrl !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
      if (push) history.pushState({ tab: active }, '', nextUrl);
      else history.replaceState({ tab: active }, '', nextUrl);
    }

    if (activePanel) typesetElement(activePanel);
  }

  if (tabsEl && panels.length > 1) {
    tabsEl.addEventListener('click', (ev) => {
      const btn = ev.target.closest('.modal-tab');
      if (!btn) return;
      activateTab(btn.dataset.tab, { push: true });
    });
    wireTablistKeys(tabsEl);

    window.addEventListener('popstate', () => {
      const wanted = new URLSearchParams(window.location.search).get('tab');
      activateTab(wanted || 'overview', { push: false });
    });
  }

  // Apply initial tab from URL (?tab=paper / ?tab=demo) and typeset active panel.
  const initialTab = new URLSearchParams(window.location.search).get('tab');
  if (panels.length) {
    activateTab(initialTab || 'overview', { push: false });
    // If MathJax loads asynchronously after DOMContentLoaded, typeset once ready.
    const mjScript = document.getElementById('MathJax-script');
    if (mjScript) {
      mjScript.addEventListener('load', () => {
        const visible = panels.find((p) => !p.hidden);
        if (visible) typesetElement(visible);
      });
    }
  }

  // Top-nav Settings & About popouts.
  const popoutPairs = [
    ['settings-toggle', 'settings-menu'],
    ['about-toggle', 'about-menu'],
  ]
    .map(([btnId, menuId]) => [document.getElementById(btnId), document.getElementById(menuId)])
    .filter(([btn, menu]) => btn && menu);

  const closePopouts = (refocusBtn = null) => {
    for (const [btn, menu] of popoutPairs) {
      menu.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
    }
    if (refocusBtn instanceof HTMLElement) refocusBtn.focus();
  };

  for (const [btn, menu] of popoutPairs) {
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const willOpen = menu.hidden;
      closePopouts();
      if (willOpen) {
        menu.hidden = false;
        btn.setAttribute('aria-expanded', 'true');
      }
    });
  }

  document.addEventListener('click', (ev) => {
    const target = ev.target;
    if (!(target instanceof Node)) return;
    for (const [btn, menu] of popoutPairs) {
      if (!menu.hidden && !menu.contains(target) && !btn.contains(target)) {
        menu.hidden = true;
        btn.setAttribute('aria-expanded', 'false');
      }
    }
  });

  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      const openPair = popoutPairs.find(([, menu]) => !menu.hidden);
      if (openPair) closePopouts(openPair[0]);
      return;
    }
    if (ev.key === 't' && !ev.metaKey && !ev.ctrlKey && !ev.altKey) {
      const tag = document.activeElement ? document.activeElement.tagName : '';
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag)) return;
      const settingsBtn = document.getElementById('settings-toggle');
      if (settingsBtn) {
        ev.preventDefault();
        settingsBtn.click();
      }
    }
  });

  const navShareBtn = document.getElementById('share-site-btn');
  if (navShareBtn) {
    navShareBtn.addEventListener('click', async () => {
      const sub = navShareBtn.querySelector('.popout-row-sub');
      const origSub = sub ? sub.textContent : '';
      const payload = { title: document.title, url: window.location.href };
      try {
        if (navigator.share) {
          await navigator.share(payload);
          closePopouts();
          return;
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(payload.url);
          if (sub) {
            sub.textContent = 'Link copied!';
            setTimeout(() => {
              sub.textContent = origSub;
            }, 2000);
          }
        }
      } catch (_) {
        /* user cancelled or clipboard unavailable */
      }
    });
  }

  // Back-to-top button.
  if (toTop) {
    toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
    window.addEventListener(
      'scroll',
      () => toTop.classList.toggle('is-visible', window.scrollY > 600),
      { passive: true }
    );
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
