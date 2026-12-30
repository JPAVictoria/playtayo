import { useEffect, useRef, useState } from 'react';
import { COLORS, EXTRAS, HAIRS, HAIR_STYLES, KIDS, NEEDS, OUTFITS, SKINS, UNLOCKS } from './constants.js';
import { drawDiary, sentence } from './diary.js';
import { begin, cancelNew, mute, newChild, nextDay, resume, setLook, toTitle } from './game.js';

const clock = (m) => `${((Math.floor(m / 60) + 11) % 12) + 1}:${String(m % 60).padStart(2, '0')} ${m < 720 ? 'AM' : 'PM'}`;

const ICONS = {
  food: <path d="M4 11h16a8 8 0 0 1-16 0zm2-2a6 5 0 0 1 12 0z" />,
  energy: <path d="M14 2 5 13h5l-1 9 10-13h-6z" />,
  fun: <path d="M12 2l3 6.6 7 .8-5.2 4.8 1.4 7L12 17.7 5.8 21.2l1.4-7L2 9.4l7-.8z" />,
  clean: <path d="M12 2c5 6 7 9 7 12.5a7 7 0 0 1-14 0C5 11 7 8 12 2z" />,
  love: <path d="M12 21C4 15 2 11 2 8a5 5 0 0 1 10-1 5 5 0 0 1 10 1c0 3-2 7-10 13z" />,
};

export default function Screens({ ui, game, bubbleRef, onExit }) {
  const playing = ui.screen === 'play';
  return (
    <>
      {/* Roughens straight edges into crayon ones. */}
      <svg className="ma-defs" aria-hidden="true">
        <filter id="ma-crayon">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="4" />
          <feDisplacementMap in="SourceGraphic" scale="5" />
        </filter>
      </svg>
      <div className={`ma-night ${ui.dark && playing ? 'on' : ''}`} />
      {playing && <Hud ui={ui} bubbleRef={bubbleRef} />}
      {ui.screen === 'title' && <Title ui={ui} game={game} onExit={onExit} />}
      {ui.screen === 'create' && <Create game={game} />}
      {ui.screen === 'dress' && <Dress ui={ui} game={game} />}
      {ui.screen === 'pause' && <Pause ui={ui} game={game} />}
      {ui.screen === 'evening' && <Evening ui={ui} game={game} />}
    </>
  );
}

function Hud({ ui, bubbleRef }) {
  const { acting } = ui;
  return (
    <div className="ma-hud">
      <div className="ma-day">
        <strong>{clock(ui.minutes)}</strong>
        <span>Day {ui.day}</span>
      </div>
      <div className="ma-jobs">
        <span className="ma-stars">
          <Star /> {ui.stars}
        </span>
        {ui.request && (
          <p className="ma-request" key={ui.request.text}>
            {ui.request.text}
            {ui.request.n > 1 && ` (${ui.request.count}/${ui.request.n})`}
          </p>
        )}
      </div>
      <ul className="ma-needs">
        {NEEDS.map((n) => (
          <li key={n.id} className={ui.needs[n.id] < 25 ? 'low' : undefined} style={{ '--c': n.color, '--v': `${ui.needs[n.id]}%` }}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {ICONS[n.id]}
            </svg>
            <span className="ma-need-name">{n.name}</span>
            <span className="ma-bar" role="meter" aria-label={n.name} aria-valuenow={ui.needs[n.id]} aria-valuemin="0" aria-valuemax="100">
              <i />
            </span>
          </li>
        ))}
      </ul>
      {ui.say && (
        <p ref={bubbleRef} className="ma-say">
          <b>{ui.look.parent}</b> {ui.say}
        </p>
      )}
      <div className="ma-low">
        {ui.lava && <p className="ma-note ma-lava">{ui.lava.ready ? `Sparks ${ui.lava.got} of 6. Don't touch the floor!` : `Lava in ${ui.lava.count}`}</p>}
        {ui.note && !ui.lava && <p className="ma-note">{ui.note}</p>}
        {ui.help && !acting && (
          <p className="ma-help">
            <kbd>WASD</kbd> walk <kbd>Shift</kbd> run <kbd>Space</kbd> jump <kbd>E</kbd> use <span>Drag to look around, scroll to zoom</span>
          </p>
        )}
        {acting === 'act' && (
          <span className="ma-progress">
            <i style={{ width: `${ui.progress * 100}%` }} />
          </span>
        )}
        {acting === 'swing' && (
          <p className="ma-prompt">
            <kbd>Space</kbd> at the bottom to go higher <kbd>E</kbd> hop off
          </p>
        )}
        {acting === 'loop' && (
          <p className="ma-prompt">
            <kbd>E</kbd> Stop
          </p>
        )}
        {!acting && ui.target && !ui.lava && (
          <p className="ma-prompt">
            <kbd>E</kbd> {ui.target}
          </p>
        )}
      </div>
    </div>
  );
}

