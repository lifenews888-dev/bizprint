import {
  Controller, Get, Post, Patch, Delete,
  Body, Param, UseGuards, Request, ForbiddenException, NotFoundException,
} from '@nestjs/common'
import { DesignRequestsService } from './design-requests.service'
import { DesignJobsService } from './design-jobs.service'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'

const STAFF = ['admin', 'superadmin', 'designer', 'sales', 'staff', 'creator']
const isStaff = (u: any) => STAFF.includes(u?.role)
/** SECURITY: бусдын дизайны хүсэлтийг зөвхөн ажилтан (админ, дизайнер, борлуулалт) харна */
function assertStaff(u: any) {
  if (!isStaff(u)) throw new ForbiddenException('Хандах эрхгүй')
}
function assertSelfOrStaff(u: any, id: string) {
  if (!isStaff(u) && u?.id !== id) throw new ForbiddenException('Зөвхөн өөрийн мэдээллийг харна')
}
const isAdmin = (u: any) => ['admin', 'superadmin'].includes(u?.role)
const isOffice = (u: any) => ['admin', 'superadmin', 'sales', 'staff'].includes(u?.role)
function assertAdmin(u: any) {
  if (!isAdmin(u)) throw new ForbiddenException('Зөвхөн админ')
}

@Controller('design-requests')
export class DesignRequestsController {
  constructor(private svc: DesignRequestsService, private jobs: DesignJobsService) {}

  /**
   * SECURITY: хүсэлт бүрийг хэн хийж болохыг шалгана.
   *   customer — захиалсан үйлчлүүлэгч (батлах, засвар хүсэх, Zoom хүсэх)
   *   designer — оноогдсон дизайнер (хувилбар оруулах, хянуулахаар илгээх, Zoom үүсгэх)
   *   party    — үйлчлүүлэгч, оноогдсон дизайнер эсвэл оффисын ажилтан (харах, сэтгэгдэл)
   * Админ бүгдийг хийнэ.
   */
  private async guard(id: string, u: any, who: 'customer' | 'designer' | 'party') {
    const dr: any = await this.svc.findOne(id)
    if (!dr) throw new NotFoundException('Олдсонгүй')
    if (isAdmin(u)) return dr
    const customer = !!dr.customer_id && dr.customer_id === u?.id
    const designer = !!dr.designer_id && dr.designer_id === u?.id
    const ok = who === 'customer' ? customer : who === 'designer' ? designer : customer || designer || isOffice(u)
    if (!ok) throw new ForbiddenException('Хандах эрхгүй')
    return dr
  }

  // ── List queries ─────────────────────────────────────────────────────────────

  @Get()
  @UseGuards(JwtAuthGuard)
  findAll(@Request() req: any) { assertStaff(req.user); return this.svc.findAll() }

  @Get('stats')
  @UseGuards(JwtAuthGuard)
  getStats(@Request() req: any) { assertStaff(req.user); return this.svc.getStats() }

  @Get('pending')
  @UseGuards(JwtAuthGuard)
  findPending(@Request() req: any) { assertStaff(req.user); return this.svc.findPending() }

  /** Нэвтэрсэн хэрэглэгчийн өөрийн дизайны хүсэлтүүд */
  @Get('my')
  @UseGuards(JwtAuthGuard)
  findMine(@Request() req: any) { return this.svc.findByCustomer(req.user.id) }

  @Get('designer/:id')
  @UseGuards(JwtAuthGuard)
  findByDesigner(@Param('id') id: string, @Request() req: any) { assertSelfOrStaff(req.user, id); return this.svc.findByDesigner(id) }

  @Get('customer/:id')
  @UseGuards(JwtAuthGuard)
  findByCustomer(@Param('id') id: string, @Request() req: any) { assertSelfOrStaff(req.user, id); return this.svc.findByCustomer(id) }

  @Get('order/:id')
  @UseGuards(JwtAuthGuard)
  async findByOrder(@Param('id') id: string, @Request() req: any) {
    const rows: any[] = await this.svc.findByOrder(id)
    if (isStaff(req.user)) return rows
    return rows.filter((d) => d.customer_id && d.customer_id === req.user?.id)
  }

