/**
 * js/math-3d.js
 *
 * Interactive 3D Mathematical Observatory powered by Three.js (vendored locally).
 * Renders each exploration as a luminous 3D glass monolith arranged on a
 * touch/drag/wheel-driven momentum carousel ring, with:
 *   - Bespoke high-DPI procedural mathematical artwork per monolith
 *   - Graceful THREE.VideoTexture upgrade when a demo video is available
 *   - Orbiting 3D wireframe polyhedra / torus knots matched to each entry
 *   - Theme-reactive coordinate grid floor, ambient particle dust, and lighting
 *   - Celebratory "Surprise Me" spin animation
 *   - Clean 2D coverflow fallback when WebGL is unavailable
 */

import * as THREE from '../lib/three/three.module.js';
import { getEntryMeta, renderMathArtwork } from './math-artwork.js';

function readThemePalette() {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;';
  document.body.appendChild(probe);

  const sample = (varName, fallback) => {
    probe.style.color = '';
    probe.style.color = `var(${varName}, ${fallback})`;
    const rgb = getComputedStyle(probe).color || fallback;
    try {
      return new THREE.Color(rgb);
    } catch {
      return new THREE.Color(fallback);
    }
  };

  const isLight = document.documentElement.classList.contains('theme-light');
  const palette = {
    isLight,
    canvas: sample('--color-canvas', '#0c1020'),
    surface1: sample('--color-surface-1', '#151b30'),
    brand: sample('--color-brand', '#38bdf8'),
    accent: sample('--color-accent-2', '#a78bfa'),
    text: sample('--color-text', '#eef2ff'),
  };

  probe.remove();
  return palette;
}

