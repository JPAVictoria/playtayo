import { useEffect, useRef, useState } from 'react';
import { BAG, BUGS, COLORS, EXTRAS, FISH, HAIRS, HAIR_STYLES, KIDS, NEEDS, OUTFITS, SKINS, STICKERS, TOOLS, UNLOCKS, isFiesta } from './constants.js';
import { drawDiary, sentence } from './diary.js';
import { hearts } from './core.js';
import { HOMES, POND, RACE, RAMPS } from './layout.js';
import { NEIGHBORS } from './neighbors.js';
import { backToTalk, buy, choose, closeTalk } from './town.js';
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
  const talking = ui.screen === 'talk' && ui.talk;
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
      {talking && <Talk ui={ui} game={game} />}
      {ui.screen === 'shop' && ui.shop && <Shop ui={ui} game={game} />}
      {ui.screen === 'book' && <Book ui={ui} game={game} />}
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
        <span>Day {ui.day}{isFiesta(ui.day) && ', fiesta!'}</span>
      </div>
      <div className="ma-jobs">
        <span className="ma-stars">
          <Star /> {ui.stars}
        </span>
        <span className="ma-stars">
          <Coin /> {ui.coins}
        </span>
        <div className="ma-notes">
          {[ui.request && { ...ui.request, who: ui.look.parent }, ui.favor].filter(Boolean).map((r) => (
            <p className={`ma-request ${r === ui.favor ? 'ma-favor' : ''}`} key={r.text}>
              <small>{r.who}</small> {r.text}
              {r.n > 1 && ` (${r.count}/${r.n})`}
            </p>
          ))}
        </div>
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
          <b>{ui.sayer}</b> {ui.say}
        </p>
      )}
      <div className="ma-low">
        {ui.lava && <p className="ma-note ma-lava">{ui.lava.ready ? `Sparks ${ui.lava.got} of 6. Don't touch the floor!` : `Lava in ${ui.lava.count}`}</p>}
        {ui.match && (
          <p className="ma-note ma-lava">
            {ui.match.count ? `${ui.match.count}...` : ui.match.kind === 'tag' ? `Tagged ${ui.match.got} of ${ui.match.need}. ${ui.match.secs} seconds` : `Found ${ui.match.got} of ${ui.match.need}. ${ui.match.secs} seconds`}
          </p>
        )}
        {ui.race && <p className="ma-note ma-lava">{ui.race.count ? `${ui.race.count}...` : `Ring ${ui.race.ring + 1} of ${RACE.length}. ${ui.race.secs} seconds`}</p>}
        {ui.note && !ui.lava && <p className="ma-note">{ui.note}</p>}
        {ui.help && !acting && (
          <p className="ma-help">
            <kbd>WASD</kbd> walk <kbd>Shift</kbd> run <kbd>Space</kbd> jump <kbd>E</kbd> use <kbd>B</kbd> sticker book <span>Drag to look around, scroll to zoom. Your bicycle is by the front gate!</span>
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
        {ui.mini?.kind === 'hoop' && (
          <>
            <span className="ma-aim" aria-hidden="true">
              <i />
            </span>
            <p className="ma-prompt">
              <kbd>Space</kbd> shoot in the middle. {ui.mini.made} in, {ui.mini.shots} left <kbd>E</kbd> Stop
            </p>
          </>
        )}
        {ui.mini?.kind === 'rope' && (
          <p className="ma-prompt">
            <kbd>Space</kbd> jump when the rope comes down. {ui.mini.made} so far <kbd>E</kbd> Stop
          </p>
        )}
        {ui.mini?.kind === 'pot' && (
          <p className="ma-prompt">
            <kbd>Space</kbd> Whack it! {ui.mini.made} of 7 <kbd>E</kbd> Stop
          </p>
        )}
        {ui.mini?.kind === 'fish' && (
          <p className={`ma-prompt ${ui.mini.bite ? 'ma-bite' : ''}`}>
            {ui.mini.bite ? (
              <>
                <kbd>Space</kbd> A bite! Pull!
              </>
            ) : (
              <>
                Wait for the splash... <kbd>E</kbd> Stop
              </>
            )}
          </p>
        )}
        {acting === 'loop' && !ui.mini && (
          <p className="ma-prompt">
            <kbd>E</kbd> Stop
          </p>
        )}
        {!acting && ui.target && !ui.lava && (
          <p className="ma-prompt">
            {ui.riding && (
              <>
                <kbd>Space</kbd> hop, spin in the air <kbd>R</kbd> bell
              </>
            )}
            <kbd>E</kbd> {ui.target}
          </p>
        )}
      </div>
    </div>
  );
}

