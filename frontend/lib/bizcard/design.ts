/**
 * Нэрийн хуудасны засагддаг загвар — өгөгдлийн бүтэц, хэмжээ, загварын бэлдэц, шалгалт.
 * Хөтөч хамааралгүй (тест хийгдэнэ). Дүрслэл: ./render.ts, хэвлэлийн PDF: ./pdf.ts
 *
 * Хэмжээ (сайтын албан жагсаалт: 90×55 мм): бүх байрлал мм-ээр, тайралтын шугамын зүүн дээд булангаас.
 * Хэвлэлд 3 мм нэмэлт (bleed) — дэвсгэр тайралтаас гадагш дүүргэнэ; текст, лого аюулгүй бүсэд (4 мм).
 */

import type { Deco } from './deco'

export type CardSize = { w: number; h: number }
/** Монгол стандарт 90×55 — загварт size өгөөгүй бол энэ */
export const DEFAULT_TRIM: CardSize = { w: 90, h: 55 }
/** Одоо засварлаж буй картын тайралтын хэмжээ (мм). setTrim()-ээр загварын хэмжээгээр тохируулна */
export const TRIM: CardSize = { ...DEFAULT_TRIM }
export function setTrim(s?: CardSize | null) {
  TRIM.w = s?.w || DEFAULT_TRIM.w
  TRIM.h = s?.h || DEFAULT_TRIM.h
}
/** Улс орны стандарт хэмжээ (хэвтээ). Босоо бол өргөн, өндрийг сольж ашиглана */
export const CARD_SIZES: { id: string; label: string; note: string; w: number; h: number }[] = [
  { id: 'mn', label: 'Монгол стандарт', note: '90×55 мм', w: 90, h: 55 },
  { id: 'eu', label: 'Европ', note: '85×55 мм', w: 85, h: 55 },
  { id: 'us', label: 'АНУ, Канад', note: '89×51 мм (3.5×2″)', w: 89, h: 51 },
  { id: 'jp', label: 'Япон', note: '91×55 мм', w: 91, h: 55 },
  { id: 'cn', label: 'Хятад', note: '90×54 мм', w: 90, h: 54 },
  { id: 'kr', label: 'Солонгос', note: '90×50 мм', w: 90, h: 50 },
  { id: 'iso', label: 'Банкны картын', note: '85.6×54 мм', w: 85.6, h: 54 },
  { id: 'sq55', label: 'Квадрат (1:1)', note: '55×55 мм', w: 55, h: 55 },
  { id: 'sq65', label: 'Том квадрат (1:1)', note: '65×65 мм', w: 65, h: 65 },
]
export const SIZE_LIMITS = { min: 40, max: 100 }
/** Урилгын стандарт хэмжээ (босоо). Хэвтээ бол сольж ашиглана */
export const INVITE_SIZES: { id: string; label: string; note: string; w: number; h: number }[] = [
  { id: 'a6', label: 'A6 (жижиг)', note: '105×148 мм', w: 105, h: 148 },
  { id: '57', label: '5×7″ (сонгодог)', note: '127×178 мм', w: 127, h: 178 },
  { id: 'a5', label: 'A5', note: '148×210 мм', w: 148, h: 210 },
  { id: 'dl', label: 'DL (урт)', note: '99×210 мм', w: 99, h: 210 },
  { id: 'sq', label: 'Квадрат', note: '148×148 мм', w: 148, h: 148 },
  { id: 'sq12', label: 'Жижиг квадрат', note: '120×120 мм', w: 120, h: 120 },
]
export const INVITE_LIMITS = { min: 80, max: 210 }
/** Хэвлэлийн хөдөлгүүрийн цаасны хэмжээ (A6, DL, A5 эсвэл custom) */
export function printSizeOf(s?: CardSize | null): { paperSize: string; customW?: number; customH?: number } {
  const z = s || DEFAULT_TRIM
  const a = Math.min(z.w, z.h), b = Math.max(z.w, z.h)
  if (a === 105 && b === 148) return { paperSize: 'A6' }
  if (a === 148 && b === 210) return { paperSize: 'A5' }
  if (a === 99 && b === 210) return { paperSize: 'DL' }
  return { paperSize: 'custom', customW: z.w, customH: z.h }
}
export const sizeLabel = (s?: CardSize | null) => {
  const z = s || DEFAULT_TRIM
  const f = (n: number) => String(Math.round(n * 10) / 10)
  return `${f(z.w)}×${f(z.h)} мм`
}
export const BLEED = 3
export const SAFE = 4
export const PRINT_DPI = 600
export const MIN_DPI = 200 // үүнээс доош бол «бүдэг хэвлэгдэнэ» гэж анхааруулна
export const PT = 0.3528 // 1pt = 0.3528 мм

