# Yasuo

[← Tất cả tướng](README.md) · [Changelog chung](../CHANGELOG.md)

| Ngày | Trạng thái | Loại | Mục | Thay đổi |
| :--- | :--- | :--- | :--- | :--- |
| 23/12/2026 | Bản vá | 🟠 **Sửa lỗi** | **R / Nộ** | R nạp 100 Nộ, khiên 4% trong R + 1 giây. Không nhận sát thương thì về khiên 3% và giữ 100 Nộ; mất Nộ khi khiên hấp thụ sát thương. Cả player và bot, không cộng dồn. |
| 23/12/2026 | Bản vá | 🟠 **Sửa lỗi** | **Hiệu ứng Cầu Gió** | Tường gió, lốc Q3 và dấu/tàn ảnh R hiển thị theo độ võng cầu. |
| 23/12/2026 | Bản vá | 🟠 **Sửa lỗi** | **E / R** | E ngừng ở vách; R tìm điểm đáp có sàn phù hợp. Bot không chọn E qua khe không an toàn. |
| 22/12/2026 | Bản vá | 🟢 **Buff** | **R Trăn Trối** | Tầm dùng R **285 → 400 px**, không phụ thuộc hướng nhìn hoặc khung camera; bot cùng tầm. |
| 22/12/2026 | Bản vá | 🔵 **Cập nhật** | **Dấu E** | Icon E không viền vàng trên đầu địch với vòng quét từ 12 giờ, không đếm số. |
| 22/12/2026 | Bản vá | 🔵 **Sửa cơ chế** | **E Quét Kiếm** | Sát thương riêng E lướt là phép, tính qua kháng phép; Q xoáy giữ loại sát thương vật lý. |
| 22/12/2026 | Bản vá | 🟢 **Buff** | **R Trăn Trối** | R hợp lệ tạo ngay khiên nội tại 4% máu tối đa, kéo dài hết hoạt ảnh + 1 giây; không cộng chồng. Nội tại di chuyển vẫn 3%. |
| 22/12/2026 | Bản vá | 🟢 **Buff AI** | **Bot E+Q1 / E+Q2** | Bot biết lướt và chém xoay cả hai tầng thường, chỉ cộng tầng khi trúng; không hất tung, không ép chí mạng. Kiểm tra riêng hồi E/Q và địa hình an toàn. |
| 22/12/2026 | Bản vá | 🔵 **Làm lại** | **Nội tại** | Tích Nộ xanh theo quãng đường, đủ 100 tạo khiên 3% máu tối đa ngay; không hồi theo thời gian và không dùng bình mana. |
| 21/12/2026 | Bản thử Dev | 🔵 **Cập nhật** | **Bot Thử thách mặc định** | Chọn Yasuo trong Dev là dùng bản Thử thách, không cần tham số URL; Campaign không đổi. |
| 21/12/2026 | Bản thử Dev | 🔵 **Cập nhật** | **Bot Thử thách** | Nhịp xem xét hành động 0,135 → 0,060 giây (chưa cộng độ trễ theo bot); cho phép bắt đầu E từ xa hơn trên cùng mặt sàn và tận dụng sơ hở bằng Q. Không đổi quãng lướt hay tầm trúng; bật trực tiếp trong mục Độ khó bot của Dev. |
| 21/12/2026 | Bản thử Dev | 🔵 **Cập nhật** | **Bot nơ-ron** | Thử mạng 6→6→1 học chọn cự ly. Bot mặc định giữ nguyên; ứng viên chỉ bật bằng `?neuralYasuo=1`. Không đổi phòng thủ, chỉ số hay Campaign. |
| 21/12/2026 | Bản thử Dev | 🔵 **Cập nhật** | **Bot tập đấu** | Khoảng dừng khi áp sát 96 → 66 px; nhịp quyết định cơ bản 0,17 → 0,135 giây. Bỏ lùi tự động ở cự ly sát, giữ các phản xạ phòng thủ và mọi chỉ số. |
| 20/12/2026 | Main | 🔵 **Cập nhật** | **Thoại và SFX** | Bổ sung giọng tướng cùng tiếng Q chọc/trúng, W dựng/chặn đạn, E lướt và từng nhịp R. |
| 20/12/2026 | Main | 🛠️ **Sửa lỗi** | **Âm thanh mobile** | Nạp và giải mã âm thanh theo luồng khởi động để giảm hụt tiếng và phát muộn trên Safari. |
| 20/12/2026 | Main | 🔵 **Cập nhật** | **HUD Q3** | Hiện thời gian còn giữ được Q3; bộ đếm dùng chung chỉ hiển thị số. |
| 20/12/2026 | Bản vá | 🔵 **Cập nhật** | **Bot W** | Bản vá ưu tiên chặn đạn sắp trúng, thử với Q Karma, R Irelia và lốc Yasuo; không dựng tường chỉ vì đối thủ đứng xa. |
| 20/12/2026 | Bản vá | 🛠️ **Sửa lỗi** | **R và nhãn khống chế** | Bản vá dời icon báo R sang bên để không che chữ Choáng/Hất tung trên đầu địch. |
| 20/12/2026 | Bản vá | 🔵 **Cập nhật** | **Tỉ lệ model** | Căn chiều cao hình Yasuo gần ngang Yone khi đứng và chạy; giữ nguyên điểm neo chân, hitbox và tầm chiêu. |
| 19/12/2026 | Main | 🔴 **Nerf** | **Tăng trưởng** | Công mỗi cấp **+10 → +5**; giáp và kháng phép **+5 → +2**. Mốc cấp 30 của lần chỉnh: 205 công, 78 giáp và 78 kháng phép. |
| 19/12/2026 | Main | 🔴 **Nerf** | **Khiên nội tại** | Bản review dùng 4% máu tối đa; bản merge chốt **3%**. Khiên tồn tại 1,25 giây; hồi 11 giây sau cửa sổ khiên, kể cả khi vỡ sớm. |
| 19/12/2026 | Main | 🛠️ **Sửa lỗi** | **Q3 và nhảy** | Lốc kiểm tra thân người thay vì chỉ tâm; chạm chân vẫn trúng, nhảy vượt vùng đòn vẫn né được. |
| 19/12/2026 | Main | 🔵 **Cập nhật** | **Nhảy lần hai** | Người chơi thêm một lần nhảy từ đỉnh cú nhảy đầu trở đi; bot không tự nhảy lần hai. |
| 18–19/12/2026 | Main | 🔵 **Cập nhật** | **Nội tại** | Bỏ kiểu chặn riêng một đòn thường hoặc giảm một đòn kỹ năng, đổi thành khiên thật hấp thụ cả cú kích hoạt và các cú sau. |
| 18–19/12/2026 | Main | 🔴 **Nerf** | **Chí mạng** | Hệ số chốt trong code main là **1,30×**; tỷ lệ 5% cấp 1, +0,25 điểm phần trăm mỗi cấp, lên 12,25% ở cấp 30. |
| 18–19/12/2026 | Main | 🔵 **Cập nhật** | **R Trăn Trối** | Ba đòn trên không là sát thương vật lý và không chí mạng; chỉ chém hạ đất ép chí mạng. Các nhịp lần lượt 0,40 / 0,40 / 0,50 / 0,75 lần công. |
| 18–19/12/2026 | Main | 🔴 **Nerf** | **Q3 lốc xa** | Tốc độ **640 → 576 px/s**; với 0,65 giây tồn tại, tâm lốc đi khoảng **416 → 374,4 px**. Thêm 0,25 giây hồi động tác. |
| 18–19/12/2026 | Main | 🔵 **Cập nhật** | **Hồi R** | Hồi chiêu chung Yasuo/Yone ở bản main đối chiếu: **14 giây**. |
| 18–19/12/2026 | Main | 🔵 **Cập nhật** | **Bot giao tranh** | Nhận biết tín hiệu chiêu để nhảy né, truy đuổi qua bậc và tìm cửa dùng Q3/R thay vì chỉ đánh thường. |
| 18–19/12/2026 | Thử nghiệm | 🟣 **Thử nghiệm** | **Nội tại** | Đã thử giảm riêng sát thương kỹ năng 22/30/40%, rồi các mốc khiên 20%, 5%, 4%; xem báo cáo cân bằng bên dưới. Không coi các mốc thử là chỉ số hiện hành. |
| 18–19/12/2026 | Thử nghiệm | 🟣 **Thử nghiệm** | **Q3 bot** | Thử cho bot lốc có tỷ lệ chí mạng như Yone, tăng hệ số cơ bản 1,35 → 1,45, so riêng lối lốc xa và E + Q3 để tránh trộn hiệu quả từng cách đánh. |
| 18–19/12/2026 | Thử nghiệm | 🟣 **Thử nghiệm** | **Bot tập né** | Đo hit rate, sát thương thực vào máu và tỷ số trong những mẫu đổi bên/seed. Có bản thử giữ lốc xa làm mặc định và chỉ dùng E + Q3 khi có cửa rõ. |
| 18–19/12/2026 | Thử nghiệm | 🟣 **Thử nghiệm** | **Hồi R** | So 13, 14 và 15 giây; kết quả bot đổi theo cấu hình, không phải tỷ lệ thắng PvP. Main dùng 14 giây. |
| 18/12/2026 | Main | 🔵 **Cập nhật** | **Chỉ số cơ bản** | Đặt mốc cấp 1: 500 máu, 60 công, 20 giáp và 20 kháng phép. Cộng 60 máu mỗi cấp. |
| 18/12/2026 | Main | 🔵 **Cập nhật** | **Q1/Q2** | Tốc đánh ảnh hưởng đến nhịp ra đòn và hồi Q1/Q2; lần cân bằng Q giữ hệ số cơ bản 1×. |
| 17/12/2026 | Main | 🔵 **Cập nhật** | **Đánh thường** | Luân phiên ngẫu nhiên giữa hai sprite đánh thường cho cả người chơi và bot; cắt mỗi sheet ngang thành năm khung, không trộn pose giữa hai đòn. |
| 17/12/2026 | Main | 🔴 **Nerf** | **Nhịp đánh thường** | Hồi cơ bản giữa hai lần A là 0,72 giây, dùng chung người chơi và bot ở bản ngày 17/12. |
| 17/12/2026 | Main | 🔵 **Cập nhật** | **Q3** | Tích đủ hai Q để hất tung hoặc phóng lốc; tâm lốc đi 416 px ở mốc này. Khóa hồi tối thiểu 1,25 giây ngay cả khi Dev bật 0s CD. |
| 17/12/2026 | Main | 🔵 **Cập nhật** | **E Lướt Kiếm** | Lướt trúng hạ hồi E về 0,75 giây; hụt là 3 giây. Mục tiêu đã lướt bị đánh dấu 3 giây, tránh lướt lặp ngay vào cùng địch. |
| 17/12/2026 | Main | 🔵 **Cập nhật** | **E + Q** | Q3 đang lướt E đổi thành chém xoay quanh Yasuo thay vì phóng lốc xa. |
| 17/12/2026 | Main | 🔵 **Cập nhật** | **R chọn mục tiêu** | Chỉ chọn địch đang bị hất tung, ưu tiên mục tiêu mới bị hất trong tầm 285 px, gom mục tiêu đủ điều kiện cách điểm chọn tới 115 px. |
| 17/12/2026 | Main | 🔵 **Cập nhật** | **R giữ trên không** | Giữ địch ở độ cao lúc trúng trong 0,96 giây, sau đó vẫn choáng khi rơi cho tới khi chạm đất. Có icon và vệt báo mục tiêu. |
| 16/12/2026 | Main | 🔵 **Cập nhật** | **Ra mắt** | Yasuo là tướng chơi được đầu tiên trong Hành Trình Runeterra, với đánh thường và bộ Q/W/E/R. |

