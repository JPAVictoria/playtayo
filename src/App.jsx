import { Suspense } from 'react';
import Catalogue from './Catalogue.jsx';
import { GAMES } from './games/index.js';

// Two kinds of page, so plain links and the address bar are enough; no router needed.
export default function App() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  if (path === '/') return <Catalogue />;

  const game = GAMES.find((g) => g.path === path);
  if (!game) {
    return (
      <main className="catalogue">
        <h1>No game here</h1>
        <p>
          <a href="/">See all games</a>
        </p>
      </main>
    );
  }
  return (
    <main className="stage">
      <title>{`${game.name} | PlayTayo`}</title>
      <Suspense fallback={null}>
        <game.Component onExit={() => window.location.assign('/')} />
      </Suspense>
    </main>
  );
}
