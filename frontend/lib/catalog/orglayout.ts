/**
 * Батлагдсан загварын PDF хуудаснаас бичвэрийн мөр, зургийн байрлалыг уншиж (pdfjs),
 * бүтээгдэхүүн болон аймаг/дүүргийн жишээ нүүрийн талбаруудыг автоматаар тэмдэглэнэ.
 * Бүх байрлал хуудасны хувиар (0–1), дээд зүүн булангаас.
 */
import type { OrgTemplate, TplField, TplRect } from './types'

export interface LLine { text: string; x: number; y: number; w: number; h: number; size: number }
export interface LImg { x: number; y: number; w: number; h: number }
export interface PageLayout { lines: LLine[]; imgs: LImg[] }

/* eslint-disable @typescript-eslint/no-explicit-any */
/** pdfjs хуудаснаас мөр, зураг. ops — pdfjs.OPS */
export async function extractLayout(page: any, ops: any): Promise<PageLayout> {
  const vp = page.getViewport({ scale: 1 })
  const W = vp.width, H = vp.height
  // ── бичвэр: нэг мөрөнд ойр байгаа хэсгүүдийг нийлүүлнэ
  const tc = await page.getTextContent()
  const raw = (tc.items as any[]).filter((it) => 'str' in it && it.str.trim()).map((it) => {
    const size = Math.hypot(it.transform[2], it.transform[3]) || it.height || 8
    const x = it.transform[4], base = it.transform[5]
    return { text: it.str as string, x0: x, x1: x + (it.width || 0), top: H - base - size * 0.8, bot: H - base + size * 0.2, size }
  }).sort((a, b) => a.top - b.top || a.x0 - b.x0)
  const merged: typeof raw = []
  for (const it of raw) {
    const m = merged.find((l) => Math.abs(l.top - it.top) < Math.max(2, it.size * 0.35) && it.x0 - l.x1 < Math.max(8, Math.min(it.size, l.size) * 3) && it.x0 >= l.x0 - 1 && Math.abs(it.size - l.size) < Math.max(it.size, l.size) * 0.3)
    if (m) { m.text += (it.x0 - m.x1 > it.size * 0.15 ? ' ' : '') + it.text; m.x1 = Math.max(m.x1, it.x1); m.bot = Math.max(m.bot, it.bot); m.top = Math.min(m.top, it.top); m.size = Math.max(m.size, it.size) }
    else merged.push({ ...it })
  }
  const lines = merged.map((l) => ({ text: l.text.replace(/\s+/g, ' ').trim(), x: l.x0 / W, y: l.top / H, w: (l.x1 - l.x0) / W, h: (l.bot - l.top) / H, size: l.size }))
  // ── зураг: хувиргалтын матрицыг дагаж нэгж дөрвөлжинг хуудсанд буулгана
  const imgs: LImg[] = []
  try {
    const ol = await page.getOperatorList()
    let ctm = [1, 0, 0, 1, 0, 0]
    const stack: number[][] = []
    const mul = (m: number[], n: number[]) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]]
    const IMG = new Set([ops.paintImageXObject, ops.paintInlineImageXObject, ops.paintImageXObjectRepeat, ops.paintJpegXObject].filter((x) => x != null))
    for (let i = 0; i < ol.fnArray.length; i++) {
      const fn = ol.fnArray[i], a = ol.argsArray[i]
      if (fn === ops.save) stack.push(ctm)
      else if (fn === ops.restore) ctm = stack.pop() || [1, 0, 0, 1, 0, 0]
      else if (fn === ops.transform) ctm = mul(ctm, a)
      else if (fn === ops.paintFormXObjectBegin && Array.isArray(a?.[0]) && a[0].length === 6) { stack.push(ctm); ctm = mul(ctm, a[0]) }
      else if (fn === ops.paintFormXObjectEnd) ctm = stack.pop() || ctm
      else if (IMG.has(fn)) {
        const pts = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([u, v]) => [ctm[0] * u + ctm[2] * v + ctm[4], ctm[1] * u + ctm[3] * v + ctm[5]])
        const xs = pts.map((p) => p[0]), ys = pts.map((p) => H - p[1])
        const x0 = Math.max(0, Math.min(...xs)), x1 = Math.min(W, Math.max(...xs)), y0 = Math.max(0, Math.min(...ys)), y1 = Math.min(H, Math.max(...ys))
        if (x1 - x0 > W * 0.05 && y1 - y0 > H * 0.04) imgs.push({ x: x0 / W, y: y0 / H, w: (x1 - x0) / W, h: (y1 - y0) / H })
      }
    }
  } catch { /* зураггүй */ }
  return { lines, imgs }
}
/* eslint-enable @typescript-eslint/no-explicit-any */

