/**
 * Excel / CSV-ээс бүтээгдэхүүний жагсаалт уншина.
 *   Баганын нэрийг монгол/англи олон хувилбараар таньна (Нэр, Name, Бүтээгдэхүүн …).
 */
import { ATTR_FIELDS, SERVICE_FIELDS, type AttrKey, type CatalogGroup, type CatalogProduct } from './types'

type Key = keyof Omit<CatalogProduct, 'id' | 'images' | 'badge' | 'attrs' | 'body' | 'captions' | 'photo_meta'> | AttrKey
const HEADERS: Record<Key, string[]> = {
  name: ['нэр', 'бүтээгдэхүүн', 'бүтээгдэхүүний нэр', 'барааны нэр', 'бараа', 'name', 'product', 'product name', 'title'],
  sku: ['код', 'sku', 'барааны код', 'бүтээгдэхүүний код', 'code', 'item code', 'артикул', 'дугаар'],
  category: ['ангилал', 'төрөл', 'бүлэг', 'category', 'group', 'type'],
  price: ['үнэ', 'зарах үнэ', 'нэгж үнэ', 'price', 'unit price', 'sale price'],
  old_price: ['хуучин үнэ', 'хямдралгүй үнэ', 'жинхэнэ үнэ', 'old price', 'compare price', 'regular price'],
  unit: ['нэгж', 'хэмжих нэгж', 'unit', 'uom'],
  description: ['тайлбар', 'танилцуулга', 'дэлгэрэнгүй', 'description', 'details', 'desc'],
  image: ['зураг', 'зургийн холбоос', 'image', 'image url', 'photo', 'picture', 'img'],
  group: ['салбар', 'салбарын код', 'sector'],
  material: ['материал', 'түүхий эд', 'материал / түүхий эд', 'material'],
  size: ['хэмжээ', 'жин', 'эзэлхүүн', 'хэмжээ, жин, эзэлхүүн', 'size'],
  color: ['өнгө', 'өнгө, загварын сонголт', 'color'],
  packaging: ['савлагаа', 'савлагаа, нэг хайрцаг дахь тоо', 'packaging'],
  ingredients: ['орц', 'орц найрлага', 'найрлага', 'ingredients'],
  shelf_life: ['хадгалах хугацаа', 'хадгалах хугацаа, нөхцөл', 'shelf life'],
  allergens: ['харшил', 'харшил үүсгэгч', 'allergens'],
  wholesale: ['бөөний үнэ', 'wholesale'],
  moq: ['хамгийн бага захиалга', 'доод захиалга', 'moq'],
  capacity: ['хүчин чадал', 'сарын хүчин чадал', 'сарын үйлдвэрлэх хүчин чадал', 'capacity'],
  lead_time: ['нийлүүлэх хугацаа', 'lead time'],
  certs: ['гэрчилгээ', 'гэрчилгээ, шагнал', 'certificates'],
  includes: ['багтах зүйл', 'үйлчилгээнд багтах зүйл', 'багтсан'],
  price_model: ['үнийн нөхцөл', 'үнийн хэлбэр'],
  duration: ['гүйцэтгэх хугацаа', 'хугацаа'],
  service_area: ['үйлчлэх бүс', 'үйлчлэх газар', 'хамрах бүс'],
  schedule: ['ажлын цаг', 'цагийн хуваарь'],
  experience: ['туршлага', 'туршлага, гүйцэтгэсэн ажил'],
  booking: ['захиалах арга', 'захиалга'],
  payment: ['төлбөрийн хэлбэр', 'төлбөр'],
  kind: ['төрөл (бараа/үйлчилгээ)', 'бараа/үйлчилгээ'],
  maker: ['үйлдвэрлэгч', 'үйлдвэрлэгчийн нэр', 'овог нэр', 'брэнд'], region: ['сум', 'хороо', 'сум / хороо', 'сум, хороо'], phone: ['утас', 'утасны дугаар', 'phone'], sector: [],
  author: ['зохиогч', 'бичсэн', 'author'], year: ['он', 'огноо', 'year'], class_of: ['төгссөн он', 'анги', 'төгсөлт'], position: ['албан тушаал', 'тушаал'],
  born: ['төрсөн он', 'төрсөн'], died: ['нас барсан он', 'нас барсан'], birthplace: ['төрсөн газар'], father: ['эцэг', 'аав'], mother: ['эх', 'ээж'], spouse: ['эхнэр/нөхөр', 'гэргий', 'эхнэр', 'нөхөр'], occupation: ['мэргэжил', 'ажил'], gen: ['үе'],
}

