/**
 * «БҮСЧИЛСЭН» загвар (аймаг, дүүргээр бүсчилсэн олон газрын каталог).
 *   Нүүр → удиртгал (нэмэлт хуудсууд, агуулга, каталогийн тухай) →
 *   бүлэг (аймаг/дүүрэг) бүр: танилцуулга → 2×2 → онцлох+3 → 2×2 … (нүүрэнд 4 бараа) →
 *   индекс (бүтээгдэхүүн/үйлдвэрлэгч, салбар), холбоо барих → тэмдэглэл → ар нүүр.
 *   Бүлэг бүр сондгой (баруун) нүүрнээс эхэлнэ; бүсийн өнгөт хавчуурга хуудасны гадна ирмэгт.
 */
import {
  applyMasters, backPage, coverPage, Ctx, orgPage, fmtPrice, footer, groupByCategory, mix, notesPage, onColor, PT, wrap,
  INK, MUTED, SOFT, RULE, type CatalogPage, type Geo, type LayoutOptions, type LayoutResult,
} from './layout'
import type { CatalogData, CatalogProduct, CatalogSection, OrgTemplate, TplRect } from './types'

export const ZONE_COLORS = ['#1f3a7a', '#0e7490', '#15803d', '#c2410c', '#7c3aed', '#be185d', '#4d7c0f', '#b45309']

const up = (s: string) => (s || '').toLocaleUpperCase('mn-MN')
const two = (n: number) => String(n).padStart(2, '0')

/** «Баянгол» + бүс «Улаанбаатар хот» → «Баянгол дүүрэг»; бусад бүс → «… аймаг» */
export function regionTitle(name: string, zone?: string) {
  if (/(дүүрэг|аймаг|хот|сум)$/i.test(name.trim()) || !zone) return name
  if (/улаанбаатар/i.test(zone)) return `${name} дүүрэг`
  if (/бүс/i.test(zone)) return `${name} аймаг`
  return name
}

type Group = { title: string; items: CatalogProduct[]; sec?: CatalogSection; zone: string; color: string; zi: number }

export function layoutRegions(data: CatalogData, g: Geo, opt: LayoutOptions): LayoutResult {
  const ptpl = tplOf(data, 'product_tpl')
  const itpl = tplOf(data, 'intro_tpl')
  // Байгууллагын загварын нүүрт хэдэн хайрцаг тэмдэглэсэн — тэр тооны бараа нэг нүүрэнд
  const PER_PAGE: number = ptpl ? ptpl.cards.length : [4, 6, 9].includes(data.settings.per_page) ? data.settings.per_page : 4
  const size = data.settings.size === 'A5' ? 'A5' : 'A4'
  const { W, H } = g
  const secs = new Map((data.settings.sections || []).map((s) => [s.title, s]))
  const zones: string[] = []
  const groups: Group[] = groupByCategory(data.products).map((gr) => {
    const sec = secs.get(gr.title)
    const zone = sec?.zone || ''
    if (zone && !zones.includes(zone)) zones.push(zone)
    return { ...gr, sec, zone, color: '', zi: 0 }
  })
  for (const gr of groups) {
    gr.zi = gr.zone ? zones.indexOf(gr.zone) : -1
    gr.color = gr.zi >= 0 ? ZONE_COLORS[gr.zi % ZONE_COLORS.length] : data.brand.secondary || '#1f3a7a'
  }
  const extras = (data.settings.pages || []).filter((x) => x.title || x.body)
  const org = data.settings.org
  const orgFront = (org?.front || []).filter((i) => org.pages[i])
  const orgEnd = (org?.end || []).filter((i) => org.pages[i])

  /* ── 1-р алхам: нүүрний тоо, дугаарыг урьдчилан тооцно ── */
  let n = 1 + orgFront.length + extras.length + 2 // нүүр, байгууллагын хуудсууд, нэмэлт, агуулга, тухай
  const frontPad = n % 2 // дараагийн нүүр сондгой байх ёстой
  n += frontPad
  const blocks = groups.map((gr) => {
    const prod = Math.max(1, Math.ceil(gr.items.length / PER_PAGE))
    const len = 1 + prod
    const start = n + 1
    n += len + (len % 2)
    return { gr, start, prod, pad: len % 2 }
  })
  const pageOf = new Map<string, number>()
  for (const b of blocks) b.gr.items.forEach((p, i) => pageOf.set(p.id, b.start + 1 + Math.floor(i / PER_PAGE)))
  const rowsPer = Math.floor((H - g.m - 12 - (g.m + 30)) / (4.7 * g.k))
  const idxRows = data.products.length
  const sectorRows = sectorTable(data.products).length
  const contactRows = groups.length
  const tables = [
    { title: 'Бүтээгдэхүүн, үйлдвэрлэгчийн индекс', rows: idxRows },
    { title: 'Салбарын индекс', rows: sectorRows },
    { title: 'Холбоо барих', rows: contactRows },
  ].filter((t) => t.rows).map((t) => { const pages = Math.ceil(t.rows / rowsPer); const start = n + 1; n += pages; return { ...t, start, pages } })

  const toc: { title: string; page: number }[] = []
  for (const b of blocks) toc.push({ title: regionTitle(b.gr.title, b.gr.zone), page: b.start })

  /* ── 2-р алхам: зурна ── */
  const pages: CatalogPage[] = []
  pages.push(coverPage(data, g, opt))
  orgFront.forEach((i) => pages.push(orgPage(data, g, i, pages.length + 1, 'intro', 'Удиртгал')))
  extras.forEach((x) => pages.push(textPage(data, g, opt, pages.length + 1, x)))
  pages.push(contentsPage(data, g, opt, pages.length + 1, extras.map((x, i) => ({ title: x.title, page: 2 + orgFront.length + i })), blocks, tables, zones))
  pages.push(aboutPage(data, g, opt, pages.length + 1, groups, zones))
  if (frontPad) pages.push(notesPage(data, g, opt, pages.length + 1))
  for (const b of blocks) {
    pages.push(itpl ? tplIntroPage(data, g, opt, b.start, b.gr, itpl, b.prod) : regionIntro(data, g, opt, b.start, b.gr, zones.length))
    for (let i = 0; i < b.prod; i++) {
      const items = b.gr.items.slice(i * PER_PAGE, (i + 1) * PER_PAGE)
      const featured = PER_PAGE === 4 && i % 2 === 1 && items.length >= 2
      pages.push(ptpl ? tplProductPage(data, g, opt, b.start + 1 + i, b.gr, items, ptpl) : productPage(data, g, opt, b.start + 1 + i, b.gr, items, featured, zones.length, PER_PAGE))
    }
    if (b.pad) pages.push(notesPage(data, g, opt, pages.length + 1))
  }
  const cur = data.settings.currency || '₮'
  for (const t of tables) {
    let cols: Col[], rows: Row[]
    if (t.title.startsWith('Бүтээгдэхүүн')) {
      cols = [{ l: 'Код', w: 0.09 }, { l: 'Бүтээгдэхүүн', w: 0.27 }, { l: 'Үйлдвэрлэгч', w: 0.2 }, { l: 'Байршил', w: 0.2 }, { l: 'Утас', w: 0.14 }, { l: 'Нүүр', w: 0.1, r: true }]
      rows = groups.flatMap((gr) => gr.items.map((p) => ({ cells: [p.sku, p.name, p.attrs?.maker || '', p.attrs?.region || regionTitle(gr.title, gr.zone), p.attrs?.phone || '', String(pageOf.get(p.id) || '')], color: gr.color })))
    } else if (t.title.startsWith('Салбар')) {
      cols = [{ l: 'Код', w: 0.1 }, { l: 'Бүтээгдэхүүн', w: 0.34 }, { l: 'Үйлдвэрлэгч', w: 0.24 }, { l: 'Үнэ', w: 0.2 }, { l: 'Нүүр', w: 0.12, r: true }]
      rows = sectorTable(data.products).map((r) => (typeof r === 'string' ? { head: r } : { cells: [r.sku, r.name, r.attrs?.maker || '', data.settings.show_prices ? fmtPrice(r.price, cur) : '', String(pageOf.get(r.id) || '')] }))
    } else {
      cols = [{ l: 'Код', w: 0.08 }, { l: 'Аймаг / дүүрэг', w: 0.2 }, { l: 'Байгууллага', w: 0.3 }, { l: 'Утас', w: 0.16 }, { l: 'Хаяг', w: 0.26 }]
      rows = groups.map((gr) => ({ cells: [gr.sec?.code || '', regionTitle(gr.title, gr.zone), gr.sec?.name || '', gr.sec?.phone || '', [gr.sec?.address, gr.sec?.email].filter(Boolean).join(' · ')], color: gr.color }))
    }
    for (let i = 0; i < t.pages; i++) pages.push(tablePage(data, g, opt, t.start + i, t.title + (i ? ' (үргэлжлэл)' : ''), cols, rows.slice(i * rowsPer, (i + 1) * rowsPer)))
  }
  orgEnd.forEach((i) => pages.push(orgPage(data, g, i, pages.length + 1, 'notes', 'Хавсралт')))
  const notes = opt.pad4 ? (4 - ((pages.length + 1) % 4)) % 4 : 0
  for (let i = 0; i < notes; i++) pages.push(notesPage(data, g, opt, pages.length + 1))
  pages.push(backPage(data, g, opt, pages.length + 1))
  return { size, w: W, h: H, pages: applyMasters(data, g, pages), toc }
}

