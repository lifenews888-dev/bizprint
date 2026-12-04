import { Injectable, Logger, OnModuleInit } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Cron } from '@nestjs/schedule'
import { In, LessThan, Not, Repository } from 'typeorm'
import axios from 'axios'
import { EbarimtReceipt } from './ebarimt-receipt.entity'
import { EbarimtConfig, loadEbarimtConfig, missingEbarimtConfig } from './ebarimt.config'
import { buildReceiptPayload, BuyerInfo, isCompanyRegNo } from './ebarimt.payload'
import { Order } from '../orders/entities/order.entity'
import { OrderItem } from '../orders/entities/order-item.entity'
import { EventBusService } from '../events/event-bus.service'
import { BizEvent } from '../events/event-types'

/**
 * И-баримт (PosAPI 3.0).
 *
 * Төлбөр орох бүрд (ORDER_PAID) захиалгын баримтыг бэлтгэнэ. EBARIMT_MODE=posapi бөгөөд тохиргоо
 * бүрэн бол шууд PosService руу илгээнэ; үгүй бол «pending» болж хадгалагдана — холболт
 * идэвхжмэгц 10 минут тутмын давталт бүгдийг нь илгээнэ. Захиалга цуцлагдвал илгээсэн баримтыг буцаана.
 */
@Injectable()
export class EbarimtService implements OnModuleInit {
  private readonly logger = new Logger(EbarimtService.name)
  private readonly inflight = new Map<string, Promise<EbarimtReceipt | null>>()

  constructor(
    @InjectRepository(EbarimtReceipt) private readonly repo: Repository<EbarimtReceipt>,
    @InjectRepository(Order) private readonly orders: Repository<Order>,
    @InjectRepository(OrderItem) private readonly items: Repository<OrderItem>,
    private readonly eventBus: EventBusService,
  ) {}

  config(): EbarimtConfig { return loadEbarimtConfig() }

  onModuleInit() {
    this.eventBus.on(BizEvent.ORDER_PAID, (p: any) => {
      if (p?.orderId) this.issueForOrder(p.orderId).catch((e) => this.logger.warn(`ebarimt issue ${p.orderId}: ${e.message}`))
    })
    this.eventBus.on(BizEvent.ORDER_STATUS_UPDATED, (p: any) => {
      if (p?.orderId && String(p?.status) === 'cancelled') {
        this.returnForOrder(p.orderId).catch((e) => this.logger.warn(`ebarimt return ${p.orderId}: ${e.message}`))
      }
    })
  }

  /** Захиалгын баримтыг бэлтгэж (нэг удаа), боломжтой бол илгээнэ */
  issueForOrder(orderId: string): Promise<EbarimtReceipt | null> {
    const running = this.inflight.get(orderId)
    if (running) return running
    const p = this.doIssue(orderId).finally(() => this.inflight.delete(orderId))
    this.inflight.set(orderId, p)
    return p
  }

  private async doIssue(orderId: string): Promise<EbarimtReceipt | null> {
    const existing = await this.repo.findOne({ where: { order_id: orderId, status: Not(In(['returned', 'skipped'])) } })
    if (existing) return existing.status === 'sent' ? existing : this.trySend(existing)

    const order: any = await this.orders.findOne({ where: { id: orderId } })
    if (!order) return null
    const total = Number(order.total_price) || 0
    if (total <= 0) return null

    const pref = order.options?.ebarimt || {}
    const company = pref.type === 'company' && isCompanyRegNo(pref.reg_no)
    const row = await this.repo.save(this.repo.create({
      order_id: orderId,
      buyer_type: company ? 'company' : 'person',
      buyer_reg_no: company ? String(pref.reg_no).trim() : undefined,
      buyer_name: company ? String(pref.name || '').slice(0, 200) || undefined : undefined,
      receipt_type: company ? 'B2B_RECEIPT' : 'B2C_RECEIPT',
      total_amount: total,
      status: 'pending',
    }))
    return this.trySend(row)
  }

