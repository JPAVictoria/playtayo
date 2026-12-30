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
  { id: 'hat', name: 'Straw hat', stars: 26 },
];
// Everything stars can unlock, in order.
export const UNLOCKS = [
  { stars: 3, name: 'a hero cape' },
  { stars: 6, name: 'a trampoline in the yard' },
  { stars: 10, name: 'a dinosaur suit' },
  { stars: 15, name: 'a bubble machine in the yard' },
  { stars: 20, name: 'a paper crown' },
  { stars: 26, name: 'a straw hat' },
];
export const TRAMPOLINE_AT = 6;
export const BUBBLES_AT = 15;

export const KIDS = {
  boy: { kid: 'boy', name: 'Migo', skin: 2, hair: 0, style: 'short', outfit: 'shorts', top: 1, bottom: 3, extra: 'none', parent: 'Nanay' },
  girl: { kid: 'girl', name: 'Luna', skin: 2, hair: 0, style: 'pigtails', outfit: 'overalls', top: 1, bottom: 0, extra: 'none', parent: 'Nanay' },
};

// ---- The street ----
export const BIKE_SPEED = 7.2;
export const ALLOWANCE = 20; // pesos each morning
export const isFiesta = (day) => day % 4 === 0;

// kind: eat (on the spot), toy (kept for ever), bag (carried, to give away), day (lasts until bedtime)
export const SHOP = {
  nena: [
    { id: 'candy', name: 'Ice candy', price: 5, kind: 'eat', give: { food: 8, fun: 14 } },
    { id: 'chips', name: 'Bag of chips', price: 10, kind: 'eat', give: { food: 20, fun: 6 } },
    { id: 'bread', name: 'Warm pandesal', price: 10, kind: 'bag', about: 'A present someone will like' },
    { id: 'balloon', name: 'Balloon', price: 15, kind: 'day', about: 'Yours until bedtime' },
    { id: 'wand', name: 'Bubble wand', price: 25, kind: 'toy', about: 'Blow bubbles anywhere' },
    { id: 'net', name: 'Bug net', price: 35, kind: 'toy', about: 'Catch butterflies, and fireflies at night' },
    { id: 'kite', name: 'Kite', price: 50, kind: 'toy', about: 'Run to keep it up' },
    { id: 'paint', name: 'Bicycle paint', price: 10, kind: 'paint', about: 'A new color every time' },
    { id: 'streamers', name: 'Handlebar streamers', price: 20, kind: 'toy', about: 'For your bicycle. Very fast' },
    { id: 'basket', name: 'Puppy basket', price: 40, kind: 'toy', about: `${DOG} rides in front when he is with you` },
    { id: 'rug', name: 'Rainbow rug', price: 35, kind: 'toy', about: 'For your bedroom' },
    { id: 'lights', name: 'Star lights', price: 45, kind: 'toy', about: 'For your bedroom wall' },
    { id: 'tank', name: 'Fish tank', price: 60, kind: 'toy', about: 'Shows the kinds of fish you have caught' },
  ],
  taho: [{ id: 'taho', name: 'Cup of taho', price: 10, kind: 'eat', give: { food: 30, fun: 8 } }],
  cream: [
    { id: 'cream', name: 'Ube ice cream', price: 15, kind: 'eat', give: { food: 14, fun: 26 } },
    { id: 'creamBread', name: 'Ice cream in bread', price: 20, kind: 'eat', give: { food: 32, fun: 26 } },
  ],
};
export const PAINTS = ['#e4432f', '#2f7fd6', '#3c9d4e', '#ee7fae', '#7b55c7', '#ffb81f'];
export const TOOLS = { wand: 'bubble wand', net: 'bug net', kite: 'kite' };
export const BAG = { flower: 'flower', bread: 'pandesal', egg: 'fresh egg', fish: 'fish' };

export const BUGS = [
  { id: 'yellow', name: 'Lemon butterfly', color: '#ffd02e' },
  { id: 'blue', name: 'Sky butterfly', color: '#4aa3f0' },
  { id: 'pink', name: 'Gumamela butterfly', color: '#ee7fae' },
  { id: 'white', name: 'Paper butterfly', color: '#ffffff' },
  { id: 'dragonfly', name: 'Pond dragonfly', color: '#3fc6a8' },
  { id: 'firefly', name: 'Firefly', color: '#eaff6a', night: true },
];
export const FISH = [
  { id: 'tilapia', name: 'Tilapia', odds: 45 },
  { id: 'hito', name: 'Whiskery hito', odds: 25 },
  { id: 'gold', name: 'Golden carp', odds: 10 },
  { id: 'boot', name: 'Old slipper', odds: 20 },
];

