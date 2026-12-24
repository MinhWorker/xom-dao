/** Everything there is in Xe Bánh Mì, as tables. Money is in thousands of đồng. */

/** What a filling tastes of. A place or a regular can love a tag or hate it. */
export const TAGS = ['thit', 'bien', 'beo', 'rau', 'cay', 'ngot', 'gion'] as const;
export type Tag = (typeof TAGS)[number];

interface Filling {
  name: string;
  tags: readonly Tag[];
  /** Has no meat, fish or egg. */
  chay?: true;
  /** How much better it makes the sandwich: a plain bread is 1. */
  good: number;
  cost: number;
}

/** In the order they are sold. A sandwich is a bit mask over this order, so new ones go at the end. */
export const FILLINGS = {
  bo: { name: 'Bơ', tags: ['beo'], chay: true, good: 0.5, cost: 0 },
  'dua-leo': { name: 'Dưa leo', tags: ['rau', 'gion'], chay: true, good: 0.3, cost: 0 },
  pate: { name: 'Pa tê', tags: ['thit', 'beo'], good: 0.6, cost: 60 },
  ot: { name: 'Ớt', tags: ['cay'], chay: true, good: 0.3, cost: 500 },
  trung: { name: 'Trứng ốp la', tags: ['beo'], good: 0.6, cost: 3500 },
  'cha-lua': { name: 'Chả lụa', tags: ['thit'], good: 0.6, cost: 25000 },
  'do-chua': { name: 'Đồ chua', tags: ['rau', 'gion'], chay: true, good: 0.4, cost: 1.5e5 },
  'sua-dac': { name: 'Sữa đặc', tags: ['ngot', 'beo'], chay: true, good: 0.5, cost: 1e6 },
  ngo: { name: 'Hành ngò', tags: ['rau'], chay: true, good: 0.4, cost: 6e6 },
  'cha-bong': { name: 'Chà bông', tags: ['thit', 'ngot'], good: 0.6, cost: 4e7 },
  'xiu-mai': { name: 'Xíu mại', tags: ['thit', 'ngot'], good: 0.7, cost: 2.5e8 },
  'ca-moi': { name: 'Cá mòi hộp', tags: ['bien'], good: 0.7, cost: 1.6e9 },
  'thit-nguoi': { name: 'Thịt nguội', tags: ['thit'], good: 0.7, cost: 8e9 },
  'dau-hu': { name: 'Đậu hũ chiên', tags: ['gion'], chay: true, good: 0.6, cost: 3e10 },
  'pho-mai': { name: 'Phô mai', tags: ['beo'], chay: true, good: 0.7, cost: 1.3e11 },
  nam: { name: 'Nấm xào', tags: ['rau'], chay: true, good: 0.7, cost: 7e11 },
  'thit-nuong': { name: 'Thịt nướng sả', tags: ['thit', 'cay'], good: 0.8, cost: 5e12 },
  chuoi: { name: 'Chuối', tags: ['ngot'], chay: true, good: 0.7, cost: 4e13 },
  'cha-ca': { name: 'Chả cá', tags: ['bien', 'gion'], good: 0.8, cost: 4e14 },
  'heo-quay': { name: 'Heo quay', tags: ['thit', 'gion', 'beo'], good: 0.9, cost: 5e15 },
  'sa-te': { name: 'Sa tế', tags: ['cay', 'beo'], chay: true, good: 0.8, cost: 7e16 },
  'bo-kho': { name: 'Bò kho', tags: ['thit', 'cay'], good: 0.9, cost: 8e17 },
  tom: { name: 'Tôm chiên', tags: ['bien', 'gion'], good: 0.9, cost: 7e18 },
  'trung-muoi': { name: 'Trứng muối', tags: ['beo'], good: 0.9, cost: 6e19 },
  'rong-bien': { name: 'Rong biển', tags: ['bien', 'rau'], chay: true, good: 0.9, cost: 6e20 },
  kem: { name: 'Kem dừa', tags: ['ngot', 'beo'], chay: true, good: 1, cost: 6e21 },
  'ca-phe': { name: 'Cà phê', tags: ['ngot'], chay: true, good: 1, cost: 7e22 },
  'sau-rieng': { name: 'Sầu riêng', tags: ['ngot', 'beo'], chay: true, good: 1.2, cost: 1e24 },
} as const satisfies Record<string, Filling>;
export type FillId = keyof typeof FILLINGS;
export const FILL_IDS = Object.keys(FILLINGS) as FillId[];

interface Combo {
  name: string;
  needs: readonly FillId[];
  /** A sandwich with all of them in it sells for this many times more. */
  times: number;
  /** What the recipe book says of it before it is found. */
  riddle: string;
  /** What it says after. */
  tale: string;
}

