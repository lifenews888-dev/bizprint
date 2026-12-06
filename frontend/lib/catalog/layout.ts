/**
 * КАТАЛОГИЙН ХУУДАСЛАЛТ — цэвэр функц.
 *   Өгөгдөл → хуудсуудын жагсаалт (мм нэгжтэй энгийн дүрсүүд: rect, circle, line, text, image, qr).
 *   Вэб үзүүлэгч (SVG) ба PDF (jsPDF) хоёулаа яг энэ дүрсүүдийг зурдаг тул дэлгэц ба хэвлэл 1:1 таарна.
 *   Текстийн мөр таслалтыг энд хийнэ — `measure` нь фонтын бодит өргөнийг өгнө (хөтөч дээр canvas-аар).
 */
import type { CatalogData, CatalogProduct, CatalogSize, CatalogTemplate } from './types'

export const PAGE_SIZE: Record<CatalogSize, { w: number; h: number }> = {
  A4: { w: 210, h: 297 },
  A5: { w: 148, h: 210 },
}
export const PT = 0.3528 // 1pt = мм
export const BLEED = 3
/** Текстийн дээд захаас суурь шугам хүртэл (фонтын хэмжээний хувиар) — SVG ба PDF ижил томьёо */
export const ASCENT = 0.8

/** Текстийн өргөн (мм): text, фонтын хэмжээ (pt), тод эсэх */
export type Measure = (text: string, pt: number, bold: boolean) => number

export type El =
  | { t: 'rect'; x: number; y: number; w: number; h: number; fill: string; r?: number; opacity?: number; stroke?: string; sw?: number; bleed?: boolean }
  | { t: 'circle'; cx: number; cy: number; r: number; fill: string; opacity?: number }
  | { t: 'line'; x1: number; y1: number; x2: number; y2: number; color: string; w: number; dash?: boolean }
  | { t: 'text'; x: number; y: number; w: number; lines: string[]; size: number; lh: number; bold: boolean; color: string; align: 'left' | 'center' | 'right' }
  | { t: 'image'; x: number; y: number; w: number; h: number; src: string; fit: 'cover' | 'contain'; bg?: string; r?: number; bleed?: boolean }
  | { t: 'qr'; x: number; y: number; size: number; value: string; color: string; bg: string }
  /** Дарж болох талбай (вэб дээр бүтээгдэхүүнийг нээнэ, PDF-д зурахгүй) */
  | { t: 'hot'; x: number; y: number; w: number; h: number; id: string }

export type PageKind = 'cover' | 'intro' | 'products' | 'notes' | 'back'
export interface CatalogPage { n: number; kind: PageKind; title: string; els: El[]; items?: string[] }
export interface LayoutResult { size: CatalogSize; w: number; h: number; pages: CatalogPage[]; toc: { title: string; page: number }[] }
export interface LayoutOptions { measure: Measure; pad4?: boolean; url?: string; year?: number }

