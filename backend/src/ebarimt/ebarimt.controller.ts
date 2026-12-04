import { BadRequestException, Body, Controller, Get, Param, Post, Query, Request, UseGuards } from '@nestjs/common'
import { Throttle } from '@nestjs/throttler'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AdminGuard } from '../admin/admin.guard'
import { OrdersService } from '../orders/order.service'
import { EbarimtService } from './ebarimt.service'
import { isCompanyRegNo } from './ebarimt.payload'

@Controller()
export class EbarimtController {
  constructor(private readonly svc: EbarimtService, private readonly orders: OrdersService) {}

  /** Checkout: байгууллагын регистр шалгах (нэр харуулна) */
  @Get('ebarimt/company/:regNo')
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  async company(@Param('regNo') regNo: string) {
    if (!isCompanyRegNo(regNo)) throw new BadRequestException('Байгууллагын регистр 7 оронтой тоо байна')
    try { return await this.svc.lookupCompany(regNo) } catch (e: any) { throw new BadRequestException(e?.message || 'Регистр олдсонгүй') }
  }

  /** Үйлчлүүлэгч: захиалгын и-баримт */
  @Get('ebarimt/orders/:orderId')
  @UseGuards(JwtAuthGuard)
  async forOrder(@Param('orderId') orderId: string, @Request() req: any) {
    await this.orders.getOrderForUser(orderId, req.user)
    return this.svc.forOrder(orderId)
  }

  /** Үйлчлүүлэгч: баримт илгээгдэхээс өмнө хувь хүн / байгууллага сонголтоо өөрчилнө */
  @Post('ebarimt/orders/:orderId/buyer')
  @UseGuards(JwtAuthGuard)
  async setBuyer(@Param('orderId') orderId: string, @Body() body: { type?: string; reg_no?: string; name?: string }, @Request() req: any) {
    const order: any = await this.orders.getOrderForUser(orderId, req.user)
    const current = await this.svc.forOrder(orderId)
    if (current?.status === 'sent') throw new BadRequestException('Баримт аль хэдийн гарсан — өөрчлөх бол бидэнтэй холбогдоно уу')
    const company = body?.type === 'company'
    if (company && !isCompanyRegNo(body.reg_no)) throw new BadRequestException('Байгууллагын регистр 7 оронтой тоо байна')
    const ebarimt = company ? { type: 'company', reg_no: String(body.reg_no).trim(), name: String(body.name || '').slice(0, 200) } : { type: 'person' }
    await this.orders['ordersRepo'].update(orderId, { options: { ...(order.options || {}), ebarimt } } as any)
    await this.svc.resetBuyer(orderId)
    return { ok: true, ebarimt }
  }

  // ── Админ ────────────────────────────────────────────────────────────────

  @Get('admin/ebarimt')
  @UseGuards(JwtAuthGuard, AdminGuard)
  list(@Query('status') status?: string) {
    return this.svc.adminList(status)
  }

  @Post('admin/ebarimt/:id/retry')
  @UseGuards(JwtAuthGuard, AdminGuard)
  retry(@Param('id') id: string) {
    return this.svc.retryOne(id)
  }

  /** Төлөгдсөн боловч баримтгүй (хуучин) захиалгад баримт бэлтгэх */
  @Post('admin/ebarimt/orders/:orderId/issue')
  @UseGuards(JwtAuthGuard, AdminGuard)
  issue(@Param('orderId') orderId: string) {
    return this.svc.issueForOrder(orderId)
  }
}