  /** Тохиргоо бүрэн бол PosAPI руу илгээнэ; үгүй бол pending хэвээр */
  async trySend(row: EbarimtReceipt): Promise<EbarimtReceipt> {
    const cfg = this.config()
    if (missingEbarimtConfig(cfg).length) return row
    try {
      const order: any = await this.orders.findOne({ where: { id: row.order_id } })
      if (!order) throw new Error('Захиалга олдсонгүй')
      const lines = (await this.items.find({ where: { order_id: row.order_id } })).map((l: any) => ({
        name: String(l.specs?.product_name || l.specs?.name || order.product_name || 'Хэвлэлийн үйлчилгээ'),
        qty: Number(l.quantity) || 1,
        total: Number(l.total_price) || 0,
      }))

      const buyer: BuyerInfo = { type: row.buyer_type }
      if (row.buyer_type === 'company') {
        row.buyer_tin = row.buyer_tin || (await this.resolveTin(row.buyer_reg_no, cfg))
        buyer.tin = row.buyer_tin
      }
      const payload = buildReceiptPayload({
        lines, orderTotal: Number(order.total_price) || Number(row.total_amount), paymentMethod: order.payment_method,
        buyer, cfg, billIdSuffix: String(Date.now() % 1_000_000).padStart(6, '0'),
      })
      row.payload = payload
      row.total_amount = payload.totalAmount
      row.total_vat = payload.totalVAT
      row.total_city_tax = payload.totalCityTax
      row.receipt_type = payload.type

      const res = await axios.post(`${cfg.posapiUrl}/rest/receipt`, payload, { timeout: 20000 })
      const d = res.data || {}
      if (String(d.status || '').toUpperCase() !== 'SUCCESS' || !d.id) throw new Error(String(d.message || d.status || 'PosAPI алдаа'))
      Object.assign(row, {
        status: 'sent', ddtd: String(d.id), lottery: d.lottery || null, qr_data: d.qrData || null,
        receipt_date: d.date ? String(d.date) : null, error: null, sent_at: new Date(), attempts: row.attempts + 1,
      })
      this.logger.log(`И-баримт ${row.ddtd} → захиалга ${row.order_id}`)
    } catch (e: any) {
      const msg = e?.response?.data?.message || e?.message || String(e)
      Object.assign(row, { status: 'failed', error: String(msg).slice(0, 500), attempts: row.attempts + 1 })
      this.logger.warn(`И-баримт илгээж чадсангүй (${row.order_id}): ${msg}`)
    }
    return this.repo.save(row)
  }

  /** Захиалга цуцлагдвал илгээсэн баримтыг буцаана (DELETE /rest/receipt) */
  async returnForOrder(orderId: string) {
    const rows = await this.repo.find({ where: { order_id: orderId, status: In(['pending', 'failed', 'sent']) } })
    const cfg = this.config()
    for (const row of rows) {
      if (row.status !== 'sent') { await this.repo.update(row.id, { status: 'skipped', error: 'Захиалга цуцлагдсан' }); continue }
      if (missingEbarimtConfig(cfg).length) { await this.repo.update(row.id, { error: 'Цуцлагдсан — буцаах шаардлагатай (холболт идэвхгүй)' }); continue }
      try {
        await axios.delete(`${cfg.posapiUrl}/rest/receipt`, { data: { id: row.ddtd, date: row.receipt_date }, timeout: 20000 })
        await this.repo.update(row.id, { status: 'returned', returned_at: new Date(), error: null as any })
      } catch (e: any) {
        await this.repo.update(row.id, { error: `Буцаах алдаа: ${String(e?.response?.data?.message || e?.message).slice(0, 300)}` })
      }
    }
  }

  /** Холболт идэвхжмэгц хүлээгдэж буй, алдаатай баримтуудыг илгээнэ */
  @Cron('*/10 * * * *')
  async retryPending() {
    if (missingEbarimtConfig(this.config()).length) return
    const rows = await this.repo.find({ where: { status: In(['pending', 'failed']), attempts: LessThan(12) }, order: { created_at: 'ASC' }, take: 50 })
    for (const r of rows) await this.trySend(r)
  }

