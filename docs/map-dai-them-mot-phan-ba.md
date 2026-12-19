# Kéo dài map chiến dịch thêm 1/3

Bản thay đổi nằm trên nhánh `dot/yasuo-yone-longer-maps`, xây trên bản cân bằng v3 đã chốt. Không đổi công thức sát thương, chiêu hay tốc độ đi. Các cảnh và sprite cũ không bị kéo giãn.

| Màn | Chiều rộng cũ | Chiều rộng mới |
| --- | ---: | ---: |
| Đèo Gió Hoang Vắng | 2.300 | 3.067 |
| Làng Cổ Ionia | 1.900 | 2.533 |
| Rừng Linh Hồn Ionia | 3.000 | 4.000 |
| Pháo Đài Noxus | 3.100 | 4.133 |
| Phế Tích Shurima | 3.200 | 4.267 |

Đơn vị là pixel trong thế giới game; làm tròn tới pixel gần nhất. Mỗi màn được chèn một đoạn giữa hai cụm địa hình có sẵn, với thêm 2–3 bục nhảy. Thêm một quái thường ở mỗi màn chiến đấu; Ionia vẫn là vùng an toàn. Các cổng đi/về, điểm đến, NPC và cụm boss được dời cùng tuyến đường; không đổi điều kiện nhiệm vụ hay thêm boss.

**Kiểm tra:** 46 bài test qua. Đã cho Yasuo đi bộ qua mép cũ của làng và dùng cổng mới để sang rừng; xác minh tọa độ hai chiều của cổng và mặt đất liền mạch ở cả năm màn. Chưa kiểm tra cảm giác chạy/nhảy bằng tay trên trình duyệt.

Nếu chưa áp v3, dùng bản vá v4 đầy đủ trong repo Git đang sạch:

```bat
git fetch origin
git switch -c dot/yasuo-yone-longer-maps 74f6044
git am "%USERPROFILE%\Downloads\yasuo-yone-2026-12-19-v4.patch"
```

Nếu đã áp đủ v3, tạo nhánh mới từ cuối v3 rồi áp riêng bản vá `yasuo-yone-longer-maps-only.patch`.