/** Салбараар бүлэглэсэн мөрүүд: гарчиг (string) ба бараа */
function sectorTable(products: CatalogProduct[]): (string | CatalogProduct)[] {
  const map = new Map<string, CatalogProduct[]>()
  for (const p of products) {
    const s = p.attrs?.sector?.trim()
    if (!s) continue
    if (!map.has(s)) map.set(s, [])
    map.get(s)!.push(p)
  }
  return [...map.entries()].flatMap(([s, list]) => [s, ...list])
}

/* ───────── туслах: толгой, хавчуурга ───────── */
function header(c: Ctx, data: CatalogData, g: Geo, color: string, kicker: string) {
  const { W, m, k } = g
  c.rect(0, 0, W, 3.2, color, { bleed: true })
  c.text(m, 7, W * 0.6, up(kicker), 7.5 * k, { bold: true, color, max: 1 })
  c.text(W * 0.45, 7, W * 0.55 - m, up(data.brand.name || data.title), 6.5 * k, { bold: true, color: SOFT, align: 'right', max: 1 })
  c.line(m, 13, W - m, 13, RULE, 0.3)
}
/** Бүсийн хавчуурга: сондгой нүүрэнд баруун, тэгш нүүрэнд зүүн ирмэгт; бүс бүр өөр өндөрт */
function tab(c: Ctx, g: Geo, n: number, color: string, label: string, zi: number, zones: number) {
  if (zi < 0 || !zones) return
  const { W, H, k } = g
  const top = 30, room = H - 60
  const th = Math.min(46, room / zones)
  const ty = top + zi * th
  const tw = 7.5
  const right = n % 2 === 1
  const x = right ? W - tw : 0
  c.rect(x, ty, tw, th - 1.2, color, { bleed: true })
  const sz = Math.min(6.5 * k, (tw - 2.5) / PT)
  const cx = x, cy = ty + th - 1.2
  c.text(cx + 1.5, cy + (tw - sz * PT) / 2 - 0.3, th - 4.2, up(label), sz, { bold: true, color: onColor(color), align: 'center', max: 1, rot: { cx, cy } })
}

/* ───────── нэмэлт текст хуудас (мэндчилгээ, хөтөлбөр …) ───────── */
function textPage(data: CatalogData, g: Geo, opt: LayoutOptions, n: number, x: { title: string; body: string; image: string; caption: string }): CatalogPage {
  const c = new Ctx(opt.measure, data.settings.font)
  const { W, H, m, k } = g
  const p = data.brand.primary, s = data.brand.secondary || '#1f3a7a'
  c.rect(0, 0, W, 3.2, s, { bleed: true })
  let y = m + 8
  y += c.text(m, y, W - 2 * m, up(x.title), 20 * k, { h: true, color: s, max: 2, lh: 1.1 }) + 2
  c.rect(m, y, 16, 1.3, p); y += 9
  let tx = m, tw = W - 2 * m
  if (x.image) {
    const iw = 62 * k, ih = 78 * k
    c.rect(m, y, iw, ih, '#f3f4f6')
    c.image(m, y, iw, ih, x.image, 'cover')
    if (x.caption) c.text(m, y + ih + 2.5, iw, x.caption, 7.5 * k, { color: MUTED, max: 3, bold: true })
    tx = m + iw + 8; tw = W - m - tx
  }
  const lh = 10 * k * PT * 1.55
  const max = Math.floor((H - m - 10 - y) / lh)
  c.text(tx, y, tw, x.body, 10 * k, { color: '#374151', max, lh: 1.55 })
  footer(c, data, g, n)
  return { n, kind: 'intro', title: x.title, els: c.els }
}

