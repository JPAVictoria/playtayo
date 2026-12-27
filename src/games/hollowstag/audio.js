// Everything is synthesised with the Web Audio API. Browsers allow sound only after a key
// press, so the context is made on the first one.
let ac = null;
let master = null;
let hall = null; // reverb
let noise = null;
let muted = false;
let nextBar = 0;
let bar = 0;

export function unlockAudio() {
  if (!ac) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    ac = new Ctor();
    master = ac.createGain();
    master.gain.value = muted ? 0 : 0.9;
    const comp = ac.createDynamicsCompressor();
    master.connect(comp).connect(ac.destination);

    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // A stone hall: three seconds of fading noise.
    const ir = ac.createBuffer(2, ac.sampleRate * 3, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const r = ir.getChannelData(c);
      for (let i = 0; i < r.length; i++) r[i] = (Math.random() * 2 - 1) * (1 - i / r.length) ** 3;
    }
    hall = ac.createConvolver();
    hall.buffer = ir;
    const wet = ac.createGain();
    wet.gain.value = 0.45;
    hall.connect(wet).connect(master);
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
}

export function toggleMute() {
  muted = !muted;
  if (ac) master.gain.setTargetAtTime(muted ? 0 : 0.9, ac.currentTime, 0.03);
  return muted;
}

export function closeAudio() {
  if (ac) ac.close().catch(() => {});
  ac = null;
  nextBar = 0;
}

function envelope(t, vol, dur, attack, wet) {
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(master);
  if (wet) g.connect(hall);
  return g;
}

function tone(freq, { to = freq, dur = 0.2, vol = 0.1, type = 'sine', at = 0, attack = 0.006, wet = true } = {}) {
  if (!ac) return;
  const t = ac.currentTime + at;
  const o = ac.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(to, t + dur);
  o.connect(envelope(t, vol, dur, attack, wet));
  o.start(t);
  o.stop(t + dur + 0.05);
}

function hiss(freq, { to = freq, dur = 0.2, vol = 0.2, q = 1, at = 0, attack = 0.01, type = 'bandpass', wet = true } = {}) {
  if (!ac) return;
  const t = ac.currentTime + at;
  const s = ac.createBufferSource();
  s.buffer = noise;
  s.loop = true;
  const f = ac.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(freq, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  s.connect(f).connect(envelope(t, vol, dur, attack, wet));
  s.start(t, Math.random() * 0.5);
  s.stop(t + dur + 0.05);
}

const bell = (f, vol, dur, at = 0) => [1, 2.76, 5.4].forEach((m, i) => tone(f * m, { dur: dur / (i + 1), vol: vol / (i + 1), at }));

export const sfx = {
  step: () => hiss(900, { to: 500, dur: 0.09, vol: 0.05 }),
  roll: () => hiss(500, { to: 1300, dur: 0.3, vol: 0.2, attack: 0.05 }),
  swing: (p = 1) => hiss(900 * p, { to: 3200 * p, dur: 0.2, vol: 0.3, q: 1.6, attack: 0.05 }),
  hit: (big) => {
    hiss(2600, { to: 700, dur: 0.13, vol: 0.45, attack: 0.002 });
    tone(big ? 120 : 170, { to: 45, dur: big ? 0.35 : 0.18, vol: big ? 0.6 : 0.35, wet: false });
    bell(big ? 700 : 1150, 0.05, 0.4);
  },
  hurt: () => {
    hiss(1200, { to: 240, dur: 0.25, vol: 0.5, attack: 0.002 });
    tone(140, { to: 38, dur: 0.4, vol: 0.6 });
  },
  // Steel on steel, ringing: the sound of a good parry.
  parry: () => {
    hiss(6000, { to: 2200, dur: 0.12, vol: 0.5, attack: 0.001 });
    bell(1320, 0.16, 1.5);
    bell(1985, 0.09, 1.1);
    tone(210, { to: 60, dur: 0.25, vol: 0.4 });
  },
  raise: () => hiss(1500, { to: 3400, dur: 0.12, vol: 0.12, q: 2 }),
  jump: () => hiss(420, { to: 900, dur: 0.16, vol: 0.16, attack: 0.02 }),
  land: () => {
    hiss(700, { to: 220, dur: 0.16, vol: 0.24, attack: 0.004 });
    tone(80, { to: 42, dur: 0.14, vol: 0.25, wet: false });
  },
  danger: () => [98, 147].forEach((f) => tone(f, { to: f * 1.06, dur: 0.7, vol: 0.2, type: 'sawtooth', attack: 0.05 })),
  glint: () => bell(2100, 0.045, 0.45),
  clink: () => bell(1600, 0.04, 0.3),
  heal: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, { dur: 0.9, vol: 0.07, at: i * 0.07 })),
  slam: () => {
    tone(95, { to: 28, dur: 0.8, vol: 0.8 });
    hiss(1400, { to: 160, dur: 0.6, vol: 0.45, attack: 0.004 });
  },
  vanish: () => hiss(5200, { to: 900, dur: 0.7, vol: 0.16, attack: 0.1 }),
  thread: () => tone(1250, { to: 1900, dur: 0.6, vol: 0.05, attack: 0.3 }),
  cross: () => {
    hiss(5000, { to: 500, dur: 0.34, vol: 0.6, q: 0.8, attack: 0.005 });
    bell(880, 0.06, 0.8);
  },
  broken: () => {
    bell(196, 0.22, 2.4);
    tone(80, { to: 32, dur: 0.9, vol: 0.6 });
  },
  swell: () => {
    hiss(180, { to: 2600, dur: 1.7, vol: 0.4, attack: 1.55 });
    [73, 110, 147].forEach((f) => tone(f, { to: f * 2, dur: 1.8, vol: 0.12, type: 'sawtooth', attack: 1.6 }));
  },
  menu: () => bell(587, 0.08, 1.2),
  death: () => [147, 139, 110, 73].forEach((f, i) => tone(f, { dur: 2.6, vol: 0.16, type: 'triangle', at: i * 0.35, attack: 0.1 })),
  victory: () => [294, 370, 440, 587, 740, 880].forEach((f, i) => tone(f, { dur: 2.8, vol: 0.09, type: 'triangle', at: i * 0.16, attack: 0.03 })),
};