const r4 = (v: number) => Math.round(v * 10000) / 10000
const box = (rs: { x: number; y: number; w: number; h: number }[], pad = 0.004): TplRect | null => {
  if (!rs.length) return null
  const x0 = Math.min(...rs.map((r) => r.x)) - pad, y0 = Math.min(...rs.map((r) => r.y)) - pad
  const x1 = Math.max(...rs.map((r) => r.x + r.w)) + pad, y1 = Math.max(...rs.map((r) => r.y + r.h)) + pad
  return { x: r4(Math.max(0, x0)), y: r4(Math.max(0, y0)), w: r4(Math.min(1, x1) - Math.max(0, x0)), h: r4(Math.min(1, y1) - Math.max(0, y0)) }
}
const CODE = /^\d{2}-\d{3}$/
const lc = (s: string) => s.toLowerCase()

/** Бүтээгдэхүүний жишээ нүүр: зураг бүр = нэг бараа; 1-р барааны талбарууд, нүүрийн гарчиг, дугаар */
export function autoProductTpl(L: PageLayout): Omit<OrgTemplate, 'page'> | null {
  const imgs = L.imgs.filter((i) => i.w > 0.15 && i.h > 0.1).sort((a, b) => (Math.abs(a.y - b.y) < 0.02 ? a.x - b.x : a.y - b.y))
  if (imgs.length < 2) return null
  // давхардсан (ижил байрлалтай) зургийг хасна
  const uniq = imgs.filter((a, i) => !imgs.slice(0, i).some((b) => Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01))
  const rows = [...new Set(uniq.map((i) => r4(i.y)))]
  const content = L.lines.filter((l) => l.y > 0.08 && l.y < 0.965)
  const bottomOf = (img: LImg) => {
    const next = uniq.filter((o) => o.y > img.y + img.h - 0.01).map((o) => o.y)
    const lim = next.length ? Math.min(...next) - 0.008 : 0.965
    const below = content.filter((l) => l.y >= img.y + img.h - 0.01 && l.y < lim && l.x >= img.x - 0.01 && l.x < img.x + img.w)
    return Math.min(lim, below.length ? Math.max(...below.map((l) => l.y + l.h)) + 0.008 : img.y + img.h + 0.1)
  }
  const cards: TplRect[] = uniq.map((i) => ({ x: r4(i.x), y: r4(i.y), w: r4(i.w), h: r4(bottomOf(i) - i.y) }))
  const c0 = cards[0], i0 = uniq[0]
  const inC0 = (l: LLine) => l.x >= c0.x - 0.01 && l.x < c0.x + c0.w - 0.005 && l.y >= c0.y - 0.005 && l.y + l.h <= c0.y + c0.h + 0.01
  const mine = L.lines.filter(inC0)
  const fields: TplField[] = [{ role: 'image', ...box([i0], 0)! }]
  const add = (role: string, r: TplRect | null) => { if (r) fields.push({ role, ...r }) }
  const below = mine.filter((l) => l.y >= i0.y + i0.h - 0.005).sort((a, b) => a.y - b.y)
  const code = mine.find((l) => CODE.test(l.text.trim()))
  if (code) add('code', box([{ x: code.x, y: code.y, w: Math.max(code.w, 0.06), h: code.h }], 0.006))
  const name = below[0]
  const W = (l: LLine) => ({ ...l, x: c0.x, w: c0.w * 0.98 })
  if (name) add('name', box([W(name)], 0.003))
  const maker = below.find((l) => l !== name && /·/.test(l.text))
  if (maker) add('maker', box([W(maker)], 0.002))
  const specs = below.filter((l) => /^(материал|хэмжээ|найрлага|жин|өнгө|багц|хугацаа)/i.test(l.text))
  if (specs.length) add('specs', box(specs.map(W), 0.002))
  const price = below.find((l) => /^үнэ|₮/i.test(l.text))
  const qr = mine.find((l) => /^qr$/i.test(l.text.trim()))
  if (price) add('price', box([{ ...price, x: c0.x, w: (qr ? qr.x - 0.02 : c0.x + c0.w * 0.7) - c0.x }], 0.003))
  if (qr) { const s = Math.min(0.075, c0.w * 0.2); add('qr', { x: r4(qr.x + qr.w / 2 - s / 2), y: r4(qr.y + qr.h / 2 - s * 0.707 / 2), w: r4(s), h: r4(s * 0.707) }) }
  const phone = below.find((l) => l !== price && /(утас|ххүг|холбоо)/i.test(l.text))
  if (phone) add('phone', box([{ ...phone, w: Math.min(phone.w, c0.w * 0.7) }], 0.003))
  const desc = below.filter((l) => ![name, maker, price, phone, qr, ...specs].includes(l) && !CODE.test(l.text.trim()))
  if (desc.length) add('desc', box(desc.map(W), 0.002))
  // нүүрийн гарчиг (дээд хэсэг) ба дугаар (доод)
  const head = L.lines.filter((l) => l.y < Math.min(...rows) - 0.01 && l.y < 0.09 && !/каталог/i.test(l.text)).sort((a, b) => b.size - a.size)[0]
  if (head) add('region', box([{ ...head, w: Math.max(head.w, 0.35) }], 0.004))
  const num = L.lines.find((l) => l.y > 0.965 && /^\d{1,3}$/.test(l.text.trim()))
    || L.lines.find((l) => l.y > 0.965 && /^\d{1,3}\s/.test(l.text.trim()))
  if (num) { const ww = num.w * (num.text.trim().split(' ')[0].length / Math.max(1, num.text.trim().length)); add('page', box([{ ...num, w: Math.max(ww, 0.025) }], 0.004)) }
  return { whiteout: true, cards, fields }
}

