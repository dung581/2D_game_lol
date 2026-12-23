# Bot Yasuo Thử thách

Vào **Dev → Đối thủ → Yasuo**. Dev tự dùng bản Thử thách, không cần tham số URL và không có chế độ Thường trong game. Các bản đối chứng còn trong bộ huấn luyện ngoại tuyến, không ảnh hưởng Campaign.

Yasuo kiểm tra cơ hội thường xuyên hơn, có thể **bắt đầu E** từ cự ly tới 245 px nếu cả hai còn trên cùng mặt sàn an toàn. E không dài hơn và mục tiêu vẫn có thể né như cũ. Khi đối phương lộ hồi chiêu động tác, thử Q trong cửa sổ trúng thực; Q3 giữ luật cũ, R vẫn cần hất tung, Tường Gió và né không đổi. Không sửa HP, sát thương, tốc chạy, thời gian ngắt động tác, hồi chiêu hoặc Campaign.

Hai tập giữ riêng, mỗi tập 144 ván cho mỗi cấu hình: 77 → 84 và 77 → 85 trận thắng. Cải thiện rõ nhất trước Yone lao vào. Kèo Irelia áp sát vẫn chưa thắng trận nào. Bài này chạy vòng lặp Dev thật trước kịch bản phím, không phải người thật. Cấu hình thắng không dùng mạng nơ-ron, mạng vẫn là chế độ thử riêng.

```sh
node --import ./scripts/test-preload.mjs scripts/train-yasuo-hard.ts
node --import ./scripts/test-preload.mjs scripts/train-yasuo-hard.ts --confirm
```
