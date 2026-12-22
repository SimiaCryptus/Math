/**
 * js/math-3d.js
 *
 * Interactive 3D Cyberpunk Research Pinboard powered by Three.js (vendored locally).
 * Renders each exploration as a tactile, slightly tilted 3D paper index card pinned
 * to an architectural cyber-grid wall with glowing pushpins, cast shadows, live
 * animated mathematical ink diagrams, and curved neon-yarn thread connections.
 *
 * Controls:
 *   - Drag empty board to pan across the wall
 *   - Scroll wheel to zoom in (close-up) or out (full board overview)
 *   - Click any card to glide the camera to it & inspect; click focused card to open
 *   - Hover any card to lift it off the board & illuminate its connected yarn threads
 */

import * as THREE from '../lib/three/three.module.js';
import {
  BOARD_COLUMNS,
  THREAD_LINKS,
  drawLivingInk,
  getEntryMeta,
  renderPaperCardBase,
} from './math-artwork.js';

function readThemePalette() {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;';
  document.body.appendChild(probe);

  // Resolve modern CSS color spaces (e.g. oklch(...)) to sRGB bytes via a 1x1 canvas
  // so Three.js never warns "THREE.Color: Unknown color model oklch(...)".
  const swatch = document.createElement('canvas');
  swatch.width = 1;
  swatch.height = 1;
  const swatchCtx = swatch.getContext('2d', { willReadFrequently: true });

  const toThreeColor = (cssColor, fallback) => {
    if (swatchCtx) {
      swatchCtx.clearRect(0, 0, 1, 1);
      swatchCtx.fillStyle = fallback;
      swatchCtx.fillStyle = cssColor;
      swatchCtx.fillRect(0, 0, 1, 1);
      const [r, g, b] = swatchCtx.getImageData(0, 0, 1, 1).data;
      return new THREE.Color(`rgb(${r}, ${g}, ${b})`);
    }
    try {
      return new THREE.Color(cssColor);
    } catch {
      return new THREE.Color(fallback);
    }
  };

  const sample = (varName, fallback) => {
    probe.style.color = '';
    probe.style.color = `var(${varName}, ${fallback})`;
    const computed = getComputedStyle(probe).color || fallback;
    return toThreeColor(computed, fallback);
  };

  const isLight = document.documentElement.classList.contains('theme-light');
  const palette = {
    isLight,
    canvas: sample('--color-canvas', '#0b1020'),
    surface1: sample('--color-surface-1', '#151b30'),
    brand: sample('--color-brand', '#38bdf8'),
    accent: sample('--color-accent-2', '#a78bfa'),
    text: sample('--color-text', '#eef2ff'),
  };

  probe.remove();
  return palette;
}

