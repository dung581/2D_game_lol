# Yasuo–Yone 2D: bàn giao bản thử sáng 19/12/2026

**Nhánh tiếp tục:** `dot/yasuo-yone-2026-12-19`
**Mốc mã nguồn:** ảnh chụp từ `main` tại `74f6044` (`74f60448ca74592173cbe9cb6bba76f384c80663`).
**Phạm vi:** bản thử riêng, không merge vào `main`.

## Tóm tắt nhanh

- **Bản mới nhất:** cả hai tăng **+3 Công, +1 Giáp, +1 Kháng phép mỗi cấp**. Giữ chỉ số gốc 60 Công, 20 Giáp, 20 Kháng phép. Ở cấp 30 là **147 / 49 / 49**. Cấp 30 là mốc Dev/benchmark, **không phải cấp tối đa của game**; công thức vẫn tăng ở cấp 31.
- **Kèo bot hiện tại:** Yasuo **69–31** sau khi tăng nhẹ đánh thường Yone và giữ đúng loại sát thương khi chí mạng phép. Trước đó, hạ hệ số chí mạng từ ×1,50 xuống **×1,30** kéo tỷ số từ **79–21 xuống 71–29** trên cùng bộ 100 ván; mốc trước đó, khi chỉ nerf R Yone mà vẫn giữ tăng trưởng cũ, là **56–44** trên cùng bộ ván. Đừng gộp hai mốc vì cấu hình đã đổi.
- **Bước tiếp theo:** tách riêng **chỉ hạ Công** và **chỉ hạ Giáp/Kháng phép**, chạy lại cùng seed trước khi sửa thêm damage hoặc AI. Cần đo cả tần suất trúng và damage mỗi lần trúng R, không chỉ nhìn win rate.

## Bản thử hiện chứa gì?

| Hạng mục | Thông số hoặc cơ chế đang giữ |
| --- | --- |
| Chỉ số | Cấp 1: 60 Công, 20 Giáp, 20 Kháng phép. Mỗi cấp: +3 / +1 / +1. Không đổi tăng trưởng máu. |
| Chí mạng | 5% ở cấp 1, +0,25 điểm phần trăm mỗi cấp, ×1,30 tổng damage khi crit; cấp 30 là 12,25%. Một số kỹ năng có luật crit riêng. |
| Q Yasuo | Lốc bot không mặc định crit, roll theo cấp; hệ số damage bot đã tăng từ ×1,35 lên ×1,45. Bản người chơi giữ luật crit riêng của lốc. Cú E + Q3 không bị đổi bởi các lần rút tầm và giảm tốc lốc. |
| Lốc Q3 Yasuo | Tâm lốc bay **374,4 px**, tốc độ **576 px/s**. Sau khi lốc rời kiếm, hồi động tác **0,25 giây** trước khi dùng đòn đánh hoặc chiêu khác. |
| Q3 Yone | Giữ tầm lao và luật va chạm; sau nhát chém cũng có **0,25 giây hồi động tác**, không hủy ngay vào R hoặc đòn đánh. |
| R Yasuo | **14 giây** hồi. Ở bản người chơi, ba nhát trên không gây sát thương vật lý không crit, nhát hạ xuống luôn crit. Vẫn cần mục tiêu bị hất tung. |
| R Yone | **14 giây** hồi; giảm **34% hệ số damage gốc** so với bản ngay trước nerf. Bản người chơi vẫn hiển thị hai phần vật lý/phép trong cùng một cú crit, xử lý theo ngân sách kháng phép cũ một lần rồi mới tách số. Không đổi hitbox hay lấy đà. Bot gốc dùng hệ số riêng và cũng được giảm theo cùng tỷ lệ. |
| Đánh thường Yone | Player ×0,72 → ×0,74; bot ×0,76 → ×0,78. Đòn phép chí mạng vẫn qua kháng phép và hiển thị là chí mạng phép. |
| W Yone | Trảm Hồn ở bản người chơi là **sát thương phép**, không phải vật lý; hệ số ×1,05 Công, hồi **7 giây**. Trúng mới tạo khiên **2 giây**. Khiên người chơi bằng damage gốc nhân `0,55 + 0,20 × min(số mục tiêu trúng, 3)`; bot dùng 72% damage gốc của W. Giảm Giáp/Kháng phép không trực tiếp đổi công thức khiên. |
| Bot | Né theo đường đòn nhìn thấy, không có miễn thương giả. Yone có thể thử Q3 lao thoát lốc khi đường chạy đủ an toàn; bài dựng sẵn có pha thoát nhưng lô 100 ván trước đó chưa tự tạo được cơ hội. Yone ưu tiên Q3 và chỉ dùng R khi đối thủ thực sự bị hất tung. |
| HUD | Bấm avatar để mở **Chỉ số / Kỹ năng**. Có nội tại và Q/W/E/R của tướng đang chơi, mô tả, hồi chiêu và số động ở các mục đã hỗ trợ. |

## Nhật ký các phép thử chính

Tỷ số theo thứ tự **Yasuo–Yone**, mỗi dòng là 100 ván trừ khi ghi khác. Đây là các cấu hình khác nhau, không phải các lô có thể cộng trực tiếp.

