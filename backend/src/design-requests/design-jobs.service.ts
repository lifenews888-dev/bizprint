import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { IsNull, Not, Repository } from 'typeorm'
import { DesignRequest, DesignStatus } from './design-request.entity'
import { DesignRequestsService } from './design-requests.service'
import { Order } from '../orders/entities/order.entity'
import { OrderItem } from '../orders/entities/order-item.entity'
import { User } from '../users/user.entity'
import { SettingsService } from '../settings/settings.service'
import { NotificationService } from '../notifications/notification.service'
import { EventBusService } from '../events/event-bus.service'
import { BizEvent } from '../events/event-types'

const DEFAULT_DESIGNER_FEE = 15000

/**
 * «Загвар гаргуулах» → дизайнерын ажил.
 *
 * Захиалга баталгаажмагц (төлбөр орсон эсвэл ажилтан баталгаажуулсан) «Загвар гаргуулах»
 * сонгосон мөр бүхий захиалгад нэг дизайны ажил (DesignRequest) үүсгэж, дизайнеруудад мэдэгдэнэ.
 * Дизайнер «Авах» дарж өөртөө авна → хувилбар илгээнэ → үйлчлүүлэгч батална → батлагдсан файл
 * үйлдвэрт очно (VendorRoutingService DESIGN_APPROVED-ийг сонсоно), дизайнерт хөлс орно.
 */
@Injectable()
export class DesignJobsService implements OnModuleInit {
  private readonly logger = new Logger(DesignJobsService.name)
  private readonly inflight = new Map<string, Promise<DesignRequest | null>>()

  constructor(
    @InjectRepository(DesignRequest) private readonly repo: Repository<DesignRequest>,
    @InjectRepository(Order) private readonly orders: Repository<Order>,
    @InjectRepository(OrderItem) private readonly items: Repository<OrderItem>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly designs: DesignRequestsService,
    private readonly settings: SettingsService,
    private readonly notifications: NotificationService,
    private readonly eventBus: EventBusService,
  ) {}

  onModuleInit() {
    this.eventBus.on(BizEvent.ORDER_STATUS_UPDATED, (p: any) => {
      if (p?.orderId && String(p?.status) === 'confirmed') {
        this.createForOrder(p.orderId).catch((e) => this.logger.warn(`design job for ${p.orderId} failed: ${e.message}`))
      }
    })
  }

  /** Захиалгад дизайны ажил хэрэгтэй бол нэг удаа үүсгэнэ (давтан дуудахад шинээр үүсгэхгүй) */
  createForOrder(orderId: string): Promise<DesignRequest | null> {
    const running = this.inflight.get(orderId)
    if (running) return running
    const p = this.doCreate(orderId).finally(() => this.inflight.delete(orderId))
    this.inflight.set(orderId, p)
    return p
  }

  private async doCreate(orderId: string): Promise<DesignRequest | null> {
    const order: any = await this.orders.findOne({ where: { id: orderId } })
    if (!order || order.status === 'cancelled') return null
    const existing = await this.repo.findOne({ where: { order_id: orderId, status: Not(DesignStatus.REJECTED) } })
    if (existing) return existing

    const lines = await this.items.find({ where: { order_id: orderId } })
    const designLines = lines.filter((l: any) => l.specs?.artwork?.mode === 'design')
    const brief = order.options?.design_request
    if (!designLines.length && !brief) return null

    const name = (l: any) => String(l.specs?.product_name || l.specs?.name || order.product_name || 'Бүтээгдэхүүн')
    const parts: string[] = []
    for (const l of designLines as any[]) {
      const a = l.specs?.artwork || {}
      parts.push([`• ${name(l)} × ${l.quantity}`, l.specs?.description, a.note ? `Хүсэлт: ${a.note}` : '', a.contact ? `Холбоо: ${a.contact}` : '']
        .filter(Boolean).join('\n  '))
    }
    if (brief) {
      parts.push([brief.brand_text ? `Гарах нэр/текст: ${brief.brand_text}` : '', brief.logo_url ? `Лого: ${brief.logo_url}` : '', brief.notes ? `Тайлбар: ${brief.notes}` : '']
        .filter(Boolean).join('\n'))
    }

    const fee = await this.fee()
    const dr = await this.designs.create({
      order_id: orderId,
      customer_id: order.customer_id || undefined,
      customer_name: order.customer_name || undefined,
      customer_email: brief?.email || order.customer_email || undefined,
      customer_phone: order.customer_phone || undefined,
      product_name: designLines.length ? designLines.map(name).join(', ').slice(0, 250) : order.product_name || 'Загвар',
      requirements: parts.join('\n\n').slice(0, 5000),
      deadline: order.deadline || undefined,
      design_fee: fee,
    } as any)

    await this.notifyNew(dr, fee, `#${orderId.slice(0, 8).toUpperCase()}`, { order_id: orderId })
    this.logger.log(`Design job ${dr.id} created for order ${orderId}`)
    return dr
  }