/* ───────────── өнгө ───────────── */
function rgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '')
  const n = m ? parseInt(m[1], 16) : 0xd9531f
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const toHex = (c: number[]) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
export function mix(a: string, b: string, t: number) {
  const x = rgb(a), y = rgb(b)
  return toHex(x.map((v, i) => v + (y[i] - v) * t))
}
export function luminance(hex: string) {
  const [r, g, b] = rgb(hex).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
/** Энэ өнгөн дээр уншигдах текстийн өнгө */
export const onColor = (bg: string) => (luminance(bg) > 0.45 ? '#111827' : '#ffffff')
/** Цагаан дэвсгэр дээр текстэд хэрэглэхэд хэт цайвар бол бараан болгоно */
export const inkOf = (c: string) => (luminance(c) > 0.55 ? mix(c, '#000000', 0.45) : c)

const INK = '#111827', MUTED = '#6b7280', SOFT = '#9ca3af', RULE = '#e5e7eb', CARD = '#f4f5f7'

/* ───────────── үнэ ───────────── */
export function fmtPrice(n: number | null | undefined, cur = '₮') {
  if (n == null || !Number.isFinite(n)) return ''
  const fixed = Number.isInteger(n) ? String(n) : n.toFixed(2)
  const [i, d] = fixed.split('.')
  return i.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (d ? '.' + d : '') + cur
}

/* ───────────── текст таслах ───────────── */
/** Үгээр таслаж, maxLines-аас хэтэрвэл сүүлийн мөрийг «…»-гээр төгсгөнө */
export function wrap(text: string, w: number, pt: number, bold: boolean, maxLines: number, measure: Measure): string[] {
  if (maxLines <= 0 || !text || !String(text).trim()) return []
  const fits = (s: string) => measure(s, pt, bold) <= w + 0.01
  const all: string[] = []
  for (const para of String(text).replace(/\r/g, '').split('\n')) {
    if (all.length > maxLines) break
    const words = para.split(/\s+/).filter(Boolean)
    if (!words.length) { all.push(''); continue }
    let line = ''
    for (let word of words) {
      if (!fits(word)) {
        // нэг үг өөрөө мөрөнд багтахгүй бол тэмдэгтээр хуваана
        if (line) { all.push(line); line = '' }
        while (word && !fits(word)) {
          let k = word.length - 1
          while (k > 1 && !fits(word.slice(0, k))) k--
          all.push(word.slice(0, k)); word = word.slice(k)
        }
        line = word
        continue
      }
      const cand = line ? line + ' ' + word : word
      if (fits(cand)) line = cand
      else { all.push(line); line = word }
    }
    if (line) all.push(line)
  }
  while (all.length && all[all.length - 1] === '') all.pop()
  while (all.length && all[0] === '') all.shift()
  if (all.length <= maxLines) return all
  const out = all.slice(0, maxLines)
  while (out.length > 1 && out[out.length - 1] === '') out.pop()
  let last = out[out.length - 1]
  while (last && !fits(last + '…')) last = last.slice(0, -1).trimEnd()
  out[out.length - 1] = last + '…'
  return out
}

/* ───────────── туслах ───────────── */
class Ctx {
  els: El[] = []
  constructor(public m: Measure) {}
  rect(x: number, y: number, w: number, h: number, fill: string, o: Partial<Extract<El, { t: 'rect' }>> = {}) { this.els.push({ t: 'rect', x, y, w, h, fill, ...o }) }
  circle(cx: number, cy: number, r: number, fill: string, opacity?: number) { this.els.push({ t: 'circle', cx, cy, r, fill, opacity }) }
  line(x1: number, y1: number, x2: number, y2: number, color: string, w = 0.25, dash = false) { this.els.push({ t: 'line', x1, y1, x2, y2, color, w, dash }) }
  image(x: number, y: number, w: number, h: number, src: string, fit: 'cover' | 'contain', o: { bg?: string; r?: number; bleed?: boolean } = {}) {
    if (src) this.els.push({ t: 'image', x, y, w, h, src, fit, ...o })
  }
  /** Текст тавьж, эзэлсэн өндрийг (мм) буцаана. y — текстийн дээд зах. */
  text(x: number, y: number, w: number, s: string, size: number, o: { bold?: boolean; color?: string; align?: 'left' | 'center' | 'right'; max?: number; lh?: number; strike?: boolean } = {}) {
    const bold = !!o.bold
    const lines = wrap(s, w, size, bold, o.max ?? 99, this.m)
    const lh = size * PT * (o.lh ?? 1.32)
    const align = o.align || 'left'
    if (lines.length) this.els.push({ t: 'text', x, y, w, lines, size, lh, bold, color: o.color || INK, align })
    if (o.strike) lines.forEach((l, i) => {
      const lw = this.m(l, size, bold)
      const x0 = align === 'right' ? x + w - lw : align === 'center' ? x + (w - lw) / 2 : x
      const sy = y + i * lh + size * PT * 0.52
      this.line(x0, sy, x0 + lw, sy, o.color || INK, Math.max(0.18, size * 0.025))
    })
    return lines.length ? (lines.length - 1) * lh + size * PT * 1.05 : 0
  }
  width(s: string, size: number, bold = false) { return this.m(s, size, bold) }
}

interface Geo { W: number; H: number; m: number; k: number } // k — фонтын масштаб

function groupByCategory(products: CatalogProduct[]) {
  const named = products.some((p) => p.category.trim())
  const map = new Map<string, CatalogProduct[]>()
  const rest: CatalogProduct[] = []
  for (const p of products) {
    const c = p.category.trim()
    if (!c) { rest.push(p); continue }
    if (!map.has(c)) map.set(c, [])
    map.get(c)!.push(p)
  }
  const groups = [...map.entries()].map(([title, items]) => ({ title, items }))
  if (rest.length) groups.push({ title: named ? 'Бусад' : 'Бүтээгдэхүүн', items: rest })
  return groups
}

/** Хуудсанд багтах бүтээгдэхүүний тор */
export function gridOf(template: CatalogTemplate, size: CatalogSize) {
  const A4 = size === 'A4'
  if (template === 'modern') return { cols: 2, rows: 2 }
  if (template === 'list') return { cols: 1, rows: A4 ? 8 : 6 }
  return { cols: A4 ? 3 : 2, rows: 3 }
}

/* ───────────── гол функц ───────────── */
export function layoutCatalog(data: CatalogData, opt: LayoutOptions): LayoutResult {
  const { brand, settings } = data
  const size = settings.size === 'A5' ? 'A5' : 'A4'
  const { w: W, h: H } = PAGE_SIZE[size]
  const g: Geo = { W, H, m: size === 'A4' ? 14 : 11, k: size === 'A4' ? 1 : 0.86 }
  const primary = brand.primary || '#d9531f'
  const accentInk = inkOf(primary)
  const groups = groupByCategory(data.products)
  // Хуудасны дараалал: нүүр, танилцуулга, бүтээгдэхүүн (ангиллууд дараалан урсана), [тэмдэглэл], ар нүүр
  const { pages: prodPages, toc } = productPages(data, g, opt, groups, accentInk)
  let total = 2 + prodPages.length + 1
  const notes = opt.pad4 ? (4 - (total % 4)) % 4 : 0
  total += notes

  const pages: CatalogPage[] = []
  pages.push(coverPage(data, g, opt))
  pages.push(introPage(data, g, opt, toc, accentInk))
  pages.push(...prodPages)
  for (let i = 0; i < notes; i++) pages.push(notesPage(data, g, opt, pages.length + 1))
  pages.push(backPage(data, g, opt, pages.length + 1))
  return { size, w: W, h: H, pages, toc }
}

function footer(c: Ctx, data: CatalogData, g: Geo, n: number) {
  const { W, H, m, k } = g
  const y = H - m + 2
  c.line(m, y - 3.5, W - m, y - 3.5, RULE, 0.25)
  const left = data.settings.footer || data.brand.website || data.brand.name || data.title
  c.text(m, y - 1.6, W - 2 * m - 20, left, 7 * k, { color: MUTED, max: 1 })
  c.text(W - m - 20, y - 1.6, 20, String(n), 7.5 * k, { color: MUTED, align: 'right', bold: true, max: 1 })
}

/* ── Нүүр ── */
function coverPage(data: CatalogData, g: Geo, opt: LayoutOptions): CatalogPage {
  const c = new Ctx(opt.measure)
  const { W, H, m, k } = g
  const { brand } = data
  const p = brand.primary, s = brand.secondary
  const fg = onColor(p)
  if (brand.cover) {
    const ih = H * 0.6
    c.rect(0, 0, W, H, p, { bleed: true })
    c.image(0, 0, W, ih, brand.cover, 'cover', { bleed: true })
    c.rect(0, ih - 0.2, W, H - ih + 0.2, p, { bleed: true })
    c.rect(0, ih - 1.6, W, 1.6, s, { bleed: true })
  } else {
    c.rect(0, 0, W, H, p, { bleed: true })
    // чимэглэлийн тойргууд
    c.circle(W * 0.92, H * 0.12, W * 0.42, mix(p, '#ffffff', 0.12), 1)
    c.circle(W * 1.02, H * 0.3, W * 0.22, mix(p, s, 0.35), 1)
    c.circle(-W * 0.08, H * 0.98, W * 0.34, mix(p, '#000000', 0.12), 1)
  }
  // лого
  if (brand.logo) {
    const lw = 34 * k, lh = 22 * k
    c.rect(m, m, lw, lh, '#ffffff', { r: 3 })
    c.image(m + 2.5, m + 2.5, lw - 5, lh - 5, brand.logo, 'contain')
  }
  // гарчиг
  const top = brand.cover ? H * 0.6 + 12 * k : H * 0.46
  let y = top
  // Гарчиг брэндийн нэрийг давтаж байвал ерөнхий шошго
  const label = (data.title && !(brand.name && data.title.toLowerCase().includes(brand.name.toLowerCase())) ? data.title : 'Бүтээгдэхүүний каталог').toUpperCase()
  y += c.text(m, y, W - 2 * m, label, 10 * k, { bold: true, color: fg === '#ffffff' ? mix(p, '#ffffff', 0.75) : mix(p, '#000000', 0.6), max: 2 }) + 4 * k
  y += c.text(m, y, W - 2 * m, brand.name || data.title || 'Каталог', 42 * k, { bold: true, color: fg, max: 3, lh: 1.05 }) + 6 * k
  c.rect(m, y, 22 * k, 1.8, brand.cover ? s : fg === '#ffffff' ? '#ffffff' : s)
  y += 6 * k
  if (brand.tagline) c.text(m, y, W - 2 * m - 20, brand.tagline, 14 * k, { color: fg, max: 3, lh: 1.35 })
  // доод мэдээлэл
  const info = [brand.website, brand.phone].filter(Boolean).join('   •   ')
  if (info) c.text(m, H - m - 4, W - 2 * m - 16, info, 9.5 * k, { color: fg, max: 1 })
  const yr = String(opt.year ?? new Date().getFullYear())
  c.text(W - m - 16, H - m - 4, 16, yr, 9.5 * k, { color: fg, bold: true, align: 'right', max: 1 })
  return { n: 1, kind: 'cover', title: 'Нүүр', els: c.els }
}

/* ── Танилцуулга + агуулга ── */
function introPage(data: CatalogData, g: Geo, opt: LayoutOptions, toc: { title: string; page: number }[], accent: string): CatalogPage {
  const c = new Ctx(opt.measure)
  const { W, H, m, k } = g
  const { brand } = data
  const bottom = H - m - 6
  c.rect(0, 0, W, 4, brand.primary, { bleed: true })
  let y = m + 4
  if (brand.about) {
    y += c.text(m, y, W - 2 * m, 'Бидний тухай', 20 * k, { bold: true, color: INK, max: 1 }) + 2
    c.rect(m, y, 14 * k, 1.2, brand.primary); y += 6
    const maxLines = Math.max(3, Math.floor(((bottom - y) * 0.45) / (10 * k * PT * 1.5)))
    y += c.text(m, y, W - 2 * m, brand.about, 10 * k, { color: '#374151', max: maxLines, lh: 1.5 }) + 7
  }
  // холбоо барих
  const contacts: [string, string][] = ([
    ['Утас', brand.phone], ['И-мэйл', brand.email], ['Вэб', brand.website], ['Хаяг', brand.address], ['Facebook', brand.facebook],
  ] as [string, string][]).filter(([, v]) => v)
  if (contacts.length) {
    const lh = 6.2 * k
    const bx = m, bw = W - 2 * m
    const rowsH = contacts.reduce((acc, [, v]) => acc + Math.min(2, wrap(v, bw - 34 * k - 8, 9 * k, false, 2, c.m).length) * 9 * k * PT * 1.3 + (lh - 9 * k * PT * 1.3), 0)
    const bh = rowsH + 8
    c.rect(bx, y, bw, bh, mix(brand.primary, '#ffffff', 0.93), { r: 3 })
    let cy = y + 4
    for (const [lbl, v] of contacts) {
      c.text(bx + 5, cy, 30 * k, lbl, 8 * k, { bold: true, color: accent, max: 1 })
      const used = c.text(bx + 5 + 30 * k, cy, bw - 34 * k - 8, v, 9 * k, { color: INK, max: 2 })
      cy += Math.max(lh, used + 1.6)
    }
    y += bh + 9
  }
  // агуулга
  if (toc.length) {
    y += c.text(m, y, W - 2 * m, 'Агуулга', 16 * k, { bold: true, color: INK, max: 1 }) + 2
    c.rect(m, y, 14 * k, 1.2, brand.primary); y += 6
    const rowH = 7.2 * k
    const room = Math.max(1, Math.floor((bottom - y) / rowH))
    const list = toc.length > room ? [...toc.slice(0, room - 1), { title: `… бас ${toc.length - room + 1} ангилал`, page: 0 }] : toc
    for (const it of list) {
      const numW = 12
      const tw = W - 2 * m - numW - 4
      c.text(m, y, tw, it.title, 10 * k, { color: INK, max: 1 })
      if (it.page) {
        const used = c.width(wrap(it.title, tw, 10 * k, false, 1, c.m)[0] || '', 10 * k)
        c.line(m + used + 2, y + 3.4 * k, W - m - numW, y + 3.4 * k, '#d1d5db', 0.3, true)
        c.text(W - m - numW, y, numW, String(it.page), 10 * k, { bold: true, color: accent, align: 'right', max: 1 })
      }
      y += rowH
    }
  }
  footer(c, data, g, 2)
  return { n: 2, kind: 'intro', title: 'Танилцуулга', els: c.els }
}

/* ── Бүтээгдэхүүний хуудас ── */
/**
 * Бүтээгдэхүүний хуудсууд. Ангилал бүр өөрийн гарчигтай; хуудсанд зай байвал дараагийн ангилал
 * тэр хуудсандаа үргэлжилнэ (хагас хоосон хуудас үлдэхгүй). Картын хэмжээ бүх хуудсанд ижил.
 */
function productPages(data: CatalogData, g: Geo, opt: LayoutOptions, groups: { title: string; items: CatalogProduct[] }[], accent: string) {
  const { W, H, m, k } = g
  const { brand, settings } = data
  const { cols, rows } = gridOf(settings.template, settings.size)
  const list = settings.template === 'list'
  const gap = list ? 0 : 5 * k
  const top = m + 4
  const bottom = H - m - 6
  const secH = 14 * k // ангиллын гарчгийн өндөр
  const secGap = 8 * k
  const cw = (W - 2 * m - gap * (cols - 1)) / cols
  const ch = (bottom - top - secH - gap * (rows - 1)) / rows
  const pages: CatalogPage[] = []
  const toc: { title: string; page: number }[] = []
  let c: Ctx | null = null
  let y = 0
  let items: string[] = []
  let titles: string[] = []
  const flush = () => {
    if (!c) return
    const n = 3 + pages.length
    footer(c, data, g, n)
    pages.push({ n, kind: 'products', title: titles.join(', '), els: c.els, items })
    c = null
  }
  const newPage = () => {
    flush()
    c = new Ctx(opt.measure)
    items = []; titles = []
    c.rect(0, 0, W, 4, brand.primary, { bleed: true })
    c.text(W - m - 60, m - 6.5, 60, brand.name, 6.5 * k, { color: SOFT, align: 'right', max: 1, bold: true })
    y = top
  }
  for (const gr of groups) {
    let rest = gr.items
    let first = true
    while (rest.length) {
      if (!c || y + secH + ch > bottom + 0.01) newPage()
      const cc = c as unknown as Ctx
      if (first) toc.push({ title: gr.title, page: 3 + pages.length })
      titles.push(gr.title)
      const th = cc.text(m, y, W - 2 * m, gr.title + (first ? '' : ' (үргэлжлэл)'), 15 * k, { bold: true, color: INK, max: 1 })
      cc.rect(m, y + th + 1.4, 12 * k, 1.1, brand.primary)
      y += secH
      const fitRows = Math.max(1, Math.floor((bottom - y + gap + 0.01) / (ch + gap)))
      const take = rest.slice(0, fitRows * cols)
      take.forEach((p, i) => {
        const col = i % cols, row = Math.floor(i / cols)
        const x = m + col * (cw + gap), py = y + row * (ch + gap)
        if (list) listRow(cc, data, p, x, py, cw, ch, k, i, accent)
        else if (settings.template === 'modern') modernCard(cc, data, p, x, py, cw, ch, k, accent)
        else classicCard(cc, data, p, x, py, cw, ch, k, accent)
        cc.els.push({ t: 'hot', x, y: py, w: cw, h: ch, id: p.id })
        items.push(p.id)
      })
      y += Math.ceil(take.length / cols) * (ch + gap) - gap + secGap
      rest = rest.slice(take.length)
      first = false
    }
  }
  flush()
  return { pages, toc }
}

function priceBlock(c: Ctx, data: CatalogData, p: CatalogProduct, x: number, y: number, w: number, size: number, color: string, align: 'left' | 'right' = 'left') {
  if (!data.settings.show_prices || p.price == null) return 0
  const cur = data.settings.currency || '₮'
  const main = fmtPrice(p.price, cur) + (p.unit ? ` / ${p.unit}` : '')
  const old = p.old_price && p.old_price > p.price ? fmtPrice(p.old_price, cur) : ''
  const mainW = c.width(main, size, true)
  if (align === 'right') {
    c.text(x, y, w, main, size, { bold: true, color, align: 'right', max: 1 })
    if (old) c.text(x, y + size * PT * 1.3, w, old, size * 0.72, { color: SOFT, align: 'right', max: 1, strike: true })
    return size * PT * (old ? 2.2 : 1.1)
  }
  c.text(x, y, w, main, size, { bold: true, color, max: 1 })
  if (old && mainW + 3 + c.width(old, size * 0.72) <= w) c.text(x + mainW + 3, y + size * PT * 0.22, w - mainW - 3, old, size * 0.72, { color: SOFT, max: 1, strike: true })
  return size * PT * 1.1
}

function classicCard(c: Ctx, data: CatalogData, p: CatalogProduct, x: number, y: number, w: number, h: number, k: number, accent: string) {
  const imgH = Math.min(w * 0.82, h * 0.56)
  c.rect(x, y, w, imgH, CARD, { r: 2 })
  if (p.image) c.image(x + 1.5, y + 1.5, w - 3, imgH - 3, p.image, 'contain', { r: 1.5 })
  else c.text(x, y + imgH / 2 - 2, w, 'Зураггүй', 7 * k, { color: SOFT, align: 'center', max: 1 })
  let ty = y + imgH + 3
  const priceH = data.settings.show_prices && p.price != null ? 10.5 * k * PT * 1.25 : 0
  const end = y + h - priceH - 1
  ty += c.text(x, ty, w, p.name, 9 * k, { bold: true, color: INK, max: 2, lh: 1.22 }) + 1
  if (p.sku && ty + 3 < end) ty += c.text(x, ty, w, 'Код: ' + p.sku, 6.5 * k, { color: SOFT, max: 1 }) + 1.2
  if (p.description && ty < end) {
    const lh = 7.2 * k * PT * 1.32
    const max = Math.floor((end - ty) / lh)
    if (max > 0) c.text(x, ty, w, p.description, 7.2 * k, { color: '#4b5563', max })
  }
  priceBlock(c, data, p, x, y + h - priceH, w, 10.5 * k, accent)
}

function modernCard(c: Ctx, data: CatalogData, p: CatalogProduct, x: number, y: number, w: number, h: number, k: number, accent: string) {
  const { brand } = data
  c.rect(x, y, w, h, '#ffffff', { r: 3, stroke: RULE, sw: 0.3 })
  const imgH = Math.min(w * 0.78, h * 0.6)
  c.rect(x, y, w, imgH, CARD, { r: 3 })
  if (p.image) c.image(x, y, w, imgH, p.image, 'cover', { r: 3 })
  else c.text(x, y + imgH / 2 - 2, w, 'Зураггүй', 8 * k, { color: SOFT, align: 'center', max: 1 })
  // үнийн шошго зураг дээр
  if (data.settings.show_prices && p.price != null) {
    const cur = data.settings.currency || '₮'
    const label = fmtPrice(p.price, cur) + (p.unit ? ` / ${p.unit}` : '')
    const sz = 10.5 * k
    const pw = Math.min(w - 8, c.width(label, sz, true) + 8)
    const ph = sz * PT + 5
    c.rect(x + 4, y + imgH - ph / 2, pw, ph, brand.primary, { r: ph / 2 })
    c.text(x + 4, y + imgH - ph / 2 + 2.3, pw, label, sz, { bold: true, color: onColor(brand.primary), align: 'center', max: 1 })
    if (p.old_price && p.old_price > p.price) c.text(x + 6 + pw, y + imgH - ph / 2 + 2.9, w - pw - 10, fmtPrice(p.old_price, cur), 8 * k, { color: SOFT, max: 1, strike: true })
  }
  const pad = 4.5
  let ty = y + imgH + 7
  const end = y + h - pad
  ty += c.text(x + pad, ty, w - 2 * pad, p.name, 11.5 * k, { bold: true, color: INK, max: 2, lh: 1.2 }) + 1.2
  if (p.sku && ty + 3 < end) ty += c.text(x + pad, ty, w - 2 * pad, p.sku, 7 * k, { color: accent, bold: true, max: 1 }) + 1.6
  if (p.description && ty < end) {
    const lh = 8.2 * k * PT * 1.38
    const max = Math.floor((end - ty) / lh)
    if (max > 0) c.text(x + pad, ty, w - 2 * pad, p.description, 8.2 * k, { color: '#4b5563', max, lh: 1.38 })
  }
}

function listRow(c: Ctx, data: CatalogData, p: CatalogProduct, x: number, y: number, w: number, h: number, k: number, i: number, accent: string) {
  if (i % 2 === 0) c.rect(x, y, w, h, '#f8f9fb', { r: 1.5 })
  const pad = 2.5
  const im = h - 2 * pad
  c.rect(x + pad, y + pad, im, im, '#ffffff', { r: 1.5, stroke: RULE, sw: 0.25 })
  if (p.image) c.image(x + pad + 0.8, y + pad + 0.8, im - 1.6, im - 1.6, p.image, 'contain')
  const priceW = data.settings.show_prices ? 34 * k : 0
  const tx = x + pad + im + 4
  const tw = w - (tx - x) - priceW - 4
  let ty = y + pad + 0.5
  ty += c.text(tx, ty, tw, p.name, 9.5 * k, { bold: true, color: INK, max: 1 }) + 0.8
  if (p.sku) ty += c.text(tx, ty, tw, 'Код: ' + p.sku, 6.5 * k, { color: SOFT, max: 1 }) + 0.8
  if (p.description) {
    const lh = 7.5 * k * PT * 1.3
    const max = Math.floor((y + h - pad - ty) / lh)
    if (max > 0) c.text(tx, ty, tw, p.description, 7.5 * k, { color: '#4b5563', max, lh: 1.3 })
  }
  if (priceW) {
    const sz = 11 * k
    const ph = p.old_price && p.price != null && p.old_price > p.price ? sz * PT * 2.2 : sz * PT * 1.1
    priceBlock(c, data, p, x + w - priceW - pad, y + h / 2 - ph / 2, priceW, sz, accent, 'right')
  }
}

/* ── Тэмдэглэл ── */
function notesPage(data: CatalogData, g: Geo, opt: LayoutOptions, n: number): CatalogPage {
  const c = new Ctx(opt.measure)
  const { W, H, m, k } = g
  c.rect(0, 0, W, 4, data.brand.primary, { bleed: true })
  const y0 = m + c.text(m, m, W - 2 * m, 'Тэмдэглэл', 16 * k, { bold: true, max: 1 }) + 8
  for (let y = y0; y < H - m - 10; y += 9 * k) c.line(m, y, W - m, y, RULE, 0.3)
  footer(c, data, g, n)
  return { n, kind: 'notes', title: 'Тэмдэглэл', els: c.els }
}

/* ── Ар нүүр ── */
function backPage(data: CatalogData, g: Geo, opt: LayoutOptions, n: number): CatalogPage {
  const c = new Ctx(opt.measure)
  const { W, H, m, k } = g
  const { brand } = data
  const bg = brand.secondary || '#1f2937'
  const fg = onColor(bg)
  const dim = fg === '#ffffff' ? mix(bg, '#ffffff', 0.68) : mix(bg, '#000000', 0.55)
  c.rect(0, 0, W, H, bg, { bleed: true })
  c.rect(0, H - 6, W, 6, brand.primary, { bleed: true })
  let y = H * 0.2
  if (brand.logo) {
    const lw = 46 * k, lh = 30 * k
    c.rect(W / 2 - lw / 2, y, lw, lh, '#ffffff', { r: 4 })
    c.image(W / 2 - lw / 2 + 3, y + 3, lw - 6, lh - 6, brand.logo, 'contain')
    y += lh + 9
  }
  y += c.text(m, y, W - 2 * m, brand.name || data.title, 20 * k, { bold: true, color: fg, align: 'center', max: 2, lh: 1.15 }) + 3
  if (brand.tagline) y += c.text(m + 10, y, W - 2 * m - 20, brand.tagline, 9.5 * k, { color: dim, align: 'center', max: 2 }) + 4
  y += 4
  for (const v of [brand.phone, brand.email, brand.website, brand.address, brand.facebook].filter(Boolean)) {
    y += c.text(m + 6, y, W - 2 * m - 12, v, 9.5 * k, { color: fg, align: 'center', max: 2 }) + 2.4
  }
  if (opt.url) {
    const qs = 30 * k
    const qy = Math.max(y + 8, H - m - qs - 22)
    c.rect(W / 2 - qs / 2 - 3, qy - 3, qs + 6, qs + 6, '#ffffff', { r: 2.5 })
    c.els.push({ t: 'qr', x: W / 2 - qs / 2, y: qy, size: qs, value: opt.url, color: '#111827', bg: '#ffffff' })
    c.text(m, qy + qs + 6, W - 2 * m, 'Каталогийг утсаараа үзэх', 8 * k, { color: fg, bold: true, align: 'center', max: 1 })
    c.text(m, qy + qs + 6 + 8 * k * PT * 1.5, W - 2 * m, opt.url.replace(/^https?:\/\//, ''), 7 * k, { color: dim, align: 'center', max: 1 })
  }
  c.text(m, H - 6 - 6, W - 2 * m, 'bizprint.mn — каталог үүсгэгчээр бүтээв', 6 * k, { color: dim, align: 'center', max: 1 })
  return { n, kind: 'back', title: 'Ар нүүр', els: c.els }
}
