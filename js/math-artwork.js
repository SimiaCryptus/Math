/**
 * js/math-artwork.js
 *
 * Tactile "living paper" card renderer, domain swimlanes, research thread
 * connections, and time-animated mathematical ink diagrams for the
 * Mathematical Explorations 3D Cyberpunk Pinboard.
 */

export const BOARD_COLUMNS = [
  { id: 'geometry', label: '01 // GEOMETRY & TOPOLOGY', accent: '#38bdf8' },
  { id: 'dynamics', label: '02 // DYNAMICS & PHYSICS', accent: '#2dd4bf' },
  { id: 'optimization', label: '03 // OPTIMIZATION', accent: '#f472b6' },
  { id: 'number-theory', label: '04 // NUMBER THEORY', accent: '#fbbf24' },
  { id: 'information', label: '05 // INFORMATION & CRYPTO', accent: '#a78bfa' },
];

/**
 * Curated conceptual connections rendered as glowing catenary threads
 * across the 3D cyberpunk pinboard.
 */
export const THREAD_LINKS = [
  ['pentagon-lattice-geometry', 'penrose-demo'],
  ['pentagon-lattice-geometry', 'irrational-lattice'],
  ['penrose-demo', 'irrational-lattice'],
  ['geometric-entropy', 'dihedral-attractors'],
  ['dihedral-attractors', 'mesh'],
  ['geometric-entropy', 'opt-skeleton'],
  ['qqn-visuals', 'optimization-mechanics'],
  ['optimization-mechanics', 'opt-skeleton'],
  ['pid-ca', 'layered-ca'],
  ['gravity', 'slingshot-field'],
  ['gravity', 'gravitic-portals'],
  ['slingshot-field', 'gravitic-portals'],
  ['rcc', 'pi-rcc'],
  ['pi-rcc', 'nam'],
  ['nam', 'nam-calculator'],
  ['rcc', 'tel'],
  ['primegen', 'number-circuits'],
  ['primegen', 'rcc'],
  ['markov-analysis', 'password-entropy'],
  ['password-entropy', 'static-secrets'],
  ['spacelike-knots', 'gravity'],
  ['magnet-lattice', 'pid-ca'],
];

