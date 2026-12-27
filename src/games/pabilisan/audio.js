// Everything is synthesised with the Web Audio API. Browsers allow sound only after a key
// press, so the context is made on the first one.
let ac = null;
let master = null;
let noise = null;
let muted = false;
let voices = []; // one running engine per car

export function unlockAudio() {
  if (!ac) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    ac = new Ctor();
    master = ac.createGain();
    master.gain.value = muted ? 0 : 0.8;
    master.connect(ac.createDynamicsCompressor()).connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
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
  voices = [];
}

// ---- Engines, tyres and wind: always running, turned up and down ----

function makeVoice(pan) {
  const out = ac.createStereoPanner();
  out.pan.value = pan;
  out.connect(master);
  const engine = ac.createGain();
  engine.gain.value = 0;
  const muffle = ac.createBiquadFilter();
  muffle.type = 'lowpass';
  muffle.Q.value = 1.5;
  muffle.connect(engine).connect(out);
  // Two detuned saws an octave apart, and a square for the growl.
  const oscs = [['sawtooth', 1, 0.5], ['sawtooth', 2.01, 0.24], ['square', 0.5, 0.34]].map(([type, ratio, vol]) => {
    const o = ac.createOscillator();
    o.type = type;
    const g = ac.createGain();
    g.gain.value = vol;
    o.connect(g).connect(muffle);
    o.start();
    return { o, ratio };
  });
  const layer = (type, freq, q) => {
    const s = ac.createBufferSource();
    s.buffer = noise;
    s.loop = true;
    const f = ac.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ac.createGain();
    g.gain.value = 0;
    s.connect(f).connect(g).connect(out);
    s.start(0, Math.random());
    return { f, g };
  };
  return { engine, muffle, oscs, tyres: layer('bandpass', 1150, 7), wind: layer('lowpass', 500, 0.5), jet: layer('bandpass', 700, 0.8) };
}

/** Call every frame during a race with each car's state. */
export function engines(list) {
  if (!ac || ac.state !== 'running') return;
  while (voices.length < list.length) voices.push(makeVoice(0));
  const t = ac.currentTime;
  voices.forEach((v, i) => {
    const c = list[i];
    const set = (param, value, lag = 0.05) => param.setTargetAtTime(value, t, lag);
    if (!c) {
      for (const g of [v.engine, v.tyres.g, v.wind.g, v.jet.g]) set(g.gain, 0);
      return;
    }
    const share = list.length > 1 ? 0.7 : 1;
    const hz = 48 + c.rev * 128 + (c.gear === 'R' ? 0 : c.gear) * 3;
    for (const { o, ratio } of v.oscs) set(o.frequency, hz * ratio, 0.03);
    set(v.muffle.frequency, (c.inside ? 420 : 620) + c.rev * 1500 + c.gas * 700);
    set(v.engine.gain, (0.07 + c.gas * 0.055 + c.rev * 0.03) * share);
    set(v.tyres.f.frequency, 980 + c.wind * 500);
    set(v.tyres.g.gain, c.slide * 0.13 * share);
    set(v.wind.f.frequency, 300 + c.wind * 1100);
    set(v.wind.g.gain, c.wind * c.wind * (c.inside ? 0.07 : 0.12) * share);
    set(v.jet.g.gain, c.boost * 0.2 * share, 0.08);
  });
}

export function quiet() {
  if (!ac) return;
  for (const v of voices) for (const g of [v.engine, v.tyres.g, v.wind.g, v.jet.g]) g.gain.setTargetAtTime(0, ac.currentTime, 0.08);
}

// ---- One-off sounds ----

function envelope(t, vol, dur, attack) {
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(master);
  return g;
}

function tone(freq, { to = freq, dur = 0.2, vol = 0.1, type = 'sine', at = 0, attack = 0.006 } = {}) {
  if (!ac) return;
  const t = ac.currentTime + at;
  const o = ac.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(to, t + dur);
  o.connect(envelope(t, vol, dur, attack));
  o.start(t);
  o.stop(t + dur + 0.05);
}

function hiss(freq, { to = freq, dur = 0.2, vol = 0.2, q = 1, attack = 0.01, type = 'bandpass' } = {}) {
  if (!ac) return;
  const t = ac.currentTime;
  const s = ac.createBufferSource();
  s.buffer = noise;
  s.loop = true;
  const f = ac.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(freq, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  s.connect(f).connect(envelope(t, vol, dur, attack));
  s.start(t, Math.random());
  s.stop(t + dur + 0.05);
}

export const sfx = {
  move: () => tone(520, { dur: 0.07, vol: 0.08, type: 'triangle' }),
  pick: () => [520, 780].forEach((f, i) => tone(f, { dur: 0.13, vol: 0.12, type: 'triangle', at: i * 0.06 })),
  count: () => tone(440, { dur: 0.28, vol: 0.22, type: 'triangle' }),
  go: () => [880, 1320].forEach((f) => tone(f, { dur: 0.7, vol: 0.16, type: 'triangle' })),
  lap: () => [784, 1047].forEach((f, i) => tone(f, { dur: 0.4, vol: 0.13, type: 'triangle', at: i * 0.1 })),
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, { dur: 0.9, vol: 0.12, type: 'triangle', at: i * 0.11 })),
  charge: (n) => tone(500 + n * 220, { to: 700 + n * 260, dur: 0.16, vol: 0.09, type: 'square' }),
  boost: (n) => {
    hiss(500, { to: 3200, dur: 0.5 + n * 0.12, vol: 0.4, attack: 0.03 });
    tone(110, { to: 52, dur: 0.4, vol: 0.3 });
  },
  crash: (force) => {
    const v = Math.min(1, force / 14);
    hiss(1600, { to: 260, dur: 0.22, vol: 0.2 + v * 0.45, attack: 0.002 });
    tone(130, { to: 40, dur: 0.24, vol: 0.2 + v * 0.4 });
  },
  land: () => {
    tone(95, { to: 38, dur: 0.24, vol: 0.45 });
    hiss(700, { to: 200, dur: 0.2, vol: 0.25, attack: 0.004 });
  },
  splash: () => hiss(2400, { to: 320, dur: 1.1, vol: 0.5, attack: 0.015, q: 0.6 }),
};
