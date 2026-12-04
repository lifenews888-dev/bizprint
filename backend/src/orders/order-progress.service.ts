import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { In, Repository } from 'typeorm'
import { Order } from './entities/order.entity'
import { OrderItem } from './entities/order-item.entity'
import { OrderVendorGroup } from './entities/order-vendor-group.entity'
import { DesignRequest } from '../design-requests/design-request.entity'
import { Delivery } from '../delivery/delivery.entity'
import { Vendor } from '../vendors/vendor.entity'

/**
 * Захиалгын нэгдсэн явц: төлбөр → загвар → үйлдвэр(үүд) → хүргэлт.
 * Үйлчлүүлэгч «одоо юу болж байна, надаас юу хүлээж байна»-г, админ «хэн юу хийж байна»-г нэг дор харна.
 * Үйлчлүүлэгчид үйлдвэрийн нэр, хүргэгчийн утсаас бусад дотоод мэдээлэл өгөхгүй.
 */

export type StepState = 'done' | 'active' | 'waiting' | 'skipped'
export type ProgressStep = { key: string; label: string; state: StepState; detail?: string }
export type ProgressAction = { kind: 'pay' | 'approve_design' | 'upload_file' | 'track'; label: string; href: string }
export type OrderProgress = {
  id: string
  code: string
  created_at: Date
  title: string
  total: number
  status: string
  payment_status: string
  headline: string
  steps: ProgressStep[]
  action: ProgressAction | null
  staff?: {
    vendors: Array<{ group_id: string; name: string; status: string; items: number; subtotal: number; cost: number; cost_source: string | null }>
    finance: { revenue: number; vat: number; vendor_cost: number; designer_fee: number; courier_fee: number; sales_commission: number; supply_cost: number; profit: number; margin_pct: number; estimated: boolean }
    design: { id: string; status: string; designer: string | null } | null
    delivery: { id: number; status: string; courier: string | null } | null
    unrouted: number
  }
}

const PAID = ['paid', 'completed']
const DESIGN_LABEL: Record<string, string> = {
  pending: 'Дизайнер хуваарилагдаж байна', assigned: 'Дизайнер ажиллаж эхэлнэ', in_progress: 'Дизайнер ажиллаж байна',
  under_review: 'Загвар бэлэн — таны батлахыг хүлээж байна', revision_requested: 'Засварыг хийж байна',
  updated_version: 'Шинэ хувилбар бэлэн — таны батлахыг хүлээж байна', zoom_scheduled: 'Zoom уулзалт товлосон',
  approved: 'Загвар батлагдсан', in_production: 'Загвар батлагдсан', rejected: 'Цуцлагдсан',
}
const GROUP_LABEL: Record<string, string> = { pending: 'Хүлээж авахыг хүлээж байна', accepted: 'Хүлээж авсан', in_production: 'Хэвлэж байна', ready: 'Бэлэн' }
const DELIVERY_LABEL: Record<string, string> = {
  pending: 'Хүргэгч хуваарилагдаж байна', assigned: 'Хүргэгч оноогдсон', picked_up: 'Хүргэгч авсан',
  on_the_way: 'Замд явж байна', in_transit: 'Замд явж байна', delivered: 'Хүргэгдсэн', failed: 'Хүргэж чадсангүй — бид холбогдоно', cancelled: 'Цуцлагдсан',
}

@Injectable()
export class OrderProgressService {
  constructor(
    @InjectRepository(Order) private readonly orders: Repository<Order>,
    @InjectRepository(OrderItem) private readonly items: Repository<OrderItem>,
    @InjectRepository(OrderVendorGroup) private readonly groups: Repository<OrderVendorGroup>,
    @InjectRepository(DesignRequest) private readonly designs: Repository<DesignRequest>,
    @InjectRepository(Delivery) private readonly deliveries: Repository<Delivery>,
  ) {}

  async forCustomer(customerId: string, limit = 30): Promise<OrderProgress[]> {
    const list = await this.orders.find({ where: { customer_id: customerId }, order: { created_at: 'DESC' }, take: limit })
    return this.build(list, false)
  }

