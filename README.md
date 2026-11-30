# Channel Gate

NestJS service nhận webhook từ các messaging channel, gọi trực tiếp Agent
Service và gửi câu trả lời của agent về đúng channel.

```text
Social webhook -> Channel Gate -> POST Agent Service /agent -> Social reply
```

## Structure

```text
src/
├── dtos/            # Webhook contracts, chia theo từng channel
├── providers/       # Facebook, Instagram, Zalo, Telegram và các channel tiếp theo
├── services/        # Nghiệp vụ dùng chung giữa nhiều provider
├── infrastructure/  # Config, logging và telemetry
├── app.module.ts
└── main.ts
```

Mỗi provider giữ `controller`, `service` và `module` riêng. DTO webhook được gom
theo channel trong `dtos/`. `AgentClientService` là HTTP client dùng chung để gọi
Agent Service. Token refresh chưa nằm trong scope demo.

## Endpoints

```text
GET  /facebook/webhook
POST /facebook/webhook
GET  /instagram/webhook
POST /instagram/webhook
POST /zalo/webhook
POST /telegram/webhook
```

## Run

```bash
npm install
npm run start:dev
```

Sao chép `.env.example` thành `.env` và điền credentials của các channel cần chạy.

Khi chạy toàn bộ service trực tiếp trên máy local:

```env
AGENT_SERVICE_URL=http://localhost:8001
AGENT_SERVICE_TIMEOUT_MS=60000
```

### Test mode

Đặt `TEST_MODE=true` để test riêng Channel Gate mà không cần Agent Service. Mọi
kênh (Facebook, Instagram, Zalo, Telegram) sẽ trả lời cứng:

```text
message recieved {text}, please waiting for process !!!🤖🤖🤖
```

`TEST_MODE=false` (mặc định) thì tin nhắn được đẩy vào Agent Service như bình thường.

`thread_id` được tạo ổn định theo `channel:channel_id:user_id`; `session_id` là
UUID mới cho mỗi lần Channel Gate gọi Agent Service.

## Telegram

1. Tạo bot qua [@BotFather](https://t.me/BotFather) (`/newbot`) và lấy token.
2. Điền `.env`:

   ```env
   TELEGRAM_BOT_TOKEN=123456789:AA...
   TELEGRAM_CHANNEL_ID=123456789   # phần số trước dấu ':' trong token
   TELEGRAM_WEBHOOK_SECRET=<chuỗi ngẫu nhiên: A-Z a-z 0-9 _ ->
   TELEGRAM_WEBHOOK_URL=https://your-domain.com/telegram/webhook
   ```

3. Đăng ký webhook (Telegram yêu cầu HTTPS public, local có thể dùng ngrok):

   ```bash
   npx ts-node scripts/telegram-webhook.ts set     # setWebhook kèm secret_token
   npx ts-node scripts/telegram-webhook.ts info    # kiểm tra getMe + getWebhookInfo
   npx ts-node scripts/telegram-webhook.ts delete  # gỡ webhook
   ```

Khi `TELEGRAM_WEBHOOK_SECRET` được set, request không có header
`X-Telegram-Bot-Api-Secret-Token` khớp sẽ bị trả 403. Chỉ xử lý tin nhắn text
mới (`message`), các loại update khác bị bỏ qua.