/* ───────── агуулга ───────── */
function contentsPage(data: CatalogData, g: Geo, opt: LayoutOptions, n: number, extras: { title: string; page: number }[],
  blocks: { gr: Group; start: number }[], tables: { title: string; start: number }[], zones: string[]): CatalogPage {
  const c = new Ctx(opt.measure, data.settings.font)
  const { W, H, m, k } = g
  const p = data.brand.primary, s = data.brand.secondary || '#1f3a7a'
  c.rect(0, 0, W, 3.2, s, { bleed: true })
  let y = m + 8
  y += c.text(m, y, W - 2 * m, 'Агуулга', 22 * k, { h: true, color: s, max: 1 }) + 3
  c.rect(m, y, 16, 1.3, p); y += 9
  type R = { t: string; page?: number; num?: string; color?: string; head?: boolean }
  const rows: R[] = [...extras.map((e) => ({ t: e.title, page: e.page })), { t: 'Каталогийн тухай', page: n + 1 }]
  const zoneOf = (gr: Group) => gr.zone
  let last = '\u0000'
  for (const b of blocks) {
    if (zoneOf(b.gr) !== last) { last = zoneOf(b.gr); if (last) rows.push({ t: up(last), num: two(zones.indexOf(last) + 1), color: b.gr.color, head: true, page: b.start }) }
    rows.push({ t: regionTitle(b.gr.title, b.gr.zone), page: b.start, num: b.gr.sec?.code, color: b.gr.color })
  }
  for (const t of tables) rows.push({ t: t.title, page: t.start })
  const rowH = 6.4 * k
  const avail = H - m - 12 - y
  const colsN = rows.length * rowH > avail ? 2 : 1
  const per = Math.ceil(rows.length / colsN)
  const gap = 10
  const cw = (W - 2 * m - gap * (colsN - 1)) / colsN
  const rh = colsN === 2 ? Math.min(rowH, avail / per) : rowH
  const sz = (colsN === 2 ? 8.2 : 9.5) * k * Math.min(1, rh / rowH + 0.15)
  rows.forEach((r, i) => {
    const col = Math.floor(i / per), x = m + col * (cw + gap), ry = y + (i % per) * rh
    const numW = 9
    if (r.num) c.text(x, ry, numW, r.num, sz, { bold: true, color: r.color || p, max: 1 })
    const tx = x + numW, tw = cw - numW - 10
    c.text(tx, ry, tw, r.t, sz, { bold: !!r.head, color: r.head ? r.color || INK : INK, max: 1 })
    if (r.page && !r.head) {
      const used = c.width(wrap(r.t, tw, sz, false, 1, c.m)[0] || '', sz)
      c.line(tx + used + 1.5, ry + sz * PT * 0.95, x + cw - 9, ry + sz * PT * 0.95, '#d1d5db', 0.3, true)
      c.text(x + cw - 9, ry, 9, two(r.page), sz, { bold: true, color: p, align: 'right', max: 1 })
    }
  })
  footer(c, data, g, n)
  return { n, kind: 'intro', title: 'Агуулга', els: c.els }
}

/* ───────── каталогийн тухай: тоо, бүс/салбараар ───────── */
function aboutPage(data: CatalogData, g: Geo, opt: LayoutOptions, n: number, groups: Group[], zones: string[]): CatalogPage {
  const c = new Ctx(opt.measure, data.settings.font)
  const { W, H, m, k } = g
  const { brand } = data
  const p = brand.primary, s = brand.secondary || '#1f3a7a'
  c.rect(0, 0, W, 3.2, s, { bleed: true })
  let y = m + 8
  const imgW = brand.cover ? 62 * k : 0
  const head = c.text(m, y, W - 2 * m - imgW - 6, 'КАТАЛОГИЙН ТУХАЙ', 20 * k, { h: true, color: s, max: 1 })
  c.rect(m, y + head + 2, 16, 1.3, p)
  let ty = y + head + 10
  if (brand.about) ty += c.text(m, ty, W - 2 * m - imgW - 6, brand.about, 9.5 * k, { color: '#374151', max: 9, lh: 1.5 }) + 4
  if (imgW) { c.rect(W - m - imgW, y, imgW, 46 * k, '#f3f4f6'); c.image(W - m - imgW, y, imgW, 46 * k, brand.cover, 'cover') }
  y = Math.max(ty, y + (imgW ? 46 * k + 6 : 0)) + 4
  // тоон үзүүлэлт
  const makers = new Set(data.products.map((x) => x.attrs?.maker).filter(Boolean))
  const stats: [string, string, string][] = [
    [String(data.products.length), 'бүтээгдэхүүн', s],
    [String(groups.length), zones.length ? 'аймаг, дүүрэг' : 'бүлэг', p],
    [String(makers.size || groups.length), makers.size ? 'үйлдвэрлэгч' : 'хэсэг', s],
  ]
  const bw = (W - 2 * m - 8) / 3, bh = 30 * k
  stats.forEach(([v, l, col], i) => {
    const x = m + i * (bw + 4)
    c.rect(x, y, bw, bh, col)
    c.text(x + 5, y + 4, bw - 10, v, 26 * k, { bold: true, color: onColor(col), max: 1 })
    c.text(x + 5, y + bh - 9, bw - 10, l, 8.5 * k, { color: onColor(col), max: 1 })
  })
  y += bh + 12
  const bars = (title: string, list: [string, number, string][]) => {
    if (!list.length || y > H - m - 30) return
    y += c.text(m, y, W - 2 * m, title, 11 * k, { bold: true, color: INK, max: 1 }) + 4
    const max = Math.max(...list.map((x) => x[1]))
    const lw = 62 * k, vw = 14
    const rh = Math.min(7.5 * k, (H - m - 14 - y) / list.length)
    if (rh < 3.5) return
    list.forEach(([l, v, col], i) => {
      const ry = y + i * rh
      c.text(m, ry + 0.5, lw - 3, l, 8 * k, { color: '#374151', max: 1 })
      const full = W - 2 * m - lw - vw
      c.rect(m + lw, ry + 0.4, full, rh - 2.2, '#f1f3f6')
      c.rect(m + lw, ry + 0.4, Math.max(1, (full * v) / max), rh - 2.2, col)
      c.text(W - m - vw, ry + 0.5, vw, String(v), 8 * k, { bold: true, color: INK, align: 'right', max: 1 })
    })
    y += list.length * rh + 8
  }
  if (zones.length) bars('Бүсээр — бүтээгдэхүүний тоо', zones.map((z, i) => [z, groups.filter((x) => x.zone === z).reduce((a, x) => a + x.items.length, 0), ZONE_COLORS[i % ZONE_COLORS.length]]))
  const sec = new Map<string, number>()
  for (const x of data.products) { const t = x.attrs?.sector; if (t) sec.set(t, (sec.get(t) || 0) + 1) }
  bars('Салбараар', [...sec.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([l, v], i) => [l, v, i % 2 ? p : s]))
  footer(c, data, g, n)
  return { n, kind: 'intro', title: 'Каталогийн тухай', els: c.els }
}

