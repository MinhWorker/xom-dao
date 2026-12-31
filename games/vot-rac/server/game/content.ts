/**
 * What there is in the sea. Saves know trash, creatures and finds by their place in these lists, and
 * bays by theirs: add at the end only, and never change what a bay is made of once it is released.
 */

/** Trash of class `size` can be taken by a boat of at least that hull. */
export interface Trash {
  id: string;
  name: string;
  size: number;
  kg: number;
}

export const TRASH = [
  { id: 'tui', name: 'Túi ni lông', size: 0, kg: 1 },
  { id: 'chai', name: 'Chai nhựa', size: 0, kg: 1 },
  { id: 'ly', name: 'Ly trà sữa', size: 0, kg: 1 },
  { id: 'lon', name: 'Lon nước', size: 0, kg: 2 },
  { id: 'dep', name: 'Dép tổ ong', size: 0, kg: 2 },
  { id: 'hop', name: 'Hộp xốp', size: 0, kg: 1 },
  { id: 'lop', name: 'Lốp xe', size: 1, kg: 12 },
  { id: 'can', name: 'Can nhựa', size: 1, kg: 8 },
  { id: 'thung', name: 'Thùng xốp', size: 1, kg: 8 },
  { id: 'ghe', name: 'Ghế nhựa', size: 1, kg: 10 },
  { id: 'luoi', name: 'Lưới rách', size: 2, kg: 50 },
  { id: 'phuy', name: 'Thùng phuy', size: 2, kg: 60 },
  { id: 'tivi', name: 'Tivi hư', size: 2, kg: 45 },
  { id: 'nem', name: 'Nệm cũ', size: 2, kg: 40 },
  { id: 'tulanh', name: 'Tủ lạnh', size: 3, kg: 280 },
  { id: 'xemay', name: 'Xe máy', size: 3, kg: 300 },
  { id: 'be', name: 'Bè tre gãy', size: 3, kg: 340 },
  { id: 'oto', name: 'Xe hơi', size: 4, kg: 1800 },
  { id: 'cano', name: 'Ca nô vỡ', size: 4, kg: 2000 },
  { id: 'cont', name: 'Thùng container', size: 4, kg: 2600 },
  { id: 'xac', name: 'Xác tàu', size: 5, kg: 15000 },
  { id: 'gian', name: 'Phao giàn khoan', size: 5, kg: 19000 },
] as const satisfies readonly Trash[];

export const SIZES = 6;
/** How far across each class of trash is, and how much each fouls the water. */
export const SPAN = [0.85, 1.6, 2.7, 4.4, 7.6, 13] as const;
export const DIRT = [1, 4, 10, 24, 70, 190] as const;

export interface Hull {
  name: string;
  says: string;
  cost: number;
  /** Half of its width, and the height of the sea in sight. */
  r: number;
  sight: number;
  speed: number;
  reach: number;
  hold: number;
  pull: number;
  /** Litres of petrol a second at full speed. */
  burn: number;
}

/** Costs and prices are in thousands of đồng. */
export const HULLS: readonly Hull[] = [
  {
    ...{ name: 'Thúng chèo', says: 'Hút rác nhỏ: túi, chai, lon, dép' },
    ...{ cost: 0, r: 1, sight: 21, speed: 6.6, reach: 2.7, hold: 130, pull: 9, burn: 1 },
  },
  {
    ...{ name: 'Thúng máy', says: 'Hút được lốp xe, can nhựa, thùng xốp' },
    ...{ cost: 900, r: 1.35, sight: 26, speed: 7.6, reach: 3.1, hold: 330, pull: 18, burn: 1.25 },
  },
  {
    ...{ name: 'Ghe bầu', says: 'Hút được lưới rách, thùng phuy, tivi' },
    ...{ cost: 12000, r: 1.9, sight: 34, speed: 9.4, reach: 3.9, hold: 900, pull: 44, burn: 1.6 },
  },
  {
    ...{ name: 'Tàu cá', says: 'Hút được tủ lạnh, xe máy, bè tre' },
    ...{ cost: 110000, r: 2.8, sight: 46, speed: 12, reach: 5.2, hold: 2500, pull: 110, burn: 2 },
  },
  {
    ...{ name: 'Tàu hút', says: 'Hút được xe hơi, ca nô, container' },
    ...{ cost: 900000, r: 4.2, sight: 64, speed: 15.5, reach: 7, hold: 7000, pull: 290, burn: 2.4 },
  },
  {
    ...{ name: 'Tàu mẹ', says: 'Hút được cả xác tàu' },
    ...{ cost: 6e6, r: 6.2, sight: 90, speed: 21, reach: 9.8, hold: 19000, pull: 780, burn: 2.9 },
  },
];

