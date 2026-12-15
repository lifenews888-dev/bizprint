/**
 * Албан үнийн жагсаалтын барааг сагсанд хийх нэгдсэн дүрэм — дэлгүүрийн карт («Сагсанд нэмэх» шууд),
 * барааны хуудас хоёулаа ашиглана. Нэмэгдсэн барааг цэсний «сагс» popover-т мэдэгдэнэ (bp:cart-added).
 */
import { catalog, fmt, getItem, mainCodes, priceLine, type Item, type Line, type Priced, type ProductType } from './index'

export type CartAdded = { name: string; detail: string; price: number; image?: string; qty: number }
export const CART_ADDED_EVENT = 'bp:cart-added'

export const defaultQty = (it: Item) => (it.unit === 'tier' ? (it.min != null && it.min >= 1 ? it.min : 10) : 1)

/**
 * Картаас шууд нэмэх анхдагч сонголт: хамгийн хямд сонголт (Odoo-гийн анхдагч хувилбар шиг). Хэмжээ заавал сонгох шаардлагатай
 * (м² бэлэн хэмжээгүй, урт, ном, гадаад холбоос) бараанд null — барааны хуудсанд сонгоно.
 */
export function defaultLine(t: ProductType): { line: Line; priced: Priced } | null {
  if (t.external) return null
  let best: { line: Line; priced: Priced } | null = null
  // Админы заасан анхдагч сонголт, эс бол үндсэн барааны хамгийн хямд нь (суурь, иш зэрэг дагалдахыг тооцохгүй)
  const pick = t.defaultCode && t.codes.includes(t.defaultCode) ? [t.defaultCode] : mainCodes(t)
  for (const code of pick) {
    const it = getItem(code)
    if (!it || it.unit === 'lm') continue
    const p = it.unit === 'm2' ? it.presets?.[0] : undefined
    if (it.unit === 'm2' && !p) continue
    const line: Line = { id: 'quick', kind: 'item', code: it.code, w: p?.w ?? 1, h: p?.h ?? 1, qty: defaultQty(it), rope: true, addons: {} }
    const priced = priceLine(line)
    // Хамгийн хямд сонголт (Odoo-гийн картын үнэ шиг) — ижил бол жагсаалтын эхнийх
    if (priced && priced.inc > 0 && (!best || priced.inc < best.priced.inc)) best = { line, priced }
  }
  return best
}

/** Сагсны мөр (lib/store addToCart-д өгөх) */
export function cartItemFor(t: ProductType, line: Line, p: Priced, productId?: string) {
  const unit = Math.round(p.inc / p.cartQty)
  const detail = [p.title, p.subtitle].filter(Boolean).join(', ')
  const name = `${t.name} — ${detail}`
  const specs = {
    catalog: { version: catalog.version, type: t.slug, cat: t.catSlug, line },
    description: p.steps.join('; '),
    pricing: { source: 'catalog', pricingEngine: 'catalog.v1', unit_price: unit, total_price: p.inc, quantity: p.cartQty },
  }
  return {
    item: { id: `${productId || t.slug}:${line.id === 'quick' ? `q-${line.kind === 'item' ? line.code : ''}` : line.id}`, productId, name, price: unit, image: t.img[0], specs },
    qty: p.cartQty,
    added: { name: t.name, detail, price: p.inc, image: t.img[0], qty: p.cartQty } as CartAdded,
  }
}

export function notifyCartAdded(a: CartAdded) {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent<CartAdded>(CART_ADDED_EVENT, { detail: a }))
}

export const money = (n: number) => `${fmt(n).replace('₮', '').trim()} ₮`