export const ENTRY_META = {
  'pentagon-lattice-geometry': {
    accent: '#38bdf8',
    domain: 'geometry',
    domainLabel: 'Geometry',
    formula: 'd ≈ 2.37 · 2π → 4π',
    art: 'pentagon',
  },
  'pid-ca': {
    accent: '#2dd4bf',
    domain: 'dynamics',
    domainLabel: 'Dynamics',
    formula: 'u = Kₚe + Kᵢ∫e + K_d ė',
    art: 'pid',
  },
  'qqn-visuals': {
    accent: '#f472b6',
    domain: 'optimization',
    domainLabel: 'Optimization',
    formula: 'x(t) = (1-t)²x₀ + 2t(1-t)x₁ + t²x₂',
    art: 'contours',
  },
  'geometric-entropy': {
    accent: '#a78bfa',
    domain: 'geometry',
    domainLabel: 'Geometry',
    formula: 'H(D) = −∑ p(r) log p(r)',
    art: 'entropy',
  },
  rcc: {
    accent: '#fbbf24',
    domain: 'number-theory',
    domainLabel: 'Number Theory',
    formula: 'L(ε) = Θ(log 1/ε)',
    art: 'certificates',
  },
  'irrational-lattice': {
    accent: '#34d399',
    domain: 'geometry',
    domainLabel: 'Geometry',
    formula: 'ℚ(√D) ↦ ℤᵈ',
    art: 'lattice',
  },
  'pi-rcc': {
    accent: '#fb923c',
    domain: 'number-theory',
    domainLabel: 'Number Theory',
    formula: 'xₙ₊₁ = xₙ + sin(xₙ) → π',
    art: 'pisin',
  },
  nam: {
    accent: '#f59e0b',
    domain: 'number-theory',
    domainLabel: 'Number Theory',
    formula: 'ℕ → {d₀, d₁, d₂, …}',
    art: 'stream',
  },
  'spacelike-knots': {
    accent: '#e879f9',
    domain: 'geometry',
    domainLabel: 'Topology',
    formula: 'ds² = −c²dt² + dx²',
    art: 'knot',
  },
  'magnet-lattice': {
    accent: '#60a5fa',
    domain: 'dynamics',
    domainLabel: 'Dynamics',
    formula: 'τᵢ = μᵢ × ∑ Bⱼ(rᵢⱼ)',
    art: 'magnets',
  },
  tel: {
    accent: '#facc15',
    domain: 'number-theory',
    domainLabel: 'Number Theory',
    formula: 'ℕ ⊂ ℤ ⊂ ℚ ⊂ ℝ ⊂ ℂ',
    art: 'ladder',
  },
  'layered-ca': {
    accent: '#4ade80',
    domain: 'dynamics',
    domainLabel: 'Dynamics',
    formula: 'Ant → Substrate ↔ Life',
    art: 'ca',
  },
  gravity: {
    accent: '#818cf8',
    domain: 'dynamics',
    domainLabel: 'Physics',
    formula: 'F(t) = G m₁m₂ / r(t − r/c)²',
    art: 'orbits',
  },
  'markov-analysis': {
    accent: '#fb7185',
    domain: 'information',
    domainLabel: 'Information',
    formula: 'I(wᵢ) = −log₂ P(wᵢ | ctx)',
    art: 'markov',
  },
  'number-circuits': {
    accent: '#f97316',
    domain: 'number-theory',
    domainLabel: 'Number Theory',
    formula: '‖n‖ = min{ ‖a‖+‖b‖ }',
    art: 'circuits',
  },
  mesh: {
    accent: '#22d3ee',
    domain: 'geometry',
    domainLabel: 'Geometry',
    formula: '∇E(M) ∩ Ω_keepout = ∅',
    art: 'mesh',
  },
  primegen: {
    accent: '#c084fc',
    domain: 'number-theory',
    domainLabel: 'Number Theory',
    formula: '∏ (1 − 1/p) · CRT ⊥',
    art: 'primes',
  },
  'static-secrets': {
    accent: '#2dd4bf',
    domain: 'information',
    domainLabel: 'Cryptography',
    formula: 'AES-GCM(K, M) → C',
    art: 'cipher',
  },
  'optimization-mechanics': {
    accent: '#f43f5e',
    domain: 'optimization',
    domainLabel: 'Optimization',
    formula: 'θₜ₊₁ = θₜ − η H⁻¹∇L(θₜ)',
    art: 'contours',
  },
  'nam-calculator': {
    accent: '#eab308',
    domain: 'number-theory',
    domainLabel: 'Number Theory',
    formula: 'VM(x) ⊕ VM(y) → stream',
    art: 'stream',
  },
  'dihedral-attractors': {
    accent: '#38bdf8',
    domain: 'geometry',
    domainLabel: 'Geometry',
    formula: 'E(θ) = ∑ Φ(θₑ)',
    art: 'dihedral',
  },
  'opt-skeleton': {
    accent: '#fb7185',
    domain: 'optimization',
    domainLabel: 'Optimization',
    formula: 'f(p) = (p − 2)² · 2n pts',
    art: 'wells',
  },
  'gravitic-portals': {
    accent: '#a855f7',
    domain: 'dynamics',
    domainLabel: 'Physics',
    formula: 'g_μν : Portal A ↔ B',
    art: 'portals',
  },
  'password-entropy': {
    accent: '#10b981',
    domain: 'information',
    domainLabel: 'Information',
    formula: 'H = L · log₂ |Σ| bits',
    art: 'cipher',
  },
  'penrose-demo': {
    accent: '#06b6d4',
    domain: 'geometry',
    domainLabel: 'Geometry',
    formula: 'ℤ⁵ → SO(5) → P3 Tiling',
    art: 'penrose',
  },
  'slingshot-field': {
    accent: '#6366f1',
    domain: 'dynamics',
    domainLabel: 'Physics',
    formula: 'Δv = 2u + v_∞ · ω×r',
    art: 'orbits',
  },
};