// ---- Music: a slow lament, one bar scheduled at a time ----

const CHORDS = [[146.8, 220, 293.7, 349.2], [116.5, 174.6, 293.7, 349.2], [98, 196, 233.1, 293.7], [110, 164.8, 277.2, 329.6]];
const TUNE = [[880, 698.5, 587.3], [932.3, 698.5, 587.3], [784, 587.3, 466.2], [659.3, 554.4, 440]];

/** mood: 'calm' (menus), 'fight' or 'eclipse'. Call every frame; it does little most of the time. */
export function playMusic(mood) {
  if (!ac || ac.state !== 'running' || ac.currentTime < nextBar - 0.1) return;
  const at = Math.max(0.02, nextBar - ac.currentTime);
  const beat = mood === 'eclipse' ? 0.5 : mood === 'fight' ? 0.6 : 0.95;
  const len = beat * 4;
  const chord = CHORDS[bar % 4];
  chord.forEach((f, i) => {
    tone(f, { dur: len * 1.25, vol: i ? 0.03 : 0.06, type: 'triangle', at, attack: len * 0.35 });
    tone(f * 1.004, { dur: len * 1.25, vol: 0.012, type: 'sawtooth', at, attack: len * 0.4 });
  });
  TUNE[bar % 4].forEach((f, i) => {
    if (mood === 'calm' && i === 1) return;
    tone(f, { dur: 1.7, vol: 0.026, at: at + beat * [0, 1.5, 3][i], attack: 0.01 });
  });
  if (mood !== 'calm') {
    for (let i = 0; i < 8; i++) tone(chord[[0, 2, 1, 3][i % 4]] * 2, { dur: 0.3, vol: 0.02, type: 'triangle', at: at + (i * beat) / 2 });
    const drums = mood === 'eclipse' ? [0, 0.75, 1.5, 2, 2.75, 3.5] : [0, 2.5];
    for (const d of drums) tone(88, { to: 36, dur: 0.4, vol: 0.28, at: at + d * beat });
  }
  nextBar = ac.currentTime + at + len;
  bar += 1;
}
