# Nhật ký cập nhật

Đọc theo ngày mới nhất trước. Trong mỗi nhóm, dòng mới nhất nằm trên; nếu cùng một tính năng được chỉnh nhiều lần, ưu tiên dòng mới hơn. Nội dung lịch sử được giữ để đối chiếu, không đồng nghĩa mọi giá trị cũ vẫn còn hiệu lực.

**Ký hiệu:** 🟢 **Buff** = mạnh hơn · 🔴 **Nerf** = yếu hơn · 🔵 **Cập nhật** = tính năng/thay đổi · 🟠 **Sửa lỗi** · 🟣 **Thử nghiệm** (chưa phải kết quả chính thức). Con số **cũ → mới** được in đậm.

**Chi tiết từng tướng:** [Yasuo](update/yasuo.md) · [Yone](update/yone.md) · [Karma](update/karma.md) · [Shen](update/shen.md) · [Irelia](update/irelia.md).

## 23/12/2026 · v0.2.4

| Nhóm | Loại | Mục | Thay đổi người chơi thấy |
| :--- | :--- | :--- | :--- |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Shen chạy khi có Q** | Thêm 5 frame cầm Linh Kiếm lúc chạy khi còn cộng dồn Q; tự trở về hoạt ảnh thường khi hết cộng dồn. Nhảy dùng pose trên không của bộ tương ứng. Không đổi tốc độ hoặc chỉ số. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **W Shen tan biến** | Nội suy các frame cuối và giảm độ sáng/độ đục của cả hai lớp trong 0,24 giây cuối, không biến mất đột ngột. Giữ nguyên asset, tâm vòng và thời gian chặn đòn. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **W Shen 2.5D** | Effect vòng linh lực 2.5D mới, tách lớp sau nhân vật và vòng trước chân; tâm cố định, hiện lập tức, không đổi cơ chế. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **W Shen mới** | Thay hình vùng linh lực mới, bỏ thời gian bung hiệu ứng **0,10 → 0 giây**; vòng đáy đứng yên, mái xoáy và tan dần. Giữ nguyên thời gian chặn đòn. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **W Shen mới** | Thay vòm W bằng bộ 8 frame mới; căn cùng một tâm, chân vòng giống từng pixel, chuyển mềm giữa mái và chân, giữ tốc độ mở 0,10 giây. |
| **Hình ảnh & âm thanh** | 🟠 **Sửa lỗi** | **Chân vòm W Shen** | Tách chân vòng thành một lớp cố định, chỉ hoạt ảnh phần mái vòm; chân vòng không co giật khi mở, duy trì hoặc tan biến. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **W Shen nhanh hơn** | Vòm W mở trong **0,24 → 0,10 giây**; giữ nguyên thời gian chặn đòn và tan biến. |
| **Hình ảnh & âm thanh** | 🟠 **Sửa lỗi** | **Vòm W của Shen** | Căn chung tâm và bán kính nền cho 8 frame; vùng W không nhấp nhô theo kiếm, dùng tọa độ thật của linh kiếm và neo đáy tại mũi kiếm chưa dao động. Không đổi cơ chế. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Linh kiếm Shen** | Linh kiếm đứng thẳng, mũi kiếm hướng xuống, lơ lửng nhẹ theo trục dọc; không xoay nghiêng kể cả khi Q kéo về. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Remodel Shen** | Thay toàn bộ model bằng sprite chibi mới: đứng, chạy, trúng đòn, ngã gục, 2 đòn thường và 2 đòn Q cường hóa, đủ Q/W/E/R, linh kiếm 5 frame và vùng W 8 frame. Toàn bộ asset mới WebP lossless; xóa model và linh kiếm cũ. Nhảy tái dùng pose trên không của bộ chạy mới. Giữ nguyên chỉ số và cơ chế. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Avatar Zed** | Thay ảnh đại diện Zed bằng ảnh 300×300 mới; giữ nguyên icon nội tại, kỹ năng và model. |
| **Sửa lỗi / AI** | 🟠 **Sửa lỗi** | **Khiêu khích của Shen** | Địch bị khiêu khích quay mặt, áp sát và dùng đòn đánh thường thật (hoạt ảnh, đạn với tướng/quái tầm xa). Không dùng kỹ năng khác; vẫn tôn trọng hồi đòn đánh và khống chế cứng. Khiêu khích vẫn hoạt động khi AI Dev tắt, không phá trạng thái đóng băng của panel. |
| **Giao diện** | 🟠 **Sửa lỗi** | **Khiêu khích trên đầu địch** | Chỉ hiện icon Khiêu khích và chữ Khiêu khích trong thời gian hiệu lực; bỏ vòng đồng hồ, số đếm và chữ nổi trùng. Status bar giữ vòng quét và thời gian như cũ. |
| **Sửa lỗi / Giao diện** | 🟠 **Sửa lỗi** | **Shen E và Khiêu khích** | Tách sát thương, dấu E và giảm hồi chiêu riêng của Yasuo khỏi dịch chuyển tướng khác. Shen E chỉ đánh một lần bằng kỹ năng riêng; khiêu khích dùng icon mới, thời gian thực với vòng quét trên HUD player/địch và trên đầu địch. Không đổi thông số E. |
| **Cơ chế / AI** | 🔵 **Cập nhật** | **Shen R tự dùng toàn bản đồ** | Bỏ giới hạn ngang 660 px và dọc 290 px cho R self; chọn điểm đáp an toàn xa nhất trên toàn map hiện tại, kể cả bậc cao. Người chơi và bot không vượt cổng khóa, không đổi map; cách địch ít nhất 250 px. Giữ hồi máu, khiên và R đồng minh. |
| **Campaign** | 🔵 **Cập nhật** | **Nhiệm vụ Starter Làng Ionia** | 4 nhiệm vụ phụ nhận khi nói chuyện với Hayun, Karma, Shen, Irelia; mua đúng Giày thường/Nhẫn/Khiên/Kiếm Doran nhận một lần +100 vàng và +100 EXP/món. Có nút mở shop trong hội thoại, giữ quà Poro và giới hạn một ô Starter. Không khóa chính tuyến. |
| **Cơ chế / AI** | 🔵 **Cập nhật** | **Shen R tự dùng** | Khi không có đồng minh, Shen luôn chọn điểm đáp an toàn xa nhất so với vị trí hiện tại (không chọn ngẫu nhiên); áp dụng player và bot. Giữ giới hạn ngang 660 px, dọc 290 px, cách địch ít nhất 250 px; không vượt cổng khóa, không đổi hồi máu, khiên hoặc R cứu đồng minh. |
| **Sửa lỗi / Cơ chế** | 🟠 **Sửa lỗi** | **Yasuo R và Nộ** | R nạp đầy Nộ; nếu không chịu sát thương, khiên 4% hết thời gian chỉ trở về khiên thường 3%, giữ nguyên 100 Nộ. Chỉ tiêu Nộ khi khiên thực sự hấp thụ sát thương; không cộng dồn, không tái tạo khiên sau khi đã dùng. Sửa cả bot, HUD hiện Nộ thật. Khắc phục trừ khiên bot hai lần sau merge. |
| **Giao diện** | 🔵 **Cập nhật** | **Icon hút máu** | Dùng chung icon hút máu mới cho hút máu, hút máu phép và hút máu toàn phần; không đổi cơ chế hoặc chỉ số. |
| **Sửa lỗi** | 🟠 **Sửa lỗi** | **Tương thích Zed sau merge** | Khôi phục build: icon Q/W/E/R Zed, bỏ import fullscreen cũ, thêm khai báo tài nguyên và preview Zed, cấu hình trang bị Dev khi có hệ trang bị mới. Self-play giữ 5 tướng đã hỗ trợ, chưa đánh giá AI Zed. Không sửa chỉ số hay kỹ năng Zed. |
| **Giao diện** | 🟠 **Sửa lỗi** | **Lưới ba lô** | Ba lô 8×8 ô vuông sát đều theo cả hai chiều, thu gọn chiều rộng popup, bỏ vùng cuộn riêng của lưới. Giữ 64 ô/trang, 2 trang và 6 ô trang bị. |
| **AI / Self-play** | 🔵 **Cập nhật** | **Phản xạ E Yone, đối sách Irelia** | Yone dùng E né đòn đã tung sắp trúng trong đúng 0,1 giây không thể chọn; không dùng khi không có thời cơ. Irelia Dev có đối sách riêng khi gặp Yone. Công cụ self-play thêm mốc level, R Shen và E hồi về Yone. Không buff chỉ số. |
| **Giao diện / HUD** | 🔵 **Cập nhật** | **Đồng hồ status** | Tất cả hiệu ứng có thời hạn dùng vòng quét chung và số thời gian ở giữa icon. Đồng bộ Lưỡi hái, giày, Mũ Doran, Q3 và khống chế; số stack/vàng phụ ở góc, không đổi cơ chế. |
| **Irelia / AI** | 🔵 **Cập nhật** | **Combo bot và R** | Bot tận dụng R ở khoảng cách gần, giữ W theo nguy cơ đến 0,65 giây, theo hướng mục tiêu khi Q/R sắp ra đòn. Sửa R bot tính đủ các lưỡi trúng như player, không đổi hệ số kỹ năng. Bổ sung R vào self-play. |
| **Cân bằng / Cơ chế** | 🔵 **Cập nhật** | **Tốc độ đánh** | Giảm khoảng cách đòn đánh 3 ms/cấp; trần tổng 2,5 đòn/giây (400 ms), không có trần riêng theo cấp. Yasuo Lv168 chạm trần khi không đồ. Áp dụng chung player, bot, đồng minh và HUD. |
| **Cân bằng / Cơ chế** | 🔵 **Cập nhật** | **Lưỡi hái theo chênh cấp** | So cấp player với cấp gốc quái (không dùng cấp tự scale): chênh 0–1 cấp +4 vàng, 2–3 +3, 4–5 +2, từ 6 cấp +1; boss gấp ba, tối đa +12. Quái cao cấp hơn vẫn nhận mức tối đa. Không đổi công hoặc giá. |
| **Cân bằng** | 🟢 **Buff** | **Lưỡi hái** | Vàng thưởng khi hạ quái **2 → 4**, boss **6 → 12**. Giữ giá 650 vàng, +15 Công vật lý và giới hạn nhóm T2. |
| **Giao diện** | 🟠 **Sửa lỗi** | **Player / Cài đặt mobile** | Thu gọn tab chỉ số, header và các ô đồ đang mang; popup Cài đặt có chiều cao rõ theo viewport, phần nội dung cuộn độc lập để đủ ba mục âm thanh trên iPhone. |
| **Cơ chế / Giao diện** | 🔵 **Cập nhật** | **6 ô trang bị** | 5 ô trang bị linh hoạt, 1 ô Giày riêng. Không gắn vị trí cố định Starter/T2; giới hạn mỗi nhóm một món vẫn giữ. |
| **AI / Kiểm thử** | 🟣 **Thử nghiệm** | **Self-play có trang bị** | Cả hai bên dùng build phù hợp và 99 bình hồi phục theo tài nguyên; hỗ trợ đối chứng có/không trang bị hoặc đổi từng build. Không thay policy tự động. |
| **AI / Dev** | 🟢 **Buff** | **Trang bị bot** | Bot Dev chọn một build theo tướng, đủ Starter/Giày/T2 ở Lv10, đúng giới hạn cấp. Yasuo: Kiếm Doran/Lưỡi hái/Phàm Ăn; Yone: Kiếm Doran/Lưỡi hái/Bất Tử; Irelia: Kiếm Doran/Mũ Doran/Giày Bạc; Karma: Nhẫn Doran/Phong ấn hắc ám/Khai Sáng; Shen: Khiên Doran/Mũ Doran/Nhanh Nhẹn. Chỉ số và hiệu ứng tác động trong đấu thật; hiện item trên HUD địch. |
| **Dev** | 🔵 **Cập nhật** | **Bình hồi phục** | Người chơi và bot Dev bắt đầu với 99 HP, tướng dùng Mana có 99 MP; giới hạn 99 mỗi loại, reset trận nạp lại, bot tự dùng khi cần và hồi trong 6 giây. Campaign vẫn mua bình không giới hạn. |
| **Giao diện** | 🔵 **Cập nhật** | **Ba lô gọn** | Header và ô chỉ số nhỏ gọn, 8 cột đồ trải đều toàn bộ chiều ngang trên PC, nút chuyển trang ở dưới lưới. Giữ 64 ô mỗi trang và 6 ô trang bị. |
| **Giao diện / Cơ chế** | 🔵 **Cập nhật** | **Trang bị và ba lô** | Tối đa 6 ô mang trên người tính cả Giày, mỗi nhóm Starter/T2/Giày vẫn chỉ một món. Ba lô có 2 trang, mỗi trang 64 ô (128 ô hiển thị tổng); vật phẩm cùng loại vẫn xếp chồng. |
| **Giao diện** | 🔵 **Cập nhật** | **Hiệu ứng mua item** | Mua/nâng cấp thành công: icon vật phẩm tại shop chạy vòng quét theo chiều kim đồng hồ trong 0,25 giây giống status bar; không khóa mua tiếp, giao dịch thất bại không phát hiệu ứng. |
| **Trang bị** | 🟢 **Thêm mới** | **5 giày nâng cấp** | Phàm Ăn, Khai Sáng, Nhanh Nhẹn, Bất Tử, Bạc tại Hayun từ Lv10, nâng từ Giày thường 1.000&nbsp;&#8288;<img src="public/assets/icons/money_icon.svg" width="14" alt="vàng">; mua thẳng 1.400&nbsp;&#8288;<img src="public/assets/icons/money_icon.svg" width="14" alt="vàng">. Xem chỉ số trong ITEMS.md. |
| **Giao diện** | 🔵 **Cập nhật** | **Shop giày** | Hiển thị toàn bộ lựa chọn, mờ khi không đủ điều kiện; tooltip cho biết giá nâng cấp và nguyên liệu. Buff giày khi hạ địch hiện icon đếm ngược ở status bar. |
| **Cơ chế** | 🔵 **Cập nhật** | **Giày** | Hút máu toàn phần tạm thời, giảm hồi chiêu/giảm vàng rơi, kháng hiệu ứng, sát thương kỹ năng lên unit/boss và độ cao nhảy hoạt động theo trang bị. |

## 23/12/2026 · v0.2.3

