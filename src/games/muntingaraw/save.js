import { COLORS, HAIRS, KIDS, NEEDS, SKINS, WAKE, BEDTIME, HAIR_STYLES, OUTFITS, EXTRAS } from './constants.js';

// One child, kept in this browser. Storage can be blocked or hold old data, so never rely on it.
const KEY = 'playtayo.muntingaraw';
const num = (v, lo, hi, or) => (Number.isFinite(v) && v >= lo && v <= hi ? v : or);
const pick = (v, list, or) => (list.some((o) => o.id === v) ? v : or);
const index = (v, list, or) => (Number.isInteger(v) && list[v] ? v : or);

function cleanLook(l) {
  if (!l || typeof l !== 'object') return null;
  const base = KIDS[l.kid] || KIDS.boy;
  return {
    kid: base.kid,
    name: typeof l.name === 'string' && l.name.trim() ? l.name.slice(0, 12) : base.name,
    skin: index(l.skin, SKINS, base.skin),
    hair: index(l.hair, HAIRS, base.hair),
    style: pick(l.style, HAIR_STYLES, base.style),
    outfit: pick(l.outfit, OUTFITS, base.outfit),
    top: index(l.top, COLORS, base.top),
    bottom: index(l.bottom, COLORS, base.bottom),
    extra: pick(l.extra, EXTRAS, 'none'),
    parent: l.parent === 'Tatay' ? 'Tatay' : 'Nanay',
  };
}

export function loadSave() {
  let s = null;
  try {
    s = JSON.parse(localStorage.getItem(KEY));
  } catch {
    // Start fresh.
  }
  const look = cleanLook(s?.look);
  if (!look) return null;
  const needs = {};
  for (const n of NEEDS) needs[n.id] = num(s.needs?.[n.id], 0, 100, 75);
  return {
    look,
    needs,
    day: Math.floor(num(s.day, 1, 99999, 1)),
    hour: num(s.hour, WAKE, BEDTIME - 0.1, WAKE),
    stars: Math.floor(num(s.stars, 0, 99999, 0)),
    plants: Math.floor(num(s.plants, 0, 5, 0)),
    watered: s.watered === true,
    lavaBest: num(s.lavaBest, 0, 999, 0),
    did: Array.isArray(s.did) ? s.did.filter((d) => typeof d === 'string').slice(0, 60) : [],
    drawings: Array.isArray(s.drawings) ? s.drawings.filter((d) => cleanLook(d?.look) && Array.isArray(d.did)).slice(-3) : [],
  };
}

export function writeSave(s) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Playing without a save is fine.
  }
}
