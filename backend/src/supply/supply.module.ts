import { Module } from '@nestjs/common'
import { SmsModule } from '../sms/sms.module'
import { SupplyController } from './supply.controller'
import { SupplyService } from './supply.service'

@Module({
  imports: [SmsModule],
  controllers: [SupplyController],
  providers: [SupplyService],
})
export class SupplyModule {}
