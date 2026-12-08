import { Module } from '@nestjs/common';
import { EbarimtModule } from './ebarimt/ebarimt.module';
import { SmsModule } from './sms/sms.module';
import { shouldSynchronizeSchema } from './config/db-sync';
import { ChatModule } from './chat/chat.module';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerModule } from '@nestjs/throttler';
import { ScheduleModule } from '@nestjs/schedule';
import { EventsModule } from './events/events.module';
import { PrinityModule } from './prinity/prinity.module';
import { SyncModule } from './sync/sync.module';

import { AuthModule } from './auth/auth.module';
import { VendorsModule } from './vendors/vendors.module';
import { CommissionModule } from './commission/commission.module';
import { CategoriesModule } from './categories/categories.module';
import { WalletModule } from './wallet/wallet.module';
import { ReferralModule } from './referral/referral.module';
import { SalesModule } from './sales/sales.module';
import { CampaignsModule } from './campaigns/campaigns.module';
import { MigrationsRunnerModule } from './migrations-runner/migrations-runner.module';

import { ProductsModule } from './products/products.module';
import { ProductAttributesModule } from './product-attributes/product-attributes.module';
import { VariantsModule } from './variants/variants.module';
import { ProductVariantsModule } from './product-variants/product-variants.module';
import { MachinesModule } from './machines/machines.module';
import { PdfInspectorModule } from './ai/pdf-inspector/pdf-inspector.module';
import { SheetOptimizerModule } from './ai/sheet-optimizer/sheet-optimizer.module';
import { GangRunModule } from './ai/gang-run/gang-run.module';
import { MachineSelectorModule } from './ai/machine-selector/machine-selector.module';
import { PrintCostModule } from './ai/print-cost/print-cost.module';
import { ImpositionModule } from './ai/imposition/imposition.module';
import { PrintSizeModule } from './ai/print-size/print-size.module';
import { OrdersModule } from './orders/order.module';
import { CartModule } from './cart/cart.module';
import { PaymentModule } from './payment/payment.module';
import { ProductionModule } from './production/production.module';
import { VendorDashboardModule } from './vendor-dashboard/vendor-dashboard.module';
import { CustomerDashboardModule } from './customer-dashboard/customer-dashboard.module';
import { AdminModule } from './admin/admin.module';
import { UploadModule } from './upload/upload.module';
import { QuoteEngineModule } from './quote-engine/quote-engine.module';
import { FactoriesModule } from './factories/factories.module';
import { ProductionJobsModule } from './production-jobs/production-jobs.module';
import { MailModule } from './mail/mail.module';
import { SettingsModule } from './settings/settings.module';
import { PaperTypesModule } from './paper-types/paper-types.module';
import { DesignRequestsModule } from './design-requests/design-requests.module';
import { DesignBriefsModule } from './design-briefs/design-briefs.module';
import { DeliveryModule } from './delivery/delivery.module';
import { TemplatesModule } from './templates/templates.module';
import { QuoteModule } from './quote/quote.module';
import { BannersModule } from './banners/banners.module';
import { PagesModule } from './pages/pages.module';
import { PostsModule } from './posts/posts.module';
import { MenusModule } from './menus/menus.module';
import { FilesModule } from './files/files.module';
import { AuditTrailModule } from './audit-trail/audit-trail.module';
// REMOVED: PricingCatalog — duplicate of pricing-rules catalog
// import { PricingCatalogController } from './pricing-catalog/pricing-catalog.controller'
// import { PricingCatalogService } from './pricing-catalog/pricing-catalog.service'
import { NotificationModule } from './notifications/notification.module';
import { PricingConfigModule } from './pricing-config/pricing-config.module';
import { ProductsMasterModule } from './products-master/products-master.module';
// REMOVED: PricingEngine — duplicate of quote/pricing.service (uses wrong 45% margin)
// import { PricingEngineModule } from './pricing-engine/pricing-engine.module'
import { CustomerCareModule } from './customer-care/customer-care.module';
import { CmsModule } from './cms/cms.module';
import { MarketingModule } from './marketing/marketing.module';
import { SmartQuoteModule } from './ai/smart-quote/smart-quote.module';
import { AiQuoteModule } from './ai/ai-quote.module';
import { ShippingModule } from './shipping/shipping.module';
import { ReportsModule } from './reports/reports.module';
import { CapacityModule } from './capacity/capacity.module';
import { ErrorLogModule } from './error-log/error-log.module';
import { CreatorModule } from './creator/creator.module';
import { DigitalCardModule } from './digital-card/digital-card.module';
import { SiteCatalogModule } from './site-catalog/site-catalog.module';
import { BizcardDesignsModule } from './bizcard-designs/bizcard-designs.module';
import { BusinessCardsModule } from './business-cards/business-cards.module';
import { InvitationModule } from './invitation/invitation.module';
import { ProductQrModule } from './product-qr/product-qr.module';
import { SubscriptionModule } from './subscription/subscription.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { SystemModule } from './system/system.module';
import { LoyaltyModule } from './loyalty/loyalty.module';
import { ZoomModule } from './zoom/zoom.module';
import { MegaMenuModule } from './mega-menu/mega-menu.module';
import { GalleryModule } from './gallery/gallery.module';
import { AgentModule } from './ai/agent/agent.module';
import { MaterialsModule } from './materials/materials.module';
import { QaModule } from './qa/qa.module';
import { WarehouseModule } from './warehouse/warehouse.module';
import { B2BModule } from './b2b/b2b.module';
import { SupplyModule } from './supply/supply.module';
import { SourcingModule } from './sourcing/sourcing.module';
import { CatalogsModule } from './catalogs/catalogs.module';
import { WhitelabelModule } from './whitelabel/whitelabel.module';
import { ProofingModule } from './proofing/proofing.module';
import { PrepressModule } from './ai/prepress/prepress.module';
import { PrintInquiryModule } from './print-inquiry/print-inquiry.module';
import { FlowOrdersModule } from './flow-orders/flow-orders.module';
import { ChannelOrdersModule } from './channel-orders/channel-orders.module';
import { GeoRoutingModule } from './geo-routing/geo-routing.module';
import { ExcelProductsModule } from './excel-products/excel-products.module';
import { ReviewsModule } from './reviews/reviews.module';
import { CloudinaryModule } from './cloudinary/cloudinary.module';
import { PrintNetworkModule } from './print-network/print-network.module';

