# MECHANICS – Cơ chế chung của Runeterra

> Bản v0.2.4 · 23/12/2026. Tài liệu quy định **luật chơi và thông số chung**. Không liệt kê kỹ năng từng tướng, chỉ số quái, boss hay nội dung nhiệm vụ. Danh sách trang bị: [ITEMS.md](ITEMS.md). Kịch bản: [campaign.md](campaign.md).

## 1. Chỉ số cơ bản và tăng trưởng

| Icon | Chỉ số | Cấp 1 | Mỗi cấp thêm | Quy tắc |
| :---: | :--- | ---: | ---: | :--- |
| <img src="public/assets/stat-icons/health.png" width="28" alt="HP"> | Máu tối đa (HP) | 500 | +60 | Lên cấp tăng HP tối đa; không tự tăng HP hiện tại. |
| <img src="public/assets/stat-icons/attack.svg" width="28" alt="AD"> | Công vật lý (AD) | 60 | +3 | Tính sát thương đòn đánh và kỹ năng có hệ số AD. |
| <img src="public/assets/stat-icons/magic-power.svg" width="28" alt="AP"> | Sức mạnh phép (AP) | 60 | +3 | Tính hiệu quả kỹ năng có hệ số AP. |
| <img src="public/assets/stat-icons/armor.svg" width="28" alt="Giáp"> | Giáp | 20 | +1 | Giảm sát thương vật lý. |
| <img src="public/assets/stat-icons/magic-resist.svg" width="28" alt="Kháng phép"> | Kháng phép | 20 | +1 | Giảm sát thương phép. |
| <img src="public/assets/stat-icons/move-speed.png" width="28" alt="Tốc chạy"> | Tốc chạy ngang | 305 px/s | — | Tốc độ cơ sở; hiệu ứng tăng/giảm tốc áp dụng riêng. |
| <img src="public/assets/stat-icons/attack-speed.png" width="28" alt="Tốc đánh"> | Khoảng cách giữa đòn đánh | 900 ms | −3 ms | Trần tổng 2,5 đòn/giây (400 ms), kể cả trang bị/nội tại. Yasuo không đồ đạt trần Lv168; Karma có thêm 150 ms độ trễ cơ bản. |
| <img src="public/assets/aistudio/criticon.png" width="28" alt="Chí mạng"> | Tỉ lệ chí mạng | 5% | +0,25 điểm % | Tối đa 100%. |
| <img src="public/assets/aistudio/criticon.png" width="28" alt="Sát thương chí mạng"> | Hệ số chí mạng | 130% | — | Đòn hợp lệ gây 1,3 lần sát thương gốc. |
| <img src="public/assets/stat-icons/lifesteal.png" width="28" alt="Hút máu toàn phần"> | Hút máu toàn phần | 0% | — | Tăng từ trang bị; quy tắc ở mục 3. |
| <img src="public/assets/stat-icons/level.svg" width="28" alt="Cấp độ"> | EXP cần lên cấp đầu | 100 | Theo công thức | Ngưỡng tiếp theo = làm tròn(ngưỡng hiện tại × 1,38 + 40). |

Các giá trị là **mốc cơ sở chung**, chưa tính ngoại lệ lớp nhân vật, nội tại, hiệu ứng trong trận hoặc trang bị. Giá trị tăng theo cấp tính từ cấp 1: `giá trị cấp 1 + (cấp − 1) × tăng trưởng`.

## 2. Tài nguyên và hồi chiêu

