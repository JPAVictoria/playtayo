import { useEffect, useRef } from 'react';
import { GAMES } from './games/index.js';

// The picture stands still until the card is hovered or focused, then plays.
function Cover({ draw, cardRef }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const card = cardRef.current;
    const ctx = canvas.getContext('2d');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let t = 0;
    let last = 0;

    const loop = (now) => {
      t += Math.min(0.1, (now - last) / 1000);
      last = now;
      draw(ctx, t);
      raf = requestAnimationFrame(loop);
    };
    const start = () => {
      if (raf || still) return;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    draw(ctx, 0);
    // Draw again once the web font is in, or the title would keep the fallback font.
    let alive = true;
    document.fonts.load('900 100px "Grandstander Variable"').then(() => alive && draw(ctx, t), () => {});

    const on = ['pointerenter', 'focus'];
    const off = ['pointerleave', 'blur'];
    on.forEach((e) => card.addEventListener(e, start));
    off.forEach((e) => card.addEventListener(e, stop));
    return () => {
      alive = false;
      stop();
      on.forEach((e) => card.removeEventListener(e, start));
      off.forEach((e) => card.removeEventListener(e, stop));
    };
  }, [draw, cardRef]);

  return <canvas ref={ref} className="card-cover" width={1280} height={720} aria-hidden="true" />;
}

function GameCard({ game }) {
  const ref = useRef(null);
  return (
    <a ref={ref} className="card" href={game.path}>
      <Cover draw={game.drawCover} cardRef={ref} />
      <span className="card-body">
        <span className="card-text">
          <strong className="card-name">{game.name}</strong>
          <span>{game.blurb}</span>
        </span>
        <span className="card-play">Play</span>
      </span>
    </a>
  );
}

export default function Catalogue() {
  return (
    <main className="catalogue">
      <header>
        <h1>PlayTayo</h1>
        <p>Small games for one keyboard, alone or together.</p>
      </header>
      <ul className="shelf">
        {GAMES.map((game) => (
          <li key={game.path}>
            <GameCard game={game} />
          </li>
        ))}
      </ul>
      <p className="more">More games are on the way.</p>
    </main>
  );
}
