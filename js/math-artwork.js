/**
 * js/math-artwork.js
 *
 * Procedural high-DPI mathematical artwork, domain metadata, signature formulas,
 * and accent palettes for every entry in Mathematical Explorations.
 * Used by:
 *   - js/math-3d.js (3D Observatory monolith screens & 3D orbiting polyhedra)
 *   - js/math-gateway.js (Play Deck emblem, Filmstrip tiles, Catalog Library cards)
 */

export const ENTRY_META = {
  'pentagon-lattice-geometry': {
    accent: '#38bdf8',
    domain: 'geometry',
    domainLabel: 'Geometry',
    formula: 'd ≈ 2.37 · 2π → 4π',
    shape: 'dodecahedron',
    art: 'pentagon',
  },
  'pid-ca': {
    accent: '#2dd4bf',
    domain: 'dynamics',
    domainLabel: 'Dynamics',
    formula: 'u = Kₚe + Kᵢ∫e + K_d ė',
    shape: 'torus',
    art: 'pid',
  },
  'qqn-visuals': {
    accent: '#f472b6',
    domain: 'optimization',
    domainLabel: 'Optimization',
    formula: 'x(t) = (1-t)²x₀ + 2t(1-t)x₁ + t²x₂',
    shape: 'torusKnot',
    art: 'contours',
  },
  'geometric-entropy': {
    accent: '#a78bfa',
    domain: 'geometry',
    domainLabel: 'Geometry',
    formula: 'H(D) = −∑ p(r) log p(r)',
    shape: 'icosahedron',
    art: 'entropy',
  },
  rcc: {
    accent: '#fbbf24',
    domain: 'number-theory',
    domainLabel: 'Number Theory',
    formula: 'L(ε) = Θ(log 1/ε)',
    shape: 'octahedron',
    art: 'certificates',
  },
  'irrational-lattice': {
    accent: '#34d399',
    domain: 'geometry',
    domainLabel: 'Geometry',
    formula: 'ℚ(√D) ↦ ℤᵈ',
    shape: 'icosahedron',
    art: 'lattice',
  },
  'pi-rcc': {
    accent: '#fb923c',
    domain: 'number-theory',
    domainLabel: 'Number Theory',
    formula: 'xₙ₊₁ = xₙ + sin(xₙ) → π',
    shape: 'torus',
    art: 'pisin',
  },
  nam: {
    accent: '#f59e0b',
    domain: 'number-theory',
    domainLabel: 'Number Theory',
    formula: 'ℕ → {d₀, d₁, d₂, …}',
    shape: 'octahedron',
    art: 'stream',
  },
  'spacelike-knots': {
    accent: '#e879f9',
    domain: 'geometry',
    domainLabel: 'Topology',
    formula: 'ds² = −c²dt² + dx²',
    shape: 'torusKnot',
    art: 'knot',
  },
  'magnet-lattice': {
    accent: '#60a5fa',
    domain: 'dynamics',
    domainLabel: 'Dynamics',
    formula: 'τᵢ = μᵢ × ∑ Bⱼ(rᵢⱼ)',
    shape: 'octahedron',
    art: 'magnets',
  },
  tel: {
    accent: '#facc15',
    domain: 'number-theory',
    domainLabel: 'Number Theory',
    formula: 'ℕ ⊂ ℤ ⊂ ℚ ⊂ ℝ ⊂ ℂ',
    shape: 'dodecahedron',
    art: 'ladder',
  },
  'layered-ca': {
    accent: '#4ade80',
    domain: 'dynamics',
    domainLabel: 'Dynamics',
    formula: 'Ant → Substrate ↔ Life',
    shape: 'octahedron',
    art: 'ca',
  },
  gravity: {
    accent: '#818cf8',
    domain: 'dynamics',
    domainLabel: 'Physics',
    formula: 'F(t) = G m₁m₂ / r(t − r/c)²',
    shape: 'torus',
    art: 'orbits',
  },
  'markov-analysis': {
    accent: '#fb7185',
    domain: 'information',
    domainLabel: 'Information',
    formula: 'I(wᵢ) = −log₂ P(wᵢ | wᵢ₋ₙ…wᵢ₊ₙ)',
    shape: 'icosahedron',
    art: 'markov',
  },
  'number-circuits': {
    accent: '#f97316',
    domain: 'number-theory',
    domainLabel: 'Number Theory',
    formula: '‖n‖ = min{ ‖a‖+‖b‖ }',
    shape: 'octahedron',
    art: 'circuits',
  },
  mesh: {
    accent: '#22d3ee',
    domain: 'geometry',
    domainLabel: 'Geometry',
    formula: '∇E(M) ∩ Ω_keepout = ∅',
    shape: 'icosahedron',
    art: 'mesh',
  },
  primegen: {
    accent: '#c084fc',
    domain: 'number-theory',
    domainLabel: 'Number Theory',
    formula: '∏ (1 − 1/p) · CRT ⊥',
    shape: 'torus',
    art: 'primes',
  },
  'static-secrets': {
    accent: '#2dd4bf',
    domain: 'information',
    domainLabel: 'Cryptography',
    formula: 'AES-GCM(K, M) → C',
    shape: 'octahedron',
    art: 'cipher',
  },
  'optimization-mechanics': {
    accent: '#f43f5e',
    domain: 'optimization',
    domainLabel: 'Optimization',
    formula: 'θₜ₊₁ = θₜ − η H⁻¹∇L(θₜ)',
    shape: 'torusKnot',
    art: 'contours',
  },
  'nam-calculator': {
    accent: '#eab308',
    domain: 'number-theory',
    domainLabel: 'Number Theory',
    formula: 'VM(x) ⊕ VM(y) → stream',
    shape: 'octahedron',
    art: 'stream',
  },
  'dihedral-attractors': {
    accent: '#38bdf8',
    domain: 'geometry',
    domainLabel: 'Geometry',
    formula: 'E(θ) = ∑ Φ(θₑ)',
    shape: 'dodecahedron',
    art: 'dihedral',
  },
  'opt-skeleton': {
    accent: '#fb7185',
    domain: 'optimization',
    domainLabel: 'Optimization',
    formula: 'f(p) = (p − 2)² · 2n pts',
    shape: 'icosahedron',
    art: 'wells',
  },
  'gravitic-portals': {
    accent: '#a855f7',
    domain: 'dynamics',
    domainLabel: 'Physics',
    formula: 'g_μν : Portal A ↔ B',
    shape: 'torus',
    art: 'portals',
  },
  'password-entropy': {
    accent: '#10b981',
    domain: 'information',
    domainLabel: 'Information',
    formula: 'H = L · log₂ |Σ| bits',
    shape: 'octahedron',
    art: 'cipher',
  },
  'penrose-demo': {
    accent: '#06b6d4',
    domain: 'geometry',
    domainLabel: 'Geometry',
    formula: 'ℤ⁵ → SO(5) → P3 Tiling',
    shape: 'dodecahedron',
    art: 'penrose',
  },
  'slingshot-field': {
    accent: '#6366f1',
    domain: 'dynamics',
    domainLabel: 'Physics',
    formula: 'Δv = 2u + v_∞ · ω×r',
    shape: 'torus',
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
    shape: 'icosahedron',
    art: 'lattice',
  };
}

