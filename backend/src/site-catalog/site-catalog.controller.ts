import { Body, Controller, Get, Header, Param, ParseIntPipe, Post, Put, Req, UseGuards } from '@nestjs/common'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AdminGuard } from '../admin/admin.guard'
import { SiteCatalogService } from './site-catalog.service'

/** Сайтын каталог: нийтэд унших, админд засах / түүх / сэргээх */
@Controller('site-catalog')
export class SiteCatalogController {
  constructor(private readonly svc: SiteCatalogService) {}

  /** Сайт (Next.js) уншина. Админ хараахан хадгалаагүй бол data: null → сайт өөрийн catalog.json-оор ажиллана */
  @Get()
  @Header('Cache-Control', 'public, max-age=30, stale-while-revalidate=120')
  async current() {
    const row = await this.svc.latest()
    return row ? { id: row.id, version: row.version, updated_at: row.created_at, data: row.data } : { data: null }
  }

  @Get('admin/history')
  @UseGuards(JwtAuthGuard, AdminGuard)
  history() {
    return this.svc.history()
  }

  @Get('admin/:id')
  @UseGuards(JwtAuthGuard, AdminGuard)
  one(@Param('id', ParseIntPipe) id: number) {
    return this.svc.get(id)
  }

  @Put()
  @UseGuards(JwtAuthGuard, AdminGuard)
  save(@Body() body: { data: unknown; note?: string }, @Req() req: any) {
    return this.svc.save(body?.data, body?.note || null, req.user?.email || req.user?.id || null)
  }

  @Post('admin/:id/restore')
  @UseGuards(JwtAuthGuard, AdminGuard)
  restore(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.svc.restore(id, req.user?.email || req.user?.id || null)
  }
}
