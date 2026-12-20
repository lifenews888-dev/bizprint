import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { In, Repository } from 'typeorm'
import { Order } from './entities/order.entity'
import { OrderItem } from './entities/order-item.entity'
import { OrderVendorGroup } from './entities/order-vendor-group.entity'
import { Vendor } from '../vendors/vendor.entity'
import { MailService } from '../mail/mail.service'
import { EventBusService } from '../events/event-bus.service'
import { BizEvent } from '../events/event-types'
import { Setting } from '../settings/settings.entity'
import { CommissionLog } from '../commission/commission.entity'
import { NotificationService } from '../notifications/notification.service'
import { OrdersService } from './order.service'
import { OrderStatus } from './entities/order.entity'
import { districtPoint, distanceKm, validPoint, type GeoPoint } from '../common/ub-districts'

/**
 * Захиалгын мөр бүрийг түнш үйлдвэрт хуваарилна (каталогийн төрөл → үйлдвэр).
 *
 * Хуваарилалтын дүрэм админд тохируулагдана: settings.vendor_routing =
 *   { "types": { "<төрлийн slug>": "<vendor id>" }, "categories": { "<ангиллын slug>": "<vendor id>" } }
 * Төрлийн дүрэм ангиллын дүрмээс давуу. Дүрэмгүй мөр хуваарилагдахгүй — админ гараар ононо.
 *
 * Хэзээ: захиалга «Баталгаажсан» болох үед (бэлэн — ажилтан баталгаажуулсны дараа, онлайн — төлбөр
 * орсны дараа). Төлбөр орох үед PaymentService.markOrderPaid ORDER_PAID-аас ӨМНӨ дуудна, ингэснээр
 * үйлдвэрийн комисс (CommissionService) хуваарилсан бүлгүүдээр үүснэ.
 */
const ROUTING_KEY = 'vendor_routing'
export const GROUP_FLOW = ['pending', 'accepted', 'in_production', 'ready'] as const

/**
 * cost_rates — төрөл бүрийн үйлдвэрийн үнэ, үйлчлүүлэгчийн үнийн хувиар (жишээ нь 70 → үйлдвэрт 70%,
 * BizPrint-д 30%). Тохируулаагүй бол үйлдвэрийн commission_rate-аар (100 − шимтгэл).
 */
export type VendorRouting = { types: Record<string, string>; categories: Record<string, string>; cost_rates: Record<string, number> }

@Injectable()
export class VendorRoutingService implements OnModuleInit {
  private readonly logger = new Logger(VendorRoutingService.name)
  /** нэг захиалгыг зэрэг хоёр удаа хуваарилахаас сэргийлнэ (event + шууд дуудлага) */
  private readonly inflight = new Map<string, Promise<RouteResult>>()

  constructor(
    @InjectRepository(Order) private readonly orders: Repository<Order>,
    @InjectRepository(OrderItem) private readonly items: Repository<OrderItem>,
    @InjectRepository(OrderVendorGroup) private readonly groups: Repository<OrderVendorGroup>,
    private readonly mail: MailService,
    private readonly eventBus: EventBusService,
    private readonly ordersService: OrdersService,
    private readonly notifications: NotificationService,
  ) {}

  onModuleInit() {
    // Бэлэн/дансны захиалгыг ажилтан «Баталгаажсан» болгомогц үйлдвэрт очно (төлбөр авахаас өмнө хэвлэлд ордог)
    this.eventBus.on(BizEvent.ORDER_STATUS_UPDATED, (p: any) => {
      if (p?.orderId && String(p?.status) === 'confirmed') {
        this.routeOrder(p.orderId).catch((e) => this.logger.warn(`routeOrder(${p.orderId}) failed: ${e.message}`))
      }
    })
    this.eventBus.on(BizEvent.DESIGN_APPROVED, (p: any) => {
      if (p?.orderId && p?.fileUrl) {
        this.attachApprovedDesign(p.orderId, p.fileUrl, p.versionNumber).catch((e) => this.logger.warn(`attach design to ${p.orderId} failed: ${e.message}`))
      }
    })
  }