function drawGridBg(ctx, w, h, accent, isLight) {
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.36, 10, w * 0.5, h * 0.5, w * 0.78);
  if (isLight) {
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.55, '#eef3fb');
    grad.addColorStop(1, '#dce5f4');
  } else {
    grad.addColorStop(0, '#131d36');
    grad.addColorStop(0.58, '#0b1020');
    grad.addColorStop(1, '#060812');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Accent atmospheric glow
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.42, 4, w * 0.5, h * 0.42, w * 0.46);
  glow.addColorStop(0, `${accent}${isLight ? '30' : '44'}`);
  glow.addColorStop(0.6, `${accent}${isLight ? '0c' : '14'}`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Subtle coordinate grid
  ctx.save();
  ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.06)' : 'rgba(226, 232, 240, 0.06)';
  ctx.lineWidth = 1;
  const step = Math.max(24, Math.round(w / 14));
  for (let x = step; x < w; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = step; y < h; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawMotif(ctx, art, cx, cy, r, accent, isLight, seed) {
  const rand = seededRand(seed);
  const ink = isLight ? '#0f172a' : '#eef4ff';
  const muted = isLight ? 'rgba(15,23,42,0.28)' : 'rgba(226,232,240,0.3)';
  ctx.save();

  switch (art) {
    case 'pentagon': {
      // Multi-sheeted pentagonal covering rings
      for (let ring = 0; ring < 4; ring++) {
        const rr = r * (0.3 + ring * 0.22);
        const rot = ring * 0.22 - Math.PI / 2;
        ctx.beginPath();
        for (let i = 0; i <= 5; i++) {
          const a = rot + (i * Math.PI * 2) / 5;
          const x = cx + Math.cos(a) * rr;
          const y = cy + Math.sin(a) * rr;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = ring % 2 === 0 ? accent : ink;
        ctx.globalAlpha = 0.85 - ring * 0.14;
        ctx.lineWidth = 2.4 - ring * 0.3;
        ctx.stroke();

        // Petals at vertices
        for (let i = 0; i < 5; i++) {
          const a = rot + (i * Math.PI * 2) / 5;
          const vx = cx + Math.cos(a) * rr;
          const vy = cy + Math.sin(a) * rr;
          ctx.beginPath();
          ctx.arc(vx, vy, 3.5, 0, Math.PI * 2);
          ctx.fillStyle = accent;
          ctx.fill();
        }
      }
      break;
    }

    case 'pid': {
      // Concentric damped PID interference waves
      const cols = 15;
      const rows = 11;
      const cellW = (r * 1.9) / cols;
      const cellH = (r * 1.45) / rows;
      const x0 = cx - (cols * cellW) / 2;
      const y0 = cy - (rows * cellH) / 2;
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const dx = i - (cols - 1) / 2;
          const dy = j - (rows - 1) / 2;
          const dist = Math.hypot(dx, dy);
          const v = Math.sin(dist * 1.15) * Math.exp(-dist * 0.14);
          const alpha = Math.max(0.08, Math.min(0.95, 0.45 + v * 0.55));
          ctx.fillStyle = v > 0 ? accent : ink;
          ctx.globalAlpha = alpha * (v > 0 ? 0.9 : 0.35);
          const pad = 2;
          ctx.beginPath();
          ctx.roundRect(
            x0 + i * cellW + pad,
            y0 + j * cellH + pad,
            cellW - pad * 2,
            cellH - pad * 2,
            3
          );
          ctx.fill();
        }
      }
      break;
    }

    case 'contours': {
      // Rugged 2D loss contours + curved quasi-Newton descent path
      for (let k = 1; k <= 7; k++) {
        ctx.beginPath();
        const rx = r * (0.16 * k);
        const ry = r * (0.11 * k);
        ctx.ellipse(cx + r * 0.15, cy - r * 0.05, rx, ry, -0.35, 0, Math.PI * 2);
        ctx.strokeStyle = k <= 3 ? accent : muted;
        ctx.globalAlpha = 0.78 - k * 0.07;
        ctx.lineWidth = k === 2 ? 2.2 : 1.3;
        ctx.stroke();
      }
      // Descent trajectory curve
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.85, cy + r * 0.55);
      ctx.bezierCurveTo(
        cx - r * 0.35,
        cy + r * 0.65,
        cx - r * 0.2,
        cy - r * 0.4,
        cx + r * 0.15,
        cy - r * 0.05
      );
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3.2;
      ctx.stroke();

      // Sample points along curve
      const pts = [
        [cx - r * 0.85, cy + r * 0.55],
        [cx - r * 0.42, cy + r * 0.36],
        [cx - r * 0.14, cy - r * 0.1],
        [cx + r * 0.15, cy - r * 0.05],
      ];
      pts.forEach(([px, py], idx) => {
        ctx.beginPath();
        ctx.arc(px, py, idx === pts.length - 1 ? 6 : 4, 0, Math.PI * 2);
        ctx.fillStyle = idx === pts.length - 1 ? ink : accent;
        ctx.fill();
      });
      break;
    }

    case 'entropy': {
      // Points on manifold with pairwise distance web
      const pts = [];
      const n = 14;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rand() * 0.35;
        const rad = r * (0.28 + rand() * 0.64);
        pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
      }
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
          if (d < r * 0.92) {
            ctx.beginPath();
            ctx.moveTo(pts[i][0], pts[i][1]);
            ctx.lineTo(pts[j][0], pts[j][1]);
            ctx.strokeStyle = accent;
            ctx.globalAlpha = Math.max(0.06, 0.5 - d / (r * 2));
            ctx.lineWidth = 1.2;
            ctx.stroke();
          }
        }
      }
      ctx.globalAlpha = 1;
      for (const [px, py] of pts) {
        ctx.beginPath();
        ctx.arc(px, py, 4.2, 0, Math.PI * 2);
        ctx.fillStyle = ink;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(px, py, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = accent;
        ctx.fill();
      }
      break;
    }

    case 'lattice':
    case 'penrose': {
      // Quasicrystal / Penrose star projection lines
      const dirs = art === 'penrose' ? 5 : 6;
      ctx.lineWidth = 1.4;
      for (let d = 0; d < dirs; d++) {
        const angle = (d * Math.PI) / dirs + 0.15;
        const nx = Math.cos(angle);
        const ny = Math.sin(angle);
        const px = -ny;
        const py = nx;
        for (let k = -3; k <= 3; k++) {
          const offset = (k + (d % 2 === 0 ? 0.18 : -0.11)) * (r * 0.25);
          ctx.beginPath();
          ctx.moveTo(cx + nx * offset - px * r * 1.1, cy + ny * offset - py * r * 1.1);
          ctx.lineTo(cx + nx * offset + px * r * 1.1, cy + ny * offset + py * r * 1.1);
          ctx.strokeStyle = k === 0 ? accent : muted;
          ctx.globalAlpha = k === 0 ? 0.85 : 0.45;
          ctx.stroke();
        }
      }
      // Highlight central star polygon
      ctx.globalAlpha = 0.95;
      ctx.beginPath();
      for (let i = 0; i <= dirs * 2; i++) {
        const a = (i * Math.PI) / dirs;
        const rr = i % 2 === 0 ? r * 0.56 : r * 0.26;
        const x = cx + Math.cos(a) * rr;
        const y = cy + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.6;
      ctx.stroke();
      break;
    }

    case 'knot': {
      // Trefoil knot with causal crossing highlights
      ctx.beginPath();
      const steps = 180;
      for (let i = 0; i <= steps; i++) {
        const t = (i / steps) * Math.PI * 2;
        const x = cx + (Math.sin(t) + 2 * Math.sin(2 * t)) * r * 0.31;
        const y = cy + (Math.cos(t) - 2 * Math.cos(2 * t)) * r * 0.31;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = accent;
      ctx.lineWidth = 4;
      ctx.globalAlpha = 0.92;
      ctx.stroke();

      // Light-cone diagonals
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = muted;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.9, cy - r * 0.9);
      ctx.lineTo(cx + r * 0.9, cy + r * 0.9);
      ctx.moveTo(cx + r * 0.9, cy - r * 0.9);
      ctx.lineTo(cx - r * 0.9, cy + r * 0.9);
      ctx.stroke();
      ctx.setLineDash([]);
      break;
    }

    case 'magnets': {
      // Grid of rotating magnetic dipoles
      const cols = 7;
      const rows = 5;
      const spX = (r * 1.8) / (cols - 1);
      const spY = (r * 1.3) / (rows - 1);
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const x = cx - r * 0.9 + i * spX;
          const y = cy - r * 0.65 + j * spY;
          const a = Math.atan2(y - cy, x - cx) + Math.PI * 0.5 + Math.sin(i * 0.7) * 0.4;
          const len = spX * 0.34;
          ctx.beginPath();
          ctx.moveTo(x - Math.cos(a) * len, y - Math.sin(a) * len);
          ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
          ctx.strokeStyle = accent;
          ctx.globalAlpha = 0.85;
          ctx.lineWidth = 2.4;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * len, y + Math.sin(a) * len, 3, 0, Math.PI * 2);
          ctx.fillStyle = ink;
          ctx.fill();
        }
      }
      break;
    }

    case 'orbits': {
      // Relativistic precessing rosette orbit
      ctx.beginPath();
      const steps = 320;
      for (let i = 0; i <= steps; i++) {
        const t = (i / steps) * Math.PI * 8;
        const rad = r * (0.48 + 0.36 * Math.cos(t * 0.87));
        const x = cx + Math.cos(t) * rad;
        const y = cy + Math.sin(t) * rad * 0.78;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.82;
      ctx.lineWidth = 1.9;
      ctx.stroke();

      // Central mass
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fillStyle = ink;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy, 15, 0, Math.PI * 2);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      break;
    }

    case 'primes': {
      // Orthogonal periodic prime exclusion waves
      const waves = [2, 3, 5, 7];
      waves.forEach((p, idx) => {
        const yBase = cy - r * 0.55 + idx * (r * 0.36);
        ctx.beginPath();
        for (let i = 0; i <= 120; i++) {
          const u = i / 120;
          const x = cx - r * 0.95 + u * r * 1.9;
          const y = yBase + Math.sin(u * Math.PI * 2 * p) * (r * 0.11);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = idx === 0 ? accent : ink;
        ctx.globalAlpha = 0.9 - idx * 0.16;
        ctx.lineWidth = idx === 0 ? 2.6 : 1.7;
        ctx.stroke();
      });
      break;
    }

    case 'ca':
    case 'markov':
    case 'cipher': {
      // Structured matrix / heatmap mosaic
      const cols = 12;
      const rows = 8;
      const wCell = (r * 1.9) / cols;
      const hCell = (r * 1.35) / rows;
      const x0 = cx - (cols * wCell) / 2;
      const y0 = cy - (rows * hCell) / 2;
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const v = rand();
          ctx.fillStyle = v > 0.62 ? accent : ink;
          ctx.globalAlpha = v > 0.62 ? 0.3 + v * 0.65 : 0.08 + v * 0.22;
          ctx.beginPath();
          ctx.roundRect(x0 + i * wCell + 2, y0 + j * hCell + 2, wCell - 4, hCell - 4, 3);
          ctx.fill();
        }
      }
      break;
    }

    case 'dihedral':
    case 'mesh': {
      // Wireframe triangulated shell
      const ring1 = [];
      const ring2 = [];
      const n = 8;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        ring1.push([cx + Math.cos(a) * r * 0.82, cy + Math.sin(a) * r * 0.62]);
        const b = a + Math.PI / n;
        ring2.push([cx + Math.cos(b) * r * 0.42, cy + Math.sin(b) * r * 0.34]);
      }
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.7;
      for (let i = 0; i < n; i++) {
        const next = (i + 1) % n;
        ctx.globalAlpha = 0.78;
        ctx.beginPath();
        ctx.moveTo(ring1[i][0], ring1[i][1]);
        ctx.lineTo(ring1[next][0], ring1[next][1]);
        ctx.lineTo(ring2[i][0], ring2[i][1]);
        ctx.closePath();
        ctx.stroke();

        ctx.globalAlpha = 0.5;
        ctx.beginPath();
        ctx.moveTo(ring2[i][0], ring2[i][1]);
        ctx.lineTo(ring2[next][0], ring2[next][1]);
        ctx.lineTo(cx, cy);
        ctx.stroke();
      }
      break;
    }

    case 'portals': {
      // Paired warp portals with connecting geodesics
      const lx = cx - r * 0.52;
      const rx = cx + r * 0.52;
      for (let k = -3; k <= 3; k++) {
        ctx.beginPath();
        ctx.moveTo(lx, cy + k * r * 0.14);
        ctx.quadraticCurveTo(cx, cy + k * r * 0.36, rx, cy - k * r * 0.14);
        ctx.strokeStyle = accent;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      [lx, rx].forEach((px, idx) => {
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.ellipse(px, cy, r * 0.18, r * 0.52, 0, 0, Math.PI * 2);
        ctx.strokeStyle = idx === 0 ? accent : ink;
        ctx.lineWidth = 3;
        ctx.stroke();
      });
      break;
    }

    case 'pisin':
    case 'certificates':
    case 'stream':
    case 'ladder':
    case 'circuits':
    case 'wells':
    default: {
      // Number theory / iterative convergence spiral & nodes
      ctx.beginPath();
      const steps = 160;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const a = u * Math.PI * 6;
        const rad = r * (0.1 + 0.82 * u);
        const x = cx + Math.cos(a) * rad;
        const y = cy + Math.sin(a) * rad * 0.8;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.82;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      for (let k = 1; k <= 7; k++) {
        const u = k / 7;
        const a = u * Math.PI * 6;
        const rad = r * (0.1 + 0.82 * u);
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad * 0.8, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = ink;
        ctx.globalAlpha = 0.95;
        ctx.fill();
      }
      break;
    }
  }

  ctx.restore();
}

