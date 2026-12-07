/**
 * Нэрийн хуудасны засагддаг загвар — өгөгдлийн бүтэц, хэмжээ, загварын бэлдэц, шалгалт.
 * Хөтөч хамааралгүй (тест хийгдэнэ). Дүрслэл: ./render.ts, хэвлэлийн PDF: ./pdf.ts
 *
 * Хэмжээ (сайтын албан жагсаалт: 90×55 мм): бүх байрлал мм-ээр, тайралтын шугамын зүүн дээд булангаас.
 * Хэвлэлд 3 мм нэмэлт (bleed) — дэвсгэр тайралтаас гадагш дүүргэнэ; текст, лого аюулгүй бүсэд (4 мм).
 */

import type { Deco } from './deco'

export const TRIM = { w: 90, h: 55 }
export const BLEED = 3
export const SAFE = 4
export const PRINT_DPI = 600
export const MIN_DPI = 200 // үүнээс доош бол «бүдэг хэвлэгдэнэ» гэж анхааруулна
export const PT = 0.3528 // 1pt = 0.3528 мм

export type SocialKey = 'facebook' | 'instagram' | 'tiktok' | 'telegram' | 'linkedin' | 'youtube' | 'whatsapp' | 'wechat'
export type FieldKey = 'name' | 'title' | 'company' | 'slogan' | 'phone' | 'phone2' | 'email' | 'web' | 'address' | 'extra' | SocialKey
export type IconName = 'phone' | 'mail' | 'web' | 'pin' | SocialKey
export type Align = 'left' | 'center' | 'right'

export type TextEl = {
  id: string
  kind: 'text'
  key: FieldKey | 'custom'
  text?: string // key='custom' үед тогтмол бичвэр
  x: number
  y: number
  w: number
  size: number // pt
  font: string
  weight: number
  color: string
  align: Align
  upper?: boolean
  icon?: IconName | null
  spacing?: number // үсэг хоорондын зай (em)
  lh?: number // мөр хоорондын харьцаа
}
export type LogoEl = { id: string; kind: 'logo'; x: number; y: number; w: number; h: number; align?: Align }
export type QrEl = { id: string; kind: 'qr'; x: number; y: number; w: number; color?: string; bg?: string }
export type RectEl = { id: string; kind: 'rect'; x: number; y: number; w: number; h: number; color: string; radius?: number }
export type LineEl = { id: string; kind: 'line'; x: number; y: number; w: number; h: number; color: string }
export type ImageEl = { id: string; kind: 'image'; src: string; x: number; y: number; w: number; h: number }
/** Тамганы карт (loyalty) — ар талд N дугуй */
export type StampsEl = { id: string; kind: 'stamps'; x: number; y: number; w: number; h: number; count: number; color: string }
/** spot — цэгэн лак (spot UV) түрхэх элемент; хэвлэлийн PDF-д тусдаа маск хуудас гарна */
export type El = (TextEl | LogoEl | QrEl | RectEl | LineEl | ImageEl | StampsEl) & { spot?: boolean }

export type Side = { bg: string | null; bgColor: string; els: El[]; /** векторын чимэглэл (./deco) — дэвсгэрийн дээр, элементүүдийн доор */ deco?: Deco[] }
export type Design = { front: Side; back: Side | null }

export type CardData = Partial<Record<FieldKey, string>> & { qr?: string; logo?: string }

export type DesignRow = {
  id: string
  code: string
  name: string
  category: string
  tags: string[]
  design: Design
  thumb_url: string | null
  legacy_code: string | null
  is_active: boolean
  sort_order: number
}

