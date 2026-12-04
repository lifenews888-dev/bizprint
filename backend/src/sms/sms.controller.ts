import { Controller, Get, UseGuards } from '@nestjs/common'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AdminGuard } from '../admin/admin.guard'
import { SmsService } from './sms.service'

@Controller('admin/sms')
@UseGuards(JwtAuthGuard, AdminGuard)
export class SmsController {
  constructor(private readonly sms: SmsService) {}

  @Get()
  log() {
    return this.sms.log()
  }
}
