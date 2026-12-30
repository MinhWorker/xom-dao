import type { Kind } from '../server/game/PassGame.js';
import { colors } from './art.js';

const shapes = {
  wood: 'M2 5h8V3h4v8h-2v2H2z M1 1h7v2H1z',
  iron: 'M1 9l4-6h10v5l-4 5H1z',
  powder: 'M2 12V6l4 3 2-8 4 5 3-1-2 8H3z',
  pick: 'M1 13l7-7-4-3H1l4-2 5 2 4 4 1 6-4-5-8 7z',
  heart: 'M1 3h2V1h4v2h2V1h4v2h2v6l-7 6-7-6z',
  fire: 'M7 1l5 6 1-3 2 5-2 5H3L1 8l4-4v4z',
};
export function icon(name: keyof typeof shapes, color = '#ffd678') {
  return `<svg viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges"><path fill="${color}" d="${shapes[name]}"/><path fill="#45222b" opacity=".35" d="M3 10h10v2H3z"/></svg>`;
}
export function resource(k: Kind) {
  return icon((['wood', 'iron', 'powder'] as const)[k], colors[k]);
}
export function portrait(k: Kind, enemy = false) {
  const color = enemy ? ['#c494fc', '#ff7855', '#7de2b0'][k] : colors[k];
  const helm = enemy
    ? ['M1 3l6 5v7l-6-4zm22 0-6 5v7l6-4z', 'M2 2l6 6h8l6-6v9H2z', 'M5 9V3l4 5h6l4-5v6z'][k]
    : ['M4 9l3-5h3V1h4v3h3l3 5z', 'M3 9V6h3V3h4V1h4v2h4v3h3v3z', 'M2 9V6h3V4h5V1h4v3h5v2h3v3z'][k];
  return `<svg viewBox="0 0 24 24" aria-hidden="true" shape-rendering="crispEdges"><path fill="${color}" d="M3 24v-5h3V8h12v11h3v5z"/><path fill="${enemy ? '#231829' : '#ffca83'}" d="M6 10h12v7H6z"/><path fill="${enemy ? '#fff791' : '#301b2b'}" d="M8 11h2v4H8zm6 0h2v4h-2z"/><path fill="${enemy ? '#ffdd80' : color}" d="${helm}"/><path fill="#fff0bb" d="M4 8h16v2H4zM11 19h2v3h-2z"/></svg>`;
}
