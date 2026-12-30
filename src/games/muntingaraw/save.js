import { ALLOWANCE, BAG, BUGS, COLORS, FISH, STICKERS, SHOP, HAIRS, KIDS, NEEDS, SKINS, WAKE, BEDTIME, HAIR_STYLES, OUTFITS, EXTRAS } from './constants.js';
import { NEIGHBORS } from './neighbors.js';

// One child, kept in this browser. Storage can be blocked or hold old data, so never rely on it.
const KEY = 'playtayo.muntingaraw';
const num = (v, lo, hi, or) => (Number.isFinite(v) && v >= lo && v <= hi ? v : or);
const pick = (v, list, or) => (list.some((o) => o.id === v) ? v : or);
const index = (v, list, or) => (Number.isInteger(v) && list[v] ? v : or);

// A plain table of counts, keeping only the names the game knows.
function counts(o, names, hi = 9999) {
  const out = {};
  for (const [k, v] of Object.entries(o && typeof o === 'object' ? o : {})) if (!names || names.includes(k)) out[k] = Math.floor(num(v, 0, hi, 0));
  return out;
}
const ids = (list) => list.map((o) => o.id);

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
    // The bicycle used to cost 120 pesos: give the money back.
    coins: Math.floor(num(s.coins, 0, 99999, ALLOWANCE)) + (s.owned?.bike === true && s.paint === undefined ? 120 : 0),
    friends: counts(s.friends, ids(NEIGHBORS), 20),
    tally: counts(s.tally),
    stickers: Array.isArray(s.stickers) ? ids(STICKERS).filter((id) => s.stickers.includes(id)) : [],
    paint: Math.floor(num(s.paint, 0, 5, 0)),
    raceBest: num(s.raceBest, 0, 999, 0),
    ropeBest: Math.floor(num(s.ropeBest, 0, 9999, 0)),
    owned: { bike: true, ...Object.fromEntries(SHOP.nena.filter((o) => o.kind === 'toy' && s.owned?.[o.id] === true).map((o) => [o.id, true])) },
    bag: counts(s.bag, [...Object.keys(BAG), 'errand'], 99),
    caught: counts(s.caught, ids(BUGS)),
    fish: counts(s.fish, ids(FISH)),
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