| Loại | Cách hoạt động | Mức hiện hành |
| :--- | :--- | :--- |
| Mana (MP) | Tiêu hao khi dùng kỹ năng; hồi theo thời gian. | Hai cấu hình hiện tại: 350–420 MP cơ sở, +30–35/cấp, hồi 10–12 MP/s. |
| Nội năng | Tiêu hao theo kỹ năng; hồi theo thời gian. | 100 tối đa, hồi 5/s. |
| Nộ | Tích theo hành động phù hợp; không hồi tự động theo giây. Nộ dùng để chuẩn bị khiên giữ đầy đến lúc khiên thực sự hấp thụ sát thương. | 100 tối đa. |
| Không tài nguyên | Không có thanh tài nguyên và không mất MP khi tung chiêu. | — |
| Thiếu tài nguyên | Không thể tung kỹ năng nếu không đủ chi phí. | Không trừ tài nguyên cho lượt tung không hợp lệ. |
| Dùng lại / vận chiêu | Một số kỹ năng có lần nhấn thứ hai hoặc gồng/thả. | Chi phí và thời điểm bắt đầu CD tùy luật kỹ năng; không mặc định trừ hai lần. |
| Hồi chiêu | Hồi chiêu thường tính bằng giây. Một số chiêu có thể giảm theo tốc đánh. | CD Q tối thiểu theo hệ thống: 1,25s. |
| Hồi tài nguyên tại làng | Không tự hồi HP/MP riêng chỉ vì về làng; hồi Mana tự động tại làng bị tắt. | Dùng bình hoặc cơ chế hồi hợp lệ. |

## 3. Sát thương và phòng thủ

| Cơ chế | Quy tắc / công thức |
| :--- | :--- |
| Sát thương vật lý | Sát thương gốc theo AD/AP hoặc hệ số kỹ năng; phòng thủ bằng giáp. |
| Sát thương phép | Sát thương gốc theo hệ số kỹ năng; phòng thủ bằng kháng phép. |
| Giảm sát thương bằng phòng thủ | `Sát thương sau phòng thủ = round(sát thương trước phòng thủ − 0,55 × chỉ số phòng thủ)`. Mức sàn trước các giảm thiểu khác: 4 khi người chơi nhận đòn thường hợp lệ, 1 khi gây đòn chịu phòng thủ tương ứng. |
| Sát thương chuẩn | Bỏ qua giáp và kháng phép, không chí mạng. Vẫn có thể bị khiên hoặc giảm thiểu đặc thù, trừ kết liễu đặc biệt. |
| Chí mạng | Nhân 1,30 cho đòn có quyền chí mạng, trước phòng thủ. Không áp dụng cho mọi kỹ năng. |
| Thứ tự tính | Sát thương gốc → chí mạng/cường hóa nếu được phép → phòng thủ → giảm thiểu → khiên → HP. Ngoại lệ có luật riêng. |
| Khiên | Trừ vào khiên trước HP; mất khi hết thời gian hoặc bị phá hết. |
| Hút máu toàn phần | Hồi theo % sát thương đã tính sau phòng thủ/giảm thiểu, **bao gồm phần vào khiên, bù nhìn và sát thương dư**. Áp dụng vật lý, phép, chuẩn; tính từng mục tiêu. Không tính kết liễu tức thì đặc biệt. |
| Hồi MP từ trang bị | Kích hoạt bằng sát thương hợp lệ; hồi sau khoảng thời gian quy định. Không cộng dồn hoặc kéo dài nếu đang chờ hồi; chỉ áp dụng tướng có Mana. |
| Giới hạn hồi HP | Không thể vượt HP tối đa; không tự hồi sinh từ hút máu khi đã chết. |
| Ví dụ | Với 2,5% hút máu toàn phần, 10.000 sát thương hợp lệ hồi 250 HP nếu còn thiếu đủ lượng HP. |
| Khống chế | Hất tung, choáng, trói, làm chậm, khiêu khích (<img src="public/assets/icons/lol-taunt.png" width="20" alt="Khiêu khích">); mỗi trạng thái có thời gian và điều kiện tác dụng. Khiêu khích chỉ hiện icon + chữ trên đầu địch; đồng hồ và số thời gian thực chỉ ở status bar. Khiêu khích buộc mục tiêu quay mặt, tiếp cận và đánh thường nguồn khiêu khích; khống chế cứng và hồi đòn đánh vẫn áp dụng. |
| Không thể bị chọn / miễn nhiễm | Là trạng thái có thời hạn; không đồng nghĩa với khiên hoặc giảm sát thương. |
| Projectile | Đạn có vị trí, hướng, quỹ đạo, tầm và thời gian sống; có thể bay thẳng hoặc bám mục tiêu tùy loại. |
| Va chạm đạn | Đạn hợp lệ có thể bị chặn bởi cơ chế chặn projectile. Không mặc định chặn đòn cận chiến. |

