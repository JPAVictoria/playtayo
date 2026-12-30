// Guns, and what each attachment does to them. Every attachment is a trade, not a plain upgrade.

const RAILS = ['optic', 'muzzle', 'under', 'mag', 'side'];

export const GUNS = {
  agila: {
    name: 'Agila', type: 'Carbine', slots: RAILS,
    dmg: 27, head: 2.1, rpm: 690, auto: true, mag: 30, spare: 150, reload: 2.1, hip: 2.5, aim: 0.22, kick: 0.62, side: 0.28, ads: 0.22, move: 1, range: 26, noise: 1,
  },
  kidlat: {
    name: 'Kidlat', type: 'Submachine gun', slots: RAILS,
    dmg: 19, head: 1.8, rpm: 920, auto: true, mag: 32, spare: 192, reload: 1.75, hip: 1.7, aim: 0.42, kick: 0.42, side: 0.34, ads: 0.15, move: 1.1, range: 14, noise: 0.85,
  },
  lawin: {
    name: 'Lawin', type: 'Marksman rifle', slots: RAILS,
    dmg: 68, head: 2.6, rpm: 255, auto: false, mag: 14, spare: 70, reload: 2.5, hip: 4.2, aim: 0.05, kick: 1.9, side: 0.5, ads: 0.32, move: 0.93, range: 60, noise: 1.2,
  },
  barako: {
    name: 'Barako', type: 'Combat shotgun', slots: ['optic', 'muzzle', 'under', 'mag', 'side'],
    dmg: 13, head: 1.4, rpm: 165, auto: false, pellets: 9, mag: 7, spare: 42, reload: 2.6, hip: 3.6, aim: 2.5, kick: 3.1, side: 0.8, ads: 0.25, move: 0.97, range: 9, noise: 1.2,
  },
  tala: {
    name: 'Tala', type: 'Sidearm', slots: ['optic', 'muzzle', 'mag', 'side'],
    dmg: 31, head: 2, rpm: 400, auto: false, mag: 15, spare: 90, reload: 1.35, hip: 1.5, aim: 0.35, kick: 1.05, side: 0.35, ads: 0.12, move: 1.12, range: 15, noise: 0.8,
  },
};
export const PRIMARIES = ['agila', 'kidlat', 'lawin', 'barako'];
export const SIDEARM = 'tala';

export const SLOT_NAMES = { optic: 'Optic', muzzle: 'Muzzle', under: 'Underbarrel', mag: 'Magazine', side: 'Side rail', finish: 'Finish' };

// `x` multiplies a stat. `only`/`not` limit which guns can take it.
export const PARTS = {
  optic: [
    { id: 'irons', name: 'Iron sights', note: 'Nothing extra to carry', zoom: 1.25, x: { ads: 0.94 } },
    { id: 'dot', name: 'Red dot', note: 'Clear view, quick to aim', zoom: 1.35, x: {} },
    { id: 'holo', name: 'Holographic', note: 'Steadier, a little slower', zoom: 1.5, x: { ads: 1.08, kick: 0.93 }, not: ['tala'] },
    { id: 'scope', name: '4x scope', note: 'Reaches far, slow to raise', zoom: 3.6, x: { ads: 1.35, aim: 0.55 }, not: ['tala', 'barako'] },
  ],
  muzzle: [
    { id: 'none', name: 'Bare muzzle', note: 'Standard', x: {} },
    { id: 'silencer', name: 'Suppressor', note: 'Bots lose track of you. Less reach', x: { noise: 0.25, range: 0.78, kick: 0.94, ads: 1.06 } },
    { id: 'brake', name: 'Compensator', note: 'Tames the climb. Loud', x: { kick: 0.72, side: 0.8, noise: 1.35 } },
    { id: 'long', name: 'Long barrel', note: 'More reach and bite, slower', x: { range: 1.4, dmg: 1.08, ads: 1.14, move: 0.97 }, not: ['tala'] },
  ],
  under: [
    { id: 'none', name: 'Bare rail', note: 'Lightest', x: { ads: 0.96 } },
    { id: 'vertical', name: 'Vertical grip', note: 'Less climb', x: { kick: 0.8 } },
    { id: 'angled', name: 'Angled grip', note: 'Faster to aim, less sway', x: { ads: 0.8, side: 0.75 } },
    { id: 'launcher', name: 'Grenade launcher', note: 'Two shells, fired with V. Heavy', x: { ads: 1.22, move: 0.93 }, launcher: 2, not: ['barako'] },
  ],
  mag: [
    { id: 'normal', name: 'Standard', note: 'Standard', x: {} },
    { id: 'big', name: 'Extended', note: 'Half as many again, slower reload', x: { mag: 1.5, reload: 1.2, ads: 1.07 } },
    { id: 'quick', name: 'Quick pull', note: 'Much faster reload, fewer rounds', x: { reload: 0.66, mag: 0.84 } },
  ],
  side: [
    { id: 'none', name: 'Empty', note: 'Nothing to give you away', x: {} },
    { id: 'laser', name: 'Laser', note: 'Tighter from the hip. F toggles', x: { hip: 0.6 } },
    { id: 'torch', name: 'Torch', note: 'Lights the dark, dazzles up close. F toggles', x: { hip: 0.92 } },
  ],
  finish: [
    { id: 'black', name: 'Matt black', note: '' },
    { id: 'tan', name: 'Desert tan', note: '' },
    { id: 'olive', name: 'Olive drab', note: '' },
    { id: 'jungle', name: 'Jungle camo', note: '' },
    { id: 'urban', name: 'Urban digital', note: '' },
    { id: 'tiger', name: 'Tiger stripe', note: '' },
    { id: 'brass', name: 'Brass', note: '' },
  ],
};

