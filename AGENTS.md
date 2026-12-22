# AGENTS

## Quy trình commit và nhật ký cập nhật

- Trước mỗi commit, kể cả khi chỉ gửi lệnh commit cho Khánh, cập nhật CHANGELOG.md ở gốc repo. Ghi ngày theo giờ Việt Nam (DD/MM/YYYY), ngày mới nhất trước. Dùng bảng **Nhóm | Loại | Mục | Thay đổi người chơi thấy** dưới từng ngày; nhóm Cơ chế, Cân bằng, Giao diện, Hình ảnh & âm thanh, AI & bot, Campaign & bản đồ, Sửa lỗi, Tối ưu & kiểm thử. Dùng 🟢 **Buff**, 🔴 **Nerf**, 🔵 **Cập nhật**, 🟠 **Sửa lỗi**, 🟣 **Thử nghiệm**; in đậm giá trị cũ → mới. Viết rõ ràng cho người chơi, giữ số liệu và lịch sử, không tạo lại danh sách đề mục; ghi dòng mới trước dòng cũ trong cùng nhóm.
- Nếu thay đổi liên quan đến một tướng, cập nhật file Markdown tương ứng trong update/. Giữ bảng Ngày | Trạng thái | Loại | Mục | Thay đổi, xếp mới đến cũ. Phân loại đúng Buff, Nerf, Sửa lỗi hoặc Cập nhật; ghi số cũ → số mới nếu đã xác nhận. Không thêm mục tướng cho thay đổi chỉ liên quan hệ thống chung.
- Đưa changelog và các file update/ liên quan vào cùng commit với thay đổi. Trước khi commit, kiểm tra git diff --cached. Không ghi mục thử local là đã lên main hoặc Vercel, và không đoán ngày hay số liệu.

## Quy ước phiên bản

- Phiên bản hiển thị lấy từ version trong package.json; đồng bộ trường phiên bản gốc của package-lock.json trong mỗi lần phát hành. Dùng SemVer MAJOR.MINOR.PATCH (bản nhỏ) hoặc tăng MINOR khi thêm tính năng/campaign lớn; MAJOR khi thay đổi lớn, không tương thích. Bản khởi đầu v0.1.0. Không tự tăng nhiều lần trong một gói đã gộp. Mã Git Vercel ngắn chỉ là định danh bản build, không thay số phiên bản.