/* ───────── бүлгийн (аймаг/дүүргийн) танилцуулга ───────── */
function regionIntro(data: CatalogData, g: Geo, opt: LayoutOptions, n: number, gr: Group, zones: number): CatalogPage {
  const c = new Ctx(opt.measure, data.settings.font)
  const { W, H, m, k } = g
  const p = data.brand.primary, col = gr.color
  const sec = gr.sec
  const inner = W - 2 * m - 6
  c.rect(0, 0, W, 3.2, col, { bleed: true })
  tab(c, g, n, col, gr.zone, gr.zi, zones)
  let y = m + 6
  const kicker = [gr.zone, sec?.code].filter(Boolean).join(' · ')
  if (kicker) y += c.text(m, y, inner * 0.6, up(kicker), 8 * k, { bold: true, color: p, max: 1 }) + 2
  const title = up(regionTitle(gr.title, gr.zone))
  const th = c.text(m, y, inner * 0.6, title, 26 * k, { h: true, color: col, max: 2, lh: 1.02 })
  // баруун талд: байгууллага, тоо
  const rx = m + inner * 0.62, rw = inner * 0.38
  let ry = m + 6
  const makers = [...new Map(gr.items.filter((x) => x.attrs?.maker).map((x) => [x.attrs!.maker!, x])).keys()]
  if (sec?.name) ry += c.text(rx, ry, rw, sec.name, 8 * k, { bold: true, color: INK, max: 2 }) + 1
  if (sec?.phone) ry += c.text(rx, ry, rw, 'Утас: ' + sec.phone, 8 * k, { color: '#374151', max: 1 }) + 1
  if (sec?.address) ry += c.text(rx, ry, rw, sec.address, 7.5 * k, { color: MUTED, max: 2 }) + 1
  ry += 2
  const big = String(makers.length || gr.items.length)
  const bwid = c.width(big, 24 * k, true)
  c.text(rx, ry, bwid + 2, big, 24 * k, { bold: true, color: p, max: 1 })
  c.text(rx + bwid + 3, ry + 2, rw - bwid - 3, makers.length ? 'үйлдвэрлэгч' : 'бүтээгдэхүүн', 8 * k, { bold: true, color: INK, max: 1 })
  const nSvc = gr.items.filter((x) => x.kind === 'service').length
  c.text(rx + bwid + 3, ry + 2 + 8 * k * PT * 1.35, rw - bwid - 3, [gr.items.length - nSvc ? `${gr.items.length - nSvc} бүтээгдэхүүн` : '', nSvc ? `${nSvc} үйлчилгээ` : ''].filter(Boolean).join(', '), 7.5 * k, { color: MUTED, max: 1 })
  ry += 24 * k * PT * 1.1
  y = Math.max(y + th, ry) + 6
  // зураг: онцлох (1-р) том, 2-р жижиг + мэдээллийн хайрцаг
  // зураг үлдсэн зайг дүүргэнэ: танилцуулга, үйлдвэрлэгчдийн жагсаалтад зай үлдээнэ
  const mk = new Set(gr.items.map((x) => x.attrs?.maker).filter(Boolean)).size
  const reserve = (sec?.about ? 22 : 0) + (mk ? 14 + Math.min(mk > 6 ? Math.ceil(mk / 2) : mk, 14) * 5.4 * k : 0) + 14
  const ih = Math.max(80 * k, Math.min(150 * k, H - m - y - reserve))
  const a = gr.items[0], b = gr.items[1]
  const aw = b ? inner * 0.6 : inner
  // Цагаан хүрээ: PDF-д «contain» зураг цагаан дэвсгэртэй JPEG болдог тул өнгөт хүрээнд зурвас үүсгэхгүй
  if (a) {
    c.rect(m, y, aw, ih, '#ffffff', { stroke: RULE, sw: 0.3 })
    c.image(m + 3, y + 3, aw - 6, ih - 6, a.image, data.settings.image_fit === 'cover' ? 'cover' : 'contain')
    c.els.push({ t: 'hot', x: m, y, w: aw, h: ih, id: a.id })
  }
  if (b) {
    const bx = m + aw + 4, bw2 = inner - aw - 4
    c.rect(bx, y, bw2, ih * 0.62, '#ffffff', { stroke: RULE, sw: 0.3 })
    c.image(bx + 2, y + 2, bw2 - 4, ih * 0.62 - 4, b.image, 'contain')
    c.els.push({ t: 'hot', x: bx, y, w: bw2, h: ih * 0.62, id: b.id })
  }
  if (a) {
    const bx = b ? m + aw + 4 : m + inner - 70, bw2 = b ? inner - aw - 4 : 70
    const by = y + (b ? ih * 0.62 + 4 : ih - 34)
    const bh = b ? ih * 0.38 - 4 : 30
    c.rect(bx, by, bw2, bh, '#ffffff', { stroke: RULE, sw: 0.3 })
    c.rect(bx, by, 1.4, bh, p)
    let iy = by + 3
    iy += c.text(bx + 5, iy, bw2 - 8, a.kind === 'service' ? 'ОНЦЛОХ ҮЙЛЧИЛГЭЭ' : 'ОНЦЛОХ БҮТЭЭГДЭХҮҮН', 6 * k, { bold: true, color: p, max: 1 }) + 1
    iy += c.text(bx + 5, iy, bw2 - 8, up(a.name), 9 * k, { bold: true, color: INK, max: 2, lh: 1.15 }) + 1
    if (a.attrs?.maker) iy += c.text(bx + 5, iy, bw2 - 8, a.attrs.maker, 7 * k, { color: MUTED, max: 1 }) + 1
    const at = data.settings.show_prices ? priceText(a, data.settings.currency || '₮') : ''
    if (at && iy + 4 < by + bh) c.text(bx + 5, iy, bw2 - 8, at, 9 * k, { bold: true, color: p, max: 1 })
  }
  y += ih + 7
  if (sec?.about && y < H - m - 40) y += c.text(m, y, inner, sec.about, 8.5 * k, { color: '#374151', max: 4, lh: 1.45 }) + 5
  // үйлдвэрлэгчдийн жагсаалт
  const list = makers.map((mk) => ({ mk, items: gr.items.filter((x) => x.attrs?.maker === mk).map((x) => x.name) }))
  if (list.length && y < H - m - 24) {
    c.text(m, y, inner, up(regionTitle(gr.title, gr.zone)) + ' — ҮЙЛДВЭРЛЭГЧИД', 8.5 * k, { bold: true, color: col, max: 1 })
    y += 8.5 * k * PT * 1.3 + 2
    c.line(m, y, m + inner, y, RULE, 0.3); y += 2.5
    const rh = 5.4 * k
    const per = Math.max(1, Math.floor((H - m - 12 - y) / rh))
    const colsN = list.length > per ? 2 : list.length > 6 ? 2 : 1
    const cw = (inner - 6 * (colsN - 1)) / colsN
    list.slice(0, per * colsN).forEach((r, i) => {
      const cl = colsN === 2 ? Math.floor(i / Math.ceil(Math.min(list.length, per * 2) / 2)) : 0
      const row = colsN === 2 ? i % Math.ceil(Math.min(list.length, per * 2) / 2) : i
      const x = m + cl * (cw + 6), yy = y + row * rh
      c.text(x, yy, 6, String(i + 1), 7 * k, { bold: true, color: p, max: 1 })
      const nw = Math.min(cw * 0.42, c.width(r.mk, 7.5 * k, true) + 2)
      c.text(x + 6, yy, nw, r.mk, 7.5 * k, { bold: true, color: INK, max: 1 })
      c.text(x + 6 + nw + 1, yy + 0.2, cw - 7 - nw, r.items.join(', '), 7 * k, { color: MUTED, max: 1 })
    })
  }
  footer(c, data, g, n)
  return { n, kind: 'intro', title: regionTitle(gr.title, gr.zone), els: c.els, items: gr.items.slice(0, 2).map((x) => x.id), org: true }
}

