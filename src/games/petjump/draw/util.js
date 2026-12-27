import { CANVAS_W, VIEW_H } from '../constants.js';

// World height -> screen y inside a view whose bottom edge is at world height camY.
export function sy(y, camY) {
  return VIEW_H - (y - camY);
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mix(a, b, t) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const c = ca.map((v, i) => Math.round(v + (cb[i] - v) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

// Colour along a list of [height, colour] stops.
export function ramp(stops, h) {
  if (h <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    if (h <= stops[i][0]) {
      const [h0, c0] = stops[i - 1];
      const [h1, c1] = stops[i];
      return mix(c0, c1, (h - h0) / (h1 - h0));
    }
  }
  return stops[stops.length - 1][1];
}

// 0..1 with soft ends.
export function smooth(v) {
  const x = Math.min(1, Math.max(0, v));
  return x * x * (3 - 2 * x);
}

// Faint paper grain over the whole picture, made once and tiled.
let grain = null;
export function drawGrain(ctx) {
  if (!grain) {
    const tile = document.createElement('canvas');
    tile.width = 256;
    tile.height = 256;
    const g = tile.getContext('2d');
    const img = g.createImageData(256, 256);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() < 0.5 ? 0 : 255;
      img.data.set([v, v, v, Math.random() * 9], i);
    }
    g.putImageData(img, 0, 0);
    grain = ctx.createPattern(tile, 'repeat');
  }
  ctx.fillStyle = grain;
  ctx.fillRect(0, 0, CANVAS_W, VIEW_H);
}
