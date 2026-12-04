import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrdersController } from './order.controller';
import { OrdersService } from './order.service';
import { OrdersGateway } from './orders.gateway';
import { OrderOpsService } from './services/order-ops.service';
import { ZoomReminderService } from './services/zoom-reminder.service';
import { VendorRoutingService } from './vendor-routing.service';
import { OrderProgressService } from './order-progress.service';
import { DesignRequest } from '../design-requests/design-request.entity';
import { Delivery } from '../delivery/delivery.entity';
import { AdminOverviewController, ProfitReportController, VendorGroupController, VendorRoutingController } from './vendor-routing.controller';
import { AdminOverviewService } from './admin-overview.service';
import { Order } from './entities/order.entity';
import { OrderItem } from './entities/order-item.entity';
import { OrderVendorGroup } from './entities/order-vendor-group.entity';
import { OrderProfit } from './entities/order-profit.entity';
import { OrderStatusLog } from './entities/order-status-log.entity';
import { AuditTrail } from '../audit-trail/audit-trail.entity';
import { MailModule } from '../mail/mail.module';
import { NotificationModule } from '../notifications/notification.module';
import { ProfitEngineService } from './services/profit-engine.service';
import { FilesModule } from '../files/files.module';
import { PdfInspectorModule } from '../ai/pdf-inspector/pdf-inspector.module';
import { UploadModule } from '../upload/upload.module';
import { VendorsModule } from '../vendors/vendors.module';
import { DesignRequestsModule } from '../design-requests/design-requests.module';
// ProductionGateService is exported from FilesModule

@Module({
  imports: [
    TypeOrmModule.forFeature([Order, OrderItem, OrderVendorGroup, OrderProfit, OrderStatusLog, AuditTrail, DesignRequest, Delivery]),
    MailModule,
    NotificationModule,
    FilesModule,
    PdfInspectorModule,
    UploadModule,
    VendorsModule,
    DesignRequestsModule,
  ],
  controllers: [VendorGroupController, OrdersController, VendorRoutingController, ProfitReportController, AdminOverviewController],
  providers: [OrdersService, OrdersGateway, ProfitEngineService, OrderOpsService, ZoomReminderService, VendorRoutingService, OrderProgressService, AdminOverviewService],
  exports: [OrdersService, ProfitEngineService, OrderOpsService, VendorRoutingService],
})
export class OrdersModule {}
