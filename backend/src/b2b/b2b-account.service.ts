import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException, Optional } from '@nestjs/common'
import { ModuleRef } from '@nestjs/core'
import { InjectRepository } from '@nestjs/typeorm'
import { DataSource, Repository } from 'typeorm'
import { B2BCompany, B2BPaymentTerms } from './entities/b2b-company.entity'
import { B2BMember, B2BMemberRole } from './entities/b2b-member.entity'
import { B2BApprovalFlow } from './entities/b2b-approval-flow.entity'
import { OrdersService } from '../orders/order.service'
import { PaymentService } from '../payment/payment.service'
import { NotificationService } from '../notifications/notification.service'

/**
 * Байгууллагын (B2B) данс:
 *   - байгууллагын ажилтан «Байгууллагын данс»-аар захиална — урьдчилж төлөхгүй, ажил шууд эхэлнэ
 *   - зээлийн хязгаар (төлөгдөөгүй нийт дүн), ажилтан бүрийн сарын төсөв, менежерийн батлалт
 *   - байгууллагын хөнгөлөлт захиалгын дүнд шууд тусна, и-баримт байгууллагын регистрээр
 *   - сарын эцэст нэг нэхэмжлэх: админ «Төлбөр авсан» дарахад тухайн сарын бүх захиалга төлөгдсөнд бүртгэгдэнэ
 * Төлөгдөөгүй дүнг захиалгуудаас тооцдог (creditUsed тоолуурт найдахгүй — зөрөх боломжгүй).
 */
export const B2B_METHOD = 'b2b_account'

const NET_DAYS: Record<string, number> = { prepaid: 0, net_15: 15, net_30: 30, net_60: 60 }
const MANAGERS = [B2BMemberRole.OWNER, B2BMemberRole.MANAGER] as string[]
const r0 = (n: number) => Math.round(Number(n) || 0)

/** 'YYYY-MM' → Улаанбаатарын цагаар (UTC+8) сарын эхлэл, төгсгөл */
export function monthRange(month?: string) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(month || ''))
  const ub = new Date(Date.now() + 8 * 3600_000)
  const y = m ? Number(m[1]) : ub.getUTCFullYear()
  const mo = m ? Number(m[2]) - 1 : ub.getUTCMonth()
  const from = new Date(Date.UTC(y, mo, 1, -8))
  const to = new Date(Date.UTC(y, mo + 1, 1, -8))
  return { from, to, key: `${y}-${String(mo + 1).padStart(2, '0')}` }
}

/** Тухайн сарын нэхэмжлэх төлөх эцсийн өдөр: дараа сарын 1 + нөхцөлийн хоног */
export function dueDate(monthKey: string, terms: string) {
  const { to } = monthRange(monthKey)
  return new Date(to.getTime() + (NET_DAYS[terms] ?? 30) * 86400_000)
}

/** Захиалгын үеийн шалгалт — цэвэр функц (тест хийхэд хялбар) */
export function evaluateAccountOrder(input: {
  company: { status: string; paymentTerms: string; creditLimit: number; discountRate: number }
  member: { canPlaceOrder: boolean; monthlyBudget: number | null; requiresApproval: boolean; role: string }
  gross: number
  outstanding: number
  monthSpent: number
}) {
  const { company, member } = input
  const rate = Math.min(Math.max(Number(company.discountRate) || 0, 0), 90)
  const discount = r0((input.gross * rate) / 100)
  const net = r0(input.gross) - discount
  const limit = Number(company.creditLimit) || 0
  const available = Math.max(0, r0(limit - input.outstanding))
  let blocked: string | null = null
  if (company.status !== 'active') blocked = company.status === 'pending' ? 'Байгууллагын бүртгэл хянагдаж байна' : 'Байгууллагын данс түр хаагдсан'
  else if (company.paymentTerms === B2BPaymentTerms.PREPAID || limit <= 0) blocked = 'Байгууллагад нэхэмжлэхийн нөхцөл нээгдээгүй — урьдчилж төлнө үү'
  else if (!member.canPlaceOrder) blocked = 'Танд байгууллагын нэрээр захиалах эрх олгогдоогүй'
  else if (net > available) blocked = `Зээлийн үлдэгдэл хүрэлцэхгүй: боломжит ${available.toLocaleString('en-US')}₮`
  else if (member.monthlyBudget != null && Number(member.monthlyBudget) > 0 && input.monthSpent + net > Number(member.monthlyBudget)) {
    blocked = `Таны сарын төсөв хүрэлцэхгүй: үлдэгдэл ${Math.max(0, r0(Number(member.monthlyBudget) - input.monthSpent)).toLocaleString('en-US')}₮`
  }
  const needsApproval = !!member.requiresApproval && !MANAGERS.includes(member.role)
  return { rate, discount, net, available, blocked, needsApproval }
}

