import { useEffect, useRef } from 'react';
import { H, W } from './constants.js';
import { closeAudio } from './audio.js';
import { createInput } from './input.js';
import { createGame, frame } from './game.js';
import { drawHud, drawLoading } from './draw/hud.js';
import { loadAssets } from './view/assets.js';
import { createView } from './view/view.js';

const FONTS = [['Saira Stencil One', 'stencil', '400'], ['Saira Variable', 'saira', '100 900']];

// Owns the two canvases (3D below, HUD above) and the single game loop. Per-frame state lives
// in the game object, never in React state. The canvases are made here rather than in JSX
// because a WebGL canvas can't be reused after cleanup, and Strict Mode mounts twice.
export default function Bantay({ onExit }) {
  const boxRef = useRef(null);
  const exitRef = useRef(onExit);

  useEffect(() => {
    const box = boxRef.current;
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
    let last = 0;
    let loaded = 0;
    for (const [name, file, weight] of FONTS) {
      new FontFace(name, `url(${import.meta.env.BASE_URL}bantay/${file}.woff2)`, { weight }).load().then((f) => {
        document.fonts.add(f);
        if (!gone && !view) drawLoading(ctx, loaded);
      }, () => {}); // the fallback fonts are fine
    }
    drawLoading(ctx, 0);
    const input = createInput(window, hud);
    const game = createGame(input);
    game.exit = () => exitRef.current();

    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); // clamp after tab switches
      last = now;
      const sim = frame(game, dt);
      view.render(game, dt, sim);
      drawHud(ctx, game, view);
    };

    (async () => {
      const assets = await loadAssets((k) => {
        loaded = k;
        if (!gone) drawLoading(ctx, k);
      });
      if (gone) return;
      const made = await createView(stage, assets, Math.min(1.5, window.devicePixelRatio || 1), window.matchMedia('(prefers-reduced-motion: reduce)').matches);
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
      box.textContent = 'The depot could not be loaded. This game needs WebGL and a connection; try reloading.';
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
      stage.remove();
      hud.remove();
      if (import.meta.env.DEV) window.__playtayoLoops -= 1;
    };
  }, []);

  return <div ref={boxRef} className="game game-3d" />;
}
