/**
 * BizPrint үнийн тооцоо — сайтын албан үнийн жагсаалтаас (catalog.json) шууд бодно.
 * catalog.json-ыг scripts/build-price-catalog.py → scripts/build-shop-catalog.py үүсгэнэ.
 * Энд зөвхөн дүрэм байна. Backend-ийн хуулбар: backend/src/products/catalog-pricing.ts
 */
import raw from './catalog.json'
import { mergeConstants, paperName, printPrice, printRound, quoteBoth, printMinQty, sanitizePrintInput, type CalcInput, type PricingConstants } from './print-engine'

export type Unit = 'm2' | 'pcs' | 'pack' | 'tier' | 'lm'
export type DeliveryClass = 'S' | 'M' | 'L' | 'XL' | 'INSTALL'
export type Tier = { min: number; inc: number }
export type BookTier = { min: number; ex: number }
export type Preset = { w: number; h: number; inc?: number }

export type Item = {
  code: string
  cat: string
  type: string
  family: string
  option: string
  unit: Unit
  pack?: number | null
  inc: number // НӨАТ орсон үнэ (албан жагсаалт)
  ex?: number // НӨАТ-гүй (м² тооцоонд)
  tiers?: Tier[]
  min?: number
  presets?: Preset[]
  /** м²-ын бараанд нэг ширхгийн хамгийн бага үнэ (жижиг хэмжээ зах зээлээс хямдрахгүй) */
  minPiece?: number
  delivery: DeliveryClass
  rope?: number // олс, бөгж — НӨАТ орсон, м²-аар
  addon?: boolean
  about: string
  needs: string
  /** Тухайн сонголтын өөрийн зураг (бэлгийн сет гэх мэт) — байхгүй бол бүтээгдэхүүний зураг */
  img?: string[]
  /** Барааны хуудасны slug-ийг тогтмол байлгах (холбоос эвдэхгүй) */
  slug?: string
  /** Дангаараа бараа болох үеийн нэр (Бараа материал) */
  name?: string
}

export type Book = { code: string; size: string; paper: string; pages: number; binding: string; tiers: BookTier[] }
export type Location = { name: string; district: string; zone: number }

export type ProductType = {
  name: string
  slug: string
  cat: string
  catSlug: string
  img: string[]
  codes: string[]
  addons?: string[]
  books?: boolean
  /** Ном, сэтгүүл, каталог — хуудас, хавтасны мэдээллээр томьёогоор (дижитал, офсет) бодно */
  print?: PrintDefaults
  note?: string
  external?: { url: string; label: string; note: string }
  about: string
  sort: number
  /** Картын үнэ, «Захиалах» товчны анхдагч сонголт (жишээ: ширээний туг → 1 тугтай суурьтай) */
  defaultCode?: string
  /** taxonomy-ийн гэр бүлээр салгасан бараа: тухайн гэр бүл (суурь, иш зэрэг дагалдах зүйл биш) */
  family?: string
  /** Шошго: new | sale | hot (lib/pricing/tags.ts). Байхгүй бол анхдагч */
  tags?: string[]
}

/** Томьёогоор бодох барааны анхдагч сонголт (хэрэглэгч бүгдийг нь өөрчилнө) */
export type PrintDefaults = {
  size: string
  pages: number
  paperGsm: number
  colorMode: 'color' | 'bw'
  hasCover: boolean
  coverGsm: number
  bindingType: string
  qty: number
  folding?: boolean
  /** Хэлбэрээр зүсэх (хаалганы өлгүүр, тусгай хэлбэр) анхдагчаар */
  dieCutting?: boolean
  /** Санал болгох хэмжээнүүд (байхгүй бол A4, A5, B5) */
  sizes?: string[]
  /** Нэг хуудсан хэвлэл (брошур, флаер, бланк): нүүрний оронд хэвлэх тал (1 эсвэл 2), хавтасгүй */
  sheet?: boolean
}

type Catalog = {
  /** Ном, сэтгүүлийн томьёоны тохиргоо (админ → Хэвлэлийн үнийн калькулятор). Байхгүй бол анхдагч */
  printEngine?: Partial<PricingConstants> | null
  /** Сайтын цэс (lib/pricing/menu.ts). Байхгүй бол анхдагч */
  menu?: unknown
  version: string
  vatRate: number
  categories: string[]
  categorySlugs: Record<string, string>
  types: ProductType[]
  items: Item[]
  books: Book[]
  delivery: {
    base: Record<'S' | 'M' | 'L' | 'XL', number>
    zoneAdd: Record<string, number>
    max: number
    countryside: string
    pickup: string
    time: string
    locations: Location[]
  }
}

