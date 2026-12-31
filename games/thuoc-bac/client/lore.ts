/** What ông lang knows of each thing on the shelf, each base and each fire: a taste, and how it likes to be used. */
import type { Base } from '../server/game/model.js';

export interface Lore {
  taste: string;
  text: string;
}
const l = (taste: string, text: string): Lore => ({ taste, text });

/** By the id of an ingredient or of a finished good with a drawer. */
export const LORE: Readonly<Record<string, Lore>> = {
  gung: l('Cay, ấm', 'Hợp mọi vị ngọt. Pha trà, sên khô, ngâm mật, hay sấy thật lâu để dành.'),
  que: l('Cay ngọt, nóng', 'Vỏ cây cứng, thơm gắt. Hơ khô một chốc cho giòn rồi mới tán được.'),
  'cam-thao': l('Ngọt, bình', 'Rễ hiền, đi chung thang nào cũng hợp. Tẩm mật sao lên càng quý.'),
  'tao-do': l('Ngọt, ấm', 'Quả to, ngọt sẵn. Hay đi với kỷ tử, với gừng, và các món hầm, chưng.'),
  'ky-tu': l('Ngọt, bình', 'Quả đỏ li ti, bạn của hoa cúc. Ngâm rượu lâu thì rượu đỏ au.'),
  cuc: l('Ngọt đắng, mát', 'Cánh mỏng, chỉ ưa nước và lửa nhỏ. Đun lâu là đắng.'),
  nep: l('Ngọt, ấm', 'Ninh nhỏ lửa thì loãng, hấp lửa to thì dẻo, rang khô thì thơm.'),
  duong: l('Ngọt, bình', 'Làm ngọt trà, chè, mứt. Đun khô một mình thì mau chảy, mau cháy.'),
  'dau-xanh': l('Ngọt, mát', 'Ninh lâu với đường thì bở, rang khô thì xay được thành bột.'),
  sen: l('Ngọt chát, bình', 'Hạt bùi, ăn dễ ngủ. Ninh nhỏ lửa thật lâu mới mềm mà không vỡ.'),
  quyt: l('Chua ngọt, ấm', 'Quả chưng với thứ ngọt thì dịu họng. Vỏ sấy càng lâu càng quý.'),
  'mat-ong': l('Ngọt, bình', 'Ngâm, tẩm hay vo viên đều được. Kỵ lửa to.'),
  sam: l('Ngọt hơi đắng, ấm', 'Hấp kỹ thì hóa đỏ, ngâm rượu thì bền, vài lát pha mật là đủ chén.'),
  ga: l('Ngọt, ấm', 'Xào thì cần lửa to và vị cay. Hầm với thuốc thì nhỏ lửa, thật lâu.'),
  ngai: l('Đắng cay, ấm', 'Lá đăng đắng, hợp trứng và gà. Để khô cả tháng thì mềm như bông.'),
  trung: l('Ngọt, bình', 'Chín rất mau, dù rán hay thả vào nồi đang nóng.'),
  'dau-den': l(
    'Ngọt, bình',
    'Ninh lâu thành chè, rang khô thì thơm. Nước đen nhuộm được cả củ rễ.',
  ),
  'sinh-dia': l('Đắng ngọt, lạnh', 'Củ còn sống. Nấu với rượu nhỏ lửa, thật lâu, mới hết lạnh.'),
  nhan: l('Ngọt, ấm', 'Cùi dày bọc được hạt sen. Sấy khô thật lâu thì dẻo và ngọt đậm.'),
  'bac-ha': l('Cay, mát', 'Mùi mau bay, sợ lửa lớn. Ngâm dầu cả tháng thì giữ được cái the.'),
  'ha-thu-o': l(
    'Chát đắng, ấm',
    'Củ đỏ, chát. Nấu thật lâu chung với một thứ hạt đen mới dùng được.',
  ),
  'duong-quy': l('Cay ngọt, ấm', 'Rễ thơm nồng. Tẩm rượu, sao qua một chốc thì càng thơm xa.'),
  'linh-chi': l('Đắng, bình', 'Nấm cứng và đắng. Sắc hay ngâm đều phải thật lâu, kèm một vị ngọt.'),
  yen: l('Ngọt, bình', 'Mỏng manh, chỉ chưng nước nhỏ lửa. Hợp đồ ngọt thanh.'),
  'dong-trung': l('Ngọt, ấm', 'Nửa sâu nửa cỏ. Hầm với gà và quả khô, hoặc vo vào viên thuốc quý.'),
  nhung: l('Ngọt mặn, nóng', 'Lộc non của hươu. Tẩm rượu, sấy nhỏ lửa rồi mới tán thành bột.'),

  'chao-nep': l('Nhạt, ấm', 'Thêm hạt bùi cho người biếng ăn, thêm trứng và vị cay cho người cảm.'),
  xoi: l('Dẻo, ấm', 'Ủ với men thì hóa rượu. Trộn dầu với bột đậu thì tơi từng hạt.'),
  'gao-rang': l(
    'Thơm, khô',
    'Giã ra nặn thành viên được. Muốn sinh men phải thêm mấy vị cay nóng.',
  ),
  'can-khuong': l('Rất cay, nóng', 'Cay hơn gừng tươi. Nhà làm men rượu lúc nào cũng có sẵn.'),
  'bot-que': l('Cay ngọt, nóng', 'Bột thơm nóng, để làm men hoặc trộn vào cao xoa bóp.'),
  'duong-thang': l('Ngọt đắng', 'Còn nóng thì kéo thành kẹo. Rưới lên thịt thì có màu cánh gián.'),
  'tro-bep': l('Nồng, khô', 'Hòa nước mà nấu nếp thì bánh trong veo.'),
  men: l('Cay, ấm', 'Rắc lên thứ nếp đã chín, đậy kín, để yên cả tháng.'),
  'com-ruou': l('Ngọt cay, nóng', 'Hâm nhỏ lửa với chút đường, chần quả trứng vào là say nhẹ.'),
  'bot-dau': l('Bùi, mát', 'Nhào dầu với đường là ra bánh. Trộn vào xôi thì xôi vàng.'),
  'che-sen': l('Ngọt, bình', 'Thêm quả trắng, thêm sợi yến, hoặc trộn thành ly chè mát nhiều thứ.'),
  'tran-bi': l('Cay đắng, ấm', 'Vỏ quýt khô, nhẹ bụng, dịu họng. Hợp gừng, hợp cả kẹo ngậm.'),
  'chich-cam-thao': l('Ngọt đậm, ấm', 'Làm dịu vị đắng, và có mặt trong các bài bổ nhiều vị.'),
  'hong-sam': l('Ngọt, ấm', 'Ngâm rượu chung với thứ quý ngang nó, hoặc sắc bài đại bổ.'),
  'ngai-nhung': l('Đắng, ấm', 'Mềm như bông. Trộn dầu the và bột nóng thì xoa được chỗ đau.'),
  'dau-den-rang': l('Thơm, bình', 'Hãm nước một chốc là có chén trà nâu.'),
  'thuc-dia': l('Ngọt, ấm', 'Đen như mực. Đi đôi với đương quy, trong nồi hầm và bài đại bổ.'),
  'long-nhan': l('Ngọt đậm, ấm', 'Bỏ vào chè mát, hầm với gà, hay vo viên cho người khó ngủ.'),
  'dau-bac-ha': l('Cay, mát', 'The cả mũi. Nấu với bột nóng và lá khô thì đặc lại thành cao.'),
  'thu-o-che': l('Ngọt, ấm', 'Đã hết chát. Ngâm rượu cả tháng với thứ quả đỏ li ti.'),
  'tuu-quy': l('Cay ngọt, ấm', 'Thơm xa. Đi đôi với củ địa đen, hoặc vo viên với nhãn khô và mật.'),
  'nhung-tan': l('Mặn ngọt, nóng', 'Ngâm rượu với sâm đỏ, hoặc để dành cho trang cuối cuốn sổ.'),
  'thap-toan': l('Đủ vị, ấm', 'Cái cốt của viên thuốc cuối cùng trong cuốn sổ.'),
};

export const BASE_LORE: Readonly<Record<Base, Lore>> = {
  kho: l('Sao, rang, sấy', 'Cho thứ cần khô, cần giòn. Tắt lửa thì để ủ, để phơi, để trộn.'),
  nuoc: l('Pha, ninh, hầm', 'Trà, chè, cháo, thang thuốc: phần lớn cuốn sổ bắt đầu từ đây.'),
  ruou: l('Ngâm, tẩm', 'Ngâm cả tháng thành rượu thuốc. Có lửa thì để tẩm rễ, tẩm củ.'),
  dau: l('Rán, trộn', 'Rán, xào, nhào bánh. Dầu còn giữ được mùi lá thơm.'),
};

export const FIRE_LORE: readonly Lore[] = [
  l('Để yên', 'Trộn qua, ủ một đêm, hay ngâm cả tháng.'),
  l('Riu riu', 'Ninh không nát, sao không cháy, pha trà không đắng.'),
  l('Sôi đều', 'Nấu chè, sắc thuốc, rang hạt.'),
  l('Sôi sùng sục', 'Hấp xôi, xào thịt. Nồi khô mà để lâu là thành tro.'),
];
