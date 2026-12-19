# Tổng kết review game 2D: Yasuo vs Yone

## Cập nhật để merge: khiên 3% và va chạm khi nhảy

Phần dưới ghi các mốc thử đã qua; cấu hình đích của nhánh này là **3% máu tối đa**, giữ khiên **1,25 giây** rồi hồi **11 giây**. Khiên 10.000 HP là 300.

- Lốc Q3 và R Yone đối chiếu thân người, thay vì chỉ tâm nhân vật. Chạm chân vẫn trúng, vượt hẳn vùng đòn vẫn né. Dùng cùng quy tắc cho bot và người chơi.
- Bot không tự nhảy lần hai. Người chơi giữ một cú nhảy thứ hai để vượt địa hình, kích hoạt từ đỉnh cú nhảy trở đi; bước khỏi mép không cấp thêm lượt nhảy giữa không trung.
- Trong cùng 100 trận bot đối chứng (cấp 30, 10.000 HP mỗi bên, 3 lượt Poro hồi 15%, khiên Yasuo 3%): cho bot Yasuo chỉ dùng E + Q3 rồi nối R khi hất trúng cho tỷ số Yasuo–Yone **36–64 trước sửa / 43–57 sau sửa**. Với luật ưu tiên lốc xa hiện có: **19–81 / 41–59**. Không có trận hòa.
- Điều kiện 10.000 HP, bình thử, và luật bắt bot chỉ E + Q3 đều **chỉ thuộc bài test**. Nhánh này không xóa lốc xa, không đưa luật bot thử nghiệm vào gameplay, và không đổi damage hoặc hồi chiêu kỹ năng.
- Kiểm tra hồi quy: 24 bài kiểm tra tự động. Kết quả bot không phải tỷ lệ thắng người thật.

## Mốc review ban đầu (4%, trước cập nhật)

- **Nội tại Yasuo:** khi sẵn sàng và nhận sát thương, tạo khiên bằng **4% máu tối đa**. Khiên hấp thụ ngay cú kích hoạt và các cú sau trong **1,25 giây**, nếu còn giá trị. Sát thương dư đi vào máu. Hồi **11 giây sau cửa sổ khiên**, kể cả khi khiên vỡ sớm; lần kích hoạt kế tiếp sớm nhất sau **12,25 giây**. Không còn luật chặn riêng đòn thường hoặc giảm riêng kỹ năng. Ở 10.000 HP, khiên là 400; 10.000 HP là thiết lập test, không phải máu mặc định của game.
- **Q/R:** cân Yasuo với **Yone**, không có Riven trong phép so này. Q1/Q2 cùng hệ số `1×`, Q3 cùng `1,45×`. R Yasuo chia bốn hit (`0,40 / 0,40 / 0,50 / 0,75`); R Yone là một hit `2,45×`. Hệ số không trực tiếp bằng sát thương vào máu vì cách tính theo đòn và mục tiêu.
- **R Yone:** tăng tầm ngang từ 352 lên 390 px, quãng lao từ 318 lên 356 px, vùng đánh theo chiều dọc từ 66 lên 86 px; kéo dài vệt báo tương ứng. Mục tiêu là bắt được Yasuo đang trên không sau Q3, không kéo dài lấy đà hay tăng sát thương ở bước sửa hitbox.
- **Kết quả cấu hình cuối:** Yasuo **82/150 (54,7%)**, Yone **68/150 (45,3%)**, không hòa. Đây là kết quả của hai lô mô phỏng Dev, không phải win rate PvP hoặc cam kết đã cân bằng.

## Môi trường và cách đọc số

Game 2D nhìn ngang viết bằng React, TypeScript và Vite, gameplay trên canvas. Hai tướng và chế độ Dev đã có. Test sát thương dùng bù nhìn; test đối kháng chạy hai bot đối diện trong sân phẳng, không phải bản campaign. Những luật riêng của benchmark được thử trong mô phỏng rồi bỏ khỏi bản gameplay nếu không thuộc thay đổi đã chốt.

