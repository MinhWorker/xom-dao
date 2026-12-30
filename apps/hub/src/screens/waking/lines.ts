import { pick, type Rng } from '@xomdao/sdk';

/** The lines every wait starts with, in this order. */
export const OPENING = ['Đang gọi server dậy…', 'Cold-start có thể mất vài phút!'] as const;

/** The rest, drawn at random: `from` is how long the player must have waited (ms) before a line may show. */
export const LINES: readonly { from: number; text: string }[] = [
  { from: 0, text: 'Xài đồ miễn phí nó vậy á… đợi tí' },
  { from: 0, text: 'Server ngủ quên, đang lay dậy…' },
  { from: 0, text: 'Cả xóm đang réo server dậy…' },
  { from: 0, text: 'Đang pha cà phê cho server…' },
  { from: 0, text: 'Gà gáy rồi mà server chưa chịu dậy…' },
  { from: 0, text: 'Vắng khách chút là server ngủ liền à.' },
  { from: 15_000, text: 'Lâu ác… Chờ thêm chút!' },
  { from: 15_000, text: 'Reload page cũng vậy à, ráng đợi nhé.' },
  { from: 15_000, text: 'Server đòi ngủ nướng thêm chút…' },
  { from: 15_000, text: 'Đi lấy ly nước rồi quay lại là vừa.' },
  { from: 15_000, text: 'Vươn vai cái đi, server cũng đang vươn vai.' },
  { from: 40_000, text: 'Vẫn đang gọi, chưa bỏ cuộc đâu!' },
  { from: 40_000, text: 'Kiên nhẫn vậy chắc đánh bài giỏi lắm.' },
  { from: 40_000, text: 'Tiền thuê server xịn lỡ uống trà đá hết rồi.' },
];

/** Gives the next line for a wait of `waited` ms; none comes back until all that may show have. */
export function wakingLines(rng: Rng): (waited: number) => string {
  const opening: string[] = [...OPENING];
  const told = new Set<string>();
  let last = '';
  return (waited) => {
    const first = opening.shift();
    if (first) return first;
    const allowed = LINES.filter((line) => line.from <= waited).map((line) => line.text);
    let fresh = allowed.filter((text) => !told.has(text));
    if (fresh.length === 0) {
      told.clear();
      fresh = allowed.filter((text) => text !== last);
    }
    last = pick(rng, fresh);
    told.add(last);
    return last;
  };
}