  // ── Дизайнерын самбар: чөлөөт ажил + өөрийн ажил ────────────────────────────

  @Get('board/me')
  @UseGuards(JwtAuthGuard)
  board(@Request() req: any) {
    if (!['designer', 'admin', 'superadmin'].includes(req.user?.role)) throw new ForbiddenException('Зөвхөн дизайнер')
    return this.jobs.board(req.user.id)
  }

  /** Дизайнер чөлөөт ажлыг өөртөө авна */
  @Patch(':id/claim')
  @UseGuards(JwtAuthGuard)
  claim(@Param('id') id: string, @Request() req: any) { return this.jobs.claim(id, req.user) }

  // ── Single item (full detail with versions, comments, zoom) ──────────────────

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  async findOne(@Param('id') id: string, @Request() req: any) {
    await this.guard(id, req.user, 'party')
    return this.svc.getFullDetail(id)
  }

  // ── Create ────────────────────────────────────────────────────────────────────

  @Post()
  @UseGuards(JwtAuthGuard)
  create(@Body() body: any, @Request() req: any) {
    // Зөвхөн тайлбар талбарууд; төлөв, хөлс, дизайнерыг хэрэглэгч тогтоохгүй
    const pick = (k: string) => (body?.[k] != null ? String(body[k]).slice(0, 5000) : undefined)
    return this.svc.create({
      order_id: pick('order_id'), product_name: pick('product_name'), requirements: pick('requirements'), notes: pick('notes'),
      customer_name: pick('customer_name'), customer_email: pick('customer_email'), customer_phone: pick('customer_phone'),
      customer_id: isOffice(req.user) && body?.customer_id ? String(body.customer_id) : req.user?.id,
    } as any)
  }

  // ── Designer: assign ──────────────────────────────────────────────────────────

  @Patch(':id/assign')
  @UseGuards(JwtAuthGuard)
  assign(@Param('id') id: string, @Body() body: any, @Request() req: any) {
    // Дизайнер өөрөө авах бол /claim; бусдад оноох нь админы эрх
    assertAdmin(req.user)
    return this.svc.assign(id, body.designer_id, body.designer_name, body.designer_phone, body.designer_zoom)
  }

  // ── Designer: upload new version ──────────────────────────────────────────────
  // POST /design-requests/:id/versions

  @Post(':id/versions')
  @UseGuards(JwtAuthGuard)
  async submitVersion(@Param('id') id: string, @Body() body: any, @Request() req: any) {
    await this.guard(id, req.user, 'designer')
    return this.svc.submitVersion(
      id,
      body.file_url,
      body.preview_url,
      req.user?.id,
      req.user?.full_name || req.user?.name || 'Дизайнер',
      body.version_note,
      body.issues,
    )
  }

  // ── Designer: submit for customer review ──────────────────────────────────────

  @Patch(':id/submit-for-review')
  @UseGuards(JwtAuthGuard)
  async submitForReview(@Param('id') id: string, @Request() req: any) {
    await this.guard(id, req.user, 'designer')
    return this.svc.submitForReview(id, req.user?.id)
  }

  // ── Legacy: submit file (backwards compat) ────────────────────────────────────

  @Patch(':id/submit')
  @UseGuards(JwtAuthGuard)
  async submit(@Param('id') id: string, @Body() body: any, @Request() req: any) {
    await this.guard(id, req.user, 'designer')
    return this.svc.submitFile(id, body.file_url, body.preview_url)
  }

  // ── Customer: request revision ────────────────────────────────────────────────

  @Patch(':id/request-revision')
  @UseGuards(JwtAuthGuard)
  async requestRevision(@Param('id') id: string, @Body() body: any, @Request() req: any) {
    await this.guard(id, req.user, 'customer')
    return this.svc.requestRevision(id, req.user?.id, body.reason || 'Засах хүсэлт')
  }

  // ── Customer: approve design ──────────────────────────────────────────────────

  @Patch(':id/approve')
  @UseGuards(JwtAuthGuard)
  async approve(@Param('id') id: string, @Request() req: any) {
    // Батлах нь дизайнерт хөлс олгож, файлыг үйлдвэрт явуулдаг — зөвхөн захиалагч (эсвэл админ)
    await this.guard(id, req.user, 'customer')
    return this.svc.approve(id)
  }

