import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query, Req, UseGuards } from '@nestjs/common'
import { Throttle } from '@nestjs/throttler'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AdminGuard } from '../admin/admin.guard'
import { CatalogsService } from './catalogs.service'

/**
 * /catalogs/public/:slug — нийтэлсэн каталог (нээлттэй)
 * /catalogs/*            — эзэн өөрийн каталогийг засна
 */
@Controller('catalogs')
export class CatalogsController {
  constructor(private readonly svc: CatalogsService) {}

  @Get('public/:slug') pub(@Param('slug') slug: string) { return this.svc.public(slug) }

  @Post('public/:slug/inquiries') @Throttle({ default: { limit: 5, ttl: 10 * 60 * 1000 } })
  inquire(@Param('slug') slug: string, @Body() dto: any) { return this.svc.publicInquiry(slug, dto) }

  @Get('admin/all') @UseGuards(JwtAuthGuard, AdminGuard) all() { return this.svc.adminList() }

  @Get('inquiries') @UseGuards(JwtAuthGuard) inquiries(@Req() req: any, @Query('catalog') catalog?: string) { return this.svc.inquiries(req.user.id, catalog) }
  @Patch('inquiries/:id') @UseGuards(JwtAuthGuard) inquiryStatus(@Req() req: any, @Param('id') id: string, @Body() b: { status?: string }) {
    return this.svc.setInquiryStatus(req.user.id, id, String(b?.status || ''))
  }
  @Post(':id/sheet') @UseGuards(JwtAuthGuard) sheet(@Req() req: any, @Param('id') id: string, @Body() b: { url?: string }) { return this.svc.sheetCsv(req.user.id, id, b?.url) }

  @Get() @UseGuards(JwtAuthGuard) mine(@Req() req: any) { return this.svc.mine(req.user.id) }
  @Post() @UseGuards(JwtAuthGuard) create(@Req() req: any, @Body() dto: any) { return this.svc.create(req.user.id, dto) }
  @Get(':id') @UseGuards(JwtAuthGuard) get(@Req() req: any, @Param('id') id: string) { return this.svc.get(req.user.id, id) }
  @Put(':id') @UseGuards(JwtAuthGuard) update(@Req() req: any, @Param('id') id: string, @Body() dto: any) { return this.svc.update(req.user.id, id, dto) }
  @Patch(':id/status') @UseGuards(JwtAuthGuard) status(@Req() req: any, @Param('id') id: string, @Body() b: { published?: boolean }) {
    return this.svc.setStatus(req.user.id, id, b?.published === true)
  }
  @Delete(':id') @UseGuards(JwtAuthGuard) remove(@Req() req: any, @Param('id') id: string) { return this.svc.remove(req.user.id, id) }
}