export const UPGRADE_IDS = [
  'tank',
  'thrift',
  'reach',
  'pull',
  'hold',
  'speed',
  'price',
  'swirl',
  'fleet',
  'crew',
] as const;
export type UpgradeId = (typeof UPGRADE_IDS)[number];

export interface Upgrade {
  name: string;
  says: string;
  cost: number;
  grow: number;
  /** The most levels each hull allows on top of the last one's, or a fixed end. */
  perHull?: number;
  max?: number;
  /** The hull it comes with. */
  from?: number;
}

export const UPGRADES: Record<UpgradeId, Upgrade> = {
  tank: { name: 'Bình xăng', says: 'Chở nhiều xăng hơn', cost: 26, grow: 1.5, perHull: 5 },
  thrift: { name: 'Máy bớt hao', says: 'Tốn ít xăng hơn', cost: 38, grow: 1.52, perHull: 5 },
  reach: { name: 'Miệng hút', says: 'Hút xa hơn', cost: 40, grow: 1.52, perHull: 5 },
  pull: { name: 'Máy bơm', says: 'Hút nhanh hơn', cost: 32, grow: 1.5, perHull: 5 },
  hold: { name: 'Khoang chứa', says: 'Chở nhiều hơn', cost: 28, grow: 1.5, perHull: 5 },
  speed: { name: 'Mái chèo', says: 'Chạy nhanh hơn', cost: 45, grow: 1.52, perHull: 5 },
  price: { name: 'Máy ép', says: 'Rác bán được giá hơn', cost: 70, grow: 1.55, perHull: 5 },
  swirl: { name: 'Xoáy nước', says: 'Xoáy rộng và lâu hơn', cost: 160, grow: 1.9, perHull: 3 },
  fleet: { name: 'Đội thúng', says: 'Thêm một thúng đi vớt', cost: 300, grow: 4.2, max: 8 },
  crew: { name: 'Bạn chèo', says: 'Đội thúng nhanh, chở nhiều', cost: 220, grow: 1.6, perHull: 5 },
};

export type Perk = 'speed' | 'reach' | 'pull' | 'hold' | 'price' | 'fleet' | 'swirl' | 'guests';
export const PERK_SAYS: Record<Perk, string> = {
  speed: 'Thuyền nhanh hơn',
  reach: 'Hút xa hơn',
  pull: 'Hút mạnh hơn',
  hold: 'Khoang rộng hơn',
  price: 'Rác bán giá hơn',
  fleet: 'Đội thúng siêng hơn',
  swirl: 'Xoáy đầy nhanh hơn',
  guests: 'Khách đông hơn',
};

export interface Creature {
  id: string;
  name: string;
  says: string;
  perk: Perk;
  /** How much of it: 0.1 is a tenth more. */
  by: number;
}

