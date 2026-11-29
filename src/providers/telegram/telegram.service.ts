import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { TelegramWebhookDto } from '../../dtos/telegram/telegram-webhook.dto';
import { AgentClientService } from '../../services/agent-client/agent-client.service';

@Injectable()
export class TelegramService {
  private readonly logger = new Logger(TelegramService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly agentClientService: AgentClientService,
  ) {}

  async handleWebhook(payload: TelegramWebhookDto): Promise<number> {
    const chatId = payload.message?.chat?.id;
    const senderId = payload.message?.from?.id;
    const senderName = payload.message?.from?.username || payload.message?.from?.first_name || 'Unknown';
    const message = payload.message?.text?.trim();
    const messageId = payload.message?.message_id;

    if (!chatId || !senderId || !message) {
      this.logger.warn(
        `[Telegram] Ignored update ${payload.update_id ?? 'N/A'}: missing chat ID, sender ID or text (chatId=${chatId ?? 'N/A'}, senderId=${senderId ?? 'N/A'}, text=${Boolean(message)})`,
      );
      return 0;
    }

    const channelId = this.configService.getOrThrow<string>('TELEGRAM_CHANNEL_ID');

    this.logger.log(
      `[Telegram] Inbound message | User: "${senderName}" (id: ${senderId}, chat: ${chatId}) | MsgId: ${messageId ?? 'N/A'} | Text: "${message}"`,
    );

    const threadId = `telegram:${channelId}:${senderId}`;
    const agentResponse = await this.agentClientService.chat({
      userId: String(senderId),
      channel: 'telegram',
      channelId,
      threadId,
      question: message,
    });
    this.logger.log(
      `[Telegram] Agent reply ready | User: ${senderId} | Thread: ${threadId} | Session: ${agentResponse.session_id}`,
    );

    await this.sendReply(chatId, agentResponse.answer);
    return 1;
  }

  private async sendReply(chatId: number, text: string): Promise<void> {
    const apiUrl = this.configService
      .get<string>('TELEGRAM_BOT_API_URL', 'https://api.telegram.org')
      .replace(/\/$/, '');
    const botToken = this.configService.getOrThrow<string>('TELEGRAM_BOT_TOKEN');
    const url = `${apiUrl}/bot${botToken}/sendMessage`;

    const startTime = Date.now();
    try {
      const response = await axios.post(url, {
        chat_id: chatId,
        text,
      });

      const duration = Date.now() - startTime;
      const resultMsgId = response.data?.result?.message_id ?? 'N/A';
      this.logger.log(
        `[Telegram] Reply sent successfully to chat ${chatId} (${duration}ms) | SentMsgId: ${resultMsgId}`,
      );
    } catch (error) {
      const duration = Date.now() - startTime;
      if (axios.isAxiosError(error)) {
        const status = error.response?.status ?? HttpStatus.BAD_GATEWAY;
        const responseData = error.response?.data ?? { message: error.message };
        this.logger.error(
          `[Telegram] API call failed for chat ${chatId} (${duration}ms) [HTTP ${status}]: ${JSON.stringify(responseData)}`,
        );
        throw new HttpException(responseData, status);
      }

      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`[Telegram] API call failed for chat ${chatId} (${duration}ms): ${message}`);
      throw new HttpException(message, HttpStatus.BAD_GATEWAY);
    }
  }
}