export const FIELDS: { key: FieldKey; label: string; ph: string; icon?: IconName; req?: boolean; type?: string }[] = [
  { key: 'name', label: 'Овог нэр', ph: 'Б. Бат-Эрдэнэ', req: true },
  { key: 'title', label: 'Албан тушаал', ph: 'Гүйцэтгэх захирал' },
  { key: 'company', label: 'Байгууллага', ph: 'Компанийн нэр' },
  { key: 'slogan', label: 'Уриа, үйл ажиллагаа', ph: 'Хэвлэл, дизайн' },
  { key: 'phone', label: 'Утас', ph: '9911-2233', icon: 'phone', req: true, type: 'tel' },
  { key: 'phone2', label: 'Утас 2', ph: '7200-0444', icon: 'phone', type: 'tel' },
  { key: 'email', label: 'Имэйл', ph: 'name@company.mn', icon: 'mail', type: 'email' },
  { key: 'web', label: 'Вэб сайт', ph: 'www.company.mn', icon: 'web' },
  { key: 'address', label: 'Хаяг', ph: 'Чингэлтэй дүүрэг, 6-р хороо, …', icon: 'pin' },
  { key: 'extra', label: 'Нэмэлт мөр', ph: 'Нэмэлт мэдээлэл' },
]
/** Сошиал хаягууд — хэрэглэгч хүссэнээ нэмнэ (хуучин засварлагчаас) */
export const SOCIALS: { key: SocialKey; label: string; ph: string; abbr: string; url: string }[] = [
  { key: 'facebook', label: 'Facebook', ph: 'bizprintpro', abbr: 'f', url: 'https://facebook.com/' },
  { key: 'instagram', label: 'Instagram', ph: '@bizprint', abbr: 'IG', url: 'https://instagram.com/' },
  { key: 'tiktok', label: 'TikTok', ph: '@bizprintmn', abbr: 'TT', url: 'https://tiktok.com/@' },
  { key: 'telegram', label: 'Telegram', ph: '@bizprint', abbr: 'TG', url: 'https://t.me/' },
  { key: 'linkedin', label: 'LinkedIn', ph: 'bat-erdene', abbr: 'in', url: 'https://linkedin.com/in/' },
  { key: 'youtube', label: 'YouTube', ph: '@bizprint', abbr: 'YT', url: 'https://youtube.com/@' },
  { key: 'whatsapp', label: 'WhatsApp', ph: '+976 9911 2233', abbr: 'WA', url: 'https://wa.me/' },
  { key: 'wechat', label: 'WeChat', ph: 'wechat ID', abbr: 'WC', url: '' },
]
for (const x of SOCIALS) FIELDS.push({ key: x.key, label: x.label, ph: x.ph, icon: x.key })
export const isSocial = (k: string): k is SocialKey => SOCIALS.some((x) => x.key === k)

/* ---------------- QR кодын агуулга ---------------- */
export type QrMode = 'link' | 'vcard' | 'digital' | 'loyalty'
const esc = (v: string) => v.replace(/([,;\\])/g, '\\$1').replace(/\n/g, ' ')
/** Утсандаа шууд хадгалах контакт (vCard 3.0) — утасны камераар уншуулахад «Хадгалах» гарна */
export function vcard(d: CardData) {
  const L = ['BEGIN:VCARD', 'VERSION:3.0']
  if (d.name) {
    const parts = d.name.trim().split(/\s+/)
    // «Б. Өлзийбаяр» → овог (эцгийн нэр) = Б., нэр = Өлзийбаяр
    L.push(`N:${esc(parts.length > 1 ? parts[0] : '')};${esc(parts.slice(1).join(' ') || parts[0])};;;`, `FN:${esc(d.name)}`)
  }
  if (d.company) L.push(`ORG:${esc(d.company)}`)
  if (d.title) L.push(`TITLE:${esc(d.title)}`)
  if (d.phone) L.push(`TEL;TYPE=CELL:${d.phone.replace(/[^\d+]/g, '')}`)
  if (d.phone2) L.push(`TEL;TYPE=WORK:${d.phone2.replace(/[^\d+]/g, '')}`)
  if (d.email) L.push(`EMAIL:${d.email.trim()}`)
  if (d.web) L.push(`URL:${/^https?:/.test(d.web) ? d.web : 'https://' + d.web.trim()}`)
  if (d.address) L.push(`ADR;TYPE=WORK:;;${esc(d.address)};;;;`)
  for (const x of SOCIALS) {
    const v = d[x.key]?.trim()
    if (v && x.url) L.push(`URL;TYPE=${x.key}:${/^https?:/.test(v) ? v : x.url + v.replace(/^@/, '')}`)
  }
  L.push('END:VCARD')
  return L.join('\n')
}
export const fieldLabel = (k: string) => FIELDS.find((f) => f.key === k)?.label || 'Текст'