export const catalog = raw as unknown as Catalog
export const BOOK_MIN = 200

/* ---------- Хайлт ---------- */

const itemByCode = new Map<string, Item>()
const bookByCode = new Map<string, Book>()
const typeBySlug = new Map<string, ProductType>()
function reindex() {
  itemByCode.clear()
  bookByCode.clear()
  typeBySlug.clear()
  for (const i of catalog.items) itemByCode.set(i.code, i)
  for (const b of catalog.books) bookByCode.set(b.code, b)
  for (const t of catalog.types) typeBySlug.set(t.slug, t)
}
reindex()

/* ---------- Админ дээр засварласан каталог (backend /api/site-catalog) ----------
 * Сайтад багцалсан catalog.json нь анхны утга. Админ хадгалсан хувилбарыг серверт татаж,
 * зөвхөн зөрүүг (patch) хөтөч рүү дамжуулна — хоёр тал ижил BASE дээр ижил patch хэрэглэнэ.
 */
export type CatalogDoc = Catalog & { types: Array<ProductType & { hidden?: boolean }> }
export type CatalogPatch = {
  version?: string
  vatRate?: number
  items?: Item[]
  removed?: string[]
  types?: CatalogDoc['types']
  categories?: string[]
  categorySlugs?: Record<string, string>
  books?: Book[]
  delivery?: Catalog['delivery']
  printEngine?: Partial<PricingConstants> | null
  menu?: unknown
}
const BASE: Catalog = {
  ...catalog,
  categories: [...catalog.categories],
  categorySlugs: { ...catalog.categorySlugs },
  types: [...catalog.types],
  items: [...catalog.items],
  books: [...catalog.books],
}
export const bundledCatalog = BASE
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** Серверт: админы хувилбар ба багцалсан catalog.json-ийн зөрүү */
export function makeCatalogPatch(doc: CatalogDoc | null | undefined): CatalogPatch | null {
  if (!doc || !Array.isArray(doc.items) || !Array.isArray(doc.types)) return null
  const p: CatalogPatch = {}
  const base = new Map(BASE.items.map((i) => [i.code, i]))
  const changed = doc.items.filter((i) => !same(base.get(i.code), i))
  if (changed.length) p.items = changed
  const codes = new Set(doc.items.map((i) => i.code))
  const removed = BASE.items.filter((i) => !codes.has(i.code)).map((i) => i.code)
  if (removed.length) p.removed = removed
  if (!same(BASE.types, doc.types)) p.types = doc.types
  for (const k of ['version', 'vatRate', 'categories', 'categorySlugs', 'books', 'delivery', 'printEngine', 'menu'] as const)
    if (doc[k] != null && !same(BASE[k], doc[k])) (p as Record<string, unknown>)[k] = doc[k]
  return Object.keys(p).length ? p : null
}

const replace = <T,>(arr: T[], next: T[]) => arr.splice(0, arr.length, ...next)
let patchKey = ''
/**
 * Patch-ийг BASE дээр хэрэглэнэ (export-ууд ижил объект хэвээр — in place). Давтан дуудахад аюулгүй.
 * Өөрчлөгдсөн бол true буцаана (taxonomy-г дахин бүтээх шаардлагатай).
 */