/* ───────── бүтээгдэхүүний нүүр: 2×2 эсвэл онцлох + 3 ───────── */
function productPage(data: CatalogData, g: Geo, opt: LayoutOptions, n: number, gr: Group, items: CatalogProduct[], featured: boolean, zones: number, per = 4): CatalogPage {
  const c = new Ctx(opt.measure, data.settings.font)
  const { W, H, m, k } = g
  header(c, data, g, gr.color, [gr.sec?.code, regionTitle(gr.title, gr.zone)].filter(Boolean).join(' · '))
  tab(c, g, n, gr.color, gr.zone, gr.zi, zones)
  const top = 17, bottom = H - m - 6
  const inner = W - 2 * m
  const gap = 6 * k
  if (featured) {
    const [a, ...rest] = items
    const fh = Math.min(128 * k, (bottom - top) * 0.5)
    feature(c, data, opt, a, m, top, inner, fh, k, gr.color)
    const cw = (inner - gap * 2) / 3
    const y = top + fh + gap
    rest.slice(0, 3).forEach((p, i) => card(c, data, opt, p, m + i * (cw + gap), y, cw, bottom - y, k, gr.color))
  } else {
    // 4 → 2×2, 6 → 2×3, 9 → 3×3
    const cols = per === 9 ? 3 : 2, rows = per === 4 ? 2 : 3
    const cw = (inner - gap * (cols - 1)) / cols
    const ch = (bottom - top - gap * (rows - 1)) / rows
    items.forEach((p, i) => card(c, data, opt, p, m + (i % cols) * (cw + gap), top + Math.floor(i / cols) * (ch + gap), cw, ch, k, gr.color))
  }
  footer(c, data, g, n)
  return { n, kind: 'products', title: regionTitle(gr.title, gr.zone), els: c.els, items: items.map((x) => x.id) }
}

/** Үзүүлэлтийн мөрүүд: бараа — материал, хэмжээ, бөөний; үйлчилгээ — багтах, хугацаа, бүс */
export function specsOf(p: CatalogProduct): [string, string][] {
  const a = p.attrs || {}
  const list: [string, string | undefined][] = p.kind === 'service'
    ? [['Багтах', a.includes], ['Хугацаа', a.duration], ['Бүс', a.service_area], ['Цаг', a.schedule]]
    : [['Материал', a.material], ['Хэмжээ', a.size], ['Бөөний', a.wholesale]]
  return list.filter((v): v is [string, string] => !!v[1])
}
/** Үнийн бичиг: «Үнэ 25,000₮ / цаг»; үйлчилгээнд «-аас», «тохиролцоно» */
export function priceText(p: CatalogProduct, cur: string) {
  const pm = p.attrs?.price_model || ''
  if (p.price == null) return p.kind === 'service' && pm ? `Үнэ: ${pm}` : ''
  const from = p.kind === 'service' && /аас|ээс|оос|өөс|эхл/i.test(pm) ? '-аас' : ''
  const unit = p.unit ? ` / ${p.unit}` : ''
  return `Үнэ ${fmtPrice(p.price, cur)}${from}${unit}`
}

const qrOf = (opt: LayoutOptions, p: CatalogProduct) => (opt.url ? `${opt.url}?p=${encodeURIComponent(p.sku || p.id)}` : '')

/** Барааны карт: зураг (кодын шошготой), НЭР, үйлдвэрлэгч · байршил, материал, хэмжээ, үнэ, утас, QR */
function card(c: Ctx, data: CatalogData, opt: LayoutOptions, p: CatalogProduct, x: number, y: number, w: number, h: number, k: number, col: string) {
  const s = Math.min(1, w / 90) // жижиг картад фонт багасна
  const accent = data.brand.primary
  const imgH = Math.min(w * (88 / 90), h * 0.64)
  c.rect(x, y, w, imgH, '#ffffff', { stroke: RULE, sw: 0.3 })
  if (p.image) {
    const cover = data.settings.image_fit === 'cover'
    c.image(x + (cover ? 0 : 2), y + (cover ? 0 : 2), w - (cover ? 0 : 4), imgH - (cover ? 0 : 4), p.image, cover ? 'cover' : 'contain')
  } else c.text(x, y + imgH / 2 - 2, w, 'Зураггүй', 7 * k, { color: SOFT, align: 'center', max: 1 })
  if (p.sku) {
    const sz = 6.8 * k * Math.max(0.85, s)
    const cw = c.width(p.sku, sz, true) + 4
    c.rect(x + w - cw, y + imgH - sz * PT - 2.6, cw, sz * PT + 2.6, col)
    c.text(x + w - cw, y + imgH - sz * PT - 1.4, cw, p.sku, sz, { bold: true, color: onColor(col), align: 'center', max: 1 })
  }
  if (p.kind === 'service') serviceChip(c, x + 2, y + 2, k * Math.max(0.85, s))
  c.els.push({ t: 'hot', x, y, w, h: imgH, id: p.id })
  const qr = qrOf(opt, p)
  const qs = qr ? Math.min(15 * k, w * 0.22) : 0
  let ty = y + imgH + 2.6
  const tw = w - (qs ? qs + 2.5 : 0)
  const end = y + h
  ty += c.text(x, ty, tw, up(p.name), 8.8 * k * s, { bold: true, color: INK, max: 2, lh: 1.15 }) + 0.8
  const who = [p.attrs?.maker, p.attrs?.region].filter(Boolean).join(' · ')
  if (who) ty += c.text(x, ty, tw, who, 6.8 * k * s, { color: MUTED, max: 1 }) + 1
  const specs = specsOf(p)
  const sz = 6.8 * k * s, lh = sz * PT * 1.3
  const ptxt = data.settings.show_prices ? priceText(p, data.settings.currency || '₮') : ''
  const priceH = ptxt ? 9.5 * k * s * PT * 1.25 : 0
  const phoneH = p.attrs?.phone ? lh : 0
  for (const [l, v] of specs) {
    if (ty + lh + priceH + phoneH > end) break
    const lw = c.width(l + ': ', sz, true)
    c.text(x, ty, lw + 1, l + ':', sz, { bold: true, color: '#374151', max: 1 })
    ty += c.text(x + lw, ty, tw - lw, v, sz, { color: '#374151', max: 1 }) + 0.4
  }
  if (!specs.length && p.description && ty + lh * 2 + priceH < end) ty += c.text(x, ty, tw, p.description, sz, { color: '#4b5563', max: 2 }) + 0.6
  ty += 0.8
  if (priceH && ty + priceH <= end + 0.5) ty += c.text(x, ty, tw, ptxt, 9.5 * k * s, { bold: true, color: accent, max: 1 }) + 0.6
  if (phoneH && ty + lh <= end + 0.5) c.text(x, ty, tw, 'Утас: ' + p.attrs!.phone, sz, { color: INK, max: 1 })
  if (qs) {
    c.els.push({ t: 'qr', x: x + w - qs, y: y + imgH + 2.6, size: qs, value: qr, color: '#111827', bg: '#ffffff' })
  }
}