@Injectable()
export class B2BAccountService {
  private readonly logger = new Logger(B2BAccountService.name)
  constructor(
    @InjectRepository(B2BCompany) private readonly companies: Repository<B2BCompany>,
    @InjectRepository(B2BMember) private readonly members: Repository<B2BMember>,
    @InjectRepository(B2BApprovalFlow) private readonly approvals: Repository<B2BApprovalFlow>,
    private readonly ds: DataSource,
    @Optional() private readonly moduleRef?: ModuleRef,
  ) {}

  private svc<T>(type: new (...a: any[]) => T): T | null {
    try { return this.moduleRef?.get(type, { strict: false }) || null } catch { return null }
  }
  private notify(p: { user_id: string; title: string; message?: string; data?: any }) {
    const n = this.svc(NotificationService)
    if (n) void n.create({ type: 'order' as any, ...p }).catch(() => {})
  }

  // ── Тооцоолол ──────────────────────────────────────────────
  /** Төлөгдөөгүй нийт дүн (батлалт хүлээж буйг оролцуулна, цуцлагдсаныг үгүй) */
  async outstanding(companyId: string) {
    const r = await this.ds.query(
      `SELECT COALESCE(SUM(total_price), 0) AS v FROM orders
       WHERE b2b_company_id = $1 AND payment_method = $2 AND COALESCE(payment_status, '') <> 'paid' AND status <> 'cancelled'`,
      [companyId, B2B_METHOD]).catch(() => [{ v: 0 }])
    return r0(r[0]?.v)
  }

  async monthSpent(companyId: string, userId: string) {
    const { from, to } = monthRange()
    const r = await this.ds.query(
      `SELECT COALESCE(SUM(total_price), 0) AS v FROM orders
       WHERE b2b_company_id = $1 AND customer_id::text = $2 AND status <> 'cancelled' AND created_at >= $3 AND created_at < $4`,
      [companyId, userId, from, to]).catch(() => [{ v: 0 }])
    return r0(r[0]?.v)
  }

  private async syncCreditUsed(companyId: string) {
    const v = await this.outstanding(companyId)
    await this.companies.update(companyId, { creditUsed: v } as any).catch(() => {})
  }

  async membership(userId: string) {
    return this.members.findOne({ where: { userId }, relations: ['company'] })
  }

  private async requireManager(userId: string) {
    const m = await this.membership(userId)
    if (!m) throw new ForbiddenException('Та байгууллагын гишүүн биш')
    if (!MANAGERS.includes(m.role)) throw new ForbiddenException('Зөвхөн байгууллагын эзэн, менежер')
    return m
  }

  // ── Хэрэглэгчид: данс ─────────────────────────────────────
  async account(userId: string) {
    const m = await this.membership(userId)
    if (!m?.company) return { member: null }
    const c = m.company
    const [outstanding, spent] = await Promise.all([this.outstanding(c.id), this.monthSpent(c.id, userId)])
    const ev = evaluateAccountOrder({ company: c as any, member: m as any, gross: 0, outstanding, monthSpent: spent })
    return {
      member: { id: m.id, role: m.role, monthly_budget: m.monthlyBudget == null ? null : Number(m.monthlyBudget), month_spent: spent, requires_approval: ev.needsApproval },
      company: {
        id: c.id, name: c.name, registration_no: c.registrationNo, status: c.status, payment_terms: c.paymentTerms,
        net_days: NET_DAYS[c.paymentTerms] ?? 0, discount_rate: Number(c.discountRate) || 0,
        credit_limit: Number(c.creditLimit) || 0, outstanding, available: ev.available,
        address: c.address, phone: c.phone, email: c.email,
      },
      can_order_on_account: !ev.blocked,
      blocked_reason: ev.blocked,
    }
  }