const norm = (s: unknown) => String(s ?? '').toLowerCase().replace(/[_*:]/g, ' ').replace(/\s+/g, ' ').trim()

/** Толгой мөрнөөс багана → талбарын зураглал */
export function mapHeaders(header: unknown[]): Partial<Record<Key, number>> {
  const out: Partial<Record<Key, number>> = {}
  header.forEach((h, i) => {
    const n = norm(h)
    if (!n) return
    for (const [k, alts] of Object.entries(HEADERS) as [Key, string[]][]) {
      if (out[k] != null) continue
      if (alts.includes(n)) { out[k] = i; return }
    }
  })
  // яг таарахгүй бол агуулсан үгээр
  header.forEach((h, i) => {
    const n = norm(h)
    if (!n || Object.values(out).includes(i)) return
    for (const [k, alts] of Object.entries(HEADERS) as [Key, string[]][]) {
      if (out[k] == null && alts.some((a) => a.length > 2 && n.includes(a))) { out[k] = i; return }
    }
  })
  return out
}

export function parseNum(v: unknown): number | null {
  if (v == null || v === '') return null
  if (typeof v === 'number') return Number.isFinite(v) && v >= 0 ? v : null
  const s = String(v).replace(/[\s₮$,]|төг(рөг)?/gi, '')
  const n = Number(s)
  return Number.isFinite(n) && n >= 0 ? n : null
}

/** Хүснэгтийн мөрүүд (эхнийх нь толгой) → бүтээгдэхүүн */
export function rowsToProducts(rows: unknown[][]): { products: CatalogProduct[]; missingName: boolean } {
  // Толгой мөр нь эхний 5 мөрийн дундаас «нэр» багана олдсон эхнийх
  let hi = 0, map: Partial<Record<Key, number>> = {}
  for (let i = 0; i < Math.min(5, rows.length); i++) {
    const m = mapHeaders(rows[i] || [])
    if (m.name != null) { hi = i; map = m; break }
  }
  if (map.name == null) return { products: [], missingName: true }
  const cell = (r: unknown[], k: Key) => (map[k] == null ? '' : r[map[k]!])
  const str = (v: unknown) => (v == null ? '' : typeof v === 'object' && v && 'text' in (v as object) ? String((v as { text: unknown }).text) : String(v)).trim()
  const products: CatalogProduct[] = []
  rows.slice(hi + 1).forEach((r, i) => {
    if (!r) return
    const name = str(cell(r, 'name'))
    if (!name) return
    products.push({
      id: `i${Date.now().toString(36)}${i}`,
      name,
      sku: str(cell(r, 'sku')),
      category: str(cell(r, 'category')),
      price: parseNum(cell(r, 'price')),
      old_price: parseNum(cell(r, 'old_price')),
      unit: str(cell(r, 'unit')),
      description: str(cell(r, 'description')),
      image: /^https?:\/\//i.test(str(cell(r, 'image'))) ? str(cell(r, 'image')) : '',
      group: str(cell(r, 'group')),
      attrs: Object.fromEntries([...ATTR_FIELDS.map((f) => f.k), ...SERVICE_FIELDS.map((f) => f.k), 'maker', 'region', 'phone'].map((k) => [k, str(cell(r, k as Key))]).filter(([, v]) => v)),
      kind: /үйлчилгээ|service/i.test(str(cell(r, 'kind'))) ? 'service' : 'product',
    })
  })
  return { products, missingName: false }
}

