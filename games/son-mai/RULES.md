# 2048 Sơn Mài

![Khay sơn mài với các ô từ 2 tới 1024](hub/rules/khay.webp)

Chơi một mình. Dồn các ô sơn mài **giống nhau** lại thành ô lớn hơn, cho tới khi có ô vàng lá **2048**.

## Vuốt khay

![Các ô đang trượt sang trái](hub/rules/vuot.webp)

- Vuốt, hoặc bấm phím mũi tên.
- Mọi ô trượt **hết cỡ** về hướng đó.
- Mỗi lần vuốt, một ô **2** (đôi khi là **4**) hiện ra ở chỗ trống.

## Dồn ô

![Hai ô 128 vừa nhập thành ô 256, bụi vàng bay ra](hub/rules/gop.webp)

- Hai ô cùng số chạm nhau thì nhập thành một ô **gấp đôi**.
- Ô vừa nhập phải chờ lần vuốt sau mới nhập tiếp được.
- Điểm cộng thêm bằng số trên ô mới.

## Lùi lại

![Nút Lùi lại bên trái khay](hub/rules/lui.webp)

- Đầu ván có **3** lượt lùi, giữ nhiều nhất **5**.
- Lần đầu dồn được 256, 512, 1024… được thêm **một** lượt.
- Lùi rồi vuốt lại y như cũ thì ô mới vẫn hiện đúng chỗ cũ.

## Hết nước đi

![Khay đầy, không ô nào nhập được nữa](hub/rules/het.webp)

Khay đầy và không còn cặp nào dồn được là **hết nước đi**. Còn lượt lùi thì được lùi lại chơi tiếp, hết lượt thì ván kết thúc.

## Sau 2048

![Ô vàng lá 2048 vừa hiện ra](hub/rules/vang-la.webp)

Có ô 2048 rồi vẫn **chơi tiếp** được: 4096, 8192 và các ô lớn hơn nữa khảm xà cừ. Ván dở được lưu lại, lần sau vào chơi tiếp.
