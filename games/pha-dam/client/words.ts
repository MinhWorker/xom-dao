import type { Fruit } from '../server/game/pieces.js';

/** What a tap makes each fruit do, in a word or two. */
export const TRICKS: Record<Fruit, string> = {
  cam: 'nảy bật',
  ot: 'lao vút',
  nhan: 'tách ba',
  sau: 'rơi thẳng',
  chuoi: 'vòng ngược',
  mit: 'nổ tung',
};

const WINS = {
  3: ['Tan tác cỗ cưới', 'Sập từ kiệu tới kèn', 'Đẹp như tranh'],
  2: ['Phá đám thành công', 'Chuột chạy mất dép', 'Gọn gàng ghê'],
  1: ['Chuột rút hết rồi', 'Dẹp xong một toán', 'Trầy trật mà được'],
} as const;

const one = <T>(from: readonly T[]) => from[Math.floor(Math.random() * from.length)] as T;

export const cheer = (n: number) => one(WINS[n as 1 | 2 | 3] ?? WINS[1]);
export const jeer = (left: number) => (left === 1 ? 'Còn một con chuột' : `Còn ${left} con chuột`);