export function applyCatalogPatch(patch: CatalogPatch | null | undefined): boolean {
  const key = patch ? JSON.stringify(patch) : ''
  if (key === patchKey) return false
  patchKey = key
  const p = patch || {}
  const removed = new Set(p.removed || [])
  const changed = new Map((p.items || []).map((i) => [i.code, i]))
  const items = BASE.items.filter((i) => !removed.has(i.code)).map((i) => changed.get(i.code) || i)
  const known = new Set(items.map((i) => i.code))
  for (const i of p.items || []) if (!known.has(i.code)) items.push(i)
  replace(catalog.items, items)
  replace(catalog.types, (p.types || BASE.types).filter((t) => !(t as { hidden?: boolean }).hidden))
  replace(catalog.categories, p.categories || BASE.categories)
  replace(catalog.books, p.books || BASE.books)
  for (const k of Object.keys(catalog.categorySlugs)) delete catalog.categorySlugs[k]
  Object.assign(catalog.categorySlugs, p.categorySlugs || BASE.categorySlugs)
  catalog.delivery = p.delivery || BASE.delivery
  catalog.version = p.version || BASE.version
  catalog.vatRate = p.vatRate ?? BASE.vatRate
  catalog.printEngine = p.printEngine ?? BASE.printEngine
  catalog.menu = p.menu ?? BASE.menu
  reindex()
  return true
}
export const getItem = (code: string) => itemByCode.get(code)
export const getBook = (code: string) => bookByCode.get(code)
export const getType = (slug: string) => typeBySlug.get(slug)
export const typeOfCode = (code: string) => catalog.types.find((t) => t.codes.includes(code))
export const typesOf = (cat: string) => catalog.types.filter((t) => t.cat === cat)
export const categories = catalog.categories
export const catSlug = (cat: string) => catalog.categorySlugs[cat]
export const catBySlug = (slug: string) => Object.keys(catalog.categorySlugs).find((c) => catalog.categorySlugs[c] === slug)

/** Тухайн бүтээгдэхүүний үндсэн сонголтуудыг «төрөл» (family)-өөр бүлэглэнэ */
export function familiesOfType(t: ProductType) {
  const map = new Map<string, Item[]>()
  for (const code of t.codes) {
    const it = getItem(code)
    if (!it) continue
    const arr = map.get(it.family) || []
    arr.push(it)
    map.set(it.family, arr)
  }
  return [...map.entries()].map(([name, items]) => ({ name, items }))
}

/* ---------- Мөнгө ---------- */

/** Албан жагсаалтын бөөрөнхийлөлт: 10,000₮-өөс дээш 100₮, доош 10₮ хүртэл */
export const roundp = (x: number) => (x >= 10000 ? Math.round(x / 100) * 100 : Math.round(x / 10) * 10)
export const fmt = (n: number) => Math.round(n).toLocaleString('en-US') + '₮'
export const vatPart = (inc: number) => inc - Math.round(inc / (1 + catalog.vatRate))
const num = (n: number) => (Math.round(n * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })
const qtyFmt = (n: number) => n.toLocaleString('en-US')

export function tierFor<T extends { min: number }>(tiers: T[], qty: number): T {
  let t = tiers[0]
  for (const x of tiers) if (qty >= x.min) t = x
  return t
}

/**
 * Шатлалтай үнийн нийт дүн. Дараагийн шатлалын бага хэмжээгээр авахаас
 * илүү үнэтэй гарахгүй (ж: 49ш нь 50ш-ийн нийт дүнгээс хэтрэхгүй).
 * backend/src/products/catalog-pricing.ts-д ижил дүрэм бий.
 */
export function tierTotal<T extends { min: number }>(tiers: T[], qty: number, unit: (t: T) => number) {
  const tier = tierFor(tiers, qty)
  let total = unit(tier) * qty
  let capped: T | undefined
  for (const x of tiers) {
    if (x.min > qty && unit(x) * x.min < total) {
      total = unit(x) * x.min
      capped = x
    }
  }
  return { total, tier, capped }
}

const capNote = (c: { min: number }) => `Дээд хязгаар: ${qtyFmt(c.min)} ширхгийн нийт дүнгээс хэтрэхгүй`

export function unitLabel(u: Unit) {
  return u === 'm2' ? 'м²' : u === 'pack' ? 'багц' : u === 'lm' ? 'м' : 'ш'
}

/** «…₮-с» эхлэх үнэ */
export function fromPrice(it: Item): { inc: number; per: string } {
  // Тиражийн бараа: хамгийн бага захиалгын НИЙТ үнэ («45,000₮ / 100ш-аас»).
  // Өмнө нь хамгийн том тиражийн ширхгийн үнийг (380₮/ш) харуулж, хэрэглэгчийг төөрөгдүүлж байсан.
  if (it.unit === 'tier' && it.tiers?.length) {
    const min = Math.max(1, it.min || it.tiers[0].min || 1)
    const t = tierFor(it.tiers, min)
    return min > 1 ? { inc: t.inc * min, per: `${min}ш` } : { inc: t.inc, per: 'ш' }
  }
  if (it.unit === 'pack') return { inc: it.inc, per: `${it.pack}ш` }
  return { inc: it.inc, per: unitLabel(it.unit) }
}