export const slotsOf = (gun) => [...GUNS[gun].slots, 'finish'];
export const partsFor = (gun, slot) => PARTS[slot].filter((p) => !p.not?.includes(gun));
export const partOf = (kit, slot) => PARTS[slot].find((p) => p.id === kit[slot]) ?? PARTS[slot][0];

export const STANDARD = {
  agila: { optic: 'dot', muzzle: 'none', under: 'vertical', mag: 'normal', side: 'torch', finish: 'black' },
  kidlat: { optic: 'holo', muzzle: 'silencer', under: 'angled', mag: 'normal', side: 'laser', finish: 'olive' },
  lawin: { optic: 'scope', muzzle: 'brake', under: 'none', mag: 'normal', side: 'none', finish: 'tan' },
  barako: { optic: 'irons', muzzle: 'none', under: 'vertical', mag: 'normal', side: 'torch', finish: 'black' },
  tala: { optic: 'irons', muzzle: 'none', mag: 'normal', side: 'none', finish: 'black' },
};

/** Throw away anything a saved kit has that this gun can't take. */
export function tidyKit(gun, kit) {
  const out = { ...STANDARD[gun] };
  for (const slot of slotsOf(gun)) if (partsFor(gun, slot).some((p) => p.id === kit?.[slot])) out[slot] = kit[slot];
  return out;
}

/** A gun's numbers with everything on it. */
export function statsOf(gun, kit) {
  const s = { ...GUNS[gun], pellets: GUNS[gun].pellets ?? 1, zoom: 1.25, launcher: 0 };
  for (const slot of GUNS[gun].slots) {
    const p = partOf(kit, slot);
    for (const [k, m] of Object.entries(p.x)) s[k] *= m;
    if (p.zoom) s.zoom = p.zoom;
    if (p.launcher) s.launcher = p.launcher;
  }
  s.mag = Math.round(s.mag);
  return s;
}

/** Bars for the armory, 0..1. */
export function barsOf(s) {
  const k = (v) => Math.max(0.04, Math.min(1, v));
  return [
    ['Damage', k((s.dmg * (s.pellets > 1 ? s.pellets * 0.72 : 1)) / 95)],
    ['Fire rate', k(s.rpm / 1000)],
    ['Range', k(s.range / 80)],
    ['Control', k(1.05 - (s.kick + s.side * 0.5) / 3.6)],
    ['Hip fire', k(1.1 - s.hip / 4.6)],
    ['Handling', k(1.12 - s.ads / 0.5)],
    ['Magazine', k(s.mag / 48)],
    ['Quiet', k(1.15 - s.noise / 1.6)],
  ];
}
