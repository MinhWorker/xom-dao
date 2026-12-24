/** What each picture is called, the riddle that stands for it until then, and what is said of it after. */
export interface Words {
  name: string;
  riddle: string;
  line: string;
}

const w = (name: string, riddle: string, line: string): Words => ({ name, riddle, line });

export const WORDS: Record<string, Words> = {
  ca: w(
    'Cá chép',
    'Không chân mà lội khắp ao, vẩy vàng một bộ, năm nào cũng thi.',
    'Khế với quạt thôi mà bơi như thật.',
  ),
  'long-den': w(
    'Đèn ông sao',
    'Năm cánh mà chẳng biết bay, rằm tháng Tám đến trên tay trẻ cười.',
    'Rước đèn đi khắp xóm nào!',
  ),
  tho: w(
    'Thỏ ngọc',
    'Tai dài nghe tận cung trăng, giã thuốc cả năm vẫn chẳng thấy bán.',
    'Đôi dép ai để quên thành đôi tai.',
  ),
  vit: w(
    'Con vịt',
    'Đi thì lạch bạch hai hàng, xuống ao một cái lại sang như thuyền.',
    'Cái muôi biết kêu cạp cạp.',
  ),
  thuyen: w(
    'Thuyền buồm',
    'Bụng to chở gió đi chơi, không ăn mà cứ no hơi cả ngày.',
    'Bát cơm ra khơi, quạt làm buồm.',
  ),
  'oc-sen': w(
    'Ốc sên',
    'Đi đâu cũng cõng cả nhà, sáng ra khỏi ngõ, chiều tà mới tới sân.',
    'Tới nơi thì tiệc tan rồi.',
  ),
  meo: w(
    'Con mèo',
    'Ban ngày ngủ kỹ như ông, đêm về hai ngọn đèn lồng đi rong.',
    'Cờ lê mọc tai, liềm mọc đuôi.',
  ),
  cua: w(
    'Con cua',
    'Hai càng tám cẳng nghênh ngang, cả đời chẳng chịu đi đàng thẳng ra.',
    'Kẹp ai người nấy la.',
  ),

  rua: w(
    'Cụ rùa',
    'Trên mai dưới yếm vuông vuông, thua ai chứ thỏ thì thường thắng ngay.',
    'Úp cái bát lên ghế, thế là thọ nghìn năm.',
  ),
  chuot: w(
    'Con chuột',
    'Nhỏ người mà to cái lo, đêm nghe tiếng bước là co cẳng liền.',
    'Củ hành này hết cay, chỉ thích phô mai.',
  ),
  trau: w(
    'Con trâu',
    'Đầu đội hai mảnh trăng cong, cả đời làm bạn với đồng với ta.',
    'Sừng chuối, mặt lá trầu.',
  ),
  voi: w(
    'Con voi',
    'Bốn cột đình, một vòi rồng, uống trà thì ít, tắm sông thì nhiều.',
    'Ấm trà rót nước bằng vòi thật.',
  ),
  buom: w(
    'Con bướm',
    'Hôm qua còn mặc áo sâu, sáng nay thay lụa, đậu đầu cành hoa.',
    'Bốn lá trầu bay mất rồi.',
  ),
  co: w(
    'Con cò',
    'Một chân đứng ngủ bờ ao, bụng thì đói meo, cổ cao hơn người.',
    'Con cò mà đi ăn đêm…',
  ),
  sen: w(
    'Hoa sen',
    'Ngủ bùn mà dậy thì thơm, sáng ra xoè váy, tối ôm nhuỵ vàng.',
    'Ba củ hành, một mùi sen.',
  ),
  coc: w(
    'Cóc kiện trời',
    'Bé người mà cậu ông trời, nghiến răng mấy cái là trời đổ mưa.',
    'Con cóc là cậu ông Trời.',
  ),

  'cay-da': w(
    'Cây đa của Cuội',
    'Rễ thì dưới đất rõ ràng, mà sao có gốc mọc sang cung trăng?',
    'Ai tưới nước rác thì chịu nhé, Cuội ơi.',
  ),
  cong: w(
    'Con công',
    'Nghèo mà có quạt trăm hoa, hễ ai nhìn tới là xoà ra khoe.',
    'Tập tầm vông, con công hay múa.',
  ),
  chuon: w(
    'Chuồn chuồn',
    'Báo mưa báo nắng không công, bốn cánh mỏng dính, mắt trông tứ bề.',
    'Hai đôi dép, một chiếc đũa, cất cánh.',
  ),
  lon: w(
    'Lợn đất',
    'Ăn tiền mà chẳng ăn cơm, cả năm béo tốt, Tết đơm là vỡ bụng.',
    'Leng keng, thêm một đồng nữa.',
  ),
  tom: w(
    'Con tôm',
    'Lưng cong mà chẳng phải già, râu dài mà chẳng là ông bao giờ.',
    'Quả chuối này biết búng.',
  ),
  bom: w(
    'Thằng Bờm',
    'Có cái quạt mo quý ghê, phú ông gạ đổi chẳng nghe câu nào.',
    'Ba bò chín trâu không bằng nắm xôi.',
  ),
  ngua: w(
    'Con ngựa',
    'Bốn chân gõ nhịp đường xa, đứng thì cũng ngủ, chạy là như bay.',
    'Nhong nhong nhong, ngựa ông đã về.',
  ),
  'ca-sau': w(
    'Cá sấu',
    'Khúc gỗ trôi giữa dòng sông, gỗ sao lại có hai hàng răng cưa?',
    'Hai cái lược chải lông vịt.',
  ),

  'doi-chuot': w(
    'Đám cưới chuột',
    'Đi thành đôi, chạy thành đôi, trống kèn rộn rã, mèo thời đứng xem.',
    'Một củ hành, hai ngọn đèn, thành cô dâu chú rể.',
  ),
  'choi-trau': w(
    'Chọi trâu',
    'Hai đầu bốn mảnh trăng cong, gặp nhau chẳng nói, chỉ mong húc liền.',
    'Đưa gần đèn thì xa nhau, xa đèn thì húc nhau.',
  ),
  cu: w(
    'Con cú',
    'Ngày nhắm tối mở tròn xoe, cả xóm đi ngủ thì nghe gọi hoài.',
    'Hai mắt là của hai ngọn đèn.',
  ),
  'xe-do': w(
    'Xe đò',
    'Nhà ai có bánh biết đi, mười người chật kín, còn mời thêm ba.',
    'Bánh chưng lăn bánh, còn một chỗ nè!',
  ),
  doi: w(
    'Con dơi',
    'Có cánh mà chẳng phải chim, ngủ thì chổng ngược, đêm tìm muỗi ăn.',
    'Dơi vào nhà là phúc vào nhà.',
  ),
  'tam-cam': w(
    'Tấm và Cám',
    'Hai cô một nón lá che, cô bắt được tép, cô đè lấy luôn.',
    'Chị Tấm ơi chị Tấm…',
  ),
  'xe-dap': w(
    'Xe đạp',
    'Hai vòng tròn, một khung xương, không ăn không uống, đi đường vẫn nhanh.',
    'Một chiếc vòng tay, hai bánh xe.',
  ),
  'cong-lang': w(
    'Cổng làng',
    'Đứng hoài chẳng mỏi hai chân, ai đi cũng tiễn, ai gần cũng thưa.',
    'Hai chai nước mắm đứng gác.',
  ),

  tao: w(
    'Ông Táo chầu trời',
    'Hăm ba cưỡi cá đi xa, mũ áo thì đủ, quần nhà để quên.',
    'Bẩm Ngọc Hoàng, xóm con ngoan lắm ạ.',
  ),
  hang: w(
    'Chị Hằng',
    'Nhà ở tít tận trên cao, mỗi năm một bữa phá cỗ thì mới trông.',
    'Quả chuối khuyết, thỏ ngồi giã thuốc.',
  ),
  gong: w(
    'Cô Tấm gánh thị',
    'Hai đầu hai mẹt nặng ghê, ở giữa có nón đi về chợ quê.',
    'Thị ơi thị rụng bị bà.',
  ),
  'rua-guom': w(
    'Rùa vàng đòi gươm',
    'Cho vay một món oai hùng, xong giặc là nổi giữa hồ đòi ngay.',
    'Hồ Tả Vọng thành hồ Hoàn Kiếm.',
  ),
  teu: w(
    'Chú Tễu',
    'Bụng phệ, tóc trái đào hai, chưa ra tới cửa đã cười hề hề.',
    'Bà con ơi! Tễu tôi ra đây!',
  ),
  giong: w(
    'Thánh Gióng',
    'Lên ba chưa nói chưa cười, ăn xong mấy nong cà thì đánh giặc ngay.',
    'Roi sắt gãy thì nhổ tre.',
  ),
  lac: w(
    'Chim Lạc',
    'Bay từ mặt trống đồng xưa, mỏ dài ngậm nắng ngậm mưa đến giờ.',
    'Hai nghìn năm vẫn chưa đáp xuống.',
  ),
  rong: w(
    'Rồng',
    'Mình rắn, vuốt ưng, bờm sư, cả nhà mình gọi bằng cụ tổ tiên.',
    'Tám món đồ bếp, một con rồng.',
  ),
};

/** What is new in a level, until the first move. */
export const TIPS: Record<string, string> = {
  ca: 'Kéo cái bóng vào nét phấn, rồi vuốt vòng Xoay',
  'long-den': 'Kéo món đồ hay kéo bóng của nó đều được',
  rua: 'Vòng Lật cho đèn chiếu mặt khác của món đồ',
  'cay-da': 'Đưa gần đèn thì bóng to ra',
  'doi-chuot': 'Hai ngọn đèn: mỗi món đổ hai bóng',
  'choi-trau': 'Càng gần đèn, hai bóng càng xa nhau',
};

export const CHEERS = ['Giống ghê!', 'Bóng sống dậy rồi!', 'Khéo tay quá!', 'Cả xóm vỗ tay!'];