/** Монгол кирилл (Ө, Ү) бүрэн дэмждэг Google фонтууд */
export const FONTS: { name: string; weights: number[] }[] = [
  { name: 'Montserrat', weights: [400, 500, 600, 700] },
  { name: 'Roboto', weights: [400, 500, 700] },
  { name: 'Inter', weights: [400, 500, 600, 700] },
  { name: 'Open Sans', weights: [400, 600, 700] },
  { name: 'Oswald', weights: [400, 500, 600, 700] },
  { name: 'Comfortaa', weights: [400, 600, 700] },
  { name: 'Playfair Display', weights: [400, 600, 700] },
  { name: 'Lora', weights: [400, 600, 700] },
]
export const FONT_CSS =
  'https://fonts.googleapis.com/css2?' +
  FONTS.map((f) => `family=${f.name.replace(/ /g, '+')}:wght@${f.weights.join(';')}`).join('&') +
  '&display=swap'

export const SAMPLE: CardData = {
  name: 'Овог Нэр',
  title: 'Албан тушаал',
  company: 'Компанийн нэр',
  slogan: 'Таны бизнесийн уриа',
  phone: '9911-2233',
  email: 'name@company.mn',
  web: 'www.company.mn',
  address: 'Чингэлтэй дүүрэг, 6-р хороо',
  qr: 'https://bizprint.mn',
}

let seq = 0
export const uid = (p = 'e') => `${p}${Date.now().toString(36)}${(seq++).toString(36)}`
export const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x))

/** Элементийн утга (хоосон бол элемент хэвлэгдэхгүй) */
export function valueOf(el: El, data: CardData): string {
  if (el.kind !== 'text') return ''
  const v = el.key === 'custom' ? el.text || '' : data[el.key] || ''
  return el.upper ? v.toLocaleUpperCase('mn') : v
}

/* ---------------- Загварын бэлдэц (layout) ----------------
 * Админ дэвсгэр оруулаад эндээс сонгож эхэлнэ; хэрэглэгч «Өөрийн дэвсгэр»-т мөн ашиглана.
 */
type Tone = { ink: string; accent: string; muted: string; font: string }
const t = (o: Omit<TextEl, 'id' | 'kind' | 'font' | 'weight' | 'color' | 'align'> & Partial<TextEl>, tone: Tone): TextEl => ({
  id: uid(),
  kind: 'text',
  font: tone.font,
  weight: 400,
  color: tone.ink,
  align: 'left',
  ...o,
})

const contacts = (x: number, y: number, w: number, tone: Tone, align: Align = 'left', size = 7.5, gap = 4.2): El[] =>
  (['phone', 'email', 'web', 'address'] as FieldKey[]).map((key, i) =>
    t({ key, x, y: y + i * gap, w, size, icon: FIELDS.find((f) => f.key === key)?.icon || null, align, color: tone.ink }, tone),
  )

export type Preset = { id: string; name: string; front: (tone: Tone) => El[]; back: (tone: Tone) => El[] }