/** The secret recipes. Saves keep them by their place in this list, so new ones go at the end. */
export const COMBOS = [
  {
    name: 'Đặc Biệt Thơm Bơ',
    needs: ['bo', 'pate'],
    times: 1.6,
    riddle: 'Cái loa ngoài ngõ rao hoài mà không ai để ý.',
    tale: 'Hai ngàn một ổ, giá từ hồi chưa có bạn.',
  },
  {
    name: 'Ốp La Đầu Ngày',
    needs: ['trung', 'dua-leo', 'ot'],
    times: 2.2,
    riddle: 'Bữa sáng của người dậy trễ: một thứ tròn, một thứ mát, một thứ hít hà.',
    tale: 'Lòng đào chảy xuống tay áo là đúng bài.',
  },
  {
    name: 'Que Cay Hải Phòng',
    needs: ['pate', 'ot'],
    times: 1.6,
    riddle: 'Đất cảng ăn ổ bé xíu, bên trong chỉ có hai thứ.',
    tale: 'Bé như ngón tay, cay như cãi nhau.',
  },
  {
    name: 'Chấm Sữa Tuổi Thơ',
    needs: ['sua-dac', 'bo'],
    times: 1.7,
    riddle: 'Hồi nhỏ sốt nằm nhà, ngoại cho ăn món này.',
    tale: 'Hết sốt từ lâu mà vẫn thèm.',
  },
  {
    name: 'Chảo Nóng Xèo Xèo',
    needs: ['pate', 'trung', 'xiu-mai'],
    times: 2.6,
    riddle: 'Món này đáng lẽ dọn trong cái chảo gang.',
    tale: 'Chảo thì khách trả lại, bánh thì không.',
  },
  {
    name: 'Vườn Nhà Ngoại',
    needs: ['dua-leo', 'do-chua', 'ngo'],
    times: 2.2,
    riddle: 'Ra sau hè hái một vòng là đủ, khỏi đi chợ.',
    tale: 'Ngoại dặn: rau nhà trồng, ăn không rửa cũng được.',
  },
  {
    name: 'Thịt Chả Kinh Điển',
    needs: ['pate', 'cha-lua', 'do-chua'],
    times: 2.4,
    riddle: 'Gọi "một ổ như mọi khi" thì người ta đưa món này.',
    tale: 'Không ai nhớ ai là người đầu tiên gọi như mọi khi.',
  },
  {
    name: 'Cuối Tháng Vẫn Vui',
    needs: ['ca-moi', 'trung'],
    times: 1.8,
    riddle: 'Ngày 28, trong tủ sinh viên còn một lon và một quả.',
    tale: 'Lương về là quên nhau liền.',
  },
  {
    name: 'Xíu Mại Đà Lạt',
    needs: ['xiu-mai', 'ngo', 'ot'],
    times: 2.5,
    riddle: 'Trời mười lăm độ, ngồi ghế nhựa, chén nước nóng có viên tròn.',
    tale: 'Ấm bụng xong mới nhớ là quên áo khoác.',
  },
  {
    name: 'Ruốc Ngọt Bé Ngoan',
    needs: ['cha-bong', 'sua-dac'],
    times: 1.8,
    riddle: 'Mẹ dụ con nít ăn sáng bằng hai thứ ngọt.',
    tale: 'Bé ngoan ăn một, ba của bé ăn ba.',
  },
  {
    name: 'Cá Hộp Hạ Long',
    needs: ['ca-moi', 'ot', 'ngo'],
    times: 2.5,
    riddle: 'Khui lon, rắc màu xanh, rắc màu đỏ.',
    tale: 'Cái lon rửa sạch để trồng hành, khép kín luôn.',
  },
  {
    name: 'Quý Ông Paris',
    needs: ['thit-nguoi', 'pho-mai', 'bo'],
    times: 2.7,
    riddle: 'Người Pháp gọi món này là "quý ông giòn rụm".',
    tale: 'Quý ông đứng ăn bên cái xe ba gác, vẫn quý.',
  },
  {
    name: 'Rằm Thanh Tịnh',
    needs: ['dau-hu', 'nam', 'do-chua'],
    times: 2.7,
    riddle: 'Mỗi tháng đông khách hai ngày, vắng thịt hoàn toàn.',
    tale: 'Ăn xong thấy mình tốt bụng hơn, khoảng một tiếng.',
  },
  {
    name: 'Bún Đậu Không Bún',
    needs: ['dau-hu', 'cha-lua', 'dua-leo'],
    times: 2.6,
    riddle: 'Cái mẹt ở Hà Nội, bỏ bún, bỏ luôn mắm tôm cho hàng xóm nhờ.',
    tale: 'Có người lén mang theo mắm tôm.',
  },
  {
    name: 'Pizza Vỉa Hè',
    needs: ['nam', 'pho-mai', 'thit-nguoi'],
    times: 2.8,
    riddle: 'Người Ý thấy cái này chắc sẽ khóc.',
    tale: 'Người Ý có khóc thiệt. Vì ngon.',
  },
  {
    name: 'Thịt Nướng Phố Hội',
    needs: ['thit-nuong', 'do-chua', 'ngo'],
    times: 2.8,
    riddle: 'Phố cổ xếp hàng dài vì mùi sả bay qua ba con hẻm.',
    tale: 'Hàng dài tới mức có người xếp nhầm vào mua đèn lồng.',
  },
  {
    name: 'Cơm Tấm Không Cơm',
    needs: ['thit-nuong', 'trung', 'cha-lua'],
    times: 2.9,
    riddle: 'Sườn, bì, chả, ốp la. Thiếu đúng cái quan trọng nhất.',
    tale: 'Nước mắm để riêng, xin đừng đòi thêm cơm.',
  },
  {
    name: 'Vua Nhạc Rock',
    needs: ['chuoi', 'bo', 'thit-nguoi'],
    times: 2.9,
    riddle: 'Một ông vua ở Memphis, tóc bồng, ghiền kẹp trái cây với thịt.',
    tale: 'Ăn xong tự nhiên lắc hông.',
  },
  {
    name: 'Chả Cá Nha Trang',
    needs: ['cha-ca', 'dua-leo', 'ot'],
    times: 2.8,
    riddle: 'Chiên vàng bên bờ biển, thêm thứ mát với thứ cay.',
    tale: 'Dính chút cát cũng tính là gia vị.',
  },
  {
    name: 'Heo Quay Giòn Bì',
    needs: ['heo-quay', 'do-chua', 'ngo'],
    times: 3,
    riddle: 'Cắn một cái, nửa con đường quay lại nhìn.',
    tale: 'Đo được tám mươi lăm đề xi ben.',
  },
  {
    name: 'Phun Lửa',
    needs: ['ot', 'sa-te'],
    times: 2,
    riddle: 'Cay thêm cay. Đơn giản vậy thôi.',
    tale: 'Khách mua một ổ, mua thêm bốn ly trà đá.',
  },
  {
    name: 'Bò Kho Chấm Ổ',
    needs: ['bo-kho', 'ngo', 'sa-te'],
    times: 3.1,
    riddle: 'Nồi hầm từ khuya, nước đỏ óng nhờ một muỗng cay béo.',
    tale: 'Nước còn trong tô thì chưa ai đứng dậy.',
  },
  {
    name: 'Cả Xóm Dưới Nước',
    needs: ['ca-moi', 'cha-ca', 'tom'],
    times: 3.2,
    riddle: 'Ba hàng xóm biết bơi gặp nhau trong một ổ.',
    tale: 'Con mèo đầu hẻm theo bạn về tận nhà.',
  },
  {
    name: 'Tôm Hỏa Tiễn',
    needs: ['tom', 'sa-te', 'pho-mai'],
    times: 3.1,
    riddle: 'Con gì cong cong, nay thẳng đứng, chấm cay béo rồi kéo sợi.',
    tale: 'Kéo sợi được từ đầu hẻm tới cuối hẻm.',
  },
  {
    name: 'Bông Lan Trứng Muối',
    needs: ['trung-muoi', 'cha-bong', 'pho-mai'],
    times: 3.2,
    riddle: 'Một thời ai cũng xếp hàng mua cái bánh này, giờ đổi vỏ.',
    tale: 'Sốt giá xong rồi, còn lại vị ngon.',
  },
  {
    name: 'Gà Mẹ Giận',
    needs: ['trung', 'trung-muoi'],
    times: 2.1,
    riddle: 'Hai anh em cùng mẹ, một người ở trong muối.',
    tale: 'Gà mẹ hỏi thăm địa chỉ tiệm.',
  },
  {
    name: 'Bánh Bao Trá Hình',
    needs: ['xiu-mai', 'trung-muoi', 'nam'],
    times: 3.2,
    riddle: 'Ruột của món hấp trắng tròn, chạy qua ở đậu vỏ giòn.',
    tale: 'Bị phát hiện vì không bốc khói.',
  },
  {
    name: 'Kimbap Đổi Vỏ',
    needs: ['rong-bien', 'thit-nguoi', 'dua-leo', 'trung'],
    times: 4.2,
    riddle: 'Bốn thứ cuộn tròn trong phim Hàn, giờ nằm thẳng.',
    tale: 'Nam chính ăn xong mới tỏ tình.',
  },
  {
    name: 'Thầy Khen Ngon',
    needs: ['rong-bien', 'dau-hu', 'nam'],
    times: 3.2,
    riddle: 'Món chay có vị biển mà không ai phải bơi.',
    tale: 'Thầy khen một câu, rồi im lặng gọi ổ thứ hai.',
  },
  {
    name: 'Kem Kẹp Tan Trường',
    needs: ['kem', 'chuoi', 'sua-dac'],
    times: 3.3,
    riddle: 'Trống tan trường, chạy ra cổng, ba thứ ngọt và một cái áo dơ.',
    tale: 'Ăn chậm là uống.',
  },
  {
    name: 'Cà Phê Sữa Ổ',
    needs: ['ca-phe', 'sua-dac'],
    times: 2.2,
    riddle: 'Người ta hay chấm, sao không kẹp luôn?',
    tale: 'Khỏi cần ly, khỏi cần ống hút, khỏi cần ngủ.',
  },
  {
    name: 'Cà Phê Trứng Hà Nội',
    needs: ['ca-phe', 'trung', 'kem'],
    times: 3.4,
    riddle: 'Ngày xưa thiếu sữa, có người đánh bông thứ khác thả lên ly đắng.',
    tale: 'Thiếu sữa mà ra kiệt tác.',
  },
  {
    name: 'Chạy Hạn Chót',
    needs: ['ca-phe', 'sa-te', 'ot'],
    times: 3.4,
    riddle: 'Ba giờ sáng, chín giờ nộp. Đắng một, cay hai.',
    tale: 'Nộp xong lúc tám giờ năm chín.',
  },
  {
    name: 'Bánh Pía Sóc Trăng',
    needs: ['sau-rieng', 'trung-muoi'],
    times: 2.4,
    riddle: 'Miền Tây có cái bánh nhiều lớp, ruột thơm nức với mặt trời ở giữa.',
    tale: 'Cả xe đò biết bạn mua quà gì.',
  },
  {
    name: 'Hàng Xóm Dọn Nhà',
    needs: ['sau-rieng', 'ca-moi', 'pho-mai'],
    times: 3.8,
    riddle: 'Ba thứ nặng mùi nhất xóm hợp lại thành một lời cảnh cáo.',
    tale: 'Giá thuê nhà quanh tiệm giảm bốn mươi phần trăm.',
  },
  {
    name: 'Đám Cưới Miền Tây',
    needs: ['heo-quay', 'cha-lua', 'tom', 'bo-kho'],
    times: 4.6,
    riddle: 'Bốn món mặn trên bàn tròn mười người, dàn loa mở hết cỡ.',
    tale: 'Dô dô rồi mới được cắn.',
  },
  {
    name: 'Thập Cẩm Huyền Thoại',
    needs: ['bo', 'pate', 'cha-lua', 'thit-nguoi', 'do-chua'],
    times: 5,
    riddle: 'Năm nhân của chiếc xe đầu tiên. Thứ gì cũng có, thứ gì cũng vừa.',
    tale: 'Từ điển Oxford phải thêm một từ vì ổ này.',
  },
  {
    name: 'Buffet Trên Quỹ Đạo',
    needs: ['kem', 'heo-quay', 'rong-bien', 'sa-te', 'sau-rieng'],
    times: 7,
    riddle: 'Lạnh, giòn, mặn, cay, thơm nức. Chỉ người từng bay mới nghĩ ra.',
    tale: 'Trạm vũ trụ đặt hàng, ship mất ba ngày.',
  },
] as const satisfies readonly Combo[];

