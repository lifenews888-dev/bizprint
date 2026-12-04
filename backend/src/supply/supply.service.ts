import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException, Optional } from '@nestjs/common'
import { ModuleRef } from '@nestjs/core'
import { DataSource } from 'typeorm'
import { NotificationService } from '../notifications/notification.service'
import { SmsService } from '../sms/sms.service'

/**
 * Нийлүүлэгч, тоног төхөөрөмж түрээслүүлэгч түнш.
 *   Түнш: бараа / машинаа үнэ, нэгжтэй бүртгэнэ → BizPrint-ээс ирсэн хүсэлтийг хүлээн авч, хүргэнэ.
 *   Админ: каталогоос сонгож худалдан авалт / түрээс захиална (аль үйлдвэрт хүргэх, аль захиалгад зориулсан),
 *          хүргэгдсэнийг төлнө. Захиалгад холбосон зардал тухайн захиалгын ашгаас хасагдана.
 */
export const SUPPLY_KINDS = ['material', 'equipment'] as const
export const CATEGORIES: Record<string, Record<string, string>> = {
  material: { paper: 'Цаас', vinyl: 'Винил, наалт', banner: 'Баннер, флекс', fabric: 'Даавуу', ink: 'Бэх, хор', board: 'Хавтан, акрил', other: 'Бусад' },
  equipment: { printer: 'Хэвлэгч', cutter: 'Огтлогч, плоттер', laminator: 'Ламинатор', cnc: 'CNC, лазер', sewing: 'Оёдол', other: 'Бусад' },
}
export const UNITS: Record<string, string[]> = {
  material: ['хуудас', 'м²', 'м', 'рулон', 'кг', 'л', 'ш', 'хайрцаг'],
  equipment: ['цаг', 'өдөр', 'ажил'],
}
/** Түншийн хийх алхам */
export const PARTNER_NEXT: Record<string, string[]> = { requested: ['accepted', 'rejected'], accepted: ['delivered'] }
/** Админы хийх алхам */
export const ADMIN_NEXT: Record<string, string[]> = { requested: ['cancelled'], accepted: ['cancelled', 'delivered'], delivered: ['paid'] }

const r0 = (n: any) => Math.round(Number(n) || 0)
const s = (v: any, n = 200) => (v == null ? null : String(v).trim().slice(0, n) || null)

export function canMove(by: 'partner' | 'admin', from: string, to: string) {
  return ((by === 'partner' ? PARTNER_NEXT : ADMIN_NEXT)[from] || []).includes(to)
}

/** Тоо хэмжээ, үнээс нийт дүн — түрээсийн өдрийг огнооноос тооцох боломжтой */
export function requestTotal(qty: number, unitPrice: number) {
  const q = Number(qty), p = Number(unitPrice)
  if (!Number.isFinite(q) || q <= 0) throw new BadRequestException('Тоо хэмжээ 0-ээс их байна')
  if (!Number.isFinite(p) || p < 0) throw new BadRequestException('Үнэ буруу')
  return Math.round(q * p)
}

@Injectable()
export class SupplyService {
  private readonly logger = new Logger(SupplyService.name)
  constructor(
    private readonly ds: DataSource,
    @Optional() private readonly sms?: SmsService,
    @Optional() private readonly moduleRef?: ModuleRef,
  ) {}

  private notify(p: { user_id: string; title: string; message?: string; data?: any }) {
    try {
      const n = this.moduleRef?.get(NotificationService, { strict: false })
      if (n) void n.create({ type: 'order' as any, ...p }).catch(() => {})
    } catch { /* мэдэгдэл заавал биш */ }
  }

  private async partnerOf(userId: string) {
    const r = await this.ds.query(`SELECT * FROM supply_partners WHERE user_id = $1`, [userId])
    return r[0] || null
  }
  private async requirePartner(userId: string, active = true) {
    const p = await this.partnerOf(userId)
    if (!p) throw new ForbiddenException('Та нийлүүлэгч түншээр бүртгэлгүй')
    if (active && p.status !== 'active') throw new ForbiddenException(p.status === 'pending' ? 'Бүртгэл хянагдаж байна' : 'Түншлэл түр зогссон')
    return p
  }