## 4. Hồi phục, trang bị và kinh tế

| Icon / cơ chế | Quy tắc |
| :--- | :--- |
| <img src="public/assets/icon/poro_health_potion.png" width="32" alt="Bình HP"> Bình HP | Hồi 8–20% HP tối đa trong 6 giây (6 nhịp, mỗi giây một nhịp). |
| <img src="public/assets/items/mana-potion.png" width="32" alt="Bình MP"> Bình MP | Hồi 10–22% Mana tối đa trong 6 giây; không hồi Nộ hoặc Nội năng. |
| Hồi chiêu bình | 1 giây. Dùng tiếp hợp lệ nối thời gian hồi, không hồi tức thời. |
| Số lượng bình | Campaign không giới hạn; Dev tối đa 99 bình HP và 99 bình MP nếu dùng Mana. Mua bằng vàng, mỗi lần dùng trừ một bình. |
| Nâng cấp hồi phục | Từng nhánh HP và MP độc lập; mỗi bậc +1 điểm %, tối đa 12 bậc. Giá từng bậc 1.000&#8288;–&#8288;12.000&nbsp;&#8288;<img src="public/assets/icons/money_icon.svg" width="14" alt="vàng">; tổng 78.000&nbsp;&#8288;<img src="public/assets/icons/money_icon.svg" width="14" alt="vàng"> mỗi nhánh. |
| Vàng bắt đầu | 120&nbsp;&#8288;<img src="public/assets/icons/money_icon.svg" width="14" alt="vàng"> trong save mới. |
| Giá bình theo bậc | HP: 35 + 10 × bậc HP; MP: 40 + 10 × bậc MP. Bậc gốc 0, tối đa 12; giá mua tối đa HP 155&nbsp;&#8288;<img src="public/assets/icons/money_icon.svg" width="14" alt="vàng">, MP 160&nbsp;&#8288;<img src="public/assets/icons/money_icon.svg" width="14" alt="vàng">. |
| Mua vật phẩm | Đủ vàng, cấp yêu cầu và đứng cạnh cửa hàng hợp lệ; điều kiện cụ thể theo danh mục. |
| Bán vật phẩm | Giá bằng `floor(giá thực trả lúc mua / 3)`, tính theo từng đơn vị; chỉ bán vật phẩm đã mua và còn sở hữu. |
| Trang bị | Tối đa 6 ô mang trên người: 5 ô linh hoạt cho mọi loại trang bị không phải Giày, 1 ô Giày riêng. Giới hạn nhóm vẫn áp dụng. Chỉ cộng chỉ số/hiệu ứng khi đang đeo; tháo thì mất hiệu quả. Nhóm Starter dùng chung 1 ô. Ô Giày riêng chỉ đeo 1 đôi; đổi món cùng ô tự trả món cũ vào ba lô. Tốc chạy cộng từ giày không tăng tốc lướt; riêng giày có hiệu ứng nhảy tăng độ cao theo chỉ số. Nhóm T2 dùng chung 1 ô, độc lập với Starter và Giày. |
| Nâng cấp giày | Dùng Giày thường đang đeo hoặc trong ba lô và 1.000&nbsp;&#8288;<img src="public/assets/icons/money_icon.svg" width="14" alt="vàng"> tại Hayun; mua thẳng 1.400&nbsp;&#8288;<img src="public/assets/icons/money_icon.svg" width="14" alt="vàng"> nếu chưa có Giày thường. Lv10; giá bán 466&nbsp;&#8288;<img src="public/assets/icons/money_icon.svg" width="14" alt="vàng">. Chỉ một đôi có hiệu lực. |
| Giảm hồi chiêu và kháng hiệu ứng | Giảm hồi chiêu áp dụng Q/W/E/R, không áp dụng đòn đánh/bình/nội tại. Kháng hiệu ứng rút ngắn thời gian choáng, trói, làm chậm và khiêu khích, không giảm hất tung hoặc cường độ làm chậm. |
| Hiệu ứng giày khi hạ địch | Buff tạm thời không cộng dồn, làm mới thời gian; loại mạnh hơn giữ ưu tiên trong thời gian buff. Không kích hoạt từ bù nhìn; gỡ, đổi hoặc chết xóa buff. Sát thương kỹ năng tăng trước giảm thiểu, không nhân thêm sát thương lặp lại từ sát thương đã ghi. |
| Chống chịu tích lũy | Chỉ nhận stack khi thực sự mất HP; các đòn bị chặn hoàn toàn không tính. Hồi nội tại 0,5s, +0,5 Giáp/Kháng phép mỗi stack, tối đa +15 mỗi loại. Giữ 6s kể từ đòn nhận gần nhất rồi giảm nhanh dần trong 2s. Tử vong hoặc gỡ trang bị xóa stack. Sát thương chuẩn không bị giảm bởi giáp/kháng phép. |
| Vàng thêm từ trang bị | Khi hạ quái/boss trong Campaign, cộng vàng đúng một lần vào số dư nếu đang đeo trang bị có hiệu ứng tương ứng. Vàng thưởng trang bị theo chênh cấp player với cấp gốc quái, không lấy cấp quái đã tự scale theo player; không làm tròn theo số đồng rơi; không thưởng từ bù nhìn, bot tập hoặc Dev Mode. |
| Chỉ số tích lũy từ trang bị | Chỉ tích khi đang đeo và hạ quái/boss thật trong Campaign; tính một lần mỗi lượt hạ. Tháo giữ lượng tích nhưng không cộng chỉ số; đeo lại khôi phục. Tử vong, bán hoặc thả món đó xóa lượng tích. Có giới hạn riêng từng vật phẩm. |
| Vật phẩm tiêu hao | Dùng trừ số lượng; quà tặng miễn phí không bán lại. |
| Ba lô | 2 trang, mỗi trang 64 ô vuông (8×8, khoảng cách đều; 128 ô hiển thị tổng), nút trang ở dưới; vật phẩm cùng loại xếp chồng. Cho xem, dùng, trang bị, tháo hoặc thả vật phẩm theo điều kiện phù hợp. |
| Cửa hàng | Tab Mua/Bán dạng lưới; không tạm dừng game; rời phạm vi hoặc giao tranh tự đóng, hủy giao dịch chưa xác nhận. |

