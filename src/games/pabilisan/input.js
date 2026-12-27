// Held keys, and a queue of fresh presses since the last frame.
const BLOCK = new Set(['Space', 'Enter', 'Escape', 'Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Slash', 'Period', 'Comma']);

export const KEYS = [
  { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', drift: 'Space', camera: 'KeyE', reset: 'KeyQ' },
  { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', drift: 'Slash', camera: 'Period', reset: 'Comma' },
];

export function createInput(target) {
  const held = new Set();
  let keys = [];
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
  };
  for (const [k, f] of Object.entries(on)) target.addEventListener(k, f);
  return {
    held,
    takeKeys() {
      const k = keys;
      keys = [];
      return k;
    },
    /** Fills in a car's controls from one player's keys, or both sets when alone. */
    drive(car, sets) {
      const down = (name) => sets.some((s) => held.has(s[name]));
      car.controls.gas = down('up') ? 1 : 0;
      car.controls.brake = down('down') ? 1 : 0;
      car.controls.steer = (down('right') ? 1 : 0) - (down('left') ? 1 : 0);
      car.controls.drift = down('drift');
    },
    dispose() {
      for (const [k, f] of Object.entries(on)) target.removeEventListener(k, f);
    },
  };
}
