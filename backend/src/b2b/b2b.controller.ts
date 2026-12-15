import {
  Controller, Get, Post, Put, Patch, Delete, Body, Param, Query, UseGuards, Req, ForbiddenException,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminGuard } from '../admin/admin.guard';
import { B2BService } from './b2b.service';
import { B2BAccountService } from './b2b-account.service';

const isAdmin = (req: any) => ['admin', 'superadmin'].includes(req?.user?.role);

/**
 * Байгууллагын (B2B) данс.
 *   /b2b/apply, /b2b/me/*  — нэвтэрсэн хэрэглэгч (өөрийн байгууллага л)
 *   /b2b/admin/*, /b2b/companies* — зөвхөн админ
 * Өмнө нь гишүүн нэмэх, батлах, компанийн мэдээлэл нээлттэй байсныг хаасан.
 */
@ApiTags('B2B')
@ApiBearerAuth()
@Controller('b2b')
@UseGuards(JwtAuthGuard)
export class B2BController {
  constructor(private readonly svc: B2BService, private readonly acct: B2BAccountService) {}

  // ── Хэрэглэгч ─────────────────────────────────────────────
  /** Өргөдөл: өргөдөл гаргагч байгууллагын эзэн болно, админ нөхцөл тохируулж идэвхжүүлнэ */
  @Post('apply')
  apply(@Req() req: any, @Body() dto: any) {
    return this.acct.apply(req.user.id, dto);
  }

  @Get('me/account')
  myAccount(@Req() req: any) {
    return this.acct.account(req.user.id);
  }

  @Get('me/orders')
  myOrders(@Req() req: any, @Query('month') month?: string) {
    return this.acct.myOrders(req.user.id, month);
  }

  @Get('me/approvals')
  myApprovals(@Req() req: any) {
    return this.acct.pendingApprovals(req.user.id);
  }

  @Post('me/approvals/:id/approve')
  approve(@Req() req: any, @Param('id') id: string, @Body() b: { note?: string }) {
    return this.acct.decide(req.user.id, id, true, b?.note);
  }

  @Post('me/approvals/:id/reject')
  reject(@Req() req: any, @Param('id') id: string, @Body() b: { note?: string }) {
    return this.acct.decide(req.user.id, id, false, b?.note);
  }

  @Get('me/members')
  members(@Req() req: any) {
    return this.acct.listMembers(req.user.id);
  }

  @Post('me/members')
  addMember(@Req() req: any, @Body() dto: any) {
    return this.acct.addMember(req.user.id, dto);
  }

  @Patch('me/members/:id')
  updateMember(@Req() req: any, @Param('id') id: string, @Body() dto: any) {
    return this.acct.updateMember(req.user.id, id, dto);
  }

  @Delete('me/members/:id')
  removeMember(@Req() req: any, @Param('id') id: string) {
    return this.acct.removeMember(req.user.id, id);
  }

  // Хуучин клиентүүдэд
  @Get('my-company')
  getMyCompany(@Req() req: any) {
    return this.svc.getCompanyOfUser(req.user.id);
  }

  @Get('my-membership')
  getMyMembership(@Req() req: any) {
    return this.svc.getMemberByUser(req.user.id);
  }

  // ── Админ ─────────────────────────────────────────────────
  @Get('admin/overview')
  @UseGuards(JwtAuthGuard, AdminGuard)
  adminOverview(@Query('month') month?: string) {
    return this.acct.adminOverview(month);
  }

  @Get('admin/companies/:id/statement')
  @UseGuards(JwtAuthGuard, AdminGuard)
  statement(@Param('id') id: string, @Query('month') month?: string) {
    return this.acct.statement(id, month);
  }

  @Post('admin/companies/:id/settle')
  @UseGuards(JwtAuthGuard, AdminGuard)
  settle(@Req() req: any, @Param('id') id: string, @Body() b: { month: string; ref?: string }) {
    return this.acct.settle(id, b?.month, req.user.id, b?.ref);
  }

  @Patch('admin/companies/:id')
  @UseGuards(JwtAuthGuard, AdminGuard)
  adminUpdate(@Param('id') id: string, @Body() dto: any) {
    return this.acct.adminUpdate(id, dto);
  }

  @Get('admin/companies/:id/members')
  @UseGuards(JwtAuthGuard, AdminGuard)
  adminMembers(@Param('id') id: string) {
    return this.acct.adminMembers(id);
  }

  @Post('admin/companies/:id/members')
  @UseGuards(JwtAuthGuard, AdminGuard)
  adminAddMember(@Param('id') id: string, @Body() b: { contact: string; role?: string }) {
    return this.acct.adminAddMember(id, b?.contact, b?.role);
  }

  @Post('companies')
  @UseGuards(JwtAuthGuard, AdminGuard)
  async createCompany(@Body() dto: any) {
    const c = await this.svc.createCompany({ name: String(dto?.name || '').slice(0, 200), status: 'active' } as any);
    await this.acct.adminUpdate(c.id, dto);
    return this.svc.getCompany(c.id);
  }

  @Get('companies')
  @UseGuards(JwtAuthGuard, AdminGuard)
  listCompanies() {
    return this.svc.listCompanies();
  }

  @Get('companies/:id')
  async getCompany(@Req() req: any, @Param('id') id: string) {
    if (!isAdmin(req)) {
      const m = await this.svc.getMemberByUser(req.user.id);
      if (m?.companyId !== id) throw new ForbiddenException('Хандах эрхгүй');
    }
    return this.svc.getCompany(id);
  }

  @Put('companies/:id')
  @UseGuards(JwtAuthGuard, AdminGuard)
  updateCompany(@Param('id') id: string, @Body() dto: any) {
    return this.acct.adminUpdate(id, dto);
  }

  @Post('companies/:id/pricing')
  @UseGuards(JwtAuthGuard, AdminGuard)
  setCustomPricing(@Param('id') id: string, @Body() pricing: Record<string, number>) {
    return this.svc.setCustomPricing(id, pricing);
  }
}