interface Place {
  name: string;
  /** Said when the shop opens. */
  hello: string;
  /** Fillings of this tag sell for more here, each time. */
  loves: readonly Tag[];
  hates: readonly Tag[];
  /** Only sandwiches with no meat sell at full price. */
  chay?: true;
  /** Every different tag counts: the people here want to try all. */
  mixed?: true;
  /** One plain sandwich, seconds to make a round, and what the first counter costs. */
  price: number;
  time: number;
  cost: number;
  rise: number;
}

export const PLACES = [
  {
    name: 'Đầu hẻm',
    hello: 'Xe đẩy cũ của má, bánh xe hơi vẹo.',
    loves: [],
    hates: [],
    price: 4,
    time: 3,
    cost: 30,
    rise: 1.15,
  },
  {
    name: 'Cổng trường',
    hello: 'Trống tan trường là chạy không kịp thở.',
    loves: ['ngot'],
    hates: ['cay'],
    price: 60,
    time: 4,
    cost: 30000,
    rise: 1.15,
  },
  {
    name: 'Bến xe miền Tây',
    hello: 'Khách đi xa, bụng phải no.',
    loves: ['thit'],
    hates: ['ngot'],
    price: 700,
    time: 5,
    cost: 1e7,
    rise: 1.155,
  },
  {
    name: 'Cổng chùa',
    hello: 'Bán chay, nói khẽ, cười hiền.',
    loves: ['rau'],
    hates: [],
    chay: true,
    price: 8000,
    time: 5,
    cost: 1.2e9,
    rise: 1.16,
  },
  {
    name: 'Biển Nha Trang',
    hello: 'Coi chừng hải âu giựt bánh.',
    loves: ['bien'],
    hates: ['ngot'],
    price: 1.1e5,
    time: 6,
    cost: 1.5e11,
    rise: 1.165,
  },
  {
    name: 'Phố cổ Hội An',
    hello: 'Đèn lồng lên, hàng người dài ra.',
    loves: ['cay'],
    hates: [],
    price: 1.3e6,
    time: 6,
    cost: 6e13,
    rise: 1.17,
  },
  {
    name: 'Dốc Đà Lạt',
    hello: 'Lạnh vầy ai cũng thèm béo.',
    loves: ['beo'],
    hates: ['rau'],
    price: 1.8e7,
    time: 7,
    cost: 6e16,
    rise: 1.175,
  },
  {
    name: 'Paris',
    hello: 'Bonjour, ổ này là của bên tôi đem qua nè.',
    loves: ['gion'],
    hates: ['cay'],
    price: 2e8,
    time: 7,
    cost: 6e19,
    rise: 1.18,
  },
  {
    name: 'Tokyo',
    hello: 'Xếp hàng thẳng tắp, không ai chen.',
    loves: ['bien', 'ngot'],
    hates: ['cay'],
    price: 3e9,
    time: 8,
    cost: 1.2e23,
    rise: 1.185,
  },
  {
    name: 'Mặt Trăng',
    hello: 'Kẹp xong nhớ giữ, buông tay là nó bay.',
    loves: [],
    hates: [],
    mixed: true,
    price: 4e10,
    time: 8,
    cost: 2e26,
    rise: 1.19,
  },
] as const satisfies readonly Place[];

