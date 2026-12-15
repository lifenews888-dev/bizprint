import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AdminGuard } from '../admin/admin.guard'
import { SupplyService } from './supply.service'

/**
 * /supply/me/*    — нийлүүлэгч / түрээслүүлэгч түнш (өөрийн бүртгэл л)
 * /supply/admin/* — админ: түнш идэвхжүүлэх, каталогоос захиалах, төлөх
 */
@Controller('supply')
@UseGuards(JwtAuthGuard)
export class SupplyController {
  constructor(private readonly svc: SupplyService) {}

  @Post('apply') apply(@Req() req: any, @Body() dto: any) { return this.svc.apply(req.user.id, dto) }
  @Get('me') me(@Req() req: any) { return this.svc.me(req.user.id) }
  @Get('me/items') items(@Req() req: any) { return this.svc.myItems(req.user.id) }
  @Post('me/items') addItem(@Req() req: any, @Body() dto: any) { return this.svc.saveItem(req.user.id, dto) }
  @Patch('me/items/:id') editItem(@Req() req: any, @Param('id') id: string, @Body() dto: any) { return this.svc.saveItem(req.user.id, dto, id) }
  @Get('me/requests') myRequests(@Req() req: any) { return this.svc.myRequests(req.user.id) }
  @Patch('me/requests/:id') move(@Req() req: any, @Param('id') id: string, @Body() b: { status: string; note?: string }) {
    return this.svc.partnerMove(req.user.id, id, b?.status, b?.note)
  }

  @Get('admin/overview') @UseGuards(JwtAuthGuard, AdminGuard) overview() { return this.svc.adminOverview() }
  @Patch('admin/partners/:id') @UseGuards(JwtAuthGuard, AdminGuard) updatePartner(@Param('id') id: string, @Body() dto: any) { return this.svc.adminUpdatePartner(id, dto) }
  @Get('admin/catalog') @UseGuards(JwtAuthGuard, AdminGuard) catalog(@Query('kind') kind?: string, @Query('category') category?: string, @Query('q') q?: string) {
    return this.svc.catalog(kind, category, q)
  }
  @Get('admin/requests') @UseGuards(JwtAuthGuard, AdminGuard) requests(@Query('status') status?: string) { return this.svc.requests(status) }
  @Post('admin/requests') @UseGuards(JwtAuthGuard, AdminGuard) create(@Req() req: any, @Body() dto: any) { return this.svc.createRequest(req.user.id, dto) }
  @Patch('admin/requests/:id') @UseGuards(JwtAuthGuard, AdminGuard) adminMove(@Param('id') id: string, @Body() b: { status: string }) { return this.svc.adminMove(id, b?.status) }
}
