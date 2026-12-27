// Keyboard input for two players on one keyboard.
// Held keys stay true while down. `*Pressed` flags are set on key-down and cleared after
// the next physics step consumes them, so a quick tap is never missed.

const PLAYER_KEYS = {
  KeyA: [0, 'left'],
  KeyD: [0, 'right'],
  KeyW: [0, 'jump'],
  KeyS: [0, 'down'],
  ArrowLeft: [1, 'left'],
  ArrowRight: [1, 'right'],
  ArrowUp: [1, 'jump'],
  ArrowDown: [1, 'down'],
};

// Keys whose browser default (scrolling, etc.) we block.
const BLOCK = new Set([...Object.keys(PLAYER_KEYS), 'Space', 'Enter', 'Escape']);

function makePad() {
  return {
    left: false,
    right: false,
    jump: false,
    down: false,
    jumpPressed: false,
    downPressed: false,
    leftPressed: false,
    rightPressed: false,
  };
}

export function createInput(target) {
  const pads = [makePad(), makePad()];
  let keys = []; // key codes pressed since the last frame, for menus and shortcuts

  function onDown(e) {
    if (BLOCK.has(e.code)) e.preventDefault();
    if (e.repeat) return;
    const m = PLAYER_KEYS[e.code];
    if (m) {
      const pad = pads[m[0]];
      pad[m[1]] = true;
      pad[`${m[1]}Pressed`] = true;
    }
    keys.push(e.code);
  }

  function onUp(e) {
    const m = PLAYER_KEYS[e.code];
    if (m) pads[m[0]][m[1]] = false;
  }

  // Release everything if the window loses focus, so no key gets stuck down.
  function onBlur() {
    for (const pad of pads) Object.assign(pad, makePad());
  }

  target.addEventListener('keydown', onDown);
  target.addEventListener('keyup', onUp);
  target.addEventListener('blur', onBlur);

  return {
    pads,
    takeKeys() {
      const k = keys;
      keys = [];
      return k;
    },
    clearPressed() {
      for (const pad of pads) {
        pad.jumpPressed = false;
        pad.downPressed = false;
        pad.leftPressed = false;
        pad.rightPressed = false;
      }
    },
    dispose() {
      target.removeEventListener('keydown', onDown);
      target.removeEventListener('keyup', onUp);
      target.removeEventListener('blur', onBlur);
    },
  };
}
