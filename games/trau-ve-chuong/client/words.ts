/** What the herd has to say for itself. */
import type { Beat } from './scene.js';

const pick = (list: readonly string[]) => list[Math.floor(Math.random() * list.length)] ?? '';

/** The first field of a place: whoever is new there says how it is. `who` is a beast, or the first duck. */
export const HELLO: readonly { who: number | 'duck'; words: string }[] = [
  { who: 0, words: 'Vuốt đi, tụi tui trượt hết!' },
  { who: 0, words: 'Em chân ngắn, mỗi lần một bước thôi' },
  { who: 0, words: 'Gặp rơm là tui đứng lại ăn đó' },
  { who: 0, words: 'Xuống mương là tui nằm luôn' },
  { who: 1, words: 'Không ai húc thì tôi không đi' },
  { who: 'duck', words: 'Quạc! Tụi này chạy ngược lại!' },
];

const LANDS = {
  edge: ['Ui da!', 'Ai để bờ ở đây?', 'Hết đường rồi', 'Trơn quá!'],
  stump: ['Bốp!', 'Thấy sao luôn', 'Cứng dữ vậy', 'Nón bảo hiểm đâu?'],
  beast: ['Né ra coi!', 'Xin lỗi nha', 'Ủa, ai đây?', 'Chật quá!', 'Đừng có đẩy!'],
  duck: ['Vịt đâu ra vậy?', 'Suýt thành vịt quay', 'Né vịt!'],
  hay: ['Ngoàm ngoàm', 'Ngon!', 'Ăn cái đã', 'Măm măm'],
  ditch: ['Mát ghê…', 'Đã quá!', 'Thôi khỏi đi nữa', 'Tắm miếng'],
} as const;
const RAMMED = ['Ê!', 'Làm gì vậy?!', 'Ai húc tôi?', 'Đi thì đi!'];
const STUCK = ['Hết chỗ rồi!', 'Hự…', 'Đường đâu mà đi?', 'Kẹt!'];
const DUCKS = ['Quạc!', 'Quạc quạc!', 'Chạy!'];

/** Something to say about it, and who says it; they do not chatter all the time. */
export function remark(beat: Beat): { who: number | 'duck'; words: string } | null {
  const often = (chance: number) => Math.random() < chance;
  switch (beat.kind) {
    case 'land': {
      const { stop } = beat.slide;
      if (stop === 'none' || (beat.cells < 2 && stop !== 'hay')) return null;
      const about = stop === 'rice' ? 'edge' : stop;
      const chance = about === 'edge' ? 0.16 : about === 'beast' ? 0.35 : 0.5;
      return often(chance) ? { who: beat.beast, words: pick(LANDS[about]) } : null;
    }
    case 'rammed':
      return often(0.6) ? { who: beat.beast, words: pick(RAMMED) } : null;
    case 'stuck':
      return beat.beast >= 0 && often(0.45) ? { who: beat.beast, words: pick(STUCK) } : null;
    case 'ducks':
      return often(0.3) ? { who: 'duck', words: pick(DUCKS) } : null;
    default:
      return null;
  }
}

/** The title over the bells of a finished field. */
export const CHEERS: Record<number, readonly string[]> = {
  3: ['Lùa chuẩn không cần chỉnh', 'Mục đồng số một', 'Gọn bâng!'],
  2: ['Về chuồng đủ cả', 'Đông đủ rồi nha'],
  1: ['Cuối cùng cũng về', 'Về là mừng rồi'],
};
export const cheer = (bells: number) => pick(CHEERS[bells] ?? CHEERS[1] ?? []);
