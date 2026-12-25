// Правила игры. Состояние — обычный объект, его можно сохранить в JSON.
export const COLS = 10, ROWS = 22, HIDDEN = 2;
export const LOCK_MS = 500, MAX_RESETS = 15, CLEAR_MS = 180;

const BASE = {
  I: ['....', 'XXXX', '....', '....'],
  J: ['X..', 'XXX', '...'],
  L: ['..X', 'XXX', '...'],
  O: ['XX', 'XX'],
  S: ['.XX', 'XX.', '...'],
  T: ['.X.', 'XXX', '...'],
  Z: ['XX.', '.XX', '...'],
};
export const TYPES = Object.keys(BASE);

const turn = (m) => m.map((_, y) => m.map((_, x) => m[m.length - 1 - x][y]).join(''));
const toCells = (m) => m.flatMap((row, y) => [...row].flatMap((c, x) => (c === 'X' ? [[x, y]] : [])));
export const SHAPES = Object.fromEntries(TYPES.map((t) => {
  const rots = [BASE[t]];
  for (let i = 1; i < 4; i++) rots.push(turn(rots[i - 1]));
  return [t, rots.map(toCells)];
}));

// Сдвиги SRS при повороте по часовой (y вверх), индекс — исходное положение.
const neg = (k) => k.map(([x, y]) => [-x, -y]);
const K0 = [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]];
const K1 = [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]];
const K2 = [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]];
const K3 = [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]];
const IA = [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]];
const IB = [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]];
const KICKS = { I: [IA, IB, neg(IA), neg(IB)], O: Array(4).fill([[0, 0]]) };
const kicksFor = (type, from, dir) => {
  const table = KICKS[type] || [K0, K1, K2, K3];
  return dir > 0 ? table[from] : neg(table[(from + 3) % 4]);
};

function refill(s, rnd) {
  while (s.queue.length < 7) {
    const bag = [...TYPES];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    s.queue.push(...bag);
  }
}

export function newGame(rnd = Math.random) {
  const s = {
    grid: Array.from({ length: ROWS }, () => Array(COLS).fill(null)),
    queue: [], hold: null, holdUsed: false, piece: null, serial: 0,
    score: 0, lines: 0, level: 1, combo: -1,
    fall: 0, lock: 0, resets: 0, clearing: null, over: false,
  };
  spawn(s, null, rnd);
  return s;
}

export const cells = (p) => SHAPES[p.type][p.rot].map(([x, y]) => [p.x + x, p.y + y]);
const fits = (s, p) => cells(p).every(([x, y]) => x >= 0 && x < COLS && y >= 0 && y < ROWS && !s.grid[y][x]);

function spawn(s, type, rnd) {
  if (!type) { refill(s, rnd); type = s.queue.shift(); refill(s, rnd); }
  s.piece = { type, rot: 0, x: type === 'O' ? 4 : 3, y: 0 };
  s.serial++; s.fall = 0; s.lock = 0; s.resets = 0;
  if (!fits(s, s.piece)) { s.over = true; return; }
  attempt(s, 0, 1);
}

function attempt(s, dx, dy, rot = s.piece.rot) {
  const p = { ...s.piece, x: s.piece.x + dx, y: s.piece.y + dy, rot };
  if (!fits(s, p)) return false;
  s.piece = p;
  return true;
}
const active = (s) => !s.over && !s.clearing && !!s.piece;
export const grounded = (s) => !fits(s, { ...s.piece, y: s.piece.y + 1 });
function touched(s) {
  if (s.lock > 0 && s.resets < MAX_RESETS) { s.lock = 0; s.resets++; }
}

export function move(s, dx) {
  if (!active(s) || !attempt(s, dx, 0)) return false;
  touched(s);
  return true;
}
export function rotate(s, dir = 1) {
  if (!active(s)) return false;
  const to = (s.piece.rot + dir + 4) % 4;
  for (const [dx, dy] of kicksFor(s.piece.type, s.piece.rot, dir)) {
    if (attempt(s, dx, -dy, to)) { touched(s); return true; }
  }
  return false;
}
export function softDrop(s) {
  if (!active(s) || !attempt(s, 0, 1)) return false;
  s.score++; s.fall = 0; s.lock = 0;
  return true;
}
export function hardDrop(s, rnd = Math.random) {
  if (!active(s)) return false;
  while (attempt(s, 0, 1)) s.score += 2;
  settle(s, rnd);
  return true;
}
export function hold(s, rnd = Math.random) {
  if (!active(s) || s.holdUsed) return false;
  const back = s.hold;
  s.hold = s.piece.type;
  spawn(s, back, rnd);
  s.holdUsed = true;
  return true;
}
export function ghost(s) {
  const p = { ...s.piece };
  while (fits(s, { ...p, y: p.y + 1 })) p.y++;
  return p;
}

function settle(s, rnd) {
  const cs = cells(s.piece);
  for (const [x, y] of cs) s.grid[y][x] = s.piece.type;
  s.piece = null; s.holdUsed = false;
  const rows = s.grid.flatMap((r, y) => (r.every(Boolean) ? [y] : []));
  if (!rows.length) {
    s.combo = -1;
    if (cs.every(([, y]) => y < HIDDEN)) { s.over = true; return; }
    spawn(s, null, rnd);
    return;
  }
  s.combo++;
  s.score += ([0, 100, 300, 500, 800][rows.length] + 50 * s.combo) * s.level;
  s.lines += rows.length;
  s.level = 1 + Math.floor(s.lines / 10);
  s.clearing = { rows, t: 0 };
}

export function gravityMs(level) {
  const l = Math.min(level, 20) - 1;
  return 1000 * (0.8 - l * 0.007) ** l;
}

export function tick(s, dt, rnd = Math.random) {
  if (s.over) return;
  if (s.clearing) {
    s.clearing.t += dt;
    if (s.clearing.t < CLEAR_MS) return;
    const gone = new Set(s.clearing.rows);
    const rest = s.grid.filter((_, y) => !gone.has(y));
    s.grid = [...Array.from({ length: gone.size }, () => Array(COLS).fill(null)), ...rest];
    s.clearing = null;
    spawn(s, null, rnd);
    return;
  }
  if (grounded(s)) {
    s.fall = 0; s.lock += dt;
    if (s.lock >= LOCK_MS) settle(s, rnd);
    return;
  }
  s.fall += dt;
  const g = gravityMs(s.level);
  while (s.fall >= g && attempt(s, 0, 1)) { s.fall -= g; s.lock = 0; }
}
