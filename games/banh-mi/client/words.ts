/** What the game says about its own rules, worked out from the tables. */
import { COMBOS, FILLINGS, PLACES, type Tag, type Wish } from '../server/game/content.js';
import { combosIn, fillsOf } from '../server/game/sandwich.js';
import type { IconId } from './icons.js';
import { tagIcon } from './icons.js';

export const TAG_NAMES: Record<Tag, string> = {
  thit: 'thịt',
  bien: 'hải sản',
  beo: 'béo',
  rau: 'rau',
  cay: 'cay',
  ngot: 'ngọt',
  gion: 'giòn',
};

/** A wish in few words, with the icon of what it is about. */
export function wishText(wish: Wish): { text: string; icon?: IconId } {
  switch (wish.k) {
    case 'tag':
      return {
        text: wish.n > 1 ? `${wish.n} nhân ${TAG_NAMES[wish.tag]}` : `Có ${TAG_NAMES[wish.tag]}`,
        icon: tagIcon(wish.tag),
      };
    case 'no':
      return { text: `Không ${TAG_NAMES[wish.tag]}`, icon: tagIcon(wish.tag) };
    case 'has':
      return { text: `Phải có ${FILLINGS[wish.fill].name.toLowerCase()}` };
    case 'not':
      return { text: `Đừng bỏ ${FILLINGS[wish.fill].name.toLowerCase()}` };
    case 'count':
      return { text: `Đúng ${wish.n} nhân` };
    case 'full':
      return { text: 'Kẹp đầy ổ' };
    case 'chay':
      return { text: 'Đồ chay' };
    case 'combo':
      return { text: COMBOS[wish.combo]?.name ?? '' };
    case 'new':
      return { text: 'Ổ chưa ai từng nếm' };
  }
}

/** What a sandwich is called: its best recipe, or its fillings. */
export function nameOf(mask: number): string {
  const inside = combosIn(mask).sort((a, b) => (COMBOS[b]?.times ?? 0) - (COMBOS[a]?.times ?? 0));
  const first = COMBOS[inside[0] ?? -1];
  if (first) return first.name;
  const fills = fillsOf(mask).map((id) => FILLINGS[id].name.toLowerCase());
  return `Ổ ${fills.slice(0, 2).join(', ')}${fills.length > 2 ? '…' : ''}`;
}

export interface Fancy {
  tags: readonly Tag[];
  good: boolean;
  text: string;
}

/** How the people of a place are. */
export function fancies(place: number): Fancy[] {
  const at = PLACES[place];
  if (!at) return [];
  const list: Fancy[] = [];
  if (at.loves.length) list.push({ tags: at.loves, good: true, text: 'Mê' });
  if (at.hates.length) list.push({ tags: at.hates, good: false, text: 'Ghét' });
  if ('chay' in at) list.push({ tags: [], good: true, text: 'Chỉ ăn chay' });
  if ('mixed' in at) list.push({ tags: [], good: true, text: 'Mê đủ mọi vị' });
  return list;
}

export const CREW_NAMES = ['Thợ nướng', 'Thợ kẹp', 'Thợ gói'] as const;
export const LINE_NAMES = ['Dây chuyền', 'Cánh tay robot'] as const;

/** Said by those passing by. */
export const BARKS: readonly (readonly string[])[] = [
  ['Thơm quá chừng!', 'Cho một ổ như mọi khi.', 'Sáng nào cũng ghé.', 'Đừng quên bơ nha!'],
  ['Con thiếu hai ngàn…', 'Cô ơi lẹ lên, vô tiết!', 'Ngọt nhiều nha cô!', 'Chép bài đổi nửa ổ.'],
  [
    'Xe chạy rồi kìa!',
    'Mua mười ổ đem về quê.',
    'Bánh này để tới mai được hông?',
    'Bác tài ơi chờ chút!',
  ],
  ['A Di Đà Phật, thơm.', 'Không hành nghen con.', 'Hôm nay ăn chay.', 'Xin một ổ hoan hỉ.'],
  [
    'Hải âu! Coi chừng hải âu!',
    'Cát dính răng rồi.',
    'Ăn xong tắm tiếp.',
    'Nắng quá, cho thêm trà đá.',
  ],
  ['Hàng này xếp vô đâu vậy?', 'Cay nữa đi!', 'Chụp hình trước đã.', 'Đèn đẹp, bánh cũng đẹp.'],
  ['Lạnh teo.', 'Béo nhiều cho ấm.', 'Sương xuống kìa.', 'Ăn nóng mới đã.'],
  ['Oh là là!', 'Giòn hơn cả baguette nhà tôi.', 'Un bánh mì, s’il vous plaît.', 'Tuyệt cú mèo!'],
  ['Sugoi!', 'Xin lỗi, tôi xếp sau ạ.', 'Oishii!', 'Tàu còn ba phút.'],
  [
    'Houston, ở đây có bánh mì.',
    'Miếng dưa leo bay rồi!',
    'Giao tới Sao Hỏa không?',
    'Nhẹ bụng ghê.',
  ],
];
