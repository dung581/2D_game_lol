# Cơ chế game — Yasuo: Hành Trình Runeterra

> Hướng dẫn dành cho người chơi · đối chiếu mã game ngày 23/12/2026, bản làm việc v0.2.2 và đợt cập nhật trang bị hiện tại. Đây là luật của **game này**, không phải thông số Liên Minh Huyền Thoại. Xem phiên bản trong game để biết bản nào đang chạy.

| Ký hiệu | Ý nghĩa |
| :--- | :--- |
| HP / MP | Máu / Mana tối đa hoặc hiện có, tùy mô tả. |
| AD / AP | Công vật lý / Sức mạnh phép thuật. |
| CD | Thời gian hồi chiêu, tính bằng giây (s). |
| px | Khoảng cách trong thế giới game; không phải kích thước nút trên điện thoại. |
| % AD/AP | Hệ số sát thương **trước** phòng thủ, chí mạng và khiên, trừ khi ghi rõ là sát thương thực nhận. |
| ✅ / ⚠️ | Mẹo hữu ích / điều kiện cần lưu ý. |

## 1. Điều khiển

| Thao tác | Máy tính | Điện thoại |
| :--- | :--- | :--- |
| Đi trái/phải | Mũi tên trái/phải | Joystick |
| Nhảy | Space / ↑; nhấn lần nữa để nhảy đôi khi hợp lệ | Điều khiển nhảy |
| Xuống bục xuyên được | ↓ + Space/↑ | Điều khiển xuống |
| Đánh thường | A; giữ để tiếp tục đánh | Nút Đánh |
| Dùng kỹ năng | Q, W, E, R | Chạm biểu tượng kỹ năng |
| Gồng W Irelia | Giữ W, thả để chém | Giữ nút W, thả để chém |
| Chọn mục tiêu tiếp theo | Phím ` (Backquote) | Nút Đổi mục tiêu dưới Đánh |
| Bình HP / MP | 1 / 2 | Nút bình tương ứng nếu dùng được |
| Tương tác NPC/cổng/vật thể | F hoặc Enter | Nút tương tác xuất hiện ở gần |
| Cửa hàng gần NPC | P (kể cả khi mở Dev Panel; không bắt phím khi đang nhập ô chữ/số hoặc có popup khác) | Nút Cửa hàng |
| Bản đồ / ba lô | M / B | Nút bản đồ / ba lô hoặc mở chi tiết từ avatar |
| Tạm dừng | Esc | Nút tạm dừng |

| Cơ chế chọn mục tiêu | Cách hoạt động |
| :--- | :--- |
| Khóa mục tiêu | Dấu chỉ trên địch sống; chuyển qua địch hợp lệ hiện trong vùng nhìn. |
| Tướng cận chiến | Bật/tắt chọn mục tiêu trong Cài đặt; khi bật, có thể tự chạy tới tầm đánh. |
| Tướng tầm xa (Karma) | Tự chọn mục tiêu; đánh thường bám mục tiêu, Q không bám đuổi. |
| Tự đánh khi đổi mục tiêu | Tùy chọn riêng trong Cài đặt; di chuyển hoặc tung chiêu thủ công hủy lệnh chạy đánh cũ. |
| Đòn theo hướng | Nếu không có mục tiêu hợp lệ, các kỹ năng định hướng đánh/bắn về phía đang nhìn nếu kỹ năng hỗ trợ dùng tự do. |

## 2. Chỉ số nhân vật, tài nguyên

| Icon | Chỉ số | Cấp 1 | Mỗi cấp sau | Ngoại lệ |
| :---: | :--- | ---: | ---: | :--- |
| <img src="public/assets/stat-icons/health.png" width="32" alt="Máu tối đa"> | Máu tối đa | 500 | +60 | Trang bị/khiên tính riêng. |
| <img src="public/assets/stat-icons/attack.svg" width="32" alt="AD"> | AD | 60 | +3 | Trang bị, nội tại cộng thêm nếu có. |
| <img src="public/assets/stat-icons/magic-power.svg" width="32" alt="AP"> | AP | 60 | +3 | Chủ yếu dùng cho kỹ năng phép. |
| <img src="public/assets/stat-icons/armor.svg" width="32" alt="Giáp và kháng phép"> | Giáp và kháng phép | 20 | +1 mỗi loại | Karma: 16, +0,75/cấp (làm tròn). |
| <img src="public/assets/stat-icons/move-speed.png" width="32" alt="Tốc chạy ngang"> | Tốc chạy ngang | 305 px/s | — | Karma 280 px/s; làm chậm và tăng tốc tác động riêng. |
| <img src="public/assets/stat-icons/attack-speed.png" width="32" alt="Khoảng cách giữa hai đòn đánh"> | Khoảng cách giữa hai đòn đánh | 900 ms | −5 ms | Tối thiểu 600 ms; Karma thêm 150 ms; Irelia có nội tại tăng tốc đánh. |
| <img src="public/assets/aistudio/criticon.png" width="32" alt="Tỉ lệ chí mạng"> | Tỉ lệ chí mạng | 5% | +0,25 điểm % | Tối đa 100%; Yasuo có ngoại lệ sau R. |
| <img src="public/assets/aistudio/criticon.png" width="32" alt="Hệ số chí mạng"> | Hệ số chí mạng | 130% | — | Không phải 150%. |
| <img src="public/assets/stat-icons/level.svg" width="32" alt="EXP lên cấp đầu"> | EXP lên cấp đầu | 100 | — | Ngưỡng tiếp theo = làm tròn (ngưỡng cũ × 1,38 + 40). |

| Icon | Tướng | Tài nguyên | Hồi mỗi giây | Q / W / E / R |
| :---: | :--- | :--- | :---: | :--- |
| <img src="public/assets/aistudio/yasuo-hud-portrait.png" width="32" alt="Yasuo"> | Yasuo | Nộ, tối đa 100; thanh xanh | Tích bằng di chuyển, không hồi theo giờ | 0 / 0 / 0 / 0 |
| <img src="public/assets/yone/portrait.png" width="32" alt="Yone"> | Yone | Không có thanh tài nguyên | — | 0 / 0 / 0 / 0 |
| <img src="public/assets/aistudio/image_3bef3627.png" width="32" alt="Karma"> | Karma | MP 420 +35/cấp | 12 | 45 / 50 / 55 / 25 |
| <img src="public/assets/aistudio/image_b3857438.png" width="32" alt="Shen"> | Shen | Nội năng 100 | 5 | 35 / 10 / 40 / 0 |
| <img src="public/assets/aistudio/image_a3e267bf.png" width="32" alt="Irelia"> | Irelia | MP 350 +30/cấp | 10 | 20 / 55 / 45 / 80 |

| Luật tài nguyên | Giải thích |
| :--- | :--- |
| Thiếu tài nguyên | Không tung được chiêu có chi phí; lượt dùng không hợp lệ không trừ tài nguyên. |
| Dùng lại kỹ năng | E2 Irelia và thả W Irelia không tính thêm MP. Karma dùng R chuẩn bị Mantra, sau đó Q/W/E vẫn mất chi phí tương ứng. |
| Hồi tài nguyên trong làng | Không có hồi tự động riêng chỉ vì tới làng; quy tắc hồi HP/MP trong làng bị tắt theo bản hiện tại. |
| Bình MP | Chỉ hồi **Mana** cho Karma/Irelia, không hồi Nộ Yasuo hoặc Nội năng Shen. Campaign Yasuo có thể mua dự trữ cho dạng Thử Tướng. |

## 3. Sát thương, khiên, địa hình

| Cơ chế | Luật trong game |
| :--- | :--- |
| Sát thương vật lý | Phòng thủ tương ứng là giáp. |
| Sát thương phép | Phòng thủ tương ứng là kháng phép. |
| Công thức phòng thủ | Đấu với bot/nhận đòn thường: trừ khoảng 0,55 × giáp hoặc kháng phép, có mức tối thiểu trước các giảm sát thương khác (1 cho bot, 4 cho player). Không phải công thức % giáp của LoL. |
| Sát thương chuẩn | Bỏ qua giáp và kháng phép, không chí mạng; khiên/giảm sát thương vẫn có thể tác động trừ đòn kết liễu. |
| Chí mạng | ×1,30 với đòn có quyền chí mạng. Không phải toàn bộ kỹ năng/nhát trúng đều được roll crit. |
| Khiên | Hấp thụ phần sát thương còn lại trước khi trừ HP; hết thời gian hoặc bị phá sẽ mất. |
| Khống chế | Hất tung, choáng, trói, làm chậm và khiêu khích có luật riêng; không phải mọi boss đều phản ứng như quái thường. |
| Projectile | Đạn có quỹ đạo; đánh thường Karma bám mục tiêu, Q Karma bay thẳng theo hướng đã bắn; Tường Gió Yasuo chặn đạn phù hợp. |
| Va chạm | Kỹ năng lướt không được dùng để chui qua địa hình rắn hay cổng khóa. Địa hình thường có cơ chế tránh kẹt dưới sàn. |
| Vực | Đèo/cầu nguy hiểm vẫn cho rơi xuống vực và chết; không cứu nhân vật vô điều kiện. |
| Bục | Bục một chiều có thể nhảy xuyên từ dưới lên và nhảy xuống; sàn rắn thì không. |
| Giao chiến | Trong trận boss/bot đang khóa, không thể dùng NPC/shop hoặc rời map để trốn; Yone xuất hồn phải nhập xác trước khi đổi vùng. |

## 4. Bộ kỹ năng theo tướng

**CD Q** có thể thay đổi theo cấp/tốc đánh. Các giá trị dưới đây là mốc cơ sở hoặc cố định như ghi chú; xem đồng hồ trong game để biết CD thực tế.

### <img src="public/assets/aistudio/yasuo-hud-portrait.png" width="36" alt="Yasuo"> Yasuo

| Icon | Kỹ năng | CD | Cơ chế / sát thương |
| :---: | :--- | :--- | :--- |
| <img src="public/assets/aistudio/yasuo-passive.png" width="32" alt="Yasuo P"> | Nội tại · Đạo Của Lãng Khách | Theo di chuyển | 1.200 px di chuyển thực để đầy Nộ, tạo khiên **3% HP tối đa**. Đi bộ/lướt hợp lệ hoặc vừa đánh vừa di chuyển được tính. Không tích thêm khi còn khiên; sau lần nhận đòn đầu, khiên còn tối đa 1,25s. Thanh Nộ hiển thị 100 khi khiên sẵn sàng. |
| <img src="public/assets/aistudio/image_aae412ae.png" width="32" alt="Yasuo Q"> | Q1 / Q2 | Tối thiểu 1,25s | Đâm trước mặt, tầm 128 px, **100% AD vật lý**. Trúng mới cộng tầng; tầng giữ 8s. |
| <img src="public/assets/aistudio/image_aae412ae.png" width="32" alt="Yasuo Q"> | Q3 | 1,25s | Bắn lốc, **135% AD vật lý**, tốc 576 px/s, tồn tại 0,65s; hất tung mục tiêu hợp lệ. |
| <img src="public/assets/aistudio/image_f4f11d62.png" width="32" alt="Yasuo W"> | W · Tường Gió | 8,5s | Dựng tường trước mặt 3,8s; chặn projectile phù hợp, không tạo miễn nhiễm mọi sát thương. |
| <img src="public/assets/aistudio/image_a2c359c0.png" width="32" alt="Yasuo E"> | E · Quét Kiếm | 0,75s trúng / 3s hụt | Lướt hướng đang nhìn 0,24s; **90% AD phép**, đánh dấu kẻ địch 3s, không gây E lặp lại lên cùng mục tiêu khi còn dấu. |
| <img src="public/assets/aistudio/image_a2c359c0.png" width="32" alt="Yasuo E"> <img src="public/assets/aistudio/image_aae412ae.png" width="32" alt="Yasuo Q"> | E-Q1 / E-Q2 | Theo Q | Q trong E thành xoáy bán kính 128 px, **120% AD vật lý**; trúng mới cộng tầng, không hất tung. |
| <img src="public/assets/aistudio/image_a2c359c0.png" width="32" alt="Yasuo E"> <img src="public/assets/aistudio/image_aae412ae.png" width="32" alt="Yasuo Q"> | E-Q3 | 1,25s | Xoáy **155% AD vật lý**, hất tung; tiêu tầng lốc. |
| <img src="public/assets/aistudio/image_0fc5ddfc.png" width="32" alt="Yasuo R"> | R · Trăn Trối | 14s | Mục tiêu bị hất tung trong **400 px**, gom mục tiêu gần trong 115 px, không phụ thuộc hướng đang nhìn. Chuỗi chém 0,96s với 40% + 40% + 50% + 75% AD, nhát cuối chí mạng, hồi khiên nội tại **4% HP tối đa**, giữ thêm 1s sau R nếu chưa vỡ. |
| <img src="public/assets/aistudio/image_0fc5ddfc.png" width="32" alt="Yasuo R"> | Sau R | 6s | Cường hóa sát thương hợp lệ ×1,20, tỉ lệ chí mạng 50%; không biến E phép thành vật lý. |

### <img src="public/assets/yone/portrait.png" width="36" alt="Yone"> Yone

| Icon | Kỹ năng | CD | Cơ chế / sát thương |
| :---: | :--- | :--- | :--- |
| <img src="public/assets/yone/passive.png" width="32" alt="Yone P"> | Nội tại / đánh thường | Theo tốc đánh | Hai nhát luân phiên vật lý/phép, mỗi nhát **74% AD**. Không có MP. |
| <img src="public/assets/yone/q.png" width="32" alt="Yone Q"> | Q1 / Q2 | Tối thiểu 1,25s | Đâm **100% AD vật lý**, tầm 172 px; trúng tích tầng 8s. |
| <img src="public/assets/yone/q.png" width="32" alt="Yone Q"> | Q3 | Tối thiểu 1,25s | Lao **182 px**, gió phía trước có tầm tiếp xúc 248 px, **150% AD vật lý**, hất tung. Nếu trúng mục tiêu đang khóa, kết thúc thì quay mặt về mục tiêu. |
| <img src="public/assets/yone/w.png" width="32" alt="Yone W"> | W · Trảm Hồn | 6s | Chém trước mặt tầm 153 px, **105% AD phép**. Trúng tạo khiên trong 2s, giá trị tăng theo số địch trúng (tối đa tính 3). |
| <img src="public/assets/yone/e-start.png" width="32" alt="Yone E"> | E · Xuất Hồn / Nhập Xác | 10s, sau nhập xác | Xuất hồn tối đa 4s; 0,1s đầu không thể bị chọn và nhận sát thương. Dùng lại về thân, gây lại **40% sát thương đã gây**. Kết liễu địch còn ≤7% HP tối đa nếu có dấu E; không kết liễu bù nhìn. |
| <img src="public/assets/yone/r.png" width="32" alt="Yone R"> | R · Đoạt Mệnh | 14s | Quãng lao 381 px, tầm chém 417 px. Sát thương gốc **235% × 0,66 AD** (155,1% AD), chia vật lý/phép sau xử lý một lần; gom mục tiêu trúng. |

### <img src="public/assets/aistudio/image_3bef3627.png" width="36" alt="Karma"> Karma

| Icon | Kỹ năng | CD | Cơ chế / sát thương |
| :---: | :--- | :--- | :--- |
| <img src="public/assets/ionia-allies/karma/icons/passive.png" width="32" alt="Karma P"> | Nội tại · Tụ Hỏa | — | Q/W thường trúng giúp giảm CD đang chạy của R **0,75s**; không hoàn CD bằng đòn cường hóa. |
| <img src="public/assets/stat-icons/attack.svg" width="32" alt="Đánh thường"> | Đánh thường | Theo tốc đánh | Đạn bám mục tiêu, sát thương vật lý; tầm 480 px. |
| <img src="public/assets/ionia-allies/karma/icons/q.png" width="32" alt="Karma Q"> | Q · Nội Hỏa | Cơ sở 3,2s, theo tốc đánh | Bắn thẳng; phạm vi chọn mục tiêu 520 px, **130% AP phép**, nổ vùng bán kính 74 px; không tự đổi hướng đuổi theo địch. |
| <img src="public/assets/ionia-allies/karma/icons/r.png" width="32" alt="Karma R"> <img src="public/assets/ionia-allies/karma/icons/q.png" width="32" alt="Karma Q"> | R-Q | Theo Q | **210% AP phép**, bán kính 125 px; nổ lần hai sau 0,75s thêm **80% AP** nếu địch còn trong vùng. |
| <img src="public/assets/ionia-allies/karma/icons/w.png" width="32" alt="Karma W"> | W · Chuyên Tâm | 6,5s | Dây liên kết trong 1,75s, tầm 360 px; 3 nhịp ×10% AP và nhịp cuối 55% AP = **85% AP**, choáng 0,75s nếu duy trì thành công. Rời tầm/chặn hợp lệ sẽ ngắt. |
| <img src="public/assets/ionia-allies/karma/icons/r.png" width="32" alt="Karma R"> <img src="public/assets/ionia-allies/karma/icons/w.png" width="32" alt="Karma W"> | R-W | Theo W | Có thể nối nhiều địch; 3 nhịp ×12% AP + 69% AP = **105% AP**, choáng 1,5s nếu duy trì thành công. |
| <img src="public/assets/ionia-allies/karma/icons/e.png" width="32" alt="Karma E"> | E · Linh Giáp | 5,5s | Khiên **10% HP tối đa** trong 2,25s; không tăng tốc ở bản này. |
| <img src="public/assets/ionia-allies/karma/icons/r.png" width="32" alt="Karma R"> <img src="public/assets/ionia-allies/karma/icons/e.png" width="32" alt="Karma E"> | R-E | Theo E | Khiên **15% HP tối đa** trong 2,25s, hồi **6% HP tối đa**; hỗ trợ đồng minh cầu trong bán kính 240 px khi phù hợp. |
| <img src="public/assets/ionia-allies/karma/icons/r.png" width="32" alt="Karma R"> | R · Kinh Mantra | 10s | Giữ cường hóa tối đa 7s; kỹ năng Q/W/E tiếp theo tiêu thụ Mantra; bộ đếm R bắt đầu khi dùng hết/hết hạn. |

### <img src="public/assets/aistudio/image_b3857438.png" width="36" alt="Shen"> Shen

| Icon | Kỹ năng | CD | Cơ chế / sát thương |
| :---: | :--- | :--- | :--- |
| <img src="public/assets/ionia-allies/shen/icons/passive.png" width="32" alt="Shen P"> | Nội tại · Lá Chắn Kiếm Khí | 10s | Dùng kỹ năng khi nội tại sẵn sàng tạo khiên **25 + 5% HP tối đa** trong 2s. Tác động kỹ năng hợp lệ có thể rút 4s CD nội tại. |
| <img src="public/assets/ionia-allies/shen/icons/q.png" width="32" alt="Shen Q"> | Q · Công Kích Hoàng Hôn | Cơ sở 4,2s, theo tốc đánh | Kéo Kiếm Hồn về; cường hóa 3 đòn đánh. Thường thêm **4% HP tối đa địch +20% AP phép**; mạnh nếu kiếm xuyên địch: **6,5% HP tối đa +30% AP**, tốc đánh ×1,5 và làm chậm 90% trong 0,25s khi kiếm cắt qua. |
| <img src="public/assets/ionia-allies/shen/icons/w.png" width="32" alt="Shen W"> | W · Bảo Hộ Linh Hồn | 7,5s | Vùng quanh Kiếm Hồn bán kính 86 px; chờ tối đa 2s để kích hoạt khi có đồng minh trong vùng, bảo hộ 1,75s, chặn đòn đánh thường phù hợp (không phải tất cả kỹ năng). |
| <img src="public/assets/ionia-allies/shen/icons/e.png" width="32" alt="Shen E"> | E · Vô Ảnh Bộ | 6,5s | Lướt theo hướng nhìn 0,24s; **35 + 9% phần HP tối đa vượt 700 + 15% AP phép**, khiêu khích 1,5s; hoàn 10 nội năng khi điều kiện trúng hợp lệ được đáp ứng. |
| <img src="public/assets/ionia-allies/shen/icons/r.png" width="32" alt="Shen R"> | R · Nhất Thống | 14s | Vận 3s, đồng minh ít HP theo % được khiên **20% HP tối đa +22% HP đã mất +5% AP** trong 5s, sau đó Shen dịch chuyển tới nếu không bị ngắt. |
| <img src="public/assets/ionia-allies/shen/icons/r.png" width="32" alt="Shen R"> | R khi không có đồng minh | Theo R | Chọn vị trí đáp an toàn; vận thành công hồi **15% lượng HP đã mất**, khiên **5% HP tối đa**, nếu không có chỗ đáp hợp lệ thì không tung. |

### <img src="public/assets/aistudio/image_a3e267bf.png" width="36" alt="Irelia"> Irelia

| Icon | Kỹ năng | CD | Cơ chế / sát thương |
| :---: | :--- | :--- | :--- |
| <img src="public/assets/irelia/icons/passive.png" width="32" alt="Irelia P"> | Nội tại · Tinh Thần Ionia | 6s giữ tầng | Tối đa 4 tầng; +6 AD và +5% tốc đánh mỗi tầng (đủ tầng +24 AD, +20% tốc đánh). Kỹ năng trúng cộng tối đa một tầng mỗi lần tung; đánh trúng tướng/boss làm mới thời gian hợp lệ. |
| <img src="public/assets/irelia/icons/q.png" width="32" alt="Irelia Q"> | Q · Đâm Kiếm | Cơ sở 3,8s, theo tốc đánh | Lướt tới địch trong vùng X 300 px, **120% AD vật lý**. Ưu tiên mục tiêu có dấu; tới phía bên kia rồi quay mặt về địch. Trúng dấu hoặc hạ địch → reset Q; trúng dấu chí mạng, tiêu dấu. Hạ bằng Q hồi 10% sát thương thực gây, tối đa 35 HP. Dùng tự do khi hụt lao 180 px. |
| <img src="public/assets/irelia/icons/w.png" width="32" alt="Irelia W"> | W · Vũ Điệu Thách Thức | 10s sau thả | Gồng tối đa 2,75s; giảm **80% sát thương vật lý/phép**, **40% chuẩn**. Thả gây sát thương vật lý từ **55% đến 135% AD**, tăng theo thời gian gồng; địch trúng được đánh dấu. Không phải khiên. |
| <img src="public/assets/irelia/icons/e.png" width="32" alt="Irelia E"> | E · Bước Nhảy Hoàn Vũ | 7,5s | Đặt hai lưỡi kiếm, lần 2 miễn MP; quá 2s tự đặt lần hai. Cắt theo đường nối thực tế, **105% AP phép**, choáng 1s và đánh dấu. |
| <img src="public/assets/irelia/icons/r.png" width="32" alt="Irelia R"> | R · Thanh Kiếm Tiên Phong | 14s | Phóng 4 lưỡi kiếm về trước, **85% AD phép mỗi lưỡi**. Trúng tạo tường hình U 2s, làm chậm mạnh 90% trong 0,5s đầu rồi 50% trong vùng; đánh dấu địch hợp lệ. |
| <img src="public/assets/irelia/icons/mark.webp" width="32" alt="Dấu Irelia"> | Dấu Q reset | 3s | W/E/R đặt dấu; Q tiêu dấu. Chọn mục tiêu có dấu để nối chuỗi Q, nhưng vẫn cần đủ MP. |

## 5. Bình, trang bị và kinh tế

| Icon | Vật phẩm | Mua | Tác dụng | Bán lại |
| :---: | :--- | ---: | :--- | ---: |
| <img src="public/assets/icon/poro_health_potion.png" width="40" alt="Bình máu Poro"> | Bình máu Poro | 35 vàng | Hồi **8–20% HP tối đa** trong 6s. | 11 vàng/bình mua |
| <img src="public/assets/items/mana-potion.png" width="40" alt="Bình hồi năng lượng"> | Bình hồi năng lượng | 40 vàng | Hồi **20–32% MP tối đa** trong 6s (chỉ Mana). | 13 vàng/bình mua |
| <img src="public/assets/items/champion-trial.png" width="40" alt="Thẻ Thử Tướng"> | Thẻ Thử Tướng | 600 vàng | Đổi sang tướng Campaign đã gặp trong 90s; chọn qua popup, tối đa 3 thẻ. | 200 vàng/thẻ mua |
| <img src="public/assets/stat-icons/armor.svg" width="40" alt="Linh Kiếm Hộ Thể"> | Linh Kiếm Hộ Thể | 180 vàng tại Shen | +10 giáp, +10 kháng phép khi trang bị. | 60 vàng |
| <img src="public/assets/items/doran-shield.png" width="40" alt="Khiên Doran"> | Khiên Doran | 450 vàng tại Shen, cấp ≥3 | Giảm sát thương theo % HP đã mất, chi tiết bên dưới. | 150 vàng |
| <img src="public/assets/items/doran-blade.png" width="40" alt="Kiếm Doran"> | Kiếm Doran | 450 vàng tại Irelia, cấp ≥3 | +10 AD và **2,5% hút máu toàn phần** khi trang bị. | 150 vàng |
| — | Kiếm Phiến Ionia (đã bỏ) | Không còn trong cửa hàng | Save cũ được hoàn 180 vàng cho mỗi bản sở hữu/thả hợp lệ khi chuyển dữ liệu một lần; không tự đổi thành Kiếm Doran. | — |

| Cơ chế bình | Luật |
| :--- | :--- |
| Số lượng | Không còn giới hạn 5 bình. Mua bằng vàng theo nhu cầu; mỗi lần dùng trừ 1. |
| Nhịp hồi | 6 lần, mỗi giây một lần; tổng hồi không vượt HP/MP tối đa. CD dùng bình 1s; dùng tiếp hợp lệ nối thời gian hồi, không tạo hồi tức thì. |
| Nâng cấp | HP/MP nâng **riêng** tại Karma; mỗi bậc +1 điểm %, không tăng sức chứa, không tự nâng bình còn lại. |
| Giá từng bậc | 1.000, 2.000,…12.000 vàng cho từng bậc riêng. Tổng từ mức gốc tới tối đa: 78.000 vàng mỗi loại. |
| Quà bắt đầu | Karma tặng 2 bình HP một lần; bình tặng không bán lại. |
| Hồi khi thử tướng | Chỉ dùng MP khi đang ở dạng Karma/Irelia. Yasuo không dùng bình MP để đầy Nộ. |
| Đổi/trang bị | Mở ba lô/avatar, chọn dùng, đeo, tháo hoặc thả. Trang bị không có hiệu lực khi chỉ nằm trong kho. |
| Mua / bán | Cửa hàng có tab mua và bán; giá bán bằng 1/3 giá mua, làm tròn xuống; chỉ số bình mua còn sở hữu được bán. |

### <img src="public/assets/items/doran-blade.png" width="36" alt="Kiếm Doran"> Kiếm Doran: hút máu toàn phần

| Tình huống | Quy tắc |
| :--- | :--- |
| Đánh thường / kỹ năng | Hồi **2,5% sát thương đã tính sau phòng thủ và các giảm sát thương tương ứng** do player gây ra, cả vật lý, phép, chuẩn; tính cả phần khiên hấp thụ, vượt HP còn lại của địch, bù nhìn và nhiều địch. |
| Ngoại lệ | Không hồi vượt HP tối đa. Đòn kết liễu đặc biệt không phải nguồn hút máu thông thường. |
| Ví dụ | Gây 10.000 sát thương đã tính thì hồi 250 HP, kể cả địch còn ít HP hơn, trừ phần hồi vượt HP tối đa của người chơi. |
| Tháo trang bị | Mất cả +10 AD và hiệu quả hút máu cho tới khi trang bị lại. |

### <img src="public/assets/items/doran-shield.png" width="36" alt="Khiên Doran"> Khiên Doran: giảm sát thương chính xác

| Tình huống | Quy tắc |
| :--- | :--- |
| Vật lý hoặc phép | Mỗi 1% HP đã mất giảm 1 điểm sát thương mỗi đòn; tối đa **40%** sát thương sau phòng thủ. |
| Chuẩn (kể cả echo) | Mỗi 1% HP đã mất giảm 0,5 điểm sát thương; tối đa **20%** sát thương. |
| Cách tính | Lấy phần trăm HP đã mất nguyên (làm tròn xuống), tính mức giảm và giới hạn, rồi làm tròn xuống điểm giảm. Áp dụng sau phòng thủ/giảm sát thương W Irelia, trước khiên. |
| Ví dụ 1 | Còn 50% HP, nhận 100 sát thương vật lý sau phòng thủ → giảm min(50,40)=40, nhận **60** trước khiên. |
| Ví dụ 2 | Còn 50% HP, nhận 100 sát thương chuẩn → giảm min(25,20)=20, nhận **80** trước khiên. |
| Ví dụ 3 | Còn 90% HP, nhận 100 phép → giảm 10, nhận **90** trước khiên. |
| Ngoại lệ | Không giảm đòn kết liễu. Đầy HP không được giảm thêm. |

## 6. Campaign, nhiệm vụ và hồi sinh

| Nội dung | Cách chơi |
| :--- | :--- |
| Tuyến Campaign | Yasuo là nhân vật chính; 9 map: Đèo Gió Hoang Vắng → Cầu Gió Ionia → Làng Cổ Ionia → Rừng Linh Hồn → Đền Ba Chuông Gió → Thác Linh Thủy → Cổng Biên Ionia → Pháo Đài Noxus → Phế Tích Shurima. |
| Điều kiện map | Cấp mở các chặng lần lượt 1, 2, 3, 3, 8, 9, 10, 10, 20; cần hoàn thành nhiệm vụ/mốc trước, không chỉ đạt cấp. |
| Nhiệm vụ | Biểu tượng và nhật ký hướng dẫn; quest chính tự thưởng vàng, EXP khi hoàn thành. Xem [campaign.md](campaign.md) nếu cần chi tiết có spoiler. |
| Atakhan | Trận phối hợp trên Cầu Gió, ba phase; cầu có độ bền, đòn phá cầu gây sụt độ bền, cầu cạn hoặc player hết HP là thua. Đồng minh hỗ trợ nhưng player phải tham gia gây sát thương. Thắng nhận 200 vàng +80 EXP, mở làng. |
| Đền | Gặp Shen, đọc gợi ý và giải chuông đúng thứ tự. Rung sai reset chuông, không mất HP. Có quái gác để farm. |
| Thác | Dây leo, đường đỉnh và đường chân thác; tới mốc phía đông để hoàn thành. Nước dưới hang làm chậm bước chân. |
| Cổng biên | Gặp Irelia, dọn 7 lính tại 3 chốt khác nhau. Không tính lại cùng một vị trí; xong mới đi Noxus. |
| EXP theo vùng | Đèo/cầu/làng ×1; rừng ×8; đền ×10; thác ×12; cổng biên ×14; Noxus ×32; Shurima ×64. Một số quest đặc biệt có thưởng cố định. |
| Quái và vàng | Quái thường hồi sinh để farm; vàng rơi cần nhặt. Đợt dọn cầu/cổng biên lưu theo vị trí; boss không phải quái farm lặp vô hạn. |
| Chết | Giữ cấp, EXP, trang bị; mất một phần vàng dưới dạng túi tại vị trí có nền an toàn. Có thể tới gần nhặt lại trước lần chết tiếp theo. |
| Vàng mất theo cấp | Cấp 1–5: 20%; mỗi 5 cấp thêm 2 điểm %, tối đa 30% từ cấp 26. Chết lần nữa thay túi cũ. |
| Hồi sinh | Đèo/cầu có diễn biến thử lại riêng; vùng thường hồi sinh tại làng nếu đã mở. |
| Lưu game | Tiến độ Campaign lưu cục bộ theo trình duyệt; không phải tài khoản cloud. Không xóa dữ liệu trình duyệt nếu muốn giữ tiến độ. |
| Kết thúc | Hoàn thành nhiệm vụ Azir hiện tại để chiến thắng; có thể tiếp tục khám phá. |

## 7. Dev Mode, bot và giao diện

| Hạng mục | Cách sử dụng |
| :--- | :--- |
| Dev Mode | Chế độ tập riêng, chọn 5 tướng Yasuo/Yone/Karma/Shen/Irelia; không mang vàng, vật phẩm và tiến độ Dev sang Campaign. |
| Cấp độ | Mặc định 30; cho nhập 1–9.999, bot luyện tập theo cấp. |
| Bình Dev | 99 HP, 99 MP đối với tướng Mana (Karma/Irelia). |
| Tập / đấu bot | Bật AI đối thủ, thử kỹ năng với bù nhìn/quái luyện tập, đổi map bằng panel. Có tùy chọn bất tử, bỏ hồi chiêu, tốc thời gian. |
| Bù nhìn | Không farm EXP/vàng; dùng giá trị HP hữu hạn làm cơ sở tính kỹ năng theo % máu thay vì Infinity. |
| Xem animation | Chọn pose tướng ngay trên nhân vật trong map, không dùng canvas phụ; chọn Tự động để trả về gameplay. |
| Bot | Dùng thuật toán di chuyển chung lên/xuống địa hình, tự đấu offline và đo tỷ lệ thắng, hành vi, lỗi. Bot chỉ được cập nhật policy mới sau đánh giá; không bảo đảm bất bại. |
| Thu dữ liệu | Không thu hành vi người chơi qua Vercel/Drive. Tập dữ liệu tự đấu được tạo offline từ bot, không phải nhật ký người chơi Campaign. |
| Kỹ năng mobile | Badge chi phí ở góc dưới phải, số CD ở chính giữa. Trạng thái gồng/khiên/dấu kỹ năng có icon và thời gian tương ứng. |
| Version / âm thanh | Version nhỏ ở góc phải dưới màn hình chính, Cài đặt; trong trận hiển thị trên desktop. Chỉnh âm lượng tổng và hiệu ứng/lồng tiếng trong Cài đặt. |

