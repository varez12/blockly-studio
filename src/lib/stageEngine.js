import { BACKDROP_CATALOG, getBackdropMeta, getSpriteMeta, SPRITE_CATALOG } from './stageCatalog';

export const STAGE_WIDTH = 480;
export const STAGE_HEIGHT = 360;
export const STAGE_TARGETS = [
  { x: 120, y: 80 },
  { x: -120, y: 80 },
];

const SPRITE_DRAW_SIZE = 48;
const imageCache = new Map();
const listeners = new Set();

function notifyAssetLoaded() {
  for (const cb of listeners) {
    try {
      cb();
    } catch {
      /* abaikan */
    }
  }
}

function getCachedImage(src) {
  if (typeof Image === 'undefined' || !src) return null;
  const entry = imageCache.get(src);
  if (entry) return entry.ready ? entry.img : null;

  const img = new Image();
  const rec = { img, ready: false, error: false };
  imageCache.set(src, rec);
  img.onload = () => {
    rec.ready = true;
    notifyAssetLoaded();
  };
  img.onerror = () => {
    rec.error = true;
  };
  img.src = src;
  return null;
}

export function preloadStageAssets(onLoad) {
  if (onLoad) listeners.add(onLoad);
  for (const s of SPRITE_CATALOG) {
    if (s.img) getCachedImage(s.img);
  }
  for (const b of BACKDROP_CATALOG) {
    if (b.img) getCachedImage(b.img);
  }
  return () => {
    if (onLoad) listeners.delete(onLoad);
  };
}

export function createInitialStageState(defaults = {}) {
  return {
    x: 0,
    y: 0,
    heading: 0, // 0° = menghadap ke atas (+Y)
    penDown: defaults.penDown !== undefined ? Boolean(defaults.penDown) : false,
    penColour: '#2196f3',
    penWidth: 3,
    sprite: defaults.sprite || 'robot',
    background: defaults.background || 'grid',
    softBackdrop: Boolean(defaults.softBackdrop),
    size: 100,
    visible: true,
    speech: '',
    lines: [],
    prints: [],
  };
}

