/** The four teams' colours, red, blue, yellow and green: their lacquer and its glow. */
const COLORS = ['#d8281c', '#1f66d6', '#f2a50a', '#0f9350'] as const;
const GLOWS = ['#ff7352', '#62a8ff', '#ffd257', '#4fe392'] as const;
export const GOLD = '#f0c15c';
export const lacquerOf = (color: number) => COLORS[color] ?? COLORS[0];
export const glowOf = (color: number) => GLOWS[color] ?? GLOWS[0];

/** A colour as light on the screen, 0 to 1 each. */
export function lightOf(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
