import { Module } from '@nestjs/common'
import { NotificationModule } from '../notifications/notification.module'
import { CatalogsController } from './catalogs.controller'
import { CatalogsService } from './catalogs.service'

@Module({ imports: [NotificationModule], controllers: [CatalogsController], providers: [CatalogsService] })
export class CatalogsModule {}