Bài đối kháng chuẩn về sau: cả hai cấp 30, 10.000 HP, ba lượt Poro, mỗi lượt hồi 15% máu tối đa trong sáu nhịp (một nhịp/giây), bot uống khi còn không quá nửa máu và chưa có lượt hồi đang chạy. Đổi bên theo cặp, thay đổi khoảng cách và seed. Hai bot đều có thể nhảy né khi thấy đối phương bắt đầu Q3, không đọc nút bấm. Trong bài test, Yone giữ Q2 và chỉ nối R sau khi Q3 thực sự hất tung. Bước mô phỏng cố định ở 120 Hz. Tăng tốc chỉ để rút ngắn thời gian chờ, không đổi tốc độ kỹ năng theo thời gian trong game. Hai trận bị cắt ở 90 giây được chạy tiếp với ngưỡng mô phỏng dài hơn, không sửa chỉ số để ép có người thắng.

Khi đo khiên, lấy **sát thương thật sự bị hấp thụ / sát thương sau giáp và kháng phép, trước khiên**. Khiên hết hạn mà không nhận đòn không tính. Số đo từ các cấu hình khác nhau không thay cho phép so trực tiếp cùng lượt chạy.

## Q3, R và bot: vì sao kết quả ban đầu lệch

1. Trên bù nhìn cấp 30, phép đo thử cho Q1/Q2 khoảng 350, Q3 khoảng 787, R khoảng **1.334 Yasuo / 1.329 Yone** theo thiết lập benchmark. Sát thương của chiêu trúng gần nhau không có nghĩa là khả năng trúng ngang nhau.
2. Yasuo thắng 10/10 loạt đầu. Yone không trúng Q2/Q3, trong khi Yasuo nối được R cả 10 trận. Ép ưu tiên Q2 khi đã sẵn sàng chưa đủ; chừa nhịp khi Q2 sắp hồi cho Yone thêm cơ hội. Chỉ cấm R đánh mò vẫn không xử lý được việc Yone bị Q3 của Yasuo hất trước.
3. Cho bot phản ứng với tín hiệu Q3 giúp Yone từ 0 lên 6 Q3 trúng trong 10 trận. Cả sáu cú R nối sau đó vẫn hụt vì lệch theo chiều dọc: một ca Yasuo bị hất lệch 79 px, vượt tầm kiểm tra 68 px cũ. Sửa hitbox R giúp cả sáu cú nối trúng và đưa loạt này về **Yone 6–4**.
4. Test 100 trận gồm 50 cấp 5 và 50 cấp 30: ở cấp 5 Yasuo thắng **27–23**; ở cấp 30 Yone thắng **30–20**. Gộp lại Yone **53–47**, nhưng hai cấp lệch khác hướng. Không buff hoặc nerf đồng loạt chỉ vì một tổng điểm.

## Máu, bình Poro và lợi thế trận dài

- **Cấp 30 với khoảng 2.240 HP**: Yone **60–40**, trận trung bình khoảng **4,6 giây**, không bot nào kịp uống bình thứ hai. Có pha Q3 → R gây gần 1.600 sát thương, hơn 70% cây máu. Không thể kết luận ba lượt bình yếu chỉ từ loạt quá ngắn so với thời gian hồi sáu giây.
- **10.000 HP hai bên, giữ sát thương và ba lượt 15%:** trận trung bình khoảng **66 giây**, cả hai dùng đủ bình; Yone **75–25** trước các sửa đổi nội tại Yasuo. Tăng HP làm rõ lợi thế hành động lặp lại, không tự động cân kèo.
- Trong 20 kèo ghép cặp của cấu hình đó, Yone thắng **19** khi giữ nguyên cơ chế, **6** khi tắt riêng khiên W (vẫn giữ sát thương W), và **19** khi tắt riêng kết liễu E. Khiên W là yếu tố lớn nhất trong phép tách này. Ở loạt 100 trận tương ứng, W chặn trung bình khoảng **881** sát thương/trận, **6,15%**. Khiên có thể quan trọng vì đỡ đúng cú trả đòn, không chỉ vì tổng lượng chặn.
- Đánh thường của Yone chiếm khoảng **4,7%** tổng sát thương; log gộp cả hai kiếm nên đây không phải phần nội tại cộng thêm. Sát thương E thu hồn, có tính kết liễu, khoảng **5,4%** theo loạt phân tích đó.