/** What each heart of a regular gives, for good. */
export type Gift =
  | 'gia'
  | 'nhanh'
  | 'tay'
  | 'quay'
  | 'vang'
  | 'loa'
  | 'quen'
  | 'mon'
  | 'dau'
  | 'nhan';

export const GIFTS: Record<Gift, { each: number; text: string }> = {
  gia: { each: 0.05, text: 'giá bán' },
  nhanh: { each: 0.03, text: 'tốc độ làm' },
  tay: { each: 0.2, text: 'sức mỗi cú chạm' },
  quay: { each: 0.02, text: 'giảm giá mở quầy' },
  vang: { each: 0.03, text: 'tiền lúc vắng nhà' },
  loa: { each: 0.08, text: 'thời gian giờ cao điểm' },
  quen: { each: 0.05, text: 'khách quen ghé thường hơn' },
  mon: { each: 0.004, text: 'mỗi món bí mật đã tìm ra' },
  dau: { each: 0.03, text: 'dấu son khi nhượng quyền' },
  nhan: { each: 0.03, text: 'giảm giá nhân mới' },
};

/** One thing a regular asks of a sandwich. */
export type Wish =
  | { k: 'tag'; tag: Tag; n: number }
  | { k: 'no'; tag: Tag }
  | { k: 'has'; fill: FillId }
  | { k: 'not'; fill: FillId }
  | { k: 'count'; n: number }
  | { k: 'full' }
  | { k: 'chay' }
  | { k: 'combo'; combo: number }
  | { k: 'new' };