/** Дагалдах хэрэгсэл (суурь, иш, хөл) — үндсэн барааны «-аас» үнэ, картын үнэд тооцохгүй */
export const ACCESSORY_FAMILIES = new Set(['Тугны суурь, иш', 'Стендний хөл'])

/** Картын үнэ бодох кодууд: тухайн гэр бүлийн бараа, дагалдах хэрэгслийг хасна (бүгд хасагдвал бүгдийг) */
export function mainCodes(t: ProductType): string[] {
  const own = t.codes.filter((c) => {
    const it = getItem(c)
    if (!it) return false
    if (t.family) return it.family === t.family
    return !ACCESSORY_FAMILIES.has(it.family)
  })
  return own.length ? own : t.codes
}

/** Үнэгүй (үнийн санал авах) бараа: бүх үндсэн код inc ≤ 0, тираж/бэлэн хэмжээний үнэгүй */
export const isQuoteItem = (it: Item | undefined) => !!it && !(it.inc > 0) && !it.tiers?.length && !it.presets?.some((x) => x.inc)
export function isQuoteType(t: ProductType) {
  if (t.print || t.books || t.external) return false
  const c = mainCodes(t)
  return c.length > 0 && c.every((x) => isQuoteItem(getItem(x)))
}

export function typeFromPrice(t: ProductType) {
  const pf = printFromPrice(t)
  if (pf) return pf
  if (t.defaultCode && t.codes.includes(t.defaultCode)) {
    const it = getItem(t.defaultCode)
    if (it) return fromPrice(it)
  }
  // Үнэтэй бараа байвал «үнийн санал авах» (0₮) барааг «-аас» үнэд тооцохгүй
  const all = mainCodes(t).map((c) => getItem(c)).filter((i): i is Item => !!i)
  const priced = all.filter((i) => !isQuoteItem(i))
  const fps = (priced.length ? priced : all).map((i) => fromPrice(i))
  return fps.reduce((a, b) => (b.inc < a.inc ? b : a), fps[0] || { inc: 0, per: 'ш' })
}

/** м² барааны нэг ширхгийн үнэ (бэлэн хэмжээ бол жагсаалтынх) */
export function m2PiecePrice(it: Item, w: number, h: number) {
  const p = it.presets?.find((x) => x.w === w && x.h === h && x.inc)
  if (p?.inc) return { inc: p.inc, preset: true }
  const ex = it.ex ?? it.inc / (1 + catalog.vatRate)
  return { inc: Math.max(it.minPiece || 0, roundp(ex * (1 + catalog.vatRate) * w * h)), preset: false }
}

/* ---------- Мөр ---------- */

export type PrintSpec = Omit<CalcInput, 'quantity'>
export type Line =
  | { id: string; kind: 'item'; code: string; w?: number; h?: number; qty: number; rope?: boolean; addons?: Record<string, number> }
  | { id: string; kind: 'book'; code: string; qty: number }
  | { id: string; kind: 'print'; code: string; qty: number; spec: PrintSpec }

/** Ном, сэтгүүлийн томьёоны идэвхтэй тохиргоо */
export const printConstants = () => mergeConstants(catalog.printEngine)

export const PRINT_SIZE_LABEL: Record<string, string> = {
  A3: 'A3 (297×420 мм)', A4: 'A4 (210×297 мм)', B5: 'B5 (176×250 мм)', A5: 'A5 (148×210 мм)', A6: 'A6 (105×148 мм)', DL: 'DL (99×210 мм)', B3: 'B3 (353×500 мм)',
  A2: 'A2 (420×594 мм)', B2: 'B2 (500×707 мм)', A1: 'A1', B1: 'B1', A0: 'A0', B0: 'B0',
}
export const printSizeName = (s: { paperSize: string; customW?: number; customH?: number }) =>
  s.paperSize === 'custom' ? `${s.customW}×${s.customH} мм` : s.paperSize

/** Барааны анхдагч сонголтоос томьёоны оролт */
export function printInputFrom(d: PrintDefaults, qty = d.qty): CalcInput {
  return {
    quantity: qty, totalPages: d.pages, paperSize: d.size, paperGsm: d.paperGsm, colorMode: d.colorMode,
    folding: !!d.folding, uvCoating: false, dieCutting: !!d.dieCutting, embossing: false,
    bindingType: d.bindingType, hasCover: d.hasCover, coverGsm: d.coverGsm, coverColorMode: 'color',
  }
}

