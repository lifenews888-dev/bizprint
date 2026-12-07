/**
 * Каталог хэвлүүлэх — урьдчилсан үнэ ба сагсны мөр.
 *   Албан үнийн жагсаалтад бүрэн өнгөт каталог зөвхөн PR-11 (30×20 см, 86 нүүр) байгаа тул
 *   нүүрний тоо, талбайгаар нь харьцуулж УРЬДЧИЛСАН үнэ гаргана. Эцсийн үнийг ажилтан баталгаажуулна.
 */
import { getItem, getType, roundp, tierTotal, type Line, type Priced } from '../pricing'
import { cartItemFor } from '../pricing/cart'
import type { CatalogSize } from './types'
import type { PrintFile } from '../print-upload'

export const PRINT_MIN_QTY = 10
const REF_PAGES = 86
const REF_AREA = 30 * 20 // см²
const AREA: Record<string, number> = { A4: 21 * 29.7, A5: 14.8 * 21 }
/** «170×240» гэх мэт шошгоноос талбай (см²) */
const areaOf = (size: string) => AREA[size] ?? ((m) => (m ? (+m[1] * +m[2]) / 100 : AREA.A4))(/(\d+)\D+(\d+)/.exec(size))

export const bindingFor = (pages: number) => (pages <= 64 ? 'Үдээс (скоб)' : 'Наалт (цавуу)')

export function printEstimate(pages: number, size: CatalogSize | string, qty: number) {
  const it = getItem('PR-11')
  const q = Math.max(PRINT_MIN_QTY, Math.round(qty || 0))
  if (!it?.tiers?.length) return null
  const factor = Math.max(8, pages) / REF_PAGES * (areaOf(size) / REF_AREA)
  const per = (t: { inc: number }) => roundp(Math.max(1500, t.inc * factor))
  const { total, tier } = tierTotal(it.tiers, q, per)
  return { qty: q, perCopy: per(tier), total, binding: bindingFor(pages) }
}

/** Сагсанд нэмэх мөр (lib/store addToCart) */
export function catalogPrintCartItem(o: { title: string; pages: number; size: CatalogSize | string; qty: number; pdf: PrintFile; publicUrl?: string; catalogId: string }) {
  const est = printEstimate(o.pages, o.size, o.qty)
  const type = getType('book')
  if (!est || !type) return null
  const line: Line = { id: `cat-${o.catalogId}-${o.pages}-${o.size}`, kind: 'item', code: 'PR-11', qty: est.qty }
  const priced: Priced = {
    title: `Каталог ${o.size}`,
    subtitle: `${o.pages} нүүр · ${est.binding}`,
    inc: est.total,
    steps: [`${est.qty} ш × ${est.perCopy.toLocaleString('en-US')}₮ — урьдчилсан үнэ, ажилтан баталгаажуулна`],
    delivery: 'L',
    cartQty: est.qty,
  }
  const base = cartItemFor(type, line, priced)
  const note = `Каталог үүсгэгчээс: «${o.title}» · ${o.size} · ${o.pages} нүүр · ${est.binding} · бүрэн өнгөт. Урьдчилсан үнэ — цаас, үнийг ажилтан баталгаажуулна.${o.publicUrl ? ' Вэб хувилбар: ' + o.publicUrl : ''}`
  return {
    item: {
      ...base.item,
      name: `Каталог хэвлэл — «${o.title}» ${o.size}, ${o.pages} нүүр`,
      specs: {
        ...base.item.specs,
        product_name: 'Ном, сэтгүүл, каталог',
        artwork: { mode: 'ready', files: [o.pdf], note },
        catalog_maker: { id: o.catalogId, pages: o.pages, size: o.size, estimate: true, url: o.publicUrl || '' },
      },
    },
    qty: est.qty,
    added: { ...base.added, name: 'Каталог хэвлэл', detail: `${o.size} · ${o.pages} нүүр · ${est.qty} ш` },
    estimate: est,
  }
}
