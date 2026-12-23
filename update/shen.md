# Shen

[← Tất cả tướng](README.md) · [Changelog chung](../CHANGELOG.md)

| Ngày | Trạng thái | Loại | Mục | Thay đổi |
| :--- | :--- | :--- | :--- | :--- |
| 23/12/2026 | Bản vá | 🔵 **Cập nhật** | **Chạy Q** | Thêm 5 frame chạy cầm Linh Kiếm WebP lossless, dùng chung player/bot/Dev. |
| 23/12/2026 | Bản vá | 🔵 **Cập nhật** | **W** | Tan biến mượt trong 0,24 giây cuối với frame trung gian, không đổi model/asset hoặc cơ chế. |
| 23/12/2026 | Bản vá | 🔵 **Cập nhật** | **W 2.5D** | Vòng mới WebP lossless, lớp sau lưng và lớp trước chân nhân vật. Không đổi cơ chế. |
| 23/12/2026 | Bản vá | 🔵 **Cập nhật** | **W** | Bộ effect mới WebP lossless; hiện vòm ngay lúc kích hoạt, không chờ bung. Không đổi cơ chế. |
| 23/12/2026 | Bản vá | 🔵 **Cập nhật** | **W** | Thay effect vòm mới WebP lossless, nền vòng đứng yên tuyệt đối; mái vòm mở nhanh và tan dần. |
| 23/12/2026 | Bản vá | 🟠 **Sửa lỗi** | **W** | Giữ nguyên hình dáng chân vòng; chỉ mái vòm chạy hiệu ứng. Không đổi cơ chế. |
| 23/12/2026 | Bản vá | 🔵 **Cập nhật** | **W** | Tăng tốc hiệu ứng bung vòm **0,24 → 0,10 giây**; không đổi thời gian tác dụng. |
| 23/12/2026 | Bản vá | 🟠 **Sửa lỗi** | **Vòm W** | Đồng bộ điểm neo 8 frame, vòm không bay theo dao động của model linh kiếm; giữ tâm thật và bán kính 86 px. |
| 23/12/2026 | Bản vá | 🔵 **Cập nhật** | **Linh kiếm** | Đứng dọc, mũi hướng xuống, bay lên xuống nhẹ; giữ góc khi Q kéo kiếm. Không đổi vùng W hay va chạm. |
| 23/12/2026 | Bản vá | 🔵 **Cập nhật** | **Remodel** | Model chibi mới, riêng Q/W/E/R, 2 kiểu đánh thường và 2 kiểu Q cường hóa; linh kiếm 5 frame, W 8 frame. Chuyển toàn bộ sang WebP lossless, căn chân theo trục chung, đồng bộ player/bot/NPC/Cầu Gió/Dev. Không đổi cơ chế. |
| 23/12/2026 | Bản vá | 🟠 **Sửa lỗi** | **E Khiêu khích** | Địch quay sang Shen, tiến tới tầm đánh và đánh thường bằng cơ chế/hoạt ảnh gốc; địch tầm xa bắn đòn thường. Ngay cả khi AI Dev tắt vẫn phản ứng, khống chế cứng tạm ngăn đòn và hết khống chế tiếp tục. |
| 23/12/2026 | Bản vá | 🟠 **Sửa lỗi** | **Hiển thị Khiêu khích** | Trên đầu địch chỉ có icon và chữ Khiêu khích, không vòng quét hoặc số đếm; status bar không đổi. |
| 23/12/2026 | Bản vá | 🟠 **Sửa lỗi** | **E Vô Ảnh Bộ** | Không còn gây đồng thời sát thương E Yasuo, không hiện dấu E Yasuo và không lấy hồi chiêu của Yasuo. Khiêu khích hiện đúng icon và đồng hồ theo thời gian thực. |
| 23/12/2026 | Bản vá | 🔵 **Cập nhật** | **R tự dùng toàn bản đồ** | Chọn điểm đáp an toàn xa nhất trên toàn map, kể cả bậc cao. Bỏ giới hạn 660 px ngang và 290 px dọc; không vượt cổng khóa hoặc sang map khác, cách địch ít nhất 250 px. Player/bot dùng chung; hồi máu, khiên và R đồng minh giữ nguyên. |
| 23/12/2026 | Bản vá | 🔵 **Cập nhật** | **R tự dùng** | Luôn chọn điểm đáp an toàn xa nhất tính từ vị trí hiện tại khi hết vận sức. Giữ giới hạn ngang 660 px, dọc 290 px, cách địch tối thiểu 250 px và kiểm tra địa hình/cổng khóa. Cả player và bot dùng chung; hồi máu, khiên và R cứu đồng minh giữ nguyên. |
| 23/12/2026 | Bản vá | 🟠 **Sửa lỗi** | **Hiệu ứng Cầu Gió** | Kiếm Hồn và vùng W có tọa độ hiển thị độc lập trên cầu. |
| 23/12/2026 | Bản vá | 🔵 **Cập nhật** | **AI đồng minh Cầu Gió** | Kiếm Hồn, đánh thường cường hóa, W bảo vệ và R cứu đồng minh được thể hiện theo model/animation thật. |
| 23/12/2026 | Bản vá | 🔵 **Cập nhật** | **Tối ưu asset** | Nén sprite WebP lossless, giữ toàn bộ pixel và frame; thêm AAC dự phòng cho âm thanh. |
| 23/12/2026 | Bản vá | 🟠 **Sửa lỗi** | **E / R** | Vô Ảnh Bộ dừng trước vách; dịch chuyển R tới điểm đáp không xuyên địa hình. |
| 22/12/2026 | Bản vá | 🛠️ **Sửa lỗi** | **Q và R** | Q tính theo máu luyện tập hữu hạn của bù nhìn; status bar hiện icon R và thời gian vận sức còn lại. |
| 22/12/2026 | Bản vá | 🔵 **Cập nhật** | **R solo** | Không có đồng minh thì vận sức 3 giây để dịch chuyển tới điểm có sàn an toàn, xa địch tối thiểu 250 px. Đáp thành công nhận khiên bằng 5% máu tối đa trong 2 giây và hồi 15% máu đã mất. R cứu đồng minh giữ nguyên. |
| 22/12/2026 | Bản vá | 🟢 **Buff** | **R Nhất Thống** | Khiên bằng 20% máu tối đa + 22% máu đã mất của đồng minh, cộng thêm 5% Sức mạnh phép của Shen. Người chơi và bot dùng chung. |
| 22/12/2026 | Bản vá | 🔵 **Cập nhật** | **E Vô Ảnh Bộ** | Vật lý → phép. Công thức 35 + 9% phần máu tối đa vượt 700 + 15% Sức mạnh phép; giữ khiêu khích 1,5 giây cho tướng và quái. |
| 22/12/2026 | Bản vá | 🔵 **Cập nhật** | **Tư thế / E** | Kiếm thép có bao sau lưng, rút ra khi đánh thường. Q giữ Kiếm Hồn ngoài sân và thêm kiếm linh lực trên tay Shen, kể cả hết cộng dồn ở đầu đòn cuối. E giữ hướng đang quay mặt và khiêu khích cả tướng lẫn quái. Q dùng cùng hệ số sát thương cho cả hai. |
| 22/12/2026 | Bản vá | 🔵 **Cập nhật** | **Kiếm Hồn / Nội năng** | Asset Kiếm Hồn độc lập khỏi sprite thân. Tối đa 100 nội năng, hồi 5/giây; Q/W/E/R tốn 35/10/40/0. Đòn Q cường hóa và E gây sát thương hồi 10. Giữ bộ icon Riot hiện tại. |
| 22/12/2026 | Bản vá | 🔵 **Cập nhật** | **Lá Chắn Kiếm Khí** | Khiên bằng 25 + 5% máu tối đa, duy trì 2 giây; hồi 10 giây, kỹ năng tác động lên tướng trừ 4 giây. |
| 22/12/2026 | Bản vá | 🔵 **Cập nhật** | **Q** | Kéo kiếm trong 0,23 giây; xuyên địch làm chậm 90% trong 0,25 giây. Ba đòn thường thêm 4% máu tối đa mục tiêu + 20% Sức mạnh phép; riêng mục tiêu đã bị xuyên nhận 6,5% + 30%. Xuyên tướng địch tăng tốc đánh 50%. |
| 22/12/2026 | Bản vá | 🔵 **Cập nhật** | **W / E / R** | W chặn đòn thường trong vùng quanh kiếm 1,75 giây; E khiêu khích 1,5 giây thay hất tung; R tạo khiên cho đồng minh thấp máu nhất rồi dịch chuyển sau 3 giây vận sức, không gây sát thương. Không có đồng minh hợp lệ thì không thi triển R. |
| 21/12/2026 | Bản thử Dev | 🔵 **Cập nhật** | **Bot tập đấu** | Khoảng áp sát 76 → 48 px; xét hành động sớm hơn và ưu tiên E khi có đường lướt an toàn. Không đổi sức mạnh kỹ năng. |
| 21/12/2026 | Bản vá | 🔵 **Cập nhật** | **Thoại và SFX** | Bật thoại và SFX riêng cho bản web: di chuyển, đánh thường và các kỹ năng có clip tương ứng. |
| 20/12/2026 | Main | 🔵 **Cập nhật** | **Campaign** | Chạy ra hỗ trợ Yasuo tại Cầu Gió, tham gia hội thoại, có thanh máu riêng và có thể bị Atakhan chọn làm mục tiêu. |
| 20/12/2026 | Main | 🔵 **Cập nhật** | **Campaign kỹ năng** | Che chắn cho người chơi trong trận Atakhan theo nhịp hỗ trợ của trận. |
| 20/12/2026 | Main | 🔵 **Cập nhật** | **Dev** | Thêm Shen chơi được và làm bot, có ảnh chân dung, icon nội tại/Q/W/E/R cùng bộ hoạt ảnh riêng. |
| 20/12/2026 | Main | 🔵 **Cập nhật** | **Q Công Kích Hoàng Hôn** | Phát sóng phép quanh người rồi cường hóa ba đòn đánh thường bằng sát thương phép. |
| 20/12/2026 | Main | 🔵 **Cập nhật** | **Q hình ảnh** | Ba lớp kiếm xoay đi qua sau lưng bị thân Shen che, thay vì đè lên người. |
| 20/12/2026 | Main | 🛠️ **Sửa lỗi** | **Q HUD** | Hiện đúng số đòn cường hóa còn lại, tối đa ba, thay vì dùng bộ đếm hai Q của Yasuo/Yone. |
| 20/12/2026 | Main | 🔵 **Cập nhật** | **W Bảo Hộ Linh Hồn** | Vòm chặn đạn và đòn đánh thường, kèm khiên, tồn tại 2,6 giây. |
| 20/12/2026 | Main | 🔵 **Cập nhật** | **E Vô Ảnh Bộ** | Lướt xuyên gây sát thương vật lý và hất tung các mục tiêu trúng. |
| 20/12/2026 | Main | 🔵 **Cập nhật** | **R Nhất Thống** | Tạo khiên trong 3,6 giây và phát nổ linh lực gây sát thương phép diện rộng. |
| 20/12/2026 | Main | 🔵 **Cập nhật** | **Hoạt ảnh** | Thay sáu trạng thái; chỉnh bước chạy luân phiên, kết ấn, hướng bay khăn/tà áo và nhịp nhảy/tiếp đất. |
| 20/12/2026 | Bản vá | 🔵 **Cập nhật** | **Campaign AI** | Bản vá cho Shen bám boss, chọn bảo vệ người chơi/đồng đội lúc boss lấy đà hoặc lướt vào lúc boss hồi động tác. |
| 20/12/2026 | Local | 🟣 **Thử nghiệm** | **Thoại và SFX riêng** | Có gói local cho thoại, đánh thường và kỹ năng; không tính là âm thanh đã phát hành. |

**Commit đối chiếu:** [3f263d5](https://github.com/khanh2142/2D_game_lol/commit/3f263d5), [4e0037e](https://github.com/khanh2142/2D_game_lol/commit/4e0037e), [411bc3c](https://github.com/khanh2142/2D_game_lol/commit/411bc3c), [e267e55](https://github.com/khanh2142/2D_game_lol/commit/e267e55).