/** Томьёогоор бодох барааны «-аас» үнэ: анхдагч сонголтоор 1,000 ширхэгт хямд аргын ширхгийн үнэ */
export function printFromPrice(t: ProductType) {
  if (!t.print) return null
  const C = printConstants()
  const q = quoteBoth(sanitizePrintInput(printInputFrom(t.print, 1000), C), C)
  const best = q[q.recommended]
  return { inc: printRound(best.total / 1000), per: 'ш' }
}

export type Priced = {
  title: string
  subtitle: string
  inc: number // НӨАТ орсон нийт
  steps: string[]
  delivery: DeliveryClass
  cartQty: number // сагсанд орох тоо (unit_price = inc / cartQty)
  warning?: string
}

export function priceLine(line: Line): Priced | null {
  if (line.kind === 'print') {
    const it = getItem(line.code)
    if (!it) return null
    const C = printConstants()
    const input = sanitizePrintInput({ ...line.spec, quantity: line.qty }, C)
    input.quantity = Math.max(printMinQty(input), input.quantity) // 1 ширхэг брошур хэвлэдэггүй
    // Сонгосон арга (хэт жижиг ажилд офсет → дижитал), өгөөгүй бол хямд арга; их тоо бага тооноос хямд гарахгүй
    const r = printPrice(input, C)
    const method = r.method
    const inc = printRound(r.total)
    const sheet = !input.hasCover && input.totalPages <= 2
    const cover = sheet ? '' : input.hasCover ? `хавтас ${paperName(C, input.coverGsm, input.coverFinish)}` : 'хавтасгүй'
    return {
      title: it.family || it.type,
      subtitle: [
        printSizeName(input), sheet ? `${input.totalPages} тал` : `${input.totalPages} нүүр`,
        `${sheet ? '' : 'дотор '}${paperName(C, input.paperGsm, input.paperFinish)}, ${input.colorMode === 'color' ? 'өнгөт' : 'хар цагаан'}`,
        cover, input.bindingType || '',
        ...(method === 'offset' ? [input.folding && sheet && 'нугалаа', input.uvCoating && 'UV лак', input.dieCutting && 'тигел', input.embossing && 'эмбосс'] : [input.folding && sheet && 'нугалаа', input.dieCutting && 'тигел']).filter((x): x is string => !!x),
        method === 'offset' ? 'офсет хэвлэл' : 'дижитал хэвлэл',
      ].filter(Boolean).join(' · '),
      inc,
      steps: [`${qtyFmt(input.quantity)} ш × ${fmt(Math.round(inc / input.quantity))} (${method === 'offset' ? 'офсет' : 'дижитал'})`],
      delivery: input.quantity >= 1000 ? 'L' : 'M',
      cartQty: input.quantity,
      warning: r.warnings[0],
    }
  }
  if (line.kind === 'book') {
    const b = getBook(line.code)
    if (!b) return null
    const qty = Math.max(BOOK_MIN, Math.round(line.qty || 0))
    const bookPer = (x: { ex: number }) => roundp(x.ex * (1 + catalog.vatRate))
    const { total, tier: t, capped } = tierTotal(b.tiers, qty, bookPer)
    const per = bookPer(t)
    return {
      title: `Ном, сэтгүүл ${b.size}`,
      subtitle: `${b.pages} нүүр · ${b.paper} · ${b.binding}`,
      inc: total,
      steps: [`${qtyFmt(qty)} ш × ${fmt(per)} (${qtyFmt(t.min)}+ ширхгийн үнэ)`, ...(capped ? [capNote(capped)] : [])],
      delivery: qty >= 1000 ? 'L' : 'M',
      cartQty: qty,
      warning: (line.qty || 0) < BOOK_MIN ? `Хамгийн бага захиалга ${BOOK_MIN} ш` : undefined,
    }
  }

  const it = getItem(line.code)
  if (!it) return null
  const subtitle = [it.option, it.unit === 'pack' ? `${qtyFmt(it.pack || 0)}ш багц` : ''].filter(Boolean).join(' · ')
  const qty = Math.max(1, Math.round(line.qty || 1))
  const steps: string[] = []
  let inc = 0
  let cartQty = qty
  let warning: string | undefined

  switch (it.unit) {
    case 'm2': {
      const w = Math.max(0, line.w || 0)
      const h = Math.max(0, line.h || 0)
      const area = w * h
      const piece = m2PiecePrice(it, w, h)
      const rope = line.rope && it.rope ? roundp(it.rope * area) : 0
      inc = (piece.inc + rope) * qty
      steps.push(
        piece.preset
          ? `Бэлэн хэмжээ ${num(w)} × ${num(h)} м: ${fmt(piece.inc)}`
          : `${num(w)} × ${num(h)} м = ${num(area)} м² × ${fmt(it.inc)}/м² = ${fmt(piece.inc)}`,
      )
      if (rope) steps.push(`Олс, бөгж: ${num(area)} м² × ${fmt(it.rope!)} = ${fmt(rope)}`)
      if (qty > 1) steps.push(`× ${qty} ш`)
      if (area <= 0) warning = 'Хэмжээгээ оруулна уу'
      break
    }
    case 'pack':
      inc = it.inc * qty
      steps.push(`${qty} багц × ${qtyFmt(it.pack || 0)}ш = ${qtyFmt(qty * (it.pack || 0))} ш`, `${qty} × ${fmt(it.inc)}`)
      break
    case 'tier': {
      const min = it.min || 1
      const q = Math.max(min, Math.round(line.qty || min))
      const r = tierTotal(it.tiers?.length ? it.tiers : [{ min, inc: it.inc }], q, (x) => x.inc)
      const t = r.tier
      inc = r.total
      cartQty = q
      steps.push(`${qtyFmt(q)} ш × ${fmt(t.inc)} (${qtyFmt(t.min)}+ ширхгийн үнэ)`)
      if (r.capped) steps.push(capNote(r.capped))
      if ((line.qty || 0) < min) warning = `Хамгийн бага захиалга ${min} ш`
      break
    }
    case 'lm': {
      const len = Math.max(0, line.qty || 0)
      inc = Math.round(it.inc * len)
      cartQty = 1
      steps.push(`${num(len)} м × ${fmt(it.inc)}`)
      break
    }
    default:
      inc = it.inc * qty
      steps.push(`${qty} ш × ${fmt(it.inc)}`)
  }

  // Хаягийн нэмэлт бүрэлдэхүүн (реле, тог бууруулагч, кран…)
  for (const [code, n] of Object.entries(line.addons || {})) {
    const a = getItem(code)
    const q = Math.max(0, Math.round(n || 0))
    if (!a || !q) continue
    inc += a.inc * q
    steps.push(`+ ${a.family}: ${q} × ${fmt(a.inc)}`)
    cartQty = 1 // нэмэлттэй бол нэг иж бүрдэл болгож сагслана
  }

  return { title: it.family, subtitle, inc, steps, delivery: it.delivery, cartQty, warning }
}