@Module({
  imports: [
    EventsModule, // ← Global EventBus (must be first)
    PrinityModule, // bizprint.mn захиалга → Prinity (PRINITY_ORDER_URL заагаагүй бол унтраалттай)
    SyncModule, // ← WebSocket /sync gateway
    ChatModule,
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    TypeOrmModule.forRoot(
      process.env.DATABASE_URL
        ? {
            type: 'postgres',
            url: process.env.DATABASE_URL,
            autoLoadEntities: true,
            synchronize: shouldSynchronizeSchema(),
            ssl:
              process.env.DATABASE_SSL === 'true'
                ? { rejectUnauthorized: true }
                : false,
            logging: false,
          }
        : {
            type: 'postgres',
            host: process.env.DB_HOST || 'localhost',
            port: Number(process.env.DB_PORT) || 5432,
            username:
              process.env.DB_USERNAME || process.env.DB_USER || 'postgres',
            password:
              process.env.DB_PASSWORD || process.env.DB_PASS || 'postgres',
            database:
              process.env.DB_DATABASE || process.env.DB_NAME || 'bizprint',
            autoLoadEntities: true,
            synchronize: shouldSynchronizeSchema(),
            dropSchema: false,
            logging: false,
          },
    ),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }]),
    MigrationsRunnerModule, // ← runs pending SQL migrations on boot
    AuthModule,
    VendorsModule,
    CommissionModule,
    CategoriesModule,
    WalletModule,
    ReferralModule,
    SalesModule,
    CampaignsModule,
    ProductsModule,
    ProductAttributesModule,
    VariantsModule,
    ProductVariantsModule,
    MachinesModule,
    PdfInspectorModule,
    SheetOptimizerModule,
    GangRunModule,
    MachineSelectorModule,
    PrintCostModule,
    ImpositionModule,
    PaymentModule,
    EbarimtModule,
    SmsModule,
    PrintSizeModule,
    OrdersModule,
    CartModule,
    ProductionModule,
    VendorDashboardModule,
    CustomerDashboardModule,
    AdminModule,
    UploadModule,
    QuoteEngineModule,
    FactoriesModule,
    ProductionJobsModule,
    MailModule,
    SettingsModule,
    PaperTypesModule,
    DesignRequestsModule,
    DesignBriefsModule,
    DeliveryModule,
    TemplatesModule,
    QuoteModule,
    BannersModule,
    PagesModule,
    PostsModule,
    MenusModule,
    FilesModule,
    AuditTrailModule,
    NotificationModule,
    PricingConfigModule,
    ProductsMasterModule,
    // PricingEngineModule, // REMOVED — duplicate pricing, wrong 45% margin
    CustomerCareModule,
    CmsModule,
    MarketingModule,
    SmartQuoteModule,
    AiQuoteModule,
    ShippingModule,
    ReportsModule,
    CapacityModule,
    ErrorLogModule,
    CreatorModule,
    DigitalCardModule,
    BizcardDesignsModule, // нэрийн хуудасны засагддаг загвар
    SiteCatalogModule, // админ дээр засдаг сайтын каталог (нэг эх сурвалж)
    BusinessCardsModule,
    InvitationModule,
    ProductQrModule,
    SubscriptionModule,
    AnalyticsModule,
    SystemModule,
    LoyaltyModule,
    ZoomModule,
    MegaMenuModule,
    GalleryModule,
    AgentModule,
    MaterialsModule,
    GeoRoutingModule,
    PrintInquiryModule,
    FlowOrdersModule,
    ChannelOrdersModule,
    QaModule,
    WarehouseModule,
    B2BModule,
    SupplyModule,
    SourcingModule,
    CatalogsModule,
    WhitelabelModule,
    ProofingModule,
    PrepressModule,
    ExcelProductsModule,
    ReviewsModule,
    CloudinaryModule,
    PrintNetworkModule,
  ],
  controllers: [], // PricingCatalogController removed — duplicate
  providers: [], // PricingCatalogService removed — duplicate
})
export class AppModule {}