Giá, loại, tier và hiệu ứng của từng món được quản lý riêng tại [ITEMS.md](ITEMS.md).

## 5. Di chuyển, tương tác và chiến đấu

| Cơ chế | Quy tắc / thông số |
| :--- | :--- |
| Trọng lực | 1.580 px/s²; tốc rơi tối đa 980 px/s. |
| Nhảy lần 1 | Vận tốc nhảy 620 px/s. |
| Nhảy lần 2 | Vận tốc nhảy 560 px/s; chỉ khi đã dùng nhảy lần 1 và bắt đầu rơi. |
| Sàn một chiều | Nhảy xuyên từ dưới lên; có thể chủ động rơi xuống. |
| Địa hình rắn | Không xuyên qua bằng lướt; nếu kẹt dưới sàn trong map thường có cơ chế chống kẹt. |
| Vực nguy hiểm | Rơi xuống vực hợp lệ vẫn chết; không tự cứu khỏi mọi vực. |
| Khóa mục tiêu | Chọn mục tiêu hợp lệ trong vùng nhìn, hiển thị dấu khóa. |
| Tự đánh | Có thể tự áp sát và đánh liên tục khi bật tùy chọn phù hợp. Di chuyển hoặc dùng chiêu thủ công sẽ hủy lệnh áp sát cũ. |
| Tương tác trong giao tranh | Khi trận đang bị khóa, không thể mở shop, trò chuyện NPC hoặc đổi vùng; không hiện ô cảnh báo NPC chắn màn hình. |
| Di chuyển khi dùng kỹ năng | Tùy kỹ năng: di chuyển tự do, đứng vận, lướt hoặc dịch chuyển. Va chạm địa hình vẫn được xử lý. |

