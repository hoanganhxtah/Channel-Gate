import { Module } from '@nestjs/common';
import { AgentClientModule } from '../../services/agent-client/agent-client.module';
import { TelegramController } from './telegram.controller';
import { TelegramService } from './telegram.service';

@Module({
  imports: [AgentClientModule],
  controllers: [TelegramController],
  providers: [TelegramService],
})
export class TelegramModule {}
