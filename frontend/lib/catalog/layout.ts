/**
 * КАТАЛОГИЙН ХУУДАСЛАЛТ — цэвэр функц.
 *   Өгөгдөл → хуудсуудын жагсаалт (мм нэгжтэй энгийн дүрсүүд: rect, circle, line, text, image, qr).
 *   Вэб үзүүлэгч (SVG) ба PDF (jsPDF) хоёулаа яг энэ дүрсүүдийг зурдаг тул дэлгэц ба хэвлэл 1:1 таарна.
 *   Текстийн мөр таслалтыг энд хийнэ — `measure` нь фонтын бодит өргөнийг өгнө (хөтөч дээр canvas-аар).
 */
import { layoutRegions } from './regions'
import { layoutBook } from './book'
import { BADGE_LABEL, pageDims, type CatalogBadge, type CatalogData, type CatalogProduct, type CatalogSize, type CatalogTemplate } from './types'

export const PAGE_SIZE: Record<CatalogSize, { w: number; h: number }> = {
  A4: { w: 210, h: 297 },
  A5: { w: 148, h: 210 },
}
export const PT = 0.3528 // 1pt = мм
export const BLEED = 3
/** Текстийн дээд захаас суурь шугам хүртэл (фонтын хэмжээний хувиар) — SVG ба PDF ижил томьёо */
export const ASCENT = 0.8

/** Текстийн өргөн (мм): text, фонтын хэмжээ (pt), тод эсэх */
/** font — гарчгийн фонт (lora, oswald…); байхгүй бол үндсэн Montserrat */
export type Measure = (text: string, pt: number, bold: boolean, font?: string) => number

export type El =
  | { t: 'rect'; x: number; y: number; w: number; h: number; fill: string; r?: number; opacity?: number; stroke?: string; sw?: number; bleed?: boolean }
  | { t: 'circle'; cx: number; cy: number; r: number; fill: string; opacity?: number }
  | { t: 'line'; x1: number; y1: number; x2: number; y2: number; color: string; w: number; dash?: boolean }
  /** rot — (cx, cy) цэгийг тойруулан −90° (доороос дээш уншигдах босоо бичиг); x, y, w нь эргүүлэхээс өмнөх координат */
  | { t: 'text'; x: number; y: number; w: number; lines: string[]; size: number; lh: number; bold: boolean; color: string; align: 'left' | 'center' | 'right'; rot?: { cx: number; cy: number }; font?: string }
  | { t: 'image'; x: number; y: number; w: number; h: number; src: string; fit: 'cover' | 'contain'; bg?: string; r?: number; bleed?: boolean }
  | { t: 'qr'; x: number; y: number; size: number; value: string; color: string; bg: string }
  /** Дарж болох талбай (вэб дээр бүтээгдэхүүнийг нээнэ, PDF-д зурахгүй) */
  | { t: 'hot'; x: number; y: number; w: number; h: number; id: string }

export type PageKind = 'cover' | 'intro' | 'products' | 'notes' | 'back'
export interface CatalogPage { n: number; kind: PageKind; title: string; els: El[]; items?: string[]; org?: boolean }
export interface LayoutResult { size: CatalogSize | string; w: number; h: number; pages: CatalogPage[]; toc: { title: string; page: number }[] }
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

export const INK = '#111827', MUTED = '#6b7280', SOFT = '#9ca3af', RULE = '#e5e7eb'

/* ───────────── үнэ ───────────── */
export function fmtPrice(n: number | null | undefined, cur = '₮') {
  if (n == null || !Number.isFinite(n)) return ''
  const fixed = Number.isInteger(n) ? String(n) : n.toFixed(2)
  const [i, d] = fixed.split('.')
  return i.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (d ? '.' + d : '') + cur
}

