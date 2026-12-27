import { useEffect, useRef } from 'react';
import { H, W } from './constants.js';
import { closeAudio } from './audio.js';
import { createInput } from './input.js';
import { createGame, frame } from './game.js';
import { drawHud, drawLoading } from './draw/hud.js';
import { loadAssets } from './view/assets.js';
import { createView } from './view/view.js';

// Owns the two canvases (3D below, HUD above) and the single game loop. Per-frame state lives
// in the game object, never in React state. The canvases are made here rather than in JSX
// because a WebGL canvas can't be reused after cleanup, and Strict Mode mounts twice.
export default function Pabilisan({ onExit }) {
  const boxRef = useRef(null);
  const exitRef = useRef(onExit);

  useEffect(() => {
    const box = boxRef.current;
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const stage = document.createElement('canvas');
    const hud = document.createElement('canvas');
    hud.width = W * 2;
    hud.height = H * 2;
    box.append(stage, hud);
    const ctx = hud.getContext('2d');
    ctx.scale(2, 2);

    let view = null;
    let gone = false;
    let raf = 0;
    const font = new FontFace('Overpass', `url(${import.meta.env.BASE_URL}pabilisan/overpass.woff2)`, { weight: '100 900' });
    drawLoading(ctx, 0);
    const input = createInput(window);
    const game = createGame(input);
    game.exit = () => exitRef.current();
    let last = 0;
    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); // clamp after tab switches
      last = now;
      const sim = frame(game, dt);
      view.render(game, dt, sim);
      drawHud(ctx, game);
    };
    (async () => {
      const [assets] = await Promise.all([
        loadAssets((k) => !gone && drawLoading(ctx, k)),
        font.load().then((f) => document.fonts.add(f), () => {}), // signs are painted with it; the fallback is fine
      ]);
      if (gone) return;
      const made = await createView(stage, assets, dpr, window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      if (gone) {
        made.dispose();
        return;
      }
      view = made;
      input.takeKeys();
      if (import.meta.env.DEV) window.__playtayoView = view;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    })().catch((e) => {
      console.error(e);
      if (gone) return;
      stage.remove();
      hud.remove();
      box.textContent = 'The race could not be loaded. This game needs WebGL and a connection; try reloading.';
    });

    // Dev-only, for inspecting and testing. The loop count should be 1.
    if (import.meta.env.DEV) {
      window.__playtayoLoops = (window.__playtayoLoops || 0) + 1;
      window.__playtayo = game;
    }
    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      input.dispose();
      closeAudio();
      view?.dispose();
      box.textContent = '';
      if (import.meta.env.DEV) window.__playtayoLoops -= 1;
    };
  }, []);

  return <div ref={boxRef} className="game game-3d" />;
}