const Star = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    {ICONS.fun}
  </svg>
);

function Title({ ui, game, onExit }) {
  const [sure, setSure] = useState(false);
  const fresh = () => newChild(game);
  return (
    <div className="ma-title">
      <h1>
        <span>Munting</span> <span>Araw</span>
      </h1>
      <p>You are six. It is Saturday. The whole house is yours.</p>
      {sure ? (
        <div className="ma-buttons">
          <p className="ma-warn">
            Starting over erases {ui.look.name}, {ui.stars} stars and all the drawings.
          </p>
          <button type="button" className="ma-main" onClick={() => setSure(false)}>
            Keep {ui.look.name}
          </button>
          <button type="button" onClick={fresh}>
            Start over
          </button>
        </div>
      ) : (
        <div className="ma-buttons">
          {ui.saved && (
            <button type="button" className="ma-main" autoFocus onClick={() => resume(game)}>
              Play as {ui.look.name}, day {ui.day}
            </button>
          )}
          <button type="button" className={ui.saved ? undefined : 'ma-main'} autoFocus={!ui.saved} onClick={() => (ui.saved ? setSure(true) : fresh())}>
            {ui.saved ? 'New child' : 'Start'}
          </button>
          <button type="button" onClick={onExit}>
            All games
          </button>
        </div>
      )}
    </div>
  );
}

