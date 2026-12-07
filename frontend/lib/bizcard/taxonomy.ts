/**
 * Нэрийн хуудасны загварын ангилал — Vistaprint-ийн шүүлтүүрийн бүтцээр (салбар, хэв маяг, өнгө, онцлог),
 * дээр нь Монголд хэрэгтэй «Үндэсний хээ» хэв маяг нэмсэн. Өнгийг загвараас автоматаар тодорхойлно.
 */
import type { Design, DesignRow, El, Side } from './design'

export const INDUSTRIES: { id: string; name: string }[] = [
  { id: 'construction', name: 'Барилга, үл хөдлөх' },
  { id: 'food', name: 'Хоол, ресторан, кафе' },
  { id: 'beauty', name: 'Гоо сайхан, спа' },
  { id: 'health', name: 'Эрүүл мэнд, эмнэлэг' },
  { id: 'education', name: 'Боловсрол, сургалт' },
  { id: 'finance', name: 'Санхүү, даатгал' },
  { id: 'professional', name: 'Хууль, нягтлан, зөвлөх' },
  { id: 'it', name: 'Мэдээллийн технологи' },
  { id: 'retail', name: 'Худалдаа, борлуулалт' },
  { id: 'auto', name: 'Авто, тээвэр, логистик' },
  { id: 'travel', name: 'Аялал, зочид буудал' },
  { id: 'arts', name: 'Урлаг, дизайн, гэрэл зураг' },
  { id: 'entertainment', name: 'Зугаа цэнгэл, спорт' },
  { id: 'manufacturing', name: 'Үйлдвэрлэл' },
  { id: 'agriculture', name: 'Хөдөө аж ахуй, мал аж ахуй' },
  { id: 'home', name: 'Гэр ахуйн үйлчилгээ, засвар' },
  { id: 'pets', name: 'Тэжээвэр амьтан' },
  { id: 'public', name: 'Төр, ТББ, улс төр' },
  { id: 'security', name: 'Хамгаалалт, аюулгүй байдал' },
  { id: 'religion', name: 'Шашин' },
]

export const STYLES: { id: string; name: string }[] = [
  { id: 'modern', name: 'Орчин үеийн, энгийн' },
  { id: 'minimal', name: 'Минимал' },
  { id: 'elegant', name: 'Тансаг' },
  { id: 'conservative', name: 'Албан ёсны' },
  { id: 'bold', name: 'Тод, өнгөлөг' },
  { id: 'mongol', name: 'Үндэсний хээ угалз' },
  { id: 'nature', name: 'Байгаль' },
  { id: 'floral', name: 'Цэцэг, ургамал' },
  { id: 'pattern', name: 'Хээ, бүтэц' },
  { id: 'fun', name: 'Хөгжилтэй' },
  { id: 'retro', name: 'Ретро' },
  { id: 'holiday', name: 'Баяр ёслол' },
]

export const COLORS: { id: string; name: string; hex: string }[] = [
  { id: 'blue', name: 'Цэнхэр', hex: '#2563eb' },
  { id: 'green', name: 'Ногоон', hex: '#16a34a' },
  { id: 'yellow', name: 'Шар', hex: '#facc15' },
  { id: 'orange', name: 'Улбар шар', hex: '#f97316' },
  { id: 'red', name: 'Улаан', hex: '#dc2626' },
  { id: 'pink', name: 'Ягаан', hex: '#ec4899' },
  { id: 'purple', name: 'Нил ягаан', hex: '#7c3aed' },
  { id: 'brown', name: 'Бор', hex: '#92400e' },
  { id: 'gold', name: 'Алтлаг', hex: '#c9a227' },
  { id: 'cream', name: 'Цөцгий', hex: '#f3ead7' },
  { id: 'gray', name: 'Саарал', hex: '#9ca3af' },
  { id: 'white', name: 'Цагаан', hex: '#ffffff' },
  { id: 'black', name: 'Хар', hex: '#111827' },
]