  /** Байгууллагын регистрээс ТТД (ebarimt-ийн нийтийн мэдээллийн API) */
  async resolveTin(regNo: string | null | undefined, cfg = this.config()): Promise<string> {
    if (!isCompanyRegNo(regNo)) throw new Error('Байгууллагын регистр буруу')
    const res = await axios.get(`${cfg.infoUrl}/api/info/check/getTinInfo`, { params: { regNo }, timeout: 10000 })
    const d = res.data?.data
    const tin = typeof d === 'object' && d ? d.tin : d
    if (!tin) throw new Error('Регистрээр ТТД олдсонгүй')
    return String(tin)
  }

  /** Байгууллагын нэр (checkout дээр регистр шалгах) */
  async lookupCompany(regNo: string) {
    const cfg = this.config()
    const tin = await this.resolveTin(regNo, cfg)
    const res = await axios.get(`${cfg.infoUrl}/api/info/check/getInfo`, { params: { tin }, timeout: 10000 }).catch(() => null)
    const name = res?.data?.data?.name || res?.data?.name || null
    return { reg_no: regNo, tin, name, vat_payer: res?.data?.data?.vatPayer ?? null }
  }

  /** Үйлчлүүлэгч: захиалгын баримт */
  async forOrder(orderId: string) {
    const row = await this.repo.findOne({ where: { order_id: orderId, status: Not('skipped') }, order: { created_at: 'DESC' } })
    if (!row) return null
    return {
      status: row.status, type: row.buyer_type, ddtd: row.ddtd, lottery: row.lottery, qr_data: row.qr_data,
      total_amount: Number(row.total_amount), total_vat: Number(row.total_vat), sent_at: row.sent_at,
    }
  }

  /** Админ: жагсаалт + тохиргооны байдал */
  async adminList(status?: string) {
    const where = status ? { status: status as any } : {}
    const [rows, counts] = await Promise.all([
      this.repo.find({ where, order: { created_at: 'DESC' }, take: 200 }),
      this.repo.createQueryBuilder('r').select('r.status', 'status').addSelect('COUNT(*)', 'n').groupBy('r.status').getRawMany(),
    ])
    const cfg = this.config()
    return {
      config: { mode: cfg.mode, missing: missingEbarimtConfig(cfg), merchant_tin: cfg.merchantTin || null, pos_no: cfg.posNo || null },
      counts: Object.fromEntries(counts.map((c: any) => [c.status, Number(c.n)])),
      rows: rows.map((r) => ({
        id: r.id, order_id: r.order_id, code: r.order_id.slice(0, 8).toUpperCase(), status: r.status, buyer_type: r.buyer_type,
        buyer_reg_no: r.buyer_reg_no, buyer_name: r.buyer_name, total_amount: Number(r.total_amount), total_vat: Number(r.total_vat),
        ddtd: r.ddtd, lottery: r.lottery, error: r.error, attempts: r.attempts, created_at: r.created_at, sent_at: r.sent_at,
      })),
    }
  }

  /** Худалдан авагчийн сонголт өөрчлөгдвөл илгээгдээгүй баримтыг шинээр бэлтгэнэ */
  async resetBuyer(orderId: string) {
    const rows = await this.repo.find({ where: { order_id: orderId, status: In(['pending', 'failed']) } })
    if (!rows.length) return
    await this.repo.update({ id: In(rows.map((r) => r.id)) }, { status: 'skipped', error: 'Худалдан авагчийн мэдээлэл солигдсон' })
    await this.issueForOrder(orderId)
  }

  async retryOne(id: string) {
    const row = await this.repo.findOne({ where: { id } })
    if (!row || !['pending', 'failed'].includes(row.status)) return row
    return this.trySend(row)
  }
}