const Coin = () => (
  <svg viewBox="0 0 24 24" aria-label="pesos">
    <circle cx="12" cy="12" r="10" />
    <path d="M9 18V6h4a3.6 3.6 0 0 1 0 7.2H9M6.5 8.4h11M6.5 11h11" fill="none" />
  </svg>
);
const Hearts = ({ n }) => (
  <span className="ma-hearts" role="img" aria-label={`${n} of 5 hearts`}>
    {[0, 1, 2, 3, 4].map((i) => (
      <svg key={i} viewBox="0 0 24 24" className={i < n ? 'on' : undefined}>
        {ICONS.love}
      </svg>
    ))}
  </span>
);

function Talk({ ui, game }) {
  const { talk } = ui;
  return (
    <div className="ma-paper ma-talk">
      <header>
        <h2>{talk.name}</h2>
        <span>{talk.job}</span>
        <Hearts n={talk.hearts} />
      </header>
      <p aria-live="polite">{talk.text}</p>
      <div className="ma-choices">
        {talk.options.map((o, i) => (
          <button key={o} type="button" onClick={() => choose(game, i)}>
            <b>{i + 1}</b> {o}
          </button>
        ))}
      </div>
    </div>
  );
}

function Shop({ ui, game }) {
  return (
    <div className="ma-paper ma-side ma-shop">
      <h2>{ui.talk.name}</h2>
      <p>You have {ui.coins} pesos.</p>
      <ul>
        {ui.shop.map((o) => (
          <li key={o.id}>
            <span>
              <b>{o.name}</b>
              {o.about && <small>{o.about}</small>}
            </span>
            <button type="button" disabled={o.price > ui.coins} onClick={() => buy(game, o.id)}>
              {o.price ? `${o.price} pesos` : 'Take'}
            </button>
          </li>
        ))}
      </ul>
      {ui.note && <p className="ma-shopnote">{ui.note}</p>}
      <div className="ma-buttons">
        <button type="button" className="ma-main" onClick={() => closeTalk(game)}>
          Done
        </button>
        <button type="button" onClick={() => backToTalk(game)}>
          Back
        </button>
      </div>
    </div>
  );
}

// The street from above, a crayon map. The treasure is somewhere inside its circle.
function StreetMap({ game }) {
  const { kid, people, treasure, bike } = game;
  const off = [Math.sin(game.day * 2.3) * 3, Math.cos(game.day * 1.7) * 2];
  return (
    <svg className="ma-map" viewBox="-49 -11 108.5 48" role="img" aria-label="Map of the street">
      <rect x="-49" y="-11" width="108.5" height="48" fill="#a9d989" />
      <rect x="-49" y="18.6" width="108.5" height="6.4" fill="#a3a5b0" />
      <rect x="-16" y="-9" width="34" height="26" fill="#c4e8a5" stroke="#fff" strokeWidth="0.5" />
      <rect x="19.3" y="3.3" width="14.6" height="13.4" rx="1" fill="#efd3a0" />
      <ellipse cx={POND.x} cy={POND.z} rx={POND.rx} ry={POND.rz} fill="#7cc4e4" />
      <ellipse cx="43" cy="-4" rx="6.4" ry="4" fill="#8cc96b" />
      <rect x="-8" y="-5" width="16" height="10.5" fill="#e4432f" />
      {HOMES.filter((h) => h.z > 0).map((h) => (
        <rect key={`${h.x} ${h.z}`} x={h.x - 3.5} y={h.z - 2.5} width="7" height="5" fill={h.roof} />
      ))}
      <rect x="-21" y="11.3" width="3.5" height="2.3" fill="#ffb81f" />
      <rect x="-24.2" y="-5.8" width="3.4" height="3.2" fill="#b87a42" />
      {RAMPS.map(([x, z]) => (
        <rect key={x} x={x - 0.8} y={z - 1} width="1.6" height="2" fill="#ffb81f" />
      ))}
      {[['Home', 0, 1.2, '#fff'], ['Store', -19.3, 10.4], ['Pond', POND.x, 6], ['Playground', 26.6, 10.6], ['Ramps', 26.8, -4], ['Treehouse', -22.5, -7], ['Kalabaw', 43, -3.4], ['Garden', 51.5, 15]].map(([name, x, y, color]) => (
        <text key={name} x={x} y={y} fill={color || '#2b2a55'}>
          {name}
        </text>
      ))}
      {!treasure.found && <circle cx={treasure.x + off[0]} cy={treasure.z + off[1]} r="6" fill="none" stroke="#e4432f" strokeWidth="0.5" strokeDasharray="1.4 1" />}
      {people.filter((p) => p.out).map((p) => (
        <g key={p.id}>
          <circle cx={p.x} cy={p.z} r="0.9" fill="#7b55c7" stroke="#fff" strokeWidth="0.3" />
          <text className="ma-who" x={p.x} y={p.z - 1.3}>
            {game.tally[`met:${p.id}`] ? NEIGHBORS.find((n) => n.id === p.id).name.split(' ').at(-1) : '?'}
          </text>
        </g>
      ))}
      <circle cx={bike.x} cy={bike.z} r="0.7" fill="#2f7fd6" stroke="#fff" strokeWidth="0.3" />
      <circle cx={kid.x} cy={kid.z} r="1.3" fill="#ffc62e" stroke="#2b2a55" strokeWidth="0.45" />
      <text className="ma-who" x={kid.x} y={kid.z + 3}>
        You
      </text>
    </svg>
  );
}

