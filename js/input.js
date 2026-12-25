// Жесты на поле: вбок — двигать, касание — повернуть, вниз — ускорить,
// резко вниз — сбросить, вверх — в запас.
export function bindGestures(el, { cell, serial, act }) {
  let g = null;
  el.addEventListener('pointerdown', (e) => {
    if (g) return;
    el.setPointerCapture(e.pointerId);
    g = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: e.timeStamp, axis: null, serial: serial(), trail: [] };
  });
  el.addEventListener('pointermove', (e) => {
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x0, dy = e.clientY - g.y0, step = cell();
    g.trail.push([e.timeStamp, e.clientY]);
    if (g.trail.length > 12) g.trail.shift();
    if (!g.axis && Math.max(Math.abs(dx), Math.abs(dy)) > 10) g.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
    if (g.axis === 'x') {
      while (Math.abs(e.clientX - g.x) >= step * 0.9) {
        const d = Math.sign(e.clientX - g.x);
        act(d > 0 ? 'right' : 'left'); g.x += d * step * 0.9;
      }
    } else if (g.axis === 'y' && serial() === g.serial) {
      while (e.clientY - g.y >= step) { act('down'); g.y += step; }
    }
  });
  const end = (e) => {
    if (!g || e.pointerId !== g.id) return;
    const d = g; g = null;
    if (e.type === 'pointercancel') return;
    if (!d.axis) { if (e.timeStamp - d.t < 400) act('rotate'); return; }
    if (d.axis !== 'y' || serial() !== d.serial) return;
    const dy = e.clientY - d.y0;
    const from = d.trail.find(([t]) => e.timeStamp - t <= 90);
    const speed = from ? (e.clientY - from[1]) / Math.max(8, e.timeStamp - from[0]) : 0;
    if (dy < -36) act('hold');
    else if (dy > 36 && speed > 0.7) act('drop');
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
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