/**
 * Paint a full high-DPI monolith/card canvas for an exploration.
 */
export function renderMathArtwork(canvas, entry, { isLight = false, showLabels = true } = {}) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const meta = getEntryMeta(entry);
  const accent = entry.accent || meta.accent;
  const seed = hashString(entry.id || entry.title || 'math');

  drawGridBg(ctx, w, h, accent, isLight);

  // Draw the bespoke mathematical visualization
  const motifCenterY = showLabels ? h * 0.43 : h * 0.5;
  const motifRadius = Math.min(w, h) * (showLabels ? 0.34 : 0.4);
  drawMotif(ctx, meta.art, w * 0.5, motifCenterY, motifRadius, accent, isLight, seed);

  if (showLabels) {
    // Top subtle badge pill (Domain + Formula)
    ctx.save();
    ctx.font = `600 ${Math.round(w * 0.029)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = accent;
    ctx.textAlign = 'left';
    ctx.fillText(meta.domainLabel.toUpperCase(), w * 0.06, h * 0.09);

    ctx.textAlign = 'right';
    ctx.fillStyle = isLight ? 'rgba(15,23,42,0.62)' : 'rgba(226,232,240,0.68)';
    ctx.fillText(meta.formula, w * 0.94, h * 0.09);

    // Bottom gradient scrim for crisp title legibility
    const scrim = ctx.createLinearGradient(0, h * 0.65, 0, h);
    scrim.addColorStop(0, 'rgba(0,0,0,0)');
    scrim.addColorStop(1, isLight ? 'rgba(241,245,249,0.94)' : 'rgba(6,8,18,0.92)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, h * 0.65, w, h * 0.35);

    // Title
    ctx.textAlign = 'left';
    ctx.fillStyle = isLight ? '#0f172a' : '#f8fafc';
    const titleSize = Math.round(w * 0.052);
    ctx.font = `700 ${titleSize}px "Fraunces", Georgia, serif`;
    const title = entry.title || entry.id;
    const maxW = w * 0.88;
    const words = title.split(/\s+/);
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
    const displayLines = lines.slice(0, 2);
    const baseY = h * 0.87 - (displayLines.length - 1) * titleSize * 1.15;
    displayLines.forEach((ln, i) => {
      ctx.fillText(ln, w * 0.06, baseY + i * titleSize * 1.18, maxW);
    });

    // Subtle accent bar at bottom edge
    ctx.fillStyle = accent;
    ctx.fillRect(w * 0.06, h * 0.94, w * 0.18, 3);
    ctx.restore();
  }
}

const THUMB_CACHE = new Map();

export function getThumbDataUrl(entry, { isLight = false, width = 440, height = 260 } = {}) {
  const key = `${entry.id}:${isLight ? 'L' : 'D'}:${width}x${height}`;
  if (THUMB_CACHE.has(key)) return THUMB_CACHE.get(key);
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  renderMathArtwork(c, entry, { isLight, showLabels: false });
  const url = c.toDataURL('image/png');
  THUMB_CACHE.set(key, url);
  return url;
}

export function clearThumbCache() {
  THUMB_CACHE.clear();
}