interface Regular {
  name: string;
  /** Comes once this many places are open. */
  from: number;
  gift: Gift;
  /** Seconds they wait. */
  waits: number;
  /** What they always ask, and what they ask one or two of. */
  always: readonly Wish[];
  likes: readonly Wish[];
  /** Said on coming, on being served right, and wrong. */
  asks: readonly string[];
  yums: readonly string[];
  nahs: readonly string[];
  /** Their story, told at 1, 3, 6 and 10 hearts. */
  story: readonly [string, string, string, string];
}

export const STORY_AT = [1, 3, 6, 10] as const;
export const HEARTS = 10;

export const REGULARS = {
  'ba-tu': {
    name: 'Bà Tư vé số',
    from: 1,
    gift: 'gia',
    waits: 120,
    always: [{ k: 'no', tag: 'gion' }],
    likes: [
      { k: 'no', tag: 'cay' },
      { k: 'tag', tag: 'beo', n: 1 },
      { k: 'tag', tag: 'beo', n: 2 },
      { k: 'tag', tag: 'thit', n: 1 },
    ],
    asks: [
      'Răng ngoại còn có bốn cái, làm mềm mềm nghen con.',
      'Bán hết xấp vé rồi mới dám ăn sáng.',
    ],
    yums: ['Mềm như ngày xưa. Cho con tờ vé, chiều dò.', 'Ngoại mà trúng, ngoại mua cái xe này.'],
    nahs: ['Trời ơi, gãy cái răng thứ năm.', 'Để ngoại đem về cho thằng cháu.'],
    story: [
      'Bà Tư bán vé số từ hồi hẻm này còn là ruộng.',
      'Bà giữ lại mỗi ngày một tờ, chưa trúng lần nào, chưa buồn lần nào.',
      'Hóa ra chiếc xe đẩy này ngày xưa bà bán lại cho má bạn.',
      'Bà trúng giải tám. Bà đãi cả hẻm bánh mì, trả đủ tiền.',
    ],
  },
  'be-na': {
    name: 'Bé Na',
    from: 1,
    gift: 'nhan',
    waits: 100,
    always: [{ k: 'no', tag: 'rau' }],
    likes: [
      { k: 'tag', tag: 'ngot', n: 1 },
      { k: 'tag', tag: 'ngot', n: 2 },
      { k: 'no', tag: 'cay' },
      { k: 'has', fill: 'trung' },
    ],
    asks: ['Con có năm ngàn với một viên bi.', 'Đừng bỏ cái gì màu xanh nha!'],
    yums: ['Ngon gấp một trăm lần cơm!', 'Con cho cô chú viên bi nè.'],
    nahs: ['Có cọng xanh kìa! Con thấy rồi!', 'Hông ăn đâu.'],
    story: [
      'Bé Na học lớp hai, giỏi toán, dở ăn rau.',
      'Bé vẽ chiếc xe bánh mì trong bài "Nơi em yêu nhất". Được chín điểm.',
      'Bé lén ăn thử dưa leo. Bé nói: cũng được, đừng nói mẹ.',
      'Bé tuyên bố lớn lên sẽ mở tiệm cạnh tranh.',
    ],
  },
  'chu-ba': {
    name: 'Chú Ba xe ôm',
    from: 1,
    gift: 'nhanh',
    waits: 120,
    always: [],
    likes: [
      { k: 'full' },
      { k: 'tag', tag: 'thit', n: 2 },
      { k: 'tag', tag: 'thit', n: 1 },
      { k: 'tag', tag: 'cay', n: 1 },
    ],
    asks: ['Chạy từ bốn giờ sáng, bụng nó biểu tình.', 'Kẹp cho đầy, chú trả thêm.'],
    yums: ['Vầy mới là ăn! Lên xe chú chở một vòng.', 'No tới chiều luôn.'],
    nahs: ['Nhiêu đây dính kẽ răng thôi con.', 'Chú tưởng con thương chú.'],
    story: [
      'Chú Ba thuộc hết hẻm Sài Gòn, trừ hẻm nhà vợ.',
      'Chú không xài app. App xài chú: nó hỏi đường chú hoài.',
      'Có lần chú chở một cô dâu trễ giờ, kịp, được mời ngồi bàn họ hàng.',
      'Chú sơn lên yên xe dòng chữ: "Xe đưa bánh chính thức".',
    ],
  },
  ship: {
    name: 'Tín giao hàng',
    from: 2,
    gift: 'tay',
    waits: 45,
    always: [],
    likes: [
      { k: 'count', n: 1 },
      { k: 'count', n: 2 },
      { k: 'count', n: 3 },
      { k: 'tag', tag: 'gion', n: 1 },
      { k: 'no', tag: 'beo' },
    ],
    asks: ['Lẹ lẹ giùm, đơn này còn sáu phút!', 'Em đang đậu xe dưới lòng đường á!'],
    yums: ['Nhanh hơn app của em luôn!', 'Năm sao, thêm một sao nữa cho đủ sáu.'],
    nahs: ['Trễ rồi, khách hủy đơn em rồi.', 'Thôi em ăn đỡ, chạy đây.'],
    story: [
      'Tín giao đồ ăn cho cả quận mà toàn quên ăn.',
      'Kỷ lục của Tín: 41 đơn một ngày, một lần té, không đổ ly nào.',
      'Tín để dành mua chiếc máy ảnh, chụp khách nhận hàng cười.',
      'Triển lãm ảnh đầu tiên của Tín treo ngay sau xe bánh mì.',
    ],
  },
  han: {
    name: 'Chị Hân phòng gym',
    from: 2,
    gift: 'quay',
    waits: 100,
    always: [{ k: 'no', tag: 'ngot' }],
    likes: [
      { k: 'no', tag: 'beo' },
      { k: 'tag', tag: 'thit', n: 2 },
      { k: 'tag', tag: 'rau', n: 1 },
      { k: 'tag', tag: 'bien', n: 1 },
    ],
    asks: ['Tám mươi gam đạm, không đường, cảm ơn.', 'Hôm nay là ngày tập chân. Đừng hỏi.'],
    yums: ['Bắp tay cảm ơn em.', 'Chuẩn chỉ số luôn!'],
    nahs: ['Cái này phải chạy bộ bốn mươi phút đó em.', 'Chị ăn bằng mắt thôi vậy.'],
    story: [
      'Chị Hân đẩy được một trăm ký, và đẩy được cả xe bánh mì khi trời mưa.',
      'Chị cân từng lát dưa leo. Chiếc cân có tên là Sự Thật.',
      'Mỗi năm chị cho phép mình một ngày ăn thả ga. Lịch đếm ngược dán ở tủ lạnh.',
      'Ngày đó tới. Chị ăn mười một ổ. Không ai dám nói gì.',
    ],
  },
  dieu: {
    name: 'Cô Diệu',
    from: 3,
    gift: 'vang',
    waits: 130,
    always: [{ k: 'chay' }],
    likes: [
      { k: 'tag', tag: 'rau', n: 1 },
      { k: 'tag', tag: 'rau', n: 2 },
      { k: 'no', tag: 'cay' },
      { k: 'tag', tag: 'gion', n: 1 },
      { k: 'full' },
    ],
    asks: ['Hôm nay rằm, cho cô ổ chay nghen.', 'Chậm thôi con, có gì đâu mà vội.'],
    yums: ['Con làm có tâm. Tâm ăn được luôn.', 'Lòng nhẹ mà bụng no.'],
    nahs: ['Miếng này nó từng biết chạy, con à.', 'Cô để dành cho con mèo.'],
    story: [
      'Cô Diệu ăn chay hai ngày một tháng, rồi bốn, rồi quên đếm.',
      'Cô nuôi mười hai chậu lan và nhớ sinh nhật từng chậu.',
      'Hồi trẻ cô là vận động viên đua xe đạp. Cô vẫn đạp lên chùa, ba trăm bậc.',
      'Cô tặng tiệm một chậu lan. Tên nó là Bánh Mì.',
    ],
  },
  kevin: {
    name: 'Kevin ba lô',
    from: 3,
    gift: 'loa',
    waits: 110,
    always: [],
    likes: [
      { k: 'combo', combo: 0 },
      { k: 'tag', tag: 'cay', n: 1 },
      { k: 'tag', tag: 'cay', n: 2 },
      { k: 'full' },
    ],
    asks: ['Xin chào! Tôi đọc blog, blog nói phải ăn món này.', 'Cay? Tôi không sợ cay. (Sợ.)'],
    yums: ['Trời đất quỷ thần ơi! Tôi học câu này hôm qua.', 'Tôi hủy vé về nước!'],
    nahs: ['Hmm. Blog không nói vậy.', 'Ngon! (Anh ấy là người lịch sự.)'],
    story: [
      'Kevin tới chơi ba ngày. Đó là chuyện của bốn năm trước.',
      'Kevin biết mặc cả bằng tiếng Việt, và luôn trả cao hơn giá ban đầu.',
      'Kevin gọi điện cho mẹ ở Ohio, nói sẽ về. Mẹ anh hỏi: về đâu?',
      'Kevin mở khóa dạy qua đường cho khách Tây. Kín lớp tới tháng tám.',
    ],
  },
  'ong-sau': {
    name: 'Ông Sáu thuyền chài',
    from: 5,
    gift: 'dau',
    waits: 120,
    always: [{ k: 'tag', tag: 'bien', n: 1 }],
    likes: [
      { k: 'tag', tag: 'cay', n: 1 },
      { k: 'tag', tag: 'rau', n: 1 },
      { k: 'tag', tag: 'bien', n: 2 },
      { k: 'no', tag: 'ngot' },
    ],
    asks: ['Biển động, bữa nay ở bờ ăn cho đã.', 'Có gì từ biển lên không bây?'],
    yums: ['Mặn mà! Như vợ tao hồi trẻ.', 'Tao đổi mày con cá mú.'],
    nahs: ['Cái này sống trên cạn mà.', 'Thôi, để dụ cá.'],
    story: [
      'Ông Sáu đi biển năm mươi năm, say sóng đúng một lần, trên tàu lượn.',
      'Ông đặt tên thuyền là "Về Sớm". Bà Sáu đặt tên đó.',
      'Ông kể con cá lớn nhất đời ông dài hai mét. Tuần sau nó dài ba mét.',
      'Con cá ba mét có thật. Ảnh treo ở tiệm, ông Sáu cười thua con cá.',
    ],
  },
  vu: {
    name: 'Nghệ sĩ Vũ',
    from: 4,
    gift: 'mon',
    waits: 120,
    always: [{ k: 'new' }],
    likes: [
      { k: 'tag', tag: 'ngot', n: 1 },
      { k: 'tag', tag: 'gion', n: 1 },
      { k: 'tag', tag: 'cay', n: 1 },
      { k: 'full' },
      { k: 'no', tag: 'thit' },
    ],
    asks: ['Đừng cho tôi thứ ai đó đã từng ăn.', 'Tôi cần một ổ có tính đối thoại.'],
    yums: ['Ổ bánh này buồn một cách rực rỡ.', 'Tôi vừa nghe thấy màu cam.'],
    nahs: ['Sáo mòn.', 'Tôi đã ăn ổ này ở một kiếp khác.'],
    story: [
      'Vũ vẽ một bức tranh trắng tinh tên là "Đói".',
      'Bức "Đói" bán được. Vũ mua sáu mươi ổ, treo lên tường, kiến tới dự khai mạc.',
      'Mẹ Vũ hỏi con làm nghề gì. Vũ nói: con đang hỏi câu đó.',
      'Vũ vẽ biển hiệu mới cho tiệm. Đẹp, dễ hiểu, có con mèo. Vũ khóc.',
    ],
  },
  muop: {
    name: 'Mèo Mướp',
    from: 5,
    gift: 'quen',
    waits: 80,
    always: [{ k: 'no', tag: 'rau' }],
    likes: [
      { k: 'tag', tag: 'bien', n: 1 },
      { k: 'tag', tag: 'bien', n: 2 },
      { k: 'no', tag: 'cay' },
      { k: 'tag', tag: 'beo', n: 1 },
    ],
    asks: ['Meo.', 'Meo? (Nó đẩy một đồng xu bằng chân.)'],
    yums: ['Grừ grừ grừ.', 'Mrao! (Nó để lại một con gián. Quà.)'],
    nahs: ['(Nó nhìn bạn. Nhìn ổ bánh. Nhìn bạn.)', '(Nó gạt ổ bánh xuống đất.)'],
    story: [
      'Mèo Mướp không của ai. Theo Mướp, cả hẻm là của Mướp.',
      'Mướp có năm cái tên ở năm nhà và ăn đủ năm bữa sáng.',
      'Mướp nằm ngủ trên thùng bánh nóng. Doanh thu tăng vì ai cũng dừng lại chụp hình.',
      'Mướp dẫn về ba mèo con. Chúng tên Bơ, Pa Tê và Chà Bông.',
    ],
  },
} as const satisfies Record<string, Regular>;
export type RegularId = keyof typeof REGULARS;
export const REGULAR_IDS = Object.keys(REGULARS) as RegularId[];

