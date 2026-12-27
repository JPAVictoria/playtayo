import picture from './cover.jpg';

// The catalogue picture is a still from the game, so the catalogue never loads Three.js.
let img = null;
let waiting = null;

/** Drifts slowly in while the card is hovered. */
export function drawCover(ctx, t) {
  if (!img) {
    img = new Image();
    img.onload = () => waiting && drawCover(waiting, 0);
    img.src = picture;
  }
  if (!img.complete || !img.naturalWidth) {
    waiting = ctx;
    return;
  }
  const z = 1 + 0.07 * (1 - Math.cos(t * 0.5));
  ctx.drawImage(img, 640 - 640 * z, 400 - 400 * z, 1280 * z, 720 * z);
}