function Book({ ui, game }) {
  const [tab, setTab] = useState('map');
  const where = (id) => {
    const p = game.people.find((q) => q.id === id);
    if (!p.out) return 'At home right now';
    if (p.x < -30) return 'By the pond';
    if (p.x < -15) return 'By the store';
    if (p.x < 18) return 'Outside your gate';
    if (p.x < 35) return 'At the playground';
    if (p.x < 46) return "By Mang Dodong's jeepney";
    return "By Lola Cora's garden";
  };
  const bag = Object.entries(BAG).filter(([id]) => game.bag[id]);
  return (
    <div className="ma-cover">
      <div className="ma-paper ma-book">
        <div className="ma-choices" role="group" aria-label="Pages">
          {[['map', 'Map'], ['friends', 'Neighbors'], ['stickers', `Stickers ${game.stickers.length}/${STICKERS.length}`], ['finds', 'Finds and bag']].map(([id, name]) => (
            <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>
              {name}
            </button>
          ))}
        </div>
        {tab === 'map' && <StreetMap game={game} />}
        {tab === 'friends' && (
          <ul className="ma-friends">
            {NEIGHBORS.map((n) => {
              const met = game.tally[`met:${n.id}`];
              return (
                <li key={n.id}>
                  <b>{met ? n.name : 'Someone new'}</b>
                  <Hearts n={hearts(game, n.id)} />
                  <small>
                    {met ? n.job : 'You have not talked yet'}. {where(n.id)}.
                  </small>
                </li>
              );
            })}
          </ul>
        )}
        {tab === 'stickers' && (
          <ul className="ma-stickers">
            {STICKERS.map((s, i) => {
              const on = game.stickers.includes(s.id);
              return (
                <li key={s.id} className={on ? 'on' : undefined} style={{ '--c': NEEDS[i % NEEDS.length].color }}>
                  <b>{s.name}</b>
                  <small>
                    {s.hint}
                    {!on && s.need[1] > 1 && ` (${Math.min(game.tally[s.need[0]] || 0, s.need[1])}/${s.need[1]})`}
                  </small>
                </li>
              );
            })}
          </ul>
        )}
        {tab === 'finds' && (
          <div className="ma-finds">
            {[['Bugs', BUGS, game.caught], ['From the pond', FISH, game.fish]].map(([name, list, got]) => (
              <section key={name}>
                <h2>{name}</h2>
                <ul>
                  {list.map((o) => (
                    <li key={o.id}>{got[o.id] ? `${o.name}: ${got[o.id]}` : '???'}</li>
                  ))}
                </ul>
              </section>
            ))}
            <section>
              <h2>Your bag</h2>
              <ul>
                {bag.map(([id, name]) => (
                  <li key={id}>
                    {name}: {game.bag[id]}
                  </li>
                ))}
                {Object.entries({ ...TOOLS, bike: 'bicycle', streamers: 'bicycle streamers', basket: 'puppy basket' }).filter(([id]) => game.owned[id]).map(([id, name]) => <li key={id}>{name}</li>)}
                {!bag.length && !Object.keys(game.owned).length && <li>Just some lint</li>}
              </ul>
            </section>
          </div>
        )}
        <div className="ma-buttons">
          <button type="button" className="ma-main" autoFocus onClick={() => resume(game)}>
            Close
          </button>
          <span className="ma-tip">{ui.coins} pesos in your pocket</span>
        </div>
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
      <p>You are six. It is Saturday. The whole street is yours.</p>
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
          <dt>Q</dt>
          <dd>Take out a toy from the store</dd>
          <dt>On your bicycle</dt>
          <dd>Space to hop, again to spin. R rings the bell</dd>
          <dt>C</dt>
          <dd>Take a picture</dd>
          <dt>F</dt>
          <dd>Call Pandesal, or send him home</dd>
          <dt>B</dt>
          <dd>Sticker book, neighbors and bag</dd>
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