  /** Checkout: захиалга үүсэхээс өмнө — эрх, зээл, төсөв, хөнгөлөлт */
  async prepareCheckout(userId: string, gross: number) {
    const m = await this.membership(userId)
    if (!m?.company) throw new BadRequestException('Та байгууллагын дансанд холбогдоогүй байна')
    const c = m.company
    const [outstanding, spent] = await Promise.all([this.outstanding(c.id), this.monthSpent(c.id, userId)])
    const ev = evaluateAccountOrder({ company: c as any, member: m as any, gross, outstanding, monthSpent: spent })
    if (ev.blocked) throw new BadRequestException(ev.blocked)
    return { company: c, member: m, ...ev }
  }

  /** Захиалга үүссэний дараа: батлалт шаардлагатай бол хүсэлт, үгүй бол шууд баталгаажуулна */
  async onOrderCreated(order: { id: string; total_price: any; customer_id: string; customer_name?: string }, prep: { company: B2BCompany; needsApproval: boolean }) {
    if (prep.needsApproval) {
      await this.approvals.save(this.approvals.create({ companyId: prep.company.id, orderId: order.id, requestedById: order.customer_id }))
      const managers = await this.members.find({ where: { companyId: prep.company.id } })
      for (const mm of managers.filter((x) => MANAGERS.includes(x.role) && x.userId !== order.customer_id)) {
        this.notify({ user_id: mm.userId, title: 'Захиалга батлах хүсэлт', message: `${order.customer_name || 'Ажилтан'} — ${r0(order.total_price).toLocaleString('en-US')}₮`, data: { order_id: order.id, action: 'b2b_approve' } })
      }
      return { approval: 'pending' }
    }
    await this.commit(order.id, prep.company)
    return { approval: 'auto' }
  }

  /** Ноорог → баталгаажсан (төлөвийн машинаар) — үйлдвэр хуваарилалт, дизайнер, мэдэгдэл энэ үйлдлээр ажиллана */
  private async commit(orderId: string, company: B2BCompany) {
    const orders = this.svc(OrdersService)
    try {
      if (orders) {
        const o: any = await orders.getOrderById(orderId)
        if (o.status === 'draft') await orders.updateStatus(orderId, 'quotation_sent')
        const again: any = await orders.getOrderById(orderId)
        if (again.status === 'quotation_sent') await orders.updateStatus(orderId, 'confirmed')
      }
    } catch (e: any) {
      this.logger.warn(`B2B order ${orderId} confirm skipped: ${String(e?.message || e).slice(0, 200)}`)
    }
    await this.syncCreditUsed(company.id)
    this.notify({ user_id: 'admin', title: `Байгууллагын захиалга: ${company.name}`, message: `#${orderId.slice(0, 8).toUpperCase()} — дансаар, сарын тооцоонд`, data: { order_id: orderId } })
  }

  // ── Менежер: батлалт ──────────────────────────────────────
  async pendingApprovals(userId: string) {
    const m = await this.requireManager(userId)
    return this.ds.query(
      `SELECT a.id, a."orderId" AS order_id, a."createdAt" AS created_at, o.total_price, o.product_name, o.customer_name, o.options
       FROM b2b_approval_flows a JOIN orders o ON o.id::text = a."orderId"
       WHERE a."companyId"::text = $1 AND a.status = 'pending' AND o.status <> 'cancelled' ORDER BY a."createdAt" DESC`, [m.companyId])
      .then((rows: any[]) => rows.map((r) => ({ ...r, total_price: r0(r.total_price), options: undefined, title: this.title(r) })))
      .catch(() => [])
  }

