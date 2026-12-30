// Held keys, fresh presses since the last step, and dragging the mouse to turn the camera.
const BLOCK = new Set(['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);
const typing = (e) => e.target instanceof HTMLInputElement;

export function createInput(box) {
  const held = new Set();
  let keys = [];
  const turn = { x: 0, y: 0, zoom: 0 };
  let drag = null;
  const onWindow = {
    keydown(e) {
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e)) return;
      const onButton = e.target instanceof HTMLButtonElement;
      if (BLOCK.has(e.code) && !onButton) e.preventDefault();
      if (e.repeat || (onButton && e.code === 'Space')) return;
      held.add(e.code);
      keys.push(e.code);
    },
    keyup: (e) => held.delete(e.code),
    blur() {
      held.clear();
      drag = null;
      keys.push('Blur');
    },
    pointermove(e) {
      if (!drag) return;
      turn.x += e.clientX - drag.x;
      turn.y += e.clientY - drag.y;
      drag = { x: e.clientX, y: e.clientY };
    },
    pointerup: () => (drag = null),
    pointercancel: () => (drag = null),
  };
  const onBox = {
    pointerdown(e) {
      if (e.target instanceof HTMLCanvasElement) drag = { x: e.clientX, y: e.clientY };
    },
    wheel(e) {
      if (!(e.target instanceof HTMLCanvasElement)) return;
      e.preventDefault();
      turn.zoom += e.deltaY;
    },
  };
  for (const [k, f] of Object.entries(onWindow)) window.addEventListener(k, f);
  for (const [k, f] of Object.entries(onBox)) box.addEventListener(k, f, { passive: false });
  return {
    held,
    takeKeys() {
      const k = keys;
      keys = [];
      return k;
    },
    takeTurn() {
      const t = { ...turn };
      turn.x = turn.y = turn.zoom = 0;
      return t;
    },
    dispose() {
      for (const [k, f] of Object.entries(onWindow)) window.removeEventListener(k, f);
      for (const [k, f] of Object.entries(onBox)) box.removeEventListener(k, f);
    },
  };
}
