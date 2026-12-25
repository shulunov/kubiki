import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
const { createScores, topByPlayer } = await import('../js/scores.js');

test('в таблице один лучший результат на игрока', () => {
  const t = topByPlayer([{ name: 'А', player: 'a', score: 5, at: 1 }, { name: 'Б', player: 'b', score: 7, at: 2 }, { name: 'А', player: 'a', score: 9, at: 3 }, { player: 'c', score: 99, at: 4 }]);
  assert.deepEqual(t.map((r) => [r.player, r.score]), [['a', 9], ['b', 7]]);
});
test('рекорд без связи ждёт и уходит один раз, даже если ответ потерялся', async () => {
  const db = {}; let mode = 'offline';
  globalThis.fetch = async (u, o) => {
    if (mode === 'offline') throw new TypeError('offline');
    if (o.method === 'PUT') {
      if (db[u]) return { ok: false, status: 401 };
      db[u] = JSON.parse(o.body);
      if (mode === 'lost') { mode = 'offline'; throw new TypeError('lost'); }
      return { ok: true, json: async () => ({}) };
    }
    return { ok: true, json: async () => db[u] ?? null };
  };
  const s = createScores('https://x');
  await s.flush(); // при запуске отправлять ещё нечего
  assert.equal(s.record({ name: 'Ю', score: 100, lines: 1, level: 1 }), true);
  assert.equal(s.record({ name: 'Ю', score: 90, lines: 1, level: 1 }), false);
  await s.flush(); assert.equal(s.pending(), true);
  mode = 'lost'; await s.flush(); assert.equal(s.pending(), true);
  mode = 'ok'; await s.flush(); assert.equal(s.pending(), false);
  assert.equal(Object.keys(db).length, 1);
});
