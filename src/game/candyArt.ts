import { CANDY_META, type CandyColor, type SpecialType } from './types';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function drawBoardCell(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  isAlt: boolean,
  ice: number
): void {
  const pad = size * 0.045;
  const r = size * 0.22;
  drawRoundedRect(ctx, x + pad, y + pad, size - pad * 2, size - pad * 2, r);
  ctx.fillStyle = isAlt ? 'rgba(255, 255, 255, 0.105)' : 'rgba(255, 255, 255, 0.055)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.lineWidth = Math.max(1, size * 0.018);
  ctx.stroke();

  if (ice > 0) {
    const ipad = size * 0.055;
    drawRoundedRect(ctx, x + ipad, y + ipad, size - ipad * 2, size - ipad * 2, r * 0.9);
    const grad = ctx.createLinearGradient(x, y, x + size, y + size);
    if (ice === 1) {
      grad.addColorStop(0, 'rgba(186, 240, 255, 0.42)');
      grad.addColorStop(0.5, 'rgba(110, 206, 255, 0.22)');
      grad.addColorStop(1, 'rgba(195, 244, 255, 0.46)');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(210, 246, 255, 0.72)';
      ctx.lineWidth = Math.max(1.4, size * 0.032);
      ctx.stroke();
    } else {
      grad.addColorStop(0, 'rgba(220, 250, 255, 0.72)');
      grad.addColorStop(0.5, 'rgba(98, 198, 255, 0.56)');
      grad.addColorStop(1, 'rgba(220, 250, 255, 0.76)');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.lineWidth = Math.max(2, size * 0.048);
      ctx.stroke();
      // Diagonal ice facet sheen
      ctx.beginPath();
      ctx.moveTo(x + size * 0.18, y + size * 0.62);
      ctx.lineTo(x + size * 0.62, y + size * 0.18);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = Math.max(1.5, size * 0.03);
      ctx.stroke();
    }
  }
}

export function drawFrostingBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  strength: number
): void {
  const pad = size * 0.065;
  const w = size - pad * 2;
  const h = size - pad * 2;
  const r = size * 0.2;

  ctx.save();
  // Drop shadow
  drawRoundedRect(ctx, x + pad, y + pad + size * 0.04, w, h, r);
  ctx.fillStyle = 'rgba(18, 10, 24, 0.42)';
  ctx.fill();

  const grad = ctx.createLinearGradient(x + pad, y + pad, x + pad + w, y + pad + h);
  if (strength >= 2) {
    grad.addColorStop(0, '#FFF8EE');
    grad.addColorStop(0.55, '#E4D5C2');
    grad.addColorStop(1, '#BDA58E');
  } else {
    grad.addColorStop(0, '#FFFDF9');
    grad.addColorStop(0.6, '#F2E7D8');
    grad.addColorStop(1, '#D8C5AE');
  }
  drawRoundedRect(ctx, x + pad, y + pad, w, h, r);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = strength >= 2 ? '#8A6F55' : 'rgba(255,255,255,0.85)';
  ctx.lineWidth = Math.max(1.5, size * 0.04);
  ctx.stroke();

  // Inner embossed wafer cushion
  const ip = size * 0.16;
  drawRoundedRect(ctx, x + ip, y + ip, size - ip * 2, size - ip * 2, r * 0.6);
  ctx.strokeStyle = strength >= 2 ? 'rgba(138, 111, 85, 0.45)' : 'rgba(184, 156, 128, 0.35)';
  ctx.lineWidth = Math.max(1.2, size * 0.025);
  ctx.stroke();

  if (strength >= 2) {
    // Crisp cross ribbon emblem for 2-hit sugar stone
    ctx.strokeStyle = '#9E7D60';
    ctx.lineWidth = Math.max(2, size * 0.055);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + size * 0.34, y + size * 0.34);
    ctx.lineTo(x + size * 0.66, y + size * 0.66);
    ctx.moveTo(x + size * 0.66, y + size * 0.34);
    ctx.lineTo(x + size * 0.34, y + size * 0.66);
    ctx.stroke();
  } else {
    // Subtle hairline crack indicating 1 hit remaining
    ctx.strokeStyle = 'rgba(128, 102, 82, 0.42)';
    ctx.lineWidth = Math.max(1.1, size * 0.024);
    ctx.beginPath();
    ctx.moveTo(x + size * 0.28, y + size * 0.56);
    ctx.lineTo(x + size * 0.46, y + size * 0.46);
    ctx.lineTo(x + size * 0.62, y + size * 0.62);
    ctx.stroke();
  }
  ctx.restore();
}