  async decide(userId: string, approvalId: string, approve: boolean, note?: string) {
    const m = await this.requireManager(userId)
    const a = await this.approvals.findOne({ where: { id: approvalId } })
    if (!a || a.companyId !== m.companyId) throw new NotFoundException('Хүсэлт олдсонгүй')
    if (a.status !== 'pending') throw new BadRequestException('Энэ хүсэлт шийдвэрлэгдсэн')
    await this.approvals.update(a.id, { status: approve ? 'approved' : 'rejected', reviewedById: userId, reviewNote: note?.slice(0, 500) || null, reviewedAt: new Date() } as any)
    const company = m.company
    if (approve) {
      await this.commit(a.orderId, company)
    } else {
      try { await this.svc(OrdersService)?.updateStatus(a.orderId, 'cancelled') } catch (e: any) { this.logger.warn(`B2B reject cancel ${a.orderId}: ${e.message}`) }
      await this.syncCreditUsed(company.id)
    }
    this.notify({ user_id: a.requestedById, title: approve ? 'Захиалга батлагдлаа' : 'Захиалга татгалзагдлаа', message: `#${a.orderId.slice(0, 8).toUpperCase()}${note ? ` — ${note.slice(0, 120)}` : ''}`, data: { order_id: a.orderId } })
    return { ok: true, status: approve ? 'approved' : 'rejected' }
  }

  private title(r: any) {
    const items = r?.options?.items
    return r.product_name || (Array.isArray(items) && items[0]?.name) || 'Захиалга'
  }

  // ── Байгууллагын захиалга, тооцоо ─────────────────────────
  async myOrders(userId: string, month?: string) {
    const m = await this.membership(userId)
    if (!m) throw new ForbiddenException('Та байгууллагын гишүүн биш')
    const { from, to, key } = monthRange(month)
    const all = MANAGERS.includes(m.role)
    const rows: any[] = await this.ds.query(
      `SELECT o.id, o.created_at, o.product_name, o.total_price, o.status, o.payment_status, o.customer_name, o.customer_id
       FROM orders o WHERE o.b2b_company_id = $1 AND o.payment_method = $2 AND o.created_at >= $3 AND o.created_at < $4
       ${all ? '' : 'AND o.customer_id::text = $5'} ORDER BY o.created_at DESC`,
      all ? [m.companyId, B2B_METHOD, from, to] : [m.companyId, B2B_METHOD, from, to, userId]).catch(() => [])
    const live = rows.filter((r) => r.status !== 'cancelled')
    const billable = live.filter((r) => r.status !== 'draft')
    const total = billable.reduce((s, r) => s + r0(r.total_price), 0)
    const paid = billable.filter((r) => r.payment_status === 'paid').reduce((s, r) => s + r0(r.total_price), 0)
    return {
      month: key, scope: all ? 'company' : 'mine',
      due_date: dueDate(key, m.company.paymentTerms),
      totals: { orders: billable.length, total, paid, unpaid: total - paid, awaiting_approval: live.length - billable.length },
      orders: rows.map((r) => ({ ...r, total_price: r0(r.total_price), mine: String(r.customer_id) === userId, customer_id: undefined })),
    }
  }

  // ── Менежер: ажилтнууд ────────────────────────────────────
  async listMembers(userId: string) {
    const m = await this.requireManager(userId)
    const { from, to } = monthRange()
    return this.ds.query(
      `SELECT bm.id, bm.role, bm."monthlyBudget" AS monthly_budget, bm."requiresApproval" AS requires_approval, bm."canPlaceOrder" AS can_place_order,
              u.full_name, u.email, u.phone, bm."userId" AS user_id,
              COALESCE((SELECT SUM(total_price) FROM orders o WHERE o.b2b_company_id = $1 AND o.customer_id::text = bm."userId"
                        AND o.status <> 'cancelled' AND o.created_at >= $2 AND o.created_at < $3), 0) AS month_spent
       FROM b2b_members bm LEFT JOIN users u ON u.id::text = bm."userId"
       WHERE bm."companyId"::text = $1 ORDER BY bm.role, u.full_name`, [m.companyId, from, to])
      .then((rows: any[]) => rows.map((r) => ({ ...r, monthly_budget: r.monthly_budget == null ? null : Number(r.monthly_budget), month_spent: r0(r.month_spent), you: r.user_id === userId })))
  }