/** Four for each bay, in the order they come back. */
export const CREATURES: readonly Creature[] = [
  {
    ...{ id: 'nuc', name: 'Cá nục', perk: 'speed', by: 0.08 },
    says: 'Đi cả bầy, quẹo một lượt như đã bàn trước.',
  },
  {
    ...{ id: 'muc', name: 'Mực ống', perk: 'pull', by: 0.1 },
    says: 'Bơi lùi mà nhanh hơn khối đứa bơi tới.',
  },
  {
    ...{ id: 'haiau', name: 'Hải âu', perk: 'guests', by: 0.2 },
    says: 'Có cá là có hải âu. Có bánh mì cũng có hải âu.',
  },
  {
    ...{ id: 'heo', name: 'Cá heo', perk: 'speed', by: 0.12 },
    says: 'Thích đua với thuyền, và toàn thắng.',
  },
  {
    ...{ id: 'doi', name: 'Cá đối', perk: 'hold', by: 0.12 },
    says: 'Hay nhảy lên khỏi mặt nước, chưa ai hỏi được lý do.',
  },
  {
    ...{ id: 'cua', name: 'Cua bùn', perk: 'price', by: 0.08 },
    says: 'Đi ngang, nhưng về đúng nhà.',
  },
  {
    ...{ id: 'co', name: 'Cò trắng', perk: 'guests', by: 0.25 },
    says: 'Đứng một chân cả buổi, không thấy mỏi.',
  },
  {
    ...{ id: 'dugong', name: 'Bò biển', perk: 'hold', by: 0.18 },
    says: 'Ăn cỏ, ngủ, rồi ăn cỏ tiếp.',
  },
  {
    ...{ id: 'he', name: 'Cá hề', perk: 'reach', by: 0.06 },
    says: 'Hải quỳ là nhà, đi đâu cũng ngoái lại nhìn.',
  },
  {
    ...{ id: 'buom', name: 'Cá bướm', perk: 'price', by: 0.1 },
    says: 'Luôn đi có đôi. Lạc nhau là đứng chờ.',
  },
  {
    ...{ id: 'ngua', name: 'Cá ngựa', perk: 'swirl', by: 0.12 },
    says: 'Cuốn đuôi vào rong cho khỏi trôi. Bố là người mang bầu.',
  },
  {
    ...{ id: 'rua', name: 'Rùa xanh', perk: 'pull', by: 0.18 },
    says: 'Từng ăn nhầm túi ni lông vì tưởng sứa. Giờ hết nhầm rồi.',
  },
  {
    ...{ id: 'sua', name: 'Sứa trăng', perk: 'swirl', by: 0.12 },
    says: 'Không có não mà vẫn sống khỏe năm trăm triệu năm.',
  },
  {
    ...{ id: 'duoi', name: 'Cá đuối', perk: 'reach', by: 0.08 },
    says: 'Bay dưới nước. Bóng nó đi qua mát cả đáy biển.',
  },
  {
    ...{ id: 'mu', name: 'Cá mú', perk: 'hold', by: 0.2 },
    says: 'Mặt lúc nào cũng như đang bực, tính thì hiền.',
  },
  {
    ...{ id: 'map', name: 'Cá mập voi', perk: 'pull', by: 0.22 },
    says: 'To nhất loài cá, chỉ ăn thứ nhỏ nhất.',
  },
  {
    ...{ id: 'tuoc', name: 'Bạch tuộc', perk: 'fleet', by: 0.25 },
    says: 'Tám tay, việc gì cũng xong sớm.',
  },
  {
    ...{ id: 'mo', name: 'Cá mó', perk: 'price', by: 0.14 },
    says: 'Gặm san hô chết, thải ra cát trắng. Bãi biển là nhờ nó.',
  },
  {
    ...{ id: 'buomco', name: 'Cá cờ', perk: 'speed', by: 0.16 },
    says: 'Nhanh nhất biển. Nhìn thấy thì nó đi rồi.',
  },
  {
    ...{ id: 'gu', name: 'Cá voi lưng gù', perk: 'guests', by: 0.5 },
    says: 'Hát một bài dài hai mươi phút, cách trăm cây số còn nghe.',
  },
  {
    ...{ id: 'chuon', name: 'Cá chuồn', perk: 'speed', by: 0.16 },
    says: 'Bay được thật, chỉ là không lâu.',
  },
  {
    ...{ id: 'ngu', name: 'Cá ngừ', perk: 'pull', by: 0.25 },
    says: 'Ngủ cũng phải bơi, dừng là chìm.',
  },
  {
    ...{ id: 'voi', name: 'Cá voi xanh', perk: 'hold', by: 0.4 },
    says: 'Bằng ba chiếc xe buýt. Vậy mà rác nhiều quá cũng phải bỏ đi.',
  },
  {
    ...{ id: 'me', name: 'Rùa Mẻ', perk: 'price', by: 0.3 },
    says: 'Sứt một miếng mai bên trái. Hơn năm mươi năm mới thấy lại.',
  },
];

/** The share of a bay cleaned at which each of its four creatures comes back. */
export const RETURNS = [0.2, 0.45, 0.7, 0.95] as const;

export interface Find {
  id: string;
  name: string;
  story: string;
}