## Lịch sử chỉnh nội tại Yasuo

| Cấu hình thử | Thắng Yasuo–Yone | Sát thương bị nội tại chặn |
| --- | ---: | ---: |
| Cơ chế một cú: chặn đòn thường / giảm kỹ năng 22%, hồi 18 giây | 25–75 | 2,22% |
| Như trên, hồi 10 giây | 36–64 | 3,52% |
| Như trên, hồi 9 giây | 33–67 | 3,40% |
| Hồi 9 giây, giảm kỹ năng 30% | 39–61 | 4,19% |
| Hồi 9 giây, giảm kỹ năng 40% | 39–61 | 5,12% |
| Khiên 20% máu tối đa, 2 giây + hồi 9 giây | 100–0 | ~29% |
| Khiên 5%, 2 giây + hồi 9 giây | 80–20 sau khi chạy tiếp 2 trận hết giờ | 15,32% |
| Khiên 5%, 1,5 giây + hồi 9 giây | 94–6 | 15,88% |
| Khiên 5%, 1,5 giây + hồi 9,5 giây | 80–20 | 14,55% |
| **Khiên 4%, 1,25 giây + hồi 11 giây** | **50–50 lô đầu; 32–18 lô mới** | **11,67% ở lô đầu** |

Cơ chế một cú ở đầu bảng phân biệt đòn thường và kỹ năng; cấu hình cuối thì không. Mốc 40% cũ đỡ nhiều hơn nhưng không lật trận nào trong đúng mẫu đó. Với khiên thật, rút thời lượng mà giữ hồi 9 giây vô tình làm lần kích hoạt kế tiếp có thể sớm hơn; giữ chu kỳ tối thiểu 11 giây (1,5 + 9,5) mới tách tốt hơn hiệu ứng thời lượng.

Ở mốc 5% với chu kỳ 11 giây, hai ca ban đầu ghi hòa là **hết giờ**, không phải hai tướng chết cùng lúc. Chạy tiếp thì Yasuo thắng cả hai sau khoảng 95 giây mô phỏng. Trung bình sau khi tính đủ 100 trận, Yasuo gây khoảng **14.191** sát thương vào máu và hấp thụ **2.257** bằng nội tại; Yone gây khoảng **12.773** sát thương vào máu và hấp thụ **672** bằng W. Chênh lệch sát thương trước khiên nhỏ hơn nhiều so với chênh sau khiên.

## Vì sao 50–50 rồi lại lệch?

| Khoảng cách xuất phát | Lô đầu: Yasuo thắng / số trận | Lô mới: Yasuo thắng / số trận |
| --- | ---: | ---: |
| Gần | 8/18 | 4/6 |
| Giữa (160–239 px) | 14/40 | 12/18 |
| Xa | 28/42 | 16/26 |
| **Tổng** | **50/100** | **32/50** |

Hiệu ứng nổi nhất nằm ở tầm giữa, không phải phía trái/phải. Hoán đổi riêng chuỗi ngẫu nhiên và nhóm khoảng cách trên 9 cặp đổi bên, tổng cộng 72 trận đối chứng: giữ seed cũ thì Yasuo thắng **8/18** ở cả hai bộ khoảng cách; dùng seed mới thì thắng **12/18** ở cả hai. Ví dụ mở ở 163 px cùng một bên: Q1 đầu của Yasuo từ **203** lên **365** sát thương khi chí mạng, sau đó nhịp trao đổi đổi và người thắng đổi từ Yone sang Yasuo. Kết luận hẹp: trong mẫu đối chứng này, seed và nhịp trao đổi giải thích khác biệt tốt hơn khoảng cách cụ thể; chưa chứng minh chí mạng là nguyên nhân duy nhất.