const FALLBACK_COLORS = ['#38bdf8', '#a78bfa', '#34d399', '#fbbf24', '#f472b6', '#22d3ee'];

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededRand(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function getEntryMeta(entry, index = 0) {
  const m = ENTRY_META[entry.id];
  if (m) return m;
  return {
    accent: FALLBACK_COLORS[index % FALLBACK_COLORS.length],
    domain: entry.category === 'essay' ? 'number-theory' : 'geometry',
    domainLabel: entry.category === 'essay' ? 'Essay' : 'Mathematics',
    formula: entry.icon || '∑',
    art: 'lattice',
  };
}

export function getRelatedIds(entryId) {
  const out = [];
  for (const [a, b] of THREAD_LINKS) {
    if (a === entryId) out.push(b);
    else if (b === entryId) out.push(a);
  }
  return out;
}

/**
 * Draw the animated mathematical "living ink" diagram inside a bounding box
 * (x, y, w, h) at animation time `t` (seconds).
 */
export function drawLivingInk(ctx, entry, x, y, w, h, t = 0, { darkPaper = false } = {}) {
  const meta = getEntryMeta(entry);
  const accent = entry.accent || meta.accent;
  const seed = hashString(entry.id || entry.title || 'math');
  const rand = seededRand(seed);
  const cx = x + w * 0.5;
  const cy = y + h * 0.5;
  const r = Math.min(w, h) * 0.43;
  const ink = darkPaper ? '#e2e8f0' : '#182132';
  const faint = darkPaper ? 'rgba(226,232,240,0.22)' : 'rgba(24,33,50,0.18)';

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  // Subtle living glow behind ink
  const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, r * 1.45);
  glow.addColorStop(0, `${accent}${darkPaper ? '28' : '22'}`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x, y, w, h);

  switch (meta.art) {
    case 'pentagon': {
      for (let ring = 0; ring < 4; ring++) {
        const rr = r * (0.28 + ring * 0.24) * (1 + Math.sin(t * 1.2 + ring) * 0.04);
        const rot = ring * 0.28 + t * (ring % 2 === 0 ? 0.28 : -0.22) - Math.PI / 2;
        ctx.beginPath();
        for (let i = 0; i <= 5; i++) {
          const a = rot + (i * Math.PI * 2) / 5;
          const px = cx + Math.cos(a) * rr;
          const py = cy + Math.sin(a) * rr;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = ring % 2 === 0 ? accent : ink;
        ctx.globalAlpha = 0.85 - ring * 0.14;
        ctx.lineWidth = 2.1 - ring * 0.25;
        ctx.stroke();
      }
      break;
    }

    case 'pid': {
      const cols = 15;
      const rows = 8;
      const cw = (w * 0.9) / cols;
      const ch = (h * 0.86) / rows;
      const x0 = cx - (cols * cw) / 2;
      const y0 = cy - (rows * ch) / 2;
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const dx = i - (cols - 1) / 2;
          const dy = j - (rows - 1) / 2;
          const dist = Math.hypot(dx, dy);
          const wave = Math.sin(dist * 1.15 - t * 2.8) * Math.exp(-dist * 0.11);
          ctx.fillStyle = wave > 0 ? accent : ink;
          ctx.globalAlpha = Math.max(0.08, Math.min(0.9, 0.35 + Math.abs(wave) * 0.65));
          ctx.fillRect(x0 + i * cw + 2, y0 + j * ch + 2, cw - 4, ch - 4);
        }
      }
      break;
    }

    case 'contours': {
      for (let k = 1; k <= 6; k++) {
        ctx.beginPath();
        ctx.ellipse(cx + r * 0.2, cy, r * 0.19 * k, r * 0.12 * k, -0.32, 0, Math.PI * 2);
        ctx.strokeStyle = k <= 2 ? accent : faint;
        ctx.globalAlpha = 0.8 - k * 0.08;
        ctx.lineWidth = k === 2 ? 2 : 1.2;
        ctx.stroke();
      }
      // Animated descent path + moving probe dot
      ctx.globalAlpha = 1;
      ctx.beginPath();
      const p0 = [cx - r * 1.15, cy + r * 0.52];
      const p1 = [cx - r * 0.4, cy + r * 0.72];
      const p2 = [cx - r * 0.25, cy - r * 0.55];
      const p3 = [cx + r * 0.2, cy];
      ctx.moveTo(p0[0], p0[1]);
      ctx.bezierCurveTo(p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      const u = (t * 0.32) % 1;
      const omt = 1 - u;
      const bx =
        omt * omt * omt * p0[0] +
        3 * omt * omt * u * p1[0] +
        3 * omt * u * u * p2[0] +
        u * u * u * p3[0];
      const by =
        omt * omt * omt * p0[1] +
        3 * omt * omt * u * p1[1] +
        3 * omt * u * u * p2[1] +
        u * u * u * p3[1];
      ctx.beginPath();
      ctx.arc(bx, by, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = ink;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(bx, by, 2.8, 0, Math.PI * 2);
      ctx.fillStyle = accent;
      ctx.fill();
      break;
    }

    case 'entropy': {
      const pts = [];
      const n = 12;
      for (let i = 0; i < n; i++) {
        const baseA = (i / n) * Math.PI * 2 + rand() * 0.4;
        const baseR = r * (0.34 + rand() * 0.56);
        const a = baseA + Math.sin(t * 0.8 + i) * 0.14;
        const rr = baseR + Math.cos(t * 1.1 + i * 1.7) * 5;
        pts.push([cx + Math.cos(a) * rr * 1.25, cy + Math.sin(a) * rr * 0.9]);
      }
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
          if (d < r * 1.08) {
            ctx.beginPath();
            ctx.moveTo(pts[i][0], pts[i][1]);
            ctx.lineTo(pts[j][0], pts[j][1]);
            ctx.strokeStyle = accent;
            ctx.globalAlpha = Math.max(0.08, 0.55 - d / (r * 2));
            ctx.lineWidth = 1.2;
            ctx.stroke();
          }
        }
      }
      ctx.globalAlpha = 1;
      for (const [px, py] of pts) {
        ctx.beginPath();
        ctx.arc(px, py, 3.6, 0, Math.PI * 2);
        ctx.fillStyle = ink;
        ctx.fill();
      }
      break;
    }

    case 'lattice':
    case 'penrose': {
      const dirs = meta.art === 'penrose' ? 5 : 6;
      const phase = t * 0.18;
      for (let d = 0; d < dirs; d++) {
        const angle = (d * Math.PI) / dirs + phase * 0.25;
        const nx = Math.cos(angle);
        const ny = Math.sin(angle);
        const px = -ny;
        const py = nx;
        for (let k = -2; k <= 2; k++) {
          const offset = (k + Math.sin(phase + d) * 0.18) * (r * 0.34);
          ctx.beginPath();
          ctx.moveTo(cx + nx * offset - px * r * 1.5, cy + ny * offset - py * r * 1.5);
          ctx.lineTo(cx + nx * offset + px * r * 1.5, cy + ny * offset + py * r * 1.5);
          ctx.strokeStyle = k === 0 ? accent : faint;
          ctx.globalAlpha = k === 0 ? 0.85 : 0.55;
          ctx.lineWidth = k === 0 ? 1.8 : 1.1;
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 0.95;
      ctx.beginPath();
      for (let i = 0; i <= dirs * 2; i++) {
        const a = (i * Math.PI) / dirs + phase;
        const rr = i % 2 === 0 ? r * 0.62 : r * 0.28;
        const px = cx + Math.cos(a) * rr;
        const py = cy + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      break;
    }

    case 'knot': {
      ctx.beginPath();
      const steps = 140;
      for (let i = 0; i <= steps; i++) {
        const u = (i / steps) * Math.PI * 2;
        const px = cx + (Math.sin(u + t * 0.5) + 2 * Math.sin(2 * u)) * r * 0.31;
        const py = cy + (Math.cos(u) - 2 * Math.cos(2 * u - t * 0.4)) * r * 0.29;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3.4;
      ctx.stroke();

      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = faint;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x + 12, y + 10);
      ctx.lineTo(x + w - 12, y + h - 10);
      ctx.moveTo(x + w - 12, y + 10);
      ctx.lineTo(x + 12, y + h - 10);
      ctx.stroke();
      ctx.setLineDash([]);
      break;
    }

    case 'magnets': {
      const cols = 8;
      const rows = 4;
      const spX = (w * 0.84) / (cols - 1);
      const spY = (h * 0.72) / (rows - 1);
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const px = x + w * 0.08 + i * spX;
          const py = y + h * 0.14 + j * spY;
          const a = Math.atan2(py - cy, px - cx) + t * 0.9 + Math.sin(i * 0.8 + t) * 0.5;
          const len = spX * 0.34;
          ctx.beginPath();
          ctx.moveTo(px - Math.cos(a) * len, py - Math.sin(a) * len);
          ctx.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len);
          ctx.strokeStyle = accent;
          ctx.lineWidth = 2.2;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(px + Math.cos(a) * len, py + Math.sin(a) * len, 2.8, 0, Math.PI * 2);
          ctx.fillStyle = ink;
          ctx.fill();
        }
      }
      break;
    }

    case 'orbits': {
      ctx.beginPath();
      const steps = 220;
      const rot = t * 0.22;
      for (let i = 0; i <= steps; i++) {
        const u = (i / steps) * Math.PI * 6;
        const rad = r * (0.48 + 0.38 * Math.cos(u * 0.86));
        const px = cx + Math.cos(u + rot) * rad * 1.25;
        const py = cy + Math.sin(u + rot) * rad * 0.82;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.78;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Orbiting body
      const bA = t * 1.9;
      const bRad = r * (0.48 + 0.38 * Math.cos(bA * 0.86));
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(
        cx + Math.cos(bA + rot) * bRad * 1.25,
        cy + Math.sin(bA + rot) * bRad * 0.82,
        4.5,
        0,
        Math.PI * 2
      );
      ctx.fillStyle = accent;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = ink;
      ctx.fill();
      break;
    }

    case 'primes': {
      const waves = [2, 3, 5, 7];
      waves.forEach((p, idx) => {
        const yBase = y + h * (0.2 + idx * 0.2);
        ctx.beginPath();
        for (let i = 0; i <= 90; i++) {
          const u = i / 90;
          const px = x + w * 0.06 + u * w * 0.88;
          const py = yBase + Math.sin(u * Math.PI * 2 * p - t * (1.2 + idx * 0.3)) * (h * 0.08);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = idx === 0 ? accent : ink;
        ctx.globalAlpha = 0.88 - idx * 0.16;
        ctx.lineWidth = idx === 0 ? 2.4 : 1.5;
        ctx.stroke();
      });
      break;
    }

    case 'ca':
    case 'markov':
    case 'cipher': {
      const cols = 14;
      const rows = 6;
      const cw = (w * 0.88) / cols;
      const ch = (h * 0.82) / rows;
      const x0 = cx - (cols * cw) / 2;
      const y0 = cy - (rows * ch) / 2;
      const pulse = Math.floor(t * 2.5);
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const base = rand();
          const active = (i * 7 + j * 13 + pulse) % 11 === 0;
          ctx.fillStyle = base > 0.62 || active ? accent : ink;
          ctx.globalAlpha = active ? 0.95 : base > 0.62 ? 0.5 : 0.14;
          ctx.fillRect(x0 + i * cw + 2, y0 + j * ch + 2, cw - 4, ch - 4);
        }
      }
      break;
    }

    case 'dihedral':
    case 'mesh': {
      const ring1 = [];
      const ring2 = [];
      const n = 7;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + t * 0.24;
        ring1.push([cx + Math.cos(a) * r * 1.15, cy + Math.sin(a) * r * 0.78]);
        const b = a + Math.PI / n;
        const breathe = 0.44 + Math.sin(t * 1.4 + i) * 0.07;
        ring2.push([cx + Math.cos(b) * r * breathe * 1.1, cy + Math.sin(b) * r * breathe * 0.8]);
      }
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.6;
      for (let i = 0; i < n; i++) {
        const next = (i + 1) % n;
        ctx.globalAlpha = 0.8;
        ctx.beginPath();
        ctx.moveTo(ring1[i][0], ring1[i][1]);
        ctx.lineTo(ring1[next][0], ring1[next][1]);
        ctx.lineTo(ring2[i][0], ring2[i][1]);
        ctx.closePath();
        ctx.stroke();
      }
      break;
    }

    case 'portals': {
      const lx = cx - r * 0.72;
      const rx = cx + r * 0.72;
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath();
        const bend = Math.sin(t * 1.5 + k) * r * 0.18;
        ctx.moveTo(lx, cy + k * r * 0.18);
        ctx.quadraticCurveTo(cx, cy + k * r * 0.35 + bend, rx, cy - k * r * 0.18);
        ctx.strokeStyle = accent;
        ctx.globalAlpha = 0.65;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      [lx, rx].forEach((px, idx) => {
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.ellipse(px, cy, r * 0.22, r * 0.6, 0, 0, Math.PI * 2);
        ctx.strokeStyle = idx === 0 ? accent : ink;
        ctx.lineWidth = 2.6;
        ctx.stroke();
      });
      break;
    }

    default: {
      // Number theory convergence spiral + animated certificate nodes
      ctx.beginPath();
      const steps = 130;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const a = u * Math.PI * 5 + t * 0.35;
        const rad = r * (0.12 + 0.82 * u);
        const px = cx + Math.cos(a) * rad * 1.2;
        const py = cy + Math.sin(a) * rad * 0.82;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      for (let k = 1; k <= 6; k++) {
        const u = k / 6;
        const a = u * Math.PI * 5 + t * 0.35;
        const rad = r * (0.12 + 0.82 * u);
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * rad * 1.2, cy + Math.sin(a) * rad * 0.82, 4, 0, Math.PI * 2);
        ctx.fillStyle = ink;
        ctx.fill();
      }
      break;
    }
  }

  ctx.restore();
}