function serviceChip(c: Ctx, x: number, y: number, k: number) {
  const sz = 6.2 * k, t = 'ҮЙЛЧИЛГЭЭ'
  const w = c.width(t, sz, true) + 4.4, h = sz * PT + 2.6
  c.rect(x, y, w, h, '#7c3aed', { r: h / 2 })
  c.text(x, y + 1.25, w, t, sz, { bold: true, color: '#ffffff', align: 'center', max: 1 })
}

/** Онцлох бараа: том зураг + цагаан мэдээллийн хайрцаг */
function feature(c: Ctx, data: CatalogData, opt: LayoutOptions, p: CatalogProduct, x: number, y: number, w: number, h: number, k: number, col: string) {
  const accent = data.brand.primary
  c.rect(x, y, w, h, '#ffffff', { stroke: RULE, sw: 0.3 })
  c.rect(x, y, 1.6, h, col)
  const cover = data.settings.image_fit === 'cover'
  const bw = Math.min(86 * k, w * 0.46)
  // зураг баруун 2/3-т, мэдээлэл зүүн талд
  c.image(cover ? x : x + bw * 0.55, y + (cover ? 0 : 4), cover ? w : w - bw * 0.55 - 4, h - (cover ? 0 : 8), p.image, cover ? 'cover' : 'contain')
  c.els.push({ t: 'hot', x, y, w, h, id: p.id })
  const bh = Math.min(h - 16, 62 * k)
  const bx = x + 6, by = y + h - bh - 6
  c.rect(bx, by, bw, bh, '#ffffff', { stroke: RULE, sw: 0.3 })
  c.rect(bx, by, bw, 1.4, accent)
  const pad = 5
  const qr = qrOf(opt, p)
  const qs = qr ? 15 * k : 0
  let ty = by + 5
  const tw = bw - 2 * pad
  ty += c.text(bx + pad, ty, tw, [p.kind === 'service' ? 'ОНЦЛОХ ҮЙЛЧИЛГЭЭ' : 'ОНЦЛОХ', p.sku].filter(Boolean).join(' · '), 6.5 * k, { bold: true, color: col, max: 1 }) + 1.2
  ty += c.text(bx + pad, ty, tw, up(p.name), 12 * k, { bold: true, color: INK, max: 2, lh: 1.1 }) + 1.4
  const who = [p.attrs?.maker, p.attrs?.region].filter(Boolean).join(' · ')
  if (who) ty += c.text(bx + pad, ty, tw, who, 7.5 * k, { color: MUTED, max: 1 }) + 1.4
  const end = by + bh - pad - (qs ? 0 : 0)
  const d = specsOf(p).slice(0, 3).map(([l, v]) => `${l}: ${v}`).join(' · ') || p.description
  const lw = tw - (qs ? qs + 3 : 0)
  const priceY = by + bh - pad - 10 * k * PT * 1.1
  if (d && ty < priceY - 3) ty += c.text(bx + pad, ty, lw, d, 7.2 * k, { color: '#374151', max: Math.max(1, Math.floor((priceY - 2 - ty) / (7.2 * k * PT * 1.32))) })
  const ft = data.settings.show_prices ? priceText(p, data.settings.currency || '₮') : ''
  if (ft) c.text(bx + pad, priceY, lw, ft, 10 * k, { bold: true, color: accent, max: 1 })
  if (p.attrs?.phone && !qs) c.text(bx + pad, end - 3, lw, 'Утас: ' + p.attrs.phone, 7 * k, { color: INK, max: 1 })
  if (qs) c.els.push({ t: 'qr', x: bx + bw - pad - qs, y: by + bh - pad - qs, size: qs, value: qr, color: '#111827', bg: '#ffffff' })
}

/* ───────── хүснэгтэн хуудас (индекс, холбоо барих) ───────── */
type Col = { l: string; w: number; r?: boolean }
type Row = { cells: string[]; color?: string } | { head: string }
function tablePage(data: CatalogData, g: Geo, opt: LayoutOptions, n: number, title: string, cols: Col[], rows: Row[]): CatalogPage {
  const c = new Ctx(opt.measure, data.settings.font)
  const { W, m, k } = g
  const p = data.brand.primary, s = data.brand.secondary || '#1f3a7a'
  c.rect(0, 0, W, 3.2, s, { bleed: true })
  let y = m + 6
  y += c.text(m, y, W - 2 * m, up(title), 15 * k, { h: true, color: s, max: 1 }) + 2
  c.rect(m, y, 14, 1.2, p); y += 6
  const inner = W - 2 * m
  const rh = 4.7 * k
  const sz = 6.4 * k
  // толгой мөр
  c.rect(m, y, inner, rh + 0.6, s)
  let x = m
  for (const col of cols) { c.text(x + 1.2, y + 1, col.w * inner - 2.4, col.l, sz, { bold: true, color: onColor(s), max: 1, align: col.r ? 'right' : 'left' }); x += col.w * inner }
  y += rh + 0.6
  rows.forEach((r, i) => {
    const ry = y + i * rh
    if ('head' in r) {
      c.rect(m, ry, inner, rh, mix(p, '#ffffff', 0.88))
      c.text(m + 1.2, ry + 0.9, inner - 2.4, r.head, sz, { bold: true, color: INK, max: 1 })
      return
    }
    if (i % 2) c.rect(m, ry, inner, rh, '#f6f7f9')
    if (r.color) c.rect(m, ry, 0.9, rh, r.color)
    let cx = m
    r.cells.forEach((v, j) => {
      const col = cols[j]
      c.text(cx + 1.6, ry + 0.9, col.w * inner - 2.8, v, sz, { bold: j === 0, color: j === 0 ? r.color || INK : INK, max: 1, align: col.r ? 'right' : 'left' })
      cx += col.w * inner
    })
  })
  footer(c, data, g, n)
  return { n, kind: 'notes', title, els: c.els }
}