function Swatches({ label, colors, value, onPick }) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <div className="ma-swatches">
        {colors.map((c, i) => (
          <button key={c} type="button" aria-label={`${label} ${i + 1}`} aria-pressed={i === value} style={{ '--c': c }} onClick={() => onPick(i)} />
        ))}
      </div>
    </fieldset>
  );
}
function Choices({ label, items, value, onPick, stars = 0 }) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <div className="ma-choices">
        {items.map((o) => {
          const locked = o.stars > stars;
          return (
            <button key={o.id} type="button" disabled={locked} aria-pressed={o.id === value} onClick={() => onPick(o.id)}>
              {o.name}
              {locked && ` (${o.stars} stars)`}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function Clothes({ look, change, stars }) {
  return (
    <>
      <Choices label="Outfit" items={OUTFITS} value={look.outfit} onPick={(outfit) => change({ outfit })} stars={stars} />
      {look.outfit !== 'dino' && (
        <>
          <Swatches label={look.outfit === 'dress' ? 'Dress' : 'Shirt'} colors={COLORS} value={look.top} onPick={(top) => change({ top })} />
          <Swatches label={look.outfit === 'dress' ? 'Ribbon' : look.outfit === 'overalls' ? 'Overalls' : 'Shorts'} colors={COLORS} value={look.bottom} onPick={(bottom) => change({ bottom })} />
        </>
      )}
      <Choices label="Extra" items={EXTRAS} value={look.extra} onPick={(extra) => change({ extra })} stars={stars} />
    </>
  );
}

function Create({ game }) {
  const [look, set] = useState(game.look);
  const change = (part) => {
    const next = { ...look, ...part };
    set(next);
    setLook(game, next);
  };
  const start = (e) => {
    e.preventDefault();
    begin(game, { ...look, name: look.name.trim() || KIDS[look.kid].name });
  };
  return (
    <form className="ma-paper ma-side" onSubmit={start}>
      <h2>Who are you today?</h2>
      <div className="ma-choices ma-kids">
        {['boy', 'girl'].map((id) => (
          <button key={id} type="button" aria-pressed={look.kid === id} onClick={() => look.kid !== id && change({ ...KIDS[id], parent: look.parent })}>
            {id === 'boy' ? 'Boy' : 'Girl'}
          </button>
        ))}
      </div>
      <label className="ma-name">
        Name
        <input value={look.name} maxLength={12} autoComplete="off" spellCheck="false" onChange={(e) => change({ name: e.target.value })} />
      </label>
      <Swatches label="Skin" colors={SKINS} value={look.skin} onPick={(skin) => change({ skin })} />
      <Choices label="Hair" items={HAIR_STYLES} value={look.style} onPick={(style) => change({ style })} />
      <Swatches label="Hair color" colors={HAIRS} value={look.hair} onPick={(hair) => change({ hair })} />
      <Clothes look={look} change={change} stars={0} />
      <Choices label="Who is home with you?" items={[{ id: 'Nanay', name: 'Nanay (Mom)' }, { id: 'Tatay', name: 'Tatay (Dad)' }]} value={look.parent} onPick={(parent) => change({ parent })} />
      <div className="ma-buttons">
        <button type="submit" className="ma-main">
          Wake up
        </button>
        <button type="button" onClick={() => cancelNew(game)}>
          Back
        </button>
      </div>
    </form>
  );
}

function Dress({ ui, game }) {
  return (
    <div className="ma-paper ma-side">
      <h2>What to wear?</h2>
      <Clothes look={ui.look} change={(part) => setLook(game, { ...game.look, ...part })} stars={ui.stars} />
      <div className="ma-buttons">
        <button type="button" className="ma-main" autoFocus onClick={() => resume(game)}>
          Done
        </button>
      </div>
    </div>
  );
}

function Pause({ ui, game }) {
  const next = UNLOCKS.find((u) => u.stars > ui.stars);
  return (
    <div className="ma-cover">
      <div className="ma-paper">
        <h2>Paused</h2>
        <p>{next ? `${next.stars - ui.stars} more ${next.stars - ui.stars === 1 ? 'star' : 'stars'} until ${next.name}.` : 'You have unlocked everything!'}</p>
        <dl className="ma-keys">
          <dt>WASD or arrows</dt>
          <dd>Walk</dd>
          <dt>Shift</dt>
          <dd>Run</dd>
          <dt>Space</dt>
          <dd>Jump, swing higher</dd>
          <dt>E</dt>
          <dd>Use, pick up, stop</dd>
          <dt>Mouse</dt>
          <dd>Drag to look, scroll to zoom</dd>
          <dt>M</dt>
          <dd>Sound on or off</dd>
        </dl>
        <div className="ma-buttons">
          <button type="button" className="ma-main" autoFocus onClick={() => resume(game)}>
            Keep playing
          </button>
          <button type="button" onClick={() => mute(game)}>
            Turn sound {ui.muted ? 'on' : 'off'}
          </button>
          <button type="button" onClick={() => toTitle(game)}>
            Title screen
          </button>
        </div>
      </div>
    </div>
  );
}

function Evening({ ui, game }) {
  const ref = useRef(null);
  const { drawing } = ui;
  const key = drawing?.day;
  useEffect(() => {
    const d = game.drawings.at(-1);
    if (!ref.current || !d) return;
    const c = ref.current.getContext('2d');
    c.setTransform(2, 0, 0, 2, 0, 0);
    drawDiary(c, d);
  }, [key, game]);
  if (!drawing) return null;
  return (
    <div className="ma-cover ma-bed">
      <figure className="ma-drawing">
        <canvas ref={ref} width={1600} height={1200} role="img" aria-label={`A crayon drawing of day ${drawing.day}`} />
        <figcaption>
          {sentence(drawing)} <b>{drawing.look.name}, age 6</b>
        </figcaption>
      </figure>
      <div className="ma-buttons">
        <button type="button" className="ma-main" autoFocus onClick={() => nextDay(game)}>
          Wake up to day {ui.day + 1}
        </button>
        <button type="button" onClick={() => toTitle(game)}>
          Title screen
        </button>
      </div>
    </div>
  );
}