/**
 * Sheet-ээс ирсэн жагсаалтыг одоогийнхтой нэгтгэнэ: код (SKU), эсвэл код байхгүй бол нэрээр таарвал шинэчилнэ
 * (Sheet-д зураг байхгүй бол одоогийн зургийг үлдээнэ), шинэ нь нэмэгдэнэ. Sheet-д байхгүй бараа хэвээр үлдэнэ.
 */
export function mergeProducts(cur: CatalogProduct[], inc: CatalogProduct[]) {
  const key = (p: CatalogProduct) => (p.sku.trim() ? 's:' + p.sku.trim().toLowerCase() : 'n:' + p.name.trim().toLowerCase())
  const idx = new Map(cur.map((p, i) => [key(p), i]))
  const out = [...cur]
  let updated = 0, added = 0
  const seen = new Set<string>()
  for (const p of inc) {
    const k = key(p)
    if (seen.has(k)) continue
    seen.add(k)
    const i = idx.get(k)
    if (i == null) { out.push(p); added++; continue }
    const o = out[i]
    // Sheet-д байхгүй талбаруудыг (зураг, цомог, шошго) хадгална
    const n = { ...p, id: o.id, image: p.image || o.image, images: p.images?.length ? p.images : o.images, badge: p.badge || o.badge }
    if (JSON.stringify(n) !== JSON.stringify(o)) { out[i] = n; updated++ }
  }
  return { products: out.slice(0, 5000), updated, added, untouched: cur.filter((p) => !seen.has(key(p))).length }
}

/** Excel-ийн «Салбар» нүдийг (код «01», «1» эсвэл нэр) салбарын код болгоно */
export function resolveGroup(v: string | undefined, groups: CatalogGroup[]): string {
  const s = String(v || '').trim().toLowerCase()
  if (!s || !groups.length) return ''
  const n = s.match(/^\d{1,2}/)?.[0]
  const byCode = groups.find((g) => g.code === s || (n && Number(g.code) === Number(n)))
  if (byCode) return byCode.code
  return groups.find((g) => g.name.toLowerCase() === s || g.name.toLowerCase().startsWith(s) || s.includes(g.name.toLowerCase()))?.code || ''
}

/** Зургийн файлын нэрнээс түлхүүр: өргөтгөлгүй, жижиг үсэг */
export const fileKey = (name: string) => name.replace(/\.[^.]+$/, '').trim().toLowerCase().replace(/[\s_]+/g, ' ')
/** Хувилбарын дагавар хасна: «p01_v2», «Цай (3)», «sku-1 v1» → нэг бараа */
export const variantKey = (name: string) => fileKey(name).replace(/[\s_-]*v(ar)?\d{1,2}$/i, '').replace(/\s*\(\d+\)$/, '').trim() || fileKey(name)

/**
 * Зургийн файлуудыг бараатай тааруулна (код эсвэл нэр). Таараагүйг хувилбараар нь бүлэглэнэ —
 * тэдгээрээс шинэ бараа үүсгэж болно (бүлгийн эхний зураг нүүр зураг болно).
 */