function traceCandyPath(ctx: CanvasRenderingContext2D, color: CandyColor, r: number): void {
  ctx.beginPath();
  switch (color) {
    case 0: {
      // Ruby strawberry / rounded heart-gem
      ctx.moveTo(0, r * 0.96);
      ctx.bezierCurveTo(-r * 0.98, r * 0.36, -r * 0.96, -r * 0.72, -r * 0.32, -r * 0.72);
      ctx.quadraticCurveTo(0, -r * 0.72, 0, -r * 0.64);
      ctx.quadraticCurveTo(0, -r * 0.72, r * 0.32, -r * 0.72);
      ctx.bezierCurveTo(r * 0.96, -r * 0.72, r * 0.98, r * 0.36, 0, r * 0.96);
      ctx.closePath();
      break;
    }
    case 1: {
      // Amber sun-drop rounded square cushion
      const s = r * 0.82;
      drawRoundedRect(ctx, -s, -s, s * 2, s * 2, s * 0.52);
      break;
    }
    case 2: {
      // Mint emerald chamfered diamond / leaf gem
      ctx.moveTo(0, -r * 0.94);
      ctx.quadraticCurveTo(r * 0.86, -r * 0.45, r * 0.88, 0);
      ctx.quadraticCurveTo(r * 0.86, r * 0.48, 0, r * 0.94);
      ctx.quadraticCurveTo(-r * 0.86, r * 0.48, -r * 0.88, 0);
      ctx.quadraticCurveTo(-r * 0.86, -r * 0.45, 0, -r * 0.94);
      ctx.closePath();
      break;
    }
    case 3: {
      // Sapphire blueberry teardrop
      ctx.moveTo(0, -r * 0.98);
      ctx.bezierCurveTo(r * 0.52, -r * 0.36, r * 0.92, r * 0.14, r * 0.82, r * 0.52);
      ctx.arc(0, r * 0.24, r * 0.8, 0.26, Math.PI - 0.26, false);
      ctx.bezierCurveTo(-r * 0.92, r * 0.14, -r * 0.52, -r * 0.36, 0, -r * 0.98);
      ctx.closePath();
      break;
    }
    case 4: {
      // Amethyst plum hexagon jewel
      const sides = 6;
      for (let i = 0; i < sides; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 6;
        const px = Math.cos(a) * r * 0.9;
        const py = Math.sin(a) * r * 0.9;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      break;
    }
    case 5: {
      // Honey-lemon plump 5-petal star gem
      const spikes = 5;
      const outer = r * 0.94;
      const inner = r * 0.58;
      for (let i = 0; i < spikes * 2; i++) {
        const rad = i % 2 === 0 ? outer : inner;
        const a = (Math.PI / spikes) * i - Math.PI / 2;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      break;
    }
  }
}

export function drawCandy(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: CandyColor,
  special: SpecialType,
  time: number,
  selected: boolean
): void {
  const r = size * 0.4;
  ctx.save();
  ctx.translate(cx, cy);

  if (selected) {
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.18, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = Math.max(2, size * 0.045);
    ctx.stroke();
  }

  // Color bomb: prismatic truffle sphere with orbiting jewel shards
  if (special === 'color-bomb') {
    // Contact shadow
    ctx.beginPath();
    ctx.ellipse(0, r * 0.14, r * 0.92, r * 0.86, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fill();

    // Dark cocoa core with warm rim
    const core = ctx.createRadialGradient(-r * 0.28, -r * 0.3, r * 0.1, 0, 0, r * 0.95);
    core.addColorStop(0, '#6B4E6E');
    core.addColorStop(0.55, '#2C182D');
    core.addColorStop(1, '#120814');
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
    ctx.fillStyle = core;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.72)';
    ctx.lineWidth = Math.max(1.6, size * 0.036);
    ctx.stroke();

    // Swirling prismatic dots
    const colors: CandyColor[] = [0, 1, 5, 2, 3, 4];
    colors.forEach((c, idx) => {
      const ang = time * 2.2 + (idx * Math.PI * 2) / colors.length;
      const dist = r * 0.5;
      const px = Math.cos(ang) * dist;
      const py = Math.sin(ang) * dist;
      ctx.beginPath();
      ctx.arc(px, py, r * 0.18, 0, Math.PI * 2);
      ctx.fillStyle = CANDY_META[c].light;
      ctx.fill();
      ctx.strokeStyle = CANDY_META[c].primary;
      ctx.lineWidth = Math.max(1, size * 0.02);
      ctx.stroke();
    });

    // Bright center star core
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.24 + Math.sin(time * 5) * r * 0.03, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore();
    return;
  }

  const meta = CANDY_META[color];

  // Wrapped candy glowing outer ring
  if (special === 'wrapped') {
    const pulse = 1 + Math.sin(time * 6) * 0.06;
    ctx.save();
    ctx.scale(pulse, pulse);
    drawRoundedRect(ctx, -r * 0.96, -r * 0.96, r * 1.92, r * 1.92, r * 0.34);
    ctx.fillStyle = meta.glow;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.lineWidth = Math.max(2, size * 0.045);
    ctx.stroke();
    ctx.restore();
  }

  // Ground contact shadow
  ctx.save();
  ctx.translate(0, r * 0.11);
  traceCandyPath(ctx, color, r * 0.97);
  ctx.fillStyle = 'rgba(14, 6, 22, 0.32)';
  ctx.fill();
  ctx.restore();

  // Base candy body gradient
  traceCandyPath(ctx, color, r);
  const grad = ctx.createRadialGradient(-r * 0.32, -r * 0.35, r * 0.08, 0, r * 0.08, r * 1.15);
  grad.addColorStop(0, meta.light);
  grad.addColorStop(0.45, meta.primary);
  grad.addColorStop(1, meta.dark);
  ctx.fillStyle = grad;
  ctx.fill();

  // Crisp jewel rim
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = Math.max(1.2, size * 0.028);
  ctx.stroke();

  // Subtle gold crown leaf detail for strawberry
  if (color === 0) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.34, -r * 0.62);
    ctx.lineTo(-r * 0.16, -r * 0.88);
    ctx.lineTo(0, -r * 0.72);
    ctx.lineTo(r * 0.16, -r * 0.88);
    ctx.lineTo(r * 0.34, -r * 0.62);
    ctx.closePath();
    ctx.fillStyle = '#FCD34D';
    ctx.fill();
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = Math.max(0.9, size * 0.018);
    ctx.stroke();
  }

  // Clip inside shape for specular facet & stripes
  ctx.save();
  traceCandyPath(ctx, color, r * 0.96);
  ctx.clip();

  // Satin white stripes for striped special candies
  if (special === 'striped-h' || special === 'striped-v') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    const stripeCount = 3;
    for (let i = 0; i < stripeCount; i++) {
      const offset = (i - 1) * r * 0.44;
      if (special === 'striped-h') {
        ctx.fillRect(-r * 1.1, offset - r * 0.1, r * 2.2, r * 0.2);
      } else {
        ctx.fillRect(offset - r * 0.1, -r * 1.1, r * 0.2, r * 2.2);
      }
    }
  }

  // Top-left crisp specular highlight
  ctx.beginPath();
  ctx.ellipse(-r * 0.28, -r * 0.36, r * 0.36, r * 0.19, -0.55, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
  ctx.fill();

  // Small secondary pinpoint gleam
  ctx.beginPath();
  ctx.arc(r * 0.22, -r * 0.42, r * 0.08, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.fill();

  ctx.restore();

  // Directional shimmer arrows for striped candies
  if (special === 'striped-h' || special === 'striped-v') {
    const shift = Math.sin(time * 6) * r * 0.08;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = meta.dark;
    ctx.lineWidth = Math.max(1, size * 0.02);
    if (special === 'striped-h') {
      // Left & right arrows
      ctx.beginPath();
      ctx.moveTo(-r * 0.96 - shift, 0);
      ctx.lineTo(-r * 0.68 - shift, -r * 0.22);
      ctx.lineTo(-r * 0.68 - shift, r * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(r * 0.96 + shift, 0);
      ctx.lineTo(r * 0.68 + shift, -r * 0.22);
      ctx.lineTo(r * 0.68 + shift, r * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.96 - shift);
      ctx.lineTo(-r * 0.22, -r * 0.68 - shift);
      ctx.lineTo(r * 0.22, -r * 0.68 - shift);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, r * 0.96 + shift);
      ctx.lineTo(-r * 0.22, r * 0.68 + shift);
      ctx.lineTo(r * 0.22, r * 0.68 + shift);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  // Wrapped diagonal ribbon band
  if (special === 'wrapped') {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = Math.max(2, size * 0.055);
    ctx.beginPath();
    ctx.moveTo(-r * 0.55, -r * 0.55);
    ctx.lineTo(r * 0.55, r * 0.55);
    ctx.moveTo(r * 0.55, -r * 0.55);
    ctx.lineTo(-r * 0.55, r * 0.55);
    ctx.stroke();
  }

  ctx.restore();
}

// Offscreen sprite cache to turn 64+ per-frame vector/gradient/clip draws into instant GPU blits
const candyCache = new Map<string, HTMLCanvasElement>();
const cellCache = new Map<string, HTMLCanvasElement>();
const frostingCache = new Map<string, HTMLCanvasElement>();
let cachedSize = 0;

function ensureCacheSize(size: number): number {
  const s = Math.max(32, Math.round(size * 2));
  if (Math.abs(s - cachedSize) > 8) {
    candyCache.clear();
    cellCache.clear();
    frostingCache.clear();
    cachedSize = s;
  }
  return cachedSize;
}

export function drawBoardCellCached(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  isAlt: boolean,
  ice: number
): void {
  const s = ensureCacheSize(size);
  const key = `${isAlt ? 1 : 0}_${ice}`;
  let off = cellCache.get(key);
  if (!off) {
    off = document.createElement('canvas');
    off.width = s;
    off.height = s;
    const octx = off.getContext('2d');
    if (octx) drawBoardCell(octx, 0, 0, s, isAlt, ice);
    cellCache.set(key, off);
  }
  ctx.drawImage(off, x, y, size, size);
}

export function drawFrostingBlockCached(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  strength: number
): void {
  const s = ensureCacheSize(size);
  const key = `${strength}`;
  let off = frostingCache.get(key);
  if (!off) {
    off = document.createElement('canvas');
    off.width = s;
    off.height = s;
    const octx = off.getContext('2d');
    if (octx) drawFrostingBlock(octx, 0, 0, s, strength);
    frostingCache.set(key, off);
  }
  ctx.drawImage(off, x, y, size, size);
}

export function drawCandyCached(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: CandyColor,
  special: SpecialType,
  selected: boolean
): void {
  const s = ensureCacheSize(size);
  const pad = Math.ceil(s * 0.14);
  const full = s + pad * 2;
  const key = `${color}_${special}_${selected ? 1 : 0}`;
  let off = candyCache.get(key);
  if (!off) {
    off = document.createElement('canvas');
    off.width = full;
    off.height = full;
    const octx = off.getContext('2d');
    if (octx) drawCandy(octx, full / 2, full / 2, s, color, special, 0, selected);
    candyCache.set(key, off);
  }
  const drawSize = size * (full / s);
  ctx.drawImage(off, cx - drawSize / 2, cy - drawSize / 2, drawSize, drawSize);
}

