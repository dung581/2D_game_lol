# Thử bot Yasuo nơ-ron

Mạng nơ-ron là thí nghiệm ngoại tuyến, không còn mở bằng tham số URL. Dev mặc định dùng Yasuo Thử thách; Campaign không thay đổi. Mạng chỉ chỉnh cự ly mà bot muốn giữ, không điều khiển W, né đòn, đánh hay điều kiện an toàn của địa hình.

Mạng 6 đầu vào, 6 nơ-ron ẩn, một đầu ra, 49 trọng số. Đầu vào gồm vị trí tương đối, nhịp áp sát, dấu hiệu đối thủ đang đánh, Q sẵn sàng và chênh máu. Tập bằng đột biến trọng số và chấm điểm trên các ván chạy engine Dev. Không đọc input người chơi. Đây chưa phải tự đấu đối xứng kiểu OpenAI Five.

Sáu thế hệ, 72 đột biến. Tập, chọn và kiểm độc lập bằng các seed riêng. Trên 144 trận mỗi bản: bot mặc định **77 thắng / 64 thua / 3 hết giờ**, mạng **75 / 64 / 5**. Kiểm riêng chưa xác nhận cải thiện nên không bật mặc định.

```sh
node --import ./scripts/test-preload.mjs scripts/train-yasuo-neural.ts
```
Dùng `BOT_SEED_SALT` (số nguyên) để đổi bộ seeds. Dùng `YASUO_NEURAL_PARENT` trỏ tới tệp JSON của một thế hệ trước để tiếp tục tập từ trọng số đó; script luôn so riêng với bot mặc định. Dòng JSON cuối chứa trọng số và kết quả; ứng viên nghiên cứu không mặc nhiên được bật trong Dev.