## Ý tưởng gameplay đã bàn, chưa gộp vào thay đổi cân bằng

- **Cốt truyện Yone:** dựng cutscene bằng sprite sẵn có; Yone nói “Đã lâu rồi không gặp, em trai”, Yasuo khựng khi nhận ra giọng anh. Thắng tiếp tuyến chính; thua về làng với 5% máu và bình bị khóa, không Game Over hay bắt đánh lại ngay. Vẫn được đánh quái nếu muốn; chết trước khi chữa thì hồi sinh vẫn 5%, bình vẫn khóa. Tuyến làng: gặp thầy thuốc, nhặt dược liệu, mang về cho ông chữa và trả bình với nâng cấp cũ. Không dùng liều thuốc riêng, không khóa chiến đấu để ép làm nhiệm vụ. Bản đồ dùng lại.
- **Bình Poro và Freljord:** bình gắn với tướng, bắt đầu hai lượt, hướng nâng lên tối đa năm. Lượng hồi mỗi lượt nâng riêng từ 8% đến tối đa 20%, chia sáu tick, không hồi tức thì. Giảm hồi máu tính từng tick, khóa hồi ngắn là trạng thái khác; đã bàn băng nhẹ chỉ làm chậm, băng mạnh có báo trước mới áp thêm chậm đánh và khóa hồi. Các con số nâng cấp và lò rèn vẫn là thiết kế.
- **Quái và loot:** tách cấp loot thường / tinh anh / boss khỏi lối đánh và trang bị. Quái thường có nguồn vàng đều; tinh anh có thể thêm nguyên liệu hoặc trang bị; thưởng boss lần đầu nên đảm bảo. Tử vong rớt ít vàng để nhặt lại là phương án đơn giản; mất một món thường là biến thể, không đụng đồ nhiệm vụ/trang bị quan trọng. Tên trộm kiểu Talon nhặt túi và chạy đã **tạm gác**.
- **Minimap và chuyển khu:** vẽ sơ đồ tuyến/phòng, chấm lấy tọa độ thật của nhân vật. Đi bộ qua cửa nối khu liền kề; tương tác chủ động ở cửa boss/hang. Teleport tới checkpoint đã mở nên yêu cầu vùng an toàn và ngoài giao tranh. Chưa ưu tiên làm phần này.
- **Cảm giác combat:** hitstun dùng chung cho các unit, tránh bị khóa liên tục; hồi điều khiển trước khi xét R nếu hai Q3 cùng hất tung. Q3 Yone tách gió xoáy nhỏ dưới chân khi sẵn sàng khỏi luồng gió đâm thẳng lúc lao. Giữ sprite hiện có, cho vệt gió sát đất tàn lại phía sau. HUD có thể tween HP hoặc dùng chip bar; HUD giáp ảo mờ/co không giữ giáp thật. Cảnh báo thấp máu dùng viền đỏ theo nhịp; SFX gió khi lao, tiếng chạm chỉ khi trúng, không phát trộn bừa với nhạc/thoại.

## Review và giới hạn

- Ưu tiên kiểm tra diff Q/R và khâu tính sát thương của khiên: cú kích hoạt, phần sát thương dư, cú sau trong cửa sổ 1,25 giây, khiên vỡ sớm, và đúng mốc bắt đầu hồi chiêu. Gameplay không áp tùy chọn test 10.000 HP hay các quy tắc bot thử nghiệm.
- Các phép đo là bot đấu bot theo một cấu hình, có ghép cặp và seed kiểm soát; không dùng để ước lượng trực tiếp người chơi thật hoặc mọi cấp độ. Chưa có lý do sửa thêm số chỉ để ép một lô về đúng 50–50.

