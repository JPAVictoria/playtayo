import { drawDiary } from './diary.js';
import { KIDS } from './constants.js';

// The catalogue picture is a drawing by the child in the game, taped up on the wall.
const day = { day: 3, look: { ...KIDS.girl, extra: 'none' }, did: ['swing', 'fetch'], rain: false };
let paper = null;

/** The paper sways a little while the card is open. */
export function drawCover(ctx, t) {
  if (!paper) {
    paper = document.createElement('canvas');
    paper.width = 1600;
    paper.height = 1200;
    const c = paper.getContext('2d');
    c.scale(2, 2);
    drawDiary(c, day);
  }
  ctx.fillStyle = '#2f8f9c';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.save();
  ctx.translate(640, 30);
  ctx.rotate(-0.025 + Math.sin(t * 1.1) * 0.012);
  ctx.fillStyle = 'rgb(8 40 48 / 0.35)';
  ctx.fillRect(-478, -22, 976, 732);
  ctx.drawImage(paper, -488, -34, 976, 732);
  ctx.restore();
}
