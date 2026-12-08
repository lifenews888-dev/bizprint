import { Body, Controller, Get, Header, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common'
import { Throttle } from '@nestjs/throttler'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AdminGuard } from '../admin/admin.guard'
import { SourcingService } from './sourcing.service'

/**
 * /sourcing          — сайт: «Захиалгаар нийлүүлнэ» бараа материал (нийтэд)
 * /sourcing/request  — харилцагчийн захиалгын хүсэлт (нийтэд)
 * /sourcing/admin/*  — админ: нийлүүлэгчтэй бүх мэдээлэл, захиалах, тохиргоо
 */
@Controller('sourcing')
export class SourcingController {
  constructor(private readonly svc: SourcingService) {}

  @Get()
  @Header('Cache-Control', 'public, max-age=60, stale-while-revalidate=300')
  list(@Query('q') q?: string, @Query('section') section?: string) {
    return this.svc.publicItems(q, section)
  }

  @Post('request')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  request(@Body() dto: any) {
    return this.svc.createOrder(dto, { source: 'customer' })
  }

  @Get('admin/items') @UseGuards(JwtAuthGuard, AdminGuard)
  items(@Query('q') q?: string, @Query('section') section?: string) { return this.svc.adminItems(q, section) }

  @Patch('admin/items/:id') @UseGuards(JwtAuthGuard, AdminGuard)
  update(@Param('id') id: string, @Body() dto: any) { return this.svc.updateItem(id, dto || {}) }

  @Get('admin/settings') @UseGuards(JwtAuthGuard, AdminGuard)
  settings() { return this.svc.settings() }

  @Patch('admin/settings') @UseGuards(JwtAuthGuard, AdminGuard)
  saveSettings(@Body() dto: any) { return this.svc.saveSettings(dto || {}) }

  @Get('admin/orders') @UseGuards(JwtAuthGuard, AdminGuard)
  orders(@Query('status') status?: string) { return this.svc.orders(status) }

  @Post('admin/orders') @UseGuards(JwtAuthGuard, AdminGuard)
  order(@Req() req: any, @Body() dto: any) { return this.svc.createOrder(dto, { source: 'admin', userId: req.user?.id }) }

  @Patch('admin/orders/:id') @UseGuards(JwtAuthGuard, AdminGuard)
  move(@Param('id') id: string, @Body() b: { status: string }) { return this.svc.moveOrder(id, b?.status) }
}