  /**
   * Дизайнерын загвар батлагдмагц «Загвар гаргуулах» мөрүүдэд батлагдсан файлыг хавсаргаж,
   * тэдгээр мөрийг авсан үйлдвэрт мэдэгдэнэ (одоо хэвлэж болно).
   */
  async attachApprovedDesign(orderId: string, fileUrl: string, version?: number) {
    if (!orderId || !fileUrl) return { updated: 0 }
    const lines = await this.items.find({ where: { order_id: orderId } })
    const target = lines.filter((l: any) => l.specs?.artwork?.mode === 'design')
    if (!target.length) return { updated: 0 }
    const name = `Батлагдсан загвар${version ? ` v${version}` : ''}`
    for (const l of target as any[]) {
      const a = l.specs.artwork
      const files = [...(a.files || []).filter((f: any) => f?.url !== fileUrl), { url: fileUrl, name, size: 0 }]
      await this.items.update(l.id, { specs: { ...l.specs, artwork: { ...a, mode: 'ready', designed: true, files } } } as any)
    }
    const order = await this.orders.findOne({ where: { id: orderId } })
    const groupIds = [...new Set(target.map((l: any) => l.vendor_group_id).filter(Boolean))] as string[]
    if (order && groupIds.length) {
      const groups = await this.groups.find({ where: { id: In(groupIds) } })
      const vendors = await this.groups.manager.getRepository(Vendor).find({ where: { id: In(groups.map((g) => g.vendor_id)) } })
      for (const v of vendors) {
        const vLines = (await this.items.find({ where: { order_id: orderId } })).filter((l: any) => groups.some((g) => g.id === l.vendor_group_id && g.vendor_id === v.id))
        await this.notifyVendor(order, v, vLines, 'Загвар батлагдлаа — эх файл хавсаргав, хэвлэлд оруулж болно.')
      }
    }
    return { updated: target.length }
  }