export const PRESETS: Preset[] = [
  {
    id: 'left',
    name: 'Зүүн талд, QR баруун доор',
    front: (k) => [
      { id: uid(), kind: 'logo', x: 6, y: 5, w: 22, h: 9, align: 'left' },
      t({ key: 'name', x: 6, y: 17, w: 52, size: 13, weight: 600, upper: true, spacing: 0.04 }, k),
      t({ key: 'title', x: 6, y: 23.5, w: 52, size: 8.5, color: k.accent }, k),
      { id: uid(), kind: 'line', x: 6, y: 28.5, w: 14, h: 0.5, color: k.accent },
      ...contacts(6, 31.5, 52, k),
      { id: uid(), kind: 'qr', x: 66, y: 32, w: 18, color: '#000000', bg: '#ffffff' },
    ],
    back: (k) => [
      { id: uid(), kind: 'logo', x: 25, y: 14, w: 40, h: 18, align: 'center' },
      t({ key: 'company', x: 6, y: 35, w: 78, size: 10, weight: 600, align: 'center' }, k),
      t({ key: 'slogan', x: 6, y: 41, w: 78, size: 7.5, align: 'center', color: k.muted }, k),
    ],
  },
  {
    id: 'center',
    name: 'Голлуулсан',
    front: (k) => [
      { id: uid(), kind: 'logo', x: 35, y: 5, w: 20, h: 9, align: 'center' },
      t({ key: 'name', x: 6, y: 17, w: 78, size: 13, weight: 700, align: 'center' }, k),
      t({ key: 'title', x: 6, y: 23.5, w: 78, size: 8.5, align: 'center', color: k.accent }, k),
      t({ key: 'phone', x: 6, y: 31, w: 78, size: 7.5, align: 'center', icon: 'phone' }, k),
      t({ key: 'email', x: 6, y: 35.2, w: 78, size: 7.5, align: 'center', icon: 'mail' }, k),
      t({ key: 'web', x: 6, y: 39.4, w: 78, size: 7.5, align: 'center', icon: 'web' }, k),
      t({ key: 'address', x: 10, y: 43.6, w: 70, size: 7, align: 'center', icon: 'pin' }, k),
    ],
    back: (k) => [
      { id: uid(), kind: 'logo', x: 25, y: 12, w: 40, h: 18, align: 'center' },
      t({ key: 'company', x: 6, y: 34, w: 78, size: 10, weight: 600, align: 'center' }, k),
      t({ key: 'slogan', x: 6, y: 40, w: 78, size: 7.5, align: 'center', color: k.muted }, k),
    ],
  },
  {
    id: 'right',
    name: 'Баруун талд',
    front: (k) => [
      { id: uid(), kind: 'logo', x: 62, y: 5, w: 22, h: 9, align: 'right' },
      t({ key: 'name', x: 30, y: 17, w: 54, size: 13, weight: 600, align: 'right' }, k),
      t({ key: 'title', x: 30, y: 23.5, w: 54, size: 8.5, align: 'right', color: k.accent }, k),
      ...contacts(30, 31.5, 54, k, 'right'),
    ],
    back: (k) => [
      { id: uid(), kind: 'qr', x: 36, y: 10, w: 18, color: '#000000', bg: '#ffffff' },
      t({ key: 'company', x: 6, y: 32, w: 78, size: 10, weight: 600, align: 'center' }, k),
      t({ key: 'web', x: 6, y: 38, w: 78, size: 7.5, align: 'center', color: k.muted }, k),
    ],
  },
  {
    id: 'split',
    name: 'Нэр дээр, холбоо барих доор',
    front: (k) => [
      t({ key: 'name', x: 6, y: 7, w: 60, size: 15, weight: 700 }, k),
      t({ key: 'title', x: 6, y: 14.5, w: 60, size: 8.5, color: k.accent }, k),
      { id: uid(), kind: 'logo', x: 64, y: 5, w: 20, h: 12, align: 'right' },
      { id: uid(), kind: 'line', x: 6, y: 30, w: 78, h: 0.3, color: k.muted },
      t({ key: 'phone', x: 6, y: 33, w: 38, size: 7.5, icon: 'phone' }, k),
      t({ key: 'email', x: 46, y: 33, w: 38, size: 7.5, icon: 'mail' }, k),
      t({ key: 'web', x: 6, y: 38, w: 38, size: 7.5, icon: 'web' }, k),
      t({ key: 'address', x: 46, y: 38, w: 38, size: 7, icon: 'pin' }, k),
    ],
    back: (k) => [
      { id: uid(), kind: 'logo', x: 25, y: 13, w: 40, h: 20, align: 'center' },
      t({ key: 'slogan', x: 6, y: 38, w: 78, size: 8, align: 'center', color: k.muted }, k),
    ],
  },
  {
    id: 'minimal',
    name: 'Цэвэрхэн (лого, QR-гүй)',
    front: (k) => [
      t({ key: 'name', x: 8, y: 18, w: 74, size: 14, weight: 500, spacing: 0.02 }, k),
      t({ key: 'title', x: 8, y: 25, w: 74, size: 8.5, color: k.muted }, k),
      t({ key: 'phone', x: 8, y: 38, w: 74, size: 7.5 }, k),
      t({ key: 'email', x: 8, y: 42.2, w: 74, size: 7.5 }, k),
    ],
    back: (k) => [t({ key: 'company', x: 6, y: 25, w: 78, size: 12, weight: 600, align: 'center' }, k)],
  },
]

