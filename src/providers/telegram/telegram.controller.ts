import {
  Body,
  Controller,
  ForbiddenException,
  Headers,
  HttpCode,
  HttpStatus,
  Logger,
  Post,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'crypto';
import { TelegramWebhookDto } from '../../dtos/telegram/telegram-webhook.dto';
import { TelegramService } from './telegram.service';

@Controller('telegram')
export class TelegramController {
  private readonly logger = new Logger(TelegramController.name);

  constructor(
    private readonly telegramService: TelegramService,
    private readonly configService: ConfigService,
  ) {}

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  async receiveWebhook(
    @Body() payload: TelegramWebhookDto,
    @Headers('x-telegram-bot-api-secret-token') secretToken?: string,
  ) {
    const sender = payload.message?.from?.username || payload.message?.from?.id || 'Unknown';
    this.logger.log(
      `[Telegram] Webhook received | UpdateId: ${payload.update_id ?? 'N/A'} | Sender: "${sender}" | MsgId: ${payload.message?.message_id ?? 'N/A'}`,
    );
    this.verifySecretToken(secretToken);

    try {
      const messageCount = await this.telegramService.handleWebhook(payload);
      const status = messageCount > 0 ? 'received' : 'ignored';
      this.logger.log(`[Telegram] Webhook handled with status: ${status} (processed: ${messageCount})`);
      return { status, messageCount };
    } catch (error) {
      // Always answer 200 so Telegram does not redeliver the same update.
      const errMessage = error instanceof Error ? error.message : String(error);
      this.logger.error(`[Telegram] Webhook handling failed: ${errMessage}`);
      return { status: 'received', replyStatus: 'failed' };
    }
  }

  /**
   * Telegram echoes the `secret_token` passed to setWebhook in the
   * X-Telegram-Bot-Api-Secret-Token header. Enforced when TELEGRAM_WEBHOOK_SECRET is set.
   */
  private verifySecretToken(receivedToken?: string): void {
    const configuredToken = this.configService.get<string>('TELEGRAM_WEBHOOK_SECRET');

    if (!configuredToken) {
      this.logger.warn(
        '[Telegram] TELEGRAM_WEBHOOK_SECRET is not set; accepting webhook without verification',
      );
      return;
    }

    const expected = Buffer.from(configuredToken);
    const received = Buffer.from(receivedToken ?? '');
    if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
      this.logger.warn('[Telegram] Rejected webhook with invalid secret token');
      throw new ForbiddenException('Invalid Telegram webhook secret token');
    }
  }
}
