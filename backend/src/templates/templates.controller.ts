import { Controller, Get, Post, Patch, Delete, Body, Param, Query, UseGuards, Request, ForbiddenException } from '@nestjs/common';
import { AdminGuard } from '../admin/admin.guard';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';
import { TemplatesService } from './templates.service';
import { AiLayoutService, LayoutInput } from './ai-layout.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('templates')
export class TemplatesController {
  constructor(
    private readonly service: TemplatesService,
    private readonly aiLayout: AiLayoutService,
  ) {}

  /** AI Auto Layout — generate design from user input */
  @Post('ai-layout')
  generateLayout(@Body() input: LayoutInput) {
    return this.aiLayout.generate(input)
  }

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  findAll(@Query() query: any, @Request() req: any) {
    const admin = ['admin', 'superadmin'].includes(req?.user?.role)
    return this.service.findAll(query, admin && (query?.all === '1' || query?.all === 'true'))
  }

  @Get('seed')
  @UseGuards(JwtAuthGuard, AdminGuard)
  seed() {
    return this.service.seed()
  }

  @Get('pending')
  @UseGuards(JwtAuthGuard, AdminGuard)
  findPending() {
    return this.service.findPending()
  }

  // Must be before :id to avoid route collision
  @Get('my/purchases')
  @UseGuards(JwtAuthGuard)
  getMyPurchases(@Request() req: any) {
    return this.service.getUserPurchases(req.user.id)
  }

  @Get('designer/:designerId')
  @UseGuards(JwtAuthGuard)
  findByDesigner(@Param('designerId') id: string) {
    return this.service.findByDesigner(id)
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id)
  }

  @Get(':id/ownership')
  @UseGuards(JwtAuthGuard)
  checkOwnership(@Param('id') id: string, @Request() req: any) {
    return this.service.checkOwnership(id, req.user.id)
  }

  @Get(':id/download')
  @UseGuards(JwtAuthGuard)
  downloadTemplate(@Param('id') id: string, @Request() req: any) {
    return this.service.downloadTemplate(id, req.user.id)
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  create(@Body() body: any, @Request() req: any) {
    if (['admin', 'superadmin'].includes(req?.user?.role)) return this.service.create(body)
    // Дизайнер илгээсэн загвар админ батлах хүртэл «хүлээгдэж буй», өөрийнх нь нэр дээр
    const { status, is_active, sales_count, use_count, ...safe } = body || {}
    return this.service.create({ ...safe, status: 'pending', designer_id: req.user.id })
  }

  @Post(':id/purchase')
  @UseGuards(JwtAuthGuard)
  purchaseTemplate(@Param('id') id: string, @Request() req: any) {
    return this.service.purchaseTemplate(id, req.user.id)
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  async update(@Param('id') id: string, @Body() body: any, @Request() req: any) {
    // Админ бүгдийг; дизайнер зөвхөн өөрийн загварын агуулгыг (төлөв, харагдах байдлыг биш)
    if (['admin', 'superadmin'].includes(req?.user?.role)) return this.service.update(id, body)
    const t: any = await this.service.findOne(id)
    if (!t || String(t.designer_id) !== String(req?.user?.id)) throw new ForbiddenException('Зөвхөн өөрийн загварыг засна')
    const { status, is_active, designer_id, sales_count, use_count, sort_order, ...safe } = body || {}
    return this.service.update(id, safe)
  }

  @Patch(':id/approve')
  @UseGuards(JwtAuthGuard, AdminGuard)
  approve(@Param('id') id: string) {
    return this.service.approve(id)
  }

  @Patch(':id/reject')
  @UseGuards(JwtAuthGuard, AdminGuard)
  reject(@Param('id') id: string) {
    return this.service.reject(id)
  }

  @Patch(':id/use')
  incrementUse(@Param('id') id: string) {
    return this.service.incrementUse(id)
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, AdminGuard)
  remove(@Param('id') id: string) {
    return this.service.remove(id)
  }
}
