/** What people at the lot have to say. */
import type { No } from '../server/game/lot.js';

const pick = (list: readonly string[]) => list[Math.floor(Math.random() * list.length)] ?? '';
const often = (chance: number) => Math.random() < chance;

/** The first lot of a place: the keeper says what is new. */
export const HELLO: readonly string[] = [
  'Khách tới lấy xe kìa!',
  'Xe đạp nhẹ, dắt hướng nào cũng được',
  'Xích lô chạy tới, lùi cũng được',
  'Xe khóa bánh phải chờ chủ tới đầu hàng',
  'Ba gác ủi hết xe phía trước!',
  'Đêm nay đủ loại xe luôn đó',
];

const NOS: Record<No, readonly string[]> = {
  stuck: ['Kẹt rồi!', 'Bể đèn tui giờ!', 'Từ từ, đụng!', 'Trầy sơn đền nha', 'Hết đường rồi'],
  full: ['Hết chỗ chờ rồi!', 'Lề đường kín rồi!', 'Để đâu bây giờ?'],
  locked: ['Xe này khóa bánh', 'Chủ nó giữ chìa', 'Khóa rồi, chờ chủ tới'],
  way: ['Không quay ngang được đâu', 'Hướng đó không đi được'],
};
export const refusal = (why: No) => pick(NOS[why]);

const HANDS = ['Đúng xe tui!', 'Cảm ơn chú!', 'Lẹ ghê!', 'Đi nha!', 'Xe đây rồi!', 'Khỏi thối!'];
const CHAINS = ['Đi, đi, đi!', 'Nối đuôi luôn!', 'Trơn tru quá!', 'Thông rồi!'];
const WAITS = [
  'Lẹ lên chú ơi!',
  'Xe tui đâu?',
  'Trễ giờ rồi',
  'Nắng quá…',
  'Còn lâu không?',
  'Mất vé có sao không?',
];

export const thanks = (n: number) => (n >= 3 ? pick(CHAINS) : often(0.35) ? pick(HANDS) : null);
export const moan = () => (often(0.22) ? pick(WAITS) : null);

export const STUCK = 'Kẹt cứng rồi, lùi lại đi';
export const TANGLED = 'Rối quá, lùi lại vài lượt coi';

export const cheer = (helmets: number) =>
  helmets === 3 ? pick(['Bãi trống trơn!', 'Quá đỉnh!', 'Gọn không chê vào đâu']) : 'Xong bãi!';