  private cleanItem(dto: any, partnerKind: string) {
    const kind = String(dto?.kind || '')
    if (!SUPPLY_KINDS.includes(kind as any)) throw new BadRequestException('Төрөл: бараа эсвэл тоног төхөөрөмж')
    if (partnerKind !== 'both' && partnerKind !== kind) throw new BadRequestException(kind === 'material' ? 'Таны түншлэл зөвхөн тоног төхөөрөмж' : 'Таны түншлэл зөвхөн бараа нийлүүлэх')
    const category = CATEGORIES[kind][dto?.category] ? dto.category : 'other'
    const name = s(dto?.name)
    if (!name) throw new BadRequestException('Нэр оруулна уу')
    const unit = UNITS[kind].includes(dto?.unit) ? dto.unit : UNITS[kind][0]
    const price = Number(dto?.price)
    if (!Number.isFinite(price) || price < 0) throw new BadRequestException('Үнэ буруу')
    const stock = dto?.stock_qty === '' || dto?.stock_qty == null ? null : Number(dto.stock_qty)
    return { kind, category, name, unit, price: Math.round(price * 100) / 100, stock_qty: stock != null && Number.isFinite(stock) ? stock : null, specs: s(dto?.specs, 2000), location: s(dto?.location), active: dto?.active === undefined ? true : !!dto.active }
  }

  // ── Түнш ──────────────────────────────────────────────────
  async apply(userId: string, dto: any) {
    if (await this.partnerOf(userId)) throw new BadRequestException('Та аль хэдийн бүртгүүлсэн')
    const kind = ['material', 'equipment', 'both'].includes(dto?.kind) ? dto.kind : 'material'
    const name = s(dto?.company_name)
    if (!name) throw new BadRequestException('Байгууллагын нэр оруулна уу')
    const r = await this.ds.query(
      `INSERT INTO supply_partners (user_id, kind, company_name, contact_name, phone, email, address, note)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id, status`,
      [userId, kind, name, s(dto.contact_name, 120), s(dto.phone, 40), s(dto.email, 160), s(dto.address, 500), s(dto.note, 2000)])
    this.notify({ user_id: 'admin', title: `Шинэ нийлүүлэгч: ${name}`, message: kind === 'equipment' ? 'Тоног төхөөрөмж түрээс' : kind === 'both' ? 'Бараа, тоног төхөөрөмж' : 'Бараа нийлүүлэх', data: { supply_partner_id: r[0].id } })
    return r[0]
  }

  async me(userId: string) {
    const p = await this.partnerOf(userId)
    if (!p) return { partner: null, categories: CATEGORIES, units: UNITS }
    const st = await this.ds.query(
      `SELECT
         COUNT(*) FILTER (WHERE status = 'requested') AS new_requests,
         COUNT(*) FILTER (WHERE status = 'accepted') AS in_progress,
         COALESCE(SUM(total) FILTER (WHERE status = 'delivered'), 0) AS unpaid,
         COALESCE(SUM(total) FILTER (WHERE status IN ('delivered','paid') AND updated_at >= date_trunc('month', now())), 0) AS month_income
       FROM supply_requests WHERE partner_id = $1`, [p.id])
    return {
      partner: { id: p.id, kind: p.kind, company_name: p.company_name, contact_name: p.contact_name, phone: p.phone, email: p.email, address: p.address, status: p.status },
      stats: { new_requests: Number(st[0].new_requests), in_progress: Number(st[0].in_progress), unpaid: r0(st[0].unpaid), month_income: r0(st[0].month_income) },
      categories: CATEGORIES, units: UNITS,
    }
  }

  async myItems(userId: string) {
    const p = await this.requirePartner(userId, false)
    return this.ds.query(`SELECT * FROM supply_items WHERE partner_id = $1 ORDER BY active DESC, kind, category, name`, [p.id])
      .then((rows: any[]) => rows.map((x) => ({ ...x, price: Number(x.price), stock_qty: x.stock_qty == null ? null : Number(x.stock_qty) })))
  }