export const TONES: Record<'light' | 'dark', Tone> = {
  light: { ink: '#1f2937', accent: '#0b5cff', muted: '#6b7280', font: 'Montserrat' },
  dark: { ink: '#ffffff', accent: '#facc15', muted: '#cbd5e1', font: 'Montserrat' },
}

export function fromPreset(presetId: string, opts: { tone?: 'light' | 'dark'; frontBg?: string | null; backBg?: string | null; bgColor?: string; backColor?: string; font?: string; accent?: string } = {}): Design {
  const p = PRESETS.find((x) => x.id === presetId) || PRESETS[0]
  const tone = { ...TONES[opts.tone || 'light'], ...(opts.font ? { font: opts.font } : {}), ...(opts.accent ? { accent: opts.accent } : {}) }
  return {
    front: { bg: opts.frontBg ?? null, bgColor: opts.bgColor || (opts.tone === 'dark' ? '#111827' : '#ffffff'), els: p.front(tone) },
    back: { bg: opts.backBg ?? null, bgColor: opts.backColor || opts.bgColor || (opts.tone === 'dark' ? '#111827' : '#ffffff'), els: p.back(tone) },
  }
}

/** Байгаа загварын элементүүдийг өөр бэлдцээр солих (дэвсгэр, өнгө, фонт хэвээр) */
export function applyPreset(d: Design, presetId: string): Design {
  const first = d.front.els.find((e): e is TextEl => e.kind === 'text')
  const dark = isDark(d.front.bgColor)
  const n = fromPreset(presetId, { tone: dark ? 'dark' : 'light', font: first?.font, accent: d.front.els.find((e): e is TextEl => e.kind === 'text' && e.key === 'title')?.color })
  return {
    front: { ...d.front, els: n.front.els },
    back: d.back ? { ...d.back, els: n.back!.els } : n.back,
  }
}

export function isDark(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '')
  if (!m) return false
  const n = parseInt(m[1], 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  return 0.299 * r + 0.587 * g + 0.114 * b < 128
}

/** Бүх текстийн өнгө/фонтыг нэг дор солих (хэрэглэгчийн «өнгө» товч) */
export function restyle(d: Design, o: { ink?: string; accent?: string; font?: string }): Design {
  const map = (s: Side | null): Side | null =>
    s && {
      ...s,
      els: s.els.map((e) => {
        if (e.kind === 'text') {
          const accent = e.key === 'title' || e.key === 'slogan'
          return { ...e, ...(o.font ? { font: o.font } : {}), ...(accent ? (o.accent ? { color: o.accent } : {}) : o.ink ? { color: o.ink } : {}) }
        }
        if (e.kind === 'line' && o.accent) return { ...e, color: o.accent }
        return e
      }),
    }
  return { front: map(d.front)!, back: map(d.back) }
}