| Mốc | Tỷ số | Điều rút ra |
| --- | ---: | --- |
| Giảm damage lốc xa Yasuo, buff nhẹ Q3 Yone | 72–28 | Trước bước này là 81–19. |
| Gỡ crit bảo đảm của **lốc bot** Yasuo | 28–72 | Damage mỗi lốc trúng từ ~294 xuống ~193. Tách luồng ngẫu nhiên riêng vẫn ra gần như vậy (27–73). |
| Buff damage gốc lốc bot Yasuo ×1,35 → ×1,45 | 31–69 | Mỗi lốc trúng ~211. Yasuo trúng khoảng 18,43 Q3/ván, Yone khoảng 12,25; riêng R Yone bù khoảng 2.000 damage/ván so với R Yasuo. |
| Hồi R cả hai 13 → 15 giây | 73–27 | Chỉ đổi hồi R của Yasuo: 31–69. Chỉ đổi của Yone: 85–15. Tần suất R của Yone là yếu tố quan trọng trong bài thử này. |
| Hồi R cả hai **14 giây** | 63–37 | Q3 lốc Yasuo đứng đầu về damage tích lũy (~4.309/ván); chuỗi Q3 → R → Q1 là pha dồn mạnh nhất quan sát được (884 trong 1,5 giây). |
| Tầm lốc ngắn 10% | 63–37 | Cả hai lượt đều có 2.052 lốc trúng. Không có cú nào cần đoạn tầm vừa cắt trong lô này. |
| Tốc độ lốc giảm 10%, giữ tầm sau nerf | 92–8 | Tốc độ thấp hơn lại tăng số lốc trúng từ 20,52 lên 21,39/ván với AI khi đó. Không nên suy từ đó rằng lốc chậm mạnh hơn với người thật. |
| Luật né mới, chưa giữ R Yone theo hất tung | 100–0 | R Yone trúng giảm mạnh; Yone vẫn không né lốc đủ tốt. |
| Thêm hồi động tác 0,25 giây cho lốc Yasuo | 95–5 | Có tạo một nhịp cam kết, nhưng chưa cân lại lô bot. |
| Yone chỉ R sau khi thấy hất tung | 15–85 | R Yone trúng 521/521; lô 100 ván mới là 17–83. |
| Thêm hồi động tác 0,25 giây cho Q3 Yone | 11–89 | Cả hai vẫn trúng R 100% trong lô này: Yasuo 534/534; Yone 516/516. |
| Nerf **34% hệ số R Yone**, chỉ số tăng trưởng cũ | 51–49, 58–42, 56–44 | Gộp 300 ván **165–135**. R Yone từ ~671 xuống ~425–427 mỗi cú mặc định trong mô phỏng; R Yasuo ~424 khi đủ bốn nhát ở mốc Công cũ. |
| Hạ Công +5 → +3 và Giáp/Kháng phép +2 → +1 | **79–21** | Cùng 100 seed với lô 56–44. R trung bình trong mô phỏng mới: Yasuo khoảng 318 mỗi lần trúng, Yone khoảng 295, trước khi giảm hệ số crit. Cần tách hai thay đổi để xác định nguyên nhân. |
| Hạ hệ số chí mạng **×1,50 → ×1,30**, không đổi tỷ lệ crit | **71–29** | Mốc hiện tại, cùng seed với lô 79–21; R trung bình mỗi lần trúng xấp xỉ 293 cho Yasuo và 254 cho Yone. |

| Buff nhẹ đánh thường Yone và sửa loại crit phép | **69–31** | Nếu chỉ đánh thường, không kỹ năng hay bình, cả hai bot đều 69/98 damage ở cấp 30 khi không bị khiên; Yasuo vẫn thắng 100–0 trong mẫu do lợi thế khiên nội tại. |

## Damage thực và giới hạn của bài test

- Trước khi hạ tăng trưởng, lô 56–44 ghi nhận trung bình **14.153** sát thương thực vào máu từ Yasuo và **14.007** từ Yone. Số log thô bao gồm phần vượt quá máu còn lại ở đòn kết liễu; không dùng nó như lượng máu thực đã mất.
- Cấu hình mô phỏng: **cấp 30, 10.000 HP mỗi bên, 3 bình Poro hồi 15% qua 6 nhịp**, hai bên đổi vị trí theo cặp. Đây là bài thử dài để so cơ chế, không phải thông số máu của gameplay thật.
- Bộ mô phỏng ghép hành vi bot với cách tính R của người chơi để đối chiếu sát thương. R bot gốc và vai trò của khiên/kháng khác nhau theo đường xử lý. Do đó **win rate mô phỏng không phải win rate PvP** và không khẳng định Dev thực tế ra y hệt.
- Cần kiểm tra trong game thật: tab Kỹ năng trên màn hẹp, Q3 → R với người chơi, và nhịp phản công sau 0,25 giây. Test mã không thay thế việc chơi thử.

## Mở lại để làm tiếp

Bản vá đi kèm có đầy đủ mã nguồn thay đổi và **bản Markdown này**. Trong repo Git trên máy, với cây làm việc sạch, có thể mở nhánh từ đúng mốc đã thử rồi áp bản vá:

```bat
git fetch origin
git switch -c dot/yasuo-yone-2026-12-19 74f6044
git am "%USERPROFILE%\Downloads\yasuo-yone-2026-12-19-v3.patch"
```

Nếu muốn giữ thay đổi mới hơn từ `origin/main`, tạo nhánh riêng từ `origin/main` rồi review bản vá trước; không ép áp khi có xung đột. Các lệnh ở trên không push hoặc merge `main`.

**Xác minh:** 43 bài kiểm tra chạy qua trên Node; có bài kiểm tra Công/Giáp/Kháng phép ở các cấp 1, 2, 30 và 31. Chưa kiểm tra giao diện bằng chuột/phím trên trình duyệt.
