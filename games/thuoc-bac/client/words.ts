import type { Base, Verdict } from '../server/game/model.js';
import { nameOf } from '../server/game/rules.js';

export const BASE_NAMES: Record<Base, string> = {
  kho: 'Nồi khô',
  nuoc: 'Nước',
  ruou: 'Rượu',
  dau: 'Dầu',
};
export const FIRE_NAMES = ['Tắt lửa', 'Lửa nhỏ', 'Lửa vừa', 'Lửa to'] as const;

/** With no fire a pot stands for days rather than cooks. */
export const timeName = (fire: number, time: number): string =>
  (fire ? ['Nhanh', 'Vừa', 'Lâu'] : ['Vừa trộn', 'Một đêm', 'Cả tháng'])[time] ?? '';

/** What ông lang says of a brew that gave nothing new; `n` picks among several sayings. */
export function saying(verdict: Verdict, n: number): string {
  const one = (...all: string[]) => all[n % all.length] ?? '';
  switch (verdict.kind) {
    case 'new':
      return '';
    case 'known':
      return `Lại ra ${nameOf(verdict.id)}. Bài này có trong sổ rồi.`;
    case 'base':
      return one(
        'Đúng vị rồi! Nhưng nấu bằng thứ khác xem.',
        'Vị thì chuẩn, mà đổ sai thứ vào nồi.',
      );
    case 'fire':
      return verdict.much
        ? one('Đúng vị rồi! Nhưng lửa già quá.', 'Vị chuẩn, bớt lửa đi.')
        : one('Đúng vị rồi! Nhưng lửa còn non.', 'Vị chuẩn, thêm lửa vào.');
    case 'time':
      return verdict.much
        ? one('Sắp được rồi! Nhấc nồi sớm hơn đi.', 'Đúng hết, chỉ tội để lâu quá.')
        : one('Sắp được rồi! Để lâu hơn nữa.', 'Đúng hết, chỉ tội nhấc sớm quá.');
    case 'less':
      return one('Thơm đấy! Hình như còn thiếu một vị.', 'Gần ra bài rồi, thêm một vị nữa.');
    case 'more':
      return one('Có một vị lạc lõng, bớt đi xem.', 'Thừa một vị rồi.');
    case 'none':
      return one(
        'Chẳng ra bài nào cả. Thử cách khác nhé.',
        'Nước đục ngầu, đổ đi thôi.',
        'Mùi lạ quá, không phải bài nào trong sổ.',
        'Mấy vị này không hợp nhau.',
      );
  }
}

/** The same for the list of brews, in a few words. */
export function short(verdict: Verdict): string {
  switch (verdict.kind) {
    case 'new':
    case 'known':
      return nameOf(verdict.id);
    case 'base':
      return 'Đúng vị, sai thứ đổ vào';
    case 'fire':
      return verdict.much ? 'Đúng vị, lửa già' : 'Đúng vị, lửa non';
    case 'time':
      return verdict.much ? 'Đúng vị, lâu quá' : 'Đúng vị, chưa tới';
    case 'less':
      return 'Thiếu một vị';
    case 'more':
      return 'Thừa một vị';
    case 'none':
      return 'Không ra gì';
  }
}
