// Everything is synthesised with the Web Audio API. Browsers allow sound only after a key
// press, so the context is made on the first one.
let ac = null;
let master = null;
let yard = null; // echo off the walls
let noise = null;
let drive = null; // soft clipping that gives shots their weight
let muted = false;
let nextBar = 0;
let bar = 0;
const ear = { x: 0, z: 0, yaw: 0 };

export function unlockAudio() {
  if (!ac) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    ac = new Ctor();
    master = ac.createGain();
    master.gain.value = muted ? 0 : 0.8;
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 6;
    master.connect(comp).connect(ac.destination);

    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    drive = ac.createWaveShaper();
    drive.curve = Float32Array.from({ length: 513 }, (_, i) => Math.tanh((i / 256 - 1) * 2.6));
    drive.connect(master);

    // Concrete and steel: a few hard slaps, then a dark tail.
    const ir = ac.createBuffer(2, ac.sampleRate * 1.9, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const r = ir.getChannelData(c);
      let low = 0;
      for (let i = 0; i < r.length; i++) {
        const t = i / ac.sampleRate;
        const slap = [0.045, 0.083, 0.14, 0.21].reduce((s, at, n) => s + Math.exp(-(((t - at - c * 0.006) * 420) ** 2)) * (3 - n * 0.6), 0);
        low += ((Math.random() * 2 - 1) - low) * (0.5 - Math.min(0.42, t * 0.4));
        r[i] = low * (Math.exp(-t * 3.4) + slap);
      }
    }
    yard = ac.createConvolver();
    yard.buffer = ir;
    const wet = ac.createGain();
    wet.gain.value = 0.42;
    yard.connect(wet).connect(master);
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
}

export function toggleMute() {
  muted = !muted;
  if (ac) master.gain.setTargetAtTime(muted ? 0 : 0.8, ac.currentTime, 0.03);
  return muted;
}

export function closeAudio() {
  if (ac) ac.close().catch(() => {});
  ac = null;
  nextBar = 0;
}

/** Where the listener stands, so distant sounds fade and pan. */
export function listen(x, z, yaw) {
  Object.assign(ear, { x, z, yaw });
}

function out(t, vol, dur, attack, { wet = true, at = null, hard = false } = {}) {
  const g = ac.createGain();
  let v = vol;
  let last = g;
  if (at) {
    const dx = at[0] - ear.x;
    const dz = at[1] - ear.z;
    const d = Math.hypot(dx, dz);
    v *= 1 / (1 + d * 0.11);
    const p = ac.createStereoPanner();
    p.pan.value = d < 0.5 ? 0 : ((dx * Math.cos(ear.yaw) - dz * Math.sin(ear.yaw)) / d) * 0.8;
    const air = ac.createBiquadFilter(); // distance dulls it
    air.type = 'lowpass';
    air.frequency.value = 16000 / (1 + d * 0.16);
    g.connect(air).connect(p);
    last = p;
  }
  v = Math.max(0.0002, v);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  last.connect(hard ? drive : master);
  if (wet) last.connect(yard);
  return g;
}

function tone(freq, { to = freq, dur = 0.2, vol = 0.1, type = 'sine', delay = 0, attack = 0.004, ...o } = {}) {
  if (!ac) return;
  const t = ac.currentTime + delay;
  const n = ac.createOscillator();
  n.type = type;
  n.frequency.setValueAtTime(freq, t);
  n.frequency.exponentialRampToValueAtTime(to, t + dur);
  n.connect(out(t, vol, dur, attack, o));
  n.start(t);
  n.stop(t + dur + 0.05);
}