/**
 * Paint the static tactile paper card base (offscreen cacheable).
 * Returns the inner viewport rectangle `{ x, y, w, h }` where `drawLivingInk` renders.
 */
export function renderPaperCardBase(canvas, entry, { darkPaper = false } = {}) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { x: 24, y: 80, w: 464, h: 170 };
  const w = canvas.width;
  const h = canvas.height;
  const meta = getEntryMeta(entry);
  const accent = entry.accent || meta.accent;

  // Tactile index-card paper surface (warm cream archival card or dark cyber-vellum)
  const bg = ctx.createLinearGradient(0, 0, w, h);
  if (darkPaper) {
    bg.addColorStop(0, '#182034');
    bg.addColorStop(1, '#101625');
  } else {
    bg.addColorStop(0, '#faf6ec');
    bg.addColorStop(1, '#f0e9d8');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle graph-paper ruling
  ctx.save();
  ctx.strokeStyle = darkPaper ? 'rgba(148, 163, 184, 0.08)' : 'rgba(51, 65, 85, 0.075)';
  ctx.lineWidth = 1;
  const step = 22;
  for (let gx = step; gx < w; gx += step) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, h);
    ctx.stroke();
  }
  for (let gy = step; gy < h; gy += step) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
    ctx.stroke();
  }
  ctx.restore();

  // Top color index-card stripe
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, w, 7);

  // Red/accent margin line like a classic index card
  ctx.fillStyle = `${accent}${darkPaper ? '55' : '66'}`;
  ctx.fillRect(0, 56, w, 1.5);

  // Header metadata: domain stamp & formula
  ctx.save();
  ctx.font = '700 13px "JetBrains Mono", monospace';
  ctx.fillStyle = darkPaper ? accent : '#0f172a';
  ctx.textAlign = 'left';
  ctx.fillText(
    `${entry.category === 'essay' ? 'ESSAY' : 'LAB'} · ${meta.domainLabel.toUpperCase()}`,
    22,
    36
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = darkPaper ? 'rgba(226,232,240,0.68)' : 'rgba(30,41,59,0.66)';
  ctx.font = '600 13px "JetBrains Mono", monospace';
  ctx.fillText(meta.formula, w - 22, 36);
  ctx.restore();

  // Living ink recessed paper frame
  const inkBox = { x: 20, y: 68, w: w - 40, h: Math.round(h * 0.48) };
  ctx.save();
  ctx.fillStyle = darkPaper ? 'rgba(8, 12, 24, 0.55)' : 'rgba(255, 255, 255, 0.65)';
  ctx.strokeStyle = darkPaper ? 'rgba(148, 163, 184, 0.18)' : 'rgba(15, 23, 42, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(inkBox.x, inkBox.y, inkBox.w, inkBox.h, 8);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Card title (Fraunces serif)
  ctx.save();
  const titleY = inkBox.y + inkBox.h + 30;
  ctx.fillStyle = darkPaper ? '#f8fafc' : '#0f172a';
  ctx.font = '700 22px "Fraunces", georgia, serif';
  ctx.textAlign = 'left';
  const maxW = w - 44;
  const words = (entry.title || entry.id).split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  lines.slice(0, 2).forEach((ln, i) => {
    ctx.fillText(ln, 22, titleY + i * 26, maxW);
  });

  // Bottom badges (PAPER / DEMO / VIDEO)
  const tags = [];
  if (entry.paper) tags.push('PAPER');
  if (entry.demo) tags.push('DEMO');
  if (entry.video) tags.push('VIDEO');
  if (tags.length) {
    ctx.font = '700 11px "JetBrains Mono", monospace';
    let tx = 22;
    const ty = h - 16;
    for (const tag of tags) {
      const tw = ctx.measureText(tag).width + 14;
      ctx.fillStyle = `${accent}${darkPaper ? '2e' : '24'}`;
      ctx.beginPath();
      ctx.roundRect(tx, ty - 13, tw, 18, 4);
      ctx.fill();
      ctx.fillStyle = darkPaper ? accent : '#0f172a';
      ctx.fillText(tag, tx + 7, ty);
      tx += tw + 6;
    }
  }

  // Subtle folded paper corner at bottom-right
  ctx.beginPath();
  ctx.moveTo(w - 22, h);
  ctx.lineTo(w, h - 22);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fillStyle = darkPaper ? 'rgba(0,0,0,0.45)' : 'rgba(15,23,42,0.14)';
  ctx.fill();

  ctx.restore();
  return inkBox;
}

/**
 * Convenience static thumbnail generator for the Catalog List drawer & Inspector.
 */
const THUMB_CACHE = new Map();

export function getThumbDataUrl(entry, { darkPaper = false, width = 440, height = 220 } = {}) {
  const key = `${entry.id}:${darkPaper ? 'D' : 'P'}:${width}x${height}`;
  if (THUMB_CACHE.has(key)) return THUMB_CACHE.get(key);
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  ctx.fillStyle = darkPaper ? '#12192b' : '#faf6ec';
  ctx.fillRect(0, 0, width, height);
  drawLivingInk(ctx, entry, 0, 0, width, height, 1.2, { darkPaper });
  const url = c.toDataURL('image/png');
  THUMB_CACHE.set(key, url);
  return url;
}

export function clearThumbCache() {
  THUMB_CACHE.clear();
}