  async forOrder(order: Order, staff: boolean): Promise<OrderProgress> {
    const p = (await this.build([order], staff))[0]
    if (staff && p.staff) p.staff.finance = await this.finance(order, p)
    return p
  }

  /**
   * Захиалгын ашиг: НӨАТ-гүй орлого − үйлдвэрийн үнэ − дизайнерын хөлс − хүргэлтийн хөлс − борлуулагчийн шагнал.
   * Үйлдвэрийн үнэ тогтоогүй (хуваарилагдаагүй мөртэй) бол «таамаг» гэж тэмдэглэнэ.
   */
  private async finance(order: any, p: OrderProgress) {
    const m = this.groups.manager
    const q = (sql: string, params?: any[]): Promise<any[]> => Promise.resolve().then(() => m.query(sql, params)).catch(() => [])
    const revenue = Number(order.total_price) || 0
    const vat = Math.round(revenue - revenue / 1.1)
    const vendors = p.staff!.vendors
    const vendor_cost = vendors.reduce((s, v) => s + v.cost, 0)
    const settings: Array<{ key: string; value: string }> = await q(
      `SELECT key, value FROM settings WHERE key IN ('designer_fee_per_job', 'courier_fee_per_delivery')`,
    )
    const setting = (k: string, d: number) => { const v = Number(settings.find((x) => x.key === k)?.value); return Number.isFinite(v) && v > 0 ? v : d }
    const designRow: any = p.staff!.design ? await this.designs.findOne({ where: { id: p.staff!.design.id } }).catch(() => null) : null
    const designer_fee = designRow ? Number(designRow.design_fee) || setting('designer_fee_per_job', 15000) : 0
    const courier_fee = p.staff!.delivery ? setting('courier_fee_per_delivery', 5000) : 0
    const sales: Array<{ amount: string }> = await q(
      `SELECT commission_amount AS amount FROM sales_commissions WHERE order_id::text = $1 AND status <> 'cancelled'`, [String(order.id)],
    )
    const sales_commission = sales.reduce((s, r) => s + (Number(r.amount) || 0), 0)
    // Нийлүүлэгч / түрээсийн зардал (энэ захиалгад холбосон, цуцлагдаагүй)
    const sup: Array<{ v: string }> = await q(
      `SELECT COALESCE(SUM(total), 0) AS v FROM supply_requests WHERE order_id = $1 AND status NOT IN ('rejected','cancelled')`, [String(order.id)],
    )
    const supply_cost = Math.round(Number(sup[0]?.v) || 0)
    const profit = Math.round(revenue - vat - vendor_cost - designer_fee - courier_fee - sales_commission - supply_cost)
    return {
      revenue, vat, vendor_cost, designer_fee, courier_fee, sales_commission, supply_cost, profit,
      margin_pct: revenue > 0 ? Math.round((profit / (revenue - vat)) * 1000) / 10 : 0,
      estimated: p.staff!.unrouted > 0 || vendors.some((v) => v.cost_source !== 'manual'),
    }
  }

