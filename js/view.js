import { COLS, ROWS, HIDDEN, CLEAR_MS, LOCK_MS, SHAPES, cells, ghost, grounded } from './engine.js';

export const COLORS = {
  I: '#7CC4DE', J: '#8E9FE0', L: '#F2AE7E', O: '#F0CE6B', S: '#8CCB9B', T: '#BE9ADB', Z: '#EC8F9C',
};
const EMPTY = '#EDF0F5';

function block(g, x, y, c, color, alpha = 1, grow = 1) {
  const pad = Math.max(0.75, c * 0.045), w = (c - pad * 2) * grow, o = (c - w) / 2;
  g.globalAlpha = alpha; g.fillStyle = color;
  g.beginPath(); g.roundRect(x + o, y + o, w, w, c * 0.2 * grow); g.fill();
  g.globalAlpha = 1;
}

export function fitCanvas(cv, w, h) {
  const d = Math.min(window.devicePixelRatio || 1, 3);
  cv.width = Math.round(w * d); cv.height = Math.round(h * d);
  cv.style.width = `${w}px`; cv.style.height = `${h}px`;
  cv.getContext('2d').setTransform(d, 0, 0, d, 0, 0);
}

export function drawBoard(cv, s, c) {
  const g = cv.getContext('2d');
  g.clearRect(0, 0, c * COLS, c * (ROWS - HIDDEN));
  const k = s.clearing ? Math.min(1, s.clearing.t / CLEAR_MS) : 0;
  for (let y = HIDDEN; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const px = x * c, py = (y - HIDDEN) * c, t = s.grid[y][x];
    block(g, px, py, c, EMPTY);
    if (!t) continue;
    if (s.clearing?.rows.includes(y)) block(g, px, py, c, COLORS[t], 1 - k, 1 - k * 0.6);
    else block(g, px, py, c, COLORS[t], s.over ? 0.45 : 1);
  }
  if (!s.piece) return;
  const color = COLORS[s.piece.type];
  for (const [x, y] of cells(ghost(s))) {
    if (y < HIDDEN) continue;
    const i = c * 0.1;
    g.globalAlpha = 0.85; g.strokeStyle = color; g.lineWidth = Math.max(1.5, c * 0.08);
    g.beginPath(); g.roundRect(x * c + i, (y - HIDDEN) * c + i, c - 2 * i, c - 2 * i, c * 0.16); g.stroke();
    g.globalAlpha = 1;
  }
  // Перед фиксацией фигура слегка бледнеет.
  const a = grounded(s) ? 1 - 0.25 * Math.min(1, s.lock / LOCK_MS) : 1;
  for (const [x, y] of cells(s.piece)) {
    if (y >= HIDDEN) { block(g, x * c, (y - HIDDEN) * c, c, '#fff'); block(g, x * c, (y - HIDDEN) * c, c, color, a); }
  }
}

export function drawPreview(cv, types, c, dim) {
  const w = c * 4, h = c * 2.7 * types.length;
  fitCanvas(cv, w, h);
  const g = cv.getContext('2d');
  types.forEach((t, i) => {
    if (!t) return;
    const cs = SHAPES[t][0], xs = cs.map((p) => p[0]), ys = cs.map((p) => p[1]);
    const ox = (w - (Math.max(...xs) - Math.min(...xs) + 1) * c) / 2 - Math.min(...xs) * c;
    const oy = c * 2.7 * i + (c * 2.7 - (Math.max(...ys) - Math.min(...ys) + 1) * c) / 2 - Math.min(...ys) * c;
    for (const [x, y] of cs) block(g, ox + x * c, oy + y * c, c, COLORS[t], dim ? 0.35 : 1);
  });
}