**Commit đối chiếu:** [411bc3c](https://github.com/khanh2142/2D_game_lol/commit/411bc3c), [e98835e](https://github.com/khanh2142/2D_game_lol/commit/e98835e), [f3f7109](https://github.com/khanh2142/2D_game_lol/commit/f3f7109), [84e584b](https://github.com/khanh2142/2D_game_lol/commit/84e584b), [03a9dd9](https://github.com/khanh2142/2D_game_lol/commit/03a9dd9), [f23fe1a](https://github.com/khanh2142/2D_game_lol/commit/f23fe1a), [70062d5](https://github.com/khanh2142/2D_game_lol/commit/70062d5), [bbab494](https://github.com/khanh2142/2D_game_lol/commit/bbab494), [aeef8ba](https://github.com/khanh2142/2D_game_lol/commit/aeef8ba), [fdb2f35](https://github.com/khanh2142/2D_game_lol/commit/fdb2f35), [4e0037e](https://github.com/khanh2142/2D_game_lol/commit/4e0037e), [2955392](https://github.com/khanh2142/2D_game_lol/commit/2955392), [aa23ee1](https://github.com/khanh2142/2D_game_lol/commit/aa23ee1), [7a59f97](https://github.com/khanh2142/2D_game_lol/commit/7a59f97), [d456011](https://github.com/khanh2142/2D_game_lol/commit/d456011), [c0c8842](https://github.com/khanh2142/2D_game_lol/commit/c0c8842), [b893ce9](https://github.com/khanh2142/2D_game_lol/commit/b893ce9).

Đọc thêm: [Báo cáo cân bằng và đối chứng Yasuo–Yone](https://github.com/khanh2142/2D_game_lol/blob/bbab494b/docs/TONG-KET-YASUO-YONE.md).