| Nhóm | Loại | Mục | Thay đổi người chơi thấy |
| :--- | :--- | :--- | :--- |
| **Giao diện** | 🔵 **Cập nhật** | **Status trang bị T2** | Lưỡi hái hiện icon và vàng thưởng +2/+6 trong 1,5 giây sau khi hạ mục tiêu có thưởng thật; Mũ Doran hiện số stack 0–30 khi đang đeo. |
| **Cân bằng** | 🔵 **Cập nhật** | **Ô T2** | Lưỡi hái, Phong ấn hắc ám và Mũ Doran dùng chung một ô T2; có thể sở hữu cả ba, chỉ một món có hiệu lực. Starter và Giày độc lập. |
| **Trang bị** | 🟢 **Thêm mới** | **Mũ Doran** | Shen bán **650&nbsp;<img src="public/assets/icons/money_icon.svg" width="14" alt="vàng">**, Lv10+, +10 Giáp/Kháng phép, +100 HP. Nhận sát thương thực tế +0,5 mỗi loại (hồi nội tại 0,5s), tối đa +15; sau 6s không trúng đòn mất dần trong 2s. |
| **Cân bằng** | 🟢 **Buff** | **Khiên Doran** | Thêm **+3 Giáp và +3 Kháng phép** khi đang trang bị; giữ nguyên giá và hiệu ứng giảm sát thương theo HP đã mất. |
| **Giao diện** | 🔵 **Cập nhật** | **Tooltip vật phẩm** | Hover hoặc focus vào icon trong cửa hàng (mua/bán), ba lô và ô trang bị để xem tên, chỉ số, hiệu ứng, cấp yêu cầu và giá thực tế; chạm trên mobile để xem chi tiết. |
| **Giao diện** | 🔵 **Cập nhật** | **Phong ấn hắc ám** | Status bar hiển thị icon kèm số stack (0–60) khi đang đeo. Tháo trang bị ẩn icon; tooltip cho biết SMPT đã tích. |
| **Trang bị** | 🟢 **Thêm mới** | **Phong ấn hắc ám** | Karma bán **650&nbsp;<img src="public/assets/icons/money_icon.svg" width="14" alt="vàng">**, Lv10+, +15 SMPT, +50 HP. Hạ quái +0,5 SMPT, boss +1,5 SMPT, tối đa +30 SMPT tích lũy. Gỡ giữ stack; chết, bán hoặc thả mất stack. |
| **Trang bị** | 🟢 **Thêm mới** | **Lưỡi hái** | Irelia bán **650&nbsp;<img src="public/assets/icons/money_icon.svg" width="14" alt="vàng">**, Lv10+, +15 Công vật lý; hạ quái +2&nbsp;<img src="public/assets/icons/money_icon.svg" width="14" alt="vàng">, hạ boss +6&nbsp;<img src="public/assets/icons/money_icon.svg" width="14" alt="vàng">. Chỉ một Lưỡi hái được trang bị; không thưởng vàng trong Dev Mode. |
| **Trang bị** | 🔵 **Cập nhật** | **Giày thường** | Hayun bán **400&nbsp;<img src="public/assets/icons/money_icon.svg" width="14" alt="vàng">**, cấp 3+, **+10 tốc độ di chuyển**. Có một ô Giày riêng, đeo cùng một Starter; không cộng dồn giày và không thay đổi quãng lướt/lực nhảy. |
| **Tài liệu** | 🟠 **Sửa lỗi** | **Cột giá ITEMS** | Mở rộng cột mua/bán để số tiền và icon vàng cùng dòng như bảng nâng cấp, giữ giá ở dạng text. |
| **Giao diện** | 🟠 **Sửa lỗi** | **Icon giá vàng** | Số vàng đứng trước icon, giá và icon cùng hàng trong shop và các bảng tài liệu. |
| **Cân bằng** | 🔴 **Nerf** | **Một ô Starter** | Ba món Doran dùng chung một ô. Có thể mua và giữ cả ba; đổi món sẽ tự đưa món cũ về ba lô, chỉ món đang đeo có hiệu lực. Save cũ giữ một món, không mất các món khác. |
| **Cân bằng** | 🔴 **Nerf** | **Giá bình HP/MP theo bậc** | Mỗi bậc nâng của từng loại bình tăng giá mua **10&nbsp;&#8288;<img src="public/assets/icons/money_icon.svg" width="14" alt="vàng">**. HP **35 → 155&nbsp;&#8288;<img src="public/assets/icons/money_icon.svg" width="14" alt="vàng">**, MP **40 → 160&nbsp;&#8288;<img src="public/assets/icons/money_icon.svg" width="14" alt="vàng">** ở bậc 12. Bán lại bằng 1/3 giá thực trả từng bình; không tự tăng giá bán của bình cũ. |

## 23/12/2026 · v0.2.2

| Nhóm | Loại | Mục | Thay đổi người chơi thấy |
| :--- | :--- | :--- | :--- |
| **Cân bằng** | 🔴 **Nerf** | **Bình hồi Mana** | Lượng hồi gốc **20% → 10% MP** trong 6 giây, tối đa khi nâng đủ 12 bậc **32% → 22%**. Giữ số bình, giá, bậc nâng đã mua và nhịp hồi; không đổi bình HP. |
| **Giao diện** | 🔵 **Cập nhật** | **Shop gọn và tránh HUD** | Thu gọn header, tab, giá, lưới và thao tác mua/bán/nâng cấp. Cửa hàng tự chừa ít nhất 16px dưới HUD người chơi, dành chỗ cho điều khiển cảm ứng; chỉ cuộn khi thực sự thiếu chỗ. |
| **Trang bị** | 🔵 **Cập nhật** | **Nhẫn Doran** | Karma bán **450 vàng, cấp 3+**, +10 SMPT; gây sát thương kích hoạt hồi 3 MP sau 5 giây, không cộng dồn hoặc làm mới thời gian. Chỉ hồi Mana. |
| **Trang bị** | 🔵 **Cập nhật** | **Danh mục** | Bỏ Linh Kiếm Hộ Thể, hoàn 180 vàng cho bản sở hữu cũ. Thẻ Thử Tướng ngừng bán mới; thẻ cũ vẫn dùng được. |
| **Giao diện** | 🔵 **Cập nhật** | **Shop không dừng game** | Vẫn di chuyển khi mở shop; tự đóng và hủy thao tác chưa xác nhận khi rời phạm vi NPC, giao chiến, chết hoặc chuyển vùng. |
| **Giao diện** | 🔵 **Cập nhật** | **Cửa hàng dạng lưới** | Cả 4 NPC hiển thị icon vật phẩm và giá theo lưới kiểu ba lô; chọn món để mua, bán, nâng cấp bình hoặc xác nhận số lượng. PC đặt bên trái, mobile căn giữa. |

## 23/12/2026 · v0.2.1

| Nhóm | Loại | Mục | Thay đổi người chơi thấy |
| :--- | :--- | :--- | :--- |
| **Trang bị / cơ chế** | 🔵 **Cập nhật** | **Kiếm Doran** | Irelia bán Kiếm Doran **450 vàng, cấp 3+**, +10 Công, +2,5% hút máu toàn phần tính trên sát thương sau phòng thủ, gồm khiên, bù nhìn và damage dư. Bỏ Kiếm Phiến Ionia; hoàn giá mua cũ cho save đã sở hữu. |
| **Sửa lỗi** | 🟠 **Sửa lỗi** | **Mở shop bằng P / HUD NPC** | P mở shop cạnh NPC, kể cả khi bảng Dev đang mở nếu không nhập liệu. F vẫn tương tác; khi giao tranh ẩn lời nhắc NPC và không bật thông báo chắn màn hình. |
| **Cơ chế** | 🔵 **Cập nhật** | **Khiên Doran / bán vật phẩm** | Shen bán Khiên Doran **450 vàng, cấp 3+**. Không tăng chỉ số; mỗi 1% HP đã mất giảm 1 sát thương vật lý/phép hoặc 0,5 chuẩn, trần 40%/20% mỗi đòn, không giảm kết liễu. Mọi shop có tab Bán, giá gốc chia 3 làm tròn xuống; không bán quà miễn phí. |
| **AI & bot** | 🔵 **Cập nhật** | **Đồng minh Cầu Gió** | Irelia, Shen và Karma dùng trạng thái animation, hiệu ứng kỹ năng và nhịp quyết định chung với bot Dev; áp sát/giữ tầm, né vùng báo trước, lựa chọn khiên theo nguy hiểm và máu. Đòn đánh có thời gian thi triển và kiểm tra trúng thực tế, không tự kết liễu Atakhan thay người chơi. |
| **Giao diện** | 🟠 **Sửa lỗi** | **HUD Cầu Gió** | Thanh độ bền nằm ngay dưới thanh máu Atakhan, tách riêng trên cả điện thoại và máy tính. |
| **Cân bằng** | 🟢 **Buff** | **Atakhan – Phá cầu** | Ngoài hao mòn theo thời gian, vuốt trúng cầu giảm **1,65 điểm %**, nứt đất **1,35 điểm % mỗi vùng** (tối đa 3,5), bổ nhào **3,1 điểm %**. Né đòn vẫn cứu nhân vật nhưng không cứu cầu khỏi đòn đã trúng mặt cầu. |
| **Sửa lỗi** | 🟠 **Sửa lỗi** | **Đạn Karma** | Q và đòn thường xuất từ tay theo hướng nhìn; bù độ võng Cầu Gió khi hiển thị đường bay. Giữ tốc độ, sát thương và cơ chế bám mục tiêu. |
| **Sửa lỗi** | 🟠 **Sửa lỗi** | **Auto đánh trên điện thoại** | Chạm Đánh chọn mục tiêu hợp lệ đang thấy, áp sát an toàn và đánh tiếp nếu bật Tự đánh khi đổi mục tiêu. Chạm địch/đổi mục tiêu hoạt động bằng cảm ứng; di chuyển hoặc dùng kỹ năng vẫn hủy lệnh. |
| **Sửa lỗi** | 🟠 **Sửa lỗi** | **Hiệu ứng chiến đấu Cầu Gió** | Dây W thường/Mantra và khiên E của Karma bám đúng độ võng của từng nhân vật. Rà và đồng bộ các hiệu ứng tách khỏi model của Yasuo, Yone, Irelia, Shen; không đổi vật lý, hitbox hoặc chỉ số. |
| **Giao diện** | 🔵 **Cập nhật** | **Nhật ký nhiệm vụ** | Hai tab **Chưa hoàn thành / Đã hoàn thành**. Chỉ hiện nhiệm vụ đã nhận; ẩn toàn bộ tên, phần thưởng và số lượng nhiệm vụ chưa nhận. Nhiệm vụ cần làm trước lên đầu, lịch sử xếp mới hoàn thành trước, lưu thứ tự từ bản này. |
| **Giao diện** | 🟠 **Sửa lỗi** | **Xác nhận chơi mới** | Nếu đã có save, hỏi xác nhận trước khi ghi đè. Hủy hoặc Esc giữ nguyên toàn bộ tiến độ; nút Chơi lại sau chiến thắng cũng dùng chung cảnh báo. |
| **Giao diện** | 🔵 **Cập nhật** | **Cài đặt** | Chia ba tab Âm thanh / Chiến đấu / Điều khiển. Thanh danh mục và phiên bản cố định, nội dung cuộn riêng, công tắc rõ ràng và bố cục gọn trên cả máy tính lẫn điện thoại. |

## 23/12/2026 · v0.2.0

| Nhóm | Loại | Mục | Thay đổi người chơi thấy |
| :--- | :--- | :--- | :--- |
| **Cơ chế** | 🔵 **Cập nhật** | **Bình HP / MP** | Không còn giới hạn số bình; mua bằng vàng (**35 HP / 40 MP**), nhặt bình và lưu tiến độ không cắt số lượng. Nâng cấp độc lập chỉ tăng **+1%** lượng hồi trong **6 giây**, tối đa **20% HP / 32% MP**. Bỏ thưởng tăng số bình và phụ phí sức chứa cũ. Dev vẫn khởi tạo 99 bình phù hợp, không phải giới hạn. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Cổng Biên Ionia** | Sau Thác Linh Thủy, mở chặng Ionia thứ ba sau Yone; cấp 10+, Irelia giao chính tuyến, đánh 7 lính Noxus ở 3 chốt, không thêm boss. Chỉ mở đường sang Noxus sau nhiệm vụ. |
| **Sửa lỗi** | 🟠 **Sửa lỗi** | **Địa hình / NPC** | Sửa kẹt ở mép sàn lúc đi xuống; bỏ đường dẫn ảnh thương nhân không còn tồn tại. Luật rơi vực và chống xuyên vách của v0.1.9 vẫn giữ nguyên. |
| **Sửa lỗi** | 🟠 **Sửa lỗi** | **Hiển thị bình / Karma** | HUD và shop hiển thị số bình thực tế, không còn 99/2. Sửa chú thích W Mantra thành **105% AP**, không đổi công thức. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Sprite lossless / codec dự phòng** | 20 PNG lớn chuyển WebP lossless, giảm khoảng **6,43 MB**; đối chiếu RGBA từng pixel không mất chất lượng. Thêm 327 bản AAC/M4A dự phòng cho trình duyệt không hỗ trợ Ogg; chỉ tải codec phù hợp, giữ Ogg gốc. |
| **Tối ưu & kiểm thử** | 🔵 **Cập nhật** | **Tải màn hình chính** | Tách HUD, hội thoại và tài nguyên gameplay khỏi tải ban đầu, nạp khi bắt đầu chơi. JS tải đầu còn khoảng **299 kB** (trước khoảng 543 kB). |
| **Giao diện** | 🟠 **Sửa lỗi** | **PWA / tên hiển thị** | Cho phép dọc và ngang khi cài web app; dùng cách viết Runeterra ở giao diện và logo ảnh/video; giữ nguyên bố cục và hiệu ứng động, video nhẹ hơn. |

## 23/12/2026 · v0.1.9

| Nhóm | Loại | Mục | Thay đổi người chơi thấy |
| :--- | :--- | :--- | :--- |
| **Sửa lỗi** | 🟠 **Sửa lỗi** | **Kỹ năng lướt / địa hình** | Irelia Q, Yasuo E/R, Yone Q3/E/R, Shen E/R và các bot dùng kiểm tra vách, mép và điểm đáp. Cú lướt bị vách chắn sẽ dừng tại vách; sàn một chiều và việc xuống tầng hợp lệ vẫn hoạt động. Không đổi chỉ số hoặc hồi chiêu. |
| **Sửa lỗi** | 🟠 **Sửa lỗi** | **Rơi khỏi map** | Các map không có cơ chế chết do vực tự đưa nhân vật về sàn hợp lệ; giữ máu, vàng, cấp, nhiệm vụ và hồi chiêu. Luật chết/reset ở Đèo và Cầu Gió giữ nguyên. |

## 23/12/2026 · v0.1.8

| Nhóm | Loại | Mục | Thay đổi người chơi thấy |
| :--- | :--- | :--- | :--- |
| **Hình ảnh** | 🔵 **Cập nhật** | **Animation 14 quái** | Model mỗi quái có 16 hình vẽ độc lập: 4 idle, 4 di chuyển, 4 đánh, 4 trúng đòn. Hiển thị theo trạng thái thật, dùng chung renderer; không thay AI, sát thương, hitbox hoặc thêm canvas. |

## 23/12/2026 · v0.1.7

| Nhóm | Loại | Mục | Thay đổi người chơi thấy |
| :--- | :--- | :--- | :--- |
| **Hình ảnh** | 🔵 **Cập nhật** | **Model quái toàn bộ map** | 12 quái thường và boss Darius/Azir có model chibi 2.5D riêng. Giữ nguyên model Atakhan, Yone, bù nhìn; chỉ thay hình ảnh, không đổi hitbox, chỉ số hay AI. Model lắc nhẹ, nhún khi di chuyển, nghiêng chuẩn bị và chớp khi trúng đòn trong renderer hiện có. |

## 22/12/2026 · v0.1.6

