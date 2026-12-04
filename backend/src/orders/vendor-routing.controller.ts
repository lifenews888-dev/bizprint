import { Body, Controller, Get, Param, Patch, Post, Put, Req, UseGuards } from '@nestjs/common'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AdminGuard } from '../admin/admin.guard'
import { VendorRoutingService } from './vendor-routing.service'

/** Түнш үйлдвэрийн хуваарилалт — зөвхөн админ */
@Controller('admin/vendor-routing')
@UseGuards(JwtAuthGuard, AdminGuard)
export class VendorRoutingController {
  constructor(private readonly routing: VendorRoutingService) {}

  @Get()
  async get() {
    const [routing, vendors] = await Promise.all([this.routing.getRouting(), this.routing.listVendors()])
    return { routing, vendors }
  }

  @Put()
  save(@Body() body: unknown) {
    return this.routing.saveRouting(body)
  }

  /** Тухайн захиалгыг одоо үйлдвэрт хуваарилах (өмнө нь хуваарилагдаагүй бол) */
  @Post('orders/:orderId')
  route(@Param('orderId') orderId: string) {
    return this.routing.routeOrder(orderId)
  }

  @Get('orders/:orderId/preview')
  preview(@Param('orderId') orderId: string) {
    return this.routing.previewOrder(orderId)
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
