import * as E from './engine.js';
import { DB_URL } from './config.js';
import { createScores, store } from './scores.js';
import { drawBoard, drawPreview, fitCanvas } from './view.js';
import { bindGestures, bindButtons, bindKeys } from './input.js';

const $ = (id) => document.getElementById(id);
const fmt = (n) => n.toLocaleString('ru-RU');
const scores = createScores(DB_URL);

let game = store.get('game', null);
let screen = 'home', cell = 20, last = 0, drawn = '', back = 'home', afterName = null, wake = null;

// ---------- экраны ----------
function show(name) {
  screen = name;
  for (const el of document.querySelectorAll('.screen')) el.hidden = el.dataset.screen !== name;
  const playing = name === 'play';
  $('app').inert = !playing;
  keepAwake(playing);
  if (playing) { layout(); last = performance.now(); requestAnimationFrame(frame); }
  if (name === 'home') renderHome();
}
function renderHome() {
  $('play').textContent = game ? 'Продолжить' : 'Играть';
  $('fresh').hidden = !game;
  const name = store.get('name', '');
  $('who').hidden = !name;
  $('who-name').textContent = name;
  const best = scores.best();
  $('home-best').textContent = best ? `Ваш рекорд: ${fmt(best)}` : 'Собирайте линии и ставьте рекорды';
}
async function keepAwake(on) {
  try {
    if (on && !wake) { wake = await navigator.wakeLock?.request('screen'); wake?.addEventListener('release', () => { wake = null; }); }
    if (!on && wake) await wake.release();
  } catch { wake = null; }
}

// ---------- игра ----------
const record = ({ score, lines, level }) => scores.record({ name: store.get('name', ''), score, lines, level });
const save = () => (game && !game.over ? store.set('game', game) : store.remove('game'));
function start(fresh) {
  const go = () => {
    // Брошенная партия тоже может оказаться рекордом.
    if (fresh && game && record(game)) scores.flush();
    if (fresh || !game) game = E.newGame();
    drawn = ''; show('play'); };
  if (store.get('name', '')) go(); else askName(go);
}
function pause() { if (screen === 'play') { save(); show('pause'); } }

const ACTIONS = {
  left: () => E.move(game, -1), right: () => E.move(game, 1), down: () => E.softDrop(game),
  rotate: () => E.rotate(game), rotateBack: () => E.rotate(game, -1),
  drop: () => E.hardDrop(game), hold: () => E.hold(game), pause,
};
const act = (a) => { if (screen === 'play' && game && !game.over) ACTIONS[a](); };

function frame(now) {
  if (screen !== 'play') return;
  E.tick(game, Math.min(100, Math.max(0, now - last))); last = now;
  render();
  if (game.over) finish(); else requestAnimationFrame(frame);
}
function render() {
  drawBoard($('board'), game, cell);
  const key = [game.score, game.lines, game.hold, game.holdUsed, game.serial, cell].join();
  if (key === drawn) return;
  drawn = key;
  $('score').textContent = fmt(game.score);
  $('level').textContent = game.level;
  $('lines').textContent = game.lines;
  const c = Math.min(14, cell * 0.55);
  drawPreview($('next'), game.queue.slice(0, 3), c);
  drawPreview($('hold'), [game.hold], c, game.holdUsed);
}
function layout() {
  const r = $('stage').getBoundingClientRect();
  cell = Math.max(8, Math.floor(Math.min(r.width / 10, r.height / 20) * 2) / 2);
  fitCanvas($('board'), cell * 10, cell * 20);
  drawn = '';
  if (game) render();
}
async function finish() {
  const { score, lines, level } = game;
  game = null; save();
  const isRecord = record({ score, lines, level });
  $('over-title').textContent = isRecord ? 'Новый рекорд!' : 'Игра окончена';
  $('over-score').textContent = fmt(score);
  $('over-note').textContent = isRecord ? `Линий: ${lines}, уровень ${level}` : `Ваш рекорд: ${fmt(scores.best())}`;
  show('over');
  if (!isRecord || !scores.shared) return;
  await scores.flush();
  try {
    const place = (await scores.load()).findIndex((r) => r.player === scores.player) + 1;
    if (screen === 'over' && place) $('over-note').textContent = `${place}-е место среди всех игроков`;
  } catch { if (screen === 'over') $('over-note').textContent = 'Рекорд отправится, когда появится связь'; }
}

// ---------- имя ----------
function askName(then) {
  afterName = then; back = screen;
  $('name').value = store.get('name', '');
  show('name'); $('name').focus();
}
$('name-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = $('name').value.replace(/\s+/g, ' ').trim().slice(0, 16);
  if (!v) return;
  $('name').blur(); store.set('name', v); afterName();
});

// ---------- таблица ----------
async function openScores() {
  back = screen; show('scores');
  $('scores-title').textContent = scores.shared ? 'Рекорды' : 'Рекорд на этом телефоне';
  if (!scores.shared) {
    const best = scores.best();
    renderRows(best ? [{ player: scores.player, name: store.get('name', ''), score: best }] : []);
    status(best ? '' : 'Пока пусто. Сыграйте первую партию.');
    return;
  }
  renderRows(scores.cached()); status('Загружаю…');
  try {
    await scores.flush();
    const rows = await scores.load();
    if (screen !== 'scores') return;
    renderRows(rows);
    status(rows.length ? '' : 'Пока пусто. Поставьте первый рекорд!');
  } catch {
    if (screen === 'scores') status(scores.cached().length ? 'Нет связи. Показаны прошлые результаты.' : 'Нет связи. Проверьте интернет и откройте таблицу снова.');
  }
}
function status(t) { $('scores-status').textContent = t; $('scores-status').hidden = !t; }
function renderRows(rows) {
  $('rows').replaceChildren(...rows.map((r, i) => {
    const li = document.createElement('li');
    if (r.player === scores.player) li.className = 'me';
    for (const [cls, text] of [['place', i + 1], ['who', r.name], ['pts', fmt(r.score)]]) {
      const s = document.createElement('span'); s.className = cls; s.textContent = text; li.append(s);
    }
    return li;
  }));
}

// ---------- события ----------
const click = (id, fn) => $(id).addEventListener('click', fn);
click('play', () => start(false));
click('fresh', () => start(true));
click('pause', pause);
click('resume', () => show('play'));
click('restart', () => start(true));
click('again', () => start(true));
click('who', () => askName(() => show('home')));
click('name-back', () => show(back));
click('scores-back', () => show(back));
for (const b of document.querySelectorAll('[data-open="scores"]')) b.addEventListener('click', openScores);
for (const b of document.querySelectorAll('[data-open="home"]')) b.addEventListener('click', () => show('home'));

bindGestures($('stage'), { cell: () => cell, serial: () => game?.serial, act });
bindButtons($('app'), act);
bindKeys(() => screen === 'play', act);
addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('pagehide', pause);
addEventListener('online', () => scores.flush());
new ResizeObserver(() => { if (screen === 'play') layout(); }).observe($('stage'));
for (const t of ['gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(t, (e) => e.preventDefault());

show('home');
scores.flush();
// Сохраняет игру в телефоне, чтобы дальше она открывалась без сети.
async function install(tries = 8) {
  try { await navigator.serviceWorker.register('sw.js'); } catch {
    if (tries > 1) setTimeout(() => install(tries - 1), 3000);
  }
}
if ('serviceWorker' in navigator && location.protocol === 'https:') install();