| Nhóm | Loại | Mục | Thay đổi người chơi thấy |
| :--- | :--- | :--- | :--- |
| **Cân bằng** | 🟢 **Buff** | **Yone Q3 – Tầm gió** | Tầm gió trúng **225 → 248 px** (+10%); hiệu ứng gió rộng ngang thêm 10%, tiến xa thêm, giữ chiều cao; quãng lao của Yone vẫn **182 px**. Cả bot lẫn người chơi. |
| **Cơ chế** | 🟢 **Buff** | **Yone Q3** | Sau khi kết thúc cú lao, nếu trúng đúng mục tiêu đã khóa thì tự quay mặt về mục tiêu còn sống. Không đổi hướng giữa cú lao. |
| **Dev** | 🔵 **Cập nhật** | **Cấp độ thử nghiệm** | Mặc định 30, nhập trực tiếp hoặc tăng/giảm từ 1 đến 9999; giữ cấp khi đổi tướng, cập nhật bot tập cùng cấp. Campaign không đổi. |
| **Cân bằng** | 🔴 **Nerf** | **Irelia E / R** | Hồi E **7 → 7,5 giây**, hồi R **12 → 14 giây**; người chơi và bot đồng bộ. |
| **Cân bằng** | 🟢 **Buff** | **Yone W** | Hồi chiêu **7 → 6 giây**, không đổi sát thương hoặc khiên. |
| **Cơ chế** | 🔵 **Cập nhật** | **Yone E** | Ngay khi xuất hồn, không thể bị chọn và miễn sát thương **0,1 giây**; cả bot và người chơi. |
| **Hình ảnh** | 🔵 **Cập nhật** | **Yone Q3** | Dùng ảnh gió cong 8 frame phía trước khi lao; thêm cực quang chất liệu như Karma, màu đỏ, xoay quanh thân Yone 5 giây/vòng (lớp trước/sau) khi Q3 sẵn sàng. |
| **Giao diện** | 🔵 **Cập nhật** | **Vàng trong ba lô** | Icon đồng vàng giống HUD ở góc phải trên, ngoài lưới vật phẩm. |
| **Cân bằng** | 🟢 **Buff** | **Yone E – Nhập Xác** | Sát thương lặp lại **30% → 40%** tổng sát thương đã ghi dấu; giống nhau cho bot và người chơi. |
| **Cân bằng** | 🔴 **Nerf** | **Yone E – Kết liễu** | Ngưỡng kết liễu mục tiêu đã ghi dấu **8% → 7%** máu tối đa; bù nhìn vẫn không bị kết liễu. |
| **Giao diện** | 🔵 **Cập nhật** | **Dev · Xem Animation** | Bộ nút animation dùng chung cho Yasuo, Yone, Karma, Shen, Irelia; hiển thị trực tiếp trên nhân vật trong map như trước. Không thêm canvas hay vòng render, nút Tự động trở về chuyển động thật. |
| **Cân bằng** | 🟢 **Buff** | **Yone R – Đoạt Mệnh** | Tầm chém **390 → 417 px** (+6,9%), quãng lao **356 → 381 px** (+7%); người chơi và bot đồng bộ. Giữ sát thương, hồi chiêu và thời gian vận. |
| **Cơ chế** | 🟢 **Buff** | **Yasuo R – Tầm thi triển** | Tăng **285 → 400 px** cho cả bot và người chơi; mục tiêu hất tung hợp lệ không phụ thuộc hướng nhìn hay khung camera. |
| **Giao diện** | 🔵 **Cập nhật** | **Dấu E Yasuo** | Icon kỹ năng E 18 px trên đầu địch, không viền vàng, đồng hồ quét theo chiều kim đồng hồ từ 12 giờ; hết dấu thì biến mất, không hiện chữ E hay số giây. |
| **Cơ chế** | 🔵 **Cập nhật** | **Bình MP** | Hồi **6 nhịp trong 6 giây**; dùng lại sau 1 giây để nối thời gian hồi như bình HP. Nâng MP riêng tại Karma: mỗi lần +1%, tổng hồi **20% → 32%**, sức chứa **3 → 6 bình** (Dev: 99). Nâng HP không làm thay đổi MP và ngược lại. |
| **Cơ chế** | 🔵 **Cập nhật** | **Yasuo E** | Sát thương riêng từ E lướt là phép, qua kháng phép, giữ hệ số gốc; Q/EQ xoay vẫn vật lý. E không hưởng bonus xuyên giáp vật lý từ R. |
| **Cơ chế** | 🟢 **Buff** | **Yasuo R** | R hợp lệ tạo ngay khiên 4% máu tối đa, không cộng chồng, tiêu Nộ; giữ đến hết R + 1 giây nếu chưa vỡ. Người chơi và bot dùng chung công thức, khiên di chuyển vẫn 3%. |
| **Cơ chế** | 🔵 **Cập nhật** | **Dev** | Tướng dùng mana có 99 bình MP như bình HP, Campaign giữ giới hạn theo bậc bình (gốc 3 bình). |
| **Cơ chế** | 🔵 **Cập nhật** | **Shen R** | Status bar người chơi và bot địch có icon R đếm ngược 3 giây vận sức, biến mất khi kết thúc hoặc bị ngắt. |
| **Cơ chế** | 🔵 **Cập nhật** | **Nội tại Yasuo** | Bỏ hồi khiên theo giây. Di chuyển tích Nộ (thanh xanh), đủ 100 tạo ngay khiên bằng 3% máu tối đa. Khiên giữ tới đòn đầu rồi tồn tại tối đa 1,25 giây, hoặc hết khi bị phá. Nộ không dùng được bình mana. |
| **Cơ chế** | 🔵 **Cập nhật** | **Thẻ Thử Tướng** | Hayun bán với giá 600 vàng. Chọn tướng đã gặp trong chiến dịch để đổi bộ kỹ năng trong 90 giây; không có boss/quái. Yasuo mua và giữ được bình mana, nhưng chỉ uống được trong dạng tướng có mana. |
| **Cơ chế** | 🔵 **Cập nhật** | **Thoại NPC** | Bong bóng giấy gọn dùng font Beaufort hiện có, không khóa điều khiển. Bấm F hoặc chạm nút để qua câu; rời NPC thì tự đóng. Cutscene boss vẫn khóa như cũ. |
| **Cơ chế** | 🔵 **Cập nhật** | **Karma bán bình MP** | Mốc ban đầu: hồi 20% MP trong 5 giây, 40 vàng, tối đa 3 bình. **Đã đổi thời lượng và thêm nâng cấp ở dòng Bình MP phía trên.** Ô nhanh 2 chỉ hiện với tướng dùng mana. Yasuo mua để dành được; chỉ dạng có mana mới uống được. Icon Mana Potion cổ điển của Riot. |
| **Cơ chế** | 🔵 **Cập nhật** | **Độ bền cầu** | Trong trận có thanh độ bền, cho khoảng 90 giây giao chiến, dừng trong lúc thoại. Cầu về 0 thì đứt hai đầu và cả đội rơi; nghe Atakhan gào trước màn thua. Thất bại có thể thử lại ngay tại Cầu Gió, giữ cấp độ, trang bị và đợt quái đã dọn. Thắng vẫn giữ cảnh Atakhan bay đi. |
| **Cơ chế** | 🔵 **Cập nhật** | **Shen R khi solo** | Không có đồng minh thì vận sức 3 giây, dịch chuyển tới một sàn an toàn xa kẻ địch ít nhất 250 px. Khi đáp nhận khiên nhỏ bằng 5% máu tối đa và hồi 15% máu đã mất. Nếu không còn chỗ an toàn thì không dịch chuyển, không nhận hiệu ứng và không mất hồi chiêu. |
| **Cơ chế** | 🔵 **Cập nhật** | **Shen R** | Khiên đồng minh cộng thêm 5% Sức mạnh phép của Shen. Giữ nguyên phần tính theo máu tối đa và máu đã mất của người nhận. |
| **Cơ chế** | 🔵 **Cập nhật** | **Shen E** | Đổi sát thương vật lý thành sát thương phép. Giữ 35 + 9% phần máu tối đa vượt 700, thêm 15% Sức mạnh phép của Shen. Không đổi tầm lướt hoặc khiêu khích 1,5 giây. |
| **Cơ chế** | 🔵 **Cập nhật** | **Shen** | Thêm bao kiếm thép sau lưng, đòn thường dùng kiếm thép; khi Q còn cường hóa, Shen cầm một kiếm linh lực riêng trong khi Kiếm Hồn ngoài sân vẫn hiện. Giữ hình cường hóa hết đòn cuối. E chỉ lướt theo hướng đang quay mặt, kể cả khi khóa địch phía sau. Quái trúng E cũng bị khiêu khích; Q dùng cùng công thức sát thương lên tướng và quái. |
| **Cơ chế** | 🔵 **Cập nhật** | **Shen** | Ráp lại nội tại và Q/W/E/R theo cơ chế LoL, tinh chỉnh riêng cho game 2D. Kiếm Hồn có asset và vị trí riêng; 100 nội năng, hồi 5/giây. Khiên nội tại bằng 25 + 5% máu tối đa trong 2 giây, hồi 10 giây. Q kéo kiếm, làm chậm 90% trong 0,25 giây và chỉ tăng sát thương trên chính mục tiêu kiếm xuyên. W bảo hộ quanh kiếm, E khiêu khích, R tạo khiên và dịch chuyển đến đồng minh thay vì phát nổ. |
| **Cơ chế** | 🔵 **Cập nhật** | **Irelia Q** | Bỏ hồi 6% máu tối đa mỗi khi trúng. Chỉ hồi khi chính Q kết liễu: 10% sát thương đòn Q sau giảm trừ, tối đa 35 máu. |
| **Cơ chế** | 🔵 **Cập nhật** | **Karma** | Đánh thường hiển thị viên lửa xanh ngọc nhỏ, tròn, có ngọn lửa nhấp nhẹ phía trên. Vẫn bám mục tiêu và gây sát thương vật lý. Q thường và Q Mantra ngắm một lần rồi bay thẳng, không đuổi mục tiêu sau khi bắn; áp dụng cho người chơi và bot. |
| **Cơ chế** | 🔵 **Cập nhật** | **Karma Q – Bắn tự do** | Có mục tiêu hợp lệ thì giữ bám địch; nếu không, Q thường và Q Mantra bắn thẳng theo hướng nhìn, trong tầm Q. Đánh thường và W không đổi. |
| **Cơ chế** | 🔵 **Cập nhật** | **Karma R** | Nâng dải cực quang từ vòng xoáy dưới chân lên ngang đầu. |
| **Cơ chế** | 🔵 **Cập nhật** | **Karma R** | Thay nét sáng quanh người bằng rèm cực quang xanh ngọc có mép dưới sáng và tán dần lên trên. Giữ vòng lửa dưới chân. |
| **Cơ chế** | 🔵 **Cập nhật** | **Karma R** | Bỏ hào quang quanh thân, giữ vòng lửa dưới chân. |
| **Cơ chế** | 🔵 **Cập nhật** | **Karma R** | Thêm vệt hào quang xanh ngọc mảnh lên xuống quanh thân trong lúc Mantra sẵn; giữ vòng dưới chân. |
| **Cơ chế** | 🔵 **Cập nhật** | **Tài nguyên chiến đấu** | HUD và thanh trên quái/boss hỗ trợ mana, nội năng, nộ hoặc ẩn nếu không có. Bật mana cho Karma và Irelia (cả người chơi lẫn bot); kỹ năng thiếu mana không tung được, E2/W thả của Irelia không thu phí lần hai. |
| **Cơ chế** | 🔵 **Cập nhật** | **Karma W cường hóa** | Rải sát thương thành 3 nhịp 12% Sức mạnh phép đúng mốc của W thường (0,45 / 0,90 / 1,35 giây), rồi nổ 59% ở 1,75 giây. Tổng vẫn 95% mỗi mục tiêu so với 85% của W thường. Áp dụng cho người chơi và bot, giữ choáng 1,5 giây và Tường Gió. |
| **Cân bằng** | 🔴 **Nerf** | **Karma đánh thường** | Đạn đánh thường bay chậm hơn nhẹ: người chơi **640 → 590 px/s**, bot **680 → 625 px/s**. Giữ tầm đánh và sát thương; Q và Q Mantra không đổi. |
| **Giao diện** | 🔵 **Cập nhật** | **Phiên bản game** | Hiện phiên bản nhỏ ở **góc dưới bên phải màn hình chính** (cả điện thoại và máy tính) và trong Cài đặt; trong trận chỉ hiện góc dưới bên phải máy tính. |
| **Giao diện** | 🔵 **Cập nhật** | **NPC HUD** | Nút cửa hàng và trò chuyện dùng cùng lớp nền/viền/chữ. |
| **Giao diện** | 🔵 **Cập nhật** | **Ba lô** | Tăng kích thước ô từ 28/36 lên 42/54 px (desktop/mobile), chuyển 4 cột trên điện thoại hẹp để không tràn. |
| **Giao diện** | 🔵 **Cập nhật** | **Ba lô** | Thu mạnh ô đồ và ô trang bị về 28 px desktop / 36 px mobile; bố trí 5 cột x 2 hàng, badge số lượng nhỏ và luôn dùng kích thước cố định, không giãn theo chiều rộng modal. |
| **Giao diện** | 🔵 **Cập nhật** | **HUD Yasuo** | Khi khiên nội tại đang tồn tại, thanh Nộ vẫn xanh đầy 100/100; khiên vỡ/hết hạn thì hiển thị Nộ thực để tích lại, không đổi cơ chế tài nguyên. |
| **Giao diện** | 🔵 **Cập nhật** | **Ba lô** | Thu nhỏ lưới ô đồ khoảng 25%, Thẻ Thử Tướng mở dialog riêng để chọn và xác nhận. |
| **Giao diện** | 🔵 **Cập nhật** | **HUD mobile** | Bỏ nút toàn màn hình ở menu và trong game, bỏ popup/hook fullscreen; web app cài màn hình chính dùng standalone thay vì ép fullscreen. |
| **Giao diện** | 🟠 **Sửa lỗi** | **HUD mobile** | Căn số hồi chiêu vào tâm ô kỹ năng bằng lớp phủ độc lập, cỡ chữ 11 px; không còn bị ảnh icon đẩy ra mép hoặc cắt mất số thập phân. |
| **Giao diện** | 🔵 **Cập nhật** | **HUD mobile** | Hiển thị chi phí mana/nội năng ở badge tròn góc 5 giờ bên ngoài vùng cắt của icon kỹ năng; chiêu không tốn tài nguyên thì không hiện badge. Desktop, hồi chiêu và vùng bấm giữ nguyên. |
| **Giao diện** | 🔵 **Cập nhật** | **Mobile web** | Nút Đổi mục tiêu nằm ngay dưới Đánh; cùng quy tắc với phím backtick, chỉ đổi qua kẻ địch đang nằm trong màn hình. |
| **Giao diện** | 🔵 **Cập nhật** | **Giao diện điện thoại dọc** | Hiện máu và trạng thái tướng địch/boss ngay dưới thẻ người chơi. Giao diện ngang giữ vị trí cũ. |
| **Giao diện** | 🔵 **Cập nhật** | **Avatar và ba lô** | Gộp chỉ số, kỹ năng, trang bị đang mang và lưới vật phẩm vào cửa sổ avatar. Có dùng, trang bị/gỡ, thả và nhặt lại. Bỏ nút ba lô riêng; thay bằng nút Nhiệm vụ có badge số nhiệm vụ còn lại, không ghim danh sách trên HUD. |
| **Giao diện** | 🔵 **Cập nhật** | **Cài đặt** | Dùng chung cửa sổ Âm thanh/Điều khiển từ menu chính và Tạm dừng. Chuyển nút loa vào nhóm Âm thanh, gỡ nút loa riêng khỏi HUD. |
| **Giao diện** | 🔵 **Cập nhật** | **Màn hình chính** | Dùng ảnh dọc 9:16 riêng trên điện thoại khi dựng đứng. Bản ngang vẫn phát video nền và giữ hiệu ứng nút. |
| **Giao diện** | 🔵 **Cập nhật** | **Màn hình chính và Karma Q** | Dùng nền Khám phá Runetera động, tự lặp 8 giây và không đè thêm vệt logo lúc chạy. Thêm hai nét xé gió mảnh ở đầu đạn Q Karma. |
| **Giao diện** | 🔵 **Cập nhật** | **Màn hình chính** | Tăng sáng vệt quét chữ Khám phá Runetera, thêm quầng vàng nhẹ, bắt đầu ngay khi mở và lặp mỗi 3,2 giây. Nút menu cũng quét sáng một lần khi rê chuột hoặc nhận focus bàn phím. |
| **Giao diện** | 🔵 **Cập nhật** | **Màn hình chính** | Vệt sáng vàng quét từ trái sang phải chỉ trên chữ Khám phá Runetera và tự lặp; tắt khi hệ thống bật giảm chuyển động. |
| **Giao diện** | 🔵 **Cập nhật** | **Màn hình chính** | Ảnh Khám phá Runetera phủ kín màn hình ngang và giữ tỉ lệ gốc. Màn hình dọc giữ trọn logo trên nền phủ kín. |
| **Giao diện** | 🔵 **Cập nhật** | **Màn hình chính** | Dùng ảnh Khám phá Runetera, dàn nút đều giữa sát đáy và mở âm thanh/điều khiển trực tiếp từ Cài Đặt. |
| **Giao diện** | 🔵 **Cập nhật** | **Ô kỹ năng** | Ẩn nhãn phím P trên icon Nội tại; giữ Q/W/E/R. |
| **Giao diện** | 🔵 **Cập nhật** | **Thông tin tướng** | Avatar mở tab Chỉ số. Các ô chỉ hiện icon và giá trị; Máu/tài nguyên chỉ hiện mức tối đa. Tooltip icon giải thích chỉ số và gộp hệ số sát thương chí mạng. |
| **Giao diện** | 🔵 **Cập nhật** | **Thông tin tướng** | Máu và tài nguyên nằm trong các ô Chỉ số đồng cỡ. Chuyển icon cấp độ cạnh Lv. ở tiêu đề, bỏ ô cấp độ riêng. |
| **Giao diện** | 🔵 **Cập nhật** | **Thông tin tướng** | Đặt tab Chỉ số bên trái Kỹ năng, thêm ô tỉ lệ và sát thương chí mạng có icon. Khi bấm avatar vẫn mở Nội tại mặc định. |
| **Giao diện** | 🔵 **Cập nhật** | **Thông tin tướng** | Mở avatar vào Nội tại; chọn từng icon để xem chi tiết duy nhất của Nội tại/Q/W/E/R. Giữ bảng Chỉ số riêng. |
| **Giao diện** | 🔵 **Cập nhật** | **Ô kỹ năng** | Hiện lượng tài nguyên tiêu hao ở góc dưới bên phải trên cả PC và mobile. Mana xanh, nộ đỏ, nội năng vàng; không thu phí thì không hiện số. |
| **Giao diện** | 🔵 **Cập nhật** | **HUD** | Thanh MP và các tài nguyên dùng cùng kiểu thanh HP, chỉ phân biệt bằng màu và nhãn; bỏ tên hiện trực tiếp trong ô kỹ năng của mọi tướng. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **NPC Hayun** | Sáu nhịp idle nhẹ theo thời gian, thân trên đung đưa và đèn ngọc phát sáng; giữ nguyên texture, chân neo mặt đất, vùng tương tác và lời thoại. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Karma đánh thường – Hình ảnh** | Dùng hình quả Q thường xoay dọc cho đánh thường. Đòn đánh gây sát thương vật lý, tính qua giáp. Giữ hệ số theo Công, đường đạn và tốc độ đánh. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Karma Q – Hình ảnh** | Đuôi cầu lửa gợn theo đường bay, lõi sáng theo nhịp và tàn lửa kéo đuôi; Q Mantra có vệt rõ hơn. Không đổi va chạm hay sát thương. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Karma Q – Hình ảnh** | Dùng quả lửa nhỏ trong ảnh mẫu cho Q thường và quả lửa lớn cho Q Mantra. Đạn quay theo hướng bay; không đổi vùng trúng, sát thương hay nổ lần hai. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Karma R – Màu hiệu ứng** | Luồng lửa chạy từ 12 giờ xuống 6 giờ, đảo chiều về cùng nửa vòng. Giữ vòng sát chân và thời gian Mantra. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Karma R – Màu hiệu ứng** | Hai luồng lửa xanh ngọc chạy một chiều quanh viền vòng Mantra nằm dưới chân. Không đổi thời gian Mantra. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Karma R – Màu hiệu ứng** | Vòng Mantra dùng tông xanh ngọc của ngọn lửa trên model. Giữ kích thước và nhịp xoay. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Karma R – Hình ảnh** | Bỏ lửa và vòng xoay sau lưng khi giữ Mantra; xóa atlas thử nghiệm. Giữ nguyên cường hóa, âm thanh, HUD và khiên E. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Karma R – Dấu Mantra** | Dùng atlas ba ngọn lửa 24 frame do Khánh gửi, nền trong suốt, quay sau lưng khi Mantra sẵn. Không đổi chỉ số. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Karma E – Hiệu ứng khiên** | Dùng sprite lửa xanh 8 frame: tụ, giữ vòng khi còn khiên và tan khi khiên vỡ hoặc hết hạn. Không đổi chỉ số E. |
| **AI & bot** | 🔵 **Cập nhật** | **Yasuo bot** | Thêm E+Q1/E+Q2 dùng cùng model xoay, chỉ tích tầng khi trúng, không hất tung hoặc ép chí mạng; E và Q kiểm tra/hồi riêng. E+Q3 giữ hất tung. Bộ tự đấu thử và ghi riêng cả ba combo. |
| **AI & bot** | 🔵 **Cập nhật** | **AI địa hình dùng chung** | Bot tướng ở mọi map dùng graph theo sàn đáp an toàn, tìm cả tuyến lên lẫn xuống; dự đoán sàn đáp khi người chơi đang nhảy, cam kết cú đáp rồi tìm lại đường; biết dùng dây leo hai chiều ở Thác Linh Thủy. Boss Dev dùng chung planner và có phương án xuống dự phòng; lính gác khu vực giữ giới hạn tuần tra. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Thác Linh Thủy** | Mở sau ba chuông. Bám dây lên đỉnh hoặc men hồ xuống hang sau màn nước; hai đường gặp nhau ở mốc đường Ionia. Thủy Linh Hồ lao gần và Linh Thể Phun Nước đánh xa, có EXP và hồi sinh, không có boss. Terrain đền và thác dùng mặt sàn/vách và họa tiết tách lớp 2.5D. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Đền Ba Chuông Gió** | Chặng Ionia sau Yone. Shen giao nhiệm vụ chính: đọc phù điêu, đi từ lối vào qua sân cao rồi xuống sân thấp, rung chuông Lá → Sóng → Trăng để mở phong ấn. Sai chỉ reset nhịp. Năm hộ vệ thuộc hai loại, cấp sàn 8, đủ EXP để farm và hồi sinh độc lập với câu đố. Chưa mở đường tắt sang Noxus. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Làng Ionia** | Bỏ NPC Souma, thoại, hình vẽ và nhánh giao diện liên quan. Danh sách nhiệm vụ mở trực tiếp từ HUD. Hayun, thương nhân cổ vật Ionia, có model riêng và thoại giới thiệu và bán Thẻ Thử Tướng. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Yone ở Rừng Linh Hồn** | Dùng chung tìm đường theo bậc với các bot tướng. Chạm trán xong bám người chơi qua các tầng và giữ khóa lối ra tới khi trận kết thúc. Quái đang hồi sinh dừng đếm, quái còn sống giữ nguyên; hạ thêm quái trong trận không làm chúng hồi sinh ngay. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Phần thưởng Cầu Gió** | Đẩy lùi Atakhan cộng một lần 200 vàng và 80 EXP sau cảnh rút lui. Cầu sập không nhận thưởng. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Atakhan Cầu Gió** | Trận có ba phase, thoại và khóa điều khiển tại ⅔ và ⅓ máu. Khóa camera và ranh di chuyển ở giữa cầu. Đồng minh đọc vùng báo đòn, né rồi tranh thủ hồi sức của boss; Shen/Karma ưu tiên bảo vệ mục tiêu gặp nguy hiểm. Atakhan có động tác cất cánh, bay và bổ nhào có vùng cảnh báo. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Mở màn Atakhan** | Sóng xung kích hất Yasuo và đồng minh ra giữa cầu; Atakhan lao từ trên cao xuống, làm camera và mặt cầu rung. Cú mở màn không gây sát thương; đáp xuống rồi mới trả điều khiển. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Cầu Gió Ionia** | Atakhan ưu tiên Gai Huyết Sắc nếu Tường Gió chắn hướng bắn, và xen Gai với Vuốt ở cự ly gần khi cuồng nộ. Gai ngắm đón nhẹ một lần lúc bắt đầu báo đòn, không đuổi theo sau đó. Giữ sát thương và thời gian báo đòn. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Làng Cổ Ionia** | Người chơi không còn tự hồi máu hoặc mana khi đứng trong làng. Bình Poro, kỹ năng hồi máu, hồi sinh và hồi đầy trong Dev giữ nguyên; mana vẫn hồi ngoài làng. |
| **Sửa lỗi** | 🟠 **Sửa lỗi** | **Irelia W** | Khi đang gồng và bị địch đánh, giữ nguyên tư thế gồng và vòng kiếm. Giảm rung camera, hiệu ứng lóe nhẹ tại thân thay vì làm sáng toàn bộ vòng kiếm. Giữ giảm sát thương và thời lượng cũ. |
| **Sửa lỗi** | 🟠 **Sửa lỗi** | **Shen Q** | Q cường hóa tính theo máu luyện tập của bù nhìn, không hiện sát thương vô hạn. Bù nhìn vẫn bất tử. |
| **Sửa lỗi** | 🟠 **Sửa lỗi** | **Hayun** | Mở cửa hàng bằng P/chạm trong Dev giống Campaign; vẫn khóa khi giao chiến, giao dịch Dev không ghi save Campaign. |
| **Tối ưu & kiểm thử** | 🟣 **Thử nghiệm** | **Train bot offline** | Không thu thập dữ liệu người chơi. Năm tướng tự đấu để thử nhiều lối đánh và cách khắc chế, lưu từng trận và biểu đồ. Bản bot trong game chỉ đổi sau khi bản mới vượt kiểm thử. |

