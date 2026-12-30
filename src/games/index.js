import { lazy } from 'react';
import PetJump from './petjump/PetJump.jsx';
import { drawCover as petjumpCover } from './petjump/draw/menu.js';
import { drawCover as hollowstagCover } from './hollowstag/cover.js';
import { drawCover as pabilisanCover } from './pabilisan/cover.js';
import { drawCover as bantayCover } from './bantay/cover.js';
import { drawCover as muntingarawCover } from './muntingaraw/cover.js';

// Loaded only when opened, because they bring Three.js with them.
const HollowStag = lazy(() => import('./hollowstag/HollowStag.jsx'));
const Pabilisan = lazy(() => import('./pabilisan/Pabilisan.jsx'));
const Bantay = lazy(() => import('./bantay/Bantay.jsx'));
const MuntingAraw = lazy(() => import('./muntingaraw/MuntingAraw.jsx'));

// The catalogue. To add a game: give it a folder here and an entry below.
//   path       where it lives, e.g. /game-2
//   Component  the game itself, shown full screen
//   players    how many can play, in words
//   focus      which part of the picture to show, 0 (left) to 1 (right): [panel closed, panel open]
//   drawCover  (ctx, t) => draws its 1280x720 catalogue picture at time t (seconds)
export const GAMES = [
  {
    path: '/game-1',
    name: 'PetJump',
    blurb: 'Race, chase and outlast each other up a giant tree. Eight animals, four modes.',
    players: '2 players',
    focus: [0.3, 0.12],
    Component: PetJump,
    drawCover: petjumpCover,
  },
  {
    path: '/game-2',
    name: 'The Hollow Stag',
    blurb: 'Duel an antlered knight in a misty wood. Dodge, jump and parry.',
    players: '1 player',
    focus: [0.49, 0.36],
    Component: HollowStag,
    drawCover: hollowstagCover,
  },
  {
    path: '/game-3',
    name: 'Pabilisan',
    blurb: 'Sunset racing on a coast road. Beat your own ghost, or race a friend in split screen.',
    players: '1 or 2 players',
    focus: [0.46, 0.34],
    Component: Pabilisan,
    drawCover: pabilisanCover,
  },
  {
    path: '/game-4',
    name: 'Bantay',
    blurb: 'Fit out your rifle, then hold a flooded depot against eight waves of bots.',
    players: '1 player',
    focus: [0.72, 0.84],
    Component: Bantay,
    drawCover: bantayCover,
  },
  {
    path: '/game-5',
    name: 'Munting Araw',
    blurb: 'Be six for a day. Swing, build forts, dodge lava and get home in time for dinner.',
    players: '1 player',
    focus: [0.52, 0.55],
    Component: MuntingAraw,
    drawCover: muntingarawCover,
  },
];
