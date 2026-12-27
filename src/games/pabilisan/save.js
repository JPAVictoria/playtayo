import { CARS, PAINTS } from './constants.js';

// The best run with its ghost, and the last cars picked, kept in this browser. Storage can be
// blocked or hold old data, so never rely on it.
const KEY = 'playtayo.pabilisan';
const index = (v, list, or) => (Number.isInteger(v) && list[v] ? v : or);

export function loadSave() {
  let s = {};
  try {
    s = JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    // Start fresh.
  }
  const b = s.best;
  const good = b && b.time > 0 && Array.isArray(b.trace) && b.trace.length % 5 === 0 && b.trace.every(Number.isFinite);
  return {
    best: good ? { ...b, kind: index(b.kind, CARS, 0), paint: index(b.paint, PAINTS, 0) } : null,
    lap: s.lap > 0 ? s.lap : null,
    picks: [0, 1].map((i) => ({ kind: index(s.picks?.[i]?.kind, CARS, i), paint: index(s.picks?.[i]?.paint, PAINTS, i) })),
  };
}

export function writeSave(save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // Playing without a saved time is fine.
  }
}
