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
    turtleTarget: Array.isArray(defaults.turtleTarget) ? defaults.turtleTarget : [],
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

  // Kamera otomatis agar pola target Turtle tampil besar & tepat di tengah Stage
  let camScale = 1;
  let midX = 0;
  let midY = 0;
  const hasTarget = Array.isArray(state.turtleTarget) && state.turtleTarget.length > 0;
  if (hasTarget) {
    let minX = 0;
    let maxX = 0;
    let minY = 0;
    let maxY = 0;
    for (const seg of state.turtleTarget) {
      minX = Math.min(minX, seg.x1, seg.x2);
      maxX = Math.max(maxX, seg.x1, seg.x2);
      minY = Math.min(minY, seg.y1, seg.y2);
      maxY = Math.max(maxY, seg.y1, seg.y2);
    }
    midX = (minX + maxX) / 2;
    midY = (minY + maxY) / 2;
    const spanX = Math.max(40, maxX - minX);
    const spanY = Math.max(40, maxY - minY);
    camScale = Math.max(1.0, Math.min(2.1, Math.min((w * 0.62) / spanX, (h * 0.62) / spanY)));
  }

  const toPxX = (ux) => cx + (ux - midX) * camScale;
  const toPxY = (uy) => cy - (uy - midY) * camScale;

  // Bayangan panduan target geometri (untuk mode Turtle Game)
  if (hasTarget) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([7, 5]);
    ctx.strokeStyle = 'rgba(79, 70, 229, 0.28)';
    ctx.lineWidth = 6;
    for (const seg of state.turtleTarget) {
      ctx.beginPath();
      ctx.moveTo(toPxX(seg.x1), toPxY(seg.y1));
      ctx.lineTo(toPxX(seg.x2), toPxY(seg.y2));
      ctx.stroke();
    }
    ctx.restore();
  }

  // Gambar jejak pena
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const seg of state.lines) {
    ctx.strokeStyle = seg.color;
    ctx.lineWidth = seg.width * Math.min(1.4, camScale);
    ctx.beginPath();
    ctx.moveTo(toPxX(seg.x1), toPxY(seg.y1));
    ctx.lineTo(toPxX(seg.x2), toPxY(seg.y2));
    ctx.stroke();
  }

  // Gambar teks kanvas
  for (const pr of state.prints || []) {
    ctx.save();
    ctx.translate(toPxX(pr.x), toPxY(pr.y));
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
    const sx = toPxX(state.x);
    const sy = toPxY(state.y);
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

function drawMazeStage(ctx, w, h, gs) {
  const maze = gs.maze;
  if (!maze) return;

  drawBackground(ctx, w, h, 'sky_park', true);

  const pad = 18;
  const boardSize = Math.min(w - pad * 2, h - pad * 2);
  const cell = boardSize / Math.max(maze.rows, maze.cols);
  const ox = (w - cell * maze.cols) / 2;
  const oy = (h - cell * maze.rows) / 2;

  // Papan bayangan latar labirin
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
  roundedRectPath(ctx, ox - 5, oy - 5, cell * maze.cols + 10, cell * maze.rows + 10, 14);
  ctx.fill();
  ctx.restore();

  for (let r = 0; r < maze.rows; r++) {
    for (let c = 0; c < maze.cols; c++) {
      const val = maze.grid[r][c];
      const x = ox + c * cell;
      const y = oy + r * cell;

      if (val === 0) {
        // Blok dinding / pepohonan kota
        ctx.fillStyle = '#334155';
        ctx.fillRect(x, y, cell + 0.5, cell + 0.5);
        ctx.fillStyle = '#475569';
        roundedRectPath(ctx, x + 2, y + 2, cell - 4, cell - 6, 5);
        ctx.fill();
      } else {
        // Jalan terbuka
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(x, y, cell + 0.5, cell + 0.5);
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
      }
    }
  }

  // Jejak langkah
  if (Array.isArray(gs.trail) && gs.trail.length > 1) {
    ctx.save();
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.45)';
    ctx.lineWidth = Math.max(3, cell * 0.14);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    gs.trail.forEach((pt, idx) => {
      const px = ox + (pt.c + 0.5) * cell;
      const py = oy + (pt.r + 0.5) * cell;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.restore();
  }

  // Penanda Tujuan (Goal)
  const gx = ox + (maze.goal.c + 0.5) * cell;
  const gy = oy + (maze.goal.r + 0.5) * cell;
  ctx.save();
  ctx.fillStyle = gs.goalReached ? 'rgba(16, 185, 129, 0.35)' : 'rgba(239, 68, 68, 0.18)';
  ctx.beginPath();
  ctx.arc(gx, gy, cell * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = gs.goalReached ? '#10b981' : '#ef4444';
  ctx.beginPath();
  ctx.arc(gx, gy, cell * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(gx, gy, cell * 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Penanda tabrakan
  if (gs.crashed && gs.crashPos) {
    const cx = ox + (gs.crashPos.c + 0.5) * cell;
    const cy = oy + (gs.crashPos.r + 0.5) * cell;
    ctx.save();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3;
    const s = cell * 0.22;
    ctx.beginPath();
    ctx.moveTo(cx - s, cy - s);
    ctx.lineTo(cx + s, cy + s);
    ctx.moveTo(cx + s, cy - s);
    ctx.lineTo(cx - s, cy + s);
    ctx.stroke();
    ctx.restore();
  }

  // Sprite Robot + Panah Arah Hadap
  const rx = ox + (gs.c + 0.5) * cell;
  const ry = oy + (gs.r + 0.5) * cell;
  const angleRad = ((gs.dir || 0) * 90 * Math.PI) / 180;
  ctx.save();
  ctx.translate(rx, ry);

  // Panah arah jelas mengelilingi robot
  ctx.save();
  ctx.rotate(angleRad);
  ctx.fillStyle = '#2563eb';
  ctx.beginPath();
  ctx.moveTo(0, -cell * 0.44);
  ctx.lineTo(-cell * 0.13, -cell * 0.27);
  ctx.lineTo(cell * 0.13, -cell * 0.27);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const sc = (cell * 0.72) / SPRITE_DRAW_SIZE;
  ctx.scale(sc, sc);
  drawSprite(ctx, gs.sprite || 'robot');
  ctx.restore();
}

function drawBirdStage(ctx, w, h, gs) {
  const arena = gs.arena;
  if (!arena) return;

  drawBackground(ctx, w, h, 'sky_park', false);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
  ctx.fillRect(0, 0, w, h);

  const pad = 28;
  const mapW = w - pad * 2;
  const mapH = h - pad * 2;
  const toX = (val) => pad + (val / 100) * mapW;
  const toY = (val) => h - pad - (val / 100) * mapH;

  // Grid koordinat 0..100
  ctx.save();
  for (let v = 0; v <= 100; v += 20) {
    const px = toX(v);
    const py = toY(v);
    ctx.strokeStyle = v === 0 || v === 100 ? '#94a3b8' : 'rgba(100, 116, 139, 0.25)';
    ctx.lineWidth = v === 0 || v === 100 ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(px, pad);
    ctx.lineTo(px, h - pad);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(pad, py);
    ctx.lineTo(w - pad, py);
    ctx.stroke();

    ctx.fillStyle = '#334155';
    ctx.font = '600 10px Lexend, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(v), px, h - pad + 14);
    ctx.textAlign = 'right';
    ctx.fillText(String(v), pad - 6, py + 3);
  }
  ctx.fillStyle = '#1e293b';
  ctx.font = '700 10px Lexend, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('x', w - pad + 6, h - pad + 14);
  ctx.fillText('y', pad - 14, pad - 6);
  ctx.restore();

  // Dinding rintangan
  ctx.save();
  ctx.lineCap = 'round';
  for (const wall of arena.walls || []) {
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.24)';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(toX(wall.x1), toY(wall.y1));
    ctx.lineTo(toX(wall.x2), toY(wall.y2));
    ctx.stroke();

    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(toX(wall.x1), toY(wall.y1));
    ctx.lineTo(toX(wall.x2), toY(wall.y2));
    ctx.stroke();
  }
  ctx.restore();

  // Jejak terbang
  if (Array.isArray(gs.trail) && gs.trail.length > 1) {
    ctx.save();
    ctx.strokeStyle = 'rgba(217, 119, 6, 0.65)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    gs.trail.forEach((pt, idx) => {
      const px = toX(pt.x);
      const py = toY(pt.y);
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.restore();
  }

  // Gambar Cacing (Worm) jika belum diambil
  if (!gs.hasWorm && arena.worm) {
    const wx = toX(arena.worm.x);
    const wy = toY(arena.worm.y);
    ctx.save();
    ctx.fillStyle = 'rgba(244, 63, 94, 0.14)';
    ctx.beginPath();
    ctx.arc(wx, wy, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#9f1239';
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    ctx.moveTo(wx - 8, wy + 2);
    ctx.bezierCurveTo(wx - 4, wy - 7, wx + 4, wy + 7, wx + 9, wy - 2);
    ctx.stroke();
    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(wx - 8, wy + 2);
    ctx.bezierCurveTo(wx - 4, wy - 7, wx + 4, wy + 7, wx + 9, wy - 2);
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(wx + 8, wy - 2.5, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Gambar Sarang (Nest)
  if (arena.nest) {
    const nx = toX(arena.nest.x);
    const ny = toY(arena.nest.y);
    ctx.save();
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(nx, ny, 16, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(nx, ny, 10, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Sprite Burung
  const bx = toX(gs.x);
  const by = toY(gs.y);
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(((90 - (gs.heading || 0)) * Math.PI) / 180);
  ctx.scale(0.82, 0.82);
  drawSprite(ctx, 'bird');
  ctx.restore();
}

function drawMovieShapes(ctx, w, h, pad, shapes, ghost = false) {
  const mapW = w - pad * 2;
  const mapH = h - pad * 2;
  const toX = (v) => pad + (v / 100) * mapW;
  const toY = (v) => h - pad - (v / 100) * mapH;
  const scale = Math.min(mapW, mapH) / 100;

  ctx.save();
  if (ghost) ctx.globalAlpha = 0.24;

  for (const sh of shapes || []) {
    const col = sh.color || '#3b82f6';
    ctx.fillStyle = col;
    ctx.strokeStyle = col;
    if (sh.kind === 'circle') {
      ctx.beginPath();
      ctx.arc(toX(sh.x), toY(sh.y), Math.max(2, (sh.r || 10) * scale), 0, Math.PI * 2);
      if (ghost) {
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#312e81';
        ctx.setLineDash([4, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.fill();
      }
    } else if (sh.kind === 'rect') {
      const rw = Math.max(2, (sh.w || 20) * (mapW / 100));
      const rh = Math.max(2, (sh.h || 20) * (mapH / 100));
      const rx = toX(sh.x) - rw / 2;
      const ry = toY(sh.y) - rh / 2;
      ctx.fillRect(rx, ry, rw, rh);
      if (ghost) {
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#312e81';
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(rx, ry, rw, rh);
        ctx.setLineDash([]);
      }
    } else if (sh.kind === 'line') {
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(2, (sh.width || 4) * scale);
      ctx.beginPath();
      ctx.moveTo(toX(sh.x1), toY(sh.y1));
      ctx.lineTo(toX(sh.x2), toY(sh.y2));
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawMovieStage(ctx, w, h, gs) {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  const pad = 26;
  const mapW = w - pad * 2;
  const mapH = h - pad * 2;
  const toX = (v) => pad + (v / 100) * mapW;
  const toY = (v) => h - pad - (v / 100) * mapH;

  ctx.save();
  for (let v = 0; v <= 100; v += 20) {
    const px = toX(v);
    const py = toY(v);
    ctx.strokeStyle = v === 0 || v === 100 ? '#cbd5e1' : '#f1f5f9';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px, pad);
    ctx.lineTo(px, h - pad);
    ctx.moveTo(pad, py);
    ctx.lineTo(w - pad, py);
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.font = '600 10px Lexend, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(v), px, h - pad + 14);
    ctx.textAlign = 'right';
    ctx.fillText(String(v), pad - 6, py + 3);
  }
  ctx.restore();

  drawMovieShapes(ctx, w, h, pad, gs.targetShapes, true);
  drawMovieShapes(ctx, w, h, pad, gs.shapes, false);

  ctx.save();
  ctx.fillStyle = '#1e293b';
  ctx.font = '700 11px Lexend, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`time = ${Math.round(gs.t || 0)}`, w - pad, 16);
  ctx.restore();
}

export function renderGameStage(ctx, w, h, gameState) {
  if (!gameState) return;
  if (gameState.mode === 'maze') {
    drawMazeStage(ctx, w, h, gameState);
  } else if (gameState.mode === 'bird') {
    drawBirdStage(ctx, w, h, gameState);
  } else if (gameState.mode === 'movie') {
    drawMovieStage(ctx, w, h, gameState);
  }
}