## 6. Cấp độ, tiến độ và hồi sinh

| Cơ chế | Quy tắc |
| :--- | :--- |
| EXP | Tích EXP để tăng cấp; ngưỡng tăng theo công thức ở mục 1. EXP thưởng có thể nhân theo vùng hoặc cố định theo nhiệm vụ. |
| Tiến độ nhiệm vụ | Chỉ hiển thị nhiệm vụ đã nhận; chia Chưa hoàn thành / Đã hoàn thành. Nhiệm vụ đang cần làm ở trên; nhiệm vụ đã xong mới nhất ở trên. |
| Nhiệm vụ phụ Starter | Chỉ nhận qua NPC; mua đúng món hoặc đã sở hữu khi gặp NPC, thưởng vàng và EXP cố định đúng một lần; không bắt buộc tuyến chính, không tính Dev. |
| Chuyển vùng | Phải đáp ứng cấp yêu cầu, nhiệm vụ/mốc đã mở và không bị khóa bởi giao tranh. |
| Tử vong | Giữ cấp độ, EXP, trang bị; mất một phần vàng đang mang nếu điều kiện làm rơi hợp lệ. |
| Tỉ lệ vàng rơi | Cấp 1–5: 20%; mỗi 5 cấp tăng 2 điểm %, tối đa 30% từ cấp 26. |
| Cách lấy lại vàng | Nhặt túi vàng đã rơi ở vị trí an toàn. Chết tiếp thay túi vàng cũ. |
| Hồi sinh | Theo điểm hồi sinh và luật thử lại của từng vùng, không mặc định xóa cấp. |
| Lưu game | Lưu cục bộ trên trình duyệt; không đồng bộ tài khoản. Chơi mới khi đang có save cần xác nhận. |
| Dev Mode | Môi trường thử riêng; mặc định Lv30, chỉnh 1–9.999. Có chế độ thử bất tử, bỏ hồi chiêu và thay đổi tốc thời gian. Bot Dev mặc trang bị phù hợp theo cấp, dùng nội tại thật và tự uống bình khi cần; reset trận nạp lại kho bình cho hai bên. Không chuyển thành quả Dev vào Campaign. |
| Dữ liệu | Không thu hành vi người chơi; dữ liệu tập luyện tạo offline. |

## 7. Điều khiển và giao diện

| Thao tác | PC | Mobile |
| :--- | :--- | :--- |
| Di chuyển | ← / → | Joystick |
| Nhảy | Space / ↑ | Nút nhảy |
| Rơi qua sàn một chiều | ↓ + Space / ↑ | Điều khiển xuống |
| Đánh thường | A | Nút Đánh |
| Kỹ năng | Q / W / E / R | Ô kỹ năng |
| Đổi mục tiêu | Backquote (phím dưới Esc) | Nút Đổi mục tiêu |
| Dùng bình HP / MP | 1 / 2 | Nút bình tương ứng |
| Trò chuyện / tương tác | F / Enter | Nút tương tác khi ở gần |
| Cửa hàng | P | Nút Cửa hàng |
| Bản đồ / ba lô | M / B | Nút HUD |
| Tạm dừng | Esc | Nút tạm dừng |

| Giao diện | Quy ước |
| :--- | :--- |
| Chi phí kỹ năng | Badge góc 5 giờ, chỉ hiện khi kỹ năng có tiêu hao. |
| Hồi chiêu | Số giây nằm giữa nút kỹ năng. |
| Trạng thái | Icon với thời gian còn lại hoặc vòng quét; hết hiệu lực thì ẩn. |
| Shop | Cạnh trái trên PC, căn giữa trên mobile; cách HUD ít nhất 16px, ưu tiên không cuộn và không che điều khiển cảm ứng. |
| Version | Hiện trên màn hình chính và Cài đặt; trong trận chỉ hiển thị trên PC. |

**HUD:** Mọi status có thời hạn dùng vòng quét đồng hồ và số giây còn lại ở giữa icon. Stack hoặc số vàng phụ hiện ở góc; trạng thái vô thời hạn không có đếm giờ giả.
