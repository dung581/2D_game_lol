# Mở đầu mới: Đèo Gió → Cầu Gió → Làng Ionia

Nhánh `dot/yasuo-yone-tutorial-bridge`, nối tiếp bản v4. Không chỉnh chỉ số hoặc kỹ năng Yasuo–Yone.

1. **Đèo Gió Hoang Vắng:** bắt đầu ở cấp 1, dưới vực. Gợi ý HUD đầu tiên là di chuyển, rồi đổi sang nhảy khi đã đi. Sáu bậc đá đưa người chơi từ đáy vực tới đỉnh; có thể vượt bằng nhảy đơn. Không đặt quái ở đoạn leo. Rơi quá xa thì đặt lại ở đầu đoạn, không xử thua và không xóa tiến độ nhiệm vụ.
2. **Đỉnh đèo:** hiện hướng dẫn đánh thường, tích Q và đếm 3 kẻ truy sát. Giữ điều kiện nhiệm vụ cũ để mở cổng, nhưng cổng này dẫn vào màn cầu, không dẫn thẳng vào làng.
3. **Cầu Gió Ionia:** màn riêng dài 1.840 px, có mặt cầu gỗ và lan can. Có 4 kẻ truy sát cận chiến và 2 lính bắn xa, chia thành 3 cụm dọc cầu, chừa trống hai đầu. Quái cận chiến hồi sinh sau 30 giây, lính bắn xa sau 36 giây; cả hai đều cho vàng và EXP. Cổng cuối cầu yêu cầu cấp 3. Sau nhiệm vụ ở đèo, hạ 3 quái bất kỳ trên cầu là đủ EXP; không cần dọn hết hoặc chờ hồi sinh. Desktop dùng F hoặc Enter; thiết bị cảm ứng dùng nút tương tác. Bản đồ thế giới không cho dịch chuyển tắt từ hai màn mở đầu. Save đã vào các vùng sau không bị đặt lại.

**Kiểm tra:** 47 bài test qua, bao gồm chạy đầu vào di chuyển/nhảy thật của engine từ cấp 1 qua cả sáu bậc, thử cổng khóa trước khi hoàn thành nhiệm vụ, farm quái hồi sinh và bật cổng vào làng khi cả ba quái vẫn còn sống. Chưa chơi thử bằng tay trên trình duyệt.

Nếu đã áp đủ v4, tạo nhánh mới từ cuối v4 và dùng `yasuo-yone-tutorial-bridge-only.patch`. Nếu chưa, có thể dùng bản đầy đủ v6 trên một nhánh mới từ mốc `74f6044`.


## Mốc cấp độ theo màn

- Đèo Gió: cấp 1. Cầu Gió: cấp 2 và xong nhiệm vụ đầu.
- Làng Ionia: cấp 3. Rừng Linh Hồn: cấp 3 và nhận Bình máu Poro từ Arelia.
- Pháo Đài Noxus: cấp 10 và xong nhiệm vụ Azakana. Phế Tích Shurima: cấp 20 và xong nhiệm vụ Darius.
- Cổng báo cấp còn thiếu. Yêu cầu cấp chỉ áp dụng khi đi tới màn sau, kể cả dùng bản đồ thế giới. Làng có cổng quay về Cầu Gió, kể cả với save cũ chưa đủ cấp. Giữ đường cong lên cấp, vàng, chỉ số quái và tiến độ mở đầu. EXP từ quái và quest được nhân theo vùng: Rừng ×8, Noxus ×32, Shurima ×64. Một lượt dọn Rừng cùng quest đủ vào Noxus; ở Noxus, chỉ cần hạ Darius một lần và tích phần EXP còn thiếu từ quái thường.


### Mục tiêu nhịp chơi Noxus

Mục tiêu thử tay: 10–15 phút từ lúc vào Noxus đến Shurima, gồm cả quest Darius. Không khóa theo thời gian. Từ đúng cấp 10 lên 20 cần 234.971 EXP; với hệ số ×32 tương đương khoảng 7.343 EXP gốc. Hai quest Noxus và lần hạ Darius cho 1.530 EXP gốc, nên phần còn lại có thể kiếm từ quái thường. Bài test xác nhận đủ EXP và không cần farm lại boss; thời lượng thực còn phụ thuộc nhịp đánh và chưa được đo bằng một lượt chơi tay.


## Cấp và chỉ số quái

Lấy cấp cao hơn giữa cấp tối thiểu của màn và cấp người chơi lúc quái xuất hiện. Quái thường dùng mốc đó, Pháo Thủ Hắc Hỏa và Pháp Sư Thái Dương hơn 1 cấp, boss hơn 2 cấp. Cấp tăng làm HP và Công tăng; quái mở đầu tăng nhẹ hơn, còn boss có sàn sát thương riêng. Không đổi tốc độ, nhịp ra chiêu, EXP, vàng, bù nhìn hoặc Dev. Quái đang sống không tự tăng chỉ số khi người chơi lên cấp; chỉ cập nhật khi quái hồi sinh hoặc vào màn.


## Nhịp hồi sinh

- Đèo Gió: 24 giây. Cầu Gió: 30 giây cận chiến / 36 giây bắn xa.
- Rừng: 35 / 42 giây, Azakana 90 giây.
- Noxus: 45 / 55 giây, Darius 120 giây. Có đủ sáu Lính Xung Kích ngay lượt đầu để làm quest, không phải chờ đợt mới.
- Shurima: 50 / 60 giây, Azir 150 giây.
- Các mốc tính từ lúc hạ từng con. Trong cùng phiên chơi, đổi map không làm quái đã hạ xuất hiện ngay; thời gian đang chơi ở map khác vẫn tính. Không lưu đồng hồ này qua lần đóng game, không đổi nhịp Dev hay bù nhìn.