/* ---------------- Эхлэлийн загварууд (дэвсгэр зураггүй, өнгө + дүрс) ---------------- */
export type Starter = { code: string; name: string; category: string; industry: string; style: string; design: () => Design }
const withShapes = (d: Design, front: El[], back: El[] = []): Design => ({
  front: { ...d.front, els: [...front, ...d.front.els] },
  back: d.back ? { ...d.back, els: [...back, ...d.back.els] } : null,
})
export const STARTERS: Starter[] = [
  { code: 'ST-01', name: 'Цагаан, цэнхэр зураас', category: 'Энгийн', industry: 'professional', style: 'modern', design: () => withShapes(fromPreset('left'), [{ id: uid(), kind: 'rect', x: -3, y: 51, w: 96, h: 7, color: '#0b5cff' }], []) },
  { code: 'ST-02', name: 'Хар, алтан', category: 'Тансаг', industry: 'finance', style: 'elegant', design: () => withShapes(fromPreset('left', { tone: 'dark', accent: '#d4af37' }), [{ id: uid(), kind: 'rect', x: 84, y: -3, w: 9, h: 61, color: '#d4af37' }]) },
  { code: 'ST-03', name: 'Цэнхэр тал', category: 'Бизнес', industry: 'construction', style: 'conservative', design: () => withShapes(fromPreset('right', { accent: '#0b5cff' }), [{ id: uid(), kind: 'rect', x: -3, y: -3, w: 30, h: 61, color: '#0b5cff' }], [{ id: uid(), kind: 'rect', x: -3, y: -3, w: 96, h: 61, color: '#0b5cff' }]) },
  { code: 'ST-04', name: 'Голлуулсан, ногоон', category: 'Энгийн', industry: 'health', style: 'modern', design: () => withShapes(fromPreset('center', { accent: '#059669' }), [{ id: uid(), kind: 'rect', x: -3, y: -3, w: 96, h: 5, color: '#059669' }]) },
  { code: 'ST-05', name: 'Хар цагаан минимал', category: 'Минимал', industry: 'professional', style: 'minimal', design: () => fromPreset('minimal') },
  { code: 'ST-06', name: 'Улаан шугам', category: 'Бизнес', industry: 'retail', style: 'bold', design: () => withShapes(fromPreset('split', { accent: '#dc2626' }), [{ id: uid(), kind: 'rect', x: -3, y: -3, w: 4.5, h: 61, color: '#dc2626' }]) },
  { code: 'ST-07', name: 'Хар дэвсгэр, шар', category: 'Орчин үеийн', industry: 'it', style: 'modern', design: () => fromPreset('center', { tone: 'dark' }) },
  { code: 'ST-08', name: 'Зөөлөн бор', category: 'Тансаг', industry: 'beauty', style: 'elegant', design: () => fromPreset('left', { bgColor: '#f5efe6', accent: '#92400e', font: 'Playfair Display' }) },
  /* Векторын чимэглэлтэй загварууд (./deco) — өнгө, хээг хэрэглэгч «Чимэглэл» хэсгээс сольж болно */
  ...([
    ['ST-09', 'Монгол хээ', 'Үндэсний', 'public', 'mongol', 'split', ['#fdf6e3', '#7e1419', '#e9d8a6'], [['meander-bottom']], 'Lora'],
    ['ST-10', 'Цэнхэр долгион', 'Орчин үеийн', 'it', 'modern', 'split', ['#ffffff', '#0b5cff', '#bfdbfe'], [['wave-bottom']], 'Montserrat'],
    ['ST-11', 'Налуу булан', 'Бизнес', 'construction', 'bold', 'left', ['#ffffff', '#ea580c', '#fdba74'], [['diag-corner']], 'Montserrat'],
    ['ST-12', 'Тойргийн булан', 'Орчин үеийн', 'health', 'modern', 'right', ['#f0fdf4', '#15803d', '#86efac'], [['arc-corner', 3]], 'Inter'],
    ['ST-13', 'Хажуу тууз, бараан', 'Бизнес', 'finance', 'conservative', 'right', ['#0f172a', '#d4af37', '#334155'], [['band-left']], 'Playfair Display'],
    ['ST-14', 'Хоёр өнгө', 'Орчин үеийн', 'beauty', 'modern', 'right', ['#ffffff', '#b15a75', '#b3bfd6'], [['split']], 'Montserrat'],
    ['ST-15', 'Цагираг', 'Минимал', 'professional', 'minimal', 'left', ['#ffffff', '#305099', '#c8bab1'], [['rings']], 'Inter'],
    ['ST-16', 'Давхар хүрээ', 'Тансаг', 'arts', 'elegant', 'center', ['#14532d', '#d4af37', '#a3e635'], [['frame-double']], 'Playfair Display'],
    ['ST-17', 'Цэгэн хээ', 'Минимал', 'it', 'pattern', 'left', ['#ffffff', '#111827', '#d1d5db'], [['dots', 0, 0.5]], 'Roboto'],
    ['ST-18', 'Шөнийн градиент', 'Орчин үеийн', 'entertainment', 'bold', 'center', ['#0f172a', '#3b0764', '#0f172a'], [['grad-diag'], ['grad-glow', 0, 0.6]], 'Montserrat'],
    ['ST-19', 'Гурвалжин мозайк', 'Хээтэй', 'retail', 'pattern', 'left', ['#ffffff', '#0f766e', '#99f6e4'], [['triangles', 2]], 'Montserrat'],
    ['ST-20', 'Сум', 'Бизнес', 'auto', 'bold', 'center', ['#ffffff', '#dc2626', '#fecaca'], [['band-top'], ['band-bottom']], 'Oswald'],
    ['ST-21', 'Нарны туяа', 'Хээтэй', 'travel', 'nature', 'center', ['#fff7ed', '#f59e0b', '#fde68a'], [['rays', 0, 0.18]], 'Comfortaa'],
    ['ST-22', 'Өнгөт хүрээ', 'Тансаг', 'food', 'elegant', 'center', ['#f5efe6', '#7c2d12', '#d6b98c'], [['border-fill'], ['frame', 0, 0.6]], 'Lora'],
    ['ST-23', 'Нарийн зураас', 'Минимал', 'education', 'minimal', 'split', ['#ffffff', '#1e3a8a', '#93c5fd'], [['thin-lines', 2]], 'Inter'],
    ['ST-24', 'Зөөлөн толбо', 'Хөгжилтэй', 'pets', 'fun', 'split', ['#fdf2f8', '#f472b6', '#fbcfe8'], [['blob']], 'Comfortaa'],
  ] as [string, string, string, string, string, string, [string, string, string], [string, number?, number?][], string][]).map(([code, name, category, industry, style, preset, p, ds, font]): Starter => ({
    code, name, category, industry, style,
    design: () => {
      const dark = isDark(p[0])
      const d = fromPreset(preset, { tone: dark ? 'dark' : 'light', bgColor: p[0], accent: dark ? p[1] : p[1], font })
      const deco = (flipAll: number) => ds.map(([shape, flip = 0, op = 1]) => ({ id: uid('d'), shape, c1: p[1], c2: p[2], op, flip: ((flip ^ flipAll) & 3) as 0 | 1 | 2 | 3 }))
      return { front: { ...d.front, deco: deco(0) }, back: d.back && { ...d.back, deco: deco(3) } }
    },
  })),
]