  async addMember(userId: string, dto: { contact?: string; role?: string; monthlyBudget?: number | null; requiresApproval?: boolean }) {
    const m = await this.requireManager(userId)
    const contact = String(dto.contact || '').trim()
    if (!contact) throw new BadRequestException('Имэйл эсвэл утасны дугаар оруулна уу')
    const digits = contact.replace(/\D/g, '')
    const u: any[] = await this.ds.query(
      `SELECT id::text AS id, full_name FROM users WHERE lower(email) = lower($1) OR ($2 <> '' AND regexp_replace(COALESCE(phone, ''), '\\D', '', 'g') IN ($2, '976' || $2)) LIMIT 1`,
      [contact, digits.length >= 8 ? digits.slice(-8) : ''])
    if (!u[0]) throw new NotFoundException('Ийм хэрэглэгч бүртгэлгүй — эхлээд bizprint.mn-д бүртгүүлэхийг хүснэ үү')
    const exists = await this.members.findOne({ where: { userId: u[0].id } })
    if (exists) throw new BadRequestException(exists.companyId === m.companyId ? 'Аль хэдийн гишүүн' : 'Энэ хэрэглэгч өөр байгууллагад бүртгэлтэй')
    const role = this.allowedRole(m.role, dto.role)
    const saved = await this.members.save(this.members.create({
      companyId: m.companyId, userId: u[0].id, role,
      monthlyBudget: dto.monthlyBudget == null || Number(dto.monthlyBudget) <= 0 ? null : r0(dto.monthlyBudget),
      requiresApproval: !!dto.requiresApproval, canPlaceOrder: true,
    } as any))
    this.notify({ user_id: u[0].id, title: `Та «${m.company.name}»-д нэмэгдлээ`, message: 'Захиалахдаа «Байгууллагын данс» сонгоно уу', data: { action: 'b2b_member' } })
    return saved
  }

  async updateMember(userId: string, memberId: string, dto: { role?: string; monthlyBudget?: number | null; requiresApproval?: boolean; canPlaceOrder?: boolean }) {
    const m = await this.requireManager(userId)
    const t = await this.members.findOne({ where: { id: memberId } })
    if (!t || t.companyId !== m.companyId) throw new NotFoundException('Гишүүн олдсонгүй')
    if (t.role === B2BMemberRole.OWNER && m.role !== B2BMemberRole.OWNER) throw new ForbiddenException('Эзний эрхийг өөрчлөх боломжгүй')
    const patch: any = {}
    if (dto.role !== undefined && t.userId !== userId) patch.role = this.allowedRole(m.role, dto.role)
    if (dto.monthlyBudget !== undefined) patch.monthlyBudget = dto.monthlyBudget == null || Number(dto.monthlyBudget) <= 0 ? null : r0(dto.monthlyBudget)
    if (dto.requiresApproval !== undefined) patch.requiresApproval = !!dto.requiresApproval
    if (dto.canPlaceOrder !== undefined) patch.canPlaceOrder = !!dto.canPlaceOrder
    if (Object.keys(patch).length) await this.members.update(t.id, patch)
    return { ok: true }
  }

  async removeMember(userId: string, memberId: string) {
    const m = await this.requireManager(userId)
    const t = await this.members.findOne({ where: { id: memberId } })
    if (!t || t.companyId !== m.companyId) throw new NotFoundException('Гишүүн олдсонгүй')
    if (t.userId === userId) throw new BadRequestException('Өөрийгөө хасах боломжгүй')
    if (t.role === B2BMemberRole.OWNER) throw new ForbiddenException('Эзнийг хасах боломжгүй')
    await this.members.delete(t.id)
    return { ok: true }
  }

