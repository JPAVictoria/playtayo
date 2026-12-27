import { useEffect, useRef } from 'react';
import { CANVAS_H, CANVAS_W, FONT } from './constants.js';
import { createInput } from './input.js';
import { createGame, frame, render } from './game.js';

// Owns the canvas and the single game loop. All per-frame state lives in the game object,
// never in React state. Cleanup cancels the frame and removes every listener, so Strict
// Mode's mount-unmount-mount in development leaves exactly one loop running.
export default function PetJump({ onExit }) {
  const canvasRef = useRef(null);
  const exitRef = useRef(onExit);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = CANVAS_W * dpr;
    canvas.height = CANVAS_H * dpr;

    // Canvas text doesn't trigger web font loading by itself; the fallback shows until it's ready.
    document.fonts.load(`700 20px ${FONT}`).catch(() => {});

    const input = createInput(window);
    const game = createGame(input);
    game.exit = () => exitRef.current();
    let raf = 0;
    let last = performance.now();

    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - last) / 1000); // clamp after tab switches
      last = now;
      frame(game, dt);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      render(game, ctx);
    };
    raf = requestAnimationFrame(loop);

    // Dev-only check: type window.__playtayoLoops in the console; it should be 1.
    if (import.meta.env.DEV) {
      window.__playtayoLoops = (window.__playtayoLoops || 0) + 1;
      window.__playtayo = game; // dev-only, for inspecting and testing
    }

    return () => {
      cancelAnimationFrame(raf);
      input.dispose();
      if (import.meta.env.DEV) window.__playtayoLoops -= 1;
    };
  }, []);

  return <canvas ref={canvasRef} className="game" width={CANVAS_W} height={CANVAS_H} />;
}
