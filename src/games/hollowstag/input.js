// Held keys, a queue of fresh presses since the last frame, and mouse movement.
// Clicking the game captures the mouse; clicks then arrive as 'Mouse0' and 'Mouse2'.
const BLOCK = new Set(['Space', 'Enter', 'Escape', 'Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);

export function createInput(target, surface) {
  const held = new Set();
  let keys = [];
  let mx = 0;
  let my = 0;
  const captured = () => document.pointerLockElement === surface;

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
      if (captured()) keys.push(`Mouse${e.button}`);
      else if (e.target === surface) surface.requestPointerLock()?.catch?.(() => {});
    },
    mousemove(e) {
      if (!captured()) return;
      mx += e.movementX;
      my += e.movementY;
    },
    contextmenu: (e) => e.preventDefault(),
  };
  // Esc frees the mouse without telling us about the key, so treat that as a pause.
  const onCapture = () => !captured() && keys.push('Blur');

  for (const [k, f] of Object.entries(on)) target.addEventListener(k, f);
  document.addEventListener('pointerlockchange', onCapture);

  return {
    held,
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