/** Odd things on the sea bed, four for each bay. */
export const FINDS: readonly Find[] = [
  {
    ...{ id: 'chuong', name: 'Chuông xe đạp' },
    story: 'Bấm vẫn kêu. Cả xóm chài nghe tiếng chuông đều ngó ra xem ai đạp xe trên biển.',
  },
  {
    ...{ id: 'kinh', name: 'Kính lão gọng vàng' },
    story: 'Ông Năm cúi xuống coi cá rồi mất kính. Ông tìm mười hai năm, toàn tìm trong nhà.',
  },
  {
    ...{ id: 'noi', name: 'Nắp nồi cơm điện' },
    story: 'Chỉ có cái nắp. Ở đâu đó có một nhà ăn cơm sống từ năm 1998.',
  },
  {
    ...{ id: 'nhan', name: 'Nhẫn cỏ bọc nhựa' },
    story: 'Khắc hai chữ T và H. Hỏi khắp xóm thì có bốn cặp T và H, cặp nào cũng nhận.',
  },
  {
    ...{ id: 'guong', name: 'Gương mặt trăng' },
    story: 'Mặt kính mờ hết, chỉ soi được mỗi nụ cười. Vậy cũng đủ dùng.',
  },
  {
    ...{ id: 'dt', name: 'Cục gạch 1280' },
    story: 'Ngâm nước mặn không biết bao lâu. Còn hai vạch pin.',
  },
  {
    ...{ id: 'vo', name: 'Cuốn vở ép nhựa' },
    story: 'Bài văn tả con mèo, bốn điểm. Cô phê: "Con mèo không biết bay".',
  },
  {
    ...{ id: 'dan', name: 'Đàn bầu một dây' },
    story: 'Nước vào nên tiếng nghe ùng ục. Mấy con cua bùn có vẻ thích.',
  },
  {
    ...{ id: 'vit', name: 'Vịt cao su số 4' },
    story:
      'Rớt từ một tàu hàng cùng hai mươi tám nghìn anh em. Nó đi vòng nửa trái đất mới tới đây.',
  },
  {
    ...{ id: 'may', name: 'Máy ảnh phim' },
    story: 'Rửa được đúng một tấm: ngón tay cái của người chụp.',
  },
  {
    ...{ id: 'co', name: 'Tướng cờ bị bắt' },
    story: 'Một quân tướng đỏ. Hai ông già ở bến cãi nhau ván đó tới giờ chưa xong.',
  },
  {
    ...{ id: 'mu', name: 'Mũ bảo hiểm có cá ở' },
    story: 'Một gia đình cá hề dọn vô từ lâu. Thả lại chỗ cũ, chỉ xin chụp tấm hình.',
  },
  {
    ...{ id: 'neo', name: 'Mỏ neo bằng xi măng' },
    story: 'Ai đó khắc lên: "Neo này nặng lắm, đừng vớt". Trễ rồi.',
  },
  {
    ...{ id: 'ca', name: 'Cúp giải ba' },
    story: 'Giải ba bơi lội toàn huyện. Người đoạt giải ném xuống biển vì thua đứa giải nhì.',
  },
  {
    ...{ id: 'tuong', name: 'Ông Địa cười' },
    story: 'Nằm dưới bùn mà vẫn cười. Đặt lên bè, hôm đó bán đắt gấp rưỡi.',
  },
  {
    ...{ id: 'dongho', name: 'Đồng hồ chạy lùi' },
    story: 'Kim quay ngược, một ngày đúng giờ hai lần như mọi cái khác.',
  },
  {
    ...{ id: 'ruong', name: 'Rương cướp biển' },
    story: 'Trong rương toàn hóa đơn. Cướp biển hóa ra cũng đóng thuế.',
  },
  {
    ...{ id: 'binh', name: 'Bình gốm Chu Đậu' },
    story: 'Năm trăm năm dưới nước, không sứt miếng nào. Bảo tàng xin về, tặng lại cái vé vào cửa.',
  },
  {
    ...{ id: 'la', name: 'La bàn chỉ hướng Đông' },
    story: 'Lúc nào cũng chỉ về phía mặt trời mọc. Có khi nó đúng, còn mình lạc.',
  },
  {
    ...{ id: 'den', name: 'Đèn bão' },
    story: 'Lau sạch, châm dầu, sáng ngay. Đêm đó cả đội thúng về theo ánh đèn này.',
  },
  {
    ...{ id: 'gau', name: 'Gấu bông đi lạc' },
    story: 'Trong túi áo có tờ giấy: "Nếu lạc, đưa em về Quy Nhơn". Đã đưa về.',
  },
  {
    ...{ id: 'bang', name: 'Biển tên đảo' },
    story: 'Chữ sơn còn đọc được: HÒN NGƯ. Dưới có hàng chữ trẻ con viết thêm: "nhà của Sáu".',
  },
  {
    ...{ id: 'dieu', name: 'Diều vải vá ba chỗ' },
    story: 'Ba miếng vá ba màu, đường kim xiêu vẹo. Treo lên cột bè, gặp gió là đòi bay.',
  },
  {
    ...{ id: 'thung', name: 'Thúng con' },
    story: 'Nhỏ xíu, vừa một đứa chín tuổi. Bà Sáu sờ vành thúng rất lâu, không nói gì.',
  },
];
export const FINDS_EACH = 4;

