// Рекорды: лучший результат хранится на телефоне и отправляется в общую базу.
// Приставка нужна: на том же адресе живёт трекер тренировок, хранилище у них общее.
const P = 'kubiki.';
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(P + k)) ?? d; } catch { return d; } };
const set = (k, v) => { try { localStorage.setItem(P + k, JSON.stringify(v)); } catch { /* нет места */ } };
const remove = (k) => localStorage.removeItem(P + k);
export const store = { get, set, remove };

const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => b.toString(16).padStart(2, '0')).join('');

export function createScores(url) {
  let player = get('player', null);
  if (!player) { player = randomId(); set('player', player); }
  let sending = null;

  const request = async (path, opts = {}) => {
    const r = await fetch(url + path, { ...opts, cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
  };

  async function send(item) {
    const { key, ...rest } = item;
    const body = JSON.stringify({ ...rest, player, at: { '.sv': 'timestamp' } });
    try {
      await request(`/scores/${key}.json`, { method: 'PUT', body });
    } catch (e) {
      // Ответ мог потеряться: запись уже есть, а повторно её база не примет.
      if (!(await request(`/scores/${key}.json`))) throw e;
    }
    if (get('pending', null)?.key === key) remove('pending');
  }

  return {
    shared: Boolean(url),
    player,
    best: () => get('best', 0),
    pending: () => Boolean(url && get('pending', null)),
    /** Возвращает true, если это новый личный рекорд. */
    record({ name, score, lines, level }) {
      if (score <= get('best', 0)) return false;
      set('best', score);
      set('pending', { key: randomId(), name, score, lines, level });
      return true;
    },
    flush() {
      if (!url) return Promise.resolve();
      sending ??= (async () => {
        try {
          for (let p; (p = get('pending', null));) await send(p);
        } catch { /* отправится в следующий раз */ }
      })().finally(() => { sending = null; });
      return sending;
    },
    cached: () => get('table', []),
    async load() {
      const raw = await request('/scores.json?orderBy=%22score%22&limitToLast=300');
      const table = topByPlayer(Object.values(raw || {}));
      set('table', table);
      return table;
    },
  };
}

export function topByPlayer(rows) {
  const best = new Map();
  for (const r of rows) {
    if (!r.name || !r.player) continue; // запись, наполовину удалённая в консоли
    if (!best.has(r.player) || best.get(r.player).score < r.score) best.set(r.player, r);
  }
  return [...best.values()].sort((a, b) => b.score - a.score || a.at - b.at).slice(0, 50);
}
