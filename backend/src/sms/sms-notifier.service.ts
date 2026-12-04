import { Injectable, Logger, OnModuleInit } from '@nestjs/common'
import { DataSource } from 'typeorm'
import { SmsService } from './sms.service'
import { EventBusService } from '../events/event-bus.service'
import { BizEvent } from '../events/event-types'
import { MailService } from '../mail/mail.service'

/**
 * Захиалгын гол үеүдэд SMS (ба дутуу байсан имэйл):
 *   үйлчлүүлэгч — төлбөр орсон, загвар батлахыг хүлээж байна, файл буцаагдсан, хүргэлтэд гарсан, хүргэгдсэн
 *   үйлдвэр    — шинэ ажил
 *   хүргэгч    — шинэ хүргэлт
 * Мессеж богино (кирилл SMS 70 тэмдэгт тутамд тооцогддог).
 */
const SITE = (process.env.FRONTEND_URL || 'https://bizprint.mn').replace(/\/+$/, '').replace(/^https?:\/\//, '')
const code = (id: string) => String(id).slice(0, 8).toUpperCase()

@Injectable()
export class SmsNotifierService implements OnModuleInit {
  private readonly logger = new Logger(SmsNotifierService.name)
  constructor(
    private readonly sms: SmsService,
    private readonly ds: DataSource,
    private readonly eventBus: EventBusService,
    private readonly mail: MailService,
  ) {}

  onModuleInit() {
    const safe = (name: string, fn: (p: any) => Promise<unknown>) => (p: any) => { fn(p).catch((e) => this.logger.warn(`${name}: ${e.message}`)) }
    this.eventBus.on(BizEvent.ORDER_PAID, safe('paid', (p) => this.paid(p?.orderId)))
    this.eventBus.on(BizEvent.ORDER_STATUS_UPDATED, safe('status', (p) => this.status(p?.orderId, String(p?.status || ''))))
    this.eventBus.on(BizEvent.DESIGN_FILE_UPLOADED, safe('design', (p) => (p?.status === 'under_review' ? this.designReady(p.designRequestId) : Promise.resolve())))
    this.eventBus.on(BizEvent.JOB_ASSIGNED, safe('vendor', (p) => this.vendorJob(p?.orderId, p?.vendorId)))
    this.eventBus.on(BizEvent.DELIVERY_PICKUP_READY, safe('courier', (p) => this.courierJob(p?.orderId, p?.courierId)))
  }

  private async order(id?: string) {
    if (!id) return null
    const r = await this.ds.query(`SELECT id, customer_phone, customer_email, customer_name, product_name FROM orders WHERE id::text = $1`, [String(id)]).catch(() => [])
    return r[0] || null
  }

  async paid(orderId?: string) {
    const o = await this.order(orderId)
    if (!o) return
    await this.sms.send(o.customer_phone, `BizPrint: #${code(o.id)} захиалгын төлбөр орлоо. Явцыг ${SITE}/dashboard/customer/orders-оос харна уу.`, 'order_paid', o.id)
  }

  async status(orderId: string | undefined, status: string) {
    if (!['dispatched', 'delivered', 'file_rejected'].includes(status)) return
    const o = await this.order(orderId)
    if (!o) return
    if (status === 'file_rejected') {
      await this.sms.send(o.customer_phone, `BizPrint: #${code(o.id)} хэвлэх файлд засвар хэрэгтэй. ${SITE}/dashboard/customer/orders-оос шинэ файл оруулна уу.`, 'file_rejected', o.id)
    } else if (status === 'dispatched') {
      // Хүргэлт мөн энэ event-ээр үүсдэг — хүргэгч оноогдох хүртэл түр хүлээнэ
      await new Promise((r) => setTimeout(r, 4000))
      const d = await this.ds.query(`SELECT courier_name, courier_phone FROM delivery WHERE "orderId"::text = $1 ORDER BY created_at DESC LIMIT 1`, [String(o.id)]).catch(() => [])
      const who = d[0]?.courier_name ? ` Хүргэгч: ${d[0].courier_name}${d[0].courier_phone ? ` ${d[0].courier_phone}` : ''}.` : ''
      await this.sms.send(o.customer_phone, `BizPrint: #${code(o.id)} захиалга хүргэлтэд гарлаа.${who}`, 'dispatched', o.id)
    } else {
      await this.sms.send(o.customer_phone, `BizPrint: #${code(o.id)} захиалга хүргэгдлээ. Баярлалаа!`, 'delivered', o.id)
    }
  }

  async designReady(designRequestId?: string) {
    if (!designRequestId) return
    const r = await this.ds.query(
      `SELECT d.id, d.order_id, d.current_version, d.customer_email, d.customer_name, d.product_name, o.customer_phone
       FROM design_requests d LEFT JOIN orders o ON o.id::text = d.order_id::text WHERE d.id::text = $1`, [String(designRequestId)],
    ).catch(() => [])
    const d = r[0]
    if (!d) return
    const link = `${SITE}/dashboard/customer/design/${d.id}`
    await this.sms.send(d.customer_phone, `BizPrint: таны загвар бэлэн боллоо. ${link} хаягаар орж батлах эсвэл засвар хүснэ үү.`, 'design_ready', `${d.id}:v${d.current_version}`)
    if (d.customer_email) {
      // Өмнө нь загвар хянуулахаар илгээхэд үйлчлүүлэгчид имэйл явдаггүй байсан
      await this.mail.sendGenericNotification({
        to: d.customer_email,
        name: d.customer_name || 'Хэрэглэгч',
        title: `Загвар бэлэн — батлахыг хүлээж байна${d.order_id ? ` (#${code(d.order_id)})` : ''}`,
        message: `${d.product_name || 'Таны захиалга'}-ын загварын ${d.current_version}-р хувилбар бэлэн боллоо. https://${link} хаягаар орж харан батлах эсвэл засвар хүснэ үү. Батласны дараа хэвлэлд орно.`,
      }).catch(() => {})
    }
  }

  async vendorJob(orderId?: string, vendorId?: string) {
    if (!orderId || !vendorId) return
    const v = await this.ds.query(`SELECT phone, company_name FROM vendors WHERE id::text = $1`, [String(vendorId)]).catch(() => [])
    if (!v[0]?.phone) return
    await this.sms.send(v[0].phone, `BizPrint: шинэ ажил #${code(orderId)}. ${SITE}/dashboard/vendor -д орж хүлээж авна уу.`, 'vendor_job', `${orderId}:${vendorId}`)
  }

  async courierJob(orderId?: string, courierId?: string) {
    if (!orderId || !courierId) return
    const u = await this.ds.query(`SELECT phone FROM users WHERE id::text = $1`, [String(courierId)]).catch(() => [])
    if (!u[0]?.phone) return
    await this.sms.send(u[0].phone, `BizPrint: шинэ хүргэлт #${code(orderId)}. ${SITE}/courier -д орж харна уу.`, 'courier_job', `${orderId}:${courierId}`)
  }
}
