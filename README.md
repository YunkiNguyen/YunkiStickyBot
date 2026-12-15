# Yunki Bot (YunkiStickyBot)

Phiên bản `2.3.0`. Bot Discord tối ưu chạy 24/7 (Wispbyte / Pterodactyl / VPS / Replit) với **Components V2 Message & Panel Studio**, **Sticky Message**, **Moderation**, **Giveaway**, và **Voice 24/7**.

## 1. Cấu trúc

```text
YunkiStickyBot/
├─ commands/
│  ├─ messages/
│  │  ├─ msg.js panel.js sticky.js
│  ├─ moderation/
│  │  ├─ ban.js unban.js kick.js timeout.js untimeout.js
│  │  ├─ warn.js unwarn.js warnings.js
│  │  └─ clear.js lock.js unlock.js slowmode.js
│  └─ utility/
│     ├─ giveaway.js join.js leave.js
│     ├─ ping.js status.js config.js help.js
│     ├─ userinfo.js serverinfo.js shutdown.js
├─ handlers/
│  ├─ messageStudio.js
│  └─ moderation.js
├─ utils/
│  ├─ componentsV2.js panelStore.js stickyStore.js stickyService.js
│  ├─ giveawayService.js giveawayStore.js
│  ├─ warningsStore.js voiceStore.js voiceConnection.js
│  ├─ lockStore.js jsonStore.js duration.js health.js
│  ├─ commandLoader.js interaction.js processLock.js
├─ config.js
├─ deploy-commands.js
├─ index.js
└─ package.json
```

## 2. Biến môi trường (.env / Wispbyte Startup Variables)

- `DISCORD_TOKEN` — token bot. Có thể đặt trong biến môi trường của Wispbyte hoặc file `.env`.
- `BOT_OWNER_ID` — user ID được dùng `/shutdown`.
- `DATA_DIR` (tuỳ chọn) — thư mục JSON bền. Mặc định `./data`.
- `CLIENT_ID` (tuỳ chọn) — ID application. Không đặt thì dùng `botId` trong `config.js`.
- `GUILD_ID` (tuỳ chọn) — **chỉ khi test 1 server**. Để trống = deploy Global.
- `PORT` / `SERVER_PORT` (tuỳ chọn) — cổng HTTP health check (mặc định `3001`). Đặt `DISABLE_HEALTH_SERVER=1` nếu không cần.

## 3. Chạy & Deploy trên Wispbyte (Node.js >= 22.12)

Mỗi khi cập nhật code có thêm lệnh mới (`/msg`, `/panel`, `/sticky`), chạy lại lệnh deploy để Discord cập nhật Slash Commands:

```bash
npm install
npm run deploy
npm start
```

> Lưu ý: Bot đọc tự động file `.env` nếu có, và giới hạn cache/sweeper tin nhắn để giữ RAM thấp khi chạy 24/7.

### Health

| Đường dẫn | Ý nghĩa |
| --- | --- |
| `/` `/healthz` `/ready` | `200` chỉ khi Discord đã login. Đang khởi động hoặc mất kết nối: `503`. |
| `/live` | `200` khi process còn sống, kể cả lúc Discord chưa sẵn sàng. |

## 4. Tính năng gửi tin nhắn Components V2 & Sticky

### `/msg` — Gửi & sửa tin nhắn nhanh
- `/msg send`: Mở biểu mẫu (Modal) nhập tiêu đề, nội dung nhiều dòng (dùng `---` trên một dòng riêng để chèn đường kẻ ngang), chân trang, chọn màu viền trái (`color`), vị trí ảnh banner (`top` = trên cùng, `middle` = ở giữa, `bottom` = dưới cùng), thumbnail bên phải, và nút Link.
- `/msg edit`: Sửa trực tiếp tin nhắn Components V2 của bot (tự điền lại nội dung cũ vào Modal).
- `/msg json`: Gửi hoặc sửa tin nhắn từ JSON thô hoặc file `.json`.
- `/msg inspect`: Xuất JSON của một tin nhắn bất kỳ trong kênh.

### `/panel` — Tạo Panel tương tác có Menu Dropdown & Nút bấm
- `/panel create`: Tạo Panel lưu bền trong `data/panels.json` (tên, màu viền, ảnh trên/giữa/dưới, nút Link, placeholder dropdown).
- `/panel option-add` / `/panel option-remove`: Thêm/xóa các lựa chọn trong **Dropdown Menu** (khi user chọn mục trong menu, bot gửi tin nhắn riêng Components V2 hiển thị bảng giá / chi tiết mục đó, hoạt động kể cả sau khi bot restart).
- `/panel button-add` / `/panel button-clear`: Thêm nút **Link URL** hoặc nút **Thông tin tương tác** (bấm hiện tin nhắn riêng).
- `/panel edit-text` / `/panel style`: Chỉnh sửa Panel và tự động đồng bộ lại tin nhắn đang đăng.
- `/panel send` / `/panel preview` / `/panel export` / `/panel list` / `/panel delete`.

### `/sticky` — Ghim tin nhắn luôn ở cuối kênh
- `/sticky set`: Ghim một Panel đã lưu hoặc soạn tin nhắn Components V2 mới để bot tự động giữ ở cuối kênh (có `cooldown` và `min_messages` chống spam).
- `/sticky pause` / `/sticky remove` / `/sticky list`.

## 5. Quyền & Intents Discord

- **Intents**: chỉ dùng non-privileged intents (`Guilds`, `GuildVoiceStates`, `GuildMessages`). Không cần bật Privileged Intents.
- **Quyền**: Ban/Kick/Moderate Members, Manage Messages, Manage Channels, Manage Roles, View Channels, Send Messages, Embed Links, Read Message History, Add Reactions, Connect (voice).

## 6. Dữ liệu

`warnings.json`, `giveaways.json`, `voice.json`, `locks.json`, `panels.json`, `stickies.json` nằm trong `DATA_DIR` và được cache trên RAM để giảm I/O ổ đĩa khi chạy 24/7. File JSON hỏng được sao lưu thành `<file>.corrupt-<timestamp>`, không bị ghi đè.
