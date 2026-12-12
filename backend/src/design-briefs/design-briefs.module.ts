import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { DesignBrief } from './design-brief.entity'
import { DesignBriefsService } from './design-briefs.service'
import { DesignBriefsController } from './design-briefs.controller'
import { NotificationModule } from '../notifications/notification.module'
import { MailModule } from '../mail/mail.module'
import { CloudinaryModule } from '../cloudinary/cloudinary.module'
import { DesignRequestsModule } from '../design-requests/design-requests.module'

@Module({
  imports: [TypeOrmModule.forFeature([DesignBrief]), NotificationModule, MailModule, CloudinaryModule, DesignRequestsModule],
  controllers: [DesignBriefsController],
  providers: [DesignBriefsService],
})
export class DesignBriefsModule {}