/* ───────────── текст таслах ───────────── */
/** Үгээр таслаж, maxLines-аас хэтэрвэл сүүлийн мөрийг «…»-гээр төгсгөнө */
export function wrap(text: string, w: number, pt: number, bold: boolean, maxLines: number, measure: Measure, font?: string): string[] {
  if (maxLines <= 0 || !text || !String(text).trim()) return []
  const fits = (s: string) => measure(s, pt, bold, font) <= w + 0.01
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
export class Ctx {
  els: El[] = []
  /** hf — каталогийн гарчгийн фонт */
  constructor(public m: Measure, public hf: string = 'montserrat') {}
  rect(x: number, y: number, w: number, h: number, fill: string, o: Partial<Extract<El, { t: 'rect' }>> = {}) { this.els.push({ t: 'rect', x, y, w, h, fill, ...o }) }
  circle(cx: number, cy: number, r: number, fill: string, opacity?: number) { this.els.push({ t: 'circle', cx, cy, r, fill, opacity }) }
  line(x1: number, y1: number, x2: number, y2: number, color: string, w = 0.25, dash = false) { this.els.push({ t: 'line', x1, y1, x2, y2, color, w, dash }) }
  image(x: number, y: number, w: number, h: number, src: string, fit: 'cover' | 'contain', o: { bg?: string; r?: number; bleed?: boolean } = {}) {
    if (src) this.els.push({ t: 'image', x, y, w, h, src, fit, ...o })
  }
  /** Текст тавьж, эзэлсэн өндрийг (мм) буцаана. y — текстийн дээд зах. */
  text(x: number, y: number, w: number, s: string, size: number, o: { bold?: boolean; color?: string; align?: 'left' | 'center' | 'right'; max?: number; lh?: number; strike?: boolean; rot?: { cx: number; cy: number }; h?: boolean } = {}) {
    const font = o.h && this.hf && this.hf !== 'montserrat' ? this.hf : undefined
    const bold = !!o.bold || !!o.h
    const lines = wrap(s, w, size, bold, o.max ?? 99, this.m, font)
    const lh = size * PT * (o.lh ?? 1.32)
    const align = o.align || 'left'
    if (lines.length) this.els.push({ t: 'text', x, y, w, lines, size, lh, bold, color: o.color || INK, align, ...(o.rot ? { rot: o.rot } : {}), ...(font ? { font } : {}) })
    if (o.strike) lines.forEach((l, i) => {
      const lw = this.m(l, size, bold)
      const x0 = align === 'right' ? x + w - lw : align === 'center' ? x + (w - lw) / 2 : x
      const sy = y + i * lh + size * PT * 0.52
      this.line(x0, sy, x0 + lw, sy, o.color || INK, Math.max(0.18, size * 0.025))
    })
    return lines.length ? (lines.length - 1) * lh + size * PT * 1.05 : 0
  }
  width(s: string, size: number, bold = false, h = false) { return this.m(s, size, bold || h, h && this.hf !== 'montserrat' ? this.hf : undefined) }
}

export interface Geo { W: number; H: number; m: number; k: number } // k — фонтын масштаб
/** Номын хэмжээнээс хамаарах захын зай, фонтын масштаб (A4 өргөнд k=1) */
export function bookGeo(s: CatalogData['settings']): Geo {
  const { w: W, h: H } = pageDims(s)
  const short = Math.min(W, H)
  const k = Math.max(0.78, Math.min(1.12, 0.8 + ((short - 148) * 0.2) / 62))
  const m = Math.max(10, Math.min(20, short * 0.075))
  return { W, H, m: Math.round(m * 10) / 10, k: Math.round(k * 100) / 100 }
}

export function groupByCategory(products: CatalogProduct[]) {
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
  if (template === 'regions') return { cols: 2, rows: 2 }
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
  if (settings.template === 'regions') return layoutRegions(data, { W, H, m: size === 'A4' ? 12 : 10, k: g.k }, opt)
  if (settings.template === 'book' || (settings.book && settings.book !== 'catalog')) return layoutBook(data, bookGeo(settings), opt)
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
  return { size, w: W, h: H, pages: applyMasters(data, g, pages), toc }
}

export function footer(c: Ctx, data: CatalogData, g: Geo, n: number) {
  const { W, H, m, k } = g
  const y = H - m + 2
  c.line(m, y - 3.5, W - m, y - 3.5, RULE, 0.25)
  const left = data.settings.footer || data.brand.website || data.brand.name || data.title
  c.text(m, y - 1.6, W - 2 * m - 20, left, 7 * k, { color: MUTED, max: 1 })
  c.text(W - m - 20, y - 1.6, 20, String(n), 7.5 * k, { color: MUTED, align: 'right', bold: true, max: 1 })
}

/* ── Нүүр ── */
/** Нүүрний гарчиг: хэрэглэгч тусгай нэр өгсөн бол түүнийг томоор, үгүй бол брэндийн нэрийг */
export function coverTexts(data: CatalogData) {
  const name = data.brand.name.trim()
  const t = data.title.trim()
  const generic = !t || /^каталог$/i.test(t) || (!!name && t.toLowerCase().startsWith(name.toLowerCase()) && /каталог$/i.test(t))
  const headline = generic ? name || t || 'Каталог' : t
  const def = ({ anniversary: 'Ойн ном', genealogy: 'Ураг удмын ном', anthology: 'Хамтын бүтээл' } as Record<string, string>)[data.settings.book] || 'Бүтээгдэхүүний каталог'
  const kicker = generic || !name || headline === name ? def : name
  return { headline, kicker }
}

/** Тухайн өргөнд текст хэдэн мм өндөр эзлэхийг (байрлуулахаас өмнө) */
function textH(m: Measure, s: string, w: number, size: number, max: number, lh = 1.32, bold = true, font?: string) {
  const n = wrap(s, w, size, bold, max, m, font && font !== 'montserrat' ? font : undefined).length
  return n ? (n - 1) * size * PT * lh + size * PT * 1.05 : 0
}

function logoBox(c: Ctx, src: string, x: number, y: number, w: number, h: number, bg = '#ffffff') {
  if (!src) return
  c.rect(x, y, w, h, bg, { r: 3 })
  c.image(x + 2.5, y + 2.5, w - 5, h - 5, src, 'contain')
}

/** Доошоо харанхуйлах градиент (PDF-д ч ажиллахаар): давхарга бүр доод зах хүртэл сунаж, нийлэх зааг гарахгүй */
function shade(c: Ctx, W: number, y0: number, y1: number, max = 0.78, color = '#000000') {
  const steps = 48
  const a = 1 - Math.pow(1 - max, 1 / steps)
  const sh = (y1 - y0) / steps
  for (let i = 0; i < steps; i++) c.rect(0, y0 + i * sh, W, y1 - (y0 + i * sh), color, { opacity: a, bleed: true })
}

export const COVER_STYLES = ['split', 'full', 'frame', 'bold', 'side', 'masthead', 'stripes', 'chronicle', 'mosaic'] as const
/** Зөвхөн нүүрийг зурна — засварлагч дээр загвар сонгох жижиг зургуудад */
export function layoutCover(data: CatalogData, opt: LayoutOptions) {
  if (data.settings.book && data.settings.book !== 'catalog') { const g = bookGeo(data.settings); return { w: g.W, h: g.H, page: coverPage(data, g, opt) } }
  const size = data.settings.size === 'A5' ? 'A5' : 'A4'
  const { w, h } = PAGE_SIZE[size]
  return { w, h, page: coverPage(data, { W: w, H: h, m: size === 'A4' ? 14 : 11, k: size === 'A4' ? 1 : 0.86 }, opt) }
}

/* ── Нүүр — 5 загвар ── */
/** Байгууллагын батлагдсан загварын хуудас — яг байгаагаар нь, бүтэн (bleed хүртэл) */
export function orgPage(data: CatalogData, g: Geo, idx: number, n: number, kind: PageKind, title: string): CatalogPage {
  const pg = data.settings.org?.pages?.[idx]
  return { n, kind, title, org: true, els: pg ? [{ t: 'image', x: 0, y: 0, w: g.W, h: g.H, src: pg.url, fit: 'cover', bleed: true }] : [] }
}
/** Мастер дэвсгэрийг (сондгой/тэгш нүүр) системийн хуудсуудын ард тавина */
export function applyMasters(data: CatalogData, g: Geo, pages: CatalogPage[]) {
  const o = data.settings.org
  if (!o || (o.master_odd < 0 && o.master_even < 0)) return pages
  for (const p of pages) {
    if (p.org || p.kind === 'cover' || p.kind === 'back') continue
    const i = p.n % 2 === 1 ? (o.master_odd >= 0 ? o.master_odd : o.master_even) : (o.master_even >= 0 ? o.master_even : o.master_odd)
    const pg = o.pages[i]
    if (pg) p.els.unshift({ t: 'image', x: 0, y: 0, w: g.W, h: g.H, src: pg.url, fit: 'cover', bleed: true })
  }
  return pages
}

export function coverPage(data: CatalogData, g: Geo, opt: LayoutOptions): CatalogPage {
  if ((data.settings.org?.cover ?? -1) >= 0) return orgPage(data, g, data.settings.org.cover, 1, 'cover', 'Нүүр')
  const c = new Ctx(opt.measure, data.settings.font)
  const style = data.settings.cover || 'split'
  const fn = { split: coverSplit, full: coverFull, frame: coverFrame, bold: coverBold, side: coverSide, masthead: coverMasthead, stripes: coverStripes, chronicle: coverChronicle, mosaic: coverMosaic }[style] || coverSplit
  fn(c, data, g, opt)
  return { n: 1, kind: 'cover', title: 'Нүүр', els: c.els }
}

const yearOf = (opt: LayoutOptions) => String(opt.year ?? new Date().getFullYear())
const infoOf = (data: CatalogData) => [data.brand.website, data.brand.phone].filter(Boolean).join('   •   ')

/** 1. Зураг дээд хэсэгт, өнгөт доод хэсэг */
function coverSplit(c: Ctx, data: CatalogData, g: Geo, opt: LayoutOptions) {
  const { W, H, m, k } = g
  const { brand } = data
  const p = brand.primary, s = brand.secondary
  const fg = onColor(p)
  const { headline, kicker } = coverTexts(data)
  if (brand.cover) {
    const ih = H * 0.6
    c.rect(0, 0, W, H, p, { bleed: true })
    c.image(0, 0, W, ih, brand.cover, 'cover', { bleed: true })
    c.rect(0, ih - 0.2, W, H - ih + 0.2, p, { bleed: true })
    c.rect(0, ih - 1.6, W, 1.6, s, { bleed: true })
  } else {
    c.rect(0, 0, W, H, p, { bleed: true })
    c.circle(W * 0.92, H * 0.12, W * 0.42, mix(p, '#ffffff', 0.12), 1)
    c.circle(W * 1.02, H * 0.3, W * 0.22, mix(p, s, 0.35), 1)
    c.circle(-W * 0.08, H * 0.98, W * 0.34, mix(p, '#000000', 0.12), 1)
  }
  logoBox(c, brand.logo, m, m, 34 * k, 22 * k)
  let y = brand.cover ? H * 0.6 + 12 * k : H * 0.46
  y += c.text(m, y, W - 2 * m, kicker.toUpperCase(), 10 * k, { bold: true, color: fg === '#ffffff' ? mix(p, '#ffffff', 0.75) : mix(p, '#000000', 0.6), max: 2 }) + 4 * k
  y += c.text(m, y, W - 2 * m, headline, 42 * k, { h: true, bold: true, color: fg, max: 3, lh: 1.05 }) + 6 * k
  c.rect(m, y, 22 * k, 1.8, brand.cover ? s : fg === '#ffffff' ? '#ffffff' : s)
  y += 6 * k
  if (brand.tagline) c.text(m, y, W - 2 * m - 20, brand.tagline, 14 * k, { color: fg, max: 3, lh: 1.35 })
  const info = infoOf(data)
  if (info) c.text(m, H - m - 4, W - 2 * m - 16, info, 9.5 * k, { color: fg, max: 1 })
  c.text(W - m - 16, H - m - 4, 16, yearOf(opt), 9.5 * k, { color: fg, bold: true, align: 'right', max: 1 })
}

/** 2. Бүтэн зураг, доод талд харанхуй градиент, том цагаан гарчиг (сэтгүүл маягийн) */
function coverFull(c: Ctx, data: CatalogData, g: Geo, opt: LayoutOptions) {
  const { W, H, m, k } = g
  const { brand } = data
  const p = brand.primary
  const { headline, kicker } = coverTexts(data)
  c.rect(0, 0, W, H, brand.secondary, { bleed: true })
  if (brand.cover) c.image(0, 0, W, H, brand.cover, 'cover', { bleed: true })
  else {
    c.rect(0, 0, W, H, p, { bleed: true })
    c.circle(W * 0.75, H * 0.28, W * 0.55, mix(p, '#ffffff', 0.14), 1)
    c.circle(W * 0.1, H * 0.2, W * 0.18, mix(p, '#ffffff', 0.25), 1)
  }
  shade(c, W, H * 0.42, H, 0.82, brand.cover ? '#000000' : mix(p, '#000000', 0.55))
  logoBox(c, brand.logo, m, m, 32 * k, 20 * k)
  c.text(W - m - 30, m + 2, 30, yearOf(opt), 10 * k, { color: '#ffffff', bold: true, align: 'right', max: 1 })
  const tw = W - 2 * m
  const info = infoOf(data)
  let y = H - m - (info ? 10 * k : 0)
  const tagH = brand.tagline ? textH(c.m, brand.tagline, tw * 0.85, 12 * k, 2, 1.35, false) + 6 * k : 0
  const headH = textH(c.m, headline, tw, 50 * k, 3, 1.0, true, c.hf)
  y -= tagH + headH + 8 * k + 12 * k
  c.text(m, y, tw, kicker.toUpperCase(), 10 * k, { bold: true, color: '#ffffff', max: 1 })
  y += 8 * k
  y += c.text(m, y, tw, headline, 50 * k, { h: true, bold: true, color: '#ffffff', max: 3, lh: 1.0 }) + 4 * k
  c.rect(m, y, 26 * k, 2.2, p)
  y += 8 * k
  if (brand.tagline) c.text(m, y, tw * 0.85, brand.tagline, 12 * k, { color: '#e5e7eb', max: 2, lh: 1.35 })
  if (info) c.text(m, H - m - 3, tw, info, 9 * k, { color: '#d1d5db', max: 1 })
}

/** 3. Цайвар дэвсгэр, том гарчиг дээр, жаазалсан зураг голд (тансаг, минимал) */
function coverFrame(c: Ctx, data: CatalogData, g: Geo, opt: LayoutOptions) {
  const { W, H, m, k } = g
  const { brand } = data
  const p = brand.primary, s = brand.secondary
  const bg = mix(p, '#ffffff', 0.93)
  const ink = luminance(s) < 0.35 ? s : INK
  const { headline, kicker } = coverTexts(data)
  c.rect(0, 0, W, H, bg, { bleed: true })
  let y = m + 6 * k
  c.text(m, y, W - 2 * m, kicker.toUpperCase(), 9 * k, { bold: true, color: inkOf(p), align: 'center', max: 1 })
  y += 8 * k
  y += c.text(m, y, W - 2 * m, headline, 40 * k, { h: true, bold: true, color: ink, align: 'center', max: 2, lh: 1.02 }) + 3 * k
  if (brand.tagline) y += c.text(m + 12, y, W - 2 * m - 24, brand.tagline, 10.5 * k, { color: MUTED, align: 'center', max: 2 }) + 2 * k
  y += 8 * k
  const fx = m + 10 * k, fw = W - 2 * fx
  const bottom = H - m - 26 * k
  const fh = Math.max(40, bottom - y)
  if (brand.cover) c.image(fx, y, fw, fh, brand.cover, 'cover')
  else {
    c.rect(fx, y, fw, fh, p)
    c.circle(fx + fw * 0.7, y + fh * 0.35, fw * 0.45, mix(p, '#ffffff', 0.15), 1)
  }
  // доод хэсэг: лого, брэнд, он
  const by = H - m - 16 * k
  if (brand.logo) logoBox(c, brand.logo, W / 2 - 15 * k, by - 4 * k, 30 * k, 14 * k, bg)
  else c.text(m, by, W - 2 * m, brand.name, 11 * k, { bold: true, color: ink, align: 'center', max: 1 })
  c.text(m, H - m - 1, W - 2 * m, [infoOf(data), yearOf(opt)].filter(Boolean).join('   •   '), 8 * k, { color: MUTED, align: 'center', max: 1 })
}

/** 4. Өнгөт дэвсгэр, асар том гарчиг, дугуйрсан зураг (зоримог, худалдааны) */
function coverBold(c: Ctx, data: CatalogData, g: Geo, opt: LayoutOptions) {
  const { W, H, m, k } = g
  const { brand } = data
  const p = brand.primary, s = brand.secondary
  const fg = onColor(p)
  const { headline, kicker } = coverTexts(data)
  c.rect(0, 0, W, H, p, { bleed: true })
  let y = m + 2
  c.text(m, y, W - 2 * m - 30, kicker.toUpperCase(), 10 * k, { bold: true, color: fg === '#ffffff' ? mix(p, '#ffffff', 0.7) : mix(p, '#000000', 0.6), max: 1 })
  c.text(W - m - 30, y, 30, yearOf(opt), 10 * k, { bold: true, color: fg, align: 'right', max: 1 })
  y += 9 * k
  y += c.text(m, y, W - 2 * m, headline.toUpperCase(), 46 * k, { h: true, bold: true, color: fg, max: 3, lh: 0.98 }) + 4 * k
  if (brand.tagline) y += c.text(m, y, W - 2 * m - 30, brand.tagline, 11 * k, { color: fg, max: 2, lh: 1.35 }) + 4 * k
  const iy = Math.max(y + 6 * k, H * 0.42)
  const ih = H - m - 22 * k - iy
  if (brand.cover) {
    c.rect(m, iy, W - 2 * m, ih, s, { r: 16 * k })
    c.image(m, iy, W - 2 * m, ih, brand.cover, 'cover', { r: 16 * k })
  } else {
    c.rect(m, iy, W - 2 * m, ih, mix(p, '#000000', 0.15), { r: 16 * k })
    c.circle(W * 0.68, iy + ih * 0.45, ih * 0.38, mix(p, '#ffffff', 0.2), 1)
    c.circle(W * 0.32, iy + ih * 0.7, ih * 0.22, s, 1)
  }
  const by = H - m - 14 * k
  if (brand.logo) logoBox(c, brand.logo, m, by, 26 * k, 14 * k)
  else c.text(m, by + 3 * k, 80, brand.name, 11 * k, { bold: true, color: fg, max: 1 })
  const info = infoOf(data)
  if (info) c.text(m + 32 * k, by + 4.5 * k, W - 2 * m - 32 * k, info, 8.5 * k, { color: fg, align: 'right', max: 1 })
}

/** 5. Зүүн талд өнгөт тууз дээр босоо гарчиг, баруун талд зураг (моод, бүтээлч) */
function coverSide(c: Ctx, data: CatalogData, g: Geo, opt: LayoutOptions) {
  const { W, H, m, k } = g
  const { brand } = data
  const p = brand.primary, s = brand.secondary
  const fg = onColor(p)
  const { headline, kicker } = coverTexts(data)
  const bw = W * 0.3
  c.rect(0, 0, W, H, s, { bleed: true })
  if (brand.cover) c.image(bw, 0, W - bw, H, brand.cover, 'cover', { bleed: true })
  else {
    c.circle(bw + (W - bw) * 0.55, H * 0.4, (W - bw) * 0.45, mix(s, '#ffffff', 0.12), 1)
    c.circle(bw + (W - bw) * 0.2, H * 0.75, (W - bw) * 0.25, mix(s, p, 0.5), 1)
  }
  c.rect(0, 0, bw, H, p, { bleed: true })
  // Босоо гарчиг: доороос дээш. Эргүүлэхээс өмнөх хүрээнд (cx, cy) = зүүн доод булан
  const len = H - 2 * m - 30 * k
  const cx = m + 2, cy = H - m
  const size = Math.min(60 * k, (bw - 2 * m) / PT / 1.05)
  const lines = Math.max(1, wrap(headline.toUpperCase(), len, size, true, 2, c.m, c.hf === 'montserrat' ? undefined : c.hf).length)
  const blockH = (lines - 1) * size * PT * 0.95 + size * PT * 1.05
  // −90° эргэлтийн дараа «y» тэнхлэг нь баруун тийш болно → текстийг туузны баруун ирмэг рүү түлхэнэ
  const yLocal = cy + (bw - m - 2 - cx) - blockH
  c.text(cx, yLocal, len, headline.toUpperCase(), size, { h: true, bold: true, color: fg, max: 2, lh: 0.95, rot: { cx, cy } })
  logoBox(c, brand.logo, m, m, bw - 2 * m, 18 * k)
  if (!brand.logo) c.text(m, m + 2, bw - 2 * m, brand.name, 10 * k, { bold: true, color: fg, max: 2 })
  // баруун доод картанд мэдээлэл
  const cw = Math.min(W - bw - 2 * m, 82 * k)
  const cxx = W - m - cw
  const tag = brand.tagline
  const ch = 10 * k + textH(c.m, kicker.toUpperCase(), cw - 10, 8 * k, 1) + (tag ? textH(c.m, tag, cw - 10, 9.5 * k, 3, 1.35, false) + 3 * k : 0) + 10 * k
  const cy0 = H - m - ch
  c.rect(cxx, cy0, cw, ch, '#ffffff', { r: 2 })
  let y = cy0 + 5 * k
  y += c.text(cxx + 5, y, cw - 10, kicker.toUpperCase(), 8 * k, { bold: true, color: inkOf(p), max: 1 }) + 3 * k
  if (tag) c.text(cxx + 5, y, cw - 10, tag, 9.5 * k, { color: INK, max: 3, lh: 1.35 })
  c.text(cxx + 5, cy0 + ch - 5 * k - 7 * k * PT, cw - 10, [brand.website || brand.phone, yearOf(opt)].filter(Boolean).join('  •  '), 7 * k, { color: MUTED, max: 1 })
}

/* ── Нүүр — эх бэлтгэлийн жишээнээс (сэтгүүл, брэнд каталог, түүхэн ном, үл хөдлөхийн брошур) ── */

/** 6. Сэтгүүл: дээд талд өнгөт толгой (masthead) том гарчигтай, доор бүтэн зураг, доод зүүн буланд тодруулга */
function coverMasthead(c: Ctx, data: CatalogData, g: Geo, opt: LayoutOptions) {
  const { W, H, m, k } = g
  const { brand } = data
  const p = brand.primary, s = brand.secondary
  const fg = onColor(p)
  const { headline, kicker } = coverTexts(data)
  const tw = W - 2 * m
  const headH = textH(c.m, headline.toUpperCase(), tw, 40 * k, 2, 0.98, true, c.hf)
  const bandH = m + 9 * k + headH + 7 * k
  c.rect(0, 0, W, H, s, { bleed: true })
  if (brand.cover) c.image(0, bandH, W, H - bandH, brand.cover, 'cover', { bleed: true })
  else {
    c.rect(0, bandH, W, H - bandH, mix(s, p, 0.25), { bleed: true })
    c.circle(W * 0.6, bandH + (H - bandH) * 0.45, W * 0.42, mix(s, '#ffffff', 0.12), 1)
  }
  shade(c, W, H * 0.62, H, 0.75)
  c.rect(0, 0, W, bandH, p, { bleed: true })
  c.text(m, m - 2, tw - 34, kicker.toUpperCase(), 9 * k, { bold: true, color: fg === '#ffffff' ? mix(p, '#ffffff', 0.75) : mix(p, '#000000', 0.6), max: 1 })
  c.text(W - m - 34, m - 2, 34, yearOf(opt), 9 * k, { bold: true, color: fg, align: 'right', max: 1 })
  c.text(m, m + 7 * k, tw, headline.toUpperCase(), 40 * k, { h: true, bold: true, color: fg, max: 2, lh: 0.98 })
  c.rect(0, bandH, W, 1.4, mix(p, '#000000', 0.25), { bleed: true })
  logoBox(c, brand.logo, W - m - 28 * k, bandH + 6 * k, 28 * k, 18 * k)
  const info = infoOf(data)
  let y = H - m - (info ? 9 * k : 0)
  const tag = brand.tagline
  const tagH = tag ? textH(c.m, tag, tw * 0.7, 15 * k, 3, 1.15, true, c.hf) : 0
  y -= tagH + 6 * k
  c.rect(m, y, 18 * k, 1.8, p)
  if (tag) c.text(m, y + 4 * k, tw * 0.7, tag, 15 * k, { h: true, bold: true, color: '#ffffff', max: 3, lh: 1.15 })
  if (info) c.text(m, H - m - 3, tw, info, 8.5 * k, { color: '#e5e7eb', max: 1 })
}

/** 7. Брэнд тууз: цагаан дэвсгэр, зүүн талд гарчиг, баруун талд брэндийн өнгөт хагас дугуй туузууд */
function coverStripes(c: Ctx, data: CatalogData, g: Geo, opt: LayoutOptions) {
  const { W, H, m, k } = g
  const { brand } = data
  const p = brand.primary, s = brand.secondary
  const { headline, kicker } = coverTexts(data)
  const ink = luminance(s) < 0.35 ? s : INK
  const aw = W * 0.36, ax = W - aw
  c.rect(0, 0, W, H, '#ffffff', { bleed: true })
  if (brand.cover) c.image(ax, 0, aw, H, brand.cover, 'cover', { bleed: true })
  else {
    const n = 4, bh = H / n
    for (let i = 0; i < n; i++) {
      const col = mix(p, s, i / (n - 1))
      c.rect(ax, i * bh, aw, bh + 0.2, mix(col, '#ffffff', 0.08), { bleed: true })
      c.circle(i % 2 ? ax + aw : ax, i * bh + bh / 2, bh * 0.5, i % 2 ? mix(col, '#ffffff', 0.35) : mix(col, '#000000', 0.15), 1)
    }
  }
  c.rect(ax - 2.2, 0, 2.2, H, p, { bleed: true })
  const tw = ax - 2 * m
  let y = m
  if (brand.logo) { logoBox(c, brand.logo, m - 2.5, y - 2.5, 34 * k, 18 * k); y += 24 * k }
  else { c.text(m, y, tw, brand.name, 12 * k, { bold: true, color: p, max: 1 }); y += 14 * k }
  y = Math.max(y, H * 0.3)
  y += c.text(m, y, tw, kicker.toUpperCase(), 9.5 * k, { bold: true, color: MUTED, max: 2 }) + 3 * k
  y += c.text(m, y, tw, headline.toUpperCase(), 40 * k, { h: true, bold: true, color: ink, max: 4, lh: 1.0 }) + 5 * k
  if (brand.tagline) y += c.text(m, y, tw * 0.95, brand.tagline.toUpperCase(), 11 * k, { color: ink, max: 4, lh: 1.3 }) + 4 * k
  const by = H - m - 22 * k
  c.rect(m, by, 26 * k, 1.6, p)
  c.text(m, by + 4 * k, tw, yearOf(opt), 30 * k, { h: true, bold: true, color: ink, max: 1 })
  const info = infoOf(data)
  if (info) c.text(m, H - m - 2, tw, info, 7.5 * k, { color: MUTED, max: 1 })
}

/** 8. Түүхэн ном: цагаан нүүр, өнгөт том гарчиг, он цагийн мөр, доод талд налуу туузан чимэглэл */
function coverChronicle(c: Ctx, data: CatalogData, g: Geo, opt: LayoutOptions) {
  const { W, H, m, k } = g
  const { brand } = data
  const p = brand.primary, s = brand.secondary
  const { headline, kicker } = coverTexts(data)
  const tw = W - 2 * m - 10 * k
  c.rect(0, 0, W, H, '#ffffff', { bleed: true })
  c.rect(0, 0, 5 * k, H, p, { bleed: true })
  const x = m + 8 * k
  let y = H * 0.16
  if (brand.logo) logoBox(c, brand.logo, W - m - 24 * k, m, 24 * k, 14 * k)
  y += c.text(x, y, tw, kicker, 10 * k, { color: MUTED, max: 1 }) + 5 * k
  c.rect(x, y, tw, 0.5, RULE); y += 7 * k
  y += c.text(x, y, tw, headline.toUpperCase(), 34 * k, { h: true, bold: true, color: p, max: 4, lh: 1.04 }) + 5 * k
  if (brand.tagline) y += c.text(x, y, tw, brand.tagline.toUpperCase(), 13 * k, { color: mix(p, s, 0.5), max: 3, lh: 1.25 }) + 4 * k
  c.rect(x, y + 2 * k, tw, 0.5, RULE)
  // зураг (байвал) — гарчгийн доор хүрээтэй
  const iy = y + 12 * k, ib = H - m - 40 * k
  if (brand.cover && ib - iy > 40) c.image(x, iy, tw, ib - iy, brand.cover, 'cover')
  // доод баруун буланд шатлалтай туузууд (налуу мэт)
  for (let i = 0; i < 6; i++) {
    const w = W * (0.18 + i * 0.07)
    c.rect(W - w, H - 6 * k - i * 3.2 * k, w, 1.6 * k, i % 2 ? mix(p, '#ffffff', 0.45) : p, { bleed: true })
  }
  c.text(x, H - m - 6 * k, tw * 0.6, [brand.address ? brand.address.split(',')[0] : brand.name, yearOf(opt)].filter(Boolean).join(' · '), 9 * k, { bold: true, color: INK, max: 1 })
}

/** 9. Коллаж (брошур): дээд хагаст 3 хэсэгт хуваасан зураг, доор цагаан хэсэгт гарчиг, өнгөт дөрвөлжин тэмдэг */
function coverMosaic(c: Ctx, data: CatalogData, g: Geo, opt: LayoutOptions) {
  const { W, H, m, k } = g
  const { brand } = data
  const p = brand.primary, s = brand.secondary
  const { headline, kicker } = coverTexts(data)
  const ink = luminance(s) < 0.35 ? s : INK
  const ih = H * 0.56, gap = 2.2
  c.rect(0, 0, W, H, '#ffffff', { bleed: true })
  if (brand.cover) c.image(0, 0, W, ih, brand.cover, 'cover', { bleed: true })
  else {
    c.rect(0, 0, W, ih, mix(p, '#ffffff', 0.55), { bleed: true })
    c.circle(W * 0.3, ih * 0.55, W * 0.3, mix(p, '#ffffff', 0.3), 1)
    c.circle(W * 0.8, ih * 0.3, W * 0.22, mix(s, '#ffffff', 0.5), 1)
  }
  // цагаан зурвасаар 3 хэсэг болгон хуваана: том зүүн, баруун талд дээш/доош
  const vx = W * 0.6
  c.rect(vx - gap / 2, 0, gap, ih, '#ffffff', { bleed: true })
  c.rect(vx, ih * 0.5 - gap / 2, W - vx, gap, '#ffffff', { bleed: true })
  c.rect(0, ih - gap / 2, W, gap, '#ffffff', { bleed: true })
  logoBox(c, brand.logo, W - m - 30 * k, m, 30 * k, 18 * k)
  let y = ih + 12 * k
  const tw = W - 2 * m
  c.rect(m, y, 8 * k, 8 * k, p); c.rect(m + 10 * k, y, 8 * k, 8 * k, mix(p, '#ffffff', 0.5)); y += 14 * k
  y += c.text(m, y, tw, headline.toUpperCase(), 34 * k, { h: true, bold: true, color: ink, max: 2, lh: 1.02 }) + 3 * k
  y += c.text(m, y, tw, kicker.toUpperCase(), 12 * k, { bold: true, color: p, max: 2 }) + 5 * k
  if (brand.tagline) c.text(m, y, tw * 0.85, brand.tagline, 10 * k, { color: MUTED, max: 4, lh: 1.4 })
  const info = infoOf(data)
  c.rect(0, H - m - 6 * k, W, 0.4, RULE, { bleed: true })
  c.text(m, H - m - 2, tw - 20, info || brand.name, 8 * k, { color: MUTED, max: 1 })
  c.text(W - m - 20, H - m - 2, 20, yearOf(opt), 8 * k, { bold: true, color: p, align: 'right', max: 1 })
}

/* ── Танилцуулга + агуулга ── */
function introPage(data: CatalogData, g: Geo, opt: LayoutOptions, toc: { title: string; page: number }[], accent: string): CatalogPage {
  const c = new Ctx(opt.measure, data.settings.font)
  const { W, H, m, k } = g
  const { brand } = data
  const bottom = H - m - 6
  c.rect(0, 0, W, 4, brand.primary, { bleed: true })
  let y = m + 4
  if (brand.about) {
    y += c.text(m, y, W - 2 * m, 'Бидний тухай', 20 * k, { h: true, color: INK, max: 1 }) + 2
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
    y += c.text(m, y, W - 2 * m, 'Агуулга', 16 * k, { h: true, color: INK, max: 1 }) + 2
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
    c = new Ctx(opt.measure, data.settings.font)
    items = []; titles = []
    c.rect(0, 0, W, 4, brand.primary, { bleed: true })
    c.text(W - m - 60, m - 6.5, 60, brand.name, 6.5 * k, { color: SOFT, align: 'right', max: 1, bold: true })
    y = top
  }
  const secInfo = new Map((settings.sections || []).map((x) => [x.title, x]))
  const infoSize = 8 * k, infoLh = infoSize * PT * 1.35
  for (const gr of groups) {
    let rest = gr.items
    let first = true
    // Оролцогчийн (хэсгийн) танилцуулга: утас, хаяг + товч тайлбар — зөвхөн эхний хуудсанд
    const info = secInfo.get(gr.title)
    const contact = info ? [info.phone, info.address].filter(Boolean).join(' · ') : ''
    const aboutLines = info?.about ? Math.min(2, wrap(info.about, W - 2 * m, infoSize, false, 2, opt.measure).length) : 0
    const infoH = (contact ? infoLh : 0) + aboutLines * infoLh + (contact || aboutLines ? 3 * k : 0)
    // Нээлтийн хуудас: ангилал шинэ хуудаснаас, том зурагтай
    if (settings.openers) {
      flush()
      const n = 3 + pages.length
      toc.push({ title: gr.title, page: n })
      pages.push(openerPage(data, g, opt, gr.title, gr.items, groups.indexOf(gr) + 1, n, info))
    }
    while (rest.length) {
      const extra = first ? infoH : 0
      if (!c || y + secH + extra + ch > bottom + 0.01) newPage()
      const cc = c as unknown as Ctx
      if (first && !settings.openers) toc.push({ title: gr.title, page: 3 + pages.length })
      titles.push(gr.title)
      const th = cc.text(m, y, W - 2 * m, gr.title + (first ? '' : ' (үргэлжлэл)'), 15 * k, { h: true, color: INK, max: 1 })
      cc.rect(m, y + th + 1.4, 12 * k, 1.1, brand.primary)
      y += secH
      if (first && extra) {
        let iy = y - 3 * k
        if (contact) iy += cc.text(m, iy, W - 2 * m, contact, infoSize, { bold: true, color: accent, max: 1 }) + infoLh - infoSize * PT * 1.05
        if (aboutLines) cc.text(m, iy, W - 2 * m, info!.about, infoSize, { color: MUTED, max: 2, lh: 1.35 })
        y += extra
      }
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

/** Ангиллын нээлтийн хуудас: барааны зургийн коллаж, дугаар, том гарчиг, тоо, танилцуулга */
function openerPage(data: CatalogData, g: Geo, opt: LayoutOptions, title: string, items: CatalogProduct[], idx: number, n: number,
  info?: { about: string; phone: string; address: string; logo: string }): CatalogPage {
  const c = new Ctx(opt.measure, data.settings.font)
  const { W, H, m, k } = g
  const p = data.brand.primary, s = data.brand.secondary
  const tint = mix(p, '#ffffff', 0.9)
  const heroH = H * 0.58
  c.rect(0, 0, W, H, '#ffffff', { bleed: true })
  c.rect(0, 0, W, heroH, tint, { bleed: true })
  // Дээрх коллаж: 3 хүртэлх барааны зураг (эсвэл хэсгийн лого)
  const imgs = [...new Set(items.map((x) => x.image).filter(Boolean))].slice(0, 3)
  if (!imgs.length && info?.logo) imgs.push(info.logo)
  if (imgs.length) {
    const pad = m + 4
    const gap = 6 * k
    const cw = (W - 2 * pad - gap * (imgs.length - 1)) / imgs.length
    const ch = heroH - 2 * pad
    imgs.forEach((src, i) => {
      const x = pad + i * (cw + gap)
      c.rect(x, pad, cw, ch, '#ffffff', { r: 4 })
      if (data.settings.image_fit === 'cover') c.image(x, pad, cw, ch, src, 'cover')
      else c.image(x + 4, pad + 4, cw - 8, ch - 8, src, 'contain')
    })
  } else {
    c.circle(W * 0.7, heroH * 0.45, W * 0.32, mix(p, '#ffffff', 0.7), 1)
    c.circle(W * 0.3, heroH * 0.7, W * 0.16, mix(p, '#ffffff', 0.5), 1)
  }
  c.rect(0, heroH - 1.4, W, 1.4, p, { bleed: true })
  let y = heroH + 12 * k
  const num = String(idx).padStart(2, '0')
  c.text(m, y, 40, num, 30 * k, { h: true, color: p, max: 1 })
  y += 30 * k * PT * 1.2 + 4 * k
  y += c.text(m, y, W - 2 * m, title, 34 * k, { h: true, color: luminance(s) < 0.35 ? s : INK, max: 3, lh: 1.05 }) + 5 * k
  c.rect(m, y, 18 * k, 1.6, p)
  y += 7 * k
  y += c.text(m, y, W - 2 * m, `${items.length} бүтээгдэхүүн`, 10 * k, { bold: true, color: MUTED, max: 1 }) + 4 * k
  const contact = info ? [info.phone, info.address].filter(Boolean).join(' · ') : ''
  if (contact) y += c.text(m, y, W - 2 * m, contact, 10 * k, { bold: true, color: inkOf(p), max: 2 }) + 3 * k
  if (info?.about) c.text(m, y, W - 2 * m, info.about, 10 * k, { color: '#374151', max: Math.max(1, Math.floor((H - m - 10 - y) / (10 * k * PT * 1.5))), lh: 1.5 })
  footer(c, data, g, n)
  return { n, kind: 'products', title, els: c.els, items: [] }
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

/** Барааны шошго: тохируулсан эсвэл хуучин үнэ илүү бол автоматаар «хямдрал» (хувьтай) */
export function badgeOf(p: CatalogProduct): { text: string; color: string } | null {
  const pct = p.old_price && p.price != null && p.old_price > p.price ? Math.round((1 - p.price / p.old_price) * 100) : 0
  const b = (p.badge || (pct ? 'sale' : '')) as CatalogBadge
  if (!b) return null
  const color = { new: '#15803d', hit: '#7c3aed', sale: '#dc2626', limited: '#b45309' }[b]
  return { text: b === 'sale' && pct ? `−${pct}%` : BADGE_LABEL[b], color }
}
function badgePill(c: Ctx, p: CatalogProduct, x: number, y: number, k: number) {
  const b = badgeOf(p)
  if (!b) return
  const sz = 6.5 * k
  const w = c.width(b.text, sz, true) + 4.4
  const h = sz * PT + 2.6
  c.rect(x, y, w, h, b.color, { r: h / 2 })
  c.text(x, y + 1.25, w, b.text, sz, { bold: true, color: '#ffffff', align: 'center', max: 1 })
}

/** Зургийн стандарт харьцаа (өргөн/өндөр) */
export const IMAGE_RATIO: Record<string, number> = { '1:1': 1, '3:4': 3 / 4, '4:3': 4 / 3 }
/**
 * Картын зургийн хайрцаг: сонгосон харьцааг үргэлж барина. Өндөр хүрэхгүй бол өргөнийг багасгаж голлуулна —
 * ингэснээр каталогийн бүх зураг яг ижил хэлбэртэй хүрээнд орно.
 */
function imgBox(data: CatalogData, x: number, _y: number, w: number, h: number, defRatio: number, maxFrac: number) {
  const r = IMAGE_RATIO[data.settings.image_ratio] || defRatio
  const ih = Math.min(w / r, h * maxFrac)
  const iw = Math.min(w, ih * r)
  return { x: x + (w - iw) / 2, w: iw, h: ih }
}

function classicCard(c: Ctx, data: CatalogData, p: CatalogProduct, x: number, y: number, w: number, h: number, k: number, accent: string) {
  const b = imgBox(data, x, y, w, h, 1 / 0.82, 0.58)
  const imgH = b.h
  // Цагаан хүрээ: ихэнх барааны зураг цагаан дэвсгэртэй тул «дөрвөлжин толбо» үүсэхгүй
  c.rect(b.x, y, b.w, imgH, '#ffffff', { r: 2, stroke: RULE, sw: 0.3 })
  if (p.image) {
    const cover = data.settings.image_fit === 'cover'
    c.image(b.x + (cover ? 0 : 1.5), y + (cover ? 0 : 1.5), b.w - (cover ? 0 : 3), imgH - (cover ? 0 : 3), p.image, cover ? 'cover' : 'contain', { r: cover ? 2 : 1.5 })
  } else c.text(x, y + imgH / 2 - 2, w, 'Зураггүй', 7 * k, { color: SOFT, align: 'center', max: 1 })
  badgePill(c, p, b.x + 2, y + 2, k)
  let ty = y + imgH + 3
  const priceH = data.settings.show_prices && p.price != null ? 10.5 * k * PT * 1.25 : 0
  const end = y + h - priceH - 1
  ty += c.text(x, ty, w, p.name, 9 * k, { bold: true, color: INK, max: 2, lh: 1.22 }) + 1
  if (p.sku && ty + 3 < end) ty += c.text(x, ty, w, 'Код: ' + p.sku, 6.5 * k, { color: SOFT, max: 1 }) + 1.2
  if (descOf(p) && ty < end) {
    const lh = 7.2 * k * PT * 1.32
    const max = Math.floor((end - ty) / lh)
    if (max > 0) c.text(x, ty, w, descOf(p), 7.2 * k, { color: '#4b5563', max })
  }
  priceBlock(c, data, p, x, y + h - priceH, w, 10.5 * k, accent)
}

function modernCard(c: Ctx, data: CatalogData, p: CatalogProduct, x: number, y: number, w: number, h: number, k: number, accent: string) {
  const { brand } = data
  c.rect(x, y, w, h, '#ffffff', { r: 3, stroke: RULE, sw: 0.3 })
  const b = imgBox(data, x, y, w, h, 1 / 0.78, 0.62)
  const imgH = b.h
  if (p.image) {
    if (data.settings.image_fit === 'cover') c.image(b.x, y, b.w, imgH, p.image, 'cover', { r: 3 })
    else c.image(b.x + 3, y + 3, b.w - 6, imgH - 6, p.image, 'contain')
  } else c.text(x, y + imgH / 2 - 2, w, 'Зураггүй', 8 * k, { color: SOFT, align: 'center', max: 1 })
  badgePill(c, p, x + 3, y + 3, k)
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
  if (descOf(p) && ty < end) {
    const lh = 8.2 * k * PT * 1.38
    const max = Math.floor((end - ty) / lh)
    if (max > 0) c.text(x + pad, ty, w - 2 * pad, descOf(p), 8.2 * k, { color: '#4b5563', max, lh: 1.38 })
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
  if (descOf(p)) {
    const lh = 7.5 * k * PT * 1.3
    const max = Math.floor((y + h - pad - ty) / lh)
    if (max > 0) c.text(tx, ty, tw, descOf(p), 7.5 * k, { color: '#4b5563', max, lh: 1.3 })
  }
  if (priceW) {
    const sz = 11 * k
    const ph = p.old_price && p.price != null && p.old_price > p.price ? sz * PT * 2.2 : sz * PT * 1.1
    priceBlock(c, data, p, x + w - priceW - pad, y + h / 2 - ph / 2, priceW, sz, accent, 'right')
  }
}

/* ── Тэмдэглэл ── */
export function notesPage(data: CatalogData, g: Geo, opt: LayoutOptions, n: number): CatalogPage {
  const c = new Ctx(opt.measure, data.settings.font)
  const { W, H, m, k } = g
  c.rect(0, 0, W, 4, data.brand.primary, { bleed: true })
  const y0 = m + c.text(m, m, W - 2 * m, 'Тэмдэглэл', 16 * k, { h: true, max: 1 }) + 8
  for (let y = y0; y < H - m - 10; y += 9 * k) c.line(m, y, W - m, y, RULE, 0.3)
  footer(c, data, g, n)
  return { n, kind: 'notes', title: 'Тэмдэглэл', els: c.els }
}

/* ── Ар нүүр ── */
export function backPage(data: CatalogData, g: Geo, opt: LayoutOptions, n: number): CatalogPage {
  if ((data.settings.org?.back ?? -1) >= 0) return orgPage(data, g, data.settings.org.back, n, 'back', 'Ар нүүр')
  const c = new Ctx(opt.measure, data.settings.font)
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
  y += c.text(m, y, W - 2 * m, brand.name || data.title, 20 * k, { h: true, color: fg, align: 'center', max: 2, lh: 1.15 }) + 3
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

/** Хэвлэх тайлбар: үйлдвэрлэгч · аймаг/дүүрэг, тайлбар, стандарт маягтын гол үзүүлэлтүүд */
export function descOf(p: CatalogProduct): string {
  const a = p.attrs || {}
  const who = [a.maker, a.region].filter(Boolean).join(', ')
  const keys = p.kind === 'service'
    ? ([['includes', 'Багтах'], ['duration', 'Хугацаа'], ['service_area', 'Бүс'], ['price_model', 'Үнэ']] as const)
    : ([['material', 'Материал'], ['size', 'Хэмжээ'], ['wholesale', 'Бөөний үнэ'], ['moq', 'Доод захиалга']] as const)
  const spec = keys.filter(([k]) => a[k]).map(([k, l]) => `${l}: ${a[k]}`)
  return [who, p.description, ...spec].filter(Boolean).join(' · ')
}