  /** Менежер зөвхөн худалдан авагч нэмнэ; эзэн менежер ч томилно. Эзэн нэмэхгүй. */
  private allowedRole(actorRole: string, wanted?: string) {
    if (wanted === B2BMemberRole.MANAGER && actorRole === B2BMemberRole.OWNER) return B2BMemberRole.MANAGER
    return B2BMemberRole.BUYER
  }

  // ── Өргөдөл ───────────────────────────────────────────────
  async apply(userId: string, dto: any) {
    const name = String(dto?.name || '').trim().slice(0, 200)
    const reg = String(dto?.registrationNo || '').replace(/\D/g, '')
    if (!name) throw new BadRequestException('Байгууллагын нэр оруулна уу')
    if (!/^\d{7}$/.test(reg)) throw new BadRequestException('Регистрийн дугаар 7 оронтой байна')
    if (await this.members.findOne({ where: { userId } })) throw new BadRequestException('Та аль хэдийн байгууллагад бүртгэлтэй')
    if (await this.companies.findOne({ where: { registrationNo: reg } })) throw new BadRequestException('Энэ регистртэй байгууллага бүртгэлтэй — эзэн, менежерээс таныг нэмэхийг хүснэ үү')
    const s = (v: any, n = 200) => (v == null ? undefined : String(v).trim().slice(0, n) || undefined)
    const company = await this.companies.save(this.companies.create({
      name, registrationNo: reg, phone: s(dto.phone, 40), email: s(dto.email, 160), address: s(dto.address, 500),
      status: 'pending', paymentTerms: B2BPaymentTerms.PREPAID, creditLimit: 0, discountRate: 0,
      applicant: { user_id: userId, contact_name: s(dto.contactName), position: s(dto.contactPosition), industry: s(dto.industry, 80), applied_at: new Date().toISOString() },
    } as any)) as unknown as B2BCompany
    await this.members.save(this.members.create({ companyId: company.id, userId, role: B2BMemberRole.OWNER, canPlaceOrder: true } as any))
    this.notify({ user_id: 'admin', title: `B2B өргөдөл: ${name}`, message: `Регистр ${reg} — нөхцөл тохируулж идэвхжүүлнэ үү`, data: { company_id: company.id } })
    return { ok: true, id: company.id, status: 'pending' }
  }

  // ── Админ ─────────────────────────────────────────────────
  /** Бүх байгууллага: төлөгдөөгүй, хугацаа хэтэрсэн, сарын дүн */
  async adminOverview(month?: string) {
    const { from, to, key } = monthRange(month)
    const companies = await this.companies.find({ order: { createdAt: 'DESC' } })
    const unpaid: any[] = await this.ds.query(
      `SELECT b2b_company_id AS cid, created_at, total_price FROM orders
       WHERE b2b_company_id IS NOT NULL AND payment_method = $1 AND COALESCE(payment_status, '') <> 'paid' AND status NOT IN ('cancelled', 'draft')`, [B2B_METHOD]).catch(() => [])
    const monthRows: any[] = await this.ds.query(
      `SELECT b2b_company_id AS cid, COUNT(*) AS n, COALESCE(SUM(total_price), 0) AS total,
              COALESCE(SUM(CASE WHEN payment_status = 'paid' THEN total_price ELSE 0 END), 0) AS paid
       FROM orders WHERE b2b_company_id IS NOT NULL AND payment_method = $1 AND status NOT IN ('cancelled', 'draft')
         AND created_at >= $2 AND created_at < $3 GROUP BY 1`, [B2B_METHOD, from, to]).catch(() => [])
    const memberCounts: any[] = await this.ds.query(`SELECT "companyId"::text AS cid, COUNT(*) AS n FROM b2b_members GROUP BY 1`).catch(() => [])
    const now = Date.now()
    const rows = companies.map((c) => {
      const mine = unpaid.filter((u) => u.cid === c.id)
      const overdue = mine.filter((u) => dueDate(monthRange(this.monthKey(u.created_at)).key, c.paymentTerms).getTime() < now)
      const mr = monthRows.find((x) => x.cid === c.id)
      return {
        id: c.id, name: c.name, registration_no: c.registrationNo, status: c.status, payment_terms: c.paymentTerms,
        discount_rate: Number(c.discountRate) || 0, credit_limit: Number(c.creditLimit) || 0,
        phone: c.phone, email: c.email, address: c.address, applicant: c.applicant || null, created_at: c.createdAt,
        members: Number(memberCounts.find((x) => x.cid === c.id)?.n || 0),
        outstanding: mine.reduce((s, u) => s + r0(u.total_price), 0),
        overdue: overdue.reduce((s, u) => s + r0(u.total_price), 0),
        month: { orders: Number(mr?.n || 0), total: r0(mr?.total), paid: r0(mr?.paid), unpaid: r0(mr?.total) - r0(mr?.paid), due_date: dueDate(key, c.paymentTerms) },
      }
    })
    return {
      month: key,
      totals: {
        companies: rows.length, pending: rows.filter((r) => r.status === 'pending').length,
        outstanding: rows.reduce((s, r) => s + r.outstanding, 0), overdue: rows.reduce((s, r) => s + r.overdue, 0),
        month_total: rows.reduce((s, r) => s + r.month.total, 0), month_unpaid: rows.reduce((s, r) => s + r.month.unpaid, 0),
      },
      companies: rows,
    }
  }

