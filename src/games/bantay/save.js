import { GUNS, PRIMARIES, tidyKit } from './weapons.js';

// Best score, loadout and picture quality, kept in this browser. Storage can be blocked, so never rely on it.
const KEY = 'playtayo.bantay';

export function loadSave() {
  let s = {};
  try {
    s = JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    // Start fresh.
  }
  return {
    best: s.best > 0 ? s.best : 0,
    wave: s.wave > 0 ? s.wave : 0,
    primary: PRIMARIES.includes(s.primary) ? s.primary : 'agila',
    kits: Object.fromEntries(Object.keys(GUNS).map((g) => [g, tidyKit(g, s.kits?.[g])])),
    quality: ['low', 'medium', 'high'].includes(s.quality) ? s.quality : 'medium',
  };
}

export function writeSave(save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // Playing without saving is fine.
  }
}