/** One letter in a bottle floats in each bay. */
export const LETTERS: readonly string[] = [
  'Gửi người nhặt được chai này. Em tên Sáu, chín tuổi, nhà ở Hòn Ngư. Biển nhà em trong lắm, đứng trên thúng thấy con ốc bò dưới đáy. Biển chỗ bạn có trong không?',
  'Hôm nay ba cho em chèo thúng một mình. Em quay vòng vòng cả buổi, vô bờ chóng mặt nằm luôn trên cát. Ba cười quá trời. Mai em chèo thẳng cho ba coi.',
  'Có con rùa vô bãi đẻ trứng. Em thức canh ba đêm, không cho ai tới gần. Nó sứt một miếng mai bên trái nên em đặt tên là Mẻ. Bạn có gặp thì nói Mẻ là em nhớ nó.',
  'Dạo này tàu lớn hay ghé. Người ta quăng đồ xuống nước, ba nói biển rộng, chìm hết mà. Em lặn xuống coi thử. Nó còn nguyên hết, bạn ơi.',
  'Nhà em sắp dọn vô đất liền, ngoài này hết cá rồi. Em để cái thúng nhỏ lại vì ghe chật. Em hứa lớn lên em ra dọn. Nếu lâu quá em chưa ra, bạn dọn giùm em một góc nha.',
  'Lá này em viết sau cùng, mà chắc bạn đọc sau cùng thiệt. Biển trong lại rồi phải không? Vậy bạn quay vô bè giùm em. Em pha sẵn nước chanh. Sáu.',
];

/** Trash by class, so that a place of the list can be drawn from. */
export const BY_SIZE: readonly (readonly number[])[] = Array.from({ length: SIZES }, (_, size) =>
  TRASH.flatMap((trash, i) => (trash.size === size ? [i] : [])),
);

export const MEETING =
  'Bà dừng máy ép, rót ly nước chanh, đẩy qua cho bạn. Cái chai rỗng trên tay bạn, bà nhìn là biết liền. "Trong y như hồi đó," bà nói. Rồi bà cúi sát mặt nước, hỏi có gặp con Mẻ không.';

export interface Bay {
  name: string;
  says: string;
  /** Half of its width. */
  r: number;
  /** Pieces of each class. */
  count: readonly number[];
  /** Stretches of coast around it, as shares of the circle; buoys mark the rest. */
  coast: readonly (readonly [number, number])[];
  /** Rocks and islets in the water. */
  rocks: number;
  /** Nets with a creature caught in them. */
  nets: number;
  /** What drifts there: a push along x and y, or `spin` around the middle. */
  flow?: readonly [number, number];
  spin?: number;
  /** What visitors leave each second once the water is clear. */
  guests: number;
}

export const BAYS: readonly Bay[] = [
  {
    ...{ name: 'Bến Thúng', says: 'Xóm chài nhỏ, rác tấp đầy bến' },
    ...{ r: 46, count: [3000, 320, 24, 3, 0, 0], coast: [[0.42, 0.98]], rocks: 3, nets: 1 },
    guests: 1.5,
  },
  {
    ...{ name: 'Cửa Sông', says: 'Rừng đước, nước đẩy ra khơi' },
    ...{ r: 66, count: [2500, 1800, 200, 20, 0, 0], rocks: 9, nets: 2, flow: [1.5, 0.5] },
    coast: [
      [0.3, 0.72],
      [0.8, 0.96],
    ],
    guests: 8,
  },
  {
    ...{ name: 'Rạn San Hô', says: 'San hô bạc trắng nằm chờ' },
    ...{ r: 96, count: [1500, 3000, 1400, 150, 8, 0], coast: [[0.55, 0.7]], rocks: 10, nets: 4 },
    guests: 40,
  },
  {
    ...{ name: 'Vịnh Cảng', says: 'Thùng phuy, tủ lạnh, nước đen' },
    ...{ r: 140, count: [1000, 2000, 3000, 1100, 90, 3], coast: [[0.4, 0.85]], rocks: 7, nets: 3 },
    guests: 200,
  },
  {
    ...{ name: 'Bãi Tàu Đắm', says: 'Tàu đi lạc nằm lại đây' },
    ...{ r: 205, count: [600, 1500, 3000, 2600, 800, 40], coast: [[0.1, 0.2]], rocks: 16, nets: 4 },
    guests: 800,
  },
  {
    ...{ name: 'Đảo Rác', says: 'Rác khắp nơi trôi về, đóng thành đảo' },
    ...{
      r: 280,
      count: [500, 1200, 2500, 3400, 2400, 220],
      coast: [],
      rocks: 0,
      nets: 5,
      spin: 1.1,
    },
    guests: 3000,
  },
];
/** Past the last bay the open sea goes on for ever, a little richer each time. */
export const OPEN_SEA = 'Khơi Xa';
