/** The digits as a hand writes them: the strokes of a pen in a box of 24 × 32. */
const STROKES: Record<number, readonly string[]> = {
  1: ['M7.500 10.500C10 9 12 7 13.500 4.500C13.200 12 12.700 20 12.200 28'],
  2: [
    'M6.500 10.500C6.800 3.500 17.200 3 17 10.500C16.800 16.500 9.500 21 6 27C10 24.800 14 27.800 18.500 25.800',
  ],
  3: [
    'M7 7C10.500 3.200 17.500 5 16.300 10C15.500 13.600 11.800 14.800 9.800 15C15 14.600 18.300 17.600 17.200 22C15.800 28 8.500 28.300 5.800 24',
  ],
  4: [
    'M12 4.500C10.500 10 8.500 14.500 5.500 19.200C9.500 18.600 14 18.500 19 18.800',
    'M15 12.500C14.600 18 14.200 23 14.200 28',
  ],
  5: [
    'M8.800 6C8.600 9 8.200 12 7.600 14.800C12 12.200 18 14 17.600 20C17.200 27.200 9.500 29 6 24.500',
    'M8.800 6C11.500 6.200 14.500 6 17.500 5.400',
  ],
  6: [
    'M15.500 4.800C10 8.500 6.500 14.500 6.800 21C7.200 28.500 17.300 28.200 17.200 21C17 15 10 14.200 7.200 19.500',
  ],
  7: [
    'M6 6.500C10 7 14 6.800 18 6C14.500 12.500 11.800 20 10.600 28',
    'M9 16.800C11.500 16.500 14 16.200 16.500 15.500',
  ],
  8: [
    'M15.800 8.500C14.500 3.500 7.200 4.500 7.800 10C8.300 15 17.200 16.200 17.200 22.200C17.200 28.800 6.800 28.800 6.800 22.200C6.900 16.500 16.500 14.500 15.800 8.500',
  ],
  9: [
    'M16.600 10.500C15.500 4.500 7.400 5 7.300 11C7.300 17.200 15.200 17 16.600 10.500C17 16.500 16 23 14 28',
  ],
};

/** A written digit. `slow` marks one just written, whose strokes the style sheet draws one after another. */
export const glyph = (digit: number, slow = false) =>
  `<svg class="${slow ? 'pen slow' : 'pen'}" viewBox="0 0 24 32" aria-hidden="true">${(
    STROKES[digit] ?? []
  )
    .map((d, i) => `<path pathLength="1" style="--i:${i}" d="${d}"/>`)
    .join('')}</svg>`;

/** The pencilled digits of a cell, each in its place of three by three. */
export const pencilled = (digits: readonly number[]) =>
  `<svg class="notes" viewBox="0 0 96 96" aria-hidden="true">${digits
    .map((digit) => {
      const x = ((digit - 1) % 3) * 30 + 6.5;
      const y = Math.floor((digit - 1) / 3) * 30 + 4;
      return `<g transform="translate(${x} ${y}) scale(.9)">${(STROKES[digit] ?? [])
        .map((d) => `<path d="${d}"/>`)
        .join('')}</g>`;
    })
    .join('')}</svg>`;

export const strokesOf = (digit: number) => STROKES[digit] ?? [];