export type SocialKey = 'facebook' | 'instagram' | 'tiktok' | 'telegram' | 'linkedin' | 'youtube' | 'whatsapp' | 'wechat'
export type FieldKey = 'name' | 'title' | 'company' | 'slogan' | 'phone' | 'phone2' | 'email' | 'web' | 'address' | 'extra' | CardKey | SocialKey
/** Бусад төрлийн картын талбарууд (бэлгийн, хөнгөлөлтийн, цаг товлох, танилцуулга, талархлын) */
export type CardKey = 'amount' | 'serial' | 'valid' | 'terms' | 'offer' | 'message' | 'services' | 'hours' | InviteKey
/** Урилгын талбарууд. guest — зочин бүрийн нэр (хувийн урилга хэвлэхэд хуудас бүрт солигдоно) */
export type InviteKey = 'event' | 'host' | 'date' | 'time' | 'venue' | 'rsvp' | 'guest'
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
  lang?: 'en' // англи хувилбар — data.en-ээс утгаа авна (хоёр хэлтэй нэрийн хуудас)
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
export type Design = { front: Side; back: Side | null; /** тайралтын хэмжээ (мм); өгөөгүй бол 90×55 */ size?: CardSize }

export type CardData = Partial<Record<FieldKey, string>> & { qr?: string; logo?: string; /** англи хувилбар (ар тал) */ en?: Partial<Record<FieldKey, string>> }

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
  { key: 'amount', label: 'Үнийн дүн', ph: '100,000₮' },
  { key: 'offer', label: 'Хөнгөлөлт, санал', ph: '15% хөнгөлөлт' },
  { key: 'serial', label: 'Картын дугаар', ph: '№ 000123' },
  { key: 'valid', label: 'Хүчинтэй хугацаа', ph: '2027.12.31 хүртэл' },
  { key: 'terms', label: 'Нөхцөл', ph: 'Бэлэн мөнгөөр солигдохгүй' },
  { key: 'services', label: 'Үйлчилгээ', ph: 'Үс засалт · Будаг · Маникюр' },
  { key: 'hours', label: 'Цагийн хуваарь', ph: 'Даваа–Бямба 10:00–20:00' },
  { key: 'message', label: 'Мэндчилгээ, үг', ph: 'Биднийг сонгосонд баярлалаа!' },
  { key: 'event', label: 'Арга хэмжээ', ph: 'Хуримын ёслол' },
  { key: 'host', label: 'Урьж буй хүн (нэрс)', ph: 'Тэмүүжин & Анужин' },
  { key: 'date', label: 'Огноо', ph: '2027.06.12, Бямба гараг' },
  { key: 'time', label: 'Цаг', ph: '17:00 цагаас' },
  { key: 'venue', label: 'Хаана', ph: 'Шангри-Ла зочид буудал, Их танхим' },
  { key: 'rsvp', label: 'Хариу өгөх', ph: 'Ирэх эсэхээ QR уншуулж мэдэгдээрэй' },
  { key: 'guest', label: 'Зочны нэр', ph: 'Эрхэм хүндэт Батбаяр танаа' },
]
/** Картын төрлүүдэд хамаарах талбарууд — нэрийн хуудсанд гаргахгүй */
export const CARD_KEYS: FieldKey[] = ['amount', 'offer', 'serial', 'valid', 'terms', 'services', 'hours', 'message', 'event', 'host', 'date', 'time', 'venue', 'rsvp', 'guest']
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
  amount: '100,000₮',
  offer: '15%',
  serial: '№ 000123',
  valid: '2027.12.31 хүртэл',
  terms: 'Бэлэн мөнгөөр солигдохгүй',
  services: 'Үс засалт · Будаг · Маникюр · Арьс арчилгаа',
  hours: 'Даваа–Бямба 10:00–20:00',
  message: 'Биднийг сонгосонд баярлалаа!',
}

let seq = 0
export const uid = (p = 'e') => `${p}${Date.now().toString(36)}${(seq++).toString(36)}`
export const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x))

