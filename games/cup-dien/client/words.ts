/** What the client says about a level. */
import { LEVELS, PLACES, placeOf } from '../server/game/levels.js';
import { type Cell, CLEAN, LIT, NEAT } from '../server/game/model.js';

/** A level's address, as on a house in an alley. */
export function addressOf(level: number): string {
  const { place, number } = placeOf(level);
  return `${place + 1}/${number + 1}`;
}

export const placeName = (level: number) => PLACES[placeOf(level).place]?.name ?? '';

export const BULBS = [
  { bit: LIT, name: 'Sáng đèn' },
  { bit: CLEAN, name: 'Không chập' },
  { bit: NEAT, name: 'Xoay gọn' },
] as const;

const NEWS: [test: (cell: Cell) => boolean, tip: string][] = [
  [(c) => c.kind === 'box', 'Chạm vào hộp nối để xoay, đưa điện về nhà'],
  [(c) => c.kind === 'box' && c.bolted, 'Hộp bắt bu lông không xoay được'],
  [(c) => c.kind === 'puddle', 'Đầu dây có điện chĩa vào vũng nước là chập'],
  [
    (c) => c.kind === 'source' && c.line === 1,
    'Hai đường dây chạm nhau là chập. Nhà màu nào dùng dây màu nấy',
  ],
  [(c) => c.kind === 'box' && c.wires.length > 1, 'Dây bọc nhựa bắc qua dây kia, không chạm nhau'],
  [(c) => c.kind === 'box' && c.gear >= 0, 'Hai bánh răng ăn khớp xoay ngược chiều nhau'],
];

/** The tip of each level that is the first to have something new. */
export const TIPS = new Map(
  NEWS.map(([test, tip]) => [LEVELS.findIndex(({ cells }) => cells.some(test)), tip]),
);
