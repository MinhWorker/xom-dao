// What the Bến's characters have in common: skins, black hair, eyes, ears and the ID badge on its lanyard.
import { curve, fill, INK, ink, part, place, stroke, within } from './character-kit.mjs';

export const SKIN = {
  warm: {
    base: '#ffd9b8',
    shade: '#ecab84',
    light: '#ffe9d3',
    rim: '#fff3e2',
    line: '#8a4a33',
    blush: '#f58f74',
  },
  pale: {
    base: '#f6d8c0',
    shade: '#d9a98e',
    light: '#ffeada',
    rim: '#fff3e8',
    line: '#7c4a3c',
    blush: '#e79a86',
  },
  tan: {
    base: '#eebc92',
    shade: '#cb8a62',
    light: '#fbd3ae',
    rim: '#ffe6cb',
    line: '#6d3a26',
    blush: '#d97e5e',
  },
};
export const HAIR = { base: '#1e1f29', shade: '#101118', light: '#4b5068', rim: '#666d8c' };

/** An eye around (0, 0). `open` below 1 lowers the lid; `glad` lifts the lower one. */
export function eye({ x, y, w, h, side, open = 1, glad = 1, iris = '#5a3524' }) {
  const [a, b] = [w / 2, h / 2];
  const top = -b * (2 * open - 1);
  const low = b * (1 - 0.18 * glad);
  const white = curve(
    `${-a},${b * 0.1}! ${-a * 0.5},${top * 0.92} ${a * 0.15},${top} ${a * 0.8},${top * 0.5} ${a},${b * 0.05}! ${a * 0.55},${low * 0.9} 0,${low} ${-a * 0.6},${low * 0.75}`,
  );
  const size = h * 0.56;
  return place(
    x,
    y,
    `${fill(white, '#fffdfa')}${within(
      white,
      `<circle cx="${-side * 2}" cy="${-b * 0.05}" r="${size}" fill="${INK}"/><circle cx="${-side * 2}" cy="${b * 0.12}" r="${size * 0.8}" fill="${iris}"/>
      <circle cx="${-side * 2}" cy="${-b * 0.02}" r="${size * 0.46}" fill="${INK}"/>
      ${fill(`M${-a - 4} ${top - 6}H${a + 4}V${top * 0.2}Q0 ${top * 0.72} ${-a - 4} ${top * 0.2}Z`, '#3a2440', 'opacity="0.35"')}
      <circle cx="${-side * (2 + size * 0.38)}" cy="${-b * 0.3}" r="${size * 0.28}" fill="#fff"/><circle cx="${side * (size * 0.36 - 2)}" cy="${b * 0.38}" r="${size * 0.14}" fill="#fff"/>`,
    )}
    ${ink(`${-a - 5},${b * 0.3} ${-a * 0.55},${top * 0.98} ${a * 0.15},${top - 2} ${a * 0.8},${top * 0.55} ${a + 5},${b * 0.15}`, 7.5)}
    ${ink(`${-a * 0.6},${low * 0.8} 0,${low + 1} ${a * 0.65},${low * 0.85}`, 3, '#5b2f28')}`,
    0,
    1,
    side,
  );
}

export const ear = (x, y, skin, size = 1) =>
  place(
    x,
    y,
    `${part(curve('-12,-24! 8,-36 26,-22 24,8 10,32 -8,34!'), skin, { turn: [5, 5], width: 4.5 })}
     ${ink(['2,-18 16,-12 10,12', '2,-4 8,2 4,14'], 4, skin.line)}`,
    0,
    size,
  );

/** The lanyard from the neck to an ID card at `at` with the owner's drawn face and name. */
export function badge({ from: [l, r], at: [x, y], name, head, turn = 0 }) {
  const LACE = '#1fa79f';
  const lace = `M${l[0]} ${l[1]}Q${l[0] + 14} ${(l[1] + y) / 2} ${x} ${y - 70}M${r[0]} ${r[1]}Q${r[0] - 14} ${(r[1] + y) / 2} ${x} ${y - 70}`;
  const photo = 'M-31 -34H31V26H-31Z';
  return `${stroke(lace, INK, 21)}${stroke(lace, LACE, 12)}${stroke(lace, '#57d3c6', 3, 'transform="translate(-3 0)"')}
    ${place(
      x,
      y,
      `${stroke('M0 -72V-54', INK, 20)}${stroke('M0 -72V-54', '#c3cad6', 10)}
      <rect x="-45" y="-54" width="90" height="124" rx="9" fill="#f4f6fa" stroke="${INK}" stroke-width="6"/>
      <path d="M-42 -45a6 6 0 0 1 6 -6H36a6 6 0 0 1 6 6V-41H-42Z" fill="${LACE}"/>
      ${fill(photo, '#9fd0ea')}${within(photo, place(3, 0, head, 0, 0.235))}${stroke(photo, INK, 3)}
      <text x="0" y="56" text-anchor="middle" font-family="Be Vietnam Pro, Noto Sans, DejaVu Sans, sans-serif" font-weight="700" font-size="27" fill="${INK}">${name}</text>`,
      turn,
    )}`;
}
