# Self-play offline · Runetera
Không còn thu thập hành vi người chơi, không API upload, không Redis, không Drive. Toàn bộ mô phỏng chạy dưới Node, không gửi trận ra ngoài.

## Chạy
Trong thư mục repo, cài dependency nếu chưa có: `npm install`. Sau đó:
```cmd
node --import ./scripts/test-preload.mjs scripts/train-selfplay.ts 2 2
```
Hai số là số thế hệ (1–20) và số lặp mỗi kèo (1–30). Kiểm tra nhanh: `1 1`. Nếu dùng để chọn ứng viên nghiêm túc, tăng lên `2 8` hoặc hơn. Không train trên main cũ: lịch tự động phải fetch origin/main thành công, dùng checkout đúng SHA mới nhất, nếu không fetch được thì bỏ lượt. Khi chạy local với thay đổi chưa commit, tập dữ liệu tách riêng theo HEAD và nội dung engine/script; không trộn replay khác cơ chế. Muốn tiếp tục cùng quần thể, giữ thư mục training-data, không xóa population.json. Khi đổi revision thì khởi tạo quần thể mới để tránh học từ cơ chế cũ.

## Kho JSON
`training-data/selfplay/<mốc phiên bản>/` (không commit raw)
- `schema.json`: cột frame 200 ms, tọa độ X/Y, vận tốc, hướng, máu/khiên/tài nguyên, hồi chiêu, trạng thái ở sàn, projectile. Sự kiện timestamp ms, hành động, phía đánh; accepted ghi riêng khi quan sát được.
- `replays/*.json`: mỗi mô phỏng một trận. Hai phía là AI: bên challenger tự bấm điều khiển của tướng người chơi, bên defender dùng bot Dev hiện tại. Khác biệt tốc độ/hệ số giữa hai vai trò vẫn giữ đúng game; KHÔNG hiểu tỷ lệ thắng là đối đầu cân xứng bot-vs-bot. Đổi cả 25 cặp có cả mirror. Các trận timeout tách riêng.
- `bots.json`: ID bot-yasuo, bot-yone, bot-karma, bot-shen, bot-irelia; tổng trận, train/test, tỷ lệ và số thắng/thua/hòa/timeout, matchup, mẫu pha tốt/xấu, thắng thua có replay, hành động và chuyển động, kết quả thử địa hình Đền/Thác lên xuống. Số trận tích lũy gồm các trial đối chứng, mỗi thử policy là một trial riêng.
- `population.json`: quần thể ứng viên hiện tại, tiến hóa tiếp ở lần chạy sau. Chọn lối đánh tốt có seed holdout riêng; đánh lại với các counter policy biến thể. Không học chỉ từ trận thắng: pha có lợi trong trận thua vẫn xuất hiện ở bảng hành động. Điểm chênh lệch máu chuẩn hóa theo thời gian là chỉ số quan sát, không phải bằng chứng nhân quả cho riêng một chiêu. Thời gian không biến động máu chỉ để chẩn đoán, không được thưởng.
- `report.json`, `generation-N.json`, `report.svg`: kết quả validation, điểm utility theo thế hệ và ma trận matchup; mở SVG bằng trình duyệt. Điểm ứng viên chưa chắc đã được chấp nhận. Chỉ giữ counter ứng viên trong quần thể offline nếu tăng điểm holdout, không giảm số thắng và không tụt mạnh theo từng kèo. Không tự ghi đè policy production, không tự push GitHub. Cần kiểm thử rộng và đánh lại bản game hiện hành trước khi đưa ứng viên vào game.

## Giới hạn
Hiện đây là evolutionary strategy search trên các policy có sẵn (không phải RL mạng neural). Map đấu là Dev làng Ionia; kiểm tra đường riêng tại Đền và Thác. Nếu một route timeout, lưu vị trí cuối và đánh dấu lỗi; không tự coi timeout đấu là kẹt địa hình. Danh sách hành động dựa trên kết quả ngắn hạn khoảng 2 giây, có thể bị nhầm lẫn bởi hành động trước đó. Chỉ học mẫu qua đánh thử, không lấy lợi thế bằng gian lận chỉ số.