  // ── Comments ──────────────────────────────────────────────────────────────────

  @Get(':id/comments')
  @UseGuards(JwtAuthGuard)
  async getComments(@Param('id') id: string, @Request() req: any) {
    await this.guard(id, req.user, 'party')
    return this.svc.getComments(id)
  }

  @Post(':id/comments')
  @UseGuards(JwtAuthGuard)
  async addComment(@Param('id') id: string, @Body() body: any, @Request() req: any) {
    await this.guard(id, req.user, 'party')
    return this.svc.addComment(id, {
      author_id: req.user?.id,
      author_name: req.user?.full_name || req.user?.name || 'Хэрэглэгч',
      author_role: req.user?.role || 'customer',
      content: String(body?.content || '').slice(0, 5000),
      type: (['issue', 'suggestion'].includes(body?.type) ? body.type : 'comment') as 'comment' | 'issue' | 'suggestion',
      version_id: body.version_id,
      version_number: body.version_number,
    })
  }

  @Patch('comments/:commentId/resolve')
  @UseGuards(JwtAuthGuard)
  resolveComment(@Param('commentId') commentId: string, @Request() req: any) {
    if (!isStaff(req.user)) throw new ForbiddenException('Хандах эрхгүй')
    return this.svc.resolveComment(commentId)
  }

  // ── Versions ──────────────────────────────────────────────────────────────────

  @Get(':id/versions')
  @UseGuards(JwtAuthGuard)
  async getVersions(@Param('id') id: string, @Request() req: any) {
    await this.guard(id, req.user, 'party')
    return this.svc.getVersions(id)
  }

  // ── Customer: request Zoom (notifies designer) ────────────────────────────────

  @Patch(':id/request-zoom')
  @UseGuards(JwtAuthGuard)
  async requestZoom(@Param('id') id: string, @Body() body: any, @Request() req: any) {
    await this.guard(id, req.user, 'customer')
    const preferredAt = body?.preferred_at ? new Date(body.preferred_at) : undefined
    return this.svc.requestZoom(id, req.user?.id, preferredAt)
  }

  // ── Designer: create Zoom session (HOST — can share screen) ──────────────────

  @Post(':id/zoom')
  @UseGuards(JwtAuthGuard)
  async createZoomSession(@Param('id') id: string, @Body() body: any, @Request() req: any) {
    await this.guard(id, req.user, 'designer')
    const scheduledAt = body.scheduled_at ? new Date(body.scheduled_at) : undefined
    return this.svc.createZoomSession(id, req.user?.id, scheduledAt)
  }

  @Get(':id/zoom')
  @UseGuards(JwtAuthGuard)
  async getZoomSessions(@Param('id') id: string, @Request() req: any) {
    await this.guard(id, req.user, 'party')
    return this.svc.getZoomSessions(id)
  }

  // ── Reject ────────────────────────────────────────────────────────────────────

  @Patch(':id/reject')
  @UseGuards(JwtAuthGuard)
  reject(@Param('id') id: string, @Body() body: any, @Request() req: any) {
    assertAdmin(req.user)
    return this.svc.reject(id, body.reason)
  }

  // ── Update & Delete ───────────────────────────────────────────────────────────

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  update(@Param('id') id: string, @Body() body: any, @Request() req: any) { assertAdmin(req.user); return this.svc.update(id, body) }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  remove(@Param('id') id: string, @Request() req: any) { assertAdmin(req.user); return this.svc.remove(id) }

  // —— Restore a version as current ————————————————————————————————————————
  @Patch(':id/versions/:versionId/restore')
  @UseGuards(JwtAuthGuard)
  async restoreVersion(
    @Param('id') id: string,
    @Param('versionId') versionId: string,
    @Request() req: any,
  ) {
    // Үйлчлүүлэгч өмнөх хувилбарыг сонгож болно, дизайнер ч мөн
    const dr = await this.guard(id, req.user, 'party')
    if (!isAdmin(req.user) && dr.customer_id !== req.user?.id && dr.designer_id !== req.user?.id) throw new ForbiddenException('Хандах эрхгүй')
    return this.svc.restoreVersion(id, versionId)
  }

}