function createFloorGridTexture(lineHex, bgHex, isLight) {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = lineHex;
  ctx.globalAlpha = isLight ? 0.12 : 0.14;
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

  ctx.globalAlpha = isLight ? 0.3 : 0.44;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(size, 0);
  ctx.moveTo(0, 0);
  ctx.lineTo(0, size);
  ctx.stroke();

  ctx.globalAlpha = isLight ? 0.48 : 0.8;
  ctx.fillStyle = lineHex;
  ctx.beginPath();
  ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(34, 34);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createMonolithTexture(entry, isLight) {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 512;
  renderMathArtwork(c, entry, { isLight, showLabels: true });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeWireframeGeometry(shape) {
  switch (shape) {
    case 'dodecahedron':
      return new THREE.DodecahedronGeometry(0.55, 0);
    case 'torusKnot':
      return new THREE.TorusKnotGeometry(0.38, 0.11, 72, 10);
    case 'octahedron':
      return new THREE.OctahedronGeometry(0.55, 0);
    case 'torus':
      return new THREE.TorusGeometry(0.42, 0.13, 14, 42);
    case 'icosahedron':
    default:
      return new THREE.IcosahedronGeometry(0.54, 0);
  }
}

function wrapAngle(a) {
  const tau = Math.PI * 2;
  let r = (a + Math.PI) % tau;
  if (r < 0) r += tau;
  return r - Math.PI;
}

/**
 * 2D Fallback stage when WebGL is unavailable.
 */
function createFallbackStage(canvas, callbacks) {
  const wrap = canvas.parentElement;
  const host = document.createElement('div');
  host.className = 'fallback-stage';
  wrap.appendChild(host);
  canvas.style.display = 'none';

  let entries = [];
  let activeIndex = 0;

  function render() {
    if (!entries.length) {
      host.innerHTML = '';
      return;
    }
    const entry = entries[activeIndex];
    const isLight = document.documentElement.classList.contains('theme-light');
    const c = document.createElement('canvas');
    c.width = 768;
    c.height = 512;
    renderMathArtwork(c, entry, { isLight, showLabels: true });
    c.className = 'fallback-card-canvas';
    c.addEventListener('click', () => callbacks.onLaunch?.(entry));
    host.innerHTML = '';
    host.appendChild(c);
  }

  return {
    setEntries(list, initialIndex = 0) {
      entries = list || [];
      activeIndex = Math.max(0, Math.min(entries.length - 1, initialIndex));
      render();
      if (entries[activeIndex]) callbacks.onFocusChange?.(entries[activeIndex], activeIndex);
    },
    focusIndex(idx) {
      if (!entries.length) return;
      activeIndex = ((idx % entries.length) + entries.length) % entries.length;
      render();
      callbacks.onFocusChange?.(entries[activeIndex], activeIndex);
    },
    step(delta) {
      this.focusIndex(activeIndex + delta);
    },
    spinRandom() {
      if (entries.length < 2) return;
      let next = activeIndex;
      while (next === activeIndex) next = Math.floor(Math.random() * entries.length);
      this.focusIndex(next);
    },
    refreshTheme() {
      render();
    },
    destroy() {
      host.remove();
    },
  };
}

/**
 * Mount the interactive Three.js 3D Observatory stage.
 */
export function createMathStage(canvas, callbacks = {}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
  } catch {
    return createFallbackStage(canvas, callbacks);
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 160);
  camera.position.set(0, 1.45, 7.6);
  camera.lookAt(0, 0.55, 0);

  let palette = readThemePalette();
  scene.background = palette.canvas.clone();
  scene.fog = new THREE.FogExp2(palette.canvas.getHex(), 0.045);

  // Lights
  const ambientLight = new THREE.AmbientLight(0xffffff, palette.isLight ? 1.15 : 0.72);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight(0xffffff, palette.isLight ? 1.0 : 0.9);
  keyLight.position.set(4, 9, 8);
  scene.add(keyLight);

  const accentLight = new THREE.PointLight(palette.brand.getHex(), 4.5, 22, 1.4);
  accentLight.position.set(0, 2.8, 4.2);
  scene.add(accentLight);

  const rimLight = new THREE.PointLight(palette.accent.getHex(), 2.8, 20, 1.5);
  rimLight.position.set(-4.5, 1.8, -2.5);
  scene.add(rimLight);

  // Reflective coordinate grid floor
  let floorTex = createFloorGridTexture(
    `#${palette.brand.getHexString()}`,
    `#${palette.canvas.getHexString()}`,
    palette.isLight
  );
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.72,
    metalness: 0.18,
  });
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = -1.62;
  scene.add(floorMesh);

  // Ambient mathematical particle dust
  const particleCount = 260;
  const pPositions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    const r = 4 + Math.random() * 24;
    const theta = Math.random() * Math.PI * 2;
    pPositions[i * 3] = Math.cos(theta) * r;
    pPositions[i * 3 + 1] = -1 + Math.random() * 11;
    pPositions[i * 3 + 2] = Math.sin(theta) * r - 4;
  }
  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
  const particleMat = new THREE.PointsMaterial({
    color: palette.brand,
    size: 0.085,
    transparent: true,
    opacity: palette.isLight ? 0.35 : 0.6,
    depthWrite: false,
  });
  const particles = new THREE.Points(particleGeo, particleMat);
  scene.add(particles);

  // Carousel group & orbiting geometric satellites
  const ringGroup = new THREE.Group();
  ringGroup.position.set(0, 0.32, 0);
  scene.add(ringGroup);

  const satelliteGroup = new THREE.Group();
  satelliteGroup.position.set(0, 0.35, 0);
  scene.add(satelliteGroup);

  let satLeft = null;
  let satRight = null;

  function buildSatellites(entry) {
    while (satelliteGroup.children.length) {
      const child = satelliteGroup.children.pop();
      child.geometry?.dispose();
      child.material?.dispose();
    }
    if (!entry) return;
    const meta = getEntryMeta(entry);
    const color = new THREE.Color(entry.accent || meta.accent);

    const geoA = makeWireframeGeometry(meta.shape);
    const matA = new THREE.MeshBasicMaterial({
      color,
      wireframe: true,
      transparent: true,
      opacity: palette.isLight ? 0.38 : 0.44,
    });
    satLeft = new THREE.Mesh(geoA, matA);
    satLeft.position.set(-2.95, 0.65, 1.55);
    satelliteGroup.add(satLeft);

    const geoB = new THREE.IcosahedronGeometry(0.36, 0);
    const matB = new THREE.MeshBasicMaterial({
      color: palette.accent,
      wireframe: true,
      transparent: true,
      opacity: palette.isLight ? 0.3 : 0.34,
    });
    satRight = new THREE.Mesh(geoB, matB);
    satRight.position.set(2.95, -0.35, 1.45);
    satelliteGroup.add(satRight);
  }

  // Video texture state for the focused monolith
  let activeVideo = null;
  let activeVideoTex = null;
  let videoMonolith = null;

  function stopVideo() {
    if (videoMonolith && videoMonolith.userData.artTex) {
      videoMonolith.userData.screenMat.map = videoMonolith.userData.artTex;
      videoMonolith.userData.screenMat.needsUpdate = true;
    }
    if (activeVideo) {
      activeVideo.pause();
      activeVideo.removeAttribute('src');
      activeVideo.load();
      activeVideo = null;
    }
    if (activeVideoTex) {
      activeVideoTex.dispose();
      activeVideoTex = null;
    }
    videoMonolith = null;
  }

  function tryStartVideo(monolith, entry) {
    stopVideo();
    if (!entry || !entry.video) return;
    const vid = document.createElement('video');
    vid.crossOrigin = 'anonymous';
    vid.muted = true;
    vid.loop = true;
    vid.playsInline = true;
    vid.preload = 'metadata';
    vid.src = entry.video;

    const onReady = () => {
      if (activeVideo !== vid) return;
      const tex = new THREE.VideoTexture(vid);
      tex.colorSpace = THREE.SRGBColorSpace;
      activeVideoTex = tex;
      videoMonolith = monolith;
      monolith.userData.screenMat.map = tex;
      monolith.userData.screenMat.needsUpdate = true;
      vid.play().catch(() => {
        /* autoplay blocked — keep static art */
      });
    };

    vid.addEventListener('loadeddata', onReady, { once: true });
    vid.addEventListener(
      'error',
      () => {
        if (activeVideo === vid) stopVideo();
      },
      { once: true }
    );
    activeVideo = vid;
  }

  // Carousel state
  let entries = [];
  let monoliths = [];
  let ringRadius = 6.2;
  let angleStep = 0.5;
  let currentAngle = 0;
  let targetAngle = 0;
  let velocity = 0;
  let focusedIndex = -1;
  let isDragging = false;
  let pointerDownY = 0;
  let lastPointerX = 0;
  let draggedDistance = 0;
  let hoverTiltX = 0;
  let hoverTiltY = 0;
  let destroyed = false;

  const targetAccentColor = palette.brand.clone();

  function clearMonoliths() {
    stopVideo();
    for (const m of monoliths) {
      ringGroup.remove(m);
      m.traverse((obj) => {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((mt) => mt.dispose());
        else obj.material?.dispose();
      });
      m.userData.artTex?.dispose();
    }
    monoliths = [];
  }

  function buildMonoliths() {
    clearMonoliths();
    const count = entries.length;
    if (!count) return;

    // Scale ring radius gracefully with item count so cards stay spaced cleanly
    const cardW = 3.2;
    const cardH = 2.14;
    const minSpacing = cardW + 0.65;
    ringRadius = count <= 2 ? 3.4 : Math.max(4.6, (count * minSpacing) / (Math.PI * 2));
    angleStep = (Math.PI * 2) / count;

    // Move ring center back so the front-most card always sits at z ≈ 1.8
    ringGroup.position.z = -(ringRadius - 1.75);

    const frameGeo = new THREE.BoxGeometry(cardW + 0.14, cardH + 0.14, 0.11);
    const screenGeo = new THREE.PlaneGeometry(cardW, cardH);
    const rimGeo = new THREE.EdgesGeometry(frameGeo);

    entries.forEach((entry, idx) => {
      const meta = getEntryMeta(entry, idx);
      const accentHex = entry.accent || meta.accent;
      const accentCol = new THREE.Color(accentHex);

      const group = new THREE.Group();
      const theta = idx * angleStep;
      group.position.set(Math.sin(theta) * ringRadius, 0, Math.cos(theta) * ringRadius);
      group.rotation.y = theta;

      const bodyMat = new THREE.MeshStandardMaterial({
        color: palette.isLight ? 0xe2e8f0 : 0x10182b,
        roughness: 0.35,
        metalness: 0.45,
      });
      const body = new THREE.Mesh(frameGeo.clone(), bodyMat);
      group.add(body);

      const artTex = createMonolithTexture(entry, palette.isLight);
      const screenMat = new THREE.MeshBasicMaterial({ map: artTex });
      const screen = new THREE.Mesh(screenGeo.clone(), screenMat);
      screen.position.z = 0.062;
      group.add(screen);

      const rimMat = new THREE.LineBasicMaterial({
        color: accentCol,
        transparent: true,
        opacity: 0.72,
      });
      const rim = new THREE.LineSegments(rimGeo.clone(), rimMat);
      group.add(rim);

      group.userData = {
        index: idx,
        entry,
        theta,
        artTex,
        screenMat,
        rimMat,
        accentCol,
      };
      screen.userData.monolithIndex = idx;
      body.userData.monolithIndex = idx;

      ringGroup.add(group);
      monoliths.push(group);
    });

    frameGeo.dispose();
    screenGeo.dispose();
    rimGeo.dispose();
  }

  function updateFocused(idx, force = false) {
    if (!entries.length) return;
    const norm = ((idx % entries.length) + entries.length) % entries.length;
    if (norm === focusedIndex && !force) return;
    focusedIndex = norm;

    const entry = entries[norm];
    const meta = getEntryMeta(entry, norm);
    targetAccentColor.set(entry.accent || meta.accent);
    buildSatellites(entry);
    if (monoliths[norm]) tryStartVideo(monoliths[norm], entry);
    callbacks.onFocusChange?.(entry, norm);
  }

  function focusIndex(idx, instant = false) {
    if (!entries.length) return;
    const norm = ((idx % entries.length) + entries.length) % entries.length;
    const desired = -norm * angleStep;
    const diff = wrapAngle(desired - currentAngle);
    targetAngle = currentAngle + diff;
    velocity = 0;
    if (instant) currentAngle = targetAngle;
    updateFocused(norm);
  }

  // Raycaster for clicking monoliths
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();

  function onPointerDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    isDragging = true;
    pointerDownY = e.clientY;
    lastPointerX = e.clientX;
    draggedDistance = 0;
    velocity = 0;
    canvas.style.cursor = 'grabbing';
    canvas.setPointerCapture?.(e.pointerId);
  }

  function onPointerMove(e) {
    hoverTiltX = (e.clientX / window.innerWidth - 0.5) * 2;
    hoverTiltY = (e.clientY / window.innerHeight - 0.5) * 2;
    if (!isDragging || !entries.length) return;
    const dx = e.clientX - lastPointerX;
    lastPointerX = e.clientX;
    draggedDistance += Math.abs(dx);
    const sensitivity = Math.max(0.0022, 0.0045 * (12 / Math.max(6, entries.length)));
    const delta = dx * sensitivity;
    currentAngle += delta;
    targetAngle = currentAngle;
    velocity = delta;
  }

  function onPointerUp(e) {
    if (!isDragging) return;
    isDragging = false;
    canvas.style.cursor = 'grab';
    canvas.releasePointerCapture?.(e.pointerId);

    if (!entries.length) return;

    // Click (minimal drag): raycast monoliths
    if (draggedDistance < 8 && Math.abs(e.clientY - pointerDownY) < 12) {
      const rect = canvas.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(monoliths, true);
      if (hits.length) {
        const hitIdx = hits[0].object.userData.monolithIndex;
        if (typeof hitIdx === 'number') {
          if (hitIdx === focusedIndex) {
            callbacks.onLaunch?.(entries[hitIdx]);
          } else {
            focusIndex(hitIdx);
          }
          return;
        }
      }
    }

    // Momentum snap to nearest monolith
    const projected = currentAngle + velocity * 10;
    const snappedIdx = Math.round(-projected / angleStep);
    focusIndex(snappedIdx);
  }

  let wheelLock = 0;
  function onWheel(e) {
    if (!entries.length) return;
    const now = performance.now();
    if (now - wheelLock < 180) return;
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(delta) < 8) return;
    wheelLock = now;
    focusIndex(focusedIndex + (delta > 0 ? 1 : -1));
  }

  function onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    // Pull camera back slightly on narrow portrait screens so the monolith fits nicely
    camera.position.z = w < 640 ? 9.4 : 7.6;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: true });
  window.addEventListener('resize', onResize);
  onResize();

  const clock = new THREE.Clock();
  let rafId = 0;

  function animate() {
    if (destroyed) return;
    rafId = requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;

    if (!isDragging) {
      const diff = targetAngle - currentAngle;
      currentAngle += diff * Math.min(1, dt * 8.5);
    }

    ringGroup.rotation.y = currentAngle;

    // Gentle hover breathing & focus emphasis
    monoliths.forEach((m, idx) => {
      const isFocused = idx === focusedIndex;
      const targetScale = isFocused ? 1.08 : 0.9;
      m.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), dt * 7);
      const bob = isFocused ? Math.sin(elapsed * 1.9) * 0.055 : 0;
      m.position.y += (bob - m.position.y) * dt * 6;
      m.userData.rimMat.opacity = isFocused ? 0.98 : 0.28;
    });

    // Orbiting geometric satellites
    if (satLeft) {
      satLeft.rotation.x = elapsed * 0.42;
      satLeft.rotation.y = elapsed * 0.58;
      satLeft.position.y = 0.65 + Math.sin(elapsed * 1.3) * 0.16;
    }
    if (satRight) {
      satRight.rotation.x = -elapsed * 0.5;
      satRight.rotation.z = elapsed * 0.35;
      satRight.position.y = -0.35 + Math.cos(elapsed * 1.1) * 0.14;
    }

    // Smooth camera parallax & accent light tint
    const camTargetX = hoverTiltX * 0.36;
    const camTargetY = 1.42 - hoverTiltY * 0.2;
    camera.position.x += (camTargetX - camera.position.x) * dt * 3.5;
    camera.position.y += (camTargetY - camera.position.y) * dt * 3.5;
    camera.lookAt(0, 0.45, 0);

    accentLight.color.lerp(targetAccentColor, dt * 4);
    particles.rotation.y = elapsed * 0.018;

    renderer.render(scene, camera);
  }
  animate();

  return {
    setEntries(list, initialIndex = 0) {
      entries = list || [];
      buildMonoliths();
      if (entries.length) {
        const clamped = Math.max(0, Math.min(entries.length - 1, initialIndex));
        currentAngle = -clamped * angleStep;
        targetAngle = currentAngle;
        updateFocused(clamped, true);
      } else {
        focusedIndex = -1;
        buildSatellites(null);
      }
    },

    focusIndex(idx) {
      focusIndex(idx, false);
    },

    step(delta) {
      if (!entries.length) return;
      focusIndex(focusedIndex + delta, false);
    },

    spinRandom() {
      if (entries.length < 2) return;
      let next = focusedIndex;
      while (next === focusedIndex) next = Math.floor(Math.random() * entries.length);
      // Spin at least 1 extra full revolution for theatrical delight
      const desired = -next * angleStep;
      const diff = wrapAngle(desired - currentAngle);
      targetAngle = currentAngle + diff - Math.PI * 2;
      updateFocused(next);
    },

    refreshTheme() {
      palette = readThemePalette();
      scene.background = palette.canvas.clone();
      scene.fog = new THREE.FogExp2(palette.canvas.getHex(), 0.045);
      ambientLight.intensity = palette.isLight ? 1.15 : 0.72;
      particleMat.color.copy(palette.brand);
      particleMat.opacity = palette.isLight ? 0.35 : 0.6;

      floorTex.dispose();
      floorTex = createFloorGridTexture(
        `#${palette.brand.getHexString()}`,
        `#${palette.canvas.getHexString()}`,
        palette.isLight
      );
      floorMat.map = floorTex;
      floorMat.needsUpdate = true;

      // Re-render monolith artwork textures to match light/dark theme
      monoliths.forEach((m) => {
        const newTex = createMonolithTexture(m.userData.entry, palette.isLight);
        m.userData.artTex?.dispose();
        m.userData.artTex = newTex;
        if (videoMonolith !== m) {
          m.userData.screenMat.map = newTex;
          m.userData.screenMat.needsUpdate = true;
        }
      });

      if (entries[focusedIndex]) buildSatellites(entries[focusedIndex]);
    },

    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      stopVideo();
      clearMonoliths();
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
    },
  };
}
