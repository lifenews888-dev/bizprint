import { Module } from '@nestjs/common'
import { SiteCatalogController } from './site-catalog.controller'
import { SiteCatalogService } from './site-catalog.service'

@Module({
  controllers: [SiteCatalogController],
  providers: [SiteCatalogService],
  exports: [SiteCatalogService],
})
export class SiteCatalogModule {}
