// Keyboard + mouse input: WASD/arrows drive, Space nitro, Shift handbrake drift,
// P/Esc pause, R retry, M mute, Enter confirm. Mouse clicks hit canvas buttons.
export const ACTION_PAUSE = 1;
export const ACTION_CONFIRM = 2;
export const ACTION_RETRY = 4;
export const ACTION_MUTE = 8;
export const ACTION_BACK = 16;

export function createInput(canvas, view) {
  const keys = new Set();
  let actions = 0;
  let click = null;
  const down = (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    if (k === 'p' || k === 'escape') actions |= ACTION_PAUSE;
    if (k === 'enter') actions |= ACTION_CONFIRM;
    if (k === 'r') actions |= ACTION_RETRY;
    if (k === 'm') actions |= ACTION_MUTE;
    if (k === 'backspace') actions |= ACTION_BACK;
  };
  const up = (e) => keys.delete(e.key.toLowerCase());
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect();
    click = {
      x: ((e.clientX - r.left) / r.width) * view.width,
      y: ((e.clientY - r.top) / r.height) * view.height,
    };
  });
  const has = (...ks) => ks.some((k) => keys.has(k));
  return {
    drive() {
      return {
        throttle: has('w', 'arrowup') ? 1 : 0,
        brake: has('s', 'arrowdown') ? 1 : 0,
        steer: (has('a', 'arrowleft') ? -1 : 0) + (has('d', 'arrowright') ? 1 : 0),
        nitro: has(' '),
        handbrake: has('shift'),
      };
    },
    takeActions() { const a = actions; actions = 0; return a; },
    takeClick() { const c = click; click = null; return c; },
    pointer() { return click; },
  };
}
