/** The small print beside the grid on a wide window, another for every level. */
import { CUTS } from './art.js';
import { el } from './dom.js';

const SKY = [
  'Đảo nắng, chiều có mưa rào. Gió nhẹ, biển êm.',
  'Sáng sương mỏng, trưa hửng nắng. Đêm trăng tỏ.',
  'Mưa bóng mây rồi tạnh. Ai phơi cá nhớ ngó trời.',
  'Gió nồm về, trời mát. Ghe nhỏ ra khơi được.',
];
const CATS = [
  'Lạc mèo mướp đeo chuông đồng, hay ngủ trên nóc tiệm bánh mì. Ai thấy xin nhắn bà Tư.',
  'Mèo mướp đã về nhà, mập hơn trước. Cảm ơn cả xóm.',
  'Cần tìm chủ cho ba mèo con, hai vằn một trắng, biết bắt gián.',
];
const BOATS = [
  'Bán xuồng ba lá còn tốt, tặng kèm mái chèo và một ông khách quen.',
  'Đò sớm chạy lúc năm giờ, không đợi người ngủ nướng.',
  'Cho thuê thúng chai theo buổi. Biết bơi được bớt một nửa.',
];

export function adsOf(level: number): HTMLElement[] {
  const pick = (from: readonly string[], every = 1) =>
    from[Math.floor(level / every) % from.length] ?? '';
  const ad = (title: string, cut: keyof typeof CUTS, text: string) =>
    el(
      'section',
      {},
      el('h2', {}, title),
      el('i', { class: 'cut', html: CUTS[cut] }),
      el('p', {}, text),
    );
  return [
    ad('Thời tiết', 'sky', pick(SKY)),
    ad('Nhắn tin', 'cat', pick(CATS, 2)),
    ad('Rao vặt', 'boat', pick(BOATS, 3)),
  ];
}