interface Tool {
  name: string;
  text: string;
  cost: number;
  rise: number;
  max: number;
}

export const UPGRADES = {
  o: { name: 'Ổ dài hơn', text: 'Kẹp thêm một nhân', cost: 900, rise: 8000, max: 3 },
  dao: { name: 'Dao bén', text: 'Mỗi cú chạm mạnh gấp rưỡi', cost: 60, rise: 12, max: 12 },
  than: { name: 'Than hồng', text: 'Làm nhanh hơn 15%', cost: 4000, rise: 90, max: 12 },
  bang: { name: 'Biển hiệu', text: 'Giá bán tăng 30%', cost: 15000, rise: 80, max: 12 },
  loa: { name: 'Loa rao', text: 'Xe loa ghé thường hơn', cost: 9000, rise: 800, max: 4 },
  ghe: { name: 'Ghế nhựa', text: 'Khách quen ghé thường hơn', cost: 5e4, rise: 1500, max: 4 },
} as const satisfies Record<string, Tool>;
export type UpgradeId = keyof typeof UPGRADES;
export const UPGRADE_IDS = Object.keys(UPGRADES) as UpgradeId[];

export const PERKS = {
  tieng: {
    name: 'Tiếng lành đồn xa',
    text: 'Giá bán mọi tiệm gấp đôi',
    cost: 1,
    rise: 2.8,
    max: 10,
  },
  tho: { name: 'Thợ ruột', text: 'Thêm một tiệm mở ra là có đủ thợ', cost: 1, rise: 2, max: 10 },
  nhan: { name: 'Tủ nhân gia truyền', text: 'Giữ lại 4 nhân đầu tiên', cost: 2, rise: 1.8, max: 7 },
  von: { name: 'Vốn mồi', text: 'Bắt đầu với nhiều tiền hơn 10 lần', cost: 2, rise: 3, max: 6 },
  tu: { name: 'Quản lý', text: 'Tự mở thêm quầy và thuê thợ', cost: 3, rise: 1, max: 1 },
  bep: { name: 'Bếp trưởng', text: 'Tự chọn món bán chạy nhất đã biết', cost: 4, rise: 1, max: 1 },
  lo: { name: 'Lò điện', text: 'Mọi tiệm làm nhanh gấp rưỡi', cost: 3, rise: 2.6, max: 6 },
  dem: { name: 'Bán đêm', text: 'Vắng nhà kiếm thêm 15%, thêm 4 giờ', cost: 2, rise: 1.8, max: 5 },
  dai: { name: 'Ổ khổng lồ', text: 'Kẹp thêm một nhân', cost: 15, rise: 12, max: 2 },
} as const satisfies Record<string, Tool>;
export type PerkId = keyof typeof PERKS;
export const PERK_IDS = Object.keys(PERKS) as PerkId[];

