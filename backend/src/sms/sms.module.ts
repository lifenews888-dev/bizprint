import { Module } from '@nestjs/common'
import { SmsService } from './sms.service'
import { SmsNotifierService } from './sms-notifier.service'
import { SmsController } from './sms.controller'
import { MailModule } from '../mail/mail.module'

@Module({
  imports: [MailModule],
  controllers: [SmsController],
  providers: [SmsService, SmsNotifierService],
  exports: [SmsService],
})
export class SmsModule {}
