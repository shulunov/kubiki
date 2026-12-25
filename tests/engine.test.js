import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';

const seeded = (n = 1) => () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646;
const put = (s, type, rot, x, y) => { s.piece = { type, rot, x, y }; };

test('мешок: в каждых семи фигурах все семь типов', () => {
  const r = seeded(5), s = E.newGame(r), seen = [];
  for (let i = 0; i < 21; i++) {
    seen.push(s.piece.type);
    s.grid = s.grid.map((x) => x.map(() => null));
    E.hardDrop(s, r);
  }
  for (let i = 0; i < 21; i += 7) assert.equal(new Set(seen.slice(i, i + 7)).size, 7);
});
test('четыре поворота возвращают фигуру на место', () => {
  for (const t of E.TYPES) for (const d of [1, -1]) {
    const s = E.newGame(); put(s, t, 0, 3, 8);
    for (let i = 0; i < 4; i++) assert.ok(E.rotate(s, d));
    assert.deepEqual(s.piece, { type: t, rot: 0, x: 3, y: 8 });
  }
});
test('палка у стены отталкивается при повороте', () => {
  const s = E.newGame(); put(s, 'I', 1, -2, 8);
  assert.ok(E.rotate(s));
  assert.ok(E.cells(s.piece).every(([x]) => x >= 0));
});
test('четыре линии: 800 очков плюс падение, поле чистое', () => {
  const s = E.newGame();
  for (let y = 18; y < 22; y++) s.grid[y] = Array(10).fill('J').with(0, null);
  put(s, 'I', 1, -2, 18); E.hardDrop(s);
  assert.equal(s.score, 800); assert.equal(s.lines, 4);
  E.tick(s, E.CLEAR_MS);
  assert.ok(s.grid.flat().every((c) => !c)); assert.ok(s.piece);
});
test('несмежные линии убираются, остальное опускается', () => {
  const s = E.newGame();
  s.grid[19] = Array(10).fill('J').with(0, null);
  s.grid[20] = Array(10).fill(null).with(5, 'T');
  s.grid[21] = Array(10).fill('J').with(0, null);
  s.grid[18][7] = 'Z';
  put(s, 'I', 1, -2, 18); E.hardDrop(s); E.tick(s, E.CLEAR_MS);
  assert.equal(s.lines, 2);
  assert.equal(s.grid[21][5], 'T'); assert.equal(s.grid[20][7], 'Z');
});
test('уровень растёт каждые 10 линий, скорость тоже', () => {
  const s = E.newGame(); s.lines = 9;
  s.grid[21] = Array(10).fill('J').with(0, null);
  put(s, 'I', 1, -2, 18); E.hardDrop(s);
  assert.equal(s.level, 2);
  for (let l = 1; l < 20; l++) assert.ok(E.gravityMs(l + 1) < E.gravityMs(l));
});
test('запас: один раз за фигуру', () => {
  const s = E.newGame(), a = s.piece.type, b = s.queue[0];
  assert.ok(E.hold(s)); assert.equal(s.hold, a); assert.equal(s.piece.type, b);
  assert.equal(E.hold(s), false);
  E.hardDrop(s); assert.ok(E.hold(s)); assert.equal(s.piece.type, a);
});
test('фиксация через полсекунды, бесконечно крутить нельзя', () => {
  const s = E.newGame(); put(s, 'T', 0, 3, 20);
  const n = s.serial;
  E.tick(s, 499); assert.equal(s.serial, n); E.tick(s, 1); assert.equal(s.serial, n + 1);
  put(s, 'T', 0, 3, 20); s.lock = 0; s.resets = 0;
  let i = 0; const m = s.serial;
  while (s.serial === m && i++ < 200) { E.tick(s, 400); E.move(s, i % 2 ? 1 : -1); }
  assert.ok(i < 30);
});
test('случайные партии заканчиваются и не ломают поле', () => {
  for (let g = 1; g <= 200; g++) {
    const r = seeded(g * 77); let s = E.newGame(r), i = 0;
    while (!s.over && i++ < 50000) {
      const a = Math.floor(r() * 7);
      [() => E.move(s, -1), () => E.move(s, 1), () => E.rotate(s, 1), () => E.rotate(s, -1),
        () => E.hardDrop(s, r), () => E.hold(s, r), () => E.softDrop(s)][a]();
      E.tick(s, 60, r);
      if (i % 50 === 0) s = JSON.parse(JSON.stringify(s));
      assert.equal(s.grid.length, 22); assert.ok(s.grid.every((x) => x.length === 10));
    }
    assert.ok(s.over);
  }
});
