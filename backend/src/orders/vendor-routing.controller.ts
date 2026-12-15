import { Body, Controller, Get, Param, Patch, Post, Put, Query, Req, UseGuards } from '@nestjs/common'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AdminGuard } from '../admin/admin.guard'
import { OpsGuard } from '../auth/ops-roles'
import { VendorRoutingService } from './vendor-routing.service'
import { OrderProgressService } from './order-progress.service'
import { AdminOverviewService } from './admin-overview.service'

/** Түнш үйлдвэрийн хуваарилалт — дүрмийн тохиргоо зөвхөн админ; захиалгыг хуваарилах, үнэ оруулахыг менежер ч хийнэ */
@Controller('admin/vendor-routing')
@UseGuards(JwtAuthGuard)
export class VendorRoutingController {
  constructor(private readonly routing: VendorRoutingService) {}

  @Get()
  @UseGuards(JwtAuthGuard, AdminGuard)
  async get() {
    const [routing, vendors] = await Promise.all([this.routing.getRouting(), this.routing.listVendors()])
    return { routing, vendors }
  }

  @Put()
  @UseGuards(JwtAuthGuard, AdminGuard)
  save(@Body() body: unknown) {
    return this.routing.saveRouting(body)
  }

  /** Тухайн захиалгыг одоо үйлдвэрт хуваарилах (өмнө нь хуваарилагдаагүй бол) */
  @Post('orders/:orderId')
  @UseGuards(OpsGuard)
  route(@Param('orderId') orderId: string) {
    return this.routing.routeOrder(orderId)
  }

  /** Үйлдвэрийн хэсгийн бодит үнэ (үйлдвэрийн үнийн саналаар) */
  @Patch('groups/:groupId/cost')
  @UseGuards(OpsGuard)
  setCost(@Param('groupId') groupId: string, @Body() body: { amount?: number }) {
    return this.routing.setGroupCost(groupId, Number(body?.amount))
  }

  @Get('orders/:orderId/preview')
  @UseGuards(OpsGuard)
  preview(@Param('orderId') orderId: string) {
    return this.routing.previewOrder(orderId)
  }
}

/** Ашгийн тайлан — зөвхөн админ. ?month=2026-12 (анхдагч: энэ сар) */
@Controller('admin/profit')
@UseGuards(JwtAuthGuard, AdminGuard)
export class ProfitReportController {
  constructor(private readonly progress: OrderProgressService) {}

  @Get()
  report(@Query('month') month?: string) {
    const m = /^(\d{4})-(\d{2})$/.exec(String(month || ''))
    const now = new Date()
    const y = m ? Number(m[1]) : now.getFullYear()
    const mo = m ? Number(m[2]) - 1 : now.getMonth()
    // Улаанбаатарын цагаар сарын эхнээс (UTC+8)
    const from = new Date(Date.UTC(y, mo, 1, -8))
    const to = new Date(Date.UTC(y, mo + 1, 1, -8))
    return this.progress.profitReport(from, to)
  }
}

/** Админы өдрийн тойм: гацсан алхмууд, өнөөдрийн захиалга */
@Controller('admin/overview')
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminOverviewController {
  constructor(private readonly svc: AdminOverviewService) {}

  @Get()
  get() {
    return this.svc.overview()
  }
}

/** Үйлдвэр өөрийн ажлын төлвийг шинэчилнэ */
@Controller('orders/vendor/groups')
@UseGuards(JwtAuthGuard)
export class VendorGroupController {
  constructor(private readonly routing: VendorRoutingService) {}

  @Patch(':groupId/status')
  setStatus(@Param('groupId') groupId: string, @Body() body: { status?: string }, @Req() req: any) {
    return this.routing.setGroupStatus(req.user?.id || req.user?.sub, groupId, String(body?.status || ''))
  }
}
