// Subset of the Telegram Bot API Update object used by Channel Gate.
// https://core.telegram.org/bots/api#update

export class TelegramUserDto {
  id?: number;
  is_bot?: boolean;
  first_name?: string;
  last_name?: string;
  username?: string;
  language_code?: string;
}

export class TelegramChatDto {
  id?: number;
  type?: 'private' | 'group' | 'supergroup' | 'channel';
  title?: string;
  username?: string;
  first_name?: string;
  last_name?: string;
}

export class TelegramMessageDto {
  message_id?: number;
  from?: TelegramUserDto;
  chat?: TelegramChatDto;
  date?: number;
  text?: string;
}

export class TelegramWebhookDto {
  update_id?: number;
  message?: TelegramMessageDto;
}
