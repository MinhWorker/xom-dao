/** The twelve generals and what their skills do. The rules of each are in `TamQuocSatGame.ts`. */

export type Realm = 'thuc' | 'nguy' | 'ngo' | 'quan';
export const REALMS: Record<Realm, string> = {
  thuc: 'Thục',
  nguy: 'Ngụy',
  ngo: 'Ngô',
  quan: 'Quần Hùng',
};

export interface SkillInfo {
  name: string;
  /** Vietnamese, one or two short sentences. */
  text: string;
  /** Used on purpose on one's turn, by a button. */
  active?: boolean;
}

export const SKILLS = {
  'nhan-duc': {
    name: 'Nhân Đức',
    text: 'Trong lượt, tặng bài trên tay cho người khác. Tặng đủ 2 lá thì hồi 1 máu, mỗi lượt một lần.',
    active: true,
  },
  'vo-thanh': { name: 'Võ Thánh', text: 'Lá đỏ trên tay dùng như Sát.' },
  'bao-hao': { name: 'Bào Hao', text: 'Đánh bao nhiêu Sát trong lượt cũng được.' },
  'long-dam': { name: 'Long Đảm', text: 'Sát dùng như Thiểm, Thiểm dùng như Sát.' },
  'quan-tinh': {
    name: 'Quan Tinh',
    text: 'Đầu lượt xem các lá trên cùng chồng bài rồi xếp lại, lá không ưng để xuống đáy.',
  },
  'khong-thanh': {
    name: 'Không Thành',
    text: 'Hết bài trên tay thì không ai Sát hay Quyết Đấu được.',
  },
  'gian-hung': { name: 'Gian Hùng', text: 'Mất máu vì lá nào thì lấy luôn lá đó.' },
  'cuong-liet': {
    name: 'Cương Liệt',
    text: 'Bị đánh mất máu thì được phán xét. Không ra cơ, kẻ đánh bỏ 2 lá hoặc mất 1 máu.',
  },
  'che-hanh': {
    name: 'Chế Hành',
    text: 'Mỗi lượt một lần, bỏ bao nhiêu lá thì rút lại bấy nhiêu.',
    active: true,
  },
  'anh-tu': { name: 'Anh Tư', text: 'Đầu lượt rút thêm 1 lá.' },
  'phan-gian': {
    name: 'Phản Gián',
    text: 'Mỗi lượt một lần, một người đoán chất rồi rút một lá của bạn. Đoán sai mất 1 máu.',
    active: true,
  },
  'ket-nhan': {
    name: 'Kết Nhân',
    text: 'Mỗi lượt một lần, bỏ 2 lá để mình và một nam tướng bị thương cùng hồi 1 máu.',
    active: true,
  },
  'kieu-co': { name: 'Kiêu Cơ', text: 'Mất một món trang bị thì rút 2 lá.' },
  'vo-song': {
    name: 'Vô Song',
    text: 'Đỡ Sát của bạn cần 2 Thiểm. Quyết Đấu với bạn mỗi lần cần 2 Sát.',
  },
  'ly-gian': {
    name: 'Ly Gián',
    text: 'Mỗi lượt một lần, bỏ 1 lá để hai nam tướng quyết đấu với nhau.',
    active: true,
  },
  'be-nguyet': { name: 'Bế Nguyệt', text: 'Cuối lượt rút 1 lá.' },
} as const satisfies Record<string, SkillInfo>;

export type SkillId = keyof typeof SKILLS;
export const skillOf = (id: SkillId): SkillInfo => SKILLS[id];

export interface GeneralInfo {
  name: string;
  /** The name in Chinese, painted behind them. */
  han: string;
  title: string;
  realm: Realm;
  hp: number;
  woman?: boolean;
  skills: readonly SkillId[];
}

export const GENERALS = {
  'luu-bi': {
    name: 'Lưu Bị',
    han: '劉備',
    title: 'Hoàng thúc nhân từ',
    realm: 'thuc',
    hp: 4,
    skills: ['nhan-duc'],
  },
  'quan-vu': {
    name: 'Quan Vũ',
    han: '關羽',
    title: 'Mỹ Nhiêm Công',
    realm: 'thuc',
    hp: 4,
    skills: ['vo-thanh'],
  },
  'truong-phi': {
    name: 'Trương Phi',
    han: '張飛',
    title: 'Tiếng hét cầu Trường Bản',
    realm: 'thuc',
    hp: 4,
    skills: ['bao-hao'],
  },
  'trieu-van': {
    name: 'Triệu Vân',
    han: '趙雲',
    title: 'Thường Sơn Triệu Tử Long',
    realm: 'thuc',
    hp: 4,
    skills: ['long-dam'],
  },
  'gia-cat-luong': {
    name: 'Gia Cát Lượng',
    han: '諸葛',
    title: 'Ngọa Long tiên sinh',
    realm: 'thuc',
    hp: 3,
    skills: ['quan-tinh', 'khong-thanh'],
  },
  'tao-thao': {
    name: 'Tào Tháo',
    han: '曹操',
    title: 'Gian hùng thời loạn',
    realm: 'nguy',
    hp: 4,
    skills: ['gian-hung'],
  },
  'ha-hau-don': {
    name: 'Hạ Hầu Đôn',
    han: '夏侯',
    title: 'Độc nhãn tướng quân',
    realm: 'nguy',
    hp: 4,
    skills: ['cuong-liet'],
  },
  'ton-quyen': {
    name: 'Tôn Quyền',
    han: '孫權',
    title: 'Chủ Giang Đông',
    realm: 'ngo',
    hp: 4,
    skills: ['che-hanh'],
  },
  'chu-du': {
    name: 'Chu Du',
    han: '周瑜',
    title: 'Đại đô đốc Xích Bích',
    realm: 'ngo',
    hp: 3,
    skills: ['anh-tu', 'phan-gian'],
  },
  'ton-thuong-huong': {
    name: 'Tôn Thượng Hương',
    han: '孫尚香',
    title: 'Quận chúa mê đao kiếm',
    realm: 'ngo',
    hp: 3,
    woman: true,
    skills: ['ket-nhan', 'kieu-co'],
  },
  'lu-bo': {
    name: 'Lữ Bố',
    han: '呂布',
    title: 'Chiến thần Hổ Lao quan',
    realm: 'quan',
    hp: 4,
    skills: ['vo-song'],
  },
  'dieu-thuyen': {
    name: 'Điêu Thuyền',
    han: '貂蟬',
    title: 'Vầng trăng cũng thẹn',
    realm: 'quan',
    hp: 3,
    woman: true,
    skills: ['ly-gian', 'be-nguyet'],
  },
} as const satisfies Record<string, GeneralInfo>;

export type GeneralId = keyof typeof GENERALS;
export const GENERAL_IDS = Object.keys(GENERALS) as GeneralId[];
export const generalOf = (id: GeneralId): GeneralInfo => GENERALS[id];
