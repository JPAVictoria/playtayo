import { ANIMAL_ORDER } from './constants.js';

// Draft pick: players take turns banning two animals each, then pick one each.
// Whoever starts (random) also picks first; the other player gets the last ban to balance it.
export const TURN_TIME = 15; // seconds before the highlighted animal is chosen automatically
const DONE_DELAY = 1.4;

export function makeDraft() {
  const a = Math.random() < 0.5 ? 0 : 1;
  const b = 1 - a;
  return {
    turns: [
      { who: a, kind: 'ban' },
      { who: b, kind: 'ban' },
      { who: a, kind: 'ban' },
      { who: b, kind: 'ban' },
      { who: a, kind: 'pick' },
      { who: b, kind: 'pick' },
    ],
    turn: 0,
    cursor: 0,
    left: TURN_TIME,
    taken: ANIMAL_ORDER.map(() => null), // { who, kind } once banned or picked
    pop: 0,
    doneFor: 0,
  };
}

export const currentTurn = (d) => d.turns[d.turn] ?? null;

/** Move the highlight to the next free animal in direction `dir`. */
export function moveCursor(d, dir) {
  const n = ANIMAL_ORDER.length;
  for (let k = 1; k <= n; k++) {
    const i = (d.cursor + dir * k + n * k) % n;
    if (!d.taken[i]) {
      d.cursor = i;
      return;
    }
  }
}

/** Ban or pick the highlighted animal. Returns the turn that was just played. */
export function confirm(d) {
  const turn = currentTurn(d);
  if (!turn || d.taken[d.cursor]) return null;
  d.taken[d.cursor] = turn;
  d.turn += 1;
  d.left = TURN_TIME;
  d.pop = 1;
  if (currentTurn(d)) moveCursor(d, 1);
  return turn;
}

/** Advance real time. Returns 'timeout' when the clock ran out, 'done' when it's over. */
export function tickDraft(d, dt) {
  d.pop = Math.max(0, d.pop - dt * 4);
  if (!currentTurn(d)) {
    d.doneFor += dt;
    return d.doneFor > DONE_DELAY ? 'done' : null;
  }
  d.left -= dt;
  return d.left <= 0 ? 'timeout' : null;
}

/** Index into ANIMAL_ORDER of the animal a player picked. */
export const pickedBy = (d, who) => d.taken.findIndex((t) => t?.kind === 'pick' && t.who === who);