export const FEATURES: { id: string; name: string; test: (d: Design) => boolean }[] = [
  { id: 'logo', name: 'Логоны байртай', test: (d) => all(d).some((e) => e.kind === 'logo') },
  { id: 'qr', name: 'QR кодтой', test: (d) => all(d).some((e) => e.kind === 'qr') },
  { id: 'double', name: '2 талт', test: (d) => !!d.back && d.back.els.length > 0 },
  { id: 'photo', name: 'Зурагтай дэвсгэр', test: (d) => !!(d.front.bg || d.back?.bg) },
  { id: 'loyalty', name: 'Урамшууллын карт', test: (d) => all(d).some((e) => e.kind === 'stamps') },
]
const all = (d: Design): El[] => [...d.front.els, ...(d.back?.els || [])]

export const industryName = (id?: string | null) => INDUSTRIES.find((x) => x.id === id)?.name || ''
export const styleName = (id?: string | null) => STYLES.find((x) => x.id === id)?.name || ''
export const colorName = (id: string) => COLORS.find((x) => x.id === id)?.name || id

/* ---------------- Өнгө таних ---------------- */
function hsl(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '')
  if (!m) return null
  const n = parseInt(m[1], 16)
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b)
  const l = (max + min) / 2
  const d = max - min
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1))
  let h = 0
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { h: (h * 60 + 360) % 360, s, l }
}

/** Hex өнгийг 13 нэрлэсэн өнгөний аль нэгэнд оноох */
export function classify(hex: string): string | null {
  const c = hsl(hex)
  if (!c) return null
  const { h, s, l } = c
  if (l > 0.82 && l < 0.97 && s > 0.2 && h >= 25 && h <= 60) return 'cream'
  if (l > 0.93) return 'white'
  // бараан бүдэг өнгө (#1f2937 г.м. текстийн хар) — хар гэж тооцно; тод хөх (#0a1f44) цэнхэр хэвээр
  if (l < 0.13 || (l < 0.24 && s < 0.5)) return 'black'
  if (s < 0.14) return l > 0.82 ? 'white' : l < 0.25 ? 'black' : 'gray'
  if (h >= 20 && h < 50 && l < 0.42) return 'brown'
  if (h >= 40 && h < 55 && s < 0.75 && l < 0.6) return 'gold'
  if (h < 12 || h >= 345) return 'red'
  if (h < 40) return 'orange'
  if (h < 65) return 'yellow'
  if (h < 165) return 'green'
  if (h < 250) return 'blue'
  if (h < 290) return 'purple'
  return 'pink'
}

/** Талын өнгөний жин: дэвсгэр (талбайгаар), дөрвөлжин, текст. bgPalette — дэвсгэр зургийн өнгөнүүд (жинтэй) */
function sideWeights(s: Side, bgPalette: { hex: string; w: number }[] | null, acc: Map<string, number>, k = 1) {
  const add = (hex: string, w: number) => {
    const id = classify(hex)
    if (id) acc.set(id, (acc.get(id) || 0) + w * k)
  }
  const area = 96 * 61
  if (s.bg && bgPalette?.length) for (const p of bgPalette) add(p.hex, p.w * area)
  else add(s.bgColor || '#ffffff', area)
  for (const e of s.els) {
    if (e.kind === 'rect') add(e.color, Math.max(0, Math.min(e.w, 96)) * Math.max(0, Math.min(e.h, 61)) * 1.2)
    else if (e.kind === 'line') add(e.color, e.w * Math.max(e.h, 0.5) * 3)
    else if (e.kind === 'stamps') add(e.color, e.w * e.h * 0.3)
    else if (e.kind === 'text') add(e.color, e.w * e.size * 0.35 * (e.weight >= 600 ? 1.6 : 1))
  }
  // векторын чимэглэл: ойролцоогоор картын 1/4-ийг үндсэн, 1/10-ийг хоёрдогч өнгө эзэлнэ гэж тооцно
  for (const d of s.deco || []) { add(d.c1, area * 0.25 * (d.op ?? 1)); add(d.c2, area * 0.1 * (d.op ?? 1)) }
}

