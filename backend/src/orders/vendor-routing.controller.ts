import { Body, Controller, Get, Param, Post, Put, UseGuards } from '@nestjs/common'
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
