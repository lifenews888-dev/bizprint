/**
 * Нэг эх сурвалжаас (албан үнийн жагсаалт → taxonomy) бусад сувагт бараа түгээх:
 *   bizprint.mn/feed/products.json — Яриа (yria.mn) бүтээгдэхүүн хэсэг, чатбот, n8n
 *   bizprint.mn/feed/facebook.csv  — Facebook/Instagram Commerce Manager-ийн data feed (хуваарьтай татна)
 * Захиалга бүх сувгаас bizprint backend-ийн POST /api/flow/orders руу (product='catalog', productSlug=orderSlug, variantCode) орно.
 */
import { catalog, fromPrice, getItem, isQuoteType, priceLine, printFromPrice, type Item } from './index'
import { defaultLine } from './cart'
import { USE_CASES, products, type CatalogProduct } from './taxonomy'

export const SITE = 'https://bizprint.mn'
const abs = (p: string) => (p.startsWith('http') ? p : `${SITE}${p}`)

export function productPrice(p: CatalogProduct) {
  const pf = printFromPrice(p)
  if (pf) return { value: pf.inc, from: true, detail: 'ш-ийн үнэ' }
  const d = defaultLine(p)
  // тиражаар бодогдох бараанд нийт дүн биш ширхгийн «-аас» үнэ
  if (d && getItem(d.line.code)?.unit !== 'tier') return { value: d.priced.inc, from: false, detail: d.priced.subtitle }
  const f = fromPrice(p.codes.map((c) => getItem(c)).filter((i): i is Item => !!i).sort((a, b) => fromPrice(a).inc - fromPrice(b).inc)[0]!)
  return { value: f.inc, from: true, detail: `${f.per}-ийн үнэ` }
}

export type FeedVariant = {
  code: string
  option: string
  family: string
  unit: Item['unit']
  price: number
  per: string
  pack?: number | null
  min?: number
  tiers?: Item['tiers']
  presets?: Item['presets']
  needs?: string
}

export function feedProducts() {
  // Үнэгүй (үнийн санал авах) бараа 0₮-өөр сувагт гарахгүй
  return products.filter((p) => !isQuoteType(p)).map((p) => {
    const price = productPrice(p)
    const variants: FeedVariant[] = p.codes
      .map((c) => getItem(c))
      .filter((i): i is Item => !!i)
      .map((i) => {
        const f = p.print ? printFromPrice(p)! : fromPrice(i)
        return { code: i.code, option: i.option || i.family, family: i.family, unit: i.unit, price: f.inc, per: f.per, pack: i.pack, min: i.min, tiers: i.tiers, presets: i.presets, needs: i.needs }
      })
    return {
      id: p.slug,
      name: p.name,
      category: p.cat,
      categorySlug: p.catSlug,
      sub: p.sub,
      subName: p.subName,
      description: p.about || `${p.name} — ${p.cat}`,
      url: `${SITE}/product/${p.slug}`,
      image: abs(p.img[0]),
      images: p.img.map(abs),
      price: price.value,
      priceFrom: price.from,
      priceDetail: price.detail,
      currency: 'MNT',
      vatIncluded: true,
      /** Захиалах: POST /api/flow/orders { product:'catalog', productSlug: orderSlug, variantCode, quantity, … } */
      orderSlug: p.sub,
      externalOrderUrl: p.external || undefined,
      useCases: USE_CASES.filter((u) => u.subs.includes(p.sub)).map((u) => u.slug),
      variants,
    }
  })
}

export function feedJson() {
  return {
    source: 'bizprint.mn',
    version: catalog.version,
    generatedAt: new Date().toISOString(),
    currency: 'MNT',
    delivery: catalog.delivery,
    categories: catalog.categories.map((c) => ({ name: c, slug: catalog.categorySlugs[c] })),
    useCases: USE_CASES,
    products: feedProducts(),
  }
}

const csvCell = (v: string | number | undefined) => {
  const s = String(v ?? '').replace(/\r?\n/g, ' ')
  return /[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** Meta Commerce Manager data feed (CSV) — бараа бүр нэг мөр */
export function facebookCsv() {
  const cols = ['id', 'title', 'description', 'availability', 'condition', 'price', 'link', 'image_link', 'additional_image_link', 'brand', 'product_type', 'google_product_category', 'custom_label_0', 'custom_label_1']
  const rows = feedProducts().map((p) => [
    p.id,
    p.name.slice(0, 150),
    `${p.description}${p.priceFrom ? ` Үнэ ${p.price.toLocaleString('en-US')}₮/${p.priceDetail.replace('-ийн үнэ', '')}-аас.` : ''} НӨАТ орсон. Захиалга Messenger-ээр.`.slice(0, 5000),
    'in stock',
    'new',
    `${Math.round(p.price)} MNT`,
    p.url,
    p.image,
    p.images.slice(1, 10).join(','),
    'BizPrint',
    `${p.category} > ${p.subName}`,
    'Business & Industrial > Advertising & Marketing',
    p.categorySlug,
    p.sub,
  ])
  return [cols, ...rows].map((r) => r.map(csvCell).join(',')).join('\n') + '\n'
}

export { priceLine }
