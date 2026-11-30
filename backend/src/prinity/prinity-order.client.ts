import { Injectable, Logger } from '@nestjs/common'
import { createHmac } from 'crypto'

/**
 * bizprint.mn захиалгыг Prinity Cloud руу бичнэ.
 * PRINITY_ORDER_URL (эх, ж: https://prinity-cloud-production.up.railway.app) болон
 * PRINITY_ORDER_SECRET заагаагүй бол юу ч илгээхгүй. Алдаа нь худалдан авагчийн захиалгыг зогсоохгүй.
 */
@Injectable()
export class PrinityOrderClient {
  private readonly logger = new Logger(PrinityOrderClient.name)

  async mirror(order: any, items?: any[]) {
    const lines = (items && items.length ? items : [order]).map((it) => this.line(it, order))
    return this.send('/hooks/bizprint/orders', {
      ext_id: order?.id,
      quote_no: order?.quote_number || null,
      customer: {
        name: order?.customer_name || order?.customer?.full_name || null,
        phone: order?.customer_phone || order?.customer?.phone || null,
        email: order?.customer_email || order?.customer?.email || null,
      },
      items: lines,
      subtotal: this.num(order?.total_price),
      shipping_fee: 0,
      total: this.num(order?.total_price),
      payment_status: order?.payment_status === 'paid' ? 'paid' : 'unpaid',
      method: order?.payment_method || null,
      notes: order?.notes || null,
      shipping: { method: 'pickup' },
    })
  }

  /**
   * Чат, Яриа, Facebook, yria.mn каталогоос ирсэн автомат урсгалын захиалга (flow_orders) → Prinity.
   * ext_id = flow захиалгын uuid. Дахин илгээхэд Prinity давхар үүсгэхгүй.
   */
  async mirrorFlow(o: any) {
    const spec = o?.spec || {}
    const isCard = o?.product !== 'catalog'
    const name = isCard
      ? `Нэрийн хуудас (${o?.template || 'загвар'})`
      : [spec.productName, spec.variantLabel].filter(Boolean).join(' — ') || o?.product_slug || 'Хэвлэл'
    const mm = (m: any) => (m == null || m === '' ? null : Math.round(Number(m) * 1000) || null)
    const total = this.num(o?.amount)
    const SOURCE: Record<string, string> = { yria: 'Чат (Яриа)', yria_catalog: 'yria.mn каталог', facebook: 'Facebook', messenger: 'Messenger', n8n: 'Автомат урсгал' }
    const extras = Array.isArray(spec.extras) ? spec.extras : []
    const extraTotal = extras.reduce((a: number, e: any) => a + this.num(e?.total), 0)
    const items = [
      {
        name,
        qty: Math.max(1, Math.round(this.num(o?.quantity)) || 1),
        unit_price: this.num(o?.unit_price),
        line_total: total - extraTotal,
        width_mm: mm(spec.widthM),
        height_mm: mm(spec.heightM),
        specs: {
          product_type_name: isCard ? 'Нэрийн хуудас' : spec.productName || null,
          product_name: spec.variantLabel || null,
          sides: spec.sides ? `${spec.sides} тал` : null,
          finishing: o?.finish && o.finish !== 'none' ? o.finish : null,
        },
      },
      ...extras.map((e: any) => ({
        name: e?.label || e?.variantCode || 'Нэмэлт',
        qty: Math.max(1, Math.round(this.num(e?.quantity)) || 1),
        unit_price: this.num(this.num(e?.total) / Math.max(1, this.num(e?.quantity) || 1)),
        line_total: this.num(e?.total),
        specs: {},
      })),
    ]
    const paid = o?.paid_amount != null && this.num(o.paid_amount) >= total && total > 0
    return this.send('/hooks/bizprint/orders', {
      ext_id: o?.id,
      quote_no: o?.order_no || null,
      customer: { name: o?.customer_name || null, phone: o?.customer_phone || null, email: null },
      items,
      subtotal: total,
      shipping_fee: 0,
      total,
      payment_status: paid ? 'paid' : 'unpaid',
      method: paid ? 'qpay' : null,
      notes: [SOURCE[o?.source] || o?.source || 'Чат', o?.conversation_id ? `Яриа: ${o.conversation_id}` : null, spec?.design?.notes || null].filter(Boolean).join(' · '),
      shipping: o?.delivery_method === 'delivery' ? { method: 'delivery', address: o?.delivery_address || null } : { method: 'pickup' },
    })
  }

  async markPaid(extId: string, { amount, method, ref }: { amount?: number; method?: string; ref?: string } = {}) {
    return this.send('/hooks/bizprint/paid', { ext_id: extId, amount: amount ?? null, method: method || null, ref: ref || null })
  }

  private line(it: any, order: any) {
    const specs = it?.specs || {}
    const qty = Math.max(1, Math.round(this.num(it?.quantity ?? it?.qty ?? order?.quantity) || 1))
    const unit = this.num(it?.unit_price ?? it?.customer_price ?? order?.unit_price)
    const line = this.num(it?.total_price ?? it?.line_total ?? unit * qty)
    return {
      name: specs.product_name || specs.product_type_name || specs.name || it?.product?.name || order?.product_name || 'Хэвлэл',
      qty,
      unit_price: unit,
      line_total: line,
      width_mm: specs.width_mm ?? it?.width_mm ?? order?.width_mm ?? null,
      height_mm: specs.height_mm ?? it?.height_mm ?? order?.height_mm ?? null,
      specs: {
        product_type_name: specs.product_type_name || specs.productType || null,
        product_name: specs.product_name || order?.product_name || null,
        media_name: specs.media_name || specs.media || null,
        sides: specs.sides || order?.sides || null,
        color_mode: specs.color_mode || order?.color_mode || null,
        paper_gsm: specs.paper_gsm || order?.paper_gsm || null,
        finishing: specs.finishing || order?.finishing || null,
      },
    }
  }

  private num(v: any) {
    const n = Number(v)
    return Number.isFinite(n) ? Math.round(n) : 0
  }

  private async send(path: string, payload: any) {
    const base = String(process.env.PRINITY_ORDER_URL || '').trim().replace(/\/+$/, '')
    const secret = String(process.env.PRINITY_ORDER_SECRET || '').trim()
    if (!base || !secret || !payload?.ext_id) return { skipped: true }
    const raw = JSON.stringify(payload)
    const ts = Math.floor(Date.now() / 1000)
    const v1 = createHmac('sha256', secret).update(`${ts}.${raw}`).digest('hex')
    try {
      const res = await fetch(base + path, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-bizprint-signature': `t=${ts},v1=${v1}` },
        body: raw,
        signal: AbortSignal.timeout(8000),
      })
      if (!res.ok) {
        const text = await res.text().catch(() => '')
        this.logger.warn(`Prinity ${path} ${res.status} ${text.slice(0, 180)}`)
        return { ok: false, status: res.status }
      }
      return { ok: true }
    } catch (e: any) {
      this.logger.warn(`Prinity ${path} холбогдсонгүй: ${e?.message || e}`)
      return { ok: false }
    }
  }
}
