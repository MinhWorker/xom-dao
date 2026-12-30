import type { NewsEntry } from './news.js';

/**
 * Every news entry, newest first. To add one: write it on top and put its pictures (16:9 WebP) in `images/`.
 * A Game's are taken from its client by `node scripts/game-shots.mjs <id> --set news --out apps/hub/src/news/images`.
 */
export const ENTRIES: readonly NewsEntry[] = [
  {
    id: 'dan-kien-dien-mao-moi',
    kind: 'Cập nhật',
    title: 'Đàn Kiến Tha Mồi: diện mạo mới',
    date: '2026-12-30',
    gameId: 'dan-kien',
    pictures: [
      { files: ['dan-kien-san'], alt: 'Đàn kiến tha mồi trên sân gạch đầy nắng, cạnh chậu hoa' },
      { files: ['dan-kien-khach'], alt: 'Kiến tha bim bim qua phòng khách, cạnh xe đồ chơi' },
      { files: ['dan-kien-phong'], alt: 'Các phòng trong tổ kiến được dựng lại' },
    ],
    body: [
      {
        kind: 'text',
        text: 'Cả ngôi nhà, đàn kiến và mọi món mồi đều được dựng lại bằng hình 3D, có nắng qua cửa sổ và bóng đổ thật.',
      },
      {
        kind: 'points',
        items: [
          {
            head: 'Biển tên khu',
            text: 'cho thấy món đặc biệt của khu và đàn kiến còn thiếu bao nhiêu sức để khiêng nó.',
          },
          { head: 'Số trên nút tổ kiến', text: 'báo có bao nhiêu phòng đủ mồi để đào.' },
          { head: 'Hướng dẫn', text: 'chỉ từng bước cho người mới vào chơi.' },
        ],
      },
    ],
  },
  {
    id: 'thuoc-bac-keo-tha',
    kind: 'Cập nhật',
    title: 'Tiệm Thuốc Bắc: bếp cháy thật',
    date: '2026-12-30',
    gameId: 'thuoc-bac',
    pictures: [
      { files: ['thuoc-bac-keo'], alt: 'Củ sâm đang được thả vào nồi sôi trên bếp lửa to' },
    ],
    body: [
      {
        kind: 'text',
        text: 'Lửa liếm quanh nồi, nước sôi sùng sục, còn vị thuốc thì cầm lên thả vào nồi.',
      },
      {
        kind: 'points',
        items: [
          { head: 'Thanh lửa', text: 'kéo lên cho lửa lớn, kéo xuống cho riu riu.' },
          { head: 'Nhãn vị thuốc', text: 'mỗi vị kể nó hợp gì, ưa nấu kiểu nào, để đoán bài.' },
          { head: 'Có người chỉ', text: 'lần đầu vào tiệm sẽ được dẫn nấu chén trà gừng.' },
        ],
      },
    ],
  },
  {
    id: 'lo-ren',
    kind: 'Game mới',
    title: 'Lò Rèn Cuối Xóm',
    date: '2026-12-30',
    gameId: 'lo-ren',
    pictures: [
      { files: ['lo-ren-bua'], alt: 'Búa nện lên lưỡi kiếm đỏ rực trên đe' },
      { files: ['lo-ren-tran'], alt: 'Khách cầm con dao vừa rèn đánh ong bắp cày' },
      { files: ['lo-ren-ke'], alt: 'Kệ kim loại và các chỉ số của món vũ khí' },
    ],
    body: [
      {
        kind: 'text',
        text: 'Khách tới đặt vũ khí đi đánh quái. Chọn vật liệu, tự tay nấu, rèn, tôi, mài, rồi xem khách ra trận với món bạn vừa làm.',
      },
      {
        kind: 'points',
        items: [
          { head: 'Hợp kim', text: '13 công thức, tự mò ra bằng cách trộn 12 kim loại.' },
          {
            head: 'Quái mỗi con một tật',
            text: 'con giáp dày, con nhanh, con là ma, chọn sai là khách thua.',
          },
          { head: 'Ba mươi ải', text: 'từ bìa rừng tới Cửa Quỷ, rồi xuống tầng sâu không đáy.' },
        ],
      },
    ],
  },
  {
    id: 'pha-dam',
    kind: 'Game mới',
    title: 'Phá Đám Cưới Chuột',
    date: '2026-12-30',
    gameId: 'pha-dam',
    pictures: [
      { files: ['pha-dam-dong'], alt: 'Trái ớt lao vào rạp tre, chuột và mái rơi tứ tung' },
      { files: ['pha-dam-ben'], alt: 'Sầu riêng rơi xuống rạp đá bên bến sông' },
      { files: ['pha-dam-rap'], alt: 'Sầu riêng đâm vào tòa rạp đá của vua chuột' },
    ],
    body: [
      {
        kind: 'text',
        text: 'Lũ chuột trộm gạo của làng rồi dựng rạp làm đám cưới. Kéo ná, nhắm cho chuẩn, bắn trái cây cho sập hết cỗ bàn.',
      },
      {
        kind: 'points',
        items: [
          {
            head: 'Sáu loại trái',
            text: 'ớt lao vút, nhãn tách ba, chuối vòng ngược, mít nổ tung.',
          },
          { head: 'Tre, gốm, đá', text: 'mỗi thứ gãy đổ một kiểu, đè trúng chuột là xong.' },
          { head: 'Năm vùng', text: 'từ đồng lúa tới rạp cưới, bốn mươi màn.' },
        ],
      },
    ],
  },
  {
    id: 'no-than',
    kind: 'Game mới',
    title: 'Nỏ Thần',
    date: '2026-12-29',
    gameId: 'no-than',
    pictures: [
      {
        files: ['no-than-dem'],
        alt: 'Đêm trước Loa Thành, đàn quái vấp phải hào, luỹ và voi trận',
      },
      { files: ['no-than-ngay'], alt: 'Ban ngày đắp luỹ, đào hào và dựng chòi cung' },
      { files: ['no-than-trong-dong'], alt: 'Cây nâng cấp trên mặt trống đồng' },
    ],
    body: [
      {
        kind: 'text',
        text: 'Ngày đắp luỹ đào hào, đêm tự tay giương nỏ thần giữ Loa Thành trước Hồ Tinh, Ngư Tinh, Mộc Tinh và lũ quái ngày một đông.',
      },
      {
        kind: 'points',
        items: [
          {
            head: 'Nặn lại chiến trường',
            text: 'luỹ, hào, bãi chông, rãnh dầu, mỗi loại có hạn, gỡ ra trả đủ tiền.',
          },
          {
            head: 'Bốn vũ khí chính',
            text: 'nỏ, máy bắn đá, hoả hổ, trống sấm, thêm năm vũ khí phụ.',
          },
          { head: 'Trống đồng', text: '36 nâng cấp, và 13 mảnh mai rùa vàng giữ mãi mãi.' },
        ],
      },
    ],
  },
  {
    id: 'tim-cun',
    kind: 'Game mới',
    title: 'Tìm Cún Con',
    date: '2026-12-25',
    gameId: 'tim-cun',
    pictures: [
      { files: ['tim-cun-hem'], alt: 'Cô bé đẩy thùng gỗ trong hẻm, cún con ngồi đợi' },
      { files: ['tim-cun-cang'], alt: 'Thùng phuy lăn trên bến cảng đầy container' },
      { files: ['tim-cun-cho-dem'], alt: 'Chợ đêm có mấy chú cún đi lạc' },
    ],
    body: [
      {
        kind: 'text',
        text: 'Cún con đi lạc giữa đống thùng. Đẩy thùng mở lối tới chỗ cún, càng ít lần đẩy càng nhiều xương.',
      },
      {
        kind: 'points',
        items: [
          { head: 'Thùng làm cầu', text: 'đẩy xuống nước là có lối đi qua.' },
          { head: 'Thùng phuy', text: 'đẩy một cái là lăn tuốt tới khi vướng.' },
          { head: 'Năm khu', text: 'từ con hẻm nhỏ tới chợ đêm, sáu mươi màn.' },
        ],
      },
    ],
  },
  {
    id: 'thuoc-bac',
    kind: 'Game mới',
    title: 'Tiệm Thuốc Bắc',
    date: '2026-12-25',
    gameId: 'thuoc-bac',
    pictures: [
      { files: ['thuoc-bac-nau'], alt: 'Nồi gà tần trên bếp than, tủ thuốc bên cạnh' },
      { files: ['thuoc-bac-bai-moi'], alt: 'Vừa tìm ra Cháo hạt sen, hai vị mới về tiệm' },
    ],
    body: [
      {
        kind: 'text',
        text: 'Trộn vị thuốc, chọn nước, canh lửa, nhấc nồi đúng lúc. Không ai chỉ công thức, cứ thử cho tới khi đầy cuốn sổ.',
      },
      {
        kind: 'points',
        items: [
          { head: '63 bài', text: 'từ chén trà gừng tới viên Trường Sinh Đan.' },
          { head: 'Làm ra rồi dùng lại', text: 'gừng khô, men rượu, cả tro bếp đều thành vị mới.' },
          { head: 'Ông lang', text: 'nếm thử và mách nồi vừa rồi sai ở đâu.' },
        ],
      },
    ],
  },
  {
    id: 'sudoku',
    kind: 'Game mới',
    title: 'Sudoku',
    date: '2026-12-25',
    gameId: 'sudoku',
    pictures: [
      { files: ['sudoku-trang-bao'], alt: 'Trang ô số trên tờ Báo Xóm Đảo, cạnh ly cà phê sữa đá' },
      { files: ['sudoku-chong-bao'], alt: 'Chồng đề bậc Khó, chín đề đã giải' },
    ],
    body: [
      {
        kind: 'text',
        text: 'Tờ báo sáng, cây bút bi và 150 đề ô số. Đề nào cũng giải được bằng suy luận, không phải đoán mò.',
      },
      {
        kind: 'points',
        items: [
          { head: 'Năm bậc khó', text: 'từ Dễ tới Cao thủ, bậc nào cũng mở sẵn.' },
          { head: 'Ghi nháp', text: 'bằng bút chì, hoặc để game tự nháp giúp.' },
          { head: 'Gợi ý', text: 'chỉ ra ô chắc chắn và lý do, mất một sao.' },
        ],
      },
    ],
  },
  {
    id: 'son-mai',
    kind: 'Game mới',
    title: '2048 Sơn Mài',
    date: '2026-12-25',
    gameId: 'son-mai',
    pictures: [
      { files: ['son-mai-khay'], alt: 'Khay sơn mài với các ô từ 2 tới 1024 bên hồ sen' },
      { files: ['son-mai-vang-la'], alt: 'Hai ô 1024 vừa nhập thành ô vàng lá 2048' },
    ],
    body: [
      {
        kind: 'text',
        text: 'Vuốt cho các ô sơn mài trượt đi, hai ô giống nhau chạm nhau thì nhập làm một. Dồn được tới ô vàng lá 2048 là thắng, rồi cứ thế chơi tiếp.',
      },
      {
        kind: 'points',
        items: [
          {
            head: 'Mỗi số một hoa văn',
            text: 'từ vỏ trứng, lá tre, hoa sen tới vàng lá và xà cừ.',
          },
          { head: 'Lùi lại', text: 'được 3 lần, dồn ra ô mới từ 256 trở lên thì được thêm.' },
          { head: 'Chơi một mình', text: 'ván dở được lưu, đua điểm trên Bảng vàng.' },
        ],
      },
    ],
  },
  {
    id: 'thuong-hoi-ngoc',
    kind: 'Game mới',
    title: 'Thương Hội Ngọc',
    date: '2026-12-25',
    gameId: 'thuong-hoi-ngoc',
    pictures: [
      { files: ['thuong-hoi-ngoc-quay-hang'], alt: 'Quầy trang sức giữa bàn, bốn tiệm đua điểm' },
      { files: ['thuong-hoi-ngoc-khach-quy'], alt: 'Công Chúa ghé tiệm, cộng 4 điểm' },
    ],
    body: [
      {
        kind: 'text',
        text: 'Mỗi người một tiệm ngọc, gom ngọc mua trang sức. Càng mua nhiều thì món sau càng rẻ, ai đủ 15 điểm trước là tới vòng cuối.',
      },
      {
        kind: 'points',
        items: [
          { head: '75 món trang sức', text: 'từ chiếc nhẫn nhỏ tới vương miện nạm ngọc.' },
          { head: 'Khách quý', text: 'Công Chúa, Thuyền Trưởng chỉ ghé tiệm nào đủ bộ trước.' },
          { head: 'Giữ chỗ', text: 'món đối thủ đang nhắm, kèm một đồng vàng.' },
        ],
      },
    ],
  },
  {
    id: 'xuc-xac-noi-doi',
    kind: 'Game mới',
    title: 'Xúc Xắc Nói Dối',
    date: '2026-12-25',
    gameId: 'xuc-xac-noi-doi',
    pictures: [
      { files: ['xuc-xac-noi-doi-bat'], alt: 'Long hô Nói dối, bắt lời đoán của bạn' },
      { files: ['xuc-xac-noi-doi-dem'], alt: 'Cả bàn lật chén, đếm được 5 viên trên 7' },
    ],
    body: [
      {
        kind: 'text',
        text: 'Xúc xắc của ai người nấy giấu dưới chén. Lần lượt đoán cả bàn có mấy viên cùng một mặt, càng về sau càng phải nói quá lên.',
      },
      {
        kind: 'points',
        items: [
          { head: 'Nói dối!', text: 'không tin thì hô lên, cả bàn lật chén đếm từng viên.' },
          { head: 'Sai là mất một viên', text: 'ai còn xúc xắc cuối cùng thì thắng.' },
          { head: 'Từ 2 đến 6 người', text: 'thiếu người thì thêm máy.' },
        ],
      },
    ],
  },
  {
    id: 'o-an-quan',
    kind: 'Game mới',
    title: 'Ô Ăn Quan',
    date: '2026-12-25',
    gameId: 'o-an-quan',
    pictures: [
      { files: ['o-an-quan-an-quan'], alt: 'Quan ngọc xanh và bảy viên sỏi bay về lá chuối' },
      { files: ['o-an-quan-rai-soi'], alt: 'Nắm sỏi đang rải quanh bàn vẽ phấn trên sân gạch' },
    ],
    body: [
      {
        kind: 'text',
        text: 'Bàn vẽ phấn trên sân gạch, năm mươi viên sỏi và hai ông quan. Bốc một ô, rải quanh bàn, khéo tay thì ăn liền mấy ô.',
      },
      {
        kind: 'points',
        items: [
          { head: 'Hai người một bàn', text: 'rủ bạn vào phòng, hoặc chơi với máy ba mức.' },
          {
            head: 'Quan non',
            text: 'chưa đủ năm viên sỏi thì chưa ăn được, chủ phòng đổi luật được.',
          },
          { head: 'Báo trước điểm', text: 'bật trong Tuỳ chọn của bạn nếu chưa quen tính.' },
        ],
      },
    ],
  },
  {
    id: 'rao-lang',
    kind: 'Game mới',
    title: 'Rào Làng',
    date: '2026-12-25',
    gameId: 'rao-lang',
    pictures: [
      { files: ['rao-lang-san'], alt: 'Gà, vịt, heo, trâu giữa sân làng với mấy đoạn rào tre' },
      { files: ['rao-lang-dich'], alt: 'Gà về tới dải đỏ, giấy màu rơi khắp sân' },
    ],
    body: [
      {
        kind: 'text',
        text: 'Gà, vịt, heo, trâu đua nhau chạy qua sân làng. Mỗi lượt đi một bước, hoặc dựng một đoạn rào bắt người khác đi vòng.',
      },
      {
        kind: 'points',
        items: [
          { head: '2 đến 4 người', text: 'rủ bạn vào phòng, thiếu người thì thêm máy.' },
          {
            head: 'Rào có hạn',
            text: 'hai người chơi thì mỗi người chỉ có 10 đoạn, dựng rồi là đứng tới hết ván.',
          },
          { head: 'Phải chừa lối', text: 'không ai được nhốt ai, chỉ được làm cho đường xa thêm.' },
        ],
      },
    ],
  },
  {
    id: 'ban-trung-thu-thach',
    kind: 'Cập nhật',
    title: 'Bắn Trứng: thử thách mỗi ngày',
    date: '2026-12-25',
    gameId: 'ban-trung',
    pictures: [{ files: ['ban-trung-thu-thach'], alt: 'Giàn trứng nguyên vẹn, súng đã ngắm sẵn' }],
    body: [
      {
        kind: 'text',
        text: 'Mỗi ngày cả xóm bắn chung một giàn trứng. Ai cũng chỉ có một lượt, nên hơn nhau ở tay ngắm.',
      },
      {
        kind: 'points',
        items: [
          { head: 'Bảng điểm trong ngày', text: 'xem ai đang dẫn đầu, 0 giờ là có giàn mới.' },
          { head: 'Chép kết quả', text: 'dán điểm và thứ hạng vào nhóm chat để khoe.' },
          { head: 'Vào thẳng thử thách', text: 'bạn bè bấm link trong kết quả là chơi được ngay.' },
        ],
      },
    ],
  },
  {
    id: 'tam-quoc-sat',
    kind: 'Game mới',
    title: 'Tam Quốc Sát',
    date: '2026-12-25',
    gameId: 'tam-quoc-sat',
    pictures: [
      { files: ['tam-quoc-sat-ky-nang'], alt: 'Điêu Thuyền tung kỹ năng Ly Gián' },
      { files: ['tam-quoc-sat-quyet-dau'], alt: 'Trương Phi và Lữ Bố quyết đấu, mắt trừng mắt' },
      { files: ['tam-quoc-sat-nam-man'], alt: 'Đàn voi của Nam Man giẫm qua bàn' },
      { files: ['tam-quoc-sat-ha-guc'], alt: 'Tào Tháo gục, tranh cháy lộ ra là Phản tặc' },
    ],
    body: [
      {
        kind: 'text',
        text: 'Bốn võ tướng quanh một bàn, chỉ Chủ công lộ mặt. Ai là Phản tặc, ai là Nội gián thì cứ nhìn cách họ đánh mà đoán.',
      },
      {
        kind: 'points',
        items: [
          {
            head: 'Mười hai tướng',
            text: 'từ Quan Vũ, Lữ Bố tới Điêu Thuyền, mỗi người một chiêu.',
          },
          { head: 'Tranh biết động', text: 'chém, đỡ, voi giẫm, tên bay, gục là tranh cháy rụi.' },
          { head: '2 đấu 2', text: 'cho hôm nào không muốn nghi ngờ bạn bè.' },
        ],
      },
    ],
  },
  {
    id: 'phao-hoa-rong-drone',
    kind: 'Cập nhật',
    title: 'Lò Pháo Hoa: rồng drone',
    date: '2026-12-24',
    gameId: 'phao-hoa',
    pictures: [
      { files: ['phao-hoa-rong'], alt: 'Rồng kết bằng drone bay qua Vịnh Hạ Long, bụng đầy pháo' },
      { files: ['phao-hoa-ha-rong'], alt: 'Rồng trúng pháo trên Bến Bạch Đằng, drone rụng lả tả' },
      { files: ['phao-hoa-ban-drone'], alt: 'Bàn nâng cấp Drone trong lò' },
    ],
    body: [
      {
        kind: 'text',
        text: 'Có con rồng kết bằng drone lượn trên trời xóm mình, thấy quả pháo nào chưa nổ là nuốt. Châm lửa vào bụng nó, pháo nổ ngay trong đó, drone rụng đầy sông.',
      },
      {
        kind: 'points',
        items: [
          {
            head: 'Đội drone của bạn',
            text: 'nhặt linh kiện rồng rơi về lắp drone chở lửa, treo thêm pháo, xếp hình trên trời.',
          },
          {
            head: 'Lò rộng hơn',
            text: 'thêm pháo mẹ, năm kiểu phối và nhiều món nâng cấp để càng về sau càng giàu.',
          },
          { head: 'Vịnh Hạ Long', text: 'nơi bắn thứ sáu, pháo nổ giữa núi đá và thuyền buồm đỏ.' },
        ],
      },
    ],
  },
  {
    id: 'vot-rac',
    kind: 'Game mới',
    title: 'Vớt Rác Biển',
    date: '2026-12-24',
    gameId: 'vot-rac',
    pictures: [
      { files: ['vot-rac-dao-rac'], alt: 'Tàu mẹ và đội thúng dọn Đảo Rác' },
      { files: ['vot-rac-ran-san-ho'], alt: 'Rạn san hô đã sạch, cá và rùa bơi về' },
      { files: ['vot-rac-la-thu'], alt: 'Lá thư viết tay tìm thấy trong chai' },
    ],
    body: [
      {
        kind: 'text',
        text: 'Biển xóm mình đục ngầu vì rác. Bắt đầu bằng một cái thúng chèo với cái vòi hút, hút tới đâu nước trong tới đó.',
      },
      {
        kind: 'points',
        items: [
          {
            head: 'Sáu đời tàu',
            text: 'từ thúng chèo hút túi ni lông tới tàu mẹ nuốt cả xác tàu.',
          },
          { head: 'Biển sống lại', text: 'dọn sạch dần thì cá, rùa, cá heo rủ nhau về.' },
          { head: 'Thư trong chai', text: 'mỗi vịnh giấu một lá, đọc tới lá cuối nhớ ghé bè.' },
        ],
      },
    ],
  },
  {
    id: 'mua-roi-bong',
    kind: 'Game mới',
    title: 'Múa Rối Bóng',
    date: '2026-12-24',
    gameId: 'mua-roi-bong',
    pictures: [
      { files: ['mua-roi-bong-voi'], alt: 'Ấm trà, quả bưởi và cái ghế đổ bóng thành con voi' },
      { files: ['mua-roi-bong-xep'], alt: 'Xếp bóng hai cái cờ lê và cái lược thành con cua' },
      { files: ['mua-roi-bong-cu'], alt: 'Hai ngọn đèn, hai cái bóng, một con cú' },
    ],
    body: [
      {
        kind: 'text',
        text: 'Úp cái bát lên ghế thành cụ rùa, đôi dép thành tai thỏ. Kéo, xoay mấy món trong bếp trước đèn dầu cho bóng khớp nét phấn trên vách, là bóng sống dậy.',
      },
      {
        kind: 'points',
        items: [
          { head: 'Bốn mươi màn', text: 'từ con cá chép tới Thánh Gióng, chim Lạc và rồng.' },
          { head: 'Hai ngọn đèn', text: 'mỗi món đổ hai bóng, càng gần đèn càng xa nhau.' },
          { head: 'Câu đố', text: 'đoán ra con gì trước khi xếp xong mới giỏi.' },
        ],
      },
    ],
  },
  {
    id: 'bai-giu-xe',
    kind: 'Game mới',
    title: 'Bãi Giữ Xe',
    date: '2026-12-24',
    gameId: 'bai-giu-xe',
    pictures: [
      { files: ['bai-giu-xe-ket-xe'], alt: 'Bãi xe chợ đầu mối chật cứng, khách xếp hàng chờ' },
      { files: ['bai-giu-xe-ba-gac'], alt: 'Ba gác ủi chiếc xe máy trong bãi' },
      { files: ['bai-giu-xe-hoi-cho'], alt: 'Bãi xe đêm hội chợ đủ loại xe' },
    ],
    body: [
      {
        kind: 'text',
        text: 'Bãi thì kẹt cứng, khách thì xếp hàng chờ. Gỡ từng chiếc ra cho đúng thứ tự, khéo thì một lượt trả liền năm xe.',
      },
      {
        kind: 'points',
        items: [
          {
            head: 'Mỗi xe một nết',
            text: 'xe đạp dắt bốn hướng, xích lô biết lùi, ba gác ủi hết.',
          },
          { head: 'Khóa bánh', text: 'chủ xe lên đầu hàng thì khóa mới mở.' },
          { head: 'Sáu khu', text: 'từ chợ xóm tới đêm hội chợ, bảy mươi hai bãi.' },
        ],
      },
    ],
  },
  {
    id: 'dan-kien',
    kind: 'Game mới',
    title: 'Đàn Kiến Tha Mồi',
    date: '2026-12-24',
    gameId: 'dan-kien',
    pictures: [
      { files: ['dan-kien-mam-co'], alt: 'Đàn kiến tha mồi quanh mâm cỗ trên chiếu hoa' },
      { files: ['dan-kien-bep'], alt: 'Kiến khiêng miếng cơm cháy trong góc bếp' },
      { files: ['dan-kien-to'], alt: 'Các phòng trong tổ kiến' },
    ],
    body: [
      {
        kind: 'text',
        text: 'Mới đầu có năm con kiến với một nhúm cơm rơi. Vuốt một vệt mùi từ tổ ra chỗ có mồi, cả đàn nối đuôi nhau đi tha.',
      },
      {
        kind: 'points',
        items: [
          { head: 'Món to', text: 'đủ kiến bu vào là nhấc bổng cả cái đùi gà về tổ.' },
          { head: 'Dép rơi', text: 'thấy bóng dép thì chạm ngay cho cả đàn né.' },
          { head: 'Mâm cỗ', text: 'khiêng hết các đĩa rồi khiêng luôn cái mâm.' },
        ],
      },
    ],
  },
  {
    id: 'chin-tro-mot-minh',
    kind: 'Sự kiện',
    title: 'Chín trò mới cập bến',
    date: '2026-12-24',
    pictures: [
      {
        files: [
          'trau-ve-chuong-ve-chuong',
          'phao-hoa-chuoi',
          'do-san-ho-no-lai',
          'noi-thu-hoang-hon',
          'cup-dien-xom-cho',
          'gach-bong-day-pho',
        ],
        alt: 'Sáu trong chín trò mới: Trâu Về Chuồng, Lò Pháo Hoa, Dò San Hô, Nối Thú Chợ Nổi, Cúp Điện, Gạch Bông',
      },
    ],
    body: [
      {
        kind: 'text',
        text: 'Bạn bè chưa rảnh thì mình chơi trước. Đảo Một Mình có chín trò mới: lùa trâu, đốt pháo hoa, lặn dò san hô, bán bánh mì, lát gạch bông.',
      },
      {
        kind: 'text',
        text: 'Trò nào cũng tự lưu, đang dở thì nghỉ, lúc nào rảnh chơi tiếp. Điểm cao có bảng xếp hạng để khoe cả xóm.',
      },
      {
        kind: 'entries',
        ids: [
          'trau-ve-chuong',
          'phao-hoa',
          'do-san-ho',
          'noi-thu',
          'banh-mi',
          'gach-bong',
          'cup-dien',
          'vua-lua-cay-ky-nang',
          'ban-trung',
        ],
      },
    ],
  },
  {
    id: 'dao-xuyen-dao',
    kind: 'Game mới',
    title: 'Đào Xuyên Đảo',
    date: '2026-12-24',
    gameId: 'dao-xuyen-dao',
    pictures: [
      { files: ['dao-xuyen-dao-xuyen-dao'], alt: 'Thợ đào khoan qua Rừng pha lê' },
      { files: ['dao-xuyen-dao-tang-duoi'], alt: 'Dung nham rực sáng ở Biển lửa' },
      { files: ['dao-xuyen-dao-loi'], alt: 'Lõi trái đất nứt toác dưới mũi khoan' },
    ],
    body: [
      {
        kind: 'text',
        text: 'Một cái xẻng cùn, một cây đèn dầu và cả trái đất dưới chân. Đào được gì đem bán, sắm đồ xịn hơn rồi lại tụt xuống, sâu thêm một đoạn.',
      },
      {
        kind: 'points',
        items: [
          {
            head: '8 tầng đất',
            text: 'từ vườn khoai, mỏ than đầy khí nổ, thành cổ giấu của, tới biển lửa sát lõi trái đất.',
          },
          {
            head: 'Pha lê',
            text: 'đập một viên là vỡ cả cụm cùng màu, cụm càng to bán càng đắt.',
          },
          {
            head: 'Xuyên lõi',
            text: 'chọn một cổ vật giữ mãi mãi, rồi chui lên ở hòn đảo bên kia mà đào tiếp.',
          },
        ],
      },
    ],
  },
  {
    id: 'trau-ve-chuong',
    kind: 'Game mới',
    title: 'Trâu Về Chuồng',
    date: '2026-12-24',
    gameId: 'trau-ve-chuong',
    pictures: [
      { files: ['trau-ve-chuong-ve-chuong'], alt: 'Ba con trâu ăn mừng trong chuồng của mình' },
      { files: ['trau-ve-chuong-vit'], alt: 'Đàn trâu và chú vịt ở Đầm vịt' },
      { files: ['trau-ve-chuong-truot'], alt: 'Trâu lì đứng trong chuồng vàng ở Đồi trâu lì' },
    ],
    body: [
      {
        kind: 'text',
        text: 'Vuốt một cái, cả đàn trâu trượt vèo trên bùn, tông vào bờ mới chịu dừng. Con này về đúng chuồng thì con kia lại trôi tuốt ra mép ruộng.',
      },
      {
        kind: 'points',
        items: [
          {
            head: 'Trâu lì',
            text: 'vuốt mỏi tay cũng không nhúc nhích, phải nhờ con khác lấy đà húc cho một phát.',
          },
          { head: 'Vịt', text: 'chờ đàn trâu dừng rồi chạy ngược hướng, vừa phá đám vừa cứu bàn.' },
          {
            head: '72 ruộng',
            text: 'trải khắp sáu khu, thêm nghé con, đống rơm và mương nước. Về chuồng ít bước nhất được đủ 3 mõ.',
          },
        ],
      },
    ],
  },
  {
    id: 'phao-hoa',
    kind: 'Game mới',
    title: 'Lò Pháo Hoa',
    date: '2026-12-24',
    gameId: 'phao-hoa',
    pictures: [
      { files: ['phao-hoa-chuoi'], alt: 'Chuỗi 100 quả pháo nổ trên Bến Bạch Đằng' },
      { files: ['phao-hoa-giao-thua'], alt: 'Đêm giao thừa trên Cầu Rồng' },
      { files: ['phao-hoa-lo'], alt: 'Cây nâng cấp trong lò pháo' },
    ],
    body: [
      {
        kind: 'text',
        text: 'Mỗi đêm một phát bắn. Tia lửa châm quả này, quả này châm quả kia, bắn khéo thì một đốm lửa nhỏ thắp sáng cả bầu trời.',
      },
      {
        kind: 'points',
        items: [
          {
            head: 'Càng dài càng giàu',
            text: 'chuỗi nổ càng dài, mỗi quả càng nhiều tiền. Đem hết về lò để đêm sau nổ to hơn.',
          },
          {
            head: '10 kiểu phối',
            text: 'để hai loại pháo châm nhau rồi xem Mưa vàng, Rồng lửa, Sao chổi hiện ra.',
          },
          {
            head: 'Giao thừa',
            text: 'có 30 giây cuối năm, pháo mọc liên tục, kịp chỉ tiêu trước 0 giờ thì sang năm được bắn ở nơi mới.',
          },
        ],
      },
    ],
  },
  {
    id: 'do-san-ho',
    kind: 'Game mới',
    title: 'Dò San Hô',
    date: '2026-12-24',
    gameId: 'do-san-ho',
    pictures: [
      { files: ['do-san-ho-ran'], alt: 'Rạn san hô đang nở dần ở Luồng Cá' },
      { files: ['do-san-ho-no-lai'], alt: 'Cả rạn đã sống lại dưới Vực Thẳm' },
      { files: ['do-san-ho-sua'], alt: 'Cua và sứa chỉ chỗ nhím biển ở Đồng Sứa' },
    ],
    body: [
      {
        kind: 'text',
        text: 'Rạn san hô trắng bệch, bên dưới giấu đầy nhím biển. Mở đúng ô thì màu sắc tràn về, cá bơi thành đàn, cả vùng biển sống lại.',
      },
      {
        kind: 'points',
        items: [
          {
            head: 'Con nào nhìn kiểu nấy',
            text: 'cua đếm cả hàng ngang, cá đếm mọi ô trước mặt, sứa đếm hai vòng quanh mình.',
          },
          {
            head: 'Không cần hên xui',
            text: 'cả 60 rạn đều suy luận ra được từ đầu tới cuối, không ô nào phải đoán bừa.',
          },
          {
            head: 'Sáu vùng biển',
            text: 'từ Bãi Cạn xuống tận Vực Thẳm, càng sâu càng tối và càng hóc búa.',
          },
        ],
      },
    ],
  },
  {
    id: 'noi-thu',
    kind: 'Game mới',
    title: 'Nối Thú Chợ Nổi',
    date: '2026-12-24',
    gameId: 'noi-thu',
    pictures: [
      { files: ['noi-thu-hoang-hon'], alt: 'Dây nối hai chú cò ở chợ Long Xuyên lúc hoàng hôn' },
      { files: ['noi-thu-dem-ram'], alt: 'Chợ Ngã Bảy đêm rằm với những con thú trốn dưới nón lá' },
      { files: ['noi-thu-binh-minh'], alt: 'Chợ Cái Răng lúc bình minh' },
    ],
    body: [
      {
        kind: 'text',
        text: 'Nối thú kiểu miền Tây: con nào cũng ngồi ghe, và nước sông thì chảy. Nối xong một cặp, cả bến trôi đi một nhịp, cặp đang nhắm bỗng nằm chỗ khác.',
      },
      {
        kind: 'points',
        items: [
          {
            head: 'Dòng nước',
            text: 'khi xuôi một phía, khi tách ra hai bờ, có bến xoáy vòng rồi đổi dòng giữa chừng.',
          },
          {
            head: 'Tù và',
            text: 'nối liền tay 5 cặp là có, thổi một tiếng cả bầy cùng loài rời bến.',
          },
          {
            head: 'Sáu chợ',
            text: 'từ Cái Răng lúc bình minh tới Ngã Bảy đêm rằm, 48 màn chạy đua với mặt trời.',
          },
        ],
      },
    ],
  },
  {
    id: 'banh-mi',
    kind: 'Game mới',
    title: 'Xe Bánh Mì',
    date: '2026-12-24',
    gameId: 'banh-mi',
    pictures: [
      { files: ['banh-mi-mat-trang'], alt: 'Tiệm bánh mì trên Mặt Trăng đông khách' },
      { files: ['banh-mi-kep'], alt: 'Kẹp nhân cho ổ bánh chay ở Cổng chùa' },
      { files: ['banh-mi-mon-bi-mat'], alt: 'Vừa tìm ra một món bí mật' },
    ],
    body: [
      {
        kind: 'text',
        text: 'Bắt đầu từ chiếc xe đẩy bánh vẹo ở đầu hẻm, kết thúc bằng một tiệm trên Mặt Trăng. Ở giữa là rất nhiều bơ, chả lụa và mấy ý tưởng kẹp nhân kỳ quặc.',
      },
      {
        kind: 'points',
        items: [
          {
            head: '38 món bí mật',
            text: 'kẹp đúng nhân là ra, mỗi món một cái tên và một câu chuyện. Bí thì đọc câu đố trong sổ.',
          },
          {
            head: 'Mỗi nơi một gu',
            text: 'Đà Lạt thèm béo, Hội An mê cay, Cổng chùa chỉ ăn chay.',
          },
          {
            head: 'Khách quen',
            text: 'dặn món theo ý mình, chiều được thì có tim, có quà và nghe họ kể chuyện.',
          },
        ],
      },
      { kind: 'text', text: 'Đủ ba thợ là tiệm tự chạy, bạn đi ngủ tiền vẫn vào.' },
    ],
  },
  {
    id: 'gach-bong',
    kind: 'Game mới',
    title: 'Gạch Bông',
    date: '2026-12-24',
    gameId: 'gach-bong',
    pictures: [
      { files: ['gach-bong-day-pho'], alt: 'Những nền gạch đã lát dọc con phố' },
      { files: ['gach-bong-biet-thu'], alt: 'Đang lát nền Biệt thự bỏ hoang' },
      { files: ['gach-bong-xong-nen'], alt: 'Một nền gạch vừa lát xong ở Chung cư cũ' },
    ],
    body: [
      {
        kind: 'text',
        text: 'Xoay mảnh gạch, ướm thử, đặt xuống nghe cái cộp. Các con số ở mép cho biết mỗi hàng, mỗi cột cần bao nhiêu ô, khớp hết là nền nhà cũ bừng hoa.',
      },
      {
        kind: 'points',
        items: [
          { head: 'Một lời giải', text: 'mỗi nền chỉ có đúng một cách lát, nghĩ kỹ là ra.' },
          {
            head: 'Sáu căn nhà',
            text: 'từ hiên nhà bà Tư tới biệt thự bỏ hoang, nhà nào hoa văn nấy.',
          },
          {
            head: 'Càng về sau càng gắt',
            text: 'gạch hai ba màu, chậu cây chắn chỗ, có con số còn nhòe mất.',
          },
        ],
      },
    ],
  },
  {
    id: 'cup-dien',
    kind: 'Game mới',
    title: 'Cúp Điện',
    date: '2026-12-24',
    gameId: 'cup-dien',
    pictures: [
      { files: ['cup-dien-xom-cho'], alt: 'Hai đường dây thắp sáng cả Xóm Chợ' },
      { files: ['cup-dien-nga-ba'], alt: 'Dây vàng và dây xanh bắc qua nhau ở Ngã Ba' },
      { files: ['cup-dien-chap'], alt: 'Đường dây bị chập ở Xóm Trũng' },
    ],
    body: [
      {
        kind: 'text',
        text: 'Cả xóm tối om, chỉ còn mình bạn với mấy hộp nối. Xoay từng hộp cho điện chạy tới từng nhà, nhìn cửa sổ sáng lên lần lượt sướng mắt lắm.',
      },
      {
        kind: 'points',
        items: [
          {
            head: 'Coi chừng chập',
            text: 'dây có điện chĩa vào vũng nước, hay hai đường dây khác màu chạm nhau, là cầu dao nhảy.',
          },
          { head: 'Bánh răng', text: 'ở Xóm Chợ, xoay hộp này thì hộp kia quay ngược lại.' },
          {
            head: '48 màn, 144 bóng đèn',
            text: 'sáng đèn mới được một bóng. Không chập và xoay gọn mới đủ ba.',
          },
        ],
      },
    ],
  },
  {
    id: 'vua-lua-cay-ky-nang',
    kind: 'Cập nhật',
    title: 'Vựa Lúa: cây nghề mới',
    date: '2026-12-24',
    gameId: 'vua-lua',
    pictures: [
      { files: ['vua-lua-nong-trai'], alt: 'Gặt xong, lúa và rơm bay về kho bên phải' },
      { files: ['vua-lua-cay-ky-nang'], alt: 'Cây nghề với ba cành Ruộng, Xưởng, Bán hàng' },
      { files: ['vua-lua-lang'], alt: 'Các xưởng trong làng' },
    ],
    body: [
      {
        kind: 'text',
        text: 'Vựa lúa vừa sửa sang lại. Vẫn cày, gieo, gặt, nấu xôi, tráng bánh rồi giao cho cả làng, nhưng giờ nhìn vào là biết nhà mình đang có gì.',
      },
      {
        kind: 'points',
        items: [
          {
            head: 'Cây nghề',
            text: 'cây kỹ năng của cả nhà. Mở cành này mới tới cành sau, muốn mạnh hướng nào thì nuôi hướng đó.',
          },
          {
            head: 'Kho ngay trước mắt',
            text: 'thóc, gạo, rơm và mọi thứ trong nhà hiện luôn trên màn hình chính.',
          },
          {
            head: 'Thấy của bay vào',
            text: 'gặt xong lúa bay về kho, tiêu bao nhiêu thấy trừ bấy nhiêu.',
          },
          {
            head: 'Mở dần theo sức',
            text: 'lúc đầu màn hình gọn nhẹ, làm ăn tới đâu bảng hiện thêm tới đó.',
          },
        ],
      },
    ],
  },
  {
    id: 'ban-trung',
    kind: 'Game mới',
    title: 'Bắn Trứng',
    date: '2026-12-23',
    gameId: 'ban-trung',
    pictures: [
      { files: ['ban-trung-vo-chum'], alt: 'Một chùm quả vừa vỡ trong thùng' },
      { files: ['ban-trung-sat-vach'], alt: 'Giàn trứng xuống thấp dần về phía vạch đỏ' },
    ],
    body: [
      {
        kind: 'text',
        text: 'Khẩu súng bìa các tông, một thùng đầy trứng, dưa hấu, thanh long. Bắn chụm ba quả giống nhau là vỡ, quả nào mất chỗ bám rớt theo luôn.',
      },
      {
        kind: 'points',
        items: [
          {
            head: 'Nảy thành thùng',
            text: 'góc khuất cỡ nào cũng tới, tính đường cho khéo là ghi điểm to.',
          },
          {
            head: 'Ăn liên tiếp',
            text: 'cứ ba phát trúng thì hệ số lên một bậc, cao nhất ×5. Trượt một phát là về ×1.',
          },
          { head: 'Pháo và đồng hồ', text: 'quả thì nổ lan, quả thì giữ cả giàn đứng yên 6 giây.' },
        ],
      },
      { kind: 'text', text: 'Mỗi lượt vài phút, hợp lúc chờ cơm chín.' },
    ],
  },
];