  private async build(list: Order[], staff: boolean): Promise<OrderProgress[]> {
    if (!list.length) return []
    const ids = list.map((o) => o.id)
    const [items, groups, designs, deliveries] = await Promise.all([
      this.items.find({ where: { order_id: In(ids) } }),
      this.groups.find({ where: { order_id: In(ids) } }),
      this.designs.find({ where: { order_id: In(ids) } }).catch(() => [] as DesignRequest[]),
      this.deliveries.createQueryBuilder('d').leftJoinAndSelect('d.order', 'o').where('o.id IN (:...ids)', { ids }).getMany().catch(() => [] as Delivery[]),
    ])
    const vendorNames = new Map<string, string>()
    const vendorRates = new Map<string, number>()
    if (staff && groups.length) {
      const vs = await this.groups.manager.getRepository(Vendor).find({ where: { id: In([...new Set(groups.map((g) => g.vendor_id))]) } })
      vs.forEach((v) => { vendorNames.set(v.id, v.company_name); if (v.commission_rate != null) vendorRates.set(v.id, Number(v.commission_rate)) })
    }
    return list.map((o) => this.one(o,
      items.filter((i) => i.order_id === o.id),
      groups.filter((g) => g.order_id === o.id),
      designs.filter((d) => d.order_id === o.id && d.status !== 'rejected').sort((a: any, b: any) => +new Date(b.created_at) - +new Date(a.created_at))[0] || null,
      deliveries.filter((d: any) => d.order?.id === o.id).sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))[0] || null,
      staff, vendorNames, vendorRates))
  }

  private one(o: any, items: OrderItem[], groups: OrderVendorGroup[], design: DesignRequest | null, delivery: Delivery | null, staff: boolean, vendorNames: Map<string, string>, vendorRates: Map<string, number>): OrderProgress {
    const status = String(o.status || 'draft')
    const cancelled = status === 'cancelled'
    const paid = PAID.includes(String(o.payment_status || ''))
    const total = Number(o.total_price) || 0
    const code = String(o.id).slice(0, 8).toUpperCase()
    const names = items.map((i: any) => i.specs?.product_name || i.specs?.name).filter(Boolean)
    const title = names.length ? `${names[0]}${names.length > 1 ? ` +${names.length - 1}` : ''}` : o.product_name || 'Захиалга'
    const deliveredStatuses = ['delivered', 'completed']
    const delivered = deliveredStatuses.includes(status) || delivery?.status === 'delivered'
    const dispatched = delivered || ['dispatched', 'partially_dispatched'].includes(status) || !!delivery
    const allReady = groups.length > 0 && groups.every((g) => g.status === 'ready')
    const prodStarted = groups.some((g) => g.status !== 'pending') || ['in_production', 'finishing'].includes(status)
    const prodDone = allReady || ['finishing', 'partially_dispatched', 'dispatched', 'delivered', 'completed'].includes(status)
    const designDone = !!design && ['approved', 'in_production'].includes(design.status)
    const needsFile = ['pending_file', 'file_rejected'].includes(status)

    const steps: ProgressStep[] = []
    steps.push({ key: 'placed', label: 'Захиалсан', state: 'done' })
    // Байгууллагын данс: батлагдсан бол төлбөр сарын эцсийн нэхэмжлэхээр — ажил хүлээлгүй үргэлжилнэ
    const onAccount = String(o.payment_method || '') === 'b2b_account'
    const awaitingCompany = onAccount && status === 'draft' && !cancelled
    steps.push(
      onAccount && !paid && !awaitingCompany
        ? { key: 'payment', label: 'Төлбөр', state: cancelled ? 'waiting' : 'done', detail: 'Байгууллагын данс — сарын тооцоогоор' }
        : { key: 'payment', label: 'Төлбөр', state: paid ? 'done' : cancelled ? 'waiting' : 'active', detail: paid ? 'Төлөгдсөн' : awaitingCompany ? 'Байгууллагын менежер батлахыг хүлээж байна' : 'Төлбөр хүлээгдэж байна' },
    )
    if (design) {
      steps.push({ key: 'design', label: 'Загвар', state: designDone ? 'done' : 'active', detail: DESIGN_LABEL[design.status] || design.status })
    } else if (needsFile) {
      steps.push({ key: 'design', label: 'Эх файл', state: 'active', detail: status === 'file_rejected' ? 'Файл буцаагдсан — засаж оруулна уу' : 'Хэвлэх файлаа оруулна уу' })
    }
    const prodDetail = groups.length
      ? groups.length === 1
        ? GROUP_LABEL[groups[0].status] || groups[0].status
        : `${groups.filter((g) => g.status === 'ready').length}/${groups.length} хэсэг бэлэн`
      : undefined
    steps.push({ key: 'production', label: 'Үйлдвэрлэл', state: prodDone ? 'done' : prodStarted ? 'active' : 'waiting', detail: prodDone ? 'Бэлэн' : prodDetail })
    steps.push({
      key: 'delivery', label: 'Хүргэлт', state: delivered ? 'done' : dispatched ? 'active' : 'waiting',
      detail: delivery ? DELIVERY_LABEL[delivery.status] || delivery.status : dispatched ? 'Хүргэлтэд гарсан' : undefined,
    })

    // Одоо идэвхтэй алхмаас бусад дараагийнх нь «хүлээгдэж буй»; цуцлагдсан бол бүгд зогсоно
    let seenActive = false
    for (const s of steps) {
      if (cancelled && s.state !== 'done') s.state = 'waiting'
      else if (seenActive && s.state === 'active' && s.key !== 'payment') s.state = 'waiting'
      if (s.state === 'active') seenActive = true
    }
    // Бэлэн мөнгө/нэхэмжлэхээр: төлбөр хүлээгдэж байхад үйлдвэрлэл явж болно — тэр үед харуулна
    if (!paid && (prodStarted || dispatched) && !cancelled) {
      const p = steps.find((s) => s.key === 'production')!
      p.state = prodDone ? 'done' : 'active'
    }

    let action: ProgressAction | null = null
    if (!cancelled) {
      if (design && ['under_review', 'updated_version'].includes(design.status)) {
        action = { kind: 'approve_design', label: 'Загвараа харж батлах', href: `/dashboard/customer/design/${design.id}` }
      } else if (needsFile) {
        action = { kind: 'upload_file', label: 'Файл оруулах', href: `/dashboard/customer/orders/${o.id}/upload` }
      } else if (!paid && ['draft', 'quotation_sent', 'confirmed'].includes(status) && !['cash', 'bank', 'invoice', 'b2b_account'].includes(String(o.payment_method || ''))) {
        action = { kind: 'pay', label: 'Төлбөр төлөх', href: `/checkout/pay?orderId=${o.id}&amount=${Math.round(total)}` }
      } else if (dispatched && !delivered) {
        action = { kind: 'track', label: 'Хүргэлт хянах', href: `/track?order=${o.id}` }
      }
    }

    const current = cancelled ? null : steps.find((s) => s.state === 'active')
    const headline = cancelled
      ? 'Цуцлагдсан'
      : delivered
        ? 'Хүргэгдсэн'
        : current
          ? current.detail || current.label
          : 'Хүлээгдэж байна'

    const out: OrderProgress = {
      id: o.id, code, created_at: o.created_at, title, total, status, payment_status: String(o.payment_status || 'unpaid'),
      headline, steps, action,
    }
    if (staff) {
      const routed = new Set(groups.map((g) => g.id))
      out.staff = {
        vendors: groups.map((g: any) => {
          const subtotal = Number(g.subtotal) || 0
          return {
            group_id: g.id, name: vendorNames.get(g.vendor_id) || 'Үйлдвэр', status: g.status,
            items: items.filter((i) => i.vendor_group_id === g.id).length, subtotal,
            cost: g.cost_amount != null ? Math.round(Number(g.cost_amount)) : Math.round(subtotal * (1 - (vendorRates.get(g.vendor_id) ?? 15) / 100)),
            cost_source: g.cost_amount != null ? g.cost_source || 'rate' : null,
          }
        }),
        finance: undefined as any,
        design: design ? { id: design.id, status: design.status, designer: design.designer_name || null } : null,
        delivery: delivery ? { id: delivery.id, status: delivery.status, courier: delivery.courier_name || null } : null,
        unrouted: items.filter((i) => !i.vendor_group_id || !routed.has(i.vendor_group_id)).length,
      }
    }
    return out
  }

  /**
   * Админ: хугацааны ашгийн тайлан (төлөгдсөн захиалгаар). Үйлдвэрийн үнэ тогтоогүй хэсгийг
   * үйлдвэрийн шимтгэлийн хувиар тооцно.
   */
  async profitReport(from: Date, to: Date) {
    const m = this.groups.manager
    const rows: any[] = await m.query(`
      SELECT o.id, o.created_at, o.total_price::numeric AS revenue,
        COALESCE((SELECT SUM(COALESCE(g.cost_amount, g.subtotal * (1 - COALESCE(v.commission_rate, 15) / 100.0)))
                  FROM order_vendor_groups g LEFT JOIN vendors v ON v.id::text = g.vendor_id::text WHERE g.order_id::text = o.id::text), 0) AS vendor_cost,
        (SELECT COUNT(*) FROM order_vendor_groups g WHERE g.order_id::text = o.id::text) AS groups,
        (SELECT COUNT(*) FROM order_items i WHERE i.order_id::text = o.id::text AND i.vendor_group_id IS NULL) AS unrouted
      FROM orders o
      WHERE o.payment_status = 'paid' AND o.status <> 'cancelled' AND o.created_at >= $1 AND o.created_at < $2
      ORDER BY o.created_at DESC`, [from, to]).catch(() => [])
    const ids = rows.map((r) => String(r.id))
    // Нэмэлт зардал — хүснэгт тус бүрийг тусад нь (аль нэг нь байхгүй ч тайлан гарна)
    const byOrder = async (sql: string) => {
      if (!ids.length) return new Map<string, number>()
      const rs: any[] = await m.query(sql, [ids]).catch(() => [])
      return new Map(rs.map((x) => [String(x.order_id), Number(x.v) || 0]))
    }
    const [designFees, delivered, salesAmt, supplyAmt] = await Promise.all([
      byOrder(`SELECT order_id::text AS order_id, SUM(design_fee) AS v FROM design_requests WHERE order_id::text = ANY($1) AND status IN ('approved','in_production') GROUP BY 1`),
      byOrder(`SELECT "orderId"::text AS order_id, COUNT(*) AS v FROM delivery WHERE "orderId"::text = ANY($1) AND status = 'delivered' GROUP BY 1`),
      byOrder(`SELECT order_id::text AS order_id, SUM(commission_amount) AS v FROM sales_commissions WHERE order_id::text = ANY($1) AND status <> 'cancelled' GROUP BY 1`),
      byOrder(`SELECT order_id AS order_id, SUM(total) AS v FROM supply_requests WHERE order_id = ANY($1) AND status NOT IN ('rejected','cancelled') GROUP BY 1`),
    ])
    for (const r of rows) {
      r.designer_fee = designFees.get(String(r.id)) || 0
      r.delivered = delivered.get(String(r.id)) || 0
      r.sales = salesAmt.get(String(r.id)) || 0
      r.supply = supplyAmt.get(String(r.id)) || 0
    }
    const fee: any[] = await m.query(`SELECT value FROM settings WHERE key = 'courier_fee_per_delivery'`).catch(() => [])
    const courierFee = Number(fee[0]?.value) > 0 ? Number(fee[0].value) : 5000
    const orders = rows.map((r) => {
      const revenue = Number(r.revenue) || 0
      const vat = Math.round(revenue - revenue / 1.1)
      const vendor_cost = Math.round(Number(r.vendor_cost) || 0)
      const designer_fee = Math.round(Number(r.designer_fee) || 0)
      const courier_fee = Number(r.delivered) > 0 ? courierFee : 0
      const sales = Math.round(Number(r.sales) || 0)
      const supply_cost = Math.round(Number(r.supply) || 0)
      const profit = revenue - vat - vendor_cost - designer_fee - courier_fee - sales - supply_cost
      return {
        id: r.id, code: String(r.id).slice(0, 8).toUpperCase(), created_at: r.created_at, revenue, vat, vendor_cost, designer_fee,
        courier_fee, sales_commission: sales, supply_cost, profit, unrouted: Number(r.unrouted) > 0 || Number(r.groups) === 0,
      }
    })
    const sum = (k: keyof (typeof orders)[number]) => orders.reduce((s, o) => s + (Number(o[k]) || 0), 0)
    const totals = {
      orders: orders.length, revenue: sum('revenue'), vat: sum('vat'), vendor_cost: sum('vendor_cost'), designer_fee: sum('designer_fee'),
      courier_fee: sum('courier_fee'), sales_commission: sum('sales_commission'), supply_cost: sum('supply_cost'), profit: sum('profit'),
      unrouted_orders: orders.filter((o) => o.unrouted).length,
    }
    return { from, to, totals, orders: orders.slice(0, 200) }
  }
}