/** Элементийн утга (хоосон бол элемент хэвлэгдэхгүй) */
/** Орчуулагддаг талбарууд — бусад (утас, имэйл, вэб, сошиал) хоёр хэлд ижил */
export const EN_KEYS: FieldKey[] = ['name', 'title', 'company', 'slogan', 'address', 'extra']
export function valueOf(el: El, data: CardData): string {
  if (el.kind !== 'text') return ''
  const v = el.key === 'custom' ? el.text || '' : el.lang === 'en' && EN_KEYS.includes(el.key) ? data.en?.[el.key] || '' : data[el.key] || ''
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
export type Starter = { code: string; name: string; category: string; industry: string; style: string; design: () => Design; /** картын төрөл (./kinds), анхдагч — нэрийн хуудас */ kind?: string }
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

/* ---------------- Хэмжээ солих ----------------
 * Байрлал, хэмжээг шинэ тайралтад пропорциональ шилжүүлнэ: x, өргөн — хэвтээ харьцаагаар,
 * y — босоо харьцаагаар, текстийн хэмжээ, лого, QR — бага харьцаагаар (сунаж гажихгүй).
 */
export function resizeDesign(d: Design, to: CardSize): Design {
  const from = d.size || DEFAULT_TRIM
  const sx = to.w / from.w, sy = to.h / from.h, k = Math.min(sx, sy)
  const r = (n: number) => Math.round(n * 100) / 100
  const fit = (x: number, w: number, W: number) => r(Math.max(0, Math.min(x, W - w)))
  const side = (s: Side | null): Side | null => s && {
    ...s,
    els: s.els.map((e): El => {
      switch (e.kind) {
        case 'text': { const w = r(e.w * sx); return { ...e, x: fit(e.x * sx, w, to.w), y: r(e.y * sy), w, size: r(e.size * Math.max(k, 0.75)) } }
        case 'logo': { const w = r(e.w * k), h = r(e.h * k); return { ...e, x: fit(e.x * sx, w, to.w), y: fit(e.y * sy, h, to.h), w, h } }
        case 'qr': { const w = r(e.w * k); return { ...e, x: fit(e.x * sx, w, to.w), y: fit(e.y * sy, w, to.h), w } }
        default: return { ...e, x: r(e.x * sx), y: r(e.y * sy), w: r(e.w * sx), h: r(e.h * sy) }
      }
    }),
  }
  return { ...d, front: side(d.front)!, back: side(d.back), size: { w: to.w, h: to.h } }
}

/* ---------------- Хоёр хэлтэй нэрийн хуудас ----------------
 * Ар талыг нүүрний байрлалаар хуулж, бичвэрүүдийг англи хувилбараас (data.en) авна.
 */
export function bilingualBack(front: Side): Side {
  return { ...clone(front), els: front.els.map((e) => ({ ...e, id: uid(), ...(e.kind === 'text' && e.key !== 'custom' ? { lang: 'en' as const } : {}) })) }
}

/** Кирилл → латин (паспортын бичлэгээр: Мөнхбат → Munkhbat) */
const LAT: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'ye', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', ө: 'u',
  п: 'p', р: 'r', с: 's', т: 't', у: 'u', ү: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'y', ь: 'i', э: 'e', ю: 'yu', я: 'ya',
}
export function translit(v: string) {
  return [...v].map((ch) => {
    const lo = ch.toLowerCase()
    const t = LAT[lo]
    if (t === undefined) return ch
    return ch !== lo && t ? t[0].toUpperCase() + t.slice(1) : t
  }).join('')
}
/** Түгээмэл албан тушаалын англи нэр — хэрэглэгч засаж болно */
const TITLES: Record<string, string> = {
  'гүйцэтгэх захирал': 'Chief Executive Officer', 'ерөнхий захирал': 'General Director', 'захирал': 'Director', 'тэргүүн': 'Chairman',
  'үүсгэн байгуулагч': 'Founder', 'менежер': 'Manager', 'борлуулалтын менежер': 'Sales Manager', 'маркетингийн менежер': 'Marketing Manager',
  'нягтлан бодогч': 'Accountant', 'ерөнхий нягтлан бодогч': 'Chief Accountant', 'дизайнер': 'Designer', 'инженер': 'Engineer',
  'хуульч': 'Lawyer', 'эмч': 'Doctor', 'багш': 'Teacher', 'зөвлөх': 'Consultant', 'мэргэжилтэн': 'Specialist', 'дарга': 'Head',
}
/** Англи хувилбарын анхны утга: нэр, байгууллага, хаягийг латинаар, албан тушаалыг толиос */
export function suggestEn(d: CardData): Partial<Record<FieldKey, string>> {
  const t = (d.title || '').trim().toLowerCase()
  return {
    name: d.name ? translit(d.name) : undefined,
    company: d.company ? translit(d.company) : undefined,
    title: TITLES[t] || undefined,
    address: d.address ? translit(d.address) : undefined,
  }
}