interface Goal {
  text: string;
  /** What is counted, and how much of it is asked. */
  count: string;
  need: number;
}

/** One after the other; each pays some time's takings. */
export const GOALS = [
  { text: 'Chạm vào xe để bán ổ đầu tiên', count: 'ban', need: 1 },
  { text: 'Bán 12 ổ', count: 'ban', need: 12 },
  { text: 'Mua pa tê', count: 'nhan', need: 3 },
  { text: 'Kẹp thử để tìm một món bí mật', count: 'mon', need: 1 },
  { text: 'Thuê người thợ đầu tiên', count: 'tho', need: 1 },
  { text: 'Làm đúng ý một khách quen', count: 'tim', need: 1 },
  { text: 'Thuê đủ thợ cho một tiệm', count: 'du-tho', need: 1 },
  { text: 'Đón xe loa rao', count: 'loa', need: 1 },
  { text: 'Mở tiệm thứ hai', count: 'tiem', need: 2 },
  { text: 'Tìm ra 4 món bí mật', count: 'mon', need: 4 },
  { text: 'Lắp dây chuyền', count: 'chuyen', need: 1 },
  { text: 'Được khách tặng 8 trái tim', count: 'tim', need: 8 },
  { text: 'Mở 3 tiệm', count: 'tiem', need: 3 },
  { text: 'Tìm ra 8 món bí mật', count: 'mon', need: 8 },
  { text: 'Mở 4 tiệm', count: 'tiem', need: 4 },
  { text: 'Kẹp một ổ có hai món bí mật', count: 'chong', need: 2 },
  { text: 'Được khách tặng 20 trái tim', count: 'tim', need: 20 },
  { text: 'Nhượng quyền lần đầu', count: 'nhuong', need: 1 },
  { text: 'Tìm ra 14 món bí mật', count: 'mon', need: 14 },
  { text: 'Mở 6 tiệm', count: 'tiem', need: 6 },
  { text: 'Kẹp một ổ có ba món bí mật', count: 'chong', need: 3 },
  { text: 'Tìm ra 22 món bí mật', count: 'mon', need: 22 },
  { text: 'Mở tiệm ở Paris', count: 'tiem', need: 8 },
  { text: 'Được khách tặng 60 trái tim', count: 'tim', need: 60 },
  { text: 'Tìm ra 30 món bí mật', count: 'mon', need: 30 },
  { text: 'Bán bánh mì trên Mặt Trăng', count: 'tiem', need: 10 },
  { text: 'Tìm ra hết món bí mật', count: 'mon', need: COMBOS.length },
] as const satisfies readonly Goal[];
