# Tập bot Dev · 21/12/2026

**Mốc đối chứng:** `0bb505e`. Tập riêng Yasuo, Yone, Karma, Shen và Irelia. Bản vá chỉ thay quyết định của bot Dev, không đổi chỉ số, hồi chiêu, hitbox hoặc hành vi Campaign. Chưa push hoặc merge.

Mỗi hàng là **144 trận giữ riêng cho mỗi bản**, với kịch bản đối thủ điều khiển nhân vật bằng nút của game trong vòng lặp Dev thật. So cũ/mới với **cùng seed trong từng hàng**, đổi bên, điểm xuất phát có nhiễu; giới hạn 42 giây. Kịch bản có áp sát, thả diều, né lốc và nhử theo nhịp chiêu. Đây là đấu với đối thủ theo luật, không phải người thật hay tự đấu đối xứng. Không so thẳng tỷ lệ thắng các tướng với nhau vì bộ đối chứng khác nhau.

| Bot | Thắng–thua–hết giờ (cũ → thử) | Chênh % máu còn lại (cũ → thử) | Chọn |
| --- | --- | --- | --- |
| Yasuo | 70–73–1 → 71–65–8 | −4,0 → +0,8 điểm % | Thử trong Dev: áp sát hơn; chọn chiêu sớm hơn và bỏ lùi thụ động khi đã sát. |
| Yone | 25–74–45 → 26–71–47 | −15,9 → −11,8 điểm % | Thử trong Dev: áp sát hơn, ưu tiên Q1/Q2 đúng tầm trước E/W; không đổi cách tung R. |
| Karma | 31–113–0 → 54–90–0 | −29,9 → −13,1 điểm % | Thử trong Dev: chỉ lùi khi địch đến gần hơn, đứng bắn lâu hơn và xét lượt ra chiêu thường xuyên hơn. |
| Shen | 101–36–7 → 105–29–10 | +26,7 → +31,1 điểm % | Thử trong Dev: áp sát hơn, ưu tiên E bắt khoảng cách. |
| Irelia | 98–31–15 → 102–33–9 | +38,2 → +42,1 điểm % | Chưa bật: có thêm thắng nhưng cũng thêm thua; riêng kèo Irelia đối chứng kém hơn. |

Chênh máu là tỷ lệ máu còn của bot trừ tỷ lệ máu còn của đối thủ, trong cả trận thắng/thua/hết giờ. Khác biệt nhỏ không phải bằng chứng bot chắc chắn mạnh hơn với người. Lượt Irelia đầu có 87 → 83 trận thắng, bị loại; bảng dùng lượt thứ hai với seed giữ riêng khác. Hai lượt Yone đầu không có cải thiện đáng dùng.

## Chạy lại

```sh
node --import ./scripts/test-preload.mjs scripts/train-yasuo-bot.ts
node --import ./scripts/test-preload.mjs scripts/train-yone-bot.ts
node --import ./scripts/test-preload.mjs scripts/train-ionian-bots.ts
node --import ./scripts/test-preload.mjs scripts/train-ionian-bots.ts irelia combo
```

Bước test tay đáng làm nhất: Dev, bật AI, thử Karma trước với cùng tướng và cùng lượng máu như lần bạn chơi. Sau đó thử Irelia và Yone để tìm tình huống thật khó chịu hoặc bot dễ bị nhử. Kết quả trên sân Dev không xác nhận đường nhảy trên terrain có vực.

Chi tiết từng lượt Karma, Shen và Irelia: [đối chứng bot Ionia](ionian-bot-sparring.md).
