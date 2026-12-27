import PetJump from './petjump/PetJump.jsx';
import { drawCover as petjumpCover } from './petjump/draw/menu.js';

// The catalogue. To add a game: give it a folder here and an entry below.
//   path       where it lives, e.g. /game-2
//   Component  the game itself, shown full screen
//   drawCover  (ctx, t) => draws its 1280x720 catalogue picture at time t (seconds)
export const GAMES = [
  {
    path: '/game-1',
    name: 'PetJump',
    blurb: 'Race, chase and outlast your rival up a giant tree. Eight animals, four modes.',
    Component: PetJump,
    drawCover: petjumpCover,
  },
];
