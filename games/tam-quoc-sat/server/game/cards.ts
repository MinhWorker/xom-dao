/** The deck: 104 cards, each known by its place in `DECK`. */

export type Slot = 'weapon' | 'armor' | 'far' | 'near';
export type Group = 'basic' | 'trick' | 'fate' | 'gear';

interface KindInfo {
  name: string;
  /** What it does, in one line (Vietnamese). */
  text: string;
  group: Group;
  slot?: Slot;
  /** How far a weapon reaches. */
  range?: number;
}

export const KINDS = {
  sat: {
    name: 'Sát',
    text: 'Đánh một người trong tầm. Họ ra Thiểm hoặc mất 1 máu.',
    group: 'basic',
  },
  thiem: { name: 'Thiểm', text: 'Né một lá Sát hoặc Vạn Tiễn.', group: 'basic' },
  dao: { name: 'Đào', text: 'Hồi 1 máu, hoặc cứu người đang hấp hối.', group: 'basic' },
  'qua-ha': { name: 'Quá Hà Sách Kiều', text: 'Phá một lá của người khác.', group: 'trick' },
  'thuan-thu': {
    name: 'Thuận Thủ Khiên Dương',
    text: 'Lấy một lá của người cách 1 bước.',
    group: 'trick',
  },
  'vo-trung': { name: 'Vô Trung Sinh Hữu', text: 'Rút 2 lá.', group: 'trick' },
  'quyet-dau': {
    name: 'Quyết Đấu',
    text: 'Hai người thay nhau ra Sát, ai hết trước mất 1 máu.',
    group: 'trick',
  },
  'nam-man': {
    name: 'Nam Man Nhập Xâm',
    text: 'Mọi người khác ra Sát hoặc mất 1 máu.',
    group: 'trick',
  },
  'van-tien': {
    name: 'Vạn Tiễn Tề Phát',
    text: 'Mọi người khác ra Thiểm hoặc mất 1 máu.',
    group: 'trick',
  },
  'dao-vien': { name: 'Đào Viên Kết Nghĩa', text: 'Mọi người hồi 1 máu.', group: 'trick' },
  'ngu-coc': {
    name: 'Ngũ Cốc Phong Đăng',
    text: 'Lật mỗi người một lá, lần lượt chọn.',
    group: 'trick',
  },
  'vo-giai': { name: 'Vô Giải Khả Kích', text: 'Chặn một lá cẩm nang.', group: 'trick' },
  'lac-bat': {
    name: 'Lạc Bất Tư Thục',
    text: 'Tới lượt họ phán xét, không ra cơ thì mất lượt đánh.',
    group: 'fate',
  },
  'thiem-dien': {
    name: 'Thiểm Điện',
    text: 'Phán xét ra bích 2 đến 9 thì mất 3 máu, không thì sét sang người kế.',
    group: 'fate',
  },
  'lien-no': {
    name: 'Liên Nỏ',
    text: 'Tầm 1. Đánh bao nhiêu Sát cũng được.',
    group: 'gear',
    slot: 'weapon',
    range: 1,
  },
  'thanh-cong': {
    name: 'Thanh Công Kiếm',
    text: 'Tầm 2. Sát xuyên giáp.',
    group: 'gear',
    slot: 'weapon',
    range: 2,
  },
  'thanh-long': {
    name: 'Thanh Long Đao',
    text: 'Tầm 3. Bị né thì được đánh tiếp một Sát.',
    group: 'gear',
    slot: 'weapon',
    range: 3,
  },
  'xa-mau': {
    name: 'Xà Mâu',
    text: 'Tầm 3. Hai lá trên tay dùng như Sát.',
    group: 'gear',
    slot: 'weapon',
    range: 3,
  },
  'hoa-kich': {
    name: 'Họa Kích',
    text: 'Tầm 4. Sát là lá cuối trên tay thì đánh tới 3 người.',
    group: 'gear',
    slot: 'weapon',
    range: 4,
  },
  'ky-lan': {
    name: 'Kỳ Lân Cung',
    text: 'Tầm 5. Sát trúng thì bắn mất một ngựa.',
    group: 'gear',
    slot: 'weapon',
    range: 5,
  },
  'bat-quai': {
    name: 'Bát Quái Trận',
    text: 'Cần Thiểm thì phán xét, ra đỏ là né được.',
    group: 'gear',
    slot: 'armor',
  },
  'nhan-vuong': {
    name: 'Nhân Vương Thuẫn',
    text: 'Sát đen không làm gì được.',
    group: 'gear',
    slot: 'armor',
  },
  'dich-lu': {
    name: 'Đích Lư',
    text: 'Người khác thấy bạn xa thêm 1 bước.',
    group: 'gear',
    slot: 'far',
  },
  'xich-tho': {
    name: 'Xích Thố',
    text: 'Bạn thấy người khác gần hơn 1 bước.',
    group: 'gear',
    slot: 'near',
  },
} as const satisfies Record<string, KindInfo>;

export type Kind = keyof typeof KINDS;
export const infoOf = (kind: Kind): KindInfo => KINDS[kind];

/** 0 ♠, 1 ♥, 2 ♣, 3 ♦. */
export type Suit = 0 | 1 | 2 | 3;
export const SUITS = ['♠', '♥', '♣', '♦'] as const;
export const SUIT_NAMES = ['Bích', 'Cơ', 'Chuồn', 'Rô'] as const;
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const;

export interface CardFace {
  kind: Kind;
  suit: Suit;
  /** 1 (A) to 13 (K). */
  rank: number;
}

/** The four suits of each kind as ranks: ♠ | ♥ | ♣ | ♦. */
const PRINT: Record<Kind, string> = {
  sat: '7 8 8 9 9 10 10|10 10 J|2 3 4 5 6 7 8 8 9 9 10 10 J J|6 7 8 9 10 K',
  thiem: '|2 2 K||2 2 3 4 5 6 7 8 9 10 J J',
  dao: '|3 4 6 7 8 9 Q||Q',
  'qua-ha': '3 4 Q|Q|3 4|',
  'thuan-thu': '3 4 J|||3 4',
  'vo-trung': '|7 8 9 J||',
  'quyet-dau': 'A||A|A',
  'nam-man': '7 K||7|',
  'van-tien': '|A 10||',
  'dao-vien': '|A||',
  'ngu-coc': '|3 4||',
  'vo-giai': 'J||Q K|Q',
  'lac-bat': '6|6|6|',
  'thiem-dien': 'A|Q||',
  'lien-no': '||A|A',
  'thanh-cong': '6|||',
  'thanh-long': '5|||',
  'xa-mau': 'Q|||',
  'hoa-kich': '|||Q',
  'ky-lan': '|5||',
  'bat-quai': '2||2|',
  'nhan-vuong': '||2|',
  'dich-lu': '5|K|5|',
  'xich-tho': 'K|5||K',
};

export const DECK: readonly CardFace[] = (Object.keys(PRINT) as Kind[]).flatMap((kind) =>
  PRINT[kind].split('|').flatMap((ranks, suit) =>
    ranks
      .split(' ')
      .filter(Boolean)
      .map((rank) => ({
        kind,
        suit: suit as Suit,
        rank: RANKS.indexOf(rank as (typeof RANKS)[number]) + 1,
      })),
  ),
);

/** A card's face; a hidden card (−1) has none to read. */
export const faceOf = (card: number): CardFace => DECK[card] as CardFace;
export const isRed = (card: number) => faceOf(card).suit % 2 === 1;
export const printed = (card: number) =>
  `${RANKS[faceOf(card).rank - 1]}${SUITS[faceOf(card).suit]}`;
