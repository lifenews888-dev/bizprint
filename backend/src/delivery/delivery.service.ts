import { Injectable, NotFoundException, Logger, Inject, forwardRef, OnModuleInit, ForbiddenException, BadRequestException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { In, Repository } from 'typeorm'
import { Delivery, DeliveryStatus } from './delivery.entity'
import { Order } from '../orders/entities/order.entity'
import { User } from '../users/user.entity'
import { MailService } from '../mail/mail.service'
import { WalletService } from '../wallet/wallet.service'
import { SettingsService } from '../settings/settings.service'
import { WebhookService } from './webhook.service'
import { DeliveryGateway } from './delivery.gateway'
import { NotificationService } from '../notifications/notification.service'
import { EventBusService } from '../events/event-bus.service'
import { BizEvent } from '../events/event-types'

const DEFAULT_COURIER_FEE = 5000
const DEFAULT_TAX_PERCENT = 10

const ACTIVE = [DeliveryStatus.ASSIGNED, DeliveryStatus.PICKED_UP, DeliveryStatus.ON_THE_WAY, DeliveryStatus.IN_TRANSIT]
/** Хүргэгчийн алхам: авсан → замд → хүргэсэн (эсвэл хүргэж чадсангүй) */
const COURIER_NEXT: Partial<Record<DeliveryStatus, DeliveryStatus[]>> = {
  [DeliveryStatus.ASSIGNED]: [DeliveryStatus.PICKED_UP],
  [DeliveryStatus.PICKED_UP]: [DeliveryStatus.ON_THE_WAY, DeliveryStatus.FAILED],
  [DeliveryStatus.ON_THE_WAY]: [DeliveryStatus.DELIVERED, DeliveryStatus.FAILED],
  [DeliveryStatus.IN_TRANSIT]: [DeliveryStatus.DELIVERED, DeliveryStatus.FAILED],
}

@Injectable()
export class DeliveryService implements OnModuleInit {
  private readonly logger = new Logger(DeliveryService.name)

  constructor(
    @InjectRepository(Delivery)
    private repo: Repository<Delivery>,
    @InjectRepository(Order)
    private orderRepo: Repository<Order>,
    @InjectRepository(User)
    private userRepo: Repository<User>,
    private mailService: MailService,
    private walletService: WalletService,
    private settingsService: SettingsService,
    private webhookService: WebhookService,
    @Inject(forwardRef(() => DeliveryGateway))
    private deliveryGateway: DeliveryGateway,
    private notificationService: NotificationService,
    private readonly eventBus: EventBusService,
  ) {}

  onModuleInit() {
    // When an order is dispatched (vendor finished + handed off to courier),
    // make sure a Delivery row exists and is assigned to a courier. This
    // closes the previously-broken handoff where vendors could mark an
    // order DISPATCHED but no one was actually told to pick it up.
    this.eventBus.on(BizEvent.ORDER_STATUS_UPDATED, (payload: any) => {
      if (payload?.status !== 'DISPATCHED' && payload?.status !== 'dispatched') return
      if (!payload?.orderId) return
      this.createForOrder(payload.orderId).catch(e =>
        this.logger.error(`createForOrder(${payload.orderId}) failed: ${e.message}`),
      )
    })
  }

  /**
   * Create a Delivery row for an order, auto-assign the least-busy active
   * courier, and notify them. Idempotent: if a delivery already exists for
   * the order we leave it alone.
   */
  async createForOrder(orderId: string) {
    const order = await this.orderRepo.findOne({ where: { id: orderId } })
    if (!order) {
      this.logger.warn(`createForOrder: order ${orderId} not found`)
      return null
    }

    // Idempotency: relate by the integer surrogate id stored on Delivery.order
    const existing = await this.repo.createQueryBuilder('d')
      .where('d."orderId" = :oid OR d.order::text = :oid', { oid: orderId })
      .getOne().catch(() => null)
    if (existing) return existing

    const courier = await this.findIdleCourier()
    if (!courier) {
      this.logger.warn(`No active courier available for order ${orderId} — delivery created unassigned`)
    }

    const draft: Partial<Delivery> = {
      order: { id: orderId } as any,
      status: courier ? DeliveryStatus.ASSIGNED : DeliveryStatus.PENDING,
      address: (order as any).shipping_address || (order as any).delivery_address || '',
      recipient_name: (order as any).customer_name,
      recipient_phone: (order as any).customer_phone,
      courier_id: courier ? courier.id : undefined,
      courier_name: courier?.full_name,
      courier_phone: courier?.phone,
    }
    const saved: Delivery = await this.repo.save(draft as Delivery)

    if (courier) {
      // In-app notification
      this.notificationService.create({
        user_id: courier.id,
        type: 'order',
        title: '📦 Шинэ хүргэлт',
        message: `${(order as any).customer_name || 'Хэрэглэгч'} → ${(order as any).shipping_address || 'хаяггүй'}`,
        data: { delivery_id: saved.id, order_id: orderId },
      }).catch(e => this.logger.warn(`Courier notification failed: ${e.message}`))

      // SMS (SmsNotifierService)
      this.eventBus.emit(BizEvent.DELIVERY_PICKUP_READY, { orderId, courierId: courier.id, deliveryId: saved.id })

      // Realtime push to courier device
      this.deliveryGateway.notifyStatusChange(saved.id, DeliveryStatus.ASSIGNED, {
        order_id: orderId,
        recipient_name: (order as any).customer_name,
        recipient_phone: (order as any).customer_phone,
        address: (order as any).shipping_address,
      })
    }

    // Tell the customer the parcel is on its way
    if ((order as any).customer_id) {
      this.notificationService.create({
        user_id: (order as any).customer_id,
        type: 'order',
        title: '🚚 Хүргэлтэд явлаа',
        message: `Захиалга #${orderId.slice(-8).toUpperCase()} хүргэгдэх замдаа${courier ? ` (${courier.full_name})` : ''}.`,
        data: { order_id: orderId, delivery_id: saved.id },
      }).catch(() => {})
    }

    return saved
  }

  /**
   * Pick the active courier with the fewest in-flight deliveries. Falls
   * back to "any active courier" if no delivery rows exist yet.
   */
  private async findIdleCourier() {
    const activeStatuses = [DeliveryStatus.ASSIGNED, DeliveryStatus.PICKED_UP, DeliveryStatus.ON_THE_WAY, DeliveryStatus.IN_TRANSIT]
    const couriers = await this.userRepo.find({
      where: { role: 'courier', is_active: true },
      take: 50,
    })
    if (!couriers.length) return null

    const loadByCourier = new Map<string, number>()
    for (const c of couriers) {
      const count = await this.repo.count({
        where: { courier_id: c.id, status: In(activeStatuses) },
      }).catch(() => 0)
      loadByCourier.set(c.id, count)
    }
    couriers.sort((a, b) => (loadByCourier.get(a.id) || 0) - (loadByCourier.get(b.id) || 0))
    return couriers[0]
  }

  findAll() {
    return this.repo.find({
      relations: ['order', 'order.customer'],
      order: { created_at: 'DESC' },
    })
  }

  findByOrder(orderId: number) {
    return this.repo.findOne({
      where: { order: { id: orderId } as any },
      relations: ['order'],
    })
  }

  findOne(id: number) {
    return this.repo.findOne({
      where: { id },
      relations: ['order'],
    })
  }

  async create(data: Partial<Delivery>) {
    const delivery = this.repo.create(data)
    const saved = await this.repo.save(delivery)

    // Load relations
    const full = await this.findOne(saved.id)

    // Trigger webhook
    this.webhookService.trigger('delivery_created', {
      delivery_id: saved.id,
      order_id: (full?.order as any)?.id,
      status: saved.status,
      address: saved.address,
      recipient_name: saved.recipient_name,
      recipient_phone: saved.recipient_phone,
    })

    return saved
  }

  async updateStatus(id: number, status: DeliveryStatus) {
    const delivery = await this.repo.findOne({
      where: { id },
      relations: ['order'],
    })
    if (!delivery) throw new NotFoundException('Delivery not found')

    const previousStatus = delivery.status
    delivery.status = status
    await this.repo.save(delivery)

    // Real-time notification via Socket.IO
    this.deliveryGateway.notifyStatusChange(id, status, { previousStatus, updatedAt: new Date().toISOString() })

    // Trigger webhook for status change
    this.webhookService.trigger('status_changed', {
      delivery_id: id,
      order_id: (delivery.order as any)?.id,
      previous_status: previousStatus,
      new_status: status,
      provider: delivery.provider,
      provider_order_id: delivery.provider_order_id,
    })

    if (status === DeliveryStatus.DELIVERED && delivery.order) {
      const order = delivery.order as any

      // Trigger delivery completed webhook
      this.webhookService.trigger('delivery_completed', {
        delivery_id: id,
        order_id: order.id,
        customer_name: order.customer_name,
        product_name: order.product_name,
      })

      // Email notification
      const email = order.customer_email
      if (email) {
        this.mailService.sendDeliveryCompleted({
          to: email,
          customerName: order.customer_name || 'Customer',
          productName: order.product_name || 'Product',
        }).catch(() => {})
      }

      // Courier wallet credit
      if (delivery.courier_id) {
        await this.processCourierPayment(delivery)
      }

      // Захиалга «Хүргэгдсэн» (төлөвийн машин: dispatched → delivered)
      if (order.status === 'dispatched') {
        await this.orderRepo.update(order.id, { status: 'delivered', delivered_at: new Date() } as any).catch(() => {})
        this.eventBus.emit(BizEvent.ORDER_STATUS_UPDATED, {
          orderId: order.id, status: 'delivered', previousStatus: 'dispatched', userId: order.customer_id,
        })
      }
    }

    return delivery
  }

  // External provider creates delivery and sends back their tracking info
  async createFromProvider(data: {
    order_id: string
    provider: string
    provider_order_id: string
    provider_tracking_url?: string
    provider_data?: Record<string, any>
    courier_name?: string
    courier_phone?: string
    estimated_at?: string
  }) {
    const delivery = await this.repo.findOne({
      where: { order: { id: data.order_id } as any },
    })

    if (delivery) {
      // Update existing delivery with provider info
      delivery.provider = data.provider
      delivery.provider_order_id = data.provider_order_id
      delivery.provider_tracking_url = data.provider_tracking_url || null
      delivery.provider_data = data.provider_data || null
      delivery.courier_name = data.courier_name || delivery.courier_name
      delivery.courier_phone = data.courier_phone || delivery.courier_phone
      delivery.status = DeliveryStatus.ASSIGNED
      if (data.estimated_at) delivery.estimated_at = new Date(data.estimated_at)
      return this.repo.save(delivery)
    }

    // Create new delivery with provider info
    const newDelivery = this.repo.create({
      order: { id: data.order_id } as any,
      provider: data.provider,
      provider_order_id: data.provider_order_id,
      provider_tracking_url: data.provider_tracking_url,
      provider_data: data.provider_data,
      courier_name: data.courier_name,
      courier_phone: data.courier_phone,
      status: DeliveryStatus.ASSIGNED,
      estimated_at: data.estimated_at ? new Date(data.estimated_at) : null,
    })
    return this.repo.save(newDelivery)
  }

  // External provider updates status via callback
  async providerCallback(providerOrderId: string, data: {
    status: string
    courier_name?: string
    courier_phone?: string
    lat?: number
    lng?: number
    note?: string
    estimated_at?: string
  }) {
    const delivery = await this.repo.findOne({
      where: { provider_order_id: providerOrderId },
      relations: ['order'],
    })
    if (!delivery) throw new NotFoundException(`Delivery not found for provider order: ${providerOrderId}`)

    // Map external status to our status
    const statusMap: Record<string, DeliveryStatus> = {
      'pending': DeliveryStatus.PENDING,
      'assigned': DeliveryStatus.ASSIGNED,
      'accepted': DeliveryStatus.ASSIGNED,
      'picking_up': DeliveryStatus.PICKED_UP,
      'picked_up': DeliveryStatus.PICKED_UP,
      'on_the_way': DeliveryStatus.ON_THE_WAY,
      'in_transit': DeliveryStatus.IN_TRANSIT,
      'delivering': DeliveryStatus.IN_TRANSIT,
      'delivered': DeliveryStatus.DELIVERED,
      'completed': DeliveryStatus.DELIVERED,
      'failed': DeliveryStatus.FAILED,
      'cancelled': DeliveryStatus.CANCELLED,
    }

    const mappedStatus = statusMap[data.status.toLowerCase()] || delivery.status

    if (data.courier_name) delivery.courier_name = data.courier_name
    if (data.courier_phone) delivery.courier_phone = data.courier_phone
    if (data.lat) delivery.lat = data.lat
    if (data.lng) delivery.lng = data.lng
    if (data.note) delivery.note = data.note
    if (data.estimated_at) delivery.estimated_at = new Date(data.estimated_at)

    // Use updateStatus to trigger all hooks
    if (mappedStatus !== delivery.status) {
      return this.updateStatus(delivery.id, mappedStatus)
    }

    return this.repo.save(delivery)
  }

  // Get tracking info (for customers)
  async getTracking(deliveryId: number) {
    const delivery = await this.repo.findOne({
      where: { id: deliveryId },
      relations: ['order'],
    })
    if (!delivery) throw new NotFoundException('Delivery not found')

    return {
      id: delivery.id,
      status: delivery.status,
      courier_name: delivery.courier_name,
      courier_phone: delivery.courier_phone,
      provider: delivery.provider,
      tracking_url: delivery.provider_tracking_url,
      estimated_at: delivery.estimated_at,
      lat: delivery.lat,
      lng: delivery.lng,
      address: delivery.address,
      created_at: delivery.created_at,
      updated_at: delivery.updated_at,
    }
  }

  // Driver-specific methods
  async updateLocation(id: number, lat: number, lng: number, accuracy?: number) {
    const delivery = await this.repo.findOne({ where: { id } })
    if (!delivery) throw new NotFoundException('Delivery not found')
    delivery.lat = lat
    delivery.lng = lng
    await this.repo.save(delivery)
    return { updated: true, lat, lng }
  }

  async findDriverActive(courierId: string) {
    return this.repo.find({
      where: { courier_id: courierId, status: In(ACTIVE) },
      relations: ['order'],
      order: { created_at: 'DESC' },
    })
  }

  async findDriverHistory(courierId: string, limit = 50) {
    return this.repo.find({
      where: { courier_id: courierId, status: DeliveryStatus.DELIVERED },
      relations: ['order'],
      order: { created_at: 'DESC' },
      take: limit,
    })
  }

  /**
   * Хүргэгчийн самбар: идэвхтэй + сүүлд хүргэсэн. Хүргэгчид хаяг, хүлээн авагчийн нэр, утас
   * хэрэгтэй (залгах); үнэ, төлбөрийн мэдээлэл өгөхгүй.
   */
  async driverBoard(courierId: string) {
    const [active, done] = await Promise.all([this.findDriverActive(courierId), this.findDriverHistory(courierId, 30)])
    const fee = await this.courierFee()
    const safe = (d: Delivery) => {
      const o: any = d.order || {}
      return {
        id: d.id,
        code: o.id ? String(o.id).slice(0, 8).toUpperCase() : String(d.id),
        status: d.status,
        address: d.address || o.shipping_address || o.delivery_address || '',
        district: o.delivery_district || null,
        recipient_name: d.recipient_name || o.customer_name || null,
        recipient_phone: d.recipient_phone || o.customer_phone || null,
        note: d.note || null,
        product_name: o.product_name || null,
        quantity: o.quantity || null,
        lat: o.delivery_lat || null,
        lng: o.delivery_lng || null,
        proof: !!(d.provider_data as any)?.proof_photo,
        fee,
        created_at: d.created_at,
        updated_at: d.updated_at,
      }
    }
    return { active: active.map(safe), done: done.map(safe) }
  }

  /** Хүргэгч зөвхөн өөрийн хүргэлтийг, зөвхөн дарааллаар шилжүүлнэ. Админ дурын төлөвт. */
  async updateStatusAs(id: number, status: DeliveryStatus, user: { id: string; role?: string }, note?: string) {
    const isAdmin = ['admin', 'superadmin'].includes(String(user?.role))
    if (!isAdmin) {
      const d = await this.repo.findOne({ where: { id } })
      if (!d) throw new NotFoundException('Delivery not found')
      if (d.courier_id !== user?.id) throw new ForbiddenException('Энэ хүргэлт танд оноогдоогүй')
      const allowed = COURIER_NEXT[d.status] || []
      if (!allowed.includes(status)) throw new BadRequestException('Дарааллаар нь шилжүүлнэ үү')
      if (note) { d.note = String(note).slice(0, 500); await this.repo.save(d) }
    }
    return this.updateStatus(id, status)
  }

  async assertCourierOwns(id: number, user: { id: string; role?: string }) {
    if (['admin', 'superadmin'].includes(String(user?.role))) return
    const d = await this.repo.findOne({ where: { id } })
    if (!d) throw new NotFoundException('Delivery not found')
    if (d.courier_id !== user?.id) throw new ForbiddenException('Энэ хүргэлт танд оноогдоогүй')
  }

  /** Хүргэгчид орох цэвэр хөлс (ХАОАТ суутгасны дараа) — processCourierPayment-тэй ижил тооцоо */
  private async courierFee() {
    const v = await this.settingsService.get('courier_fee_per_delivery').catch(() => null)
    const t = await this.settingsService.get('tax_haoat_percent').catch(() => null)
    const n = v ? parseFloat(v) : NaN
    const gross = Number.isFinite(n) && n > 0 ? n : DEFAULT_COURIER_FEE
    const tax = t ? parseFloat(t) : DEFAULT_TAX_PERCENT
    return gross - Math.round((gross * tax) / 100)
  }

  async saveProofPhoto(id: number, photoUrl: string) {
    const delivery = await this.repo.findOne({ where: { id } })
    if (!delivery) throw new NotFoundException('Delivery not found')
    // Store proof photo URL in provider_data JSON
    const providerData = delivery.provider_data || {} as any
    providerData.proof_photo = photoUrl
    providerData.proof_timestamp = new Date().toISOString()
    delivery.provider_data = providerData
    await this.repo.save(delivery)
    return { saved: true, photo_url: photoUrl }
  }

  private async processCourierPayment(delivery: Delivery) {
    try {
      const courierId = delivery.courier_id
      const feeSetting = await this.settingsService.get('courier_fee_per_delivery')
      const taxSetting = await this.settingsService.get('tax_haoat_percent')
      const grossFee = feeSetting ? parseFloat(feeSetting) : DEFAULT_COURIER_FEE
      const taxPercent = taxSetting ? parseFloat(taxSetting) : DEFAULT_TAX_PERCENT
      const taxAmount = Math.round(grossFee * taxPercent / 100)
      const netFee = grossFee - taxAmount
      await this.walletService.credit(courierId, netFee, 'delivery_fee', String(delivery.id), `Delivery #${delivery.id} fee: ${grossFee} - ${taxPercent}% tax (${taxAmount}) = ${netFee}`)
      this.logger.log(`Courier ${courierId} paid: ${netFee}`)
    } catch (e) {
      this.logger.error('Courier payment error:', e.message)
    }
  }
}
