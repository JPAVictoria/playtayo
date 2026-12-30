import { useEffect, useRef, useState } from 'react';
import { ambience, closeAudio, unlockAudio } from './audio.js';
import { createGame, frame, store } from './game.js';
import { createInput } from './input.js';
import { indoors } from './layout.js';
import { createView } from './view/view.js';
import Screens from './Screens.jsx';
import './muntingaraw.css';

// Owns the 3D canvas and the single game loop. Per-frame state lives in the game object, never in
// React state: React only hears about it when something shown on screen has changed. The canvas is
// made here rather than in JSX because a WebGL canvas can't be reused after cleanup, and Strict
// Mode mounts twice.
const shown = (g) => ({
  screen: g.screen,
  saved: g.saved,
  look: g.look,
  day: g.day,
  minutes: Math.floor((g.hour * 60) / 5) * 5,
  stars: g.stars,
  needs: Object.fromEntries(Object.entries(g.needs).map(([k, v]) => [k, Math.round(v)])),
  request: g.request && { text: g.request.text, count: g.request.count, n: g.request.n || 1 },
  say: g.say?.text || '',
  note: g.note?.text || '',
  target: g.target?.label || '',
  acting: g.kid.act ? (g.kid.swing ? 'swing' : g.kid.act.loop ? 'loop' : 'act') : '',
  progress: g.kid.act && !g.kid.act.loop ? Math.min(1, Math.round((g.kid.act.t / g.kid.act.time) * 25) / 25) : 0,
  lava: g.lava ? { got: g.lava.got, ready: g.lava.grace <= 0, count: Math.ceil(g.lava.grace) } : null,
  help: g.help > 0,
  muted: g.muted,
  dark: g.fade > 0.5,
  drawing: g.screen === 'evening' ? g.drawings.at(-1) : null,
});

export default function MuntingAraw({ onExit }) {
  const boxRef = useRef(null);
  const bubbleRef = useRef(null);
  const gameRef = useRef(null);
  const [ui, setUi] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const box = boxRef.current;
    const stage = document.createElement('canvas');
    box.prepend(stage);
    let view = null;
    try {
      view = createView(stage, box);
    } catch (e) {
      console.error(e);
      stage.remove();
      setFailed(true);
      return undefined;
    }
    const input = createInput(box);
    const game = createGame(input);
    gameRef.current = game;
    let raf = 0;
    let last = performance.now();
    let was = '';
    let sinceSave = 0;
    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      const real = Math.max(0, (now - last) / 1000);
      const dt = Math.min(0.1, real); // clamp after tab switches
      last = now;
      frame(game, dt);
      view.render(game, dt);
      view.pace(real);
      ambience(game, indoors(game.kid.x, game.kid.z));

      // The speech bubble follows the parent without going through React.
      const bubble = bubbleRef.current;
      if (bubble) {
        const at = view.parentAt(game);
        bubble.classList.toggle('ma-far', !at);
        bubble.style.left = at ? `${at[0] * 100}%` : '';
        bubble.style.top = at ? `${at[1] * 100}%` : '';
      }
      const next = shown(game);
      const key = JSON.stringify(next);
      if (key !== was) {
        was = key;
        setUi(next);
      }
      sinceSave += dt;
      if (sinceSave > 5) {
        sinceSave = 0;
        if (game.screen === 'play') store(game);
      }
    };
    raf = requestAnimationFrame(loop);
    const wake = () => unlockAudio();
    const leave = () => store(game);
    window.addEventListener('pointerdown', wake);
    window.addEventListener('keydown', wake);
    window.addEventListener('pagehide', leave);

    // Dev-only, for inspecting and testing. The loop count should be 1.
    if (import.meta.env.DEV) {
      window.__playtayoLoops = (window.__playtayoLoops || 0) + 1;
      window.__playtayo = game;
    }
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
      window.removeEventListener('pagehide', leave);
      input.dispose();
      closeAudio();
      view.dispose();
      stage.remove();
      if (import.meta.env.DEV) window.__playtayoLoops -= 1;
    };
  }, []);

  return (
    <div ref={boxRef} className="game game-3d ma">
      {failed && <p className="ma-failed">Munting Araw could not start. It needs WebGL; try another browser.</p>}
      {ui && <Screens ui={ui} game={gameRef.current} bubbleRef={bubbleRef} onExit={onExit} />}
    </div>
  );
}
