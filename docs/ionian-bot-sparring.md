# Đấu thử bot Karma, Shen, Irelia

Chạy vòng lặp Dev thật ở 60 Hz, không vẽ canvas, đấu với bộ điều khiển dùng các nút người chơi. Đây là tìm tham số qua các trận mô phỏng, không phải hai bot Dev đối xứng hay tỷ lệ thắng trước người thật. Hai phiên bản dùng cùng hạt giống, hướng, khoảng cách xuất phát và kịch bản. Không sửa damage, máu, tầm chiêu, tốc độ chạy, hồi chiêu hoặc cơ chế kỹ năng. Chỉ áp dụng cấu hình được chọn trong Dev, campaign mặc định như cũ.

| Tướng | Thắng / thua / hết 42 giây, gốc → ứng viên | Chênh máu cuối trận gốc → ứng viên |
| --- | --- | --- |
| Karma | 31 / 113 / 0 → 54 / 90 / 0 | −29,9 → −13,1 điểm % |
| Shen | 101 / 36 / 7 → 105 / 29 / 10 | +26,7 → +31,1 điểm % |
| Irelia lượt 1 | 87 / 42 / 15 → 83 / 41 / 20 | +27,1 → +28,4 điểm % |
| Irelia lượt 2, hạt giống mới | 98 / 31 / 15 → 102 / 33 / 9 | +38,2 → +42,1 điểm % |

- Karma giữ khoảng cách rút lui 160 thay vì 235 px và cân nhắc hành động sớm hơn (65 thay vì 100 ms cộng độ trễ theo UID). Tăng rõ nhất trước Karma giữ tầm vừa và Yone nhử chiêu; vẫn không thắng đối thủ cận chiến tấn công dồn dập trong nhiều tình huống.
- Shen áp sát 48 thay vì 76 px, cân nhắc sớm hơn và dùng E để tiếp cận trước R khi có điểm đáp an toàn. Vẫn cần thử tay; thắng nhiều hơn trước Yasuo nhưng bớt thắng ở vài kèo Karma.
- Irelia: giữ mặc định. Lượt hai thử R mở dấu để Q và W chờ bị đe dọa; cấu hình tốt nhất là W có đe dọa và quyết định nhanh hơn. Cấu hình đó khá hơn trước Karma ở xa nhưng thua thêm hai trận mirror.

Mỗi kết quả dùng 144 trận giữ riêng mỗi phiên bản (6 kiểu đối thủ × 24 hạt giống). Tập và chọn ứng viên dùng 4 kiểu đối thủ × 4 và × 8 hạt giống riêng; 6 kiểu kiểm cuối gồm Karma thả diều hai tầm, Yone lao hoặc nhử, Yasuo và Irelia. Chênh máu = tỷ lệ máu còn của bot trừ tỷ lệ còn của đối thủ; thắng/hết giờ tính riêng. Không huấn luyện hay xác nhận hành vi ở mép vực, không đổi kiểm tra mặt đất/điểm đáp có sẵn.

Chạy lại cả ba: `node --import ./scripts/test-preload.mjs scripts/train-ionian-bots.ts`.
Chạy lại lượt hai Irelia: `node --import ./scripts/test-preload.mjs scripts/train-ionian-bots.ts irelia combo`.
