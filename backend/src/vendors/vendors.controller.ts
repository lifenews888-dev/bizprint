import { Controller, Post, Body, Get, Param, Patch, Query, UseGuards, Request, UseInterceptors, UploadedFile } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { VendorsService } from './vendors.service';
import { AssignmentEngineService } from './services/assignment-engine.service';
import { VendorTierService } from './services/vendor-tier.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Throttle } from '@nestjs/throttler';
import { CloudinaryService } from '../cloudinary/cloudinary.service';

@Controller('vendors')
export class VendorsController {
  constructor(
    private readonly vendorsService: VendorsService,
    private readonly assignmentEngine: AssignmentEngineService,
    private readonly vendorTier: VendorTierService,
    private readonly cloudinary: CloudinaryService,
  ) {}

  // ─── Vendor self-service (current user's vendor profile) ───
  @Get('my')
  @UseGuards(JwtAuthGuard)
  getMyVendor(@Request() req: any) {
    return this.vendorsService.findByUserId(req.user.id);
  }

  @Patch('my')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('logo', { storage: memoryStorage(), limits: { fileSize: 2 * 1024 * 1024 } }))
  async updateMyVendor(
    @Request() req: any,
    @Body() body: any,
    @UploadedFile() logo?: Express.Multer.File,
  ) {
    let logoUrl: string | undefined;
    if (logo?.buffer) {
      try {
        const uploaded = await this.cloudinary.uploadImage(logo.buffer, 'bizprint/vendor-logos');
        logoUrl = uploaded.url;
      } catch (e) {
        // Silently fall through — profile update still succeeds without logo
      }
    }
    return this.vendorsService.updateByUserId(req.user.id, body, logoUrl);
  }

  /** Нийтэд: үйлдвэрлэгч болох хүсэлт (/partner/producer) */
  @Post('apply')
  @Throttle({ default: { limit: 5, ttl: 3600000 } })
  apply(@Body() body: any) {
    return this.vendorsService.apply(body);
  }

  /** Админ: үйлдвэрлэгчийн хүсэлтүүд */
  @Get('applications')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'superadmin')
  applications() {
    return this.vendorsService.applications();
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'superadmin')
  create(@Body() body: any) {
    return this.vendorsService.create(body);
  }

  @Get()
  findAll() {
    return this.vendorsService.findAll();
  }

  // Public: lookup by slug for vendor store page
  @Get('slug/:slug')
  findBySlug(@Param('slug') slug: string) {
    return this.vendorsService.findBySlug(slug);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.vendorsService.findOne(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'superadmin')
  update(@Param('id') id: string, @Body() body: any) {
    return this.vendorsService.update(id, body);
  }

  // ─── Assignment Engine ───

  /** Бүтээгдэхүүнд тохирох vendor жагсаалт + оноо */
  @Get('assign/candidates/:productId')
  @UseGuards(JwtAuthGuard)
  getCandidates(
    @Param('productId') productId: string,
    @Query('quantity') quantity: string,
  ) {
    return this.assignmentEngine.getCandidates(productId, Number(quantity) || 1);
  }

  /** Автомат vendor assign */
  @Post('assign/auto')
  @UseGuards(JwtAuthGuard)
  autoAssign(@Body() body: { product_id: string; quantity?: number }) {
    return this.assignmentEngine.assignVendor(body.product_id, body.quantity || 1);
  }

  /** Manual vendor assign (admin override) */
  @Post('assign/manual')
  @UseGuards(JwtAuthGuard)
  manualAssign(@Body() body: { product_id: string; vendor_id: string }) {
    return this.assignmentEngine.manualAssign(body.product_id, body.vendor_id);
  }

  // ─── Vendor Tier & Metrics ───

  /** Нэг vendor-ийн tier шинэчлэх */
  @Post(':id/refresh-tier')
  @UseGuards(JwtAuthGuard)
  refreshTier(@Param('id') id: string) {
    return this.vendorTier.updateVendorTier(id);
  }

  /** Бүх vendor-ийн tier шинэчлэх (cron / admin) */
  @Post('tiers/refresh-all')
  @UseGuards(JwtAuthGuard)
  refreshAllTiers() {
    return this.vendorTier.updateAllTiers();
  }

  /** Daily capacity reset */
  @Post('capacity/reset-daily')
  @UseGuards(JwtAuthGuard)
  resetDailyCapacity() {
    return this.vendorTier.resetDailyCapacity();
  }

  // ─── Product-Vendor Pricing ───

  /** Бүтээгдэхүүн-vendor холбоос CRUD */
  @Get(':vendorId/products')
  @UseGuards(JwtAuthGuard)
  getVendorProducts(@Param('vendorId') vendorId: string) {
    return this.vendorsService.getVendorProducts(vendorId);
  }

  @Post(':vendorId/products')
  @UseGuards(JwtAuthGuard)
  addVendorProduct(@Param('vendorId') vendorId: string, @Body() body: any) {
    return this.vendorsService.addVendorProduct(vendorId, body);
  }

  @Patch(':vendorId/products/:productId')
  @UseGuards(JwtAuthGuard)
  updateVendorProduct(
    @Param('vendorId') vendorId: string,
    @Param('productId') productId: string,
    @Body() body: any,
  ) {
    return this.vendorsService.updateVendorProduct(vendorId, productId, body);
  }

  /** Bulk save vendor product capabilities */
  @Post(':vendorId/products/bulk')
  @UseGuards(JwtAuthGuard)
  saveVendorProducts(@Param('vendorId') vendorId: string, @Body() body: { products: any[] }) {
    return this.vendorsService.saveVendorProducts(vendorId, body.products || []);
  }
}