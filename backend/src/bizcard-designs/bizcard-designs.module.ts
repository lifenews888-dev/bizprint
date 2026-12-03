import { Module } from '@nestjs/common'
import { BizcardDesignsController } from './bizcard-designs.controller'
import { BizcardDesignsService } from './bizcard-designs.service'

@Module({
  controllers: [BizcardDesignsController],
  providers: [BizcardDesignsService],
})
export class BizcardDesignsModule {}
