import { useEffect, useRef, useState } from 'react';
import { GAMES } from './games/index.js';

const SCALE = 2; // pictures are drawn at 1280x720; this keeps them sharp when they fill the window

// The picture stands still until its panel is open, then plays.
function Cover({ draw, focus, playing }) {
  const ref = useRef(null);
  const time = useRef(0);

  useEffect(() => {
    const ctx = ref.current.getContext('2d');
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    draw(ctx, time.current);
    if (!playing || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    let last = performance.now();
    let raf = 0;
    const loop = (now) => {
      time.current += Math.min(0.1, Math.max(0, now - last) / 1000);
      last = now;
      draw(ctx, time.current);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [draw, playing]);

  return (
    <canvas
      ref={ref}
      className="scene-art"
      width={1280 * SCALE}
      height={720 * SCALE}
      style={{ '--focus-closed': `${focus[0] * 100}%`, '--focus-open': `${focus[1] * 100}%` }}
      aria-hidden="true"
    />
  );
}

export default function Catalogue() {
  const [open, setOpen] = useState(1);
  const links = useRef([]);

  // Left / Right pick a game, Enter plays it. Focusing a link opens its panel.
  useEffect(() => {
    const onKey = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (step) {
        e.preventDefault();
        links.current[(open + step + GAMES.length) % GAMES.length].focus();
      } else if (e.key === 'Enter' && !e.repeat) {
        // The open panel can differ from the focused one after the mouse has moved.
        e.preventDefault();
        links.current[open].click();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <main className="catalogue">
      <h1>PlayTayo</h1>
      <ul className="scenes">
        {GAMES.map((game, i) => (
          <li key={game.path} className={i === open ? 'open' : undefined}>
            <a
              ref={(el) => {
                links.current[i] = el;
              }}
              className="scene"
              href={game.path}
              onPointerMove={() => setOpen(i)}
              onFocus={() => setOpen(i)}
            >
              <Cover draw={game.drawCover} focus={game.focus} playing={i === open} />
              <span className="scene-text">
                <strong className="scene-name">{game.name}</strong>
                <span className="scene-more">
                  <span className="scene-inner">
                    <span className="scene-blurb">{game.blurb}</span>
                    <span className="scene-go">
                      <span className="scene-play">Play</span>
                      <span>{game.players}</span>
                    </span>
                  </span>
                </span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </main>
  );
}