  async saveItem(userId: string, dto: any, id?: string) {
    const p = await this.requirePartner(userId, false)
    const it = this.cleanItem(dto, p.kind)
    if (id) {
      const r = await this.ds.query(
        `UPDATE supply_items SET kind=$3, category=$4, name=$5, unit=$6, price=$7, stock_qty=$8, specs=$9, location=$10, active=$11, updated_at=now()
         WHERE id = $1 AND partner_id = $2 RETURNING id`, [id, p.id, it.kind, it.category, it.name, it.unit, it.price, it.stock_qty, it.specs, it.location, it.active])
      if (!r.length) throw new NotFoundException('Бараа олдсонгүй')
      return { ok: true, id }
    }
    const r = await this.ds.query(
      `INSERT INTO supply_items (partner_id, kind, category, name, unit, price, stock_qty, specs, location, active)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`, [p.id, it.kind, it.category, it.name, it.unit, it.price, it.stock_qty, it.specs, it.location, it.active])
    return { ok: true, id: r[0].id }
  }

  async myRequests(userId: string) {
    const p = await this.requirePartner(userId, false)
    // Түншид үйлчлүүлэгчийн мэдээлэл, захиалгын үнэ харагдахгүй — зөвхөн хүргэх газар, хугацаа
    const rows: any[] = await this.ds.query(
      `SELECT r.id, r.kind, r.item_name, r.unit, r.qty, r.unit_price, r.total, r.deliver_to, r.needed_by, r.rent_from, r.rent_to,
              r.note, r.partner_note, r.status, r.created_at, r.updated_at, r.paid_at, v.company_name AS vendor_name, v.address AS vendor_address
       FROM supply_requests r LEFT JOIN vendors v ON v.id::text = r.vendor_id
       WHERE r.partner_id = $1 ORDER BY (r.status IN ('requested','accepted')) DESC, r.created_at DESC LIMIT 200`, [p.id]).catch(async () =>
      this.ds.query(`SELECT r.*, NULL AS vendor_name, NULL AS vendor_address FROM supply_requests r WHERE r.partner_id = $1 ORDER BY r.created_at DESC LIMIT 200`, [p.id]))
    return rows.map((x) => ({ ...x, qty: Number(x.qty), unit_price: Number(x.unit_price), total: r0(x.total), order_id: undefined, requested_by: undefined }))
  }

  async partnerMove(userId: string, id: string, to: string, note?: string) {
    const p = await this.requirePartner(userId)
    const r = await this.ds.query(`SELECT * FROM supply_requests WHERE id = $1 AND partner_id = $2`, [id, p.id])
    if (!r[0]) throw new NotFoundException('Хүсэлт олдсонгүй')
    if (!canMove('partner', r[0].status, to)) throw new BadRequestException('Энэ алхам боломжгүй')
    await this.ds.query(`UPDATE supply_requests SET status = $2, partner_note = COALESCE($3, partner_note), updated_at = now() WHERE id = $1`, [id, to, s(note, 1000)])
    const label: Record<string, string> = { accepted: 'хүлээн авлаа', rejected: 'татгалзлаа', delivered: r[0].kind === 'equipment' ? 'түрээс дууссан' : 'хүргэлээ' }
    this.notify({ user_id: 'admin', title: `${p.company_name} ${label[to]}`, message: `${r[0].item_name} — ${Number(r[0].qty)} ${r[0].unit}${note ? ` · ${String(note).slice(0, 120)}` : ''}`, data: { supply_request_id: id } })
    return { ok: true, status: to }
  }

