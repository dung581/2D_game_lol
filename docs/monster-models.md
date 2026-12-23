# Model quái Runetera v0.1.8

Nguồn: thiết kế mới bằng ImageGen trên main 75e74f6, dùng model Irelia hiện tại làm tham chiếu chất liệu/chibi và góc nhìn 3/4. Sáu atlas nguyên gốc được tách thành 14 sprite WebP alpha, tối đa 512px, không đổi thiết kế. Mọi model hướng phải; renderer lật theo hướng chuyển động.

| Map | ID | Thiết kế |
|---|---|---|
| Đèo / Cầu Gió | wasteland_stalker | Kẻ truy sát áo choàng rách, mặt nạ thép, dao cong |
| Đèo / Cầu Gió | wasteland_scout | Lính canh hoang đảo giáp xám, cung ngắn và hổ phách |
| Rừng Linh Hồn / Đèo | spirit_wisp | Ma linh ngọc lục, mặt nạ, vuốt linh thể |
| Rừng Linh Hồn / Đèo | shadow_archer | Xạ thủ bóng tím, cung linh khí |
| Đền Ba Chuông Gió | temple_sentinel | Golem đá rêu, phù văn ngọc |
| Đền Ba Chuông Gió | temple_echo | Linh thể chuông đồng, áo tím |
| Thác Linh Thủy | falls_skimmer | Hồ ly nước màu lam, đuôi cuộn |
| Thác Linh Thủy | falls_channeler | Linh thể phun nước, vệt nước và giáp lam |
| Pháo Đài Noxus | noxus_trooper | Bộ binh giáp thép đen đỏ, kiếm khiên |
| Pháo Đài Noxus | noxus_cannoneer | Pháo thủ hắc hỏa, pháo fantasy với lõi cam |
| Pháo Đài Noxus | boss_darius | Darius bóng tối, rìu lớn, áo choàng đỏ |
| Phế Tích Shurima | sand_sentinel | Hộ vệ cát đầu chó rừng, khopesh |
| Phế Tích Shurima | sun_mage | Pháp sư mặt trời áo vàng, trượng mặt trời |
| Phế Tích Shurima | boss_azir | Hoàng đế Azir đầu chim ưng, giáp và trượng vàng |

Mỗi ảnh xuất tại `public/assets/monsters/<id>.webp`. Thiết kế ảnh gốc: full body, nền trong suốt thật, góc 3/4 hướng phải, viền sắc nét, chibi 2.5D, tông màu phân biệt vùng, không chữ, không sàn hay bóng đổ. v0.1.8 có atlas 4×4 cho từng model trong `public/assets/monsters/animations/<id>.webp` (16 pose). Hàng 1 idle, 2 di chuyển, 3 đánh, 4 trúng đòn. Cắt cell, dùng một tỷ lệ chung cho mỗi atlas và điểm neo chân cố định; renderer dùng trạng thái AI thật. Giữ nguyên Atakhan, Yone và bù nhìn, AI và hitbox.

Test bằng Dev Mode (danh sách có thêm bốn quái Đền và Thác), hoặc Campaign. Nếu atlas chưa decode, renderer dùng model tĩnh v0.1.7 rồi tự đổi sang animation. Chỉ tải trước atlas của map đang vào.