  private monthKey(d: any) {
    const ub = new Date(new Date(d).getTime() + 8 * 3600_000)
    return `${ub.getUTCFullYear()}-${String(ub.getUTCMonth() + 1).padStart(2, '0')}`
  }

  /** Нэг байгууллагын сарын нэхэмжлэх (захиалга бүрээр) */
  async statement(companyId: string, month?: string) {
    const c = await this.companies.findOne({ where: { id: companyId } })
    if (!c) throw new NotFoundException('Байгууллага олдсонгүй')
    const { from, to, key } = monthRange(month)
    const rows: any[] = await this.ds.query(
      `SELECT id, created_at, product_name, customer_name, total_price, status, payment_status, options
       FROM orders WHERE b2b_company_id = $1 AND payment_method = $2 AND status NOT IN ('cancelled', 'draft')
         AND created_at >= $3 AND created_at < $4 ORDER BY created_at`, [companyId, B2B_METHOD, from, to]).catch(() => [])
    const orders = rows.map((r) => ({
      id: r.id, created_at: r.created_at, title: this.title(r), customer_name: r.customer_name, status: r.status,
      paid: r.payment_status === 'paid', total: r0(r.total_price),
      discount: r0(r.options?.b2b?.discount_amount), gross: r0(r.options?.b2b?.gross_total || r.total_price),
    }))
    const total = orders.reduce((s, o) => s + o.total, 0)
    const paid = orders.filter((o) => o.paid).reduce((s, o) => s + o.total, 0)
    return {
      month: key,
      company: { id: c.id, name: c.name, registration_no: c.registrationNo, payment_terms: c.paymentTerms, discount_rate: Number(c.discountRate) || 0, address: c.address, phone: c.phone, email: c.email },
      due_date: dueDate(key, c.paymentTerms),
      totals: { orders: orders.length, total, paid, unpaid: total - paid, discount: orders.reduce((s, o) => s + o.discount, 0) },
      orders,
    }
  }

  /** Сарын нэхэмжлэхийн төлбөр орсон: тухайн сарын төлөгдөөгүй бүх захиалгыг төлөгдсөнд бүртгэнэ (и-баримт, комисс энэ үед) */
  async settle(companyId: string, month: string, actorId: string, ref?: string) {
    const st = await this.statement(companyId, month)
    const pay = this.svc(PaymentService)
    if (!pay) throw new BadRequestException('Төлбөрийн үйлчилгээ олдсонгүй')
    const todo = st.orders.filter((o) => !o.paid)
    let ok = 0
    const failed: string[] = []
    for (const o of todo) {
      const r: any = await pay.markOrderPaid(o.id, {
        method: B2B_METHOD, amount: o.total, actorId,
        ref: `B2B-${st.month}-${o.id.slice(0, 8)}`.toUpperCase(),
        note: `Байгууллагын нэхэмжлэх ${st.month}${ref ? ` · ${String(ref).slice(0, 80)}` : ''}`,
      }).catch((e: any) => ({ ok: false, error: e?.message }))
      if (r?.ok) ok++
      else failed.push(o.id)
    }
    await this.syncCreditUsed(companyId)
    return { ok: true, settled: ok, failed, amount: todo.filter((o) => !failed.includes(o.id)).reduce((s, o) => s + o.total, 0) }
  }