## 21/12/2026

| Nhóm | Loại | Mục | Thay đổi người chơi thấy |
| :--- | :--- | :--- | :--- |
| **Cơ chế** | 🔵 **Cập nhật** | **Karma W cường hóa – Sát thương** | Sau 0,75 giây, mỗi mục tiêu còn nối dây nhận sát thương phép bằng 95% Sức mạnh phép, so với 85% của W thường giữ đủ. Giữ choáng 1,5 giây và quy tắc Tường Gió. |
| **Cơ chế** | 🔵 **Cập nhật** | **Irelia R – Tầm ném và tường kiếm** | Rút hành trình bay khoảng 120 px. Tường chữ U tăng từ 19 lên 23 dao và tồn tại 2 giây. Trúng trực tiếp làm chậm 90% trong 0,5 giây; đứng trong vùng bị làm chậm 50%, không cộng dồn. |
| **Cơ chế** | 🔵 **Cập nhật** | **Irelia R – Bốn dao** | Ngả lấy đà rồi quất tay, phóng bốn dao có sẵn cùng hướng. Chùm dừng ở mục tiêu đầu, nổ tại điểm chạm và bung tường kiếm chữ U từ tâm nổ. Không tạo vùng gây sát thương thứ hai. |
| **Cơ chế** | 🔵 **Cập nhật** | **Irelia W – Đánh dấu** | Nhát chém W trúng đặt dấu đỏ như E/R, để Q tiêu dấu và hồi lại. Không đặt dấu khi đang gồng, chém hụt hoặc bị ngắt gồng. Áp dụng cho người chơi và bot. |
| **Cơ chế** | 🔵 **Cập nhật** | **Irelia – Dấu E/R** | Dùng icon đỏ trên đầu mục tiêu thay chữ Q; chừa khoảng cách với tên, hiệu ứng khống chế, Đang vận và vòng khóa. Không đổi quy tắc gắn dấu hoặc hồi Q. |
| **Cơ chế** | 🔵 **Cập nhật** | **Irelia E** | Thu vòng bốn kiếm ngoài thêm khoảng 9%; sau khi đặt dao thứ hai, chờ 0,1 giây mới phát nhát cắt, sát thương và choáng. Giữ nguyên tầm đặt dao và vùng trúng. |
| **Cơ chế** | 🔵 **Cập nhật** | **Irelia W – Gồng** | Thêm tám pha tóc và vạt áo lay nhẹ trong thế gồng; giữ chân, mặt và động tác chém khi thả. |
| **Cơ chế** | 🔵 **Cập nhật** | **Irelia – Bản thử local** | E dùng vệt hoa đào theo đường nối hai điểm đặt; giữ nguyên vùng trúng. Chưa ghi nhận phát hành. |
| **Cơ chế** | 🔵 **Cập nhật** | **Tín hiệu phát hiện** | Quái và boss ở mọi bản đồ hiện dấu ! trên đầu khi phát hiện và đuổi theo người chơi, màu cam khi chuẩn bị ra đòn; không áp dụng cho bù nhìn. |
| **Cơ chế** | 🔵 **Cập nhật** | **Tự đánh cận chiến** | Tìm đường đáp xuống đúng bậc quái đang đứng thay vì dừng trên bậc chồng hình; không lao xuống vực nếu không có chỗ đáp an toàn. Tướng đánh xa vẫn giữ tầm từ bậc khác. |
| **Cơ chế** | 🔵 **Cập nhật** | **Lên cấp** | Tăng máu tối đa nhưng giữ nguyên máu hiện tại, không tự hồi đầy. |
| **Cơ chế** | 🔵 **Cập nhật** | **Tự đánh khi đổi mục tiêu** | Đánh thường liên tục lên mục tiêu đã khóa theo hồi đòn; ngừng khi mục tiêu chết, mất khóa hoặc người chơi di chuyển/dùng chiêu. |
| **Cơ chế** | 🔵 **Cập nhật** | **Khóa khi giao chiến** | Đang đấu boss hoặc bot tướng thì không thể nói chuyện, mở shop NPC hay chuyển vùng qua cổng và bản đồ. Hạ đối thủ sẽ mở khóa; quái thường và bù nhìn không kích hoạt khóa. |
| **Cơ chế** | 🔵 **Cập nhật** | **Karma W / Tường Gió** | Dây không bị hủy khi qua tường, nhưng mọi tick, sát thương nổ và choáng bị chặn trong lúc tường cắt ngang dây. Hết chắn thì hiệu lực trở lại nếu W còn thời gian, không bù các tick đã chặn. |
| **Cơ chế** | 🔵 **Cập nhật** | **Đổi mục tiêu** | Bấm dấu huyền quay mặt ngay về mục tiêu mới; bấm A khi đang khóa cũng ưu tiên quay mặt về phía mục tiêu. Tùy chọn Tự đánh khi đổi mục tiêu mặc định tắt; bật sẽ áp sát an toàn và tự đánh, không cần A. Di chuyển hoặc dùng chiêu hủy lệnh. |
| **Cơ chế** | 🔵 **Cập nhật** | **Irelia – Đâm Xuyên** | E và R đặt dấu riêng lên từng địch trúng. Q luôn ưu tiên địch có dấu gần nhất trong tầm, tiêu dấu để không mất hồi chiêu; hạ gục cũng đặt lại Q, địch không dấu còn sống hoặc hụt vẫn hồi chiêu. Nếu không có dấu trong tầm, Q theo mục tiêu đang khóa; khóa ngoài tầm thì chỉ lao hụt về hướng đó. Chuỗi Q nối vị trí hiển thị và không dừng hình khi ăn dấu. Dấu Q hiển thị lệch khỏi vòng khóa mục tiêu. |
| **Cơ chế** | 🔵 **Cập nhật** | **Bù nhìn Dev** | Tính như mục tiêu dạng tướng khi kiểm tra nội tại Irelia, nhưng vẫn đứng yên và giữ cơ chế tập luyện. |
| **Cơ chế** | 🔵 **Cập nhật** | **Irelia** | Nội tại tăng từ +3 lên +6 Công mỗi tầng, giữ +5% tốc đánh. E tự đặt dao thứ hai theo vị trí và hướng nhìn hiện tại, rồi cắt sau 2 giây nếu người chơi không bấm lại. |
| **Cơ chế** | 🔵 **Cập nhật** | **Nội tại Irelia** | Badge chỉ hiện số tầng hiện có (1–4), không hiện dạng x/4. |
| **Cơ chế** | 🔵 **Cập nhật** | **Irelia E** | Dao đầu đặt 200 px theo hướng Irelia đang nhìn, không tự xoay theo mục tiêu khóa. Dao hai cũng đặt cách 200 px theo vị trí và hướng tại thời điểm E2. E2 cắt theo đoạn nối giữa hai dao, kể cả khi lệch độ cao, choáng 1 giây và giữ dấu cho Q; chỉ cộng một tầng nội tại mỗi nhát cắt. Hồi chiêu bắt đầu sau khi bấm E2 hoặc khi E tự cắt sau 2 giây. |
| **Cơ chế** | 🔵 **Cập nhật** | **Nội tại Irelia** | Mỗi lần tung kỹ năng gây sát thương cộng 1 tầng, tối đa 4. Mỗi tầng +3 Công và +5% tốc đánh, duy trì 6 giây. Kỹ năng hoặc đánh thường gây sát thương lên boss/tướng làm mới thời gian. Hiện số tầng và thời gian ở thanh trạng thái. |
| **Cơ chế** | 🔵 **Cập nhật** | **Irelia W** | Hồi 10 giây sau khi kết thúc gồng. Bỏ khiên; chỉ trong lúc gồng giảm 80% sát thương vật lý/phép và 40% sát thương chuẩn. Sát thương chém tăng theo thời gian giữ, từ 60% đến tối đa 150% Công; không chí mạng. Giữ nguyên hoạt ảnh. |
| **Cơ chế** | 🔵 **Cập nhật** | **Irelia W** | Sau nhát chém xuống, bốn kiếm nối đuôi vòng qua phía xa của địch, bay về Irelia rồi mới tan. Đường về chỉ là hiệu ứng, không thêm sát thương hay kéo dài hoạt ảnh thân. |
| **Cơ chế** | 🔵 **Cập nhật** | **Irelia W** | Sửa chiều lưỡi khi kết thúc W; đồng bộ tư thế dồn chân, hạ người chém xuống và hồi dáng với cung kiếm. Không đổi quỹ đạo hay cơ chế. |
| **Cơ chế** | 🔵 **Cập nhật** | **Irelia W** | Cú kết thúc đổi từ bốn vệt thẳng thành bốn kiếm nối đuôi trên cùng một cung 11h → 4h, mỗi kiếm xoay ngang theo đoạn cong của nó. Không đổi bộ đếm hay cơ chế. |
| **Cơ chế** | 🔵 **Cập nhật** | **Irelia W** | Khi thả W, hết giờ hoặc bị khống chế ngắt, bốn kiếm chém chéo từ 11 giờ xuống 4 giờ theo hướng đánh. Nếu bị ngắt chỉ hiện hiệu ứng, không gây sát thương. Thanh trạng thái hiển thị icon W và số giây gồng còn lại đến một chữ số thập phân. |
| **Cơ chế** | 🔵 **Cập nhật** | **Irelia W** | Vòng kiếm tăng từ 0,75 xuống 0,5 giây/vòng, thêm vệt bóng đen mờ tách lớp trước/sau theo từng kiếm. Giữ nguyên cơ chế W. |
| **Cơ chế** | 🔵 **Cập nhật** | **Irelia W** | Tăng tốc vòng kiếm từ 1 xuống 0,75 giây/vòng; kéo dài kiếm và bóng mờ thêm 15% theo chiều dọc, giữ nguyên bề ngang và cơ chế. |
| **Cơ chế** | 🔵 **Cập nhật** | **Irelia W** | Vòng kiếm tăng lên 1 giây/vòng. Giữ bằng phím W hoặc giữ trực tiếp biểu tượng W trên HUD máy tính và cảm ứng; thả sớm thì chém, tối đa 2,75 giây. |
| **Cơ chế** | 🔵 **Cập nhật** | **Irelia W** | Tăng tốc vòng kiếm ngang bụng từ 1,8 xuống 1,4 giây/vòng và thêm lớp bóng mờ bốn kiếm chạy theo sau. Không đổi thời gian giữ W hay cơ chế. |
| **Cơ chế** | 🔵 **Cập nhật** | **Irelia W** | Người chơi giữ W tối đa 2,75 giây trên bàn phím hoặc nút cảm ứng, thả sớm thì chém ngay. Bốn kiếm quay chậm, theo vòng dẹt ngang bụng; giữ nguyên sát thương, khiên và hồi chiêu. |
| **Cơ chế** | 🔵 **Cập nhật** | **Irelia** | Tăng nét chi tiết mặt, tóc và giáp khi thu nhỏ; căn sprite theo điểm ảnh vật lý để tránh nhòe do lấy mẫu lần hai. Giữ nguyên hình, hoạt ảnh và hiệu ứng kiếm. |
| **Cơ chế** | 🔵 **Cập nhật** | **Irelia** | Thay model cũ bằng bộ sprite mới cho nhân vật, bot và NPC. Nối hoạt ảnh đứng, chạy, nhảy và ngã gục; giữ nguyên chiêu, hiệu ứng chiến đấu, tầm đánh và hitbox. |
| **Cơ chế** | 🔵 **Cập nhật** | **Irelia** | Thêm bốn lưỡi kiếm đậu sát phía sau đầu, chừa một khe nhỏ. Bốn kiếm nối đuôi theo vòng thấp-ra-trước rồi vòng cao về sau; từng lưỡi xoay ngang theo góc cong tại vị trí của nó và xòe gọn lại khi về; không đổi sát thương hoặc hitbox. |
| **Cơ chế** | 🔵 **Cập nhật** | **Irelia A** | Dựng lại hai đòn theo video tham chiếu: xoay chém ngang hạ gối và chém chéo hạ trọng tâm rồi đứng lên. Mỗi đòn có 8 khung toàn thân; bốn kiếm vẫn vẽ riêng. Tăng độ nét nhẹ riêng model Irelia khi thu nhỏ; không đổi tốc đánh, tầm hay sát thương. |
| **Cơ chế** | 🔵 **Cập nhật** | **Irelia Q** | Có mục tiêu thì lao sang bên kia địch rồi quay mặt lại lúc đến nơi. Không có mục tiêu vẫn lao theo hướng nhìn và vào hồi chiêu bình thường, không gây sát thương hay hồi máu. |
| **Cơ chế** | 🔵 **Cập nhật** | **Irelia** | Q Đâm Kiếm có tư thế hạ người lao, bốn kiếm chia hai cặp, vọt ra trước theo vệt trắng ngọc viền hồng; kéo dài nhịp lao thêm 10%, giảm độ giật ở nhịp đầu và để hoa đào rơi lại sau lưng; không đổi sát thương, tầm, hồi máu hoặc điều kiện reset Q. Model NPC Irelia dùng cùng tỉ lệ với bản chơi được. |
| **Cơ chế** | 🔵 **Cập nhật** | **Irelia** | Dùng icon nội tại và Q/W/E/R của Liên Minh (Riot Data Dragon 16.24.1). Giữ nguyên avatar, tên và cơ chế kỹ năng. |
| **Cơ chế** | 🔵 **Cập nhật** | **Quy trình commit** | Thêm quy tắc trong `AGENTS.md`: ghi ngày và nội dung sửa vào changelog, đồng thời cập nhật bảng của tướng liên quan trong `update/`. |
| **Cân bằng** | 🔴 **Nerf** | **Irelia Q – Giảm tầm** | Tầm ngang từ 310 xuống 300 px cho người chơi và bot. Giữ tầm dọc, độ dài lao hụt và quy tắc hồi Q. |
| **Cân bằng** | 🔴 **Nerf** | **Irelia – Giảm sát thương** | Q **130% → 120%** Công; W 60–**150% → 55**–135% Công; E **115% → 105%** Sức mạnh phép; R **95% → 85%** Công mỗi dao. Dao R bay chậm hơn nhẹ (**740 → 720 px**/giây), giữ tầm; không đổi hồi chiêu hay hiệu ứng khống chế. |
| **Cân bằng** | 🟢 **Buff** | **Irelia – Buff nhẹ** | Nới tầm đánh thường **75 → 80 px** sau khi chơi thử. Tầm kỹ năng giữ nguyên. |
| **Cân bằng** | 🔴 **Nerf** | **Irelia – Nerf** | Giảm tầm đánh thường xuống 75 px, kể cả tự áp sát. Bot và đồng minh giảm tương ứng; không đổi tầm kỹ năng. |
| **Cân bằng** | 🔴 **Nerf** | **Irelia – Nerf E2** | Dao thứ hai đặt cách 170 px thay vì 200 px, kể cả khi tự đặt. E1 giữ 200 px. |
| **Cân bằng** | 🔴 **Nerf** | **Đèo Gió – Nerf quái cận chiến** | Tầm phát hiện **620 → 540 px**. Chỉ đuổi lên/xuống một bậc liền kề có chỗ đáp an toàn; không bỏ qua nhiều bậc. Xạ thủ giữ nguyên. |
| **Cân bằng** | 🔴 **Nerf** | **Karma – Nerf** | Thời gian giữa hai đòn đánh thường cấp 1 tăng từ 0,90 lên 1,05 giây, áp dụng cho người chơi và bot. Giữ mức tăng tốc đánh theo cấp. |
| **Cân bằng** | 🔴 **Nerf** | **Karma – Nerf** | Tốc chạy cơ bản **320 → 295**; bot giảm cùng tỷ lệ. Không đổi buff tốc từ E hay hiệu ứng khống chế. |
| **Giao diện** | 🔵 **Cập nhật** | **Irelia – Icon dấu** | Tăng kích thước hiển thị từ 20 lên 26 px và lấy mẫu mịn hơn, giữ khoảng hở với các chữ trạng thái. |
| **Giao diện** | 🔵 **Cập nhật** | **Đang vận** | Bỏ nền và viền trên đầu người vận; giữ icon và chữ xanh. Không đổi thanh trạng thái W của Irelia. |
| **Giao diện** | 🔵 **Cập nhật** | **Đang vận** | Icon và chữ hiện trên đầu người vận W Irelia hoặc R Yone, cả người chơi và bot. Icon W và đếm ngược gồng Irelia trong status bar vẫn giữ như trước. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Irelia R – Hiệu ứng 2.5D** | Dao bay phát sáng; đợt đao trúng lần đầu dựng hàng kiếm chữ U mở về phía người tung, với hàng trước/sau tách theo chiều sâu. Tường chỉ là hiệu ứng, không thêm sát thương, dấu hay va chạm. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Irelia E – Nhịp hiệu ứng** | Hai vệt mở chậm tới giữa rồi tăng tốc và tan cánh hoa. Kéo dài riêng hoạt ảnh; giữ nguyên nhịp chờ E2 và thời điểm tính trúng. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Irelia E – Hai vệt cắt** | Tách phần hình thành hai vệt song song ở hai đầu lưỡi kiếm lớn, chạy ngược chiều nhau. Giữ nhịp chờ 0,1 giây và chỉ tính một lần trúng. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Irelia W – Vòng kiếm** | Thu quỹ đạo gồng, bóng kiếm và vệt mờ sát thân thêm 12%; giữ vòng E, tốc quay và kích thước kiếm. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Irelia – Vệt cắt E** | Dùng sheet mới tám khung với đường sáng thẳng giữa hai dao trước khi cánh hoa rơi. Không đổi âm thanh, vùng trúng hay thời gian chiêu. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Irelia – Hiệu ứng E** | Thử vệt cắt hoa đào hồng từ ảnh mẫu, chạy dọc theo hai điểm đặt kiếm. Giữ nguyên vùng trúng và âm thanh. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Irelia – Âm thanh E** | Thêm tiếng tung kiếm gốc cho E1; E2 dùng tiếng cắt, kể cả lúc tự kích hoạt. Tiếng trúng địch vẫn tách riêng. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Irelia – Hiệu ứng E** | Thu vòng ngoài và vệt bóng thêm 10% so với bản trước. Tốc độ và tầm kỹ năng giữ nguyên. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Irelia – Hiệu ứng E** | Thu vòng ngoài sát vào thêm 25% so với bản trước; giữ nguyên tốc độ và tầm chiêu. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Irelia – Hiệu ứng E** | Kiếm giữa tự xoay 0,8 giây/vòng; quỹ đạo bốn kiếm ngoài thu 20%, không đổi tầm kỹ năng. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Irelia – Sửa hiệu ứng E** | Kiếm giữa giữ đúng góc dựng của kiếm ngoài và tự xoay theo trục dọc 1 giây/vòng, không lộn đầu. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Irelia – Hiệu ứng E** | Kiếm lớn đứng nguyên ở tâm và tự xoay 1 giây/vòng; bốn kiếm ngoài vẫn 0,5 giây/vòng. Không đổi tiếng hoặc tầm chiêu. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Irelia – Sửa hiệu ứng E** | Dùng đúng vòng kiếm từ W: bốn kiếm giữ thẳng, đi trước/sau tâm và có bóng mờ. Âm thanh và đường cắt giữ nguyên. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Irelia – Âm thanh W** | Tiếng kiếm gốc và tiếng hét riêng khi gồng/thả, không yêu cầu tầng nội tại. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Irelia – Hiệu ứng E** | Mỗi điểm đặt có một kiếm lớn ở tâm và bốn kiếm nhỏ xoay quanh cùng chiều. Không đổi đường cắt hoặc tầm chiêu. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Irelia W – Âm thanh** | Thêm tiếng kiếm lúc bắt đầu gồng; giữ tiếng chém khi thả hoặc hết thời gian, và phát khi hiện nhát chém kết thúc do khống chế. Không phát lại khi giữ nút. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Âm thanh** | Bật bộ thoại và SFX của Karma, Shen và Irelia trong bản build web; giữ tiếng mặc định khi thiếu clip. |
| **AI & bot** | 🔵 **Cập nhật** | **Dev – Bot đuổi qua bậc** | Bot tướng ở Làng Cổ Ionia tìm bậc đáp trước khi nhảy, giữ hướng giữa không trung, và chủ động thả qua sàn một chiều để đuổi xuống đất. Không đổi địa hình hay chỉ số. |
| **AI & bot** | 🔵 **Cập nhật** | **Dev – Bot Thử thách** | Luôn chọn cấu hình đã kiểm tốt nhất, không cần đổi link và không có nút chuyển về bot thường. Tập tiếp Yone, Karma và Irelia; Shen giữ cấu hình tốt nhất hiện có. Không đổi Campaign. |
| **AI & bot** | 🔵 **Cập nhật** | **Yasuo – Bot Dev Thử thách** | Có chế độ tự chọn, ra quyết định sớm hơn, dùng E để bắt kịp đối thủ nếu cùng mặt sàn an toàn và dùng Q khi thấy sơ hở. Không đổi chỉ số, tầm trúng hay Campaign. Đấu kiểm tra hai nhóm riêng: **154 → 169** trận thắng trên 288 trận mỗi cấu hình. |
| **AI & bot** | 🟣 **Thử nghiệm** | **Yasuo – Bot Dev thử nghiệm** | Thêm mạng nơ-ron điều chỉnh khoảng cách. Kiểm tra riêng 144 trận mỗi bản, ứng viên thắng 75 so với 77 ở bot mặc định nên chỉ bật bằng tham số thử nghiệm, không thay mặc định. |
| **AI & bot** | 🔵 **Cập nhật** | **Bot Dev – Tập đấu** | Thử cả năm tướng. Karma bám tầm đánh lâu hơn, Shen chủ động áp sát với E, Yone tận dụng Q thường trước E/W. Irelia giữ mặc định vì ứng viên đổi lợi thế giữa các kèo; Campaign không đổi. |
| **AI & bot** | 🟣 **Thử nghiệm** | **Yasuo – Bot Dev thử nghiệm** | Siết khoảng áp sát, giảm nhịp chờ chọn chiêu và bỏ bước lùi tự động khi ở sát địch. Giữ phản xạ né đạn, chặn đạn và chỉ số chiến đấu. Không đổi Campaign. |
| **AI & bot** | 🔵 **Cập nhật** | **Đèo Gió – AI quái cận chiến** | Tăng tầm phát hiện lên 620 px; biết nhảy lên và xuống bậc đã kiểm tra chỗ đáp, không lao theo nhân vật xuống vực. Xạ thủ giữ nguyên. Kiểm tra đổi khóa A → B và tự đánh khi B ở bậc dưới. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Terrain – Bốn map 2.5D** | Làng Cổ Ionia, Rừng Linh Hồn, Pháo Đài Noxus và Phế Tích Shurima có lớp mặt lát, viền và mặt đứng riêng. Vật liệu Poly Haven CC0; giữ nguyên va chạm, đường đi, vị trí NPC/quái, Đèo Gió và Cầu Gió. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Campaign – Rơi vàng khi chết** | Mất 20% vàng đang mang, tăng 2 điểm phần trăm mỗi 5 cấp, tối đa 30%. Quay lại nhấn F để nhặt túi vàng. Chết thêm lần nữa trước khi nhặt thì túi cũ biến mất. Rơi vào vực để túi trên bậc an toàn gần nhất đã đứng; Dev không bị trừ vàng. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Đèo Gió – Địa hình** | Dùng bộ mỏm đá phủ rêu và hậu cảnh khe núi đã duyệt. Giữ nguyên vị trí đáp, va chạm và tuyến nhảy; không đổi Cầu Gió. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Dev và Làng Ionia** | Thêm hàng 10 hoặc 15 lính đứng yên, mỗi con 1 máu, để tập kỹ năng với hồi chiêu thật. Đưa bù nhìn cố định ra giữa làng ở Campaign và Dev. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Cầu Gió** | Dùng mỹ thuật cầu treo đã duyệt: mặt ván có thớ gỗ, võng sẵn ở giữa, dây neo liền vào hai bờ và bệ đá nối với đầu ván. Giữ độ nhún khi đáp và va chạm, đường đi, quái như cũ. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Đèo Gió** | Rơi vực hoặc bị hạ gục thì thử lại từ chân đèo, toàn bộ quái xuất hiện lại. Chưa qua Cầu Gió thì làm lại mục tiêu dọn đường; giữ nguyên cấp, XP, vàng và trang bị đã có. Phần thưởng hoàn thành nhiệm vụ mở đường chỉ nhận một lần. |
| **Sửa lỗi** | 🟠 **Sửa lỗi** | **Đèo Gió – Sửa lỗi hình ảnh** | Bỏ sọc ngang do kéo giãn ở đỉnh đèo gần hai xạ thủ; không đổi va chạm. |
| **Tối ưu & kiểm thử** | 🔵 **Cập nhật** | **Tải màn hình chính** | Chỉ tải engine khi vào Hành Trình hoặc Dev, song song với chuẩn bị tài nguyên. Không vẽ màn chơi bên dưới menu chính. |
| **Tối ưu & kiểm thử** | 🔵 **Cập nhật** | **Audio dùng chung** | Chuyển mọi bản ghi vào `public/assets/audio/`, dùng chung bộ tạo URL khi tải trước/phát media. Gộp một bản ghi Yasuo trùng byte, giữ nguyên tỉ lệ chọn và không mã hóa lại âm thanh. |
| **Tối ưu & kiểm thử** | 🔵 **Cập nhật** | **QA – Dev và Irelia** | Đồng bộ mốc test phi kiếm với hoạt ảnh thật, không đổi nhịp bay. Hồi đầy dọn trạng thái giao đấu; đổi bot giữa trận giữ các tùy chọn Dev. Yone không nhận hiệu lực bỏ hồi chiêu ngoài Dev. |
| **Tối ưu & kiểm thử** | 🔵 **Cập nhật** | **QA – Âm thanh** | Bỏ âm trúng trùng của Yone, ưu tiên giọng người chơi trước bot. Âm gió có thể thử phát lại sau khi trình duyệt từ chối; dùng nhóm nhỏ phần tử phát cho hiệu ứng. |
| **Tối ưu & kiểm thử** | 🔵 **Cập nhật** | **QA – Tải game** | Tách bảng Dev và các hộp thoại thành phần tải khi cần; bỏ tài nguyên không còn dùng và bản audio trùng ngoài public, giữ bảng nguồn. Thêm icon cài game. |

