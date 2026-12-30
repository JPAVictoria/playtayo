// Everything is synthesised with the Web Audio API. Browsers allow sound only after a press,
// so the context is made on the first one.
let ac = null;
let master = null;
let noise = null;
let muted = false;
let beds = null; // rain, birds and crickets: always running, turned up and down
let tune = 0;
let nextNote = 0;

export function unlockAudio() {
  if (!ac) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    ac = new Ctor();
    master = ac.createGain();
    master.gain.value = muted ? 0 : 0.7;
    master.connect(ac.createDynamicsCompressor()).connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 2400;
    const rain = ac.createGain();
    rain.gain.value = 0;
    src.connect(f).connect(rain).connect(master);
    src.start();
    beds = { rain, muffle: f, chirp: 0 };
    nextNote = ac.currentTime + 0.3;
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
}

export function setMuted(m) {
  muted = m;
  if (ac) master.gain.setTargetAtTime(m ? 0 : 0.7, ac.currentTime, 0.03);
}

export function closeAudio() {
  if (ac) ac.close().catch(() => {});
  ac = null;
  beds = null;
}

function tone(freq, len, vol, { type = 'sine', to = freq, at = 0, attack = 0.005 } = {}) {
  const t = ac.currentTime + at;
  const o = ac.createOscillator();
  const v = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to !== freq) o.frequency.exponentialRampToValueAtTime(to, t + len);
  v.gain.setValueAtTime(0, t);
  v.gain.linearRampToValueAtTime(vol, t + attack);
  v.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(v).connect(master);
  o.start(t);
  o.stop(t + len + 0.02);
}

function hiss(freq, len, vol, { q = 1, to = freq, at = 0, type = 'bandpass' } = {}) {
  const t = ac.currentTime + at;
  const s = ac.createBufferSource();
  s.buffer = noise;
  const f = ac.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(freq, t);
  f.frequency.exponentialRampToValueAtTime(to, t + len);
  const v = ac.createGain();
  v.gain.setValueAtTime(vol, t);
  v.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(f).connect(v).connect(master);
  s.start(t, Math.random());
  s.stop(t + len + 0.02);
}

const hz = (n) => 440 * 2 ** ((n - 69) / 12);
const SCALE = [60, 62, 64, 67, 69, 72, 74, 76];
const some = (l) => l[Math.floor(Math.random() * l.length)];
// A toy xylophone: a pure bar, and a click of overtone.
const bar = (n, vol = 0.16, at = 0, len = 0.7) => {
  tone(hz(n), len, vol, { at });
  tone(hz(n) * 3.93, len * 0.25, vol * 0.35, { at });
};

