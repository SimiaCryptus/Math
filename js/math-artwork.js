/**
 * js/math-artwork.js
 *
 * Tactile "living paper" card renderer, domain swimlanes, research thread
 * connections, and 26 distinct time-animated mathematical ink diagrams for the
 * Mathematical Explorations 3D Cyberpunk Pinboard.
 */

export const BOARD_COLUMNS = [
  { id: 'geometry', label: '01 // GEOMETRY & TOPOLOGY', accent: '#38bdf8' },
  { id: 'dynamics', label: '02 // DYNAMICS & PHYSICS', accent: '#2dd4bf' },
  { id: 'optimization', label: '03 // OPTIMIZATION', accent: '#f472b6' },
  { id: 'number-theory', label: '04 // NUMBER THEORY', accent: '#fbbf24' },
  { id: 'information', label: '05 // INFORMATION & CRYPTO', accent: '#a78bfa' },
];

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
  ['markov-analysis', 'static-secrets'],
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
    art: 'qqn',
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
    art: 'rcc',
  },
  'irrational-lattice': {
    accent: '#34d399',
    domain: 'geometry',
    domainLabel: 'Geometry',
    formula: 'ℚ(√D) ↦ ℤᵈ',
    art: 'irrational',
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
    art: 'nam',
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
    art: 'layered-ca',
  },
  gravity: {
    accent: '#818cf8',
    domain: 'dynamics',
    domainLabel: 'Physics',
    formula: 'F(t) = G m₁m₂ / r(t − r/c)²',
    art: 'gravity',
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
    art: 'secrets',
  },
  'optimization-mechanics': {
    accent: '#f43f5e',
    domain: 'optimization',
    domainLabel: 'Optimization',
    formula: 'θₜ₊₁ = θₜ − η H⁻¹∇L(θₜ)',
    art: 'opt-race',
  },
  'nam-calculator': {
    accent: '#eab308',
    domain: 'number-theory',
    domainLabel: 'Number Theory',
    formula: 'VM(x) ⊕ VM(y) → stream',
    art: 'nam-calc',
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
    art: 'no3inline',
  },
  'gravitic-portals': {
    accent: '#a855f7',
    domain: 'dynamics',
    domainLabel: 'Physics',
    formula: 'g_μν : Portal A ↔ B',
    art: 'portals',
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
    art: 'slingshot',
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
    art: 'irrational',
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
 * Draw a unique, immediately recognizable animated mathematical diagram
 * inside `(x, y, w, h)` at time `t` (seconds).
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

  const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, r * 1.6);
  glow.addColorStop(0, `${accent}${darkPaper ? '2c' : '22'}`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x, y, w, h);

  switch (meta.art) {
    case 'pentagon': {
      // Multi-sheeted pentagonal rosette with branch cut
      for (let sheet = 0; sheet < 3; sheet++) {
        const rr = r * (0.42 + sheet * 0.25);
        const rot = sheet * 0.36 + t * (sheet % 2 === 0 ? 0.25 : -0.18) - Math.PI / 2;
        ctx.beginPath();
        for (let i = 0; i <= 5; i++) {
          const a = rot + (i * Math.PI * 2) / 5;
          const px = cx + Math.cos(a) * rr;
          const py = cy + Math.sin(a) * rr;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.fillStyle = `${accent}${sheet === 0 ? '26' : '12'}`;
        ctx.fill();
        ctx.strokeStyle = sheet === 1 ? '#fbbf24' : accent;
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }
      // Dashed branch cut from center
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(x + w - 16, cy);
      ctx.stroke();
      ctx.setLineDash([]);
      break;
    }

    case 'pid': {
      // Cellular wave pool + live PID step-response curve at bottom
      const cols = 16;
      const rows = 6;
      const cw = (w * 0.9) / cols;
      const ch = (h * 0.56) / rows;
      const x0 = cx - (cols * cw) / 2;
      const y0 = y + 10;
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const dist = Math.hypot(i - (cols - 1) / 2, j - (rows - 1) / 2);
          const wave = Math.sin(dist * 1.1 - t * 3.1) * Math.exp(-dist * 0.12);
          ctx.fillStyle = wave > 0 ? accent : '#f472b6';
          ctx.globalAlpha = Math.max(0.08, Math.abs(wave) * 0.85);
          ctx.fillRect(x0 + i * cw + 1.5, y0 + j * ch + 1.5, cw - 3, ch - 3);
        }
      }
      ctx.globalAlpha = 1;
      // Underdamped step response curve
      const baseY = y + h * 0.82;
      ctx.strokeStyle = faint;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(x + 14, baseY);
      ctx.lineTo(x + w - 14, baseY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      for (let i = 0; i <= 80; i++) {
        const u = i / 80;
        const px = x + 14 + u * (w - 28);
        const py = baseY - Math.exp(-u * 3.4) * Math.cos(u * 15 - t * 2) * (h * 0.14);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      break;
    }

    case 'qqn': {
      // Topographic contour valley + quadratic Bezier search curve with tangent handle
      for (let k = 1; k <= 6; k++) {
        ctx.beginPath();
        ctx.ellipse(
          cx + r * 0.35,
          cy - r * 0.08,
          r * 0.22 * k,
          r * 0.13 * k,
          -0.35,
          0,
          Math.PI * 2
        );
        ctx.strokeStyle = k <= 2 ? accent : faint;
        ctx.lineWidth = k === 2 ? 2 : 1.1;
        ctx.stroke();
      }
      const p0 = [x + w * 0.12, y + h * 0.78];
      const p1 = [cx - r * 0.1, y + h * 0.14];
      const p2 = [cx + r * 0.35, cy - r * 0.08];
      // Control polygon
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.lineTo(p1[0], p1[1]);
      ctx.lineTo(p2[0], p2[1]);
      ctx.stroke();
      ctx.setLineDash([]);
      // Quadratic arc
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.quadraticCurveTo(p1[0], p1[1], p2[0], p2[1]);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.stroke();
      const u = (t * 0.38) % 1;
      const omt = 1 - u;
      const qx = omt * omt * p0[0] + 2 * omt * u * p1[0] + u * u * p2[0];
      const qy = omt * omt * p0[1] + 2 * omt * u * p1[1] + u * u * p2[1];
      ctx.beginPath();
      ctx.arc(qx, qy, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = ink;
      ctx.fill();
      break;
    }

    case 'opt-race': {
      // 4 colored optimizers racing downhill (GD, Adam, L-BFGS, QQN)
      for (let k = 1; k <= 5; k++) {
        ctx.beginPath();
        ctx.ellipse(x + w * 0.76, cy, r * 0.24 * k, r * 0.16 * k, 0.2, 0, Math.PI * 2);
        ctx.strokeStyle = faint;
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
      const racers = [
        { color: '#38bdf8', amp: 18, freq: 14, speed: 0.45 },
        { color: '#fbbf24', amp: 10, freq: 7, speed: 0.68 },
        { color: '#4ade80', amp: 5, freq: 4, speed: 0.85 },
        { color: '#f43f5e', amp: 2, freq: 2, speed: 1.0 },
      ];
      racers.forEach((rc, idx) => {
        const prog = Math.min(1, (t * 0.35 * rc.speed + idx * 0.08) % 1.15);
        ctx.beginPath();
        for (let i = 0; i <= 40; i++) {
          const u = (i / 40) * prog;
          const px = x + w * 0.1 + u * w * 0.66;
          const py =
            y +
            h * (0.2 + idx * 0.18) * (1 - u) +
            cy * u +
            Math.sin(u * rc.freq) * rc.amp * (1 - u);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = rc.color;
        ctx.lineWidth = 2.4;
        ctx.stroke();
      });
      break;
    }

    case 'entropy': {
      // Pairwise distance web + live Shannon entropy histogram bars on right
      const webCx = x + w * 0.35;
      const pts = [];
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + Math.sin(t * 0.7 + i) * 0.16;
        const rr = r * (0.35 + (i % 3) * 0.25);
        pts.push([webCx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
      }
      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          ctx.beginPath();
          ctx.moveTo(pts[i][0], pts[i][1]);
          ctx.lineTo(pts[j][0], pts[j][1]);
          ctx.strokeStyle = accent;
          ctx.globalAlpha = 0.26;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      for (const [px, py] of pts) {
        ctx.beginPath();
        ctx.arc(px, py, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = ink;
        ctx.fill();
      }
      // Histogram bars on right
      const bx0 = x + w * 0.64;
      const bw = (w * 0.28) / 8;
      for (let k = 0; k < 8; k++) {
        const bh = h * (0.18 + 0.52 * Math.abs(Math.sin(k * 0.7 + t * 0.9)));
        ctx.fillStyle = k % 2 === 0 ? accent : '#38bdf8';
        ctx.globalAlpha = 0.82;
        ctx.fillRect(bx0 + k * bw, y + h - 14 - bh, bw - 3, bh);
      }
      ctx.globalAlpha = 1;
      break;
    }

    case 'irrational': {
      // Sheared integer grid snapping to Q(sqrt(D)) aperiodic points
      const step = 28;
      const shear = 0.22 + Math.sin(t * 0.7) * 0.08;
      for (let gx = -5; gx <= 5; gx++) {
        for (let gy = -3; gy <= 3; gy++) {
          const px = cx + (gx + gy * shear) * step;
          const py = cy + (gy - gx * shear * 0.6) * step;
          const snx = cx + Math.round(gx + gy * shear) * step;
          const sny = cy + Math.round(gy - gx * shear * 0.6) * step;
          ctx.strokeStyle = faint;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(snx, sny);
          ctx.stroke();
          ctx.fillStyle = accent;
          ctx.beginPath();
          ctx.arc(px, py, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case 'penrose': {
      // 5-fold P3 Penrose star of thick & thin rhombuses
      const rot = t * 0.16;
      for (let i = 0; i < 10; i++) {
        const a = rot + (i * Math.PI) / 5;
        const thick = i % 2 === 0;
        const spread = thick ? 0.34 : 0.18;
        const len = r * (thick ? 0.98 : 0.85);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a - spread) * len * 0.65, cy + Math.sin(a - spread) * len * 0.65);
        ctx.lineTo(cx + Math.cos(a) * len * 1.15, cy + Math.sin(a) * len * 1.15);
        ctx.lineTo(cx + Math.cos(a + spread) * len * 0.65, cy + Math.sin(a + spread) * len * 0.65);
        ctx.closePath();
        ctx.fillStyle = thick ? `${accent}44` : 'rgba(251,191,36,0.34)';
        ctx.fill();
        ctx.strokeStyle = thick ? accent : '#fbbf24';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      break;
    }

    case 'knot': {
      // Trefoil knot + Minkowski light cones + causal crossing dots
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = faint;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(x + 16, y + 10);
      ctx.lineTo(x + w - 16, y + h - 10);
      ctx.moveTo(x + w - 16, y + 10);
      ctx.lineTo(x + 16, y + h - 10);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      for (let i = 0; i <= 140; i++) {
        const u = (i / 140) * Math.PI * 2;
        const px = cx + (Math.sin(u + t * 0.45) + 2 * Math.sin(2 * u)) * r * 0.32;
        const py = cy + (Math.cos(u) - 2 * Math.cos(2 * u - t * 0.35)) * r * 0.3;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3.8;
      ctx.stroke();

      // 3 causal crossing markers
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI * 2) / 3 + t * 0.25;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * r * 0.42, cy + Math.sin(a) * r * 0.42, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = k === 0 ? '#f43f5e' : '#38bdf8';
        ctx.fill();
      }
      break;
    }

    case 'magnets': {
      // Red/Blue polarized compass dipoles swirling in a field
      const cols = 7;
      const rows = 4;
      const spX = (w * 0.82) / (cols - 1);
      const spY = (h * 0.72) / (rows - 1);
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const px = x + w * 0.09 + i * spX;
          const py = y + h * 0.14 + j * spY;
          const a = Math.atan2(py - cy, px - cx) + t * 0.9 + Math.sin(i * 0.7 + t) * 0.45;
          const len = spX * 0.34;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len);
          ctx.strokeStyle = '#ef4444';
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px - Math.cos(a) * len, py - Math.sin(a) * len);
          ctx.strokeStyle = '#3b82f6';
          ctx.stroke();
        }
      }
      break;
    }

    case 'layered-ca': {
      // Green Life clusters + glowing cyan Langton's Ant highway path
      const cols = 18;
      const rows = 9;
      const cw = (w * 0.9) / cols;
      const ch = (h * 0.84) / rows;
      const x0 = cx - (cols * cw) / 2;
      const y0 = cy - (rows * ch) / 2;
      const step = Math.floor(t * 3);
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const v = rand();
          const diag = Math.abs(i - j * 2) <= 1;
          if (diag) {
            ctx.fillStyle = '#38bdf8';
            ctx.globalAlpha = 0.78;
          } else if (v > 0.68) {
            ctx.fillStyle = accent;
            ctx.globalAlpha = (i + j + step) % 3 === 0 ? 0.9 : 0.42;
          } else {
            continue;
          }
          ctx.fillRect(x0 + i * cw + 1.5, y0 + j * ch + 1.5, cw - 3, ch - 3);
        }
      }
      ctx.globalAlpha = 1;
      break;
    }

    case 'gravity': {
      // Retarded-time wave ripples + precessing binary rosette
      for (let k = 1; k <= 4; k++) {
        const rr = (r * 0.35 * k + t * 18) % (r * 1.45);
        ctx.beginPath();
        ctx.arc(cx, cy, rr, 0, Math.PI * 2);
        ctx.strokeStyle = accent;
        ctx.globalAlpha = Math.max(0.05, 0.5 - rr / (r * 1.6));
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      for (let i = 0; i <= 180; i++) {
        const u = (i / 180) * Math.PI * 6;
        const rad = r * (0.45 + 0.38 * Math.cos(u * 0.84));
        const px = cx + Math.cos(u + t * 0.25) * rad * 1.25;
        const py = cy + Math.sin(u + t * 0.25) * rad * 0.82;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, 7, 0, Math.PI * 2);
      ctx.fillStyle = ink;
      ctx.fill();
      break;
    }

    case 'slingshot': {
      // Rotating binary wells + hyperbolic slingshot trajectory shooting right
      const a = t * 1.1;
      const b1 = [cx + Math.cos(a) * r * 0.45, cy + Math.sin(a) * r * 0.36];
      const b2 = [cx - Math.cos(a) * r * 0.45, cy - Math.sin(a) * r * 0.36];
      [b1, b2].forEach(([bx, by]) => {
        ctx.beginPath();
        ctx.arc(bx, by, 7, 0, Math.PI * 2);
        ctx.fillStyle = accent;
        ctx.fill();
      });
      // Slingshot hyperbola
      ctx.beginPath();
      ctx.moveTo(x + 14, y + h * 0.78);
      ctx.bezierCurveTo(
        cx - r * 0.2,
        y + h * 0.72,
        cx + r * 0.1,
        y + h * 0.18,
        x + w - 14,
        y + h * 0.16
      );
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      break;
    }

    case 'portals': {
      // Twin orange & cyan portals with particles warping across
      const lx = cx - r * 0.82;
      const rx = cx + r * 0.82;
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath();
        ctx.moveTo(lx, cy + k * r * 0.18);
        ctx.quadraticCurveTo(
          cx,
          cy + k * r * 0.34 + Math.sin(t * 1.6 + k) * 10,
          rx,
          cy - k * r * 0.18
        );
        ctx.strokeStyle = accent;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.ellipse(lx, cy, r * 0.2, r * 0.58, 0, 0, Math.PI * 2);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(rx, cy, r * 0.2, r * 0.58, 0, 0, Math.PI * 2);
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 3.2;
      ctx.stroke();
      break;
    }

    case 'markov': {
      // Token-by-token surprise heatmap pills with forward/backward arrows
      const tokens = 9;
      const tw = (w * 0.86) / tokens;
      const palette = ['#38bdf8', '#2dd4bf', '#fbbf24', '#fb7185', '#f43f5e'];
      for (let row = 0; row < 3; row++) {
        const ty = y + h * (0.2 + row * 0.26);
        for (let i = 0; i < tokens; i++) {
          const surprise = (Math.sin(i * 1.3 + row * 2 + t * 1.2) + 1) * 0.5;
          const col = palette[Math.min(4, Math.floor(surprise * 5))];
          ctx.fillStyle = col;
          ctx.globalAlpha = 0.3 + surprise * 0.65;
          ctx.beginPath();
          ctx.roundRect(x + w * 0.07 + i * tw + 2, ty, tw - 5, h * 0.16, 4);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      break;
    }

    case 'circuits': {
      // Arithmetic expression DAG: (1+1) x (1+1+1) -> 6 -> 12
      const nodes = [
        { x: x + w * 0.16, y: y + h * 0.28, label: '1' },
        { x: x + w * 0.16, y: y + h * 0.72, label: '1' },
        { x: x + w * 0.42, y: y + h * 0.34, label: '+' },
        { x: x + w * 0.42, y: y + h * 0.68, label: '+' },
        { x: x + w * 0.68, y: cy, label: '×' },
        { x: x + w * 0.88, y: cy, label: 'n' },
      ];
      const edges = [
        [0, 2],
        [1, 2],
        [0, 3],
        [1, 3],
        [2, 4],
        [3, 4],
        [4, 5],
      ];
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      edges.forEach(([a, b], idx) => {
        ctx.beginPath();
        ctx.moveTo(nodes[a].x, nodes[a].y);
        ctx.lineTo(nodes[b].x, nodes[b].y);
        ctx.stroke();
        // Traveling pulse dot
        const u = (t * 0.65 + idx * 0.17) % 1;
        ctx.beginPath();
        ctx.arc(
          nodes[a].x + (nodes[b].x - nodes[a].x) * u,
          nodes[a].y + (nodes[b].y - nodes[a].y) * u,
          3.2,
          0,
          Math.PI * 2
        );
        ctx.fillStyle = ink;
        ctx.fill();
      });
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      nodes.forEach((nd) => {
        ctx.beginPath();
        ctx.arc(nd.x, nd.y, 13, 0, Math.PI * 2);
        ctx.fillStyle = darkPaper ? '#1e293b' : '#ffffff';
        ctx.fill();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = ink;
        ctx.fillText(nd.label, nd.x, nd.y + 1);
      });
      break;
    }

    case 'mesh': {
      // Outer shrink-wrapping cyan mesh hull + inner red keep-out core
      const n = 10;
      const shrink = 0.72 + Math.sin(t * 1.4) * 0.14;
      ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        const rr = r * shrink * (0.9 + 0.18 * Math.cos(a * 3));
        const px = cx + Math.cos(a) * rr * 1.3;
        const py = cy + Math.sin(a) * rr * 0.9;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      // Keep-out inner core
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 0.56, r * 0.42, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(244,63,94,0.28)';
      ctx.fill();
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 2;
      ctx.stroke();
      break;
    }

    case 'dihedral': {
      // Shaded origami polyhedron with fold-angle heat edges
      const n = 6;
      const outer = [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + t * 0.22;
        outer.push([cx + Math.cos(a) * r * 1.12, cy + Math.sin(a) * r * 0.85]);
      }
      for (let i = 0; i < n; i++) {
        const next = (i + 1) % n;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(outer[i][0], outer[i][1]);
        ctx.lineTo(outer[next][0], outer[next][1]);
        ctx.closePath();
        ctx.fillStyle = `${accent}${i % 2 === 0 ? '38' : '18'}`;
        ctx.fill();
        ctx.strokeStyle = i % 2 === 0 ? accent : '#f472b6';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
      break;
    }

    case 'primes': {
      // Orthogonal periodic prime exclusion waves + vertical prime gap beams
      const primes = [2, 3, 5, 7];
      primes.forEach((p, idx) => {
        const yBase = y + h * (0.2 + idx * 0.2);
        ctx.beginPath();
        for (let i = 0; i <= 90; i++) {
          const u = i / 90;
          const px = x + w * 0.06 + u * w * 0.88;
          const py = yBase + Math.sin(u * Math.PI * 2 * p - t * (1 + idx * 0.25)) * (h * 0.075);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = idx === 0 ? accent : ink;
        ctx.globalAlpha = 0.86 - idx * 0.16;
        ctx.lineWidth = idx === 0 ? 2.4 : 1.5;
        ctx.stroke();
      });
      // Vertical prime survival beams
      ctx.globalAlpha = 0.45;
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      [0.24, 0.41, 0.62, 0.79].forEach((u) => {
        ctx.beginPath();
        ctx.moveTo(x + w * u, y + 8);
        ctx.lineTo(x + w * u, y + h - 8);
        ctx.stroke();
      });
      ctx.globalAlpha = 1;
      break;
    }

    case 'secrets': {
      // Encrypted cipher blocks with a sweeping decryption laser beam
      const sweepX = x + ((t * 52) % w);
      const cols = 12;
      const rows = 5;
      const cw = (w * 0.88) / cols;
      const ch = (h * 0.78) / rows;
      const x0 = cx - (cols * cw) / 2;
      const y0 = cy - (rows * ch) / 2;
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const bx = x0 + i * cw;
          const revealed = bx < sweepX;
          ctx.fillStyle = revealed ? accent : ink;
          ctx.globalAlpha = revealed ? 0.65 : 0.18;
          ctx.fillRect(bx + 2, y0 + j * ch + 2, cw - 4, ch - 4);
        }
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(sweepX, y + 6);
      ctx.lineTo(sweepX, y + h - 6);
      ctx.stroke();
      break;
    }

    case 'pw-entropy': {
      // Bit-entropy gauge bars + glowing strength meter
      const bars = 16;
      const bw = (w * 0.86) / bars;
      for (let i = 0; i < bars; i++) {
        const u = i / bars;
        const bh = h * (0.16 + 0.56 * u) * (0.9 + 0.1 * Math.sin(t * 2 + i));
        ctx.fillStyle = u < 0.35 ? '#f43f5e' : u < 0.7 ? '#fbbf24' : accent;
        ctx.fillRect(x + w * 0.07 + i * bw + 2, y + h - 18 - bh, bw - 4, bh);
      }
      break;
    }

    case 'no3inline': {
      // n x n grid with collinearity check lines & 2n glowing snapped points
      const n = 5;
      const sp = Math.min(w * 0.75, h * 0.78) / (n - 1);
      const x0 = cx - ((n - 1) * sp) / 2;
      const y0 = cy - ((n - 1) * sp) / 2;
      ctx.strokeStyle = faint;
      ctx.lineWidth = 1;
      for (let i = 0; i < n; i++) {
        ctx.beginPath();
        ctx.moveTo(x0 + i * sp, y0);
        ctx.lineTo(x0 + i * sp, y0 + (n - 1) * sp);
        ctx.moveTo(x0, y0 + i * sp);
        ctx.lineTo(x0 + (n - 1) * sp, y0 + i * sp);
        ctx.stroke();
      }
      const coords = [
        [0, 1],
        [0, 3],
        [1, 0],
        [1, 4],
        [2, 2],
        [3, 0],
        [3, 4],
        [4, 1],
        [4, 3],
      ];
      coords.forEach(([gx, gy], idx) => {
        const pulse = 4.2 + Math.sin(t * 2.2 + idx) * 1.1;
        ctx.beginPath();
        ctx.arc(x0 + gx * sp, y0 + gy * sp, pulse, 0, Math.PI * 2);
        ctx.fillStyle = accent;
        ctx.fill();
      });
      break;
    }

    case 'rcc': {
      // 3-tier cost class bars (RC1 / RC2 / RC3) converging inside an epsilon funnel
      const tiers = [
        { label: 'RC₁', y: y + h * 0.24, frac: 0.32, col: '#4ade80' },
        { label: 'RC₂', y: y + h * 0.5, frac: 0.58, col: '#fbbf24' },
        { label: 'RC₃', y: y + h * 0.76, frac: 0.84, col: '#f43f5e' },
      ];
      ctx.font = '700 13px "JetBrains Mono", monospace';
      tiers.forEach((tr, i) => {
        const bw = w * 0.68 * tr.frac * (0.94 + 0.06 * Math.sin(t * 1.6 + i));
        ctx.fillStyle = ink;
        ctx.fillText(tr.label, x + 18, tr.y + 4);
        ctx.fillStyle = tr.col;
        ctx.beginPath();
        ctx.roundRect(x + 56, tr.y - 9, bw, 18, 5);
        ctx.fill();
      });
      break;
    }

    case 'pisin': {
      // Cobweb iteration x_{n+1} = x_n + sin(x_n) zooming cubically into pi
      ctx.strokeStyle = faint;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x + 18, y + h - 18);
      ctx.lineTo(x + w - 18, y + 18);
      ctx.stroke();

      ctx.beginPath();
      for (let i = 0; i <= 80; i++) {
        const u = i / 80;
        const val = u * Math.PI * 1.35;
        const px = x + 18 + u * (w - 36);
        const py = y + h - 18 - ((val + Math.sin(val)) / (Math.PI * 1.35)) * (h - 36);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Target pi marker
      const piU = 1 / 1.35;
      ctx.beginPath();
      ctx.arc(
        x + 18 + piU * (w - 36),
        y + h - 18 - piU * (h - 36),
        6 + Math.sin(t * 2.5) * 1.5,
        0,
        Math.PI * 2
      );
      ctx.fillStyle = '#fb923c';
      ctx.fill();
      break;
    }

    case 'nam':
    case 'nam-calc': {
      // Scrolling infinite digit stream tape
      const digits = '3.14159265358979323846264338327950288';
      const shift = Math.floor(t * 3.5) % digits.length;
      const slice = (digits + digits).slice(shift, shift + 16);
      ctx.font = '700 22px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const step = (w * 0.86) / 10;
      for (let i = 0; i < 10; i++) {
        const bx = x + w * 0.07 + i * step + step * 0.5;
        ctx.fillStyle =
          i === 0 ? `${accent}44` : darkPaper ? 'rgba(30,41,59,0.7)' : 'rgba(255,255,255,0.8)';
        ctx.strokeStyle = i === 0 ? accent : faint;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(bx - step * 0.42, cy - 22, step * 0.84, 44, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = i === 0 ? accent : ink;
        ctx.fillText(slice[i], bx, cy + 1);
      }
      if (meta.art === 'nam-calc') {
        ctx.font = '700 11px "JetBrains Mono", monospace';
        ctx.fillStyle = accent;
        ctx.fillText('TRI-STATE: TRUE | FALSE | PENDING', cx, y + h - 16);
      }
      break;
    }

    case 'ladder':
    default: {
      // Ascending number system extension ladder N -> Z -> Q -> R -> C
      const rungs = ['ℕ', 'ℤ', 'ℚ', 'ℝ', 'ℂ'];
      const sw = (w * 0.82) / rungs.length;
      ctx.font = '700 18px "Fraunces", georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      rungs.forEach((sym, i) => {
        const bx = x + w * 0.09 + i * sw + sw * 0.5;
        const by = y + h * (0.78 - i * 0.14);
        const active = Math.floor(t * 1.4) % rungs.length === i;
        ctx.fillStyle = active ? accent : `${accent}33`;
        ctx.beginPath();
        ctx.roundRect(bx - sw * 0.38, by - 16, sw * 0.76, 32, 7);
        ctx.fill();
        ctx.fillStyle = active ? '#090c18' : ink;
        ctx.fillText(sym, bx, by + 1);
      });
      break;
    }
  }

  ctx.restore();
}

/**
 * Paint the static tactile paper card base (offscreen cacheable).
 * Differentiates Interactive Labs vs Long-Form Essays and badges VIDEO / PAPER / DEMO.
 */
export function renderPaperCardBase(canvas, entry, { darkPaper = false } = {}) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { x: 20, y: 68, w: 472, h: 170 };
  const w = canvas.width;
  const h = canvas.height;
  const meta = getEntryMeta(entry);
  const accent = entry.accent || meta.accent;
  const isEssay = entry.category === 'essay';

  // Paper surface: Essays have warmer archival parchment; Labs have crisp engineering index card
  const bg = ctx.createLinearGradient(0, 0, w, h);
  if (darkPaper) {
    bg.addColorStop(0, isEssay ? '#1f1b2e' : '#162033');
    bg.addColorStop(1, isEssay ? '#151221' : '#0f1626');
  } else {
    bg.addColorStop(0, isEssay ? '#fbf2dc' : '#f8f9fc');
    bg.addColorStop(1, isEssay ? '#f2e3c2' : '#eaeff7');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle graph-paper (Labs) vs ruled-notebook (Essays) lines
  ctx.save();
  ctx.strokeStyle = darkPaper ? 'rgba(148, 163, 184, 0.08)' : 'rgba(51, 65, 85, 0.07)';
  ctx.lineWidth = 1;
  const step = 22;
  if (!isEssay) {
    for (let gx = step; gx < w; gx += step) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }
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
  ctx.fillRect(0, 0, w, 8);

  // Header divider line
  ctx.fillStyle = `${accent}${darkPaper ? '55' : '66'}`;
  ctx.fillRect(0, 54, w, 1.5);

  // Header metadata: domain stamp & formula
  ctx.save();
  ctx.font = '700 13px "JetBrains Mono", monospace';
  ctx.fillStyle = darkPaper ? accent : '#0f172a';
  ctx.textAlign = 'left';
  ctx.fillText(`${isEssay ? 'ESSAY' : 'LAB'} · ${meta.domainLabel.toUpperCase()}`, 22, 35);

  ctx.textAlign = 'right';
  ctx.fillStyle = darkPaper ? 'rgba(226,232,240,0.68)' : 'rgba(30,41,59,0.66)';
  ctx.font = '600 13px "JetBrains Mono", monospace';
  ctx.fillText(meta.formula, w - 22, 35);
  ctx.restore();

  // Living ink / live video recessed viewport
  const inkBox = { x: 20, y: 66, w: w - 40, h: Math.round(h * 0.5) };
  ctx.save();
  ctx.fillStyle = darkPaper ? 'rgba(8, 12, 24, 0.55)' : 'rgba(255, 255, 255, 0.72)';
  ctx.strokeStyle = darkPaper ? 'rgba(148, 163, 184, 0.18)' : 'rgba(15, 23, 42, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(inkBox.x, inkBox.y, inkBox.w, inkBox.h, 8);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Card title
  ctx.save();
  const titleY = inkBox.y + inkBox.h + 28;
  ctx.fillStyle = darkPaper ? '#f8fafc' : '#0f172a';
  ctx.font = '700 21px "Fraunces", georgia, serif';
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
    ctx.fillText(ln, 22, titleY + i * 24, maxW);
  });

  // Bottom badges (▶ VIDEO / PAPER / DEMO)
  const tags = [];
  if (entry.video) tags.push({ text: '▶ VIDEO', strong: true });
  if (entry.paper) tags.push({ text: 'PAPER', strong: false });
  if (entry.demo) tags.push({ text: 'DEMO', strong: false });
  if (tags.length) {
    ctx.font = '700 11px "JetBrains Mono", monospace';
    let tx = 22;
    const ty = h - 14;
    for (const tag of tags) {
      const tw = ctx.measureText(tag.text).width + 14;
      ctx.fillStyle = tag.strong ? accent : `${accent}${darkPaper ? '2e' : '22'}`;
      ctx.beginPath();
      ctx.roundRect(tx, ty - 13, tw, 18, 4);
      ctx.fill();
      ctx.fillStyle = tag.strong ? '#090c18' : darkPaper ? accent : '#0f172a';
      ctx.fillText(tag.text, tx + 7, ty);
      tx += tw + 6;
    }
  }

  // Subtle folded paper corner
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

const THUMB_CACHE = new Map();

export function getThumbDataUrl(entry, { darkPaper = false, width = 440, height = 220 } = {}) {
  const key = `${entry.id}:${darkPaper ? 'D' : 'P'}:${width}x${height}`;
  if (THUMB_CACHE.has(key)) return THUMB_CACHE.get(key);
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  ctx.fillStyle = darkPaper ? '#12192b' : '#f8f9fc';
  ctx.fillRect(0, 0, width, height);
  drawLivingInk(ctx, entry, 0, 0, width, height, 1.2, { darkPaper });
  const url = c.toDataURL('image/png');
  THUMB_CACHE.set(key, url);
  return url;
}

export function clearThumbCache() {
  THUMB_CACHE.clear();
}
