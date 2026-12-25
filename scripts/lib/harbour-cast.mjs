// The Bến's characters by id, whole or as an avatar.
import { DEFS, place } from './character-kit.mjs';
import { dang } from './harbour-dang.mjs';
import { long } from './harbour-long.mjs';
import { nam } from './harbour-nam.mjs';

const CAST = { long, dang, nam };
export const CHARACTER_IDS = Object.keys(CAST);

/** The whole figure as an SVG, `scale` pixels to a unit. */
export function characterSvg(id, scale) {
  const { box, body, held = '', head, headAt, front = '' } = CAST[id]();
  const [x, y, w, h] = box;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w * scale}" height="${h * scale}" viewBox="${x} ${y} ${w} ${h}">${DEFS}${body}${held}${place(headAt[0], headAt[1], head(), headAt[2], headAt[3])}${front}</svg>`;
}

/** Head and shoulders on a blue disc of radius `disc` in a square of `size`, drawn at four times that size. */
export function portraitSvg(id, size, disc) {
  const { body, head, headAt } = CAST[id]();
  const [x, y, turn, zoom] = headAt;
  const reach = 176;
  const [cx, cy] = [x + 8, y - 24];
  const half = (reach * size) / 2 / disc;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size * 4}" height="${size * 4}" viewBox="${cx - half} ${cy - half} ${half * 2} ${half * 2}">${DEFS}
    <radialGradient id="sky" cx="50%" cy="30%" r="80%"><stop offset="0" stop-color="#5cc4f7"/><stop offset="1" stop-color="#2688d6"/></radialGradient>
    <clipPath id="disc"><circle cx="${cx}" cy="${cy}" r="${reach}"/></clipPath>
    <g clip-path="url(#disc)"><circle cx="${cx}" cy="${cy}" r="${reach}" fill="url(#sky)"/>${body}${place(x, y, head(), turn, zoom)}</g></svg>`;
}