function hiss(freq, { to = freq, dur = 0.2, vol = 0.2, q = 0.8, delay = 0, attack = 0.002, type = 'bandpass', ...o } = {}) {
  if (!ac) return;
  const t = ac.currentTime + delay;
  const s = ac.createBufferSource();
  s.buffer = noise;
  s.loop = true;
  const f = ac.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(freq, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  s.connect(f).connect(out(t, vol, dur, attack, o));
  s.start(t, Math.random() * 1.5);
  s.stop(t + dur + 0.05);
}

// Steel clicking on steel.
const tick = (f, vol, delay = 0, o = {}) => {
  hiss(f, { to: f * 0.6, dur: 0.035, vol, q: 3, delay, attack: 0.001, wet: false, ...o });
  tone(f * 0.7, { to: f * 0.5, dur: 0.03, vol: vol * 0.3, type: 'square', delay, wet: false, ...o });
};

// A shot is a crack, a body and a thump.
const VOICE = {
  agila: [3600, 0.62, 150, 0.17], kidlat: [4400, 0.46, 190, 0.11], lawin: [2700, 0.85, 105, 0.32], barako: [1900, 0.95, 82, 0.34], tala: [3900, 0.5, 170, 0.14],
};

function gunshot([crack, vol, body, dur], o = {}) {
  hiss(crack, { to: crack * 0.25, dur: dur * 0.6, vol: vol * 1.1, q: 0.5, hard: true, ...o });
  hiss(900, { to: 130, dur: dur * 1.5, vol: vol * 0.8, type: 'lowpass', hard: true, ...o });
  tone(body, { to: 38, dur: dur * 1.1, vol: vol * 0.9, ...o });
}

export const sfx = {
  shot(gun, muzzle) {
    const v = VOICE[gun];
    if (muzzle === 'silencer') {
      hiss(1500, { to: 420, dur: 0.09, vol: 0.34, q: 0.8 });
      tone(v[2], { to: 50, dur: 0.08, vol: 0.28 });
      tick(2600, 0.08, 0.03);
      return;
    }
    gunshot(muzzle === 'brake' ? [v[0] * 1.15, v[1] * 1.12, v[2], v[3]] : v);
    tick(2400, 0.05, 0.05);
  },
  foeShot(type, x, z) {
    const v = VOICE[{ rifle: 'agila', breach: 'barako', sniper: 'lawin', drone: 'kidlat', jugg: 'agila' }[type]];
    gunshot([v[0] * 0.8, v[1] * 0.85, v[2] * 0.9, v[3]], { at: [x, z] });
  },
  crack: () => hiss(5200, { to: 1500, dur: 0.07, vol: 0.2, q: 1.4 }),
  launch: () => {
    tone(190, { to: 60, dur: 0.2, vol: 0.7, hard: true });
    hiss(700, { to: 200, dur: 0.2, vol: 0.5 });
  },
  boom(x, z, size) {
    const at = [x, z];
    hiss(2400, { to: 60, dur: 1.5 * size, vol: 1.5, type: 'lowpass', hard: true, at });
    tone(92, { to: 24, dur: 1.2 * size, vol: 1.5, hard: true, at });
    hiss(420, { to: 90, dur: 2.4 * size, vol: 0.5, delay: 0.08, attack: 0.05, at });
    for (let i = 0; i < 6; i++) tick(1500 + Math.random() * 2500, 0.12, 0.35 + Math.random() * 0.9, { at });
  },
  step(wet, k) {
    hiss(wet ? 1500 : 700, { to: wet ? 500 : 260, dur: wet ? 0.13 : 0.07, vol: (wet ? 0.075 : 0.08) * k, attack: 0.006 });
    tone(95, { to: 55, dur: 0.06, vol: 0.09 * k, wet: false });
  },
  jump: () => hiss(520, { to: 900, dur: 0.12, vol: 0.07, attack: 0.02 }),
  land: (k) => {
    hiss(900, { to: 260, dur: 0.18, vol: 0.12 + 0.2 * k });
    tone(82, { to: 42, dur: 0.14, vol: 0.15 + 0.3 * k, wet: false });
  },
  click: () => tick(3000, 0.12),
  dry: () => tick(2100, 0.2),
  swap: () => {
    hiss(900, { to: 1700, dur: 0.12, vol: 0.09, attack: 0.03, wet: false });
    tick(1800, 0.13, 0.26);
  },
  reload(t) {
    tick(1700, 0.2, t * 0.12);
    hiss(700, { to: 1500, dur: 0.12, vol: 0.08, delay: t * 0.2, wet: false });
    tick(1300, 0.26, t * 0.56);
    tick(2300, 0.22, t * 0.8);
    tick(2900, 0.24, t * 0.87);
  },
  fit: () => {
    tick(2200, 0.18);
    tick(3100, 0.15, 0.06);
  },
  toss: () => hiss(700, { to: 1700, dur: 0.2, vol: 0.12, attack: 0.04, wet: false }),
  clink: (x, z) => {
    tone(2600, { to: 2300, dur: 0.1, vol: 0.09, type: 'triangle', at: [x, z] });
    tick(1900, 0.16, 0, { at: [x, z] });
  },
  mark: (head) => tone(head ? 2100 : 1350, { to: head ? 1700 : 1050, dur: 0.05, vol: 0.13, type: 'triangle', wet: false }),
  kill: (head) => {
    tone(760, { to: 700, dur: 0.07, vol: 0.14, type: 'triangle', wet: false });
    tone(head ? 1520 : 1140, { dur: 0.13, vol: 0.14, type: 'triangle', delay: 0.06, wet: false });
  },
  hurt: () => {
    hiss(700, { to: 180, dur: 0.16, vol: 0.4, type: 'lowpass', wet: false });
    tone(130, { to: 50, dur: 0.18, vol: 0.4, wet: false });
  },
  scope: (x, z) => tone(1700, { to: 2500, dur: 0.9, vol: 0.06, attack: 0.5, at: [x, z] }),
  spin: (x, z) => tone(60, { to: 330, dur: 1.3, vol: 0.2, type: 'sawtooth', attack: 0.9, at: [x, z] }),
  pickup: () => {
    tick(2000, 0.16);
    tone(660, { to: 990, dur: 0.12, vol: 0.09, type: 'triangle', delay: 0.05, wet: false });
  },
  menu: () => tick(1900, 0.14),
  // A klaxon for each new wave.
  wave: () => [0, 0.42].forEach((delay) => [233, 294].forEach((f) => tone(f, { to: f * 1.02, dur: 0.36, vol: 0.09, type: 'sawtooth', delay, attack: 0.03 }))),
  clear: () => [392, 523, 659].forEach((f, i) => tone(f, { dur: 0.5, vol: 0.08, type: 'triangle', delay: i * 0.09 })),
  lose: () => [196, 185, 147, 98].forEach((f, i) => tone(f, { dur: 1.9, vol: 0.13, type: 'triangle', delay: i * 0.3, attack: 0.08 })),
  win: () => [262, 330, 392, 523, 659, 784].forEach((f, i) => tone(f, { dur: 2.1, vol: 0.1, type: 'triangle', delay: i * 0.14, attack: 0.02 })),
};

// ---- Music: low strings and drums, one bar scheduled at a time ----

const ROOTS = [73.4, 73.4, 87.3, 65.4];

/** mood: 'calm' (menus and breaks), 'fight' or 'boss'. Call every frame; it does little most of the time. */
export function playMusic(mood) {
  if (!ac || ac.state !== 'running' || ac.currentTime < nextBar - 0.1) return;
  const at = Math.max(0.02, nextBar - ac.currentTime);
  const beat = mood === 'boss' ? 0.42 : mood === 'fight' ? 0.5 : 0.8;
  const root = ROOTS[bar % 4];
  const len = beat * 4;
  [1, 1.5, 2].forEach((m, i) => tone(root * m, { dur: len * 1.2, vol: mood === 'calm' ? 0.035 : 0.028, type: i ? 'triangle' : 'sawtooth', delay: at, attack: len * 0.3 }));
  if (mood !== 'calm') {
    for (let i = 0; i < 8; i++) {
      tone(root * (i % 3 === 2 ? 2.38 : 2), { to: root * 2, dur: 0.14, vol: 0.035, type: 'sawtooth', delay: at + (i * beat) / 2, wet: false });
      if (i % 2) hiss(7000, { dur: 0.04, vol: 0.022, delay: at + (i * beat) / 2, wet: false });
    }
    for (const d of mood === 'boss' ? [0, 0.75, 1.5, 2, 2.75, 3.5] : [0, 1.75, 2.5]) tone(92, { to: 34, dur: 0.3, vol: 0.24, delay: at + d * beat });
    for (const d of [1, 3]) hiss(1300, { to: 500, dur: 0.12, vol: 0.06, delay: at + d * beat });
  } else if (bar % 2 === 0) tone(root * 4, { to: root * 4.02, dur: 2.4, vol: 0.025, type: 'triangle', delay: at + beat, attack: 0.4 });
  nextBar = ac.currentTime + at + len;
  bar += 1;
}