  // ── Админ ─────────────────────────────────────────────────
  async adminOverview() {
    const partners: any[] = await this.ds.query(
      `SELECT p.*, u.full_name AS user_name,
         (SELECT COUNT(*) FROM supply_items i WHERE i.partner_id = p.id AND i.active) AS items,
         (SELECT COUNT(*) FROM supply_requests r WHERE r.partner_id = p.id AND r.status IN ('requested','accepted')) AS open,
         (SELECT COALESCE(SUM(total), 0) FROM supply_requests r WHERE r.partner_id = p.id AND r.status = 'delivered') AS unpaid
       FROM supply_partners p LEFT JOIN users u ON u.id::text = p.user_id ORDER BY (p.status = 'pending') DESC, p.created_at DESC`)
      .catch(() => this.ds.query(`SELECT p.*, NULL AS user_name, 0 AS items, 0 AS open, 0 AS unpaid FROM supply_partners p ORDER BY p.created_at DESC`))
    const t = await this.ds.query(
      `SELECT COUNT(*) FILTER (WHERE status IN ('requested','accepted')) AS open,
              COALESCE(SUM(total) FILTER (WHERE status = 'delivered'), 0) AS payable,
              COALESCE(SUM(total) FILTER (WHERE status IN ('delivered','paid') AND created_at >= date_trunc('month', now())), 0) AS month_spend
       FROM supply_requests`)
    return {
      totals: { partners: partners.length, pending: partners.filter((p) => p.status === 'pending').length, open: Number(t[0].open), payable: r0(t[0].payable), month_spend: r0(t[0].month_spend) },
      partners: partners.map((p) => ({ ...p, items: Number(p.items), open: Number(p.open), unpaid: r0(p.unpaid) })),
      categories: CATEGORIES, units: UNITS,
    }
  }

  async adminUpdatePartner(id: string, dto: any) {
    const cur = (await this.ds.query(`SELECT * FROM supply_partners WHERE id = $1`, [id]))[0]
    if (!cur) throw new NotFoundException('Түнш олдсонгүй')
    const status = dto.status === undefined ? cur.status : dto.status
    if (!['pending', 'active', 'suspended'].includes(status)) throw new BadRequestException('Буруу төлөв')
    const kind = dto.kind === undefined ? cur.kind : dto.kind
    if (!['material', 'equipment', 'both'].includes(kind)) throw new BadRequestException('Буруу төрөл')
    await this.ds.query(
      `UPDATE supply_partners SET status=$2, kind=$3, company_name=COALESCE($4, company_name), phone=COALESCE($5, phone), address=COALESCE($6, address), updated_at=now() WHERE id=$1`,
      [id, status, kind, s(dto.company_name), s(dto.phone, 40), s(dto.address, 500)])
    if (status === 'active' && cur.status !== 'active' && cur.user_id) {
      // Нэвтрэхэд шууд нийлүүлэгчийн самбар руу оруулах — зөвхөн энгийн хэрэглэгчийн эрхийг солино
      await this.ds.query(`UPDATE users SET role = 'supplier' WHERE id::text = $1 AND role = 'customer'`, [cur.user_id]).catch(() => {})
      this.notify({ user_id: cur.user_id, title: 'Нийлүүлэгчийн бүртгэл идэвхжлээ', message: 'Бараа, тоног төхөөрөмжөө нэмээрэй — дахин нэвтэрвэл самбар нээгдэнэ', data: { action: 'supply_active' } })
    }
    return { ok: true }
  }

  /** Идэвхтэй түншүүдийн бараа, тоног төхөөрөмж */
  async catalog(kind?: string, category?: string, q?: string) {
    const params: any[] = []
    const where = [`i.active`, `p.status = 'active'`]
    if (kind && SUPPLY_KINDS.includes(kind as any)) { params.push(kind); where.push(`i.kind = $${params.length}`) }
    if (category) { params.push(category); where.push(`i.category = $${params.length}`) }
    if (q?.trim()) { params.push(`%${q.trim().slice(0, 80)}%`); where.push(`(i.name ILIKE $${params.length} OR i.specs ILIKE $${params.length} OR p.company_name ILIKE $${params.length})`) }
    const rows: any[] = await this.ds.query(
      `SELECT i.*, p.company_name AS partner_name, p.phone AS partner_phone FROM supply_items i JOIN supply_partners p ON p.id = i.partner_id
       WHERE ${where.join(' AND ')} ORDER BY i.kind, i.category, i.price LIMIT 300`, params)
    return rows.map((x) => ({ ...x, price: Number(x.price), stock_qty: x.stock_qty == null ? null : Number(x.stock_qty) }))
  }

