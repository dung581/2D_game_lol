# AGENTS

## Quy trình commit và nhật ký cập nhật

- Trước mỗi commit, kể cả khi chỉ gửi lệnh commit cho Khánh, cập nhật CHANGELOG.md ở gốc repo. Ghi ngày theo giờ Việt Nam (DD/MM/YYYY), mục đã sửa và kết quả thực tế. Ngày mới nhất đặt trước.
- Nếu thay đổi liên quan đến một tướng, cập nhật file Markdown tương ứng trong update/. Giữ bảng Ngày | Trạng thái | Loại | Mục | Thay đổi, xếp mới đến cũ. Phân loại đúng Buff, Nerf, Sửa lỗi hoặc Cập nhật; ghi số cũ → số mới nếu đã xác nhận. Không thêm mục tướng cho thay đổi chỉ liên quan hệ thống chung.
- Đưa changelog và các file update/ liên quan vào cùng commit với thay đổi. Trước khi commit, kiểm tra git diff --cached. Không ghi mục thử local là đã lên main hoặc Vercel, và không đoán ngày hay số liệu.
