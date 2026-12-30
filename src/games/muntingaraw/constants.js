export const STEP = 1 / 120; // fixed physics timestep
export const WAKE = 7; // the day runs from 7:00 to 21:00
export const BEDTIME = 21;
export const EVENING = 19; // from here on, the bed ends the day
export const DAY_SECONDS = 480; // how long that takes to play
export const HOURS_PER_SEC = (BEDTIME - WAKE) / DAY_SECONDS;

export const WALK = 2.5;
export const RUN = 4.5;
export const JUMP = 5;
export const GRAVITY = 14;
export const RADIUS = 0.2; // the child, as a circle seen from above
export const STEP_UP = 0.22; // heights a child just walks onto

export const DOG = 'Pandesal';

// fall: how much is lost per second, out of 100.
export const NEEDS = [
  { id: 'food', name: 'Food', fall: 0.3, color: '#e4432f' },
  { id: 'energy', name: 'Energy', fall: 0.2, color: '#f5a800' },
  { id: 'fun', name: 'Fun', fall: 0.34, color: '#3c9d4e' },
  { id: 'clean', name: 'Clean', fall: 0.2, color: '#2f7fd6' },
  { id: 'love', name: 'Love', fall: 0.24, color: '#e0569a' },
];

export const SKINS = ['#f6d3b3', '#e8b48a', '#c98d5f', '#a56b43', '#774a2e', '#4f3020'];
export const HAIRS = ['#231a1c', '#4a2c20', '#8a5230', '#c98a3c', '#b5442a'];
export const COLORS = ['#e4432f', '#ffb81f', '#3c9d4e', '#2f7fd6', '#7b55c7', '#ee7fae', '#f4f1ea', '#33385f'];
export const HAIR_STYLES = [
  { id: 'short', name: 'Short' },
  { id: 'spiky', name: 'Spiky' },
  { id: 'curly', name: 'Curly' },
  { id: 'bob', name: 'Bob' },
  { id: 'pigtails', name: 'Pigtails' },
  { id: 'pony', name: 'Ponytail' },
];
export const OUTFITS = [
  { id: 'shorts', name: 'Shirt and shorts' },
  { id: 'overalls', name: 'Overalls' },
  { id: 'dress', name: 'Dress' },
  { id: 'dino', name: 'Dinosaur suit', stars: 10 },
];
export const EXTRAS = [
  { id: 'none', name: 'Nothing' },
  { id: 'cap', name: 'Cap' },
  { id: 'cape', name: 'Hero cape', stars: 3 },
  { id: 'crown', name: 'Paper crown', stars: 20 },
];
// Everything stars can unlock, in order.
export const UNLOCKS = [
  { stars: 3, name: 'a hero cape' },
  { stars: 6, name: 'a trampoline in the yard' },
  { stars: 10, name: 'a dinosaur suit' },
  { stars: 15, name: 'a bubble machine in the yard' },
  { stars: 20, name: 'a paper crown' },
];
export const TRAMPOLINE_AT = 6;
export const BUBBLES_AT = 15;

export const KIDS = {
  boy: { kid: 'boy', name: 'Migo', skin: 2, hair: 0, style: 'short', outfit: 'shorts', top: 1, bottom: 3, extra: 'none', parent: 'Nanay' },
  girl: { kid: 'girl', name: 'Luna', skin: 2, hair: 0, style: 'pigtails', outfit: 'overalls', top: 1, bottom: 0, extra: 'none', parent: 'Nanay' },
};