/* ───────── Байгууллагын батлагдсан загварын нүүр + тэмдэглэсэн талбарууд ───────── */
function tplOf(data: CatalogData, key: 'product_tpl' | 'intro_tpl'): OrgTemplate | null {
  const o = data.settings.org
  const t = o?.[key]
  if (!t || t.page < 0 || !o.pages[t.page]) return null
  if (key === 'product_tpl' && !t.cards.length) return null
  if (key === 'intro_tpl' && !t.fields.length) return null
  return t
}
const PAGE_ROLES = new Set(['region', 'page'])

/** Талбарт текст багтаана: өндрөөс фонтын хэмжээ, мөрийн тоо */
function fitText(c: Ctx, r: { x: number; y: number; w: number; h: number }, s: string, o: { bold?: boolean; color?: string; lines?: number; max?: number; align?: 'left' | 'center' | 'right'; upper?: boolean } = {}) {
  if (!s) return
  const lines = o.lines || 1
  const size = Math.max(4.5, Math.min(o.max || 12, r.h / (lines * PT * 1.25)))
  const text = o.upper ? up(s) : s
  // нэг мөр бол босоо голлуулна
  const y = lines === 1 ? r.y + Math.max(0, (r.h - size * PT * 1.05) / 2) : r.y
  c.text(r.x, y, r.w, text, size, { bold: o.bold, color: o.color || INK, max: lines, align: o.align, lh: 1.2 })
}

function tplBase(data: CatalogData, g: Geo, t: OrgTemplate) {
  const c = new Ctx(() => 0)
  c.image(0, 0, g.W, g.H, data.settings.org.pages[t.page].url, 'cover', { bleed: true })
  return c
}
const mm = (g: Geo, r: TplRect, dx = 0, dy = 0) => ({ x: (r.x + dx) * g.W, y: (r.y + dy) * g.H, w: r.w * g.W, h: r.h * g.H })

function tplProductPage(data: CatalogData, g: Geo, opt: LayoutOptions, n: number, gr: Group, items: CatalogProduct[], t: OrgTemplate): CatalogPage {
  const base = tplBase(data, g, t)
  const c = new Ctx(opt.measure, data.settings.font)
  c.els = base.els
  const accent = data.brand.primary
  const cur = data.settings.currency || '₮'
  const white = (r: { x: number; y: number; w: number; h: number }) => { if (t.whiteout) c.rect(r.x, r.y, r.w, r.h, '#ffffff') }
  for (const f of t.fields.filter((x) => PAGE_ROLES.has(x.role))) {
    const r = mm(g, f); white(r)
    fitText(c, r, f.role === 'page' ? two(n) : [gr.sec?.code, up(regionTitle(gr.title, gr.zone))].filter(Boolean).join(' · '), { bold: true, color: f.role === 'page' ? INK : gr.color, max: 10, align: f.role === 'page' ? (n % 2 ? 'right' : 'left') : 'left' })
  }
  const c0 = t.cards[0]
  t.cards.forEach((cd, i) => {
    const p = items[i]
    const dx = cd.x - c0.x, dy = cd.y - c0.y
    if (!p) { if (t.whiteout) { const r = mm(g, cd); c.rect(r.x, r.y, r.w, r.h, '#ffffff') } return }
    for (const f of t.fields.filter((x) => !PAGE_ROLES.has(x.role))) {
      const r = mm(g, f, dx, dy)
      white(r)
      switch (f.role) {
        case 'image':
          if (p.image) c.image(r.x, r.y, r.w, r.h, p.image, data.settings.image_fit === 'cover' ? 'cover' : 'contain', { bg: '#ffffff' })
          break
        case 'name': fitText(c, r, p.name, { bold: true, upper: true, lines: r.h > 9 ? 2 : 1, max: 12 }); break
        case 'code': if (p.sku) { c.rect(r.x, r.y, r.w, r.h, gr.color); fitText(c, { x: r.x + 0.6, y: r.y, w: r.w - 1.2, h: r.h }, p.sku, { bold: true, color: '#ffffff', max: 8, align: 'center' }) } break
        case 'maker': fitText(c, r, [p.attrs?.maker, p.attrs?.region].filter(Boolean).join(' · '), { color: MUTED, max: 8 }); break
        case 'specs': {
          const sp = specsOf(p)
          const sz = Math.min(7.5, Math.max(5, r.h / (Math.max(1, sp.length) * PT * 1.3)))
          sp.forEach(([l, v], j) => { if ((j + 1) * sz * PT * 1.3 <= r.h + 0.5) c.text(r.x, r.y + j * sz * PT * 1.3, r.w, `${l}: ${v}`, sz, { color: '#374151', max: 1 }) })
          break
        }
        case 'desc': c.text(r.x, r.y, r.w, p.description, 7, { color: '#4b5563', max: Math.max(1, Math.floor(r.h / (7 * PT * 1.32))) }); break
        case 'price': if (data.settings.show_prices) fitText(c, r, priceText(p, cur), { bold: true, color: accent, max: 11 }); break
        case 'phone': fitText(c, r, p.attrs?.phone ? 'Утас: ' + p.attrs.phone : '', { color: INK, max: 8 }); break
        case 'qr': { const q = qrOf(opt, p); if (q) { const s2 = Math.min(r.w, r.h); c.els.push({ t: 'qr', x: r.x + (r.w - s2) / 2, y: r.y + (r.h - s2) / 2, size: s2, value: q, color: '#111827', bg: '#ffffff' }) } break }
      }
    }
    const cr = mm(g, cd)
    c.els.push({ t: 'hot', x: cr.x, y: cr.y, w: cr.w, h: cr.h, id: p.id })
  })
  return { n, kind: 'products', title: regionTitle(gr.title, gr.zone), els: c.els, items: items.map((x) => x.id), org: true }
}

