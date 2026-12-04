import { EbarimtConfig } from './ebarimt.config'

/**
 * PosAPI 3.0 баримтын JSON (POST /rest/receipt). Талбарын нэрс: totalAmount, totalVAT, totalCityTax,
 * merchantTin, posNo, branchNo, districtCode, customerTin, type, billIdSuffix, receipts[{taxType, items}], payments[].
 * Үнэ НӨАТ (ба хотын татвар) багтсан тул татварыг дотроос нь салгаж тооцно.
 */

export type BuyerInfo = { type: 'person' | 'company'; tin?: string | null }
export type ReceiptLine = { name: string; qty: number; total: number }

const r2 = (n: number) => Math.round(n * 100) / 100

/** НӨАТ (ба хотын татвар) багтсан дүнгээс татвар салгах */
export function splitTax(total: number, vatRate: number, cityRate: number) {
  const base = total / (1 + vatRate + cityRate)
  return { vat: r2(base * vatRate), city: r2(base * cityRate) }
}

/**
 * Баримтын мөрүүдийг захиалгын нийт дүнтэй тааруулна: мөрүүдийн нийлбэр бага бол (хүргэлт гэх мэт)
 * нэмэлт мөр, их бол (хөнгөлөлт) мөр бүрийг харьцаагаар бууруулна — баримтын нийт = төлсөн дүн.
 */
export function reconcileLines(lines: ReceiptLine[], orderTotal: number, extraName = 'Хүргэлт, нэмэлт үйлчилгээ'): ReceiptLine[] {
  const total = r2(orderTotal)
  const clean = lines.filter((l) => l.total > 0 && l.qty > 0).map((l) => ({ ...l, total: r2(l.total) }))
  if (!clean.length) return total > 0 ? [{ name: 'Хэвлэлийн үйлчилгээ', qty: 1, total }] : []
  const sum = r2(clean.reduce((s, l) => s + l.total, 0))
  if (Math.abs(sum - total) < 0.01) return clean
  if (sum < total) return [...clean, { name: extraName, qty: 1, total: r2(total - sum) }]
  const k = total / sum
  const out = clean.map((l) => ({ ...l, total: r2(l.total * k) }))
  const drift = r2(total - out.reduce((s, l) => s + l.total, 0))
  out[out.length - 1].total = r2(out[out.length - 1].total + drift)
  return out
}

export function buildReceiptPayload(input: {
  lines: ReceiptLine[]
  orderTotal: number
  paymentMethod?: string | null
  buyer: BuyerInfo
  cfg: EbarimtConfig
  billIdSuffix: string
}) {
  const { cfg } = input
  const lines = reconcileLines(input.lines, input.orderTotal)
  const items = lines.map((l) => {
    const t = splitTax(l.total, cfg.vatRate, cfg.cityTaxRate)
    return {
      name: l.name.slice(0, 250),
      barCode: null,
      barCodeType: 'UNDEFINED',
      classificationCode: cfg.classificationCode || null,
      measureUnit: 'ш',
      qty: l.qty,
      unitPrice: r2(l.total / l.qty),
      totalAmount: l.total,
      totalVAT: t.vat,
      totalCityTax: t.city,
    }
  })
  const totalAmount = r2(items.reduce((s, i) => s + i.totalAmount, 0))
  const totalVAT = r2(items.reduce((s, i) => s + i.totalVAT, 0))
  const totalCityTax = r2(items.reduce((s, i) => s + i.totalCityTax, 0))
  const company = input.buyer.type === 'company' && !!input.buyer.tin
  return {
    totalAmount,
    totalVAT,
    totalCityTax,
    districtCode: cfg.districtCode,
    merchantTin: cfg.merchantTin,
    branchNo: cfg.branchNo,
    posNo: cfg.posNo,
    customerTin: company ? input.buyer.tin : null,
    consumerNo: null,
    type: company ? 'B2B_RECEIPT' : 'B2C_RECEIPT',
    billIdSuffix: input.billIdSuffix,
    receipts: [
      { totalAmount, totalVAT, totalCityTax, taxType: 'VAT_ABLE', merchantTin: cfg.merchantTin, items },
    ],
    payments: [
      { code: input.paymentMethod === 'cash' ? 'CASH' : 'PAYMENT_CARD', status: 'PAID', paidAmount: totalAmount },
    ],
  }
}

/** Байгууллагын регистр: 7 оронтой тоо */
export const isCompanyRegNo = (v: unknown) => /^\d{7}$/.test(String(v || '').trim())
