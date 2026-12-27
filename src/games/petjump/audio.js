// All sounds are synthesised with the Web Audio API. Browsers only allow audio after a key
// press, so the context is created on the first one.
let ac = null;
let out = null;
let muted = false;

export function unlockAudio() {
  if (!ac) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    ac = new Ctor();
    out = ac.createDynamicsCompressor();
    out.connect(ac.destination);
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
}

export function toggleMute() {
  muted = !muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, { dur = 0.15, type = 'triangle', vol = 0.16, to = freq, delay = 0 } = {}) {
  if (!ac || muted) return;
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(out);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

// Pentatonic scale, so any run of notes from either player sounds good together.
const SCALE = [0, 2, 4, 7, 9];
const note = (i, base = 392) => base * 2 ** ((SCALE[i % 5] + 12 * Math.floor(i / 5)) / 12);

export const sfx = {
  jump: () => tone(260, { to: 520, dur: 0.12, type: 'sine', vol: 0.12 }),
  airJump: () => tone(420, { to: 880, dur: 0.14, type: 'sine', vol: 0.13 }),
  dash: () => tone(900, { to: 240, dur: 0.16, type: 'sawtooth', vol: 0.05 }),
  slam: () => tone(600, { to: 110, dur: 0.2, type: 'triangle', vol: 0.12 }),
  bounce: () => tone(150, { to: 700, dur: 0.24, type: 'sine', vol: 0.2 }),
  ban: () => [330, 220].forEach((f, i) => tone(f, { to: f * 0.7, dur: 0.18, type: 'square', vol: 0.06, delay: i * 0.1 })),
  thud: (hard) => tone(hard ? 130 : 170, { to: 60, dur: hard ? 0.2 : 0.09, type: 'sine', vol: hard ? 0.35 : 0.16 }),
  // Each platform higher in a row plays the next note up.
  climb: (streak) => {
    const f = note(Math.min(streak, 14));
    tone(f, { dur: 0.22, vol: 0.13 });
    tone(f * 2, { dur: 0.3, type: 'sine', vol: 0.05, delay: 0.02 });
  },
  streak: () => [5, 7, 9].forEach((n, i) => tone(note(n), { dur: 0.25, delay: i * 0.05, vol: 0.1 })),
  move: () => tone(520, { dur: 0.05, vol: 0.08 }),
  confirm: () => [4, 7].forEach((n, i) => tone(note(n), { dur: 0.18, delay: i * 0.07, vol: 0.12 })),
  tick: () => tone(392, { dur: 0.16, vol: 0.18 }),
  go: () => [784, 1175].forEach((f) => tone(f, { dur: 0.45, vol: 0.14 })),
  grab: () => [6, 8, 11].forEach((n, i) => tone(note(n), { dur: 0.3, delay: i * 0.06, vol: 0.14 })),
  steal: () => {
    tone(620, { to: 170, dur: 0.22, type: 'square', vol: 0.07 });
    tone(note(9), { dur: 0.3, delay: 0.12, vol: 0.14 });
  },
  splash: () => tone(500, { to: 70, dur: 0.5, type: 'sine', vol: 0.3 }),
  win: () => [0, 2, 3, 5, 7, 10].forEach((n, i) => tone(note(n), { dur: 0.5, delay: i * 0.1, vol: 0.15 })),
};