  /** Админ: байгууллагын нөхцөл (зөвшөөрөгдсөн талбарууд л) */
  async adminUpdate(companyId: string, dto: any) {
    const c = await this.companies.findOne({ where: { id: companyId } })
    if (!c) throw new NotFoundException('Байгууллага олдсонгүй')
    const patch: any = {}
    for (const k of ['name', 'vatNo', 'address', 'phone', 'email', 'website'] as const) if (dto[k] !== undefined) patch[k] = String(dto[k] ?? '').slice(0, 500) || null
    if (dto.registrationNo !== undefined && dto.registrationNo !== null && String(dto.registrationNo).trim() !== '') {
      const reg = String(dto.registrationNo).replace(/\D/g, '')
      if (!/^\d{7}$/.test(reg)) throw new BadRequestException('Регистр 7 оронтой')
      patch.registrationNo = reg
    }
    if (dto.creditLimit !== undefined) patch.creditLimit = Math.max(0, r0(dto.creditLimit))
    if (dto.discountRate !== undefined) patch.discountRate = Math.min(Math.max(Number(dto.discountRate) || 0, 0), 50)
    if (dto.paymentTerms !== undefined) {
      if (!Object.values(B2BPaymentTerms).includes(dto.paymentTerms)) throw new BadRequestException('Буруу нөхцөл')
      patch.paymentTerms = dto.paymentTerms
    }
    if (dto.status !== undefined) {
      if (!['active', 'pending', 'suspended'].includes(dto.status)) throw new BadRequestException('Буруу төлөв')
      patch.status = dto.status
    }
    if (Object.keys(patch).length) await this.companies.update(companyId, patch)
    if (patch.status === 'active' && c.status !== 'active') {
      const owners = await this.members.find({ where: { companyId, role: B2BMemberRole.OWNER } })
      for (const o of owners) this.notify({ user_id: o.userId, title: 'Байгууллагын данс идэвхжлээ', message: c.name, data: { action: 'b2b_active' } })
    }
    return { ok: true }
  }

  /** Админ: гишүүд (имэйл/утсаар нэмэх — эзэн томилох боломжтой) */
  async adminMembers(companyId: string) {
    return this.ds.query(
      `SELECT bm.id, bm.role, bm."monthlyBudget" AS monthly_budget, bm."requiresApproval" AS requires_approval, u.full_name, u.email, u.phone
       FROM b2b_members bm LEFT JOIN users u ON u.id::text = bm."userId" WHERE bm."companyId"::text = $1 ORDER BY bm.role`, [companyId]).catch(() => [])
  }

  async adminAddMember(companyId: string, contact: string, role?: string) {
    const c = await this.companies.findOne({ where: { id: companyId } })
    if (!c) throw new NotFoundException('Байгууллага олдсонгүй')
    const digits = String(contact || '').replace(/\D/g, '')
    const u: any[] = await this.ds.query(
      `SELECT id::text AS id FROM users WHERE lower(email) = lower($1) OR ($2 <> '' AND regexp_replace(COALESCE(phone, ''), '\\D', '', 'g') IN ($2, '976' || $2)) LIMIT 1`,
      [String(contact || '').trim(), digits.length >= 8 ? digits.slice(-8) : ''])
    if (!u[0]) throw new NotFoundException('Хэрэглэгч олдсонгүй')
    if (await this.members.findOne({ where: { userId: u[0].id } })) throw new BadRequestException('Энэ хэрэглэгч байгууллагад бүртгэлтэй')
    const r = Object.values(B2BMemberRole).includes(role as any) ? role : B2BMemberRole.BUYER
    return this.members.save(this.members.create({ companyId, userId: u[0].id, role: r, canPlaceOrder: true } as any))
  }
}