function createWallTexture(bgHex, lineHex, isLight) {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, size, size);

  // Subtle architectural cork/blueprint grain
  ctx.fillStyle = isLight ? 'rgba(15,23,42,0.03)' : 'rgba(255,255,255,0.025)';
  for (let i = 0; i < 420; i++) {
    const rx = (i * 197) % size;
    const ry = (i * 313) % size;
    ctx.fillRect(rx, ry, 2, 2);
  }

  // Fine grid
  ctx.strokeStyle = lineHex;
  ctx.globalAlpha = isLight ? 0.11 : 0.12;
  ctx.lineWidth = 1;
  const sub = size / 8;
  for (let i = 0; i <= 8; i++) {
    const p = i * sub;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Major cyber-grid intersection crosshairs
  ctx.globalAlpha = isLight ? 0.25 : 0.34;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(size, 0);
  ctx.moveTo(0, 0);
  ctx.lineTo(0, size);
  ctx.stroke();

  ctx.globalAlpha = isLight ? 0.45 : 0.65;
  ctx.fillStyle = lineHex;
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(20, 13);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createColumnHeaderTexture(label, accent, isLight) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 84;
  const ctx = c.getContext('2d');

  // Masking-tape / cyber-label strip
  ctx.fillStyle = isLight ? 'rgba(255,255,255,0.88)' : 'rgba(13, 19, 36, 0.88)';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(6, 10, c.width - 12, c.height - 20, 10);
  ctx.fill();
  ctx.stroke();

  // Left neon bar
  ctx.fillStyle = accent;
  ctx.fillRect(14, 22, 6, c.height - 44);

  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillStyle = isLight ? '#0f172a' : '#f1f5f9';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 32, c.height / 2 + 1);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 18, 64, 64, 62);
  g.addColorStop(0, 'rgba(0,0,0,0.48)');
  g.addColorStop(0.65, 'rgba(0,0,0,0.22)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

const PROD_ORIGIN = 'https://math.cognotik.com/';

function resolveFallbackVideoUrl(url) {
  if (!url || /^https?:\/\//i.test(url)) return '';
  if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
    return `${PROD_ORIGIN}${url.replace(/^\/+/, '')}`;
  }
  return '';
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * Smoothly crossfade and expand a playing project video over the paper note
 * as `blend` progresses from 0 (paper ink diagram) to 1 (full-bleed note video).
 */
function drawVideoTransition(ctx, source, inkBox, cardW, cardH, blend, accent) {
  if (blend <= 0.01) return false;
  const sw = source.videoWidth || source.width;
  const sh = source.videoHeight || source.height;
  if (!sw || !sh) return false;

  // Expand smoothly from the recessed inkBox out across the note body as you zoom in
  const expand = Math.max(0, Math.min(1, (blend - 0.18) / 0.82));
  const rx = lerp(inkBox.x, 8, expand);
  const ry = lerp(inkBox.y, 12, expand);
  const rw = lerp(inkBox.w, cardW - 16, expand);
  const rh = lerp(inkBox.h, cardH - 24, expand);
  const radius = lerp(8, 6, expand);

  ctx.save();
  ctx.globalAlpha = Math.min(1, blend);
  ctx.beginPath();
  ctx.roundRect(rx, ry, rw, rh, radius);
  ctx.clip();

  const scale = Math.max(rw / sw, rh / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  const dx = rx + (rw - dw) * 0.5;
  const dy = ry + (rh - dh) * 0.5;
  ctx.drawImage(source, dx, dy, dw, dh);

  // Bottom translucent title scrim when expanded so the note remains readable
  if (expand > 0.25) {
    const scrim = ctx.createLinearGradient(0, ry + rh * 0.62, 0, ry + rh);
    scrim.addColorStop(0, 'rgba(6, 10, 22, 0)');
    scrim.addColorStop(1, 'rgba(6, 10, 22, 0.86)');
    ctx.fillStyle = scrim;
    ctx.fillRect(rx, ry + rh * 0.62, rw, rh * 0.38);
  }

  // Glowing live-demo indicator pill
  const label = '● LIVE';
  ctx.font = '700 11px "JetBrains Mono", monospace';
  const tw = ctx.measureText(label).width + 14;
  ctx.fillStyle = 'rgba(6, 10, 22, 0.82)';
  ctx.beginPath();
  ctx.roundRect(rx + rw - tw - 8, ry + 8, tw, 20, 5);
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.fillText(label, rx + rw - tw - 1, ry + 22);

  ctx.restore();
  return true;
}

function attachCardVideo(record) {
  if (!record.entry.video) return;
  const vid = document.createElement('video');
  vid.crossOrigin = 'anonymous';
  vid.muted = true;
  vid.loop = true;
  vid.playsInline = true;
  vid.preload = 'metadata';
  vid.src = record.entry.video;

  let triedFallback = false;

  vid.addEventListener(
    'loadeddata',
    () => {
      record.videoReady = true;
    },
    { once: true }
  );

  vid.addEventListener('error', () => {
    const fb = !triedFallback ? resolveFallbackVideoUrl(record.entry.video) : '';
    if (fb) {
      triedFallback = true;
      vid.src = fb;
      vid.load();
      return;
    }
    record.videoFailed = true;
    record.videoEl = null;
  });

  record.videoEl = vid;
}

function hashAngle(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return ((h % 100) / 100 - 0.5) * 0.085;
}

/**
 * 2D Fallback if WebGL is unavailable.
 */
function createFallbackBoard(canvas, callbacks) {
  const wrap = canvas.parentElement;
  const host = document.createElement('div');
  host.className = 'fallback-board';
  wrap.appendChild(host);
  canvas.style.display = 'none';

  let entries = [];
  function render() {
    host.innerHTML = '';
    for (const entry of entries) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'fallback-pin-card';
      btn.textContent = entry.title;
      btn.addEventListener('click', () => callbacks.onSelect?.(entry));
      host.appendChild(btn);
    }
  }

  return {
    setEntries(list) {
      entries = list || [];
      render();
    },
    setLayout() {},
    setThreadsVisible() {},
    setHighlightIds() {},
    focusEntry(id) {
      const e = entries.find((x) => x.id === id);
      if (e) callbacks.onSelect?.(e);
    },
    fitBoard() {
      callbacks.onSelect?.(null);
    },
    zoomBy() {},
    spinRandom() {
      if (!entries.length) return;
      const pick = entries[Math.floor(Math.random() * entries.length)];
      callbacks.onSelect?.(pick);
    },
    refreshTheme() {},
    destroy() {
      host.remove();
    },
  };
}

/**
 * Mount the interactive 3D Cyberpunk Pinboard Wall.
 */
export function createPinboardStage(canvas, callbacks = {}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
  } catch {
    return createFallbackBoard(canvas, callbacks);
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 140);

  let palette = readThemePalette();
  scene.background = palette.canvas.clone();
  scene.fog = new THREE.FogExp2(palette.canvas.getHex(), 0.015);

  // Lighting: warm desk-lamp key + cool cyberpunk rim
  const ambientLight = new THREE.AmbientLight(0xffffff, palette.isLight ? 1.1 : 0.78);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight(0xfff6e6, palette.isLight ? 0.9 : 0.95);
  keyLight.position.set(6, 12, 16);
  scene.add(keyLight);

  const neonLight = new THREE.PointLight(palette.brand.getHex(), 4.2, 42, 1.3);
  neonLight.position.set(-8, 6, 10);
  scene.add(neonLight);

  const accentLight = new THREE.PointLight(palette.accent.getHex(), 3.2, 40, 1.3);
  accentLight.position.set(10, -5, 10);
  scene.add(accentLight);

  // Architectural Pinboard Wall
  let wallTex = createWallTexture(
    `#${palette.canvas.getHexString()}`,
    `#${palette.brand.getHexString()}`,
    palette.isLight
  );
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex,
    roughness: 0.88,
    metalness: 0.08,
  });
  const wallMesh = new THREE.Mesh(new THREE.PlaneGeometry(76, 48), wallMat);
  wallMesh.position.z = -0.18;
  scene.add(wallMesh);

  // Groups
  const headersGroup = new THREE.Group();
  const cardsGroup = new THREE.Group();
  const threadsGroup = new THREE.Group();
  scene.add(headersGroup, threadsGroup, cardsGroup);

  const shadowTex = createShadowTexture();

  // State
  let entries = [];
  let cards = []; // { entry, group, pos, targetPos, baseRotZ, mesh, mat, baseCanvas, liveCanvas, liveCtx, inkBox, tex, pinMat, outlineMat }
  let cardById = new Map();
  let threads = []; // { aId, bId, line, mat, accent }
  let layoutMode = 'domains';
  let threadsVisible = true;
  let hoveredCard = null;
  let selectedCard = null;
  let highlightIds = null; // Set<string> | null
  let destroyed = false;

  // Camera rig (pan X, pan Y, zoom Z)
  const camState = {
    x: 0,
    y: 0.2,
    z: 19.5,
    tx: 0,
    ty: 0.2,
    tz: 19.5,
    minZ: 5.4,
    maxZ: 28,
  };
  let pointerTiltX = 0;
  let pointerTiltY = 0;

  // Card dimensions
  const CARD_W = 2.95;
  const CARD_H = 2.02;

  function clearGroup(grp) {
    while (grp.children.length) {
      const obj = grp.children.pop();
      obj.traverse((child) => {
        child.geometry?.dispose();
        if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
        else child.material?.dispose();
      });
    }
  }

  function isDarkPaper() {
    // Warm cream archival paper cards pop gorgeously on dark cyberpunk walls,
    // while dark cyber-vellum cards pop cleanly on light/paper walls!
    return palette.isLight;
  }

  function buildCards() {
    clearGroup(cardsGroup);
    for (const c of cards) {
      if (c.videoEl) {
        c.videoEl.pause();
        c.videoEl.removeAttribute('src');
        c.videoEl.load();
      }
      c.tex?.dispose();
    }
    cards = [];
    cardById = new Map();

    const darkPaper = isDarkPaper();
    const cardGeo = new THREE.PlaneGeometry(CARD_W, CARD_H);
    const shadowGeo = new THREE.PlaneGeometry(CARD_W + 0.36, CARD_H + 0.36);
    const outlineGeo = new THREE.EdgesGeometry(
      new THREE.BoxGeometry(CARD_W + 0.06, CARD_H + 0.06, 0.02)
    );
    const pinHeadGeo = new THREE.SphereGeometry(0.11, 14, 14);
    const pinNeckGeo = new THREE.CylinderGeometry(0.024, 0.016, 0.22, 8);

    entries.forEach((entry, idx) => {
      const meta = getEntryMeta(entry, idx);
      const accentHex = entry.accent || meta.accent;
      const accentCol = new THREE.Color(accentHex);

      // Static offscreen paper base
      const baseCanvas = document.createElement('canvas');
      baseCanvas.width = 512;
      baseCanvas.height = 350;
      const inkBox = renderPaperCardBase(baseCanvas, entry, { darkPaper });

      // Live animated canvas
      const liveCanvas = document.createElement('canvas');
      liveCanvas.width = 512;
      liveCanvas.height = 350;
      const liveCtx = liveCanvas.getContext('2d');
      liveCtx.drawImage(baseCanvas, 0, 0);
      drawLivingInk(liveCtx, entry, inkBox.x, inkBox.y, inkBox.w, inkBox.h, idx * 0.7, {
        darkPaper,
      });

      const tex = new THREE.CanvasTexture(liveCanvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;

      const group = new THREE.Group();
      const baseRotZ = hashAngle(entry.id);
      group.rotation.z = baseRotZ;

      // Cast shadow behind paper on wall
      const shadowMat = new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
      });
      const shadowMesh = new THREE.Mesh(shadowGeo.clone(), shadowMat);
      shadowMesh.position.set(0.09, -0.11, -0.09);
      group.add(shadowMesh);

      // Paper sheet
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.78,
        metalness: 0.05,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(cardGeo.clone(), mat);
      mesh.userData.cardId = entry.id;
      group.add(mesh);

      // Subtle glowing selection/hover rim
      const outlineMat = new THREE.LineBasicMaterial({
        color: accentCol,
        transparent: true,
        opacity: 0.22,
      });
      const outline = new THREE.LineSegments(outlineGeo.clone(), outlineMat);
      outline.position.z = 0.015;
      group.add(outline);

      // 3D Glowing Pushpin at top center
      const pinMat = new THREE.MeshStandardMaterial({
        color: accentCol,
        emissive: accentCol,
        emissiveIntensity: 0.45,
        roughness: 0.25,
        metalness: 0.55,
      });
      const pinHead = new THREE.Mesh(pinHeadGeo.clone(), pinMat);
      pinHead.position.set(0, CARD_H * 0.5 - 0.14, 0.14);
      pinHead.userData.cardId = entry.id;
      group.add(pinHead);

      const pinNeck = new THREE.Mesh(
        pinNeckGeo.clone(),
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.2 })
      );
      pinNeck.rotation.x = Math.PI / 2;
      pinNeck.position.set(0, CARD_H * 0.5 - 0.14, 0.04);
      group.add(pinNeck);

      cardsGroup.add(group);

      const record = {
        idx,
        entry,
        group,
        mesh,
        mat,
        outlineMat,
        pinMat,
        baseCanvas,
        liveCanvas,
        liveCtx,
        inkBox,
        tex,
        accentCol,
        baseRotZ,
        targetPos: new THREE.Vector3(),
        phase: idx * 1.13,
        videoEl: null,
        videoReady: false,
        videoFailed: false,
        videoBlend: 0,
        lastVideoDraw: 0,
      };
      attachCardVideo(record);
      cards.push(record);
      cardById.set(entry.id, record);
    });

    cardGeo.dispose();
    shadowGeo.dispose();
    outlineGeo.dispose();
    pinHeadGeo.dispose();
    pinNeckGeo.dispose();
  }

  function addHeaderStrip(label, accent, x, y, width = 3.25) {
    const tex = createColumnHeaderTexture(label, accent, palette.isLight);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, 0.54), mat);
    mesh.position.set(x, y, -0.06);
    headersGroup.add(mesh);
  }

  function computeLayout(instant = false) {
    clearGroup(headersGroup);
    if (!cards.length) return;

    if (layoutMode === 'domains') {
      const colGap = 3.55;
      const rowGap = 2.48;
      const activeCols = BOARD_COLUMNS.filter((col) =>
        cards.some((c) => c.entry.domain === col.id)
      );
      const totalW = (activeCols.length - 1) * colGap;

      activeCols.forEach((col, ci) => {
        const colCards = cards.filter((c) => c.entry.domain === col.id);
        const cx = -totalW / 2 + ci * colGap;
        const topY = 4.9;
        addHeaderStrip(col.label, col.accent, cx, topY + 1.48, 3.3);

        colCards.forEach((c, ri) => {
          const jitterX = Math.sin(c.idx * 2.7) * 0.09;
          c.targetPos.set(cx + jitterX, topY - ri * rowGap, 0);
        });
      });
    } else if (layoutMode === 'kind') {
      const labs = cards.filter((c) => c.entry.category !== 'essay');
      const essays = cards.filter((c) => c.entry.category === 'essay');
      const gapX = 3.45;
      const gapY = 2.45;

      // Left 4 columns: Labs
      addHeaderStrip('INTERACTIVE LABORATORIES', '#38bdf8', -4.2, 6.2, 6.2);
      const labCols = 4;
      labs.forEach((c, i) => {
        const col = i % labCols;
        const row = Math.floor(i / labCols);
        c.targetPos.set(-9.4 + col * gapX, 4.5 - row * gapY, 0);
      });

      // Right column: Essays
      addHeaderStrip('MATHEMATICAL ESSAYS', '#fbbf24', 6.8, 6.2, 4.4);
      essays.forEach((c, i) => {
        c.targetPos.set(6.8 + Math.sin(i * 1.9) * 0.14, 4.5 - i * gapY, 0);
      });
    } else {
      // Constellation: radial spiral cluster wall
      addHeaderStrip('CONCEPT CONSTELLATION · THREAD GRAPH', '#a78bfa', 0, 7.2, 7.2);
      const n = cards.length;
      cards.forEach((c, i) => {
        const ring = i < 7 ? 0 : i < 17 ? 1 : 2;
        const ringCounts = [7, 10, Math.max(1, n - 17)];
        const ringIndex = ring === 0 ? i : ring === 1 ? i - 7 : i - 17;
        const radiusX = ring === 0 ? 4.4 : ring === 1 ? 8.8 : 13.0;
        const radiusY = ring === 0 ? 3.0 : ring === 1 ? 5.6 : 7.8;
        const angle = (ringIndex / ringCounts[ring]) * Math.PI * 2 + ring * 0.45;
        c.targetPos.set(Math.cos(angle) * radiusX, Math.sin(angle) * radiusY - 0.3, 0);
      });
    }

    if (instant) {
      for (const c of cards) c.group.position.copy(c.targetPos);
    }
    rebuildThreads();
  }

  function rebuildThreads() {
    clearGroup(threadsGroup);
    threads = [];
    if (!threadsVisible) return;

    for (const [aId, bId] of THREAD_LINKS) {
      const ca = cardById.get(aId);
      const cb = cardById.get(bId);
      if (!ca || !cb) continue;

      const pA = new THREE.Vector3(ca.targetPos.x, ca.targetPos.y + CARD_H * 0.5 - 0.14, 0.16);
      const pB = new THREE.Vector3(cb.targetPos.x, cb.targetPos.y + CARD_H * 0.5 - 0.14, 0.16);
      const mid = pA.clone().lerp(pB, 0.5);
      const dist = pA.distanceTo(pB);
      // Catenary sag downward & gentle bow forward
      mid.y -= Math.min(1.6, 0.28 + dist * 0.08);
      mid.z += 0.28;

      const curve = new THREE.QuadraticBezierCurve3(pA, mid, pB);
      const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(26));
      const mat = new THREE.LineBasicMaterial({
        color: ca.accentCol,
        transparent: true,
        opacity: 0.22,
      });
      const line = new THREE.Line(geo, mat);
      threadsGroup.add(line);
      threads.push({ aId, bId, line, mat });
    }
  }

  function fitBoard() {
    selectedCard = null;
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    camState.tx = 0;
    camState.ty = layoutMode === 'domains' ? -0.8 : 0.2;
    camState.tz = aspect < 1.1 ? 24.5 : 19.5;
    callbacks.onSelect?.(null);
  }

  function focusCard(card) {
    if (!card) {
      fitBoard();
      return;
    }
    selectedCard = card;
    camState.tx = card.targetPos.x;
    // Offset slightly down so the bottom Inspector dock doesn't cover the card
    camState.ty = card.targetPos.y - 0.35;
    camState.tz = window.innerWidth < 680 ? 8.6 : 6.6;
    neonLight.color.copy(card.accentCol);
    callbacks.onSelect?.(card.entry);
  }

  // Pointer & Wheel interactions
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  let isPanning = false;
  let lastX = 0;
  let lastY = 0;
  let dragDist = 0;

  function hitCard(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(cardsGroup.children, true);
    for (const h of hits) {
      const id = h.object.userData.cardId;
      if (id && cardById.has(id)) return cardById.get(id);
    }
    return null;
  }

  function onPointerDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    isPanning = true;
    lastX = e.clientX;
    lastY = e.clientY;
    dragDist = 0;
    canvas.style.cursor = 'grabbing';
    canvas.setPointerCapture?.(e.pointerId);
  }

  function onPointerMove(e) {
    pointerTiltX = (e.clientX / window.innerWidth - 0.5) * 2;
    pointerTiltY = (e.clientY / window.innerHeight - 0.5) * 2;

    if (isPanning) {
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      dragDist += Math.hypot(dx, dy);

      // Scale pan speed by camera distance so dragging feels 1:1 with the wall
      const panScale = camState.tz * 0.00145;
      camState.tx = Math.max(-16, Math.min(16, camState.tx - dx * panScale));
      camState.ty = Math.max(-11, Math.min(9, camState.ty + dy * panScale));
      return;
    }

    const hit = hitCard(e.clientX, e.clientY);
    if (hit !== hoveredCard) {
      hoveredCard = hit;
      canvas.style.cursor = hit ? 'pointer' : 'grab';
    }
  }

  function onPointerUp(e) {
    if (!isPanning) return;
    isPanning = false;
    canvas.releasePointerCapture?.(e.pointerId);

    const hit = hitCard(e.clientX, e.clientY);
    canvas.style.cursor = hit ? 'pointer' : 'grab';

    if (dragDist < 7) {
      if (hit) {
        if (selectedCard === hit) {
          callbacks.onLaunch?.(hit.entry);
        } else {
          focusCard(hit);
        }
      } else if (selectedCard) {
        fitBoard();
      }
    }
  }

  function onWheel(e) {
    e.preventDefault();
    const delta = e.deltaY * 0.012;
    camState.tz = Math.max(camState.minZ, Math.min(camState.maxZ, camState.tz + delta));
  }

  function onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('resize', onResize);
  onResize();

  // Animation loop with zoom-driven paper-to-video transitions + living ink
  const clock = new THREE.Clock();
  let rafId = 0;
  let roundRobinIdx = 0;
  let lastFocusInkTime = 0;

  function renderNoteComposite(card, elapsed) {
    const darkPaper = isDarkPaper();
    const { liveCtx, baseCanvas, liveCanvas, inkBox, entry } = card;
    const blend = card.videoBlend;

    // Paint paper base + living ink underneath (skipped only if fully opaque expanded video)
    if (blend < 0.99 || !card.videoEl || card.videoEl.readyState < 2) {
      liveCtx.drawImage(baseCanvas, 0, 0);
      drawLivingInk(liveCtx, entry, inkBox.x, inkBox.y, inkBox.w, inkBox.h, elapsed + card.phase, {
        darkPaper,
      });
    }

    // Smoothly crossfade & expand the live project video over the note
    if (blend > 0.01 && card.videoEl && !card.videoFailed && card.videoEl.readyState >= 2) {
      drawVideoTransition(
        liveCtx,
        card.videoEl,
        inkBox,
        liveCanvas.width,
        liveCanvas.height,
        blend,
        entry.accent
      );

      // Re-draw crisp title over the bottom scrim when video has expanded over the note
      if (blend > 0.45) {
        liveCtx.save();
        liveCtx.globalAlpha = Math.min(1, (blend - 0.45) / 0.45);
        liveCtx.fillStyle = '#f8fafc';
        liveCtx.font = '700 20px "Fraunces", georgia, serif';
        liveCtx.fillText(entry.title, 20, liveCanvas.height - 26, liveCanvas.width - 40);
        liveCtx.restore();
      }
    }

    card.tex.needsUpdate = true;
  }

  function updateZoomDrivenVideos(dt, elapsed) {
    // Compute zoom-proximity target blend for every video-enabled note
    const candidates = [];
    for (const c of cards) {
      if (!c.videoEl || c.videoFailed) {
        c.videoBlend = 0;
        continue;
      }
      const isFocused = c === selectedCard;
      const isHovered = c === hoveredCard;
      const dx = c.group.position.x - camState.x;
      const dy = c.group.position.y - camState.y;
      const distXY = Math.hypot(dx, dy);

      // Zoom factor: starts transitioning in once camera zooms closer than z=16,
      // reaches full video by z=9.5 for notes within the visible region.
      const zoomFactor = Math.max(0, Math.min(1, (16.2 - camState.z) / 6.8));
      const viewRadius = camState.z * 0.58;
      const spatialFactor = Math.max(0, Math.min(1, 1 - distXY / Math.max(4.5, viewRadius)));
      let target = zoomFactor * spatialFactor;
      if (isFocused) target = 1;
      else if (isHovered) target = Math.max(target, 0.92);

      candidates.push({ card: c, target, distXY, isPriority: isFocused || isHovered });
    }

    // Play up to 4 nearest/active video notes simultaneously when zoomed in
    candidates.sort(
      (a, b) =>
        Number(b.isPriority) - Number(a.isPriority) || b.target - a.target || a.distXY - b.distXY
    );

    candidates.forEach((item, rank) => {
      const c = item.card;
      const active = rank < 4 && item.target > 0.08;
      const desiredBlend = active ? item.target : 0;

      if (active) {
        if (c.videoEl.paused) {
          c.videoEl.play().catch(() => {
            /* autoplay blocked until user gesture */
          });
        }
      } else if (c.videoBlend < 0.02 && !c.videoEl.paused) {
        c.videoEl.pause();
      }

      const prevBlend = c.videoBlend;
      c.videoBlend += (desiredBlend - c.videoBlend) * Math.min(1, dt * 6.5);
      if (Math.abs(c.videoBlend) < 0.004) c.videoBlend = 0;

      // Redraw at ~30fps while video is visible or transitioning
      if (c.videoBlend > 0.01 || prevBlend > 0.01) {
        if (elapsed - c.lastVideoDraw > 0.032) {
          renderNoteComposite(c, elapsed);
          c.lastVideoDraw = elapsed;
        }
      }
    });
  }

  function animate() {
    if (destroyed) return;
    rafId = requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;

    // Smooth camera pan/zoom + subtle parallax tilt
    camState.x += (camState.tx - camState.x) * Math.min(1, dt * 7.5);
    camState.y += (camState.ty - camState.y) * Math.min(1, dt * 7.5);
    camState.z += (camState.tz - camState.z) * Math.min(1, dt * 7.5);

    const parallax = selectedCard ? 0.14 : 0.35;
    camera.position.set(
      camState.x + pointerTiltX * parallax,
      camState.y - pointerTiltY * parallax * 0.7,
      camState.z
    );
    camera.lookAt(camState.x, camState.y, 0);

    // Update zoom-driven video transitions across nearby notes
    updateZoomDrivenVideos(dt, elapsed);

    // Animate living ink on non-video / zoomed-out notes
    const priorityCard = selectedCard || hoveredCard;
    if (priorityCard && priorityCard.videoBlend <= 0.01 && elapsed - lastFocusInkTime > 0.032) {
      renderNoteComposite(priorityCard, elapsed);
      lastFocusInkTime = elapsed;
    }
    if (cards.length) {
      for (let k = 0; k < 2; k++) {
        const c = cards[roundRobinIdx % cards.length];
        roundRobinIdx = (roundRobinIdx + 1) % cards.length;
        if (c !== priorityCard && c.videoBlend <= 0.01) renderNoteComposite(c, elapsed);
      }
    }

    // Card motion: gentle paper breath, hover lift, search spotlight
    const activeId = selectedCard?.entry.id || hoveredCard?.entry.id || null;
    for (const c of cards) {
      const isFocused = c === selectedCard;
      const isHovered = c === hoveredCard;
      const isHighlighted = !highlightIds || highlightIds.has(c.entry.id);

      const targetZ = isFocused
        ? 0.52
        : isHovered
          ? 0.34
          : isHighlighted && highlightIds
            ? 0.25
            : 0;
      c.group.position.x += (c.targetPos.x - c.group.position.x) * Math.min(1, dt * 7);
      c.group.position.y += (c.targetPos.y - c.group.position.y) * Math.min(1, dt * 7);
      c.group.position.z += (targetZ - c.group.position.z) * Math.min(1, dt * 9);

      // Subtle living paper flutter
      const flutter = Math.sin(elapsed * 1.4 + c.phase) * 0.012;
      const targetRotZ = isFocused ? 0 : c.baseRotZ + (isHovered ? 0 : flutter * 0.4);
      c.group.rotation.z += (targetRotZ - c.group.rotation.z) * Math.min(1, dt * 8);
      c.group.rotation.x = isHovered || isFocused ? -0.04 : flutter;

      // Spotlight opacity & glowing pin/rim
      const targetOpacity = isHighlighted ? 1 : 0.26;
      c.mat.opacity += (targetOpacity - c.mat.opacity) * Math.min(1, dt * 8);
      c.outlineMat.opacity =
        isFocused || isHovered ? 0.96 : highlightIds && isHighlighted ? 0.78 : 0.2;
      c.pinMat.emissiveIntensity = isFocused || isHovered ? 1.35 : 0.45;
    }

    // Illuminate connected cyberpunk yarn threads
    for (const th of threads) {
      const connected = activeId && (th.aId === activeId || th.bId === activeId);
      const targetOp = activeId ? (connected ? 0.95 : 0.07) : 0.24;
      th.mat.opacity += (targetOp - th.mat.opacity) * Math.min(1, dt * 8);
    }

    renderer.render(scene, camera);
  }
  animate();

  return {
    setEntries(list) {
      entries = list || [];
      buildCards();
      computeLayout(true);
      fitBoard();
    },

    setLayout(mode) {
      if (mode === layoutMode) return;
      layoutMode = mode;
      computeLayout(false);
      if (selectedCard) focusCard(selectedCard);
      else fitBoard();
    },

    setThreadsVisible(visible) {
      threadsVisible = Boolean(visible);
      rebuildThreads();
    },

    setHighlightIds(idSet) {
      highlightIds = idSet && idSet.size ? idSet : null;
    },

    focusEntry(id) {
      const card = cardById.get(id);
      if (card) focusCard(card);
    },

    fitBoard,

    zoomBy(delta) {
      camState.tz = Math.max(camState.minZ, Math.min(camState.maxZ, camState.tz + delta));
    },

    spinRandom() {
      if (!cards.length) return;
      const pool = cards.length > 1 ? cards.filter((c) => c !== selectedCard) : cards;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      focusCard(pick);
    },

    refreshTheme() {
      palette = readThemePalette();
      scene.background = palette.canvas.clone();
      scene.fog = new THREE.FogExp2(palette.canvas.getHex(), 0.015);
      ambientLight.intensity = palette.isLight ? 1.1 : 0.78;
      neonLight.color.copy(palette.brand);
      accentLight.color.copy(palette.accent);

      wallTex.dispose();
      wallTex = createWallTexture(
        `#${palette.canvas.getHexString()}`,
        `#${palette.brand.getHexString()}`,
        palette.isLight
      );
      wallMat.map = wallTex;
      wallMat.needsUpdate = true;

      // Repaint paper card bases & headers for the new theme
      const darkPaper = isDarkPaper();
      for (const c of cards) {
        renderPaperCardBase(c.baseCanvas, c.entry, { darkPaper });
        renderNoteComposite(c, clock.elapsedTime);
      }
      computeLayout(true);
    },

    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      clearGroup(headersGroup);
      clearGroup(threadsGroup);
      clearGroup(cardsGroup);
      for (const c of cards) c.tex?.dispose();
      wallTex.dispose();
      shadowTex.dispose();
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
    },
  };
}