function tplIntroPage(data: CatalogData, g: Geo, opt: LayoutOptions, n: number, gr: Group, t: OrgTemplate, prod = 1): CatalogPage {
  const base = tplBase(data, g, t)
  const c = new Ctx(opt.measure, data.settings.font)
  c.els = base.els
  const sec = gr.sec
  const makers = [...new Map(gr.items.filter((x) => x.attrs?.maker).map((x) => [x.attrs!.maker!, x])).values()]
  const [a, b] = gr.items
  const cur = data.settings.currency || '₮'
  for (const f of t.fields) {
    const r = mm(g, f)
    if (t.whiteout) c.rect(r.x, r.y, r.w, r.h, '#ffffff')
    switch (f.role) {
      case 'r_kicker': fitText(c, r, [gr.zone, sec?.code].filter(Boolean).join(' · '), { bold: true, color: data.brand.primary, upper: true, max: 9 }); break
      case 'r_title': {
        const words = up(regionTitle(gr.title, gr.zone)).split(/\s+/).filter(Boolean)
        const two = r.h > 16 && words.length > 1
        const ls = two ? [words.slice(0, -1).join(' '), words[words.length - 1]] : [words.join(' ')]
        let sz = Math.min(30, r.h / (ls.length * PT * 1.12))
        for (const l of ls) { const w = opt.measure(l, sz, true, data.settings.font); if (w > r.w) sz *= r.w / w }
        ls.forEach((l, j) => c.text(r.x, r.y + j * sz * PT * 1.12, r.w, l, sz, { bold: true, color: gr.color, max: 1 }))
        break
      }
      case 'r_office': {
        const sectors = [...new Set(gr.items.map((q) => q.attrs?.sector?.trim()).filter(Boolean))].slice(0, 5)
        const ls = [
          sec?.phone ? `${sec?.name || 'ХХҮГ'}: ${sec.phone}` : sec?.name || '',
          `Энэ хэсэгт ${gr.items.length} бүтээгдэхүүн, ${prod > 1 ? `${n + 1}–${n + prod}` : n + 1}-р нүүр.`,
          sectors.length ? `Салбар: ${sectors.join(', ').toLowerCase()}.` : sec?.address || '',
        ].filter(Boolean)
        const sz = Math.min(9, Math.max(5.5, r.h / (ls.length * PT * 1.35)))
        ls.forEach((l, j) => c.text(r.x, r.y + j * sz * PT * 1.35, r.w, l, sz, { color: '#374151', max: 1, bold: j === 0 }))
        break
      }
      case 'r_count': {
        const num = String(makers.length || gr.items.length), nw = Math.min(r.w * 0.32, (num.length * 0.62 + 0.3) * r.h)
        fitText(c, { x: r.x, y: r.y, w: nw, h: r.h }, num, { bold: true, color: data.brand.primary, max: 30 })
        const lsz = Math.min(9, r.h / (2 * PT * 1.45))
        c.text(r.x + nw + 1, r.y + r.h * 0.08, r.w - nw - 1, makers.length ? 'үйлдвэрлэгч' : 'бүтээгдэхүүн', lsz, { bold: true, color: INK, max: 1 })
        c.text(r.x + nw + 1, r.y + r.h * 0.08 + lsz * PT * 1.45, r.w - nw - 1, `${gr.items.length} бараа, үйлчилгээ`, lsz * 0.92, { color: MUTED, max: 1 })
        break
      }
      case 'r_img1': if (a?.image) c.image(r.x, r.y, r.w, r.h, a.image, 'contain', { bg: '#ffffff' }); break
      case 'r_img2': if (b?.image) c.image(r.x, r.y, r.w, r.h, b.image, 'contain', { bg: '#ffffff' }); break
      case 'r_feat': if (a) {
        const pd = Math.min(2, r.h * 0.06); r.x += pd; r.y += pd; r.w -= 2 * pd; r.h -= 2 * pd
        const kick = r.h > 22, lh = Math.min(12, r.h / (kick ? 5.4 : 3.6) / PT)
        let y = r.y
        if (kick) y += c.text(r.x, y, r.w, 'ОНЦЛОХ БҮТЭЭГДЭХҮҮН', lh * 0.58, { bold: true, color: data.brand.primary, max: 1 }) + 1.6
        y += c.text(r.x, y, r.w, a.name, lh, { bold: true, max: 2 }) + 1.2
        if (a.attrs?.maker) y += c.text(r.x, y, r.w, [a.attrs.maker, a.attrs.region].filter(Boolean).join(' · '), lh * 0.62, { color: MUTED, max: 1 }) + 1.2
        const pt = priceText(a, cur); if (pt && data.settings.show_prices) y += c.text(r.x, y, r.w, pt, lh * 0.72, { bold: true, color: data.brand.primary, max: 1 }) + 1
        if (kick) c.text(r.x, r.y + r.h - lh * 0.55 * PT * 1.3, r.w, `Хуудас ${n + 1}`, lh * 0.55, { color: MUTED, max: 1, align: 'right' })
      } break
      case 'r_head': fitText(c, r, `Энэ ${/дүүр/i.test(gr.title) ? 'дүүргийн' : /хот/i.test(gr.title) ? 'хотын' : 'аймгийн'} үйлдвэрлэгчид`, { bold: true, upper: true, color: INK, max: 10 }); break
      case 'r_makers': {
        const sz = 6.8, rh = sz * PT * 1.5
        const per = Math.max(1, Math.floor(r.h / rh)), cols = makers.length > per ? 2 : 1
        const cw = r.w / cols
        makers.slice(0, per * cols).forEach((m, i) => {
          const x = r.x + Math.floor(i / per) * cw, y = r.y + (i % per) * rh
          c.rect(x, y + sz * PT * 0.3, 1.1, 1.1, data.brand.primary)
          c.text(x + 2.4, y, cw * 0.38, m.attrs!.maker!, sz, { bold: true, color: INK, max: 1 })
          c.text(x + 2.4 + cw * 0.38, y, cw * 0.62 - 4.4, gr.items.filter((q) => q.attrs?.maker === m.attrs!.maker).map((q) => q.name).join(', '), sz, { color: MUTED, max: 1 })
        })
        break
      }
      case 'r_about': c.text(r.x, r.y, r.w, sec?.about || '', 8, { color: '#374151', max: Math.max(1, Math.floor(r.h / (8 * PT * 1.4))), lh: 1.4 }); break
      case 'page': fitText(c, r, two(n), { bold: true, max: 10, align: n % 2 ? 'right' : 'left' }); break
    }
  }
  return { n, kind: 'intro', title: regionTitle(gr.title, gr.zone), els: c.els, items: gr.items.slice(0, 2).map((x) => x.id), org: true }
}