/* ---------------- Хэвлэлийн шалгалт ---------------- */
export type Issue = { level: 'error' | 'warn'; side: 'front' | 'back' | null; text: string }

/** imgSize: url → px хэмжээ (дэвсгэр, логоны чанар шалгах). measure: текстийн бодит мөрийн тоо, өндөр (мм) */
export function checkDesign(
  d: Design,
  data: CardData,
  imgSize: (url: string) => { w: number; h: number } | null,
  measure?: (el: TextEl, value: string) => { h: number; wMax: number },
): Issue[] {
  const out: Issue[] = []
  if (!(data.name || '').trim() && hasKey(d, 'name')) out.push({ level: 'error', side: null, text: 'Овог нэрээ бичнэ үү.' })
  if (!(data.phone || '').trim() && hasKey(d, 'phone')) out.push({ level: 'error', side: null, text: 'Утасны дугаараа бичнэ үү.' })
  for (const which of ['front', 'back'] as const) {
    const s = d[which]
    if (!s) continue
    const label = which === 'front' ? 'Нүүр тал' : 'Ар тал'
    if (s.bg) {
      const sz = imgSize(s.bg)
      if (sz) {
        const dpi = Math.min(sz.w / ((TRIM.w + 2 * BLEED) / 25.4), sz.h / ((TRIM.h + 2 * BLEED) / 25.4))
        if (dpi < MIN_DPI) out.push({ level: 'warn', side: which, text: `${label}: дэвсгэр зургийн чанар бага (${Math.round(dpi)} dpi) — бүдэг хэвлэгдэж магадгүй. 1150×720 px-ээс том зураг оруулаарай.` })
      }
    }
    // давхцсан текст
    const boxes = s.els.flatMap((e) => {
      if (e.kind !== 'text') return []
      const v = valueOf(e, data)
      if (!v) return []
      const m = measure?.(e, v)
      const h = m?.h ?? e.size * PT * 1.25
      const w = m ? Math.min(e.w, m.wMax) : e.w
      const x = e.align === 'center' ? e.x + (e.w - w) / 2 : e.align === 'right' ? e.x + e.w - w : e.x
      return [{ e, x, y: e.y, w, h }]
    })
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], b = boxes[j]
        const ov = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 0.5 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0.4
        if (ov) out.push({ level: 'warn', side: which, text: `${label}: «${fieldLabel((a.e as TextEl).key)}», «${fieldLabel((b.e as TextEl).key)}» давхцаж байна.` })
      }
    for (const e of s.els) {
      if (e.kind === 'text') {
        const v = valueOf(e, data)
        if (!v) continue
        if (e.size < 6) out.push({ level: 'warn', side: which, text: `${label}: «${fieldLabel(e.key)}» хэт жижиг (${e.size}pt) — 6pt-оос багагүй байх нь уншигдахуйц.` })
        const m = measure?.(e, v)
        const h = m?.h ?? e.size * PT * 1.25
        if (outside(e.x, e.y, e.w, h)) out.push({ level: 'warn', side: which, text: `${label}: «${fieldLabel(e.key)}» ирмэгт хэт ойр — тайрах үед огтлогдож магадгүй.` })
        if (m && m.wMax > e.w + 0.5) out.push({ level: 'warn', side: which, text: `${label}: «${fieldLabel(e.key)}» багтахгүй байна — үсгийг жижигрүүлэх эсвэл товчлоорой.` })
      } else if (e.kind === 'logo' && data.logo) {
        if (outside(e.x, e.y, e.w, e.h)) out.push({ level: 'warn', side: which, text: `${label}: лого ирмэгт хэт ойр.` })
        const sz = imgSize(data.logo)
        if (sz && Math.max(sz.w / (e.w / 25.4), sz.h / (e.h / 25.4)) < MIN_DPI)
          out.push({ level: 'warn', side: which, text: `${label}: логоны зураг жижиг — бүдэг гарч болно. Илүү том PNG эсвэл SVG/PDF файлыг тусад нь илгээгээрэй.` })
      } else if (e.kind === 'qr' && data.qr) {
        if (e.w < 14) out.push({ level: 'warn', side: which, text: `${label}: QR код жижиг (${e.w} мм) — 15 мм-ээс багагүй бол утсаар уншихад найдвартай.` })
        if (outside(e.x, e.y, e.w, e.w)) out.push({ level: 'warn', side: which, text: `${label}: QR код ирмэгт хэт ойр.` })
      }
    }
  }
  return out
}
const hasKey = (d: Design, k: FieldKey) => [d.front, d.back].some((s) => s?.els.some((e) => e.kind === 'text' && e.key === k))
const outside = (x: number, y: number, w: number, h: number) => x < SAFE - 0.3 || y < SAFE - 0.3 || x + w > TRIM.w - SAFE + 0.3 || y + h > TRIM.h - SAFE + 0.3