  async createRequest(adminId: string, dto: any) {
    const item = (await this.ds.query(
      `SELECT i.*, p.status AS partner_status, p.user_id AS partner_user, p.phone AS partner_phone, p.company_name
       FROM supply_items i JOIN supply_partners p ON p.id = i.partner_id WHERE i.id = $1`, [dto?.item_id]))[0]
    if (!item) throw new NotFoundException('Бараа олдсонгүй')
    if (item.partner_status !== 'active' || !item.active) throw new BadRequestException('Энэ түнш / бараа идэвхгүй')
    const qty = Number(dto.qty)
    const unitPrice = dto.unit_price === undefined || dto.unit_price === '' ? Number(item.price) : Number(dto.unit_price)
    const total = requestTotal(qty, unitPrice)
    const date = (v: any) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : null)
    const r = await this.ds.query(
      `INSERT INTO supply_requests (partner_id, item_id, kind, item_name, unit, qty, unit_price, total, order_id, vendor_id, deliver_to, needed_by, rent_from, rent_to, note, requested_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING id`,
      [item.partner_id, item.id, item.kind, item.name, item.unit, qty, unitPrice, total, s(dto.order_id, 64), s(dto.vendor_id, 64), s(dto.deliver_to, 500),
        date(dto.needed_by), date(dto.rent_from), date(dto.rent_to), s(dto.note, 1000), adminId])
    const what = `${item.name} — ${qty} ${item.unit}`
    if (item.partner_user) this.notify({ user_id: item.partner_user, title: item.kind === 'equipment' ? 'Түрээсийн шинэ хүсэлт' : 'Шинэ захиалга', message: what, data: { supply_request_id: r[0].id } })
    void this.sms?.send(item.partner_phone, `BizPrint: ${item.kind === 'equipment' ? 'түрээсийн' : 'шинэ'} хүсэлт — ${what}. bizprint.mn/supplier`, 'supply_request', r[0].id).catch(() => {})
    return { ok: true, id: r[0].id, total }
  }

  async requests(status?: string) {
    const params: any[] = []
    let where = ''
    if (status === 'open') where = `WHERE r.status IN ('requested','accepted')`
    else if (status) { params.push(status); where = `WHERE r.status = $1` }
    const rows: any[] = await this.ds.query(
      `SELECT r.*, p.company_name AS partner_name, v.company_name AS vendor_name
       FROM supply_requests r JOIN supply_partners p ON p.id = r.partner_id LEFT JOIN vendors v ON v.id::text = r.vendor_id
       ${where} ORDER BY r.created_at DESC LIMIT 300`, params).catch(() =>
      this.ds.query(`SELECT r.*, p.company_name AS partner_name, NULL AS vendor_name FROM supply_requests r JOIN supply_partners p ON p.id = r.partner_id ${where} ORDER BY r.created_at DESC LIMIT 300`, params))
    return rows.map((x) => ({ ...x, qty: Number(x.qty), unit_price: Number(x.unit_price), total: r0(x.total) }))
  }

  async adminMove(id: string, to: string) {
    const r = (await this.ds.query(`SELECT r.*, p.user_id AS partner_user FROM supply_requests r JOIN supply_partners p ON p.id = r.partner_id WHERE r.id = $1`, [id]))[0]
    if (!r) throw new NotFoundException('Хүсэлт олдсонгүй')
    if (!canMove('admin', r.status, to)) throw new BadRequestException('Энэ алхам боломжгүй')
    await this.ds.query(`UPDATE supply_requests SET status = $2::varchar, paid_at = CASE WHEN $2::varchar = 'paid' THEN now() ELSE paid_at END, updated_at = now() WHERE id = $1`, [id, to])
    if (r.partner_user) this.notify({ user_id: r.partner_user, title: to === 'paid' ? 'Төлбөр шилжүүллээ' : to === 'cancelled' ? 'Хүсэлт цуцлагдлаа' : 'Хүлээн авсныг баталгаажуулав', message: `${r.item_name} — ${r0(r.total).toLocaleString('en-US')}₮`, data: { supply_request_id: id } })
    return { ok: true, status: to }
  }
}