export function matchImages<F extends { name: string }>(files: F[], products: Pick<CatalogProduct, 'id' | 'sku' | 'name'>[]) {
  const idx = new Map<string, string>()
  for (const p of products) {
    if (p.name.trim()) idx.set(fileKey(p.name), p.id)
    if (p.sku.trim()) { const k = fileKey(p.sku); idx.set(k, p.id); idx.set(k.replace(/ /g, '-'), p.id) }
  }
  /** primary — бараанд оноох эхний (нүүр) зураг; бусад нь цомогт нэмэгдэнэ */
  const matched: { file: F; id: string; primary: boolean }[] = []
  const groups = new Map<string, F[]>()
  const used = new Set<string>()
  const sorted = [...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
  for (const f of sorted) {
    const k = fileKey(f.name), v = variantKey(f.name)
    const d = k.replace(/ \d{1,2}$/, '') // «01-001_1» → «01-001»
    const id = idx.get(k) || idx.get(k.replace(/ /g, '-')) || idx.get(v) || idx.get(v.replace(/ /g, '-')) || (d !== k ? idx.get(d) || idx.get(d.replace(/ /g, '-')) : undefined)
    // нэг бараанд эхний (v1) зураг л нүүр зураг болно
    if (id) { matched.push({ file: f, id, primary: !used.has(id) }); used.add(id); continue }
    if (!groups.has(v)) groups.set(v, [])
    groups.get(v)!.push(f)
  }
  return { matched, orphans: [...groups.entries()].map(([key, fs]) => ({ key, label: fs[0].name.replace(/\.[^.]+$/, '').replace(/[\s_-]*v(ar)?\d{1,2}$/i, '').replace(/\s*\(\d+\)$/, '').trim(), files: fs })) }
}

/** CSV (таслал, цэг таслал, tab) — хашилт доторх таслалыг зөв уншина */
export function parseCsv(text: string): string[][] {
  text = text.replace(/^﻿/, '')
  const first = text.split(/\r?\n/, 1)[0] || ''
  const counts = [',', ';', '\t'].map((d) => [d, first.split(d).length] as const)
  const delim = counts.sort((a, b) => b[1] - a[1])[0][0]
  const rows: string[][] = []
  let row: string[] = [], cur = '', q = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++ } else q = false }
      else cur += ch
    } else if (ch === '"') q = true
    else if (ch === delim) { row.push(cur); cur = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(cur); rows.push(row); row = []; cur = ''
    } else cur += ch
  }
  if (cur || row.length) { row.push(cur); rows.push(row) }
  return rows.filter((r) => r.some((c) => c.trim()))
}

/** Файлыг уншина: .xlsx (exceljs), .csv/.txt */
export async function readProductFile(file: File): Promise<{ products: CatalogProduct[]; missingName: boolean }> {
  const ext = (file.name.split('.').pop() || '').toLowerCase()
  if (ext === 'csv' || ext === 'txt' || ext === 'tsv') return rowsToProducts(parseCsv(await file.text()))
  if (ext === 'xlsx') {
    const ExcelJS = (await import('exceljs')).default
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.load(await file.arrayBuffer())
    const ws = wb.worksheets[0]
    if (!ws) return { products: [], missingName: true }
    const rows: unknown[][] = []
    ws.eachRow({ includeEmpty: false }, (r) => {
      const vals = (r.values as unknown[]).slice(1).map((v) => {
        if (v && typeof v === 'object') {
          const o = v as { result?: unknown; text?: unknown; richText?: { text: string }[]; hyperlink?: string }
          if (o.richText) return o.richText.map((t) => t.text).join('')
          if (o.hyperlink && typeof o.text === 'string') return /^https?:/.test(o.hyperlink) ? o.hyperlink : o.text
          if (o.result != null) return o.result
          if (o.text != null) return o.text
        }
        return v
      })
      rows.push(vals)
    })
    return rowsToProducts(rows)
  }
  throw new Error('Зөвхөн .xlsx эсвэл .csv файл оруулна уу (.xls бол Excel-ээс «Save as .xlsx» хийнэ үү).')
}