/* ---------------- Тамганы карт (loyalty) ---------------- */
/** Ар талыг тамганы карт болгоно: гарчиг, N дугуй, урамшуулал, QR */
export function stampBack(base: Side | null, o: { count: number; title: string; reward: string; color: string; ink: string; font: string }): Side {
  const n = Math.max(4, Math.min(12, Math.round(o.count)))
  const tt = (key: TextEl['key'], text: string, y: number, size: number, weight = 400, color = o.ink): TextEl =>
    ({ id: uid(), kind: 'text', key, text, x: 6, y, w: 58, size, font: o.font, weight, color, align: 'left' })
  return {
    bg: base?.bg ?? null,
    bgColor: base?.bgColor || '#ffffff',
    els: [
      tt('custom', o.title || 'Урамшууллын карт', 6, 10, 700),
      tt('custom', o.reward || `${n} дахь худалдан авалт үнэгүй`, 12.5, 7, 400, o.color),
      { id: uid(), kind: 'stamps', x: 6, y: 20, w: 58, h: 25, count: n, color: o.color },
      { id: uid(), kind: 'qr', x: 68, y: 22, w: 16, color: '#000000', bg: '#ffffff' },
      { id: uid(), kind: 'text', key: 'custom', text: 'Уншуулж тамга авна', x: 66, y: 40, w: 20, size: 6, font: o.font, weight: 400, color: o.ink, align: 'center' },
    ],
  }
}