  /**
   * Эх бэлтгэлийн бриф (/brief, хэвлэл бүтээгч) → дизайнерын самбар. Захиалгагүй тул order_id хоосон;
   * үйлчлүүлэгчийн мэдээлэл, бүх хариулт requirements-д орно.
   */
  async createFromBrief(b: {
    code: string; customer_id?: string | null; name?: string; phone?: string; email?: string | null
    product?: string; deadline?: string | null; requirements: string
  }): Promise<DesignRequest> {
    const fee = await this.fee()
    const dr = await this.designs.create({
      order_id: '',
      customer_id: b.customer_id || undefined,
      customer_name: b.name || undefined,
      customer_email: b.email || undefined,
      customer_phone: b.phone || undefined,
      product_name: String(b.product || 'Эх бэлтгэл').slice(0, 250),
      requirements: b.requirements.slice(0, 5000),
      notes: `Бриф ${b.code}`,
      deadline: b.deadline || undefined,
      design_fee: fee,
    } as any)
    await this.notifyNew(dr, fee, b.code, { brief_code: b.code })
    this.logger.log(`Design job ${dr.id} created from brief ${b.code}`)
    return dr
  }

  private async notifyNew(dr: DesignRequest, fee: number, ref: string, extra: Record<string, any>) {
    const designers = await this.users.find({ where: { role: 'designer', is_active: true } as any, select: ['id'] as any }).catch(() => [])
    for (const d of designers) {
      this.notifications.create({
        user_id: d.id,
        type: 'design' as any,
        title: 'Шинэ загварын ажил',
        message: `${dr.product_name} · ${fee.toLocaleString('en-US')}₮`,
        data: { design_request_id: dr.id },
      }).catch(() => {})
    }
    this.notifications.create({
      user_id: 'admin', type: 'design' as any,
      title: `Загварын ажил үүслээ: ${ref}`,
      message: designers.length ? `${designers.length} дизайнерт мэдэгдлээ` : 'Дизайнер бүртгэлгүй — гараар оноо',
      data: { design_request_id: dr.id, ...extra },
    }).catch(() => {})
  }

  /** Дизайнер чөлөөт ажлыг өөртөө авна (нэг л дизайнер авна) */
  async claim(id: string, user: { id: string; role?: string; full_name?: string; phone?: string }) {
    if (!['designer', 'admin', 'superadmin'].includes(String(user?.role))) throw new ForbiddenException('Зөвхөн дизайнер авна')
    const res = await this.repo.update({ id, designer_id: IsNull(), status: DesignStatus.PENDING }, { designer_id: user.id } as any)
    if (!res.affected) {
      const dr = await this.repo.findOne({ where: { id } })
      if (!dr) throw new NotFoundException('Олдсонгүй')
      throw new BadRequestException('Энэ ажлыг өөр дизайнер авсан байна')
    }
    const me = await this.users.findOne({ where: { id: user.id } }).catch(() => null)
    return this.designs.assign(id, user.id, (me as any)?.full_name || user.full_name || 'Дизайнер', (me as any)?.phone || undefined)
  }

  /** Дизайнерын самбар: чөлөөт ажил + өөрийн ажил */
  async board(designerId: string) {
    const [open, mine] = await Promise.all([
      this.repo.find({ where: { status: DesignStatus.PENDING, designer_id: IsNull() }, order: { created_at: 'ASC' } }),
      this.repo.find({ where: { designer_id: designerId }, order: { updated_at: 'DESC' } as any }),
    ])
    // Дизайнерт үйлчлүүлэгчийн утас, имэйл хэрэггүй — харилцаа сэтгэгдэл/Zoom-оор явна
    const safe = (d: DesignRequest) => ({
      id: d.id, order_id: d.order_id, code: d.order_id ? d.order_id.slice(0, 8).toUpperCase() : d.id.slice(0, 8).toUpperCase(),
      status: d.status, product_name: d.product_name, requirements: d.requirements, deadline: d.deadline,
      design_fee: Number(d.design_fee) || 0, current_version: d.current_version, preview_url: d.preview_url, file_url: d.file_url,
      customer_name: d.customer_name ? String(d.customer_name).split(' ')[0] : null,
      created_at: (d as any).created_at, updated_at: (d as any).updated_at, mine: d.designer_id === designerId,
    })
    return { open: open.map(safe), mine: mine.map(safe) }
  }

  private async fee(): Promise<number> {
    const v = await this.settings.get('designer_fee_per_job').catch(() => null)
    const n = v ? parseFloat(v) : NaN
    return Number.isFinite(n) && n > 0 ? n : DEFAULT_DESIGNER_FEE
  }
}
