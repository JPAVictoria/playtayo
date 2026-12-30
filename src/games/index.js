import { lazy } from 'react';
import { INFO } from './info.js';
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

// The catalogue. To add a game: give it a folder here, an entry below, its words in info.js
// and a preview picture in public/share.
//   path       where it lives, e.g. /game-2
//   Component  the game itself, shown full screen
//   focus      which part of the picture to show, 0 (left) to 1 (right): [panel closed, panel open]
//   drawCover  (ctx, t) => draws its 1280x720 catalogue picture at time t (seconds)
const PARTS = [
  {
    path: '/game-1',
    focus: [0.3, 0.12],
    Component: PetJump,
    drawCover: petjumpCover,
  },
  {
    path: '/game-2',
    focus: [0.49, 0.36],
    Component: HollowStag,
    drawCover: hollowstagCover,
  },
  {
    path: '/game-3',
    focus: [0.46, 0.34],
    Component: Pabilisan,
    drawCover: pabilisanCover,
  },
  {
    path: '/game-4',
    focus: [0.72, 0.84],
    Component: Bantay,
    drawCover: bantayCover,
  },
  {
    path: '/game-5',
    focus: [0.52, 0.55],
    Component: MuntingAraw,
    drawCover: muntingarawCover,
  },
];

export const GAMES = PARTS.map((part) => ({ ...INFO.find((info) => info.path === part.path), ...part }));