/** Загварын гол өнгө (2–3) — нүүр талыг илүү жинтэй тооцно */
export function designColors(d: Design, palettes: { front?: { hex: string; w: number }[] | null; back?: { hex: string; w: number }[] | null } = {}): string[] {
  const acc = new Map<string, number>()
  sideWeights(d.front, palettes.front || null, acc, 1)
  if (d.back) sideWeights(d.back, palettes.back || null, acc, 0.5)
  const total = [...acc.values()].reduce((a, b) => a + b, 0) || 1
  return [...acc.entries()]
    .filter(([, w]) => w / total > 0.04)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([id]) => id)
}

/** Vistaprint-ийн нэрлэх загвар: «Цэнхэр, цагаан — Барилга, үл хөдлөх» */
export function autoName(colors: string[], industry?: string | null, style?: string | null) {
  const c = colors.slice(0, 2).map(colorName)
  const head = c.length ? c.map((x, i) => (i === 0 ? x : x.toLowerCase())).join(', ') : 'Загвар'
  const tail = industryName(industry) || styleName(style)
  return tail ? `${head} — ${tail}` : head
}

/* ---------------- Шүүлт ---------------- */
export type Filters = { q: string; industry: string; style: string; colors: string[]; features: string[]; sort: 'popular' | 'new' }
export const EMPTY_FILTERS: Filters = { q: '', industry: '', style: '', colors: [], features: [], sort: 'popular' }

export type Row = DesignRow & { industry?: string | null; style?: string | null; colors?: string[]; created_at?: string; /** картын төрөл (./kinds), анхдагч — нэрийн хуудас */ kind?: string }

/** Өнгө хадгалагдаагүй (эхлэлийн загвар г.м.) бол загвараас бодно */
export const rowColors = (r: Row) => (r.colors?.length ? r.colors : designColors(r.design))

export function applyFilters(rows: Row[], f: Filters): Row[] {
  const q = f.q.trim().toLowerCase()
  const out = rows.filter((r) => {
    if (f.industry && r.industry !== f.industry) return false
    if (f.style && r.style !== f.style) return false
    if (f.colors.length && !f.colors.some((c) => rowColors(r).includes(c))) return false
    for (const id of f.features) if (!FEATURES.find((x) => x.id === id)?.test(r.design)) return false
    if (q) {
      const hay = [r.name, r.code, r.category, industryName(r.industry), styleName(r.style), ...rowColors(r).map(colorName), ...(r.tags || [])].join(' ').toLowerCase()
      if (!q.split(/\s+/).every((w) => hay.includes(w))) return false
    }
    return true
  })
  if (f.sort === 'new') out.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
  else out.sort((a, b) => a.sort_order - b.sort_order)
  return out
}

/** Шүүлтүүр бүрийн тоо (тухайн шүүлтүүрээс бусдыг хэрэглээд) */
export function facetCounts(rows: Row[], f: Filters) {
  const count = (key: keyof Filters, val: string) => applyFilters(rows, { ...f, [key]: Array.isArray(f[key]) ? [val] : val } as Filters).length
  return {
    industry: Object.fromEntries(INDUSTRIES.map((x) => [x.id, count('industry', x.id)])),
    style: Object.fromEntries(STYLES.map((x) => [x.id, count('style', x.id)])),
    colors: Object.fromEntries(COLORS.map((x) => [x.id, applyFilters(rows, { ...f, colors: [x.id] }).length])),
    features: Object.fromEntries(FEATURES.map((x) => [x.id, applyFilters(rows, { ...f, features: [...new Set([...f.features, x.id])] }).length])),
  }
}
