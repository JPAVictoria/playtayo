import { H, W } from './constants.js';

// Held keys, fresh presses since the last frame, and the mouse. In a fight the mouse is captured
// and turns the view; in menus it is a normal pointer over the HUD.
const BLOCK = new Set(['Space', 'Enter', 'Escape', 'Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);

export function createInput(target, surface) {
  const held = new Set();
  let keys = [];
  let mx = 0;
  let my = 0;
  let wantCapture = false;
  const pointer = { x: -1, y: -1 };
  const captured = () => document.pointerLockElement === surface;
  const capture = () => surface.requestPointerLock()?.catch?.(() => {});

  const on = {
    keydown(e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return; // leave browser shortcuts alone
      if (BLOCK.has(e.code)) e.preventDefault();
      if (e.repeat) return;
      held.add(e.code);
      keys.push(e.code);
    },
    keyup: (e) => held.delete(e.code),
    blur() {
      held.clear();
      keys.push('Blur'); // the game pauses itself
    },
    mousedown(e) {
      if (e.target !== surface && !captured()) return;
      if (wantCapture && !captured()) {
        capture();
        return;
      }
      held.add(`Mouse${e.button}`);
      keys.push(`Mouse${e.button}`);
    },
    mouseup: (e) => held.delete(`Mouse${e.button}`),
    mousemove(e) {
      if (captured()) {
        mx += e.movementX;
        my += e.movementY;
        return;
      }
      const r = surface.getBoundingClientRect();
      pointer.x = ((e.clientX - r.left) / r.width) * W;
      pointer.y = ((e.clientY - r.top) / r.height) * H;
    },
    wheel: (e) => captured() && keys.push(e.deltaY > 0 ? 'WheelDown' : 'WheelUp'),
    contextmenu: (e) => e.preventDefault(),
  };
  // Esc frees the mouse without telling us about the key, so treat that as a pause.
  const onCapture = () => {
    if (captured() || !wantCapture) return;
    held.clear();
    keys.push('Blur');
  };

  for (const [k, f] of Object.entries(on)) target.addEventListener(k, f, { passive: k === 'wheel' });
  document.addEventListener('pointerlockchange', onCapture);

  return {
    held,
    pointer,
    /** Say whether the mouse should be steering the view. Call it from a key press or click. */
    grab(yes) {
      if (yes === wantCapture) return;
      wantCapture = yes;
      if (yes) capture();
      else if (captured()) document.exitPointerLock();
    },
    captured,
    takeKeys() {
      const k = keys;
      keys = [];
      return k;
    },
    takeMouse() {
      const m = [mx, my];
      mx = my = 0;
      return m;
    },
    dispose() {
      for (const [k, f] of Object.entries(on)) target.removeEventListener(k, f);
      document.removeEventListener('pointerlockchange', onCapture);
      if (captured()) document.exitPointerLock();
    },
  };
}
