import { Body, Controller, Delete, Get, Header, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards } from '@nestjs/common'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AdminGuard } from '../admin/admin.guard'
import { BizcardDesignsService, type DesignInput } from './bizcard-designs.service'

@Controller('bizcard-designs')
export class BizcardDesignsController {
  constructor(private readonly svc: BizcardDesignsService) {}

  /* ---------- Админ ---------- */
  @Get('admin/all')
  @UseGuards(JwtAuthGuard, AdminGuard)
  all() {
    return this.svc.list(true)
  }

  @Get('admin/:id')
  @UseGuards(JwtAuthGuard, AdminGuard)
  adminOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.svc.one(id, true)
  }

  @Post('admin')
  @UseGuards(JwtAuthGuard, AdminGuard)
  create(@Body() body: DesignInput, @Req() req: any) {
    return this.svc.create(body || {}, req.user?.email || req.user?.id || null)
  }

  @Patch('admin/:id')
  @UseGuards(JwtAuthGuard, AdminGuard)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() body: DesignInput) {
    return this.svc.update(id, body || {})
  }

  @Delete('admin/:id')
  @UseGuards(JwtAuthGuard, AdminGuard)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.svc.remove(id)
  }

  /* ---------- Нийтэд ---------- */
  @Get()
  @Header('Cache-Control', 'public, max-age=60')
  list() {
    return this.svc.list(false)
  }

  @Get(':code')
  @Header('Cache-Control', 'public, max-age=60')
  one(@Param('code') code: string) {
    return this.svc.one(code, false)
  }
}