function drawVectorGrid(ctx, w, h, { step = 40, majorStep = 80, showNumbers = true, showTarget = false }) {
  const cx = w / 2;
  const cy = h / 2;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, w, h);

  for (let dx = step; dx < cx; dx += step) {
    const isMajor = majorStep && dx % majorStep === 0;
    ctx.strokeStyle = isMajor ? '#cbd5e1' : '#e2e8f0';
    ctx.lineWidth = isMajor ? 1.1 : 0.8;
    for (const xPos of [cx + dx, cx - dx]) {
      ctx.beginPath();
      ctx.moveTo(xPos, 0);
      ctx.lineTo(xPos, h);
      ctx.stroke();
    }
  }
  for (let dy = step; dy < cy; dy += step) {
    const isMajor = majorStep && dy % majorStep === 0;
    ctx.strokeStyle = isMajor ? '#cbd5e1' : '#e2e8f0';
    ctx.lineWidth = isMajor ? 1.1 : 0.8;
    for (const yPos of [cy + dy, cy - dy]) {
      ctx.beginPath();
      ctx.moveTo(0, yPos);
      ctx.lineTo(w, yPos);
      ctx.stroke();
    }
  }

  // Sumbu Kartesius X & Y
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, cy);
  ctx.lineTo(w, cy);
  ctx.moveTo(cx, 0);
  ctx.lineTo(cx, h);
  ctx.stroke();

  if (showNumbers && w >= 240) {
    ctx.fillStyle = '#64748b';
    ctx.font = '500 10px Lexend, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('(0,0)', cx + 4, cy + 12);
    ctx.fillText('+X', w - 18, cy - 5);
    ctx.fillText('+Y', cx + 5, 13);

    ctx.textAlign = 'center';
    for (const xVal of [-160, -80, 80, 160]) {
      ctx.fillText(String(xVal), cx + xVal, cy + 12);
    }
    ctx.textAlign = 'left';
    for (const yVal of [-120, -80, 80, 120]) {
      ctx.fillText(String(yVal), cx + 5, cy - yVal + 3);
    }
  }

  if (showTarget) {
    const scaleFactor = w / STAGE_WIDTH;
    for (const pt of STAGE_TARGETS) {
      const tx = cx + pt.x * scaleFactor;
      const ty = cy - pt.y * scaleFactor;
      ctx.fillStyle = 'rgba(239, 68, 68, 0.14)';
      ctx.beginPath();
      ctx.arc(tx, ty, Math.max(8, 18 * scaleFactor), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = Math.max(1.2, 2 * scaleFactor);
      ctx.beginPath();
      ctx.arc(tx, ty, Math.max(4, 10 * scaleFactor), 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(tx, ty, Math.max(2, 3.5 * scaleFactor), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawBackground(ctx, w, h, bg, softBackdrop = false) {
  const meta = getBackdropMeta(bg);

  if (meta.kind === 'image' && meta.img) {
    const img = getCachedImage(meta.img);
    if (img) {
      ctx.drawImage(img, 0, 0, w, h);
    } else {
      ctx.fillStyle = meta.id === 'space' ? '#0f172a' : meta.id === 'ocean' ? '#0c4a6e' : '#e0f2fe';
      ctx.fillRect(0, 0, w, h);
    }
    if (softBackdrop) {
      ctx.fillStyle = 'rgba(248, 250, 252, 0.28)';
      ctx.fillRect(0, 0, w, h);
    }
    return;
  }

  if (meta.id === 'plain') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    return;
  }

  if (meta.id === 'graph') {
    drawVectorGrid(ctx, w, h, { step: w >= 240 ? 20 : 12, majorStep: w >= 240 ? 80 : 48, showNumbers: true, showTarget: false });
    return;
  }

  drawVectorGrid(ctx, w, h, {
    step: w >= 240 ? 40 : 20,
    majorStep: w >= 240 ? 80 : 40,
    showNumbers: true,
    showTarget: meta.id === 'target',
  });
}

function roundedRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawFallbackSpriteShape(ctx, kind) {
  if (kind === 'turtle') {
    ctx.fillStyle = '#15803d';
    for (const [fx, fy] of [[-11, -7], [11, -7], [-10, 8], [10, 8]]) {
      ctx.beginPath();
      ctx.arc(fx, fy, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.arc(0, -14, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#22c55e';
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 1, 11, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    return;
  }
  ctx.fillStyle = '#3b82f6';
  ctx.strokeStyle = '#1d4ed8';
  ctx.lineWidth = 1.8;
  roundedRectPath(ctx, -12, -13, 24, 24, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.moveTo(-4, -14);
  ctx.lineTo(0, -21);
  ctx.lineTo(4, -14);
  ctx.closePath();
  ctx.fill();
}

function drawSprite(ctx, kind) {
  const meta = getSpriteMeta(kind);
  const img = meta.img ? getCachedImage(meta.img) : null;
  if (img) {
    ctx.save();
    ctx.shadowColor = 'rgba(15, 23, 42, 0.28)';
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 2;
    const half = SPRITE_DRAW_SIZE / 2;
    ctx.drawImage(img, -half, -half, SPRITE_DRAW_SIZE, SPRITE_DRAW_SIZE);
    ctx.restore();
    return;
  }
  drawFallbackSpriteShape(ctx, kind);
}

function drawSpeechBubble(ctx, anchorX, anchorY, w, text) {
  ctx.save();
  ctx.font = '500 12px Lexend, sans-serif';
  const metrics = ctx.measureText(text);
  const padX = 10;
  const bw = Math.min(w - 24, Math.max(46, metrics.width + padX * 2));
  const bh = 26;
  const bx = Math.max(10, Math.min(w - bw - 10, anchorX - bw / 2));
  const by = Math.max(8, anchorY - bh - 30);

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.5;
  roundedRectPath(ctx, bx, by, bw, bh, 8);
  ctx.fill();
  ctx.stroke();

  const tipX = Math.max(bx + 10, Math.min(bx + bw - 10, anchorX));
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(tipX - 5, by + bh - 1);
  ctx.lineTo(tipX, by + bh + 7);
  ctx.lineTo(tipX + 5, by + bh - 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, bx + bw / 2, by + bh / 2 + 0.5, bw - 10);
  ctx.restore();
}

export function renderStage(ctx, w, h, state) {
  drawBackground(ctx, w, h, state.background, Boolean(state.softBackdrop));

  const cx = w / 2;
  const cy = h / 2;

  // Gambar jejak pena
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const seg of state.lines) {
    ctx.strokeStyle = seg.color;
    ctx.lineWidth = seg.width;
    ctx.beginPath();
    ctx.moveTo(cx + seg.x1, cy - seg.y1);
    ctx.lineTo(cx + seg.x2, cy - seg.y2);
    ctx.stroke();
  }

  // Gambar teks kanvas
  for (const pr of state.prints || []) {
    ctx.save();
    ctx.translate(cx + pr.x, cy - pr.y);
    ctx.rotate((pr.heading * Math.PI) / 180);
    ctx.fillStyle = pr.color;
    ctx.font = `600 ${pr.fontSize || 16}px Lexend, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(pr.text), 0, 0);
    ctx.restore();
  }

  // Gambar Sprite
  if (state.visible) {
    const sx = cx + state.x;
    const sy = cy - state.y;
    const scale = Math.max(0.3, Math.min(2.5, (state.size || 100) / 100));

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate((state.heading * Math.PI) / 180);
    ctx.scale(scale, scale);
    drawSprite(ctx, state.sprite);
    ctx.restore();

    if (state.speech) {
      drawSpeechBubble(ctx, sx, sy, w, String(state.speech));
    }
  }
}