/* ---------- Хүргэлт ---------- */

export type Shipping = { mode: 'pickup' } | { mode: 'city'; location: string } | { mode: 'countryside' }

const ORDER: DeliveryClass[] = ['S', 'M', 'L', 'XL']
export const SIZE_LABEL: Record<'S' | 'M' | 'L' | 'XL', string> = { S: 'жижиг', M: 'дунд', L: 'том', XL: 'маш том' }

export function shippingFee(priced: Priced[], ship: Shipping) {
  const classes = priced.map((p) => p.delivery).filter((c) => c !== 'INSTALL') as ('S' | 'M' | 'L' | 'XL')[]
  const hasInstall = priced.some((p) => p.delivery === 'INSTALL')
  if (ship.mode === 'pickup' || classes.length === 0) return { fee: 0, note: ship.mode === 'pickup' ? catalog.delivery.pickup : '', hasInstall }
  const cls = classes.reduce((a, c) => (ORDER.indexOf(c) > ORDER.indexOf(a) ? c : a), 'S' as 'S' | 'M' | 'L' | 'XL')
  let zone = 1
  let place = 'Аймаг, сум (унаа, каргоны цэг хүртэл)'
  if (ship.mode === 'city') {
    const loc = catalog.delivery.locations.find((l) => l.name === ship.location)
    zone = loc?.zone || 1
    place = loc ? `${loc.name} (${loc.district})` : ''
  }
  const fee = Math.min(catalog.delivery.base[cls] + (catalog.delivery.zoneAdd[String(zone)] || 0), catalog.delivery.max)
  return { fee, note: `${place} · Бүс ${zone} · ${SIZE_LABEL[cls]} ачаа`, hasInstall }
}
