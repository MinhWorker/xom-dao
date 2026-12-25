/** What the kid and the puppies have to say for themselves. */

const pick = (list: readonly string[]) => list[Math.floor(Math.random() * list.length)] ?? '';

export type Who = 'kid' | number;

/** The first yard of a place: whoever has news there gives it. */
export const HELLO: readonly { who: Who; words: string }[] = [
  { who: 'kid', words: 'Đẩy thùng ra là tới chỗ cún!' },
  { who: 'kid', words: 'Thùng rơi xuống nước là thành cầu' },
  { who: 'kid', words: 'Đè đủ thùng lên nút thì cọc hạ' },
  { who: 'kid', words: 'Thùng phuy đẩy là lăn tuốt luốt' },
  { who: 'kid', words: 'Hai bé lận, gom cho đủ nha' },
];

export const BARKS = ['Gâu!', 'Gâu gâu!', 'Ẳng!', 'Ư ử…', 'Gâu? Gâu!'];
export const bark = () => pick(BARKS);

const STUCK = ['Hự… cứng ngắc!', 'Kẹt rồi', 'Nặng quá à', 'Hai thùng thì chịu'];
export const stuck = () => pick(STUCK);

/** The title over the bones of a finished yard. */
const CHEERS: Record<number, readonly string[]> = {
  3: ['Đánh hơi quá chuẩn!', 'Cún đây rồi, gọn ghê!', 'Đẩy phát nào trúng phát đó'],
  2: ['Tìm thấy cún rồi!', 'Cún con đây nè!'],
  1: ['Cuối cùng cũng thấy cún', 'Hơi lòng vòng, mà có cún'],
};
export const cheer = (bones: number) => pick(CHEERS[bones] ?? CHEERS[1] ?? []);