  /**
   * Сувагт (Yria г.м.) батлагдсан хэвлэх эх файлыг захиалгын бүх мөрөнд «файл бэлэн» болгон хавсаргана.
   * Үйлдвэрт очих имэйлд (notifyVendor) эдгээр файл орно. Давхар url нэмэхгүй.
   */
  async attachArtworkFiles(orderId: string, files: Array<{ url: string; name?: string }>) {
    const clean = (files || []).filter((f) => f && /^https:\/\//.test(String(f.url || ''))).slice(0, 20)
    if (!orderId || !clean.length) return { updated: 0 }
    const lines = await this.items.find({ where: { order_id: orderId } })
    for (const l of lines as any[]) {
      const specs = l.specs || {}
      const a = specs.artwork || {}
      const prev = Array.isArray(a.files) ? a.files : []
      const urls = new Set(prev.map((f: any) => f?.url))
      const add = clean.filter((f) => !urls.has(f.url)).map((f) => ({ url: f.url, name: String(f.name || 'Батлагдсан эх файл').slice(0, 200), size: 0 }))
      await this.items.update(l.id, { specs: { ...specs, artwork: { ...a, mode: 'ready', approved: true, files: [...prev, ...add] } } } as any)
    }
    return { updated: lines.length }
  }

  /** Хуваарилагдсан үйлдвэр бүрт захиалгын мөрүүдийг (файлтай нь) дахин мэдэгдэнэ */
  async notifyAssignedVendors(orderId: string, lead: string) {
    const order = await this.orders.findOne({ where: { id: orderId } })
    if (!order) return { notified: 0 }
    const groups = await this.groups.find({ where: { order_id: orderId } })
    if (!groups.length) return { notified: 0 }
    const vendors = await this.groups.manager.getRepository(Vendor).find({ where: { id: In(groups.map((g) => g.vendor_id)) } })
    const lines = await this.items.find({ where: { order_id: orderId } })
    let n = 0
    for (const v of vendors) {
      const gIds = new Set(groups.filter((g) => g.vendor_id === v.id).map((g) => g.id))
      const vLines = lines.filter((l: any) => gIds.has(l.vendor_group_id))
      if (!vLines.length) continue
      await this.notifyVendor(order, v, vLines, lead)
      n++
    }
    return { notified: n }
  }

  /**
   * Админ: үйлдвэрийн үнийн санал ирмэгц хэсгийн бодит үнийг оруулна. Олгогдоогүй (pending)
   * комиссыг шинэчилнэ; олгосон бол өөрчлөхгүй.
   */
  async setGroupCost(groupId: string, amount: number) {
    const g = await this.groups.findOne({ where: { id: groupId } })
    if (!g) throw new NotFoundException('Олдсонгүй')
    const cost = Math.round(Number(amount))
    if (!Number.isFinite(cost) || cost < 0) throw new BadRequestException('Дүн буруу')
    const gross = Number(g.subtotal) || 0
    const vendor = await this.groups.manager.getRepository(Vendor).findOne({ where: { id: g.vendor_id } })
    const commissionRepo = this.groups.manager.getRepository(CommissionLog)
    const row: any = await commissionRepo.findOne({ where: { order_id: g.order_id, vendor_id: vendor?.user_id || g.vendor_id } }).catch(() => null)
    if (row && row.status !== 'pending') throw new BadRequestException('Үйлдвэрийн мөнгө олгогдсон тул өөрчлөх боломжгүй')
    await this.groups.update(g.id, { cost_amount: cost, cost_source: 'manual' } as any)
    if (row) {
      const commission = gross - cost
      await commissionRepo.update(row.id, {
        net_amount: cost,
        commission_amount: commission,
        commission_rate: gross > 0 ? Math.round((commission / gross) * 10000) / 100 : 0,
      })
    }
    return { id: g.id, cost_amount: cost, margin: gross - cost }
  }

  async getRouting(): Promise<VendorRouting> {
    const row = await this.orders.manager.getRepository(Setting).findOne({ where: { key: ROUTING_KEY } }).catch(() => null)
    return parseRouting(row?.value)
  }

  /** Админ: дүрэм хадгалах. Байхгүй үйлдвэрийн id-тай мөрийг хаяна. */
  async saveRouting(input: unknown): Promise<VendorRouting> {
    const routing = parseRouting(input)
    const ids = [...new Set([...Object.values(routing.types), ...Object.values(routing.categories)])]
    const known = new Set(ids.length ? (await this.orders.manager.getRepository(Vendor).find({ where: { id: In(ids) }, select: ['id'] })).map((v) => v.id) : [])
    const keep = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).filter(([, id]) => known.has(id)))
    const clean = { types: keep(routing.types), categories: keep(routing.categories), cost_rates: routing.cost_rates }
    const repo = this.orders.manager.getRepository(Setting)
    const row = await repo.findOne({ where: { key: ROUTING_KEY } })
    const value = JSON.stringify(clean)
    if (row) await repo.update(row.id, { value, type: 'json' })
    else await repo.save(repo.create({ key: ROUTING_KEY, value, type: 'json', label: 'Түнш үйлдвэрийн хуваарилалт' }))
    return clean
  }

  /** Админ: хуваарилалтын самбарт харуулах үйлдвэрүүд */
  async listVendors() {
    const rows = await this.orders.manager.getRepository(Vendor).find({ order: { company_name: 'ASC' } as any })
    return rows.map((v: any) => ({
      id: v.id,
      company_name: v.company_name,
      contact_email: v.contact_email || null,
      phone: v.phone || null,
      status: v.status,
      accepts_orders: v.accepts_orders !== false,
    }))
  }

  /** Админ: захиалгыг дахин хуваарилах (хуваарилагдаагүй бол) */
  async previewOrder(orderId: string) {
    const lines = await this.items.find({ where: { order_id: orderId } })
    const plan = planRouting(lines, await this.getRouting())
    return {
      vendors: [...plan.byVendor.entries()].map(([vendorId, l]) => ({ vendorId, items: l.map((x) => x.id) })),
      unrouted: plan.unrouted.map((x) => x.id),
    }
  }

  routeOrder(orderId: string): Promise<RouteResult> {
    const running = this.inflight.get(orderId)
    if (running) return running
    const p = this.doRoute(orderId).finally(() => this.inflight.delete(orderId))
    this.inflight.set(orderId, p)
    return p
  }

  private async doRoute(orderId: string): Promise<RouteResult> {
    const order = await this.orders.findOne({ where: { id: orderId } })
    if (!order) return { routed: 0, unrouted: 0, vendors: [], skipped: 'not_found' }
    if (order.status === 'cancelled') return { routed: 0, unrouted: 0, vendors: [], skipped: 'cancelled' }

    // Хэвлэлийн хаалт: сувагт эх файл батлагдаагүй (PaymentService.releaseProduction хүлээнэ)
    if ((order as any).options?.production_hold === true) return { routed: 0, unrouted: 0, vendors: [], skipped: 'production_hold' }

    const existing = await this.groups.count({ where: { order_id: orderId } })
    if (existing > 0) return { routed: 0, unrouted: 0, vendors: [], skipped: 'already_routed' }

    const lines = await this.items.find({ where: { order_id: orderId } })
    if (!lines.length) return { routed: 0, unrouted: 0, vendors: [], skipped: 'no_items' }

    const routing = await this.getRouting()
    const plan = planRouting(lines, routing)
    // Дүрэмгүй мөрийг тухайн барааг хийдэг (services), захиалагчид хамгийн ойр, ачаалал багатай үйлдвэрт автоматаар
    await this.autoByLocation(order, plan)
    const vendorIds = [...plan.byVendor.keys()]
    if (!vendorIds.length) {
      this.logger.warn(`Order ${orderId}: ${lines.length} мөрд хуваарилалтын дүрэм алга — админ гараар ононо`)
      return { routed: 0, unrouted: plan.unrouted.length, vendors: [] }
    }

    const vendors = await this.groups.manager.getRepository(Vendor).find({ where: { id: In(vendorIds) } })
    const known = new Map(vendors.map((v) => [v.id, v]))

    const created: Array<{ vendor: Vendor; group: OrderVendorGroup; lines: OrderItem[] }> = []
    for (const [vendorId, vLines] of plan.byVendor) {
      const vendor = known.get(vendorId)
      if (!vendor) {
        this.logger.warn(`Order ${orderId}: дүрэмд заасан үйлдвэр ${vendorId} олдсонгүй`)
        plan.unrouted.push(...vLines)
        continue
      }
      const group = await this.groups.save(this.groups.create({
        order_id: orderId,
        vendor_id: vendorId,
        subtotal: vLines.reduce((s, l) => s + (Number(l.total_price) || 0), 0),
        cost_amount: vLines.reduce((s, l) => s + lineCost(l, routing, vendor.commission_rate), 0),
        cost_source: 'rate',
        status: 'pending',
        assigned_at: new Date(),
      }))
      await this.items.update({ id: In(vLines.map((l) => l.id)) }, { vendor_group_id: group.id })
      created.push({ vendor, group, lines: vLines })
    }

    // Нэг үйлдвэр бүх мөрийг авсан бол хуучин factory_id талбарыг бас бөглөнө (үйлдвэрийн самбар, тайлан)
    if (created.length === 1 && plan.unrouted.length === 0) {
      await this.orders.update(orderId, { factory_id: created[0].vendor.id } as any)
    }

    for (const c of created) {
      await this.notifyVendor(order, c.vendor, c.lines)
      this.eventBus.emit(BizEvent.JOB_ASSIGNED, { orderId, vendorId: c.vendor.id, groupId: c.group.id })
    }

    this.logger.log(`Order ${orderId} routed → ${created.map((c) => c.vendor.company_name).join(', ')}${plan.unrouted.length ? ` · гараар: ${plan.unrouted.length}` : ''}`)
    return { routed: created.reduce((s, c) => s + c.lines.length, 0), unrouted: plan.unrouted.length, vendors: created.map((c) => c.vendor.company_name) }
  }

  /**
   * Байршлаар автоматаар оноох: идэвхтэй, захиалга авч буй, тухайн төрлийн бараа (services-д slug) хийдэг үйлдвэрүүдээс
   * захиалагчийн хүргэлтийн цэг (GPS эсвэл дүүрэг) хүртэл хамгийн ойр, ачаалал багатай, оноо өндөрийг сонгоно.
   * Дүрмээр (админы vendor_routing) оноосон мөр давуу. Тохирох үйлдвэр байхгүй мөр BizPrint-д (гараар) үлдэнэ.
   */
  private async autoByLocation(order: Order, plan: { byVendor: Map<string, any[]>; unrouted: any[] }) {
    if (!plan.unrouted.length) return
    const pool = (await this.orders.manager.getRepository(Vendor).find({ where: { status: 'active' as any } }))
      .filter((v: any) => v.accepts_orders !== false && Array.isArray(v.services) && v.services.length)
    if (!pool.length) return
    const o: any = order
    const origin: GeoPoint | null = validPoint(o.delivery_lat, o.delivery_lng) || districtPoint(o.delivery_district) || districtPoint(o.options?.shipping_address)
    const left: any[] = []
    for (const l of plan.unrouted) {
      const type = String(l.specs?.catalog?.type || '')
      const cands = type ? pool.filter((v: any) => v.services.includes(type) || v.services.includes('all')) : []
      if (!cands.length) { left.push(l); continue }
      const ranked = cands.map((v: any) => {
        const vp = validPoint(v.latitude, v.longitude)
        const km = origin && vp ? distanceKm(origin, vp) : 15 // байршил тодорхойгүй бол дундаж
        const load = v.capacity_per_day > 0 ? Math.min(2, (Number(v.current_load) || 0) / v.capacity_per_day) : 1
        return { v, km, rank: km + load * 10 - (Number(v.score) || 50) / 20 }
      }).sort((a, b) => a.rank - b.rank)
      const best = ranked[0]
      if (!plan.byVendor.has(best.v.id)) plan.byVendor.set(best.v.id, [])
      plan.byVendor.get(best.v.id)!.push(l)
      this.logger.log(`Order ${order.id}: «${type}» → ${best.v.company_name} (байршлаар, ${best.km.toFixed(1)} км)`)
    }
    plan.unrouted.splice(0, plan.unrouted.length, ...left)
    if (plan.byVendor.size === 1) {
      const [vid] = [...plan.byVendor.keys()]
      await this.orders.update(order.id, { assigned_vendor_id: vid } as any).catch(() => {})
    }
  }

  /**
   * Үйлдвэр өөрийн хэсгийн төлвийг шинэчилнэ: pending → accepted → in_production → ready.
   * Захиалгын ерөнхий төлөв: эхний үйлдвэр үйлдвэрлэлд ормогц «Үйлдвэрлэлд», бүх үйлдвэр бэлэн
   * болмогц «Боловсруулалт» (хүргэлтэд гаргахад бэлэн) — админд мэдэгдэнэ.
   */
  async setGroupStatus(vendorUserId: string, groupId: string, next: string) {
    if (!GROUP_FLOW.includes(next as any) || next === 'pending') throw new BadRequestException('Буруу төлөв')
    const group = await this.groups.findOne({ where: { id: groupId } })
    if (!group) throw new NotFoundException('Олдсонгүй')
    const vendor = await this.groups.manager.getRepository(Vendor).findOne({ where: { user_id: vendorUserId } as any })
    if (!vendor || vendor.id !== group.vendor_id) throw new ForbiddenException('Энэ ажил танд оноогдоогүй')
    const order = await this.orders.findOne({ where: { id: group.order_id } })
    if (!order || order.status === OrderStatus.CANCELLED) throw new BadRequestException('Захиалга цуцлагдсан')
    const from = GROUP_FLOW.indexOf(group.status as any)
    if (GROUP_FLOW.indexOf(next as any) !== from + 1) throw new BadRequestException('Дарааллаар нь шилжүүлнэ үү')

    await this.groups.update(group.id, { status: next, ...(next === 'ready' ? { completed_at: new Date() } : {}) } as any)

    // Захиалгын ерөнхий төлөв (төлөвийн машиныг зөрчихгүй — зөвшөөрөгдсөн алхмаар)
    try {
      if (next === 'in_production' && order.status === OrderStatus.CONFIRMED) {
        await this.ordersService.updateStatus(order.id, OrderStatus.IN_PRODUCTION)
      }
      if (next === 'ready') {
        const all = await this.groups.find({ where: { order_id: order.id } })
        if (all.every((g) => (g.id === group.id ? 'ready' : g.status) === 'ready')) {
          const fresh = await this.orders.findOne({ where: { id: order.id } })
          if (fresh?.status === OrderStatus.CONFIRMED) await this.ordersService.updateStatus(order.id, OrderStatus.IN_PRODUCTION)
          const again = await this.orders.findOne({ where: { id: order.id } })
          if (again?.status === OrderStatus.IN_PRODUCTION) await this.ordersService.updateStatus(order.id, OrderStatus.FINISHING)
          await this.notifications.create({
            user_id: 'admin', type: 'order' as any,
            title: `Үйлдвэрлэл бэлэн: #${order.id.slice(0, 8).toUpperCase()}`,
            message: 'Бүх үйлдвэр бэлэн боллоо — хүргэлтэд гаргана уу',
            data: { order_id: order.id },
          }).catch(() => {})
        }
      }
    } catch (e: any) {
      this.logger.warn(`Order ${order.id} status sync after vendor update failed: ${String(e?.message || e).slice(0, 200)}`)
    }
    return { id: group.id, status: next }
  }

  /** Үйлдвэрт: юу хэвлэх, хэдийг, эх файл. Хэрэглэгчийн төлсөн үнийг харуулахгүй. */
  private async notifyVendor(order: Order, vendor: Vendor, lines: OrderItem[], lead?: string) {
    if (!vendor.contact_email) return
    const name = (l: OrderItem) => String(l.specs?.product_name || l.specs?.name || 'Бүтээгдэхүүн')
    const products = lines.map((l) => `${name(l)} × ${l.quantity}`).join(', ')
    const files = lines.flatMap((l) => (l.specs?.artwork?.files || []) as Array<{ url?: string }>).map((f) => f?.url).filter(Boolean) as string[]
    const base = (process.env.BACKEND_URL || 'https://api.bizprint.mn').replace(/\/+$/, '')
    const abs = (u: string) => (/^https?:\/\//.test(u) ? u : `${base}${u.startsWith('/') ? '' : '/'}${u}`)
    const notes = lines
      .map((l) => {
        const a = l.specs?.artwork
        const mode = a?.mode === 'ready' ? 'файл бэлэн' : a?.mode === 'design' ? 'BizPrint загвар гаргана' : a?.mode === 'chat' ? 'BizPrint файл бэлтгэнэ' : a?.mode === 'later' ? 'файл дараа ирнэ' : ''
        const desc = String(l.specs?.description || '').slice(0, 300)
        return [name(l), desc, mode].filter(Boolean).map(esc).join(' — ')
      })
      .concat(files.length > 1 ? files.slice(1).map((u) => `Файл: ${esc(abs(u))}`) : [])
      .join('<br>')
    const fullNotes = lead ? `<strong>${esc(lead)}</strong><br>${notes}` : notes
    await this.mail.sendVendorOrderAssigned({
      to: vendor.contact_email,
      vendorName: vendor.company_name,
      orderId: order.id,
      productName: products,
      quantity: lines.reduce((s, l) => s + (Number(l.quantity) || 0), 0),
      customerName: 'BizPrint',
      fileUrl: files[0] ? abs(files[0]) : undefined,
      notes: fullNotes,
    }).catch((e) => this.logger.warn(`Vendor email to ${vendor.company_name} failed: ${e.message}`))
  }
}