// need: [what was done, how many times]. The words are the diary's.
export const STICKERS = [
  { id: 'hello', name: 'Good neighbor', hint: 'Talk to a neighbor', need: ['neighbor', 1] },
  { id: 'friends', name: 'Know everyone', hint: 'Meet all eight neighbors', need: ['met', 8] },
  { id: 'helper', name: 'Little helper', hint: 'Do 5 favors for neighbors', need: ['favor', 5] },
  { id: 'best', name: 'Best friends', hint: 'Get 5 hearts with someone', need: ['best', 1] },
  { id: 'story', name: 'Good listener', hint: "Hear 3 of Lolo Ben's stories", need: ['story', 3] },
  { id: 'slide', name: 'Whee!', hint: 'Go down the slide 3 times', need: ['slide', 3] },
  { id: 'dizzy', name: 'Dizzy', hint: 'Ride the merry-go-round', need: ['merry', 1] },
  { id: 'monkey', name: 'Little monkey', hint: 'Cross the monkey bars', need: ['monkey', 1] },
  { id: 'hoops', name: 'Sharpshooter', hint: 'Make 10 baskets', need: ['basket', 10] },
  { id: 'tag', name: 'You are it', hint: 'Win a game of tag', need: ['tagWin', 1] },
  { id: 'seek', name: 'Eagle eyes', hint: 'Win at hide and seek', need: ['seekWin', 1] },
  { id: 'fish', name: 'Gone fishing', hint: 'Catch 3 fish', need: ['fish', 3] },
  { id: 'gold', name: 'The golden one', hint: 'Catch the golden carp', need: ['goldFish', 1] },
  { id: 'ducks', name: 'Duck friend', hint: 'Feed the ducks', need: ['ducks', 1] },
  { id: 'bugs', name: 'Bug scientist', hint: 'Catch 5 kinds of bug', need: ['bugKind', 5] },
  { id: 'glow', name: 'Night light', hint: 'Catch a firefly', need: ['firefly', 1] },
  { id: 'cat', name: 'Cat finder', hint: "Pet Aling Nena's cat", need: ['cat', 1] },
  { id: 'walk', name: 'Dog walker', hint: `Take ${DOG} out of the gate`, need: ['dogWalk', 1] },
  { id: 'bike', name: 'No training wheels', hint: 'Ride the bicycle', need: ['bike', 1] },
  { id: 'kite', name: 'Up, up, up', hint: 'Fly a kite', need: ['kite', 1] },
  { id: 'sweet', name: 'Sweet tooth', hint: 'Buy from Mang Tonyo 3 times', need: ['vendor', 3] },
  { id: 'lava', name: 'Fireproof', hint: 'Beat the lava', need: ['lavaWin', 1] },
  { id: 'castle', name: 'Royal builder', hint: 'Build 3 sandcastles', need: ['castle', 3] },
  { id: 'race', name: 'Around the block', hint: 'Finish the bicycle race', need: ['race', 1] },
  { id: 'quick', name: 'Greased lightning', hint: 'Finish the race in under 40 seconds', need: ['raceQuick', 1] },
  { id: 'ramp', name: 'Liftoff', hint: 'Jump a ramp 3 times', need: ['ramp', 3] },
  { id: 'trick', name: 'Show-off', hint: 'Spin in the air on your bicycle', need: ['trick', 1] },
  { id: 'tree', name: 'Secret club', hint: 'Climb up to the treehouse', need: ['treehouse', 1] },
  { id: 'stars', name: 'Stargazer', hint: 'Use the telescope at night', need: ['stargaze', 1] },
  { id: 'carabao', name: 'Slow and steady', hint: 'Ride Kalabaw the carabao', need: ['carabao', 1] },
  { id: 'gold2', name: 'Pirate', hint: 'Dig up 3 treasures', need: ['treasure', 3] },
  { id: 'rope', name: 'Happy feet', hint: 'Jump rope 10 times in a row', need: ['ropeTen', 1] },
  { id: 'photo', name: 'Say cheese', hint: 'Take a picture with C', need: ['photo', 1] },
  { id: 'room', name: 'Interior designer', hint: 'Buy 3 things for your bedroom', need: ['decor', 3] },
  { id: 'pot', name: 'Smash hit', hint: 'Break the clay pot at the fiesta', need: ['pot', 1] },
  { id: 'fiesta', name: 'Fiesta!', hint: 'Dance at the street party, every 4th day', need: ['dance', 1] },
];
