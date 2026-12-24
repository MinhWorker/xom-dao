/** What the reef says in words: what a creature counts, and what a hint tells. */
import type { Kind, Level } from '../server/game/level.js';
import type { Hint } from '../server/game/model.js';

const CREATURE: Record<Kind, { name: string; looks: string }> = {
  coral: { name: 'San hô', looks: 'sáu ô quanh nó' },
  crab: { name: 'Cua', looks: 'cả hàng ngang' },
  jelly: { name: 'Sứa', looks: 'hai vòng quanh nó' },
  fish: { name: 'Cá', looks: 'hết hướng nó bơi' },
  octopus: { name: 'Bạch tuộc', looks: 'quanh nó, nhím dính liền nhau' },
  star: { name: 'Sao biển', looks: 'quanh nó, nhím không dính liền' },
  clam: { name: 'Trai', looks: 'ngậm miệng, không nói gì' },
};

/** A creature's name, what it counts and how many of its urchins are still to be found. */
export function sayClue(kind: Kind, left: number): [name: string, rest: string] {
  const { name, looks } = CREATURE[kind];
  if (kind === 'clam') return [name, looks];
  const rest = left > 0 ? `còn ${left} nhím` : left === 0 ? 'đủ nhím' : 'thừa phao';
  return [name, `${looks}, ${rest}`];
}

export function sayHint(level: Level, { cells, clues, urchin, way }: Hint): string {
  const names = [
    ...new Set(
      clues.map((i) =>
        i < 0 ? 'tổng số nhím' : CREATURE[level.cells[i]?.kind ?? 'coral'].name.toLowerCase(),
      ),
    ),
  ].join(' và ');
  const which = cells.length > 1 ? `${cells.length} ô này` : 'Ô này';
  if (way === 'try')
    return urchin
      ? `Nếu ô này an toàn thì ${names} nói sai. Vậy nó có nhím.`
      : `Nếu ô này có nhím thì ${names} nói sai. Vậy nó an toàn.`;
  const whose =
    way !== 'two'
      ? `Nhìn ${names}`
      : names.includes(' và ')
        ? `So ${names}`
        : `So hai ${names} với nhau`;
  return `${whose}: ${which.toLowerCase()} ${urchin ? (cells.length > 1 ? 'đều có nhím' : 'có nhím') : 'an toàn'}.`;
}
