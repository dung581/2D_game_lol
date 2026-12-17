# Setup và đóng góp

Tài liệu này hướng dẫn contributor lấy project về, chạy local và gửi thay đổi lên repository.

## Yêu cầu

- Git
- Node.js 20 trở lên (khuyến nghị Node.js 22 LTS)
- npm đi kèm Node.js

Kiểm tra môi trường:

```bash
node --version
npm --version
```

## Lấy project về và chạy local

```bash
git clone https://github.com/khanh2142/2D_game_lol.git
cd 2D_game_lol
npm install
npm run dev
```

Mở [http://localhost:3000](http://localhost:3000) trong trình duyệt. Vite đã cấu hình sẵn cổng `3000` và hot reload.

Nếu đã clone project trước đó, cập nhật code mới nhất bằng:

```bash
git switch main
git pull --rebase origin main
npm install
```

Chạy bản production đã build thử:

```bash
npm run build
npm run preview
```

## Kiểm tra trước khi gửi thay đổi

```bash
npm run lint
npm run build
```

`npm run lint` kiểm tra TypeScript; `npm run build` kiểm tra toàn bộ bundle production. Không commit `node_modules`, `dist`, file log hoặc `.env`.

## Quy trình đóng góp

Tạo branch riêng từ `main`:

```bash
git switch main
git pull --rebase origin main
git switch -c feature/mo-ta-ngan
```

Sau khi sửa và kiểm tra:

```bash
git add <cac-file-da-sua>
git commit -m "Mo ta thay doi ngan gon"
git push -u origin feature/mo-ta-ngan
```

Sau đó mở Pull Request vào branch `main`. Mỗi PR nên mô tả:

- Tính năng hoặc lỗi đã thay đổi.
- Cách kiểm tra trong game/Dev mode.
- Kết quả `npm run lint` và `npm run build`.
- Ảnh hoặc video nếu thay đổi UI, animation hay VFX.

## Quy ước trong project

- Logic gameplay nằm trong `src/game/`.
- UI React nằm trong `src/components/` và `src/App.tsx`.
- Asset game nằm trong `public/assets/`.
- Ghi cập nhật đáng chú ý vào `CHANGELOG.md`.
- Không ghi API key hoặc secret vào Git. Nếu cần biến môi trường, tham khảo `.env.example` và tạo `.env` local.

## Một số phím trong game

- Mũi tên: di chuyển
- `Space` hoặc `ArrowUp`: nhảy
- `A`: đánh thường
- `Q/W/E/R`: dùng kỹ năng
- `F`: tương tác
- Vào **Chế độ Dev** để chọn Yasuo/Yone, bot và test kỹ năng.
