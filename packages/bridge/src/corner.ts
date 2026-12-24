import type { BridgeCorner } from './protocol.js';

/** The Hub's three buttons at their usual size, until the Hub says what they cover. */
export const HUB_CORNER: BridgeCorner = { width: 156, height: 52 };

let corner = HUB_CORNER;

/** What the Hub's buttons cover of the window's top right now: keep all that is read or tapped out of it. */
export const hubCorner = (): BridgeCorner => corner;

/**
 * Takes the corner the Hub told: `--hub-w` and `--hub-h` on the page for the Game's CSS, and a
 * `resize` event so that a layout made in code is made again.
 */
export function setHubCorner({ width, height }: BridgeCorner) {
  if (width === corner.width && height === corner.height) return;
  corner = { width, height };
  if (typeof document === 'undefined') return;
  document.documentElement.style.setProperty('--hub-w', `${width}px`);
  document.documentElement.style.setProperty('--hub-h', `${height}px`);
  window.dispatchEvent(new Event('resize'));
}