/** Жишээ Excel файл */
export async function templateXlsx(opts: { groups?: CatalogGroup[]; detailed?: boolean; byRegion?: boolean; sectors?: CatalogGroup[] } = {}): Promise<Blob> {
  const ExcelJS = (await import('exceljs')).default
  const wb = new ExcelJS.Workbook()
  const ws = wb.addWorksheet('Бүтээгдэхүүн')
  const groups = opts.byRegion ? (opts.sectors || []) : opts.groups || []
  const std = groups.length > 0 || !!opts.detailed || !!opts.byRegion
  ws.columns = [
    { header: 'Нэр', key: 'name', width: 32 },
    { header: std ? 'Дугаар' : 'Код', key: 'sku', width: 10 },
    ...(opts.byRegion ? [{ header: 'Үйлдвэрлэгч', key: 'maker', width: 24 }, { header: 'Сум / хороо', key: 'region', width: 18 }, { header: 'Утас', key: 'phone', width: 14 }] : []),
    groups.length ? { header: 'Салбар', key: 'group', width: 30 } : { header: 'Ангилал', key: 'category', width: 18 },
    { header: 'Үнэ', key: 'price', width: 12 },
    ...(std ? [] : [{ header: 'Хуучин үнэ', key: 'old', width: 12 }]),
    { header: 'Нэгж', key: 'unit', width: 8 },
    { header: 'Тайлбар', key: 'desc', width: 50 },
    ...(std ? [{ header: 'Төрөл (Бараа/Үйлчилгээ)', key: 'kind', width: 14 }] : []),
    ...(opts.detailed ? ATTR_FIELDS.map((f) => ({ header: f.label.replace(/ \(.*\)$/, ''), key: f.k, width: 22 })) : []),
    ...(opts.detailed ? SERVICE_FIELDS.map((f) => ({ header: f.label, key: f.k, width: 22 })) : []),
    ...(std ? [] : [{ header: 'Зураг', key: 'img', width: 40 }]),
  ]
  if (std) {
    const g = groups[0] ? `${groups[0].code} ${groups[0].name}` : ''
    ws.addRow({ name: 'Жишээ: Арьсан цүнх', sku: '1', maker: 'Б.Сараа', region: '5-р хороо', phone: '9911-2233', group: g, price: 85000, unit: 'ш', desc: 'Гар хийцийн, бат бөх оёдолтой. Зургаа «1_1.jpg», «1_2.jpg» гэж нэрлээд бөөнөөр оруулбал энэ бараатай таарна.', material: 'Үхрийн жинхэнэ арьс', size: '30×20×8 см', wholesale: '75,000₮ (10-аас дээш)', moq: '5 ш', capacity: '100 ш', lead_time: '7 хоног', kind: 'Бараа' })
    ws.addRow({ name: 'Жишээ: Хувцасны оёдол, засвар', sku: '2', maker: 'Д.Оюун', region: '3-р хороо', phone: '8811-2233', group: groups.find((x) => /үйлчилгээ/i.test(x.name)) ? `${groups.find((x) => /үйлчилгээ/i.test(x.name))!.code} ${groups.find((x) => /үйлчилгээ/i.test(x.name))!.name}` : g, price: 5000, unit: 'удаа', desc: 'Хувцасны хэмжээ тааруулах, засвар, захиалгат оёдол. Зургаа «2_1.jpg» (ажиллаж буй), «2_2.jpg» (гүйцэтгэсэн ажил) гэж нэрлэнэ.', kind: 'Үйлчилгээ', includes: 'Хэмжээ авах, засах, индүүдэх', price_model: '-аас эхэлнэ, удаагаар', duration: '1–3 хоног', service_area: 'Баянгол дүүрэг', schedule: 'Да–Ба 09–18', experience: '8 жил', booking: 'Утсаар', payment: 'Бэлэн, QPay' })
    if (groups.length) {
      const list = wb.addWorksheet('Салбарууд')
      list.columns = [{ header: 'Салбар', key: 'g', width: 40 }]
      groups.forEach((x) => list.addRow({ g: `${x.code} ${x.name}` }))
      for (let r = 2; r <= 400; r++) ws.getCell(`C${r}`).dataValidation = { type: 'list', allowBlank: true, formulae: [`Салбарууд!$A$2:$A$${groups.length + 1}`] }
    }
  } else {
    ws.addRow({ name: 'Жишээ: Ногоон цай 100г', sku: 'TEA-001', category: 'Цай', price: 12500, old: 15000, unit: 'ш', desc: 'Байгалийн ногоон цай. Зургийн файлаа «TEA-001.jpg» гэж нэрлээд бөөнөөр оруулбал автоматаар таарна.', img: '' })
    ws.addRow({ name: 'Жишээ: Эспрессо кофе 250г', sku: 'COF-002', category: 'Кофе', price: 28000, unit: 'ш', desc: 'Шарж бэлтгэсэн кофены үр.', img: '' })
  }
  ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } }
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9531F' } }
  const buf = await wb.xlsx.writeBuffer()
  return new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}