const esc = (v: string) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string))

export type RouteResult = { routed: number; unrouted: number; vendors: string[]; skipped?: string }

export function parseRouting(raw: unknown): VendorRouting {
  let v: any = raw
  if (typeof raw === 'string') { try { v = JSON.parse(raw) } catch { v = null } }
  const clean = (o: any) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, x]) => k && typeof x === 'string' && x)) as Record<string, string>
  const rates = Object.fromEntries(
    Object.entries(v?.cost_rates && typeof v.cost_rates === 'object' ? v.cost_rates : {})
      .map(([k, x]) => [k, Number(x)] as const)
      .filter(([k, x]) => k && Number.isFinite(x) && x > 0 && x <= 100),
  ) as Record<string, number>
  return { types: clean(v?.types), categories: clean(v?.categories), cost_rates: rates }
}

/** Мөрийн үйлдвэрийн үнэ: төрлийн хувь, эсвэл үйлдвэрийн шимтгэлээр */
export function lineCost(line: { total_price?: any; specs?: any }, routing: VendorRouting, vendorCommissionRate?: number | null): number {
  const total = Number(line.total_price) || 0
  const type = String(line.specs?.catalog?.type || '')
  const pct = routing.cost_rates[type] ?? (100 - (vendorCommissionRate != null ? Number(vendorCommissionRate) : 15))
  return Math.round((total * pct) / 100)
}

/** Мөр бүрийн үйлдвэр: төрлийн дүрэм → ангиллын дүрэм. Дүрэмгүй бол unrouted. */
export function planRouting(lines: Array<Pick<OrderItem, 'id' | 'specs'>> & any[], routing: VendorRouting) {
  const byVendor = new Map<string, any[]>()
  const unrouted: any[] = []
  for (const l of lines) {
    const type = String(l.specs?.catalog?.type || '')
    const cat = String(l.specs?.catalog?.cat || '')
    const vendorId = (type && routing.types[type]) || (cat && routing.categories[cat]) || ''
    if (!vendorId) { unrouted.push(l); continue }
    if (!byVendor.has(vendorId)) byVendor.set(vendorId, [])
    byVendor.get(vendorId)!.push(l)
  }
  return { byVendor, unrouted }
}