const SOUNDS = {
  step: () => hiss(420 + Math.random() * 120, 0.06, 0.16, { q: 1.4 }),
  grass: () => hiss(2300, 0.09, 0.07, { q: 0.7 }),
  jump: () => tone(300, 0.16, 0.1, { to: 620 }),
  boing: () => tone(150, 0.4, 0.22, { to: 480, type: 'triangle' }),
  whoosh: () => hiss(500, 0.35, 0.16, { to: 1500 }),
  pick: () => tone(520, 0.09, 0.12, { to: 780 }),
  thud: () => tone(150, 0.14, 0.25, { to: 70 }),
  splash: () => (hiss(1300, 0.35, 0.3, { to: 500, q: 0.8 }), tone(500, 0.12, 0.08, { to: 1100, at: 0.05 })),
  munch: () => (hiss(1500, 0.07, 0.22, { q: 2 }), hiss(1100, 0.06, 0.18, { q: 2, at: 0.13 })),
  brush: () => hiss(3600, 0.13, 0.1, { to: 4600, q: 3 }),
  scribble: () => hiss(2600, 0.2, 0.08, { to: 3300, q: 4 }),
  snore: () => hiss(230, 1, 0.16, { to: 360, q: 5 }),
  rummage: () => [0, 0.2, 0.5, 0.9].forEach((at) => hiss(700 + Math.random() * 900, 0.1, 0.16, { at, q: 3 })),
  block: () => tone(620 + Math.random() * 220, 0.06, 0.2, { to: 420, type: 'triangle' }),
  crash: () => Array.from({ length: 9 }, (_, i) => tone(400 + Math.random() * 500, 0.07, 0.17, { type: 'triangle', at: i * 0.055 })),
  cloth: () => hiss(900, 0.3, 0.1, { to: 1700, q: 0.6 }),
  flush: () => hiss(900, 1.8, 0.2, { to: 200, q: 0.9 }),
  stir: () => hiss(1900, 0.22, 0.06, { to: 1300, q: 5 }),
  page: () => hiss(3000, 0.22, 0.12, { to: 5200, q: 0.8 }),
  piano: () => bar(some(SCALE), 0.2),
  tv: () => tone(hz(some(SCALE) + 12), 0.12, 0.028, { type: 'square' }),
  creak: () => tone(620, 0.35, 0.025, { to: 480, type: 'triangle', attack: 0.1 }),
  leaves: () => [0, 0.35, 0.8].forEach((at) => hiss(3200, 0.35, 0.16, { at, q: 0.5 })),
  sand: () => hiss(1700, 0.25, 0.11, { q: 0.7 }),
  pour: () => hiss(2500, 3, 0.09, { q: 1.6, to: 1700 }),
  kibble: () => Array.from({ length: 12 }, (_, i) => hiss(2000 + Math.random() * 900, 0.03, 0.2, { q: 5, at: i * 0.07 })),
  hello: () => [64, 60].forEach((n, i) => bar(n + 12, 0.12, i * 0.22)),
  hug: () => [60, 64, 67].forEach((n, i) => bar(n, 0.12, i * 0.12, 1.2)),
  bark: () => [0, 0.19].forEach((at) => tone(430, 0.11, 0.2, { to: 210, type: 'sawtooth', at })),
  bell: () => [72, 76].forEach((n, i) => bar(n, 0.14, i * 0.14, 0.9)),
  star: () => [72, 76, 79, 84].forEach((n, i) => bar(n, 0.16, i * 0.09)),
  spark: () => [79, 86].forEach((n, i) => bar(n, 0.14, i * 0.06)),
  lava: () => (tone(70, 1.4, 0.3, { to: 45, type: 'sawtooth' }), hiss(200, 1.4, 0.3, { q: 1 })),
  sizzle: () => hiss(5000, 0.9, 0.2, { to: 1800, q: 0.5 }),
  coin: () => [88, 93].forEach((n, i) => bar(n, 0.13, i * 0.07, 0.4)),
  ring: () => [0, 0.14].forEach((at) => (tone(2100, 0.3, 0.08, { at }), tone(3150, 0.22, 0.05, { at }))),
  honk: () => [0, 0.2].forEach((at) => (tone(392, 0.13, 0.09, { type: 'square', at }), tone(494, 0.13, 0.07, { type: 'square', at }))),
  quack: () => [0, 0.17].forEach((at) => tone(520, 0.12, 0.09, { to: 330, type: 'sawtooth', at })),
  cluck: () => [0, 0.12, 0.3].forEach((at) => tone(760, 0.06, 0.1, { to: 520, type: 'triangle', at })),
  meow: () => (tone(620, 0.22, 0.09, { to: 960, type: 'triangle', attack: 0.05 }), tone(960, 0.3, 0.08, { to: 560, type: 'triangle', at: 0.2, attack: 0.02 })),
  giggle: () => [0, 0.1, 0.2, 0.31].forEach((at, i) => tone(820 + (i % 2) * 190, 0.08, 0.08, { to: 1050, type: 'triangle', at })),
  whistle: () => (tone(1500, 0.16, 0.08, { to: 2300 }), tone(1700, 0.24, 0.08, { to: 2600, at: 0.2 })),
  plop: () => tone(300, 0.16, 0.24, { to: 900 }),
  blow: () => hiss(900, 0.3, 0.05, { to: 1800, q: 2 }),
  moo: () => tone(150, 1.1, 0.16, { to: 105, type: 'sawtooth', attack: 0.15 }),
  shutter: () => [0, 0.09].forEach((at) => hiss(3400, 0.04, 0.25, { at, q: 1 })),
  boom: () => (hiss(160, 0.9, 0.3, { to: 70, q: 0.7 }), hiss(4200, 0.8, 0.05, { at: 0.15, q: 0.5 })),
  lullaby: () => [67, 64, 60, 62, 64, 60].forEach((n, i) => bar(n, 0.12, i * 0.42, 1.6)),
};

export function play(name) {
  if (ac && ac.state === 'running' && !muted) SOUNDS[name]?.();
}

// A slow, wandering xylophone. Chords step round; the melody picks from each one.
const CHORDS = [[60, 64, 67, 72], [57, 60, 64, 69], [65, 69, 72, 77], [55, 59, 62, 67]];

/** Called every frame: weather, birds, crickets and the background tune. */
export function ambience(g, inside) {
  if (!ac || ac.state !== 'running') return;
  const t = ac.currentTime;
  const live = g.screen === 'play' || g.screen === 'title' || g.screen === 'create' || g.screen === 'dress' || g.screen === 'talk' || g.screen === 'shop' || g.screen === 'book';
  beds.rain.gain.setTargetAtTime(live ? g.rain * (inside ? 0.05 : 0.13) : 0, t, 0.3);
  beds.muffle.frequency.setTargetAtTime(inside ? 700 : 2600, t, 0.3);
  if (muted || !live) {
    nextNote = t + 0.5;
    return;
  }
  if (t > beds.chirp) {
    const night = g.hour > 18.4;
    beds.chirp = t + (night ? 0.9 : 2 + Math.random() * 4);
    const soft = inside ? 0.35 : 1;
    if (night) for (let i = 0; i < 4; i++) tone(4300, 0.035, 0.022 * soft, { at: i * 0.06 });
    else if (g.rain < 0.2) {
      const f = 2300 + Math.random() * 1300;
      for (let i = 0; i < 3; i++) tone(f, 0.09, 0.035 * soft, { to: f * 1.35, at: i * 0.13 });
    }
  }
  if (nextNote < t - 1) nextNote = t; // the tab was asleep
  if (nextNote < t + 0.1) {
    const chord = CHORDS[Math.floor(tune / 8) % 4];
    const at = nextNote - t;
    if (tune % 8 === 0) tone(hz(chord[0] - 12), 1.8, 0.06, { type: 'triangle', at: Math.max(0, at), attack: 0.03 });
    if (tune % 2 === 0 || Math.random() < 0.3) bar(some(chord) + (Math.random() < 0.25 ? 12 : 0), 0.035, Math.max(0, at), 0.9);
    tune += 1;
    nextNote += g.hour > 18.4 ? 0.42 : 0.31;
  }
}