## 20/12/2026

Bản cập nhật ngày 20/12, gồm các thay đổi bổ sung sau commit [`411bc3c`](https://github.com/khanh2142/2D_game_lol/commit/411bc3c).

| Nhóm | Loại | Mục | Thay đổi người chơi thấy |
| :--- | :--- | :--- | :--- |
| **Cơ chế** | 🔵 **Cập nhật** | **Tướng Ionia (Karma, Irelia, Shen) và Phòng Dev** | Mở khóa chơi thử **Karma**, **Irelia** và **Shen** trong phòng Dev với bộ đánh thường, kỹ năng Q/W/E/R, hiệu ứng, hồi chiêu, bảng chuyển tướng và các nút thử nghiệm riêng: |
| **Cơ chế** | 🔵 **Cập nhật** | **Karma** | đạn đánh thường tầm xa, R (Kinh Mantra) cường hóa Q, W hoặc E; xem bộ kỹ năng cuối ngày ở mục Karma và Shen bên dưới. |
| **Cơ chế** | 🔵 **Cập nhật** | **Shen** | Q cường hóa 3 đòn đánh thường kế tiếp, W tạo vùng chặn đạn và đòn đánh thường, E lướt hất tung và R tạo khiên lớn kèm sát thương diện rộng. |
| **Cơ chế** | 🔵 **Cập nhật** | **Irelia** | E đánh dấu và làm choáng mục tiêu, Q lướt hồi máu và đặt lại hồi chiêu khi trúng mục tiêu có dấu ấn, R phóng 5 lưỡi kiếm xuyên thấu để lại dấu ấn. |
| **Cơ chế** | 🔵 **Cập nhật** | **Tướng Ionia (Karma, Irelia, Shen) và Phòng Dev** | Cập nhật avatar và icon chân dung/nội tại/kỹ năng cho 3 tướng theo bộ ảnh người dùng cung cấp (thứ tự: `Karma`, `Irelia`, `Shen`). |
| **Cơ chế** | 🔵 **Cập nhật** | **Tướng Ionia (Karma, Irelia, Shen) và Phòng Dev** | Căn chỉnh lại điểm chạm chân của **Karma** sát mặt đất (khắc phục lỗi đứng cao hơn Yasuo). |
| **Cơ chế** | 🔵 **Cập nhật** | **Tướng Ionia (Karma, Irelia, Shen) và Phòng Dev** | Hoàn thiện trọn bộ 6 sprite sheet trong suốt 6 khung hình cho **Karma** (`idle`, `run`, `jump`, `attack`, `skill`, `hit`), đồng thời xóa 4 sheet 8 khung cũ (`idle`, `attack`, `skill`, `hit`). Hoạt ảnh nhảy chọn khung hình theo vận tốc dọc; hiệu ứng gắn với đòn đánh và chiêu được game hiển thị riêng. |
| **Cơ chế** | 🔵 **Cập nhật** | **Tướng Ionia (Karma, Irelia, Shen) và Phòng Dev** | Bổ sung bộ test `tests/devAlliesPlayable.test.ts` kiểm tra chuyển tướng Dev, bộ kỹ năng Karma/Shen/Irelia và cấu hình sprite sheet của Karma. |
| **Cơ chế** | 🔵 **Cập nhật** | **Giao tranh và chọn mục tiêu** | Đòn đánh thường của tướng đánh xa dùng đạn bám mục tiêu và vẫn bị Tường Gió chặn. Karma tự chọn kẻ địch gần nhất trong tầm, không cần quay mặt sẵn; Tab đổi mục tiêu; vòng đỏ nháy khi đổi mục tiêu rồi quay trọn 360° mỗi 4,8 giây. Cài đặt hiển thị icon tĩnh bên phải mô tả Khóa mục tiêu. |
| **Cơ chế** | 🔵 **Cập nhật** | **Giao tranh và chọn mục tiêu** | Khóa mục tiêu cận chiến mặc định tắt. Khi bật, Tab chỉ chọn địch đang hiện trên màn hình; bấm A hoặc bấm vào địch để tự áp sát. Tướng chỉ nhảy hoặc xuống bậc khi có điểm đáp an toàn; bấm di chuyển hoặc dùng chiêu sẽ hủy lệnh áp sát. Chiêu hướng về mục tiêu đã khóa mà không tăng tầm. |
| **Cơ chế** | 🔵 **Cập nhật** | **Giao tranh và chọn mục tiêu** | Tách **Sức mạnh phép thuật** khỏi **Công kích**. Bảng mở từ avatar có icon cho cấp, công kích, sức mạnh phép thuật, giáp, kháng phép, tốc đánh và tốc chạy. |
| **Cơ chế** | 🔵 **Cập nhật** | **Karma – R** | Mantra chờ tối đa 7 giây, có đếm ngược. Khi tung thành công Q/W/E cường hóa hoặc hết thời gian chờ, R bắt đầu hồi 10 giây. Tụ Hỏa giảm 0,75 giây hồi R khi Q hoặc W thường gây sát thương, tối đa một lần mỗi lần tung. |
| **Cơ chế** | 🔵 **Cập nhật** | **Karma – W** | W thường giữ dây tối đa 1,75 giây, không dồn sát thương khi vừa nối. Gây 3 nhịp sát thương nhỏ; giữ đủ thời gian mới nổ và choáng 0,75 giây. Tổng sát thương thấp hơn trước. Vòng quanh Karma hiển thị đúng tầm đứt dây; ra ngoài tầm thì hủy, không nổ, không choáng và không tự nối lại. W cường hóa nối nhiều mục tiêu và choáng 1,5 giây nếu giữ đủ dây, thay cho trói chân. |
| **Cơ chế** | 🔵 **Cập nhật** | **Karma – E** | E thường tạo khiên bằng 10% máu tối đa. E cường hóa tạo khiên bằng 15% và hồi 6% máu tối đa cho Karma và đồng đội gần. Khiên tồn tại 2,25 giây; cả hai bản không còn tăng tốc. |
| **Cơ chế** | 🔵 **Cập nhật** | **Shen** | Thay bộ sáu animation, chỉnh chân chạy luân phiên, dáng kết ấn, khăn và tà áo bay về sau; làm mượt pha nhảy và tiếp đất. Ba hiệu ứng xoay của Q bị thân nhân vật che khi đi ra sau lưng. Thêm bộ icon nội tại và Q/W/E/R. |
| **Giao diện** | 🔵 **Cập nhật** | **Đổi mục tiêu** | Bấm phím dấu huyền (`` ` ``) dưới Esc thay cho Tab. Đổi thủ công vẫn hoạt động khi tắt Khóa mục tiêu cận chiến; Tab giữ chức năng chuyển focus của trình duyệt. |
| **Giao diện** | 🔵 **Cập nhật** | **Điều khiển mobile** | Bỏ nút nhảy cạnh nút tấn công trên giao diện cảm ứng. |
| **Giao diện** | 🔵 **Cập nhật** | **Điều khiển mobile** | Cải thiện thao tác joystick trên mobile để có thể vừa di chuyển vừa bấm kỹ năng mượt mà hơn. |
| **Giao diện** | 🔵 **Cập nhật** | **HUD, cài đặt và khống chế** | Q3 của Yasuo và Yone hiển thị thời gian còn lại; các bộ đếm trên thanh trạng thái dùng chung định dạng chỉ có số. |
| **Giao diện** | 🔵 **Cập nhật** | **HUD, cài đặt và khống chế** | Thêm hiệu ứng chim cho cả Choáng và Hất tung. Icon đứng trước chữ **Choáng** hoặc **Hất tung** trên đầu địch trong suốt hiệu lực; thanh trạng thái địch có icon tương ứng và đếm đến một chữ số thập phân khi có thời lượng xác định. |
| **Giao diện** | 🔵 **Cập nhật** | **HUD, cài đặt và khống chế** | Thêm mục **Phím điều khiển** trong cài đặt khi tạm dừng; bỏ mục âm thanh trùng, giữ bảng chỉnh âm ở nút loa. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Âm thanh trên trình duyệt mobile** | Mở khóa Web Audio ngay ở thao tác chạm/nhấn đầu tiên để Safari và Chrome mobile không chặn SFX phát từ game loop. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Âm thanh trên trình duyệt mobile** | Nạp trước các SFX chiến đấu phổ biến của tướng đang chọn và các clip R của Yone. Khi clip chưa tải kịp, dùng SFX Web Audio tức thời thay vì để tiếng đến trễ hoặc mất nhịp với animation. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Âm thanh trên trình duyệt mobile** | Bỏ qua thoại chưa được buffer để không phát muộn sau hành động; hiệu ứng chém, lướt, trúng đòn, tường gió và khiên có âm thanh tổng hợp dự phòng khi trình duyệt không hỗ trợ OGG hoặc clip chưa sẵn sàng. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Karma – chỉ số và hình ảnh** | Giảm giáp và kháng phép so với nhóm cận chiến (mỗi chỉ số ở cấp 30: 38 so với 49). Q cường hóa nổ lần hai sau 0,75 giây tại điểm chạm. Thay bộ icon kỹ năng, tách mô tả thường/cường hóa và bỏ lớp chưởng vẽ sẵn bị chồng lên hiệu ứng. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Yone – W** | Dùng sprite chém chéo hai kiếm mới, canh tỉ lệ với tư thế đứng và giữ điểm đặt chân. Hiệu ứng va chạm chỉ phát trên mục tiêu trúng; khiên xuất hiện quanh Yone, xoay liên tục và có icon W trên thanh trạng thái cho đến khi hết hoặc vỡ. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Yone** | R có vệt đỏ mở dần theo đường thẳng kể cả khi tung từ trên cao. Cánh đào lộ theo vệt rồi bung lên khi chém. Thoại R phát sau thời gian niệm; hiệu ứng trúng gồm tiếng va chạm và tiếng gió theo sau, chỉ phát khi thực sự trúng. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Yone** | E có thoại lúc xuất hồn và lúc trở về; bóng có tóc và tà áo lay nhẹ khi đứng yên. Thêm dải đỏ và cánh đào xoay dọc dây hồn. Bổ sung âm thanh di chuyển, đánh thường và các sự kiện chiến đấu liên quan. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Yasuo** | Thêm thoại và âm thanh chiến đấu, gồm tiếng Q chọc/trúng, các nhịp của R, W dựng tường/chặn đạn và E lướt. Gió nền W chỉ phát khi tường còn hiện trong khung nhìn và dừng lúc tạm dừng. Các tệp gốc tải được và các mẫu thay thế đều lưu trong game, không phát trực tiếp từ Wiki. |
| **Hình ảnh & âm thanh** | 🔵 **Cập nhật** | **Yasuo, Yone và âm thanh** | Icon loa ở màn hình chính và trong trận mở bảng **Âm thanh**, với thanh Tổng, Hiệu ứng và Giọng tướng cùng nút tắt tiếng. SFX mặc định 5%, giọng 20%; giữ các mức người chơi đã lưu. |
| **AI & bot** | 🔵 **Cập nhật** | **Yasuo bot** | Ưu tiên dùng Tường Gió để chặn đạn có nguy cơ sắp trúng, thay vì dựng tường chỉ vì đối thủ đứng xa. Đã thử với Q Karma, R Irelia và lốc Yasuo. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Atakhan tại Cầu Gió** | Bỏ mức 340 HP cố định ghi đè chỉ số boss khi Atakhan xuất hiện tại Cầu Gió. Máu được tính theo cấp player lúc xuất hiện, đạt 1.330 HP ở cấp 3 và 1.960 HP ở cấp 10. Atakhan vẫn rút lui khi còn tối đa 100 HP. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Atakhan tại Cầu Gió** | Thêm ba chiêu cho Atakhan. Vuốt Hủy Diệt được ưu tiên khi player áp sát, báo trước 0,7 giây rồi quét phía trước. Ở xa, boss luân phiên Hắc Cầu và Gai Huyết Sắc. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Atakhan tại Cầu Gió** | Hắc Cầu báo trước 0,85 giây rồi bắn ba đạn đuổi, giới hạn tốc độ đổi hướng ở 1,6 radian/giây và tồn tại 2,2 giây. Đạn bị Tường Gió chặn. Đạn trong đòn mở đầu Cầu Gió cũng đuổi theo player. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Atakhan tại Cầu Gió** | Gai Huyết Sắc khóa vùng mặt đất dưới player khi bắt đầu niệm, báo trước 1,05 giây rồi gây sát thương một lần. Player có thể chạy khỏi vùng đỏ hoặc nhảy vượt gai. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Atakhan tại Cầu Gió** | Khi máu còn tối đa 50%, Hắc Cầu bắn năm đạn, Gai Huyết Sắc tạo ba vùng có khe né và boss giảm thời gian chờ giữa các đòn. Mỗi chiêu vẫn có 0,65 giây hồi động tác để phản công. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Atakhan tại Cầu Gió** | Vẽ vùng nguy hiểm, hướng bắn và tên chiêu trên màn chơi. Khống chế hủy chiêu đang lấy đà, bảng Dev mở chặn boss tung chiêu mới. Các đòn mới dùng chung luồng nhận sát thương và vẫn được Shen hỗ trợ đỡ đòn. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Atakhan tại Cầu Gió** | Bổ sung thanh máu cho 3 NPC hỗ trợ (`Irelia`, `Shen`, `Karma`) trong trận Atakhan; Atakhan ưu tiên mục tiêu ở gần và có thể tấn công trực tiếp cả NPC hỗ trợ lẫn người chơi. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Atakhan tại Cầu Gió** | Khi người chơi rời khỏi cầu hoặc ngoài tầm giao chiến của Atakhan, NPC hỗ trợ tạm ngừng đánh boss. Nếu toàn bộ NPC hỗ trợ bị hạ, Atakhan chủ động truy đuổi người chơi thay vì đứng yên. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Atakhan tại Cầu Gió** | Irelia, Shen và Karma chủ động bám theo Atakhan khi boss bị dụ ra giữa cầu, giữ vị trí hợp lý và tung kỹ năng trong tầm. Họ hỗ trợ nhưng không kết liễu boss thay Yasuo. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Atakhan tại Cầu Gió** | Cân bằng lại sát thương và nhịp ra đòn của Atakhan cùng chỉ số máu hỗ trợ (`Irelia` 520 HP, `Shen` 680 HP, `Karma` 440 HP) để trận đánh có độ khó và căng thẳng hơn. |
| **Sửa lỗi** | 🟠 **Sửa lỗi** | **Địa hình, Cầu Gió và sửa lỗi** | Sửa lỗi chung để toàn bộ quái, boss (bao gồm Atakhan) và bot tướng nhận biết mép địa hình, tự dừng trước bờ vực thay vì lao xuống khi truy đuổi người chơi; đồng thời khôi phục lên bệ hợp lệ nếu bị hất rơi khỏi nền. |
| **Sửa lỗi** | 🟠 **Sửa lỗi** | **Địa hình, Cầu Gió và sửa lỗi** | Áp dụng hiệu ứng lún Cầu Gió cho cả quái, boss và NPC hỗ trợ khi đi trên cầu giống người chơi. |
| **Sửa lỗi** | 🟠 **Sửa lỗi** | **Địa hình, Cầu Gió và sửa lỗi** | Sửa lỗi vật phẩm rơi sai vị trí ở khu vực có vực sâu để vật phẩm bám đúng mặt nền/bệ hợp lệ. |
| **Sửa lỗi** | 🟠 **Sửa lỗi** | **Địa hình, Cầu Gió và sửa lỗi** | Reset toàn bộ trạng thái kỹ năng và vật phẩm tạm thời khi người chơi chết. |
| **Sửa lỗi** | 🟠 **Sửa lỗi** | **Dev Mode, Ionia và sửa lỗi** | Sửa hồi sinh khi vào lại Campaign sau khi chết, hiển thị đúng điểm hồi sinh và giữ tiến độ. Enter/Space đi qua cùng màn tải như nút bắt đầu; chọn nút Dev bằng bàn phím không bị chuyển nhầm sang Campaign. |
| **Sửa lỗi** | 🟠 **Sửa lỗi** | **Dev Mode, Ionia và sửa lỗi** | Giữ riêng số bình trong Dev khi nâng cấp ở chỗ Karma, không thay số bình Campaign; sửa bộ đếm ba đòn Q của Shen và nhãn giao diện. |
| **Sửa lỗi** | 🟠 **Sửa lỗi** | **Dev Mode, Ionia và sửa lỗi** | Tách **Player** và **Bot** thành hai bảng chọn bằng avatar; bot dùng được cùng danh sách năm tướng chơi được, còn unit chưa có ảnh hiện tên. Chỉ bot trong Dev uống bình khi dưới 80% máu, nếu còn bình và chưa có hiệu ứng hồi đang chạy. |
| **Sửa lỗi** | 🟠 **Sửa lỗi** | **Dev Mode, Ionia và sửa lỗi** | Boss dùng chung đường xuống bậc an toàn trong Dev. Bù nhìn cố định của làng Ionia không còn bị xóa khi vào khu tập, đổi hoặc dọn quái test; trận đấu riêng với bot vẫn chỉ có đối thủ đã chọn. |
| **Sửa lỗi** | 🟠 **Sửa lỗi** | **Dev Mode, Ionia và sửa lỗi** | Atakhan không còn tụt khỏi bậc khi bị đánh, choáng hoặc trúng R Yone. Hoa đào và bướm ở Ionia bám tọa độ trong làng, không nhảy theo camera. |
| **Sửa lỗi** | 🟠 **Sửa lỗi** | **Dev Mode, Ionia và sửa lỗi** | Phím **P** mở cửa hàng khi đứng gần NPC bán đồ; **F** vẫn trò chuyện. Bỏ nút chơi lại từ đầu khỏi menu Tạm dừng. |
| **Tối ưu & kiểm thử** | 🔵 **Cập nhật** | **Kiểm tra QA và test Windows** | Đối chiếu lại 7 lỗi trong `review.md`: các mục cài đặt, đồng bộ bảng Dev, cờ nhận bình ở Dev, tooltip bản đồ, migrate save, hủy input cảm ứng và script Windows đều đã có bản sửa trong `main` và được ghi trong mục ngày 19/12. |
| **Tối ưu & kiểm thử** | 🔵 **Cập nhật** | **Kiểm tra QA và test Windows** | Sửa lệnh test cho Node 26 trên Windows: `tsx` không còn gọi API truy vấn user bị lỗi `uv_os_get_passwd`; bộ test chạy qua Node test runner và giữ 166/166 test đạt. |

## 19/12/2026

| Nhóm | Loại | Mục | Thay đổi người chơi thấy |
| :--- | :--- | :--- | :--- |
| **Cân bằng** | 🔴 **Nerf** | **Cân bằng tướng và giao tranh** | Giảm mức tăng mỗi cấp của Yasuo và Yone cho cả người chơi và bot từ 10 xuống 5 công, từ 5 xuống 2 giáp và từ 5 xuống 2 kháng phép. Ở cấp 30, chỉ số cơ bản còn 205 công, 78 giáp và 78 kháng phép. Máu vẫn tăng 60 mỗi cấp. |
| **Cân bằng** | 🔵 **Cập nhật** | **Cân bằng tướng và giao tranh** | Đưa [bản cập nhật giao tranh #1](https://github.com/khanh2142/2D_game_lol/pull/1) vào `main`. Khiên nội tại Yasuo bằng 3% máu tối đa, tồn tại 1,25 giây rồi hồi trong 11 giây. |
| **Cân bằng** | 🔵 **Cập nhật** | **Cân bằng tướng và giao tranh** | Lốc Q3 Yasuo và R Yone vẫn trúng nếu chạm chân mục tiêu đang nhảy. Người chơi có thể nhảy lần hai từ đỉnh cú nhảy đầu tiên. Bot không còn tự nhảy lần hai. |
| **Sửa lỗi** | 🟠 **Sửa lỗi** | **Giao diện và sửa lỗi** | Bấm avatar để xem cấp độ, máu, công kích, giáp, kháng phép, tốc độ đánh và tốc độ di chuyển. |
| **Sửa lỗi** | 🟠 **Sửa lỗi** | **Giao diện và sửa lỗi** | Sửa lỗi bot tiếp tục tấn công khi bảng Dev mở lại sau khi tạm dừng. Nói chuyện với Arelia trong Dev không còn làm số bình máu giảm từ 99 xuống 2. |
| **Sửa lỗi** | 🟠 **Sửa lỗi** | **Giao diện và sửa lỗi** | Khi đọc bản lưu cũ chưa có thông tin nhận quà, game dựa vào tiến độ chơi để xác định quyền dùng Bình máu Poro. Bản lưu chưa có tiến độ không còn tự mở khóa bình. |
| **Sửa lỗi** | 🟠 **Sửa lỗi** | **Giao diện và sửa lỗi** | Tooltip của hai điểm Ionia trên bản đồ mở xuống dưới để tránh bị cắt tên vùng. Các nút di chuyển và nhảy tự nhả khi thao tác cảm ứng bị hủy. |
| **Tối ưu & kiểm thử** | 🔵 **Cập nhật** | **Cài đặt và kiểm thử** | Gỡ các gói không dùng và phiên bản `esbuild` xung đột với Vite. Thêm `package-lock.json`, lệnh `npm test` và sửa `npm run clean` để chạy được trên Windows. Cấu hình Vite dùng `import.meta.dirname`. |

## 18/12/2026

| Nhóm | Loại | Mục | Thay đổi người chơi thấy |
| :--- | :--- | :--- | :--- |
| **Cân bằng** | 🔵 **Cập nhật** | **Cân bằng chỉ số tướng** | Yasuo và Yone bắt đầu ở cấp 1 với 500 HP, 60 công, 20 giáp và 20 kháng phép. Bản ngày 18/12 tăng 60 HP, 10 công, 5 giáp và 5 kháng phép mỗi cấp. Chỉ số Dev cấp 30 cũng tính đầy đủ theo cấp. |
| **Cân bằng** | 🔵 **Cập nhật** | **Cân bằng chỉ số tướng** | Tốc độ đánh bắt đầu ở 900 ms/đòn, giảm 5 ms mỗi cấp và chặn ở 600 ms/đòn. Tốc độ di chuyển giữ ở 320 px/s theo nhịp map platform hiện tại. |
| **Cân bằng** | 🔵 **Cập nhật** | **Cân bằng chỉ số tướng** | Tốc độ đánh scale tốc độ ra đòn Q và hồi Q1/Q2 cho Yasuo, Yone và bot. Q3 vẫn giữ khóa hồi tối thiểu 1,25 giây để tránh spam. |
| **Cân bằng** | 🔵 **Cập nhật** | **Cân bằng chỉ số tướng** | Sát thương vật lý/ma thuật áp dụng giáp/kháng phép tương ứng cho player và bot tướng; bonus giáp từ trang bị vẫn cộng vào giáp vật lý. |
| **Cân bằng** | 🟢 **Buff** | **Cân bằng chỉ số tướng** | Nâng toàn diện chỉ số (HP, công, tốc độ di chuyển, tốc độ ra đòn và phần thưởng) cho 8 unit quái thường ở các vùng đất để tương xứng với bộ chỉ số tướng mới. Bù nhìn tập kiếm (`dummy`) được ghi chú riêng là mục tiêu luyện tập, không tính là unit thường nên giữ nguyên thông số. |
| **Giao diện** | 🔵 **Cập nhật** | **Giao diện và tài nguyên** | Thay thương nhân đầu tiên ở Làng Cổ Ionia bằng model Arelia do người chơi cung cấp, hiển thị trong màn chơi và hội thoại cửa hàng. |
| **Giao diện** | 🔵 **Cập nhật** | **Giao diện và tài nguyên** | Arelia quay model sang trái hoặc phải theo vị trí player khi player chạy qua; tên và biểu tượng cửa hàng giữ nguyên chiều đọc. |
| **Giao diện** | 🔵 **Cập nhật** | **Giao diện và tài nguyên** | Đảo hướng lật sprite Arelia để mặt model nhìn cùng hướng player chạy. |
| **Giao diện** | 🔵 **Cập nhật** | **Giao diện và tài nguyên** | Người chơi mới bắt đầu với 0 Bình máu Poro. Sau khi qua Đèo Gió, nói chuyện với Arelia ở Ionia sẽ nhận miễn phí 2 bình đúng một lần; sau đó mới mở mua thêm bình và đi tiếp vào Rừng Linh Hồn. Nhiệm vụ gặp Arelia được hiển thị trong danh sách nhiệm vụ và trạng thái nhận quà lưu theo save. |
| **Giao diện** | 🔵 **Cập nhật** | **Giao diện và tài nguyên** | Trước khi hoàn thành lần nói chuyện đầu với Arelia, ô vật phẩm số 1 để trống, không hiện icon hay số bình; icon Bình máu Poro xuất hiện sau khi nhận quà. Dev mode vẫn giữ bình máu để luyện kỹ năng. |
| **Giao diện** | 🔵 **Cập nhật** | **Giao diện và tài nguyên** | Giảm hồi máu cơ bản của Bình máu Poro từ 16% xuống 8% HP tối đa trong 6 giây, sức chứa ban đầu 2 bình. Arelia nâng mỗi bậc thêm 1% đến 20%: **8→9** tốn 1.000 Vàng, **9→10** tốn 2.000 Vàng; mốc 15% tốn 9.000 Vàng và mốc 20% tốn 16.000 Vàng. Giá tăng dần qua các bậc. Đạt 10%, 15%, 20% tăng sức chứa và tặng thêm 1 bình mỗi mốc, tối đa 5 bình. Save cũ được chuẩn hóa theo mức sức chứa mới. |
| **Giao diện** | 🔵 **Cập nhật** | **Giao diện và tài nguyên** | Thu gọn popup Arelia thành hai cột trên màn hình rộng; chỉ hiển thị mức hồi máu hiện tại và giá của lần nâng cấp kế tiếp, bỏ danh sách toàn bộ các mốc để popup vừa màn hình. |
| **Giao diện** | 🔵 **Cập nhật** | **Giao diện và tài nguyên** | Giới hạn cửa hàng Arelia vào quà Bình máu Poro lần đầu và nâng cấp Bình máu Poro; bỏ mua bình, nội lực, phong đan, rèn kiếm và nâng giáp khỏi hội thoại của cô ấy. Các mặt hàng và nâng cấp khác vẫn ở menu Trang Bị. |
| **Giao diện** | 🔵 **Cập nhật** | **Giao diện và tài nguyên** | Giảm độ đục nền bảng nhiệm vụ, làm phần tiêu đề và nhiệm vụ hiện tại nhẹ hơn để player thấy địa hình phía sau. |
| **Giao diện** | 🔵 **Cập nhật** | **Giao diện và tài nguyên** | Khi nâng cấp Bình máu Poro tại Arelia, hiển thị hộp thoại riêng cho kết quả thành công hoặc thất bại, kèm thông báo và nút xác nhận. |
| **Giao diện** | 🔵 **Cập nhật** | **Giao diện và tài nguyên** | Hiển thị tên phía trên thanh máu của quái thường để nhận diện từng loại unit trong giao tranh. |
| **Giao diện** | 🔵 **Cập nhật** | **Giao diện và tài nguyên** | Bot tướng trong Dev cũng bắt đầu với 2 Bình máu Poro hồi 8% để thống nhất mức cơ bản mới. |
| **Giao diện** | 🔵 **Cập nhật** | **Giao diện và tài nguyên** | Chuyển toàn bộ font giao diện, tiêu đề và chữ trong canvas sang bộ Beaufort for LoL lưu local; hỗ trợ đầy đủ ký tự tiếng Việt và bỏ Google Fonts cũ. |
| **Giao diện** | 🔵 **Cập nhật** | **Giao diện và tài nguyên** | Lưu icon Bình máu Poro trong `public/assets/icon/` và dùng file local cho HUD, status và cửa hàng. |
| **Giao diện** | 🔵 **Cập nhật** | **Giao diện và tài nguyên** | Menu Bản đồ chỉ hiển thị bản đồ Runeterra theo địa hình ảnh tham khảo; bỏ danh sách thẻ vùng và sơ đồ tuyến đường nhỏ. Chấm vàng đánh dấu vùng hiện tại; các điểm trên bản đồ cho phép dịch chuyển đến vùng đã mở khóa. |
| **Giao diện** | 🔵 **Cập nhật** | **Giao diện và tài nguyên** | Giới hạn kích thước cửa sổ Bản đồ theo cả chiều rộng và chiều cao màn hình để toàn bộ bản đồ vừa khít khi mở. |
| **Giao diện** | 🔵 **Cập nhật** | **Giao diện và tài nguyên** | Thu nhỏ chấm đánh dấu trên bản đồ; rê chuột vào chấm hiện tooltip tên vùng, mô tả và trạng thái dịch chuyển. |
| **Giao diện** | 🔵 **Cập nhật** | **HUD** | Ô vật phẩm 1/2/3 dùng chung giao diện slot Q/W/E/R, gồm phím góc trên, icon không kèm nhãn tên, số lượng góc dưới và mặt đồng hồ hồi chiêu. Bình HP/MP có 1 giây hồi sau khi dùng; Phong Đan hiển thị đồng hồ trong 8 giây hiệu lực và không thể dùng chồng. |
| **Giao diện** | 🔵 **Cập nhật** | **HUD** | Bình hồi HP hiển thị icon Bình máu Poro ở giữa nút; số lượng không có tiền tố `x` và nằm ở góc dưới bên phải. Cửa hàng cũng dùng tên/icon Poro; hồi máu, số lượng và giá mua giữ nguyên. |
| **Giao diện** | 🔵 **Cập nhật** | **HUD** | Thay icon tiền ở HUD, màn hình chính và các bảng hiển thị số dư bằng SVG `money_icon.svg` do người dùng cung cấp. |
| **Giao diện** | 🔵 **Cập nhật** | **HUD** | Tiến trình EXP hiển thị thành vòng viền quanh avatar, bắt đầu từ vị trí 6 giờ và chạy theo chiều kim đồng hồ; đổi màu theo tướng. Nhãn cấp độ nằm bên dưới vòng tròn và dòng phần trăm EXP được bỏ khỏi HUD. |
| **Giao diện** | 🔵 **Cập nhật** | **Phòng Dev và modal** | Khi bắt đầu lại duel Dev, cờ panel được mở lại đồng bộ với bảng Dev để bot không tự đánh khi bảng đang hiển thị. |
| **Giao diện** | 🔵 **Cập nhật** | **Phòng Dev và modal** | Modal túi đồ, bản đồ và NPC tạm dừng toàn bộ gameplay update, nên quái không tiếp tục gây sát thương trong lúc xem modal. |
| **Giao diện** | 🔵 **Cập nhật** | **Phòng Dev và modal** | Phím `M` và `B` vẫn được xử lý khi modal đang mở để đóng hoặc chuyển modal nhanh. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Loot và nhặt vật phẩm** | Tiền rơi hiển thị bằng icon đồng xu vàng theo ảnh tham khảo. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Loot và nhặt vật phẩm** | Vật phẩm rơi không tự hút về phía người chơi; khi người chơi đứng trong bán kính 42 px, vật phẩm tự nhặt và cập nhật nội lực/vàng. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Loot và nhặt vật phẩm** | Quái không còn rơi ngọc hồi HP; đồ rơi chỉ còn vàng và ngọc nội lực, giữ nguyên xác suất ngọc nội lực trước đây. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Loot và nhặt vật phẩm** | Bình máu Poro hồi tổng 16% HP tối đa theo 6 nhịp, mỗi nhịp cách 1 giây. Dùng thêm bình cộng thêm 6 giây hiệu lực mà không tăng lượng hồi mỗi nhịp; status bar hiển thị icon dạng đồng hồ như nội tại Yasuo, có số giây ở giữa. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Loot và nhặt vật phẩm** | Bot Yasuo/Yone trong duel Dev có 3 Bình Poro và tự dùng khi HP còn 50% trở xuống; hồi theo cùng 6 nhịp, 16% HP tối đa mỗi bình. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Loot và nhặt vật phẩm** | HUD tướng/boss địch hiển thị các trạng thái đang có như nội tại, hồi máu Poro, khiên Yone, xuất hồn, dấu E và khống chế, kèm đồng hồ và thời gian còn lại khi phù hợp. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Loot và nhặt vật phẩm** | Khi player hoặc bot tướng đang hồi máu Poro, phát hoạt ảnh hồi máu lặp từ sprite sheet 8 khung, hòa sáng xanh quanh nhân vật đến khi hiệu ứng kết thúc. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Loot và nhặt vật phẩm** | Thu nhỏ hoạt ảnh hồi máu theo kích thước tướng và căn giữa quanh thân để không lấn quá xa khỏi player hoặc bot. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Loot và nhặt vật phẩm** | HUD hiển thị HP và giáp ảo của player, bot và boss dưới dạng số nguyên, không để lộ phần thập phân của HP nội bộ. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Loot và nhặt vật phẩm** | Bỏ thẻ tên khu vực ở giữa HUD; danh sách nhiệm vụ chuyển sang góc phải dưới các nút tiện ích, có tiến độ nhiệm vụ hiện tại và nút thu gọn. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Loot và nhặt vật phẩm** | Avatar player có hiệu ứng hover, con trỏ bàn tay và mở trang bị khi bấm; các nút và liên kết có thể bấm dùng con trỏ bàn tay thống nhất. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Loot và nhặt vật phẩm** | Bù nhìn tập kiếm dùng model tĩnh khi đứng yên; chỉ chạy animation khi trúng đòn, bỏ animation idle và choáng. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Loot và nhặt vật phẩm** | Căn lại bù nhìn cao ngang tướng và hạ phần đế xuống sát mặt đất. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Loot và nhặt vật phẩm** | Bù nhìn có HP vô hạn, thanh máu trên đầu và HUD mục tiêu như tướng; HUD hiển thị `∞/∞` và các trạng thái đang tác động lên bù nhìn. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Loot và nhặt vật phẩm** | Thanh máu luyện tập của bù nhìn tụt theo sát thương từng đòn, giữ HP thật ở vô cực và hồi đầy sau 1 giây không nhận sát thương. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Loot và nhặt vật phẩm** | Icon trạng thái của player và tướng/boss địch hiện tooltip theo giao diện game khi hover hoặc dùng bàn phím; con trỏ trên status bar giữ dạng mặc định. Trạng thái E của Yone cũng hiển thị đồng hồ trên icon. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Nhiệm vụ, cửa hàng và tinh gọn cơ chế** | Ẩn các nhiệm vụ cốt truyện và nhiệm vụ phụ gặp Arelia khỏi bảng nhiệm vụ trên HUD ngay sau khi hoàn thành; thêm nút biểu tượng con mắt bên phải tiêu đề để mở modal **Danh Sách Nhiệm Vụ**, xem lại toàn bộ nhiệm vụ đã xong, đang làm và chưa mở. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Nhiệm vụ, cửa hàng và tinh gọn cơ chế** | Khi không đủ Vàng nâng cấp Bình máu Poro trong cửa hàng Arelia, nút nâng cấp chuyển sang màu xám (`disabled`), đổi con trỏ và chặn hoàn toàn sự kiện click. |
| **Campaign & bản đồ** | 🔵 **Cập nhật** | **Nhiệm vụ, cửa hàng và tinh gọn cơ chế** | Loại bỏ hoàn toàn cơ chế **Nội Lực (MP)**, **Phong Đan** và nâng cấp trang bị **Kiếm Thép Lãng Khách** / **Áo Vải Lãng Du** khỏi `worldData`, `types`, `save`, `engine`, `renderer`, HUD, túi đồ/cửa hàng và bảng Dev; thanh vật phẩm nhanh chỉ giữ ô **Bình máu Poro (1)** và bỏ rớt ngọc nội lực. |
| **Tối ưu & kiểm thử** | 🔵 **Cập nhật** | **Tái cấu trúc mã nguồn và Unit Test** | Tách `src/game/engine.ts` và `src/game/renderer.ts` thành các module theo tướng trong `src/game/champions/` (`yasuo.ts`, `yasuoRenderer.ts`, `yoneCombat.ts`, `yoneRenderer.ts`, `championBotRunner.ts`, `botRenderer.ts`) và theo hệ thống trong `src/game/systems/` (`context.ts`, `combat.ts`, `physics.ts`, `enemies.ts`, `projectiles.ts`, `quests.ts`, `devSandbox.ts`, `hudSnapshot.ts`, `worldRenderer.ts`, `enemyRenderer.ts`, `imageCache.ts`); giữ `engine.ts` và `renderer.ts` làm lớp điều phối gọn nhẹ, không phá vỡ API giao tiếp với React. |
| **Tối ưu & kiểm thử** | 🔵 **Cập nhật** | **Tái cấu trúc mã nguồn và Unit Test** | Tách thuần hàm tính chỉ số tướng và công thức sát thương đầu ra/đầu vào (chí mạng, xuyên giáp Trăn Trối, giáp/kháng phép, nội tại Yasuo, khiên và kết liễu Yone) trong `src/game/systems/combat.ts`. |
| **Tối ưu & kiểm thử** | 🔵 **Cập nhật** | **Tái cấu trúc mã nguồn và Unit Test** | Bổ sung 3 bộ unit test mới trong `tests/`: `tests/combatDamage.test.ts` (công thức sát thương), `tests/championBot.test.ts` (logic AI chọn chiêu của bot Yasuo/Yone) và `tests/save.test.ts` (tải, chuẩn hóa save cũ và giới hạn dữ liệu trong `loadSaveData`), chạy qua `npx tsx --test tests/*.test.ts`. |

## 17/12/2026 · Bản cập nhật buổi chiều

| Nhóm | Loại | Mục | Thay đổi người chơi thấy |
| :--- | :--- | :--- | :--- |
| **Cơ chế** | 🔵 **Cập nhật** | **Yasuo · Q3** | Q3 của Yasuo và Yone có thời gian hồi tối thiểu **1,25 giây**. Khóa này vẫn áp dụng trong Dev khi bật 0s CD để tránh spam Q3. |
| **Cơ chế** | 🔵 **Cập nhật** | **Yone · R** | R của Yone giữ vạch báo ở độ cao lúc nhấn khi đang nhảy hoặc rơi. Khi đứng trên mặt đất, vạch vẫn bám theo bề mặt như trước. |
| **Cơ chế** | 🔵 **Cập nhật** | **Yone · R** | R giờ gom các mục tiêu trúng chiêu: địch bị hất tung sẽ được kéo nhanh trong 0,34 giây về cụm phía sau Yone tại điểm kết thúc đường R, giữ ở đó đến hết pha R rồi tiếp tục rơi theo thời gian hất tung còn lại. |
| **Cơ chế** | 🔵 **Cập nhật** | **Yone** | Khi Yone dùng E thu hồn hoặc R, toàn bộ pha kỹ năng có trạng thái **Không thể ngăn cản**: vẫn nhận sát thương nhưng không bị hất tung/choáng. Text trạng thái hiện nổi ngay tại vị trí Yone lúc cast, không thêm chip vào HUD. |
| **Cơ chế** | 🔵 **Cập nhật** | **Yone · E** | E thu hồn theo đường thẳng trong 0,28–0,90 giây tùy khoảng cách tới bóng. Thời gian tính cả 0,18 giây chuẩn bị. Luật kết liễu ở ngưỡng 8% HP vẫn áp dụng cho mục tiêu đã nhận sát thương trong lúc xuất hồn. |
| **Cơ chế** | 🔵 **Cập nhật** | **Yone · Q3** | Q3 có hai sprite sheet trong suốt, mỗi sheet sáu frame. Luồng chính là mũi lao gió trắng xanh với vệt thẳng mảnh, bám ngay trước hai mũi kiếm. Lớp phụ gồm hai đến ba vệt thấp, mờ và lệch nhịp ở sát chân. Hai lớp cùng đổi hướng với Yone và tắt khi hết lướt. Hiệu ứng được tạo bằng ImageGen theo ba giai đoạn tụ, lao và tan. |
| **Cơ chế** | 🔵 **Cập nhật** | **Yone** | Khi tích đủ hai Q, Yone có vòng gió Q3 sẵn sàng riêng: hai lớp trước/sau chân, neo theo thân, cuộn nhẹ một lần rồi lặp; vòng tan nhanh khi tung Q3 hoặc mất trạng thái sẵn sàng. |
| **Cơ chế** | 🔵 **Cập nhật** | **Yone** | Bản này đưa Yone vào phòng Dev cùng bộ kỹ năng, chân dung và icon riêng. E khóa chuyển vùng trong lúc xuất hồn. R báo trước điểm đến trên mặt đất và để lại bóng mờ dọc đường chém. |
| **Cơ chế** | 🔵 **Cập nhật** | **Yasuo · R** | R chỉ chọn kẻ địch đang ở trên không do bị hất tung. Ưu tiên mục tiêu vừa bị hất tung gần nhất theo thời điểm trong khung nhìn và trong bán kính 285 px. Các mục tiêu đủ điều kiện trong bán kính 115 px quanh mục tiêu đó cùng vào một cụm. |
| **Cơ chế** | 🔵 **Cập nhật** | **Yasuo · R** | R giữ mục tiêu tại độ cao lúc trúng chiêu trong 0,96 giây. Mục tiêu vẫn bị choáng trong lúc rơi và thoát choáng khi chạm đất. Icon và vệt chỉ đường R hiển thị cho cụm sẽ bị chọn. |
| **Cơ chế** | 🔵 **Cập nhật** | **Yasuo · Q3** | Q3 giảm quãng đường tâm lốc bay xuống 416 px. Áp dụng cho người chơi, bot và nút thử trong Dev. |
| **Giao diện** | 🔵 **Cập nhật** | **HUD và phòng Dev** | HUD gọn hơn, bỏ thanh nội lực và đặt icon nội tại dưới HP. Kỹ năng và nội tại có hồi chiêu dùng mặt đồng hồ quay theo chiều kim đồng hồ. Nội lực của Yasuo vẫn xem được qua chú thích bình nội lực và kỹ năng tiêu hao. |
| **Giao diện** | 🔵 **Cập nhật** | **HUD và phòng Dev** | Số sát thương vật lý màu trắng, sát thương phép màu xanh dương và sát thương chí mạng màu đỏ cam. Cỡ số tăng theo sát thương, kèm [icon chí mạng của LMHT](https://raw.communitydragon.org/15.15/game/assets/ux/floatingtext/criticon.png). |
| **Giao diện** | 🔵 **Cập nhật** | **HUD và phòng Dev** | HP thật và số HP cập nhật ngay. Thanh đỏ và đoạn giáp ảo trắng bên phải chuyển độ rộng trong khoảng 200 ms. Nếu nhận thêm hit trong lúc thanh đang chạy, thanh tiếp tục từ độ rộng đang thấy. Hit được giáp hấp thụ hoàn toàn chỉ tác động lên lớp giáp. |
| **Giao diện** | 🔵 **Cập nhật** | **HUD và phòng Dev** | Sát thương và nhãn khống chế tách thành hai lane hiển thị, nhãn khống chế lùi lên trên và cỡ chữ combat giảm nhẹ để tránh chồng lên nhau. |
| **Giao diện** | 🔵 **Cập nhật** | **HUD và phòng Dev** | Giáp ảo trên HUD nay nối liền bên phải phần HP đỏ trong cùng một thanh; khi tổng HP + giáp vượt sức chứa, hai đoạn được co tỷ lệ để luôn vừa khít thanh hiện tại. |
| **Giao diện** | 🔵 **Cập nhật** | **HUD và phòng Dev** | Chọn Yasuo hoặc Yone trong Dev sẽ đưa tướng về cấp 30. Chỉ số tăng nhẹ so với mức Dev cũ, tăng HP để đánh thử lâu hơn. Có thể chọn Bot Yasuo hoặc Bot Yone độc lập với tướng đang điều khiển, xem log sát thương và đấu lại ngay. |
| **Giao diện** | 🔵 **Cập nhật** | **HUD và phòng Dev** | Bot dùng bộ kỹ năng của tướng, tích Q3 và tìm cơ hội dùng R. Bot Yasuo có thể dùng W chặn lốc và E lướt theo giới hạn từng mục tiêu. Bot Yone dùng W tạo khiên, E xuất hồn và thu hồn để kết liễu mục tiêu đủ điều kiện. |
| **Giao diện** | 🔵 **Cập nhật** | **HUD và phòng Dev** | Bot tướng trong Dev chỉ tấn công khi bảng Dev đã thu gọn; lúc bảng đang mở, bot dừng hành động để không phá nhịp test. Khi được phép hoạt động, bot spawn cách player xa hơn và tự áp sát tìm mục tiêu. |
| **Giao diện** | 🔵 **Cập nhật** | **HUD và phòng Dev** | Bot tướng có logic truy đuổi theo độ cao: tự chạy tới dưới bậc của player, nhảy lên bậc kế tiếp và dùng thêm một lần nhảy có kiểm soát cho các bậc cao hơn khi cần. |
| **Giao diện** | 🔵 **Cập nhật** | **HUD và phòng Dev** | Bật Bất tử trong Dev áp dụng cho cả player và bot tướng: sát thương vẫn hiện trên HUD/log nhưng HP được giữ tối thiểu 1 để luyện kỹ năng không kết thúc kèo. |
| **Giao diện** | 🔵 **Cập nhật** | **HUD và phòng Dev** | Đòn đánh thường Yasuo dùng ngẫu nhiên một trong hai sprite sheet Attack type 1/2; áp dụng cho player và bot Yasuo. |
| **Giao diện** | 🔵 **Cập nhật** | **HUD và phòng Dev** | Thay lại asset Attack type 1/2 theo đúng hai sheet ngang người dùng cung cấp (mỗi sheet 5 frame). Loader cắt 5 ô ngang riêng biệt; mỗi lần đánh chỉ lấy một sheet type 1 hoặc type 2, không ghép pose giữa các sheet. |
| **Giao diện** | 🔵 **Cập nhật** | **HUD và phòng Dev** | Phím A đánh thường. Chuột tương tác với HUD, gồm bấm icon Q, W, E và R để thi triển. |
| **Giao diện** | 🔵 **Cập nhật** | **HUD và phòng Dev** | Nef thời gian đánh thường cơ bản của Yasuo và Yone còn 0,72 giây giữa hai lần A. Player và bot dùng chung cấu hình này, nên giữ nguyên sát thương/animation nhưng không còn spam A liên tục. |
