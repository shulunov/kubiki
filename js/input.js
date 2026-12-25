// Два быстрых касания поля рядом друг с другом — мгновенный сброс.
// Обе точки должны прийтись на одну фигуру, иначе сбросилась бы следующая.
export function bindDoubleTap(el, serial, onDouble) {
  let down = null, last = null;
  el.addEventListener('pointerdown', (e) => { down = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp }; });
  el.addEventListener('pointercancel', () => { down = last = null; });
  el.addEventListener('pointerup', (e) => {
    const d = down; down = null;
    if (!d || d.id !== e.pointerId) return;
    if (e.timeStamp - d.t > 250 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 15) { last = null; return; }
    const tap = { x: d.x, y: d.y, t: d.t, serial: serial() };
    if (last && tap.t - last.t < 350 && tap.serial === last.serial && Math.hypot(tap.x - last.x, tap.y - last.y) < 60) {
      last = null; onDouble();
    } else last = tap;
  });
}

const REPEAT = new Set(['left', 'right', 'down']);
export function bindButtons(root, act) {
  for (const b of root.querySelectorAll('[data-act]')) {
    let timer;
    const stop = () => { clearTimeout(timer); b.classList.remove('on'); };
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault(); stop(); b.classList.add('on');
      const a = b.dataset.act; act(a);
      if (!REPEAT.has(a)) return;
      const loop = () => { act(a); timer = setTimeout(loop, 45); };
      timer = setTimeout(loop, a === 'down' ? 60 : 170);
    });
    for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, stop);
    // Нажатие с клавиатуры и из VoiceOver приходит как click без указателя.
    b.addEventListener('click', (e) => { if (e.detail === 0) act(b.dataset.act); });
  }
}

const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'down', ArrowUp: 'rotate', KeyZ: 'rotateBack', KeyC: 'hold', Space: 'drop', Escape: 'pause', KeyP: 'pause' };
export function bindKeys(playing, act) {
  addEventListener('keydown', (e) => {
    const a = KEYS[e.code];
    if (!a || !playing()) return;
    e.preventDefault();
    if (e.repeat && !REPEAT.has(a)) return;
    act(a);
  });
}
