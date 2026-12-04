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
    vendors: Array<{ name: string; status: string; items: number }>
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
    return (await this.build([order], staff))[0]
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
    if (staff && groups.length) {
      const vs = await this.groups.manager.getRepository(Vendor).find({ where: { id: In([...new Set(groups.map((g) => g.vendor_id))]) } })
      vs.forEach((v) => vendorNames.set(v.id, v.company_name))
    }
    return list.map((o) => this.one(o,
      items.filter((i) => i.order_id === o.id),
      groups.filter((g) => g.order_id === o.id),
      designs.filter((d) => d.order_id === o.id && d.status !== 'rejected').sort((a: any, b: any) => +new Date(b.created_at) - +new Date(a.created_at))[0] || null,
      deliveries.filter((d: any) => d.order?.id === o.id).sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))[0] || null,
      staff, vendorNames))
  }

  private one(o: any, items: OrderItem[], groups: OrderVendorGroup[], design: DesignRequest | null, delivery: Delivery | null, staff: boolean, vendorNames: Map<string, string>): OrderProgress {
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
    steps.push({ key: 'payment', label: 'Төлбөр', state: paid ? 'done' : cancelled ? 'waiting' : 'active', detail: paid ? 'Төлөгдсөн' : 'Төлбөр хүлээгдэж байна' })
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
      } else if (!paid && ['draft', 'quotation_sent', 'confirmed'].includes(status) && !['cash', 'bank', 'invoice'].includes(String(o.payment_method || ''))) {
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
        vendors: groups.map((g) => ({ name: vendorNames.get(g.vendor_id) || 'Үйлдвэр', status: g.status, items: items.filter((i) => i.vendor_group_id === g.id).length })),
        design: design ? { id: design.id, status: design.status, designer: design.designer_name || null } : null,
        delivery: delivery ? { id: delivery.id, status: delivery.status, courier: delivery.courier_name || null } : null,
        unrouted: items.filter((i) => !i.vendor_group_id || !routed.has(i.vendor_group_id)).length,
      }
    }
    return out
  }
}