/** Аймаг/дүүргийн жишээ нүүр */
export function autoIntroTpl(L: PageLayout): Omit<OrgTemplate, 'page'> | null {
  const ls = [...L.lines].sort((a, b) => a.y - b.y)
  const fields: TplField[] = []
  const add = (role: string, r: TplRect | null) => { if (r) fields.push({ role, ...r }) }
  const big = [...L.imgs].sort((a, b) => b.w * b.h - a.w * a.h)
  if (big[0]) add('r_img1', box([big[0]], 0))
  const kicker = ls.find((l) => l.y < 0.1 && /·/.test(l.text))
  if (kicker) add('r_kicker', box([{ ...kicker, w: Math.max(kicker.w, 0.3) }], 0.004))
  const maxSize = Math.max(...ls.filter((l) => l.y < 0.3 && l.x < 0.45).map((l) => l.size), 0)
  const title = ls.filter((l) => l.y < 0.3 && l.x < 0.45 && l.size >= maxSize * 0.8 && !/^\d+$/.test(l.text.trim()) && !/үйлдвэрлэгч/i.test(l.text))
  if (title.length) add('r_title', box(title.map((l) => ({ ...l, w: Math.max(l.w, 0.4) })), 0.004))
  const office = ls.filter((l) => l.y < 0.3 && /(ххүг|ххүх|энэ хэсэгт|салбар:|утас|хаяг)/i.test(l.text))
  if (office.length) add('r_office', box(office, 0.003))
  const cnt = ls.find((l) => l.y < 0.35 && /үйлдвэрлэгч/i.test(l.text))
  if (cnt) add('r_count', box(ls.filter((l) => Math.abs(l.y - cnt.y) < 0.03 && l.x > cnt.x - 0.12 && l.x < cnt.x + 0.25 && !title.includes(l)), 0.003))
  const featI = ls.findIndex((l) => /онцлох/i.test(l.text))
  if (featI >= 0) {
    const f = ls[featI]
    const grp = ls.filter((l) => l.y >= f.y - 0.002 && l.y < f.y + 0.13 && l.x >= f.x - 0.02 && l.x < f.x + 0.35)
    add('r_feat', box(grp, 0.006))
  }
  const mkI = ls.findIndex((l) => /үйлдвэрлэгчид$/i.test(l.text.trim()))
  if (mkI >= 0) {
    const hd = ls[mkI]
    add('r_head', box([{ ...hd, w: Math.max(hd.w, 0.4) }], 0.003))
    const rest = ls.filter((l) => l.y > hd.y + hd.h + 0.005 && l.y < 0.965)
    if (rest.length) add('r_makers', box([...rest, { x: Math.min(hd.x, ...rest.map((l) => l.x)), y: rest[0].y, w: 0.88, h: 0.001 }], 0.004))
  }
  const num = ls.find((l) => l.y > 0.965 && /\d{1,3}$/.test(l.text.trim()) && !lc(l.text).includes('2024'))
  if (num) { const s = 0.03; add('page', { x: r4(num.x + num.w - s), y: r4(num.y - 0.003), w: r4(s + 0.004), h: r4(num.h + 0.006) }) }
  return fields.length >= 3 ? { whiteout: true, cards: [], fields } : null
}
