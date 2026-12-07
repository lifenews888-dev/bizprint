/**
 * Зургийг хаана нь оноох вэ — AI-гүй, тогтмол дүрмээр:
 *   1) файлын нэр → хэсэг (бараа код, хүний нэр, анги, он);
 *   2) бичвэр доторх [зураг 2] тэмдэг, эсвэл тайлбарын он/нэр → тохирох догол мөр.
 * Итгэл өндөр бол шууд оноож, бага бол «Тодруулах» жагсаалтад санал болгоно.
 */
import type { CatalogProduct } from './types'

const STOP = new Set(['img', 'image', 'dsc', 'photo', 'зураг', 'jpg', 'jpeg', 'png', 'heic', 'scan', 'copy', 'final', 'он', 'оны', 'анги', 'нийтлэл'])
/** Үг, тоонуудаар (жижиг үсэг, цэг/зураас/доогуур зураасаар тасалж) */
export function tokens(s: string): string[] {
  return (s || '').toLowerCase().replace(/\.[a-z0-9]{2,4}$/i, '').split(/[^\p{L}\p{N}]+/u).filter((t) => t && !STOP.has(t) && !/^\d{1,2}$/.test(t))
}
export const yearsOf = (s: string) => [...new Set((s || '').match(/(?<!\d)(1[89]\d\d|20\d\d)(?!\d)/g) || [])]
/** Монгол нэрийн үндэс таарах: «Доржийн» ~ «Дорж», «Бадам» ~ «Бадамын» */
const near = (a: string, b: string) => a === b || (a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a)))

/** Хэсгийн таних түлхүүрүүд: нэр, зохиогч, анги, он, төрсөн он, бараа код */
function keysOf(p: CatalogProduct) {
  const a = p.attrs || {}
  return { words: tokens([p.name, a.author, a.class_of, a.position].filter(Boolean).join(' ')), years: yearsOf([p.name, a.class_of, a.year, a.born].filter(Boolean).join(' ')), sku: (p.sku || '').toLowerCase() }
}

export interface Match { id: string; score: number }
/** Файлын нэр (эсвэл тайлбар) → хэсгүүдийн оноо, их нь эхэнд. score 0–1 */
export function rankEntries(text: string, entries: CatalogProduct[]): Match[] {
  const tk = tokens(text), yrs = yearsOf(text), low = (text || '').toLowerCase()
  return entries.map((p) => {
    const k = keysOf(p)
    if (k.sku && low.startsWith(k.sku.toLowerCase())) return { id: p.id, score: 1 }
    const hit = k.words.filter((w) => w.length >= 3 && tk.some((t) => near(t, w))).length
    const yHit = yrs.filter((y) => k.years.includes(y)).length
    const s = Math.min(1, (hit ? 0.45 + 0.2 * (hit - 1) : 0) + (yHit ? 0.35 : 0) + (hit && yHit ? 0.1 : 0))
    return { id: p.id, score: Math.round(s * 100) / 100 }
  }).filter((m) => m.score > 0).sort((a, b) => b.score - a.score)
}
/** Шууд оноох уу: эхнийх нь хангалттай өндөр, хоёрдугаараас нь тод ялгарсан */
export function confident(ms: Match[]) { return ms.length > 0 && ms[0].score >= 0.75 && (ms.length < 2 || ms[0].score - ms[1].score >= 0.2) }

/** Файлын нэрээс тайлбарын санал: «Дорж_1975_Сайншанд.jpg» → «Дорж, 1975, Сайншанд» */
export function captionFromName(name: string, date?: string): string {
  const base = name.replace(/\.[a-z0-9]{2,4}$/i, '')
  if (/^(img|dsc|pxl|photo|image|scan|whatsapp|received)[\s_-]?\d/i.test(base) || /^\d{6,}/.test(base)) return date ? `${date.slice(0, 4)} он` : ''
  const words = base.split(/[_\-.\s]+/).filter((w) => w && !/^\d{1,2}$/.test(w) && !/^[a-z]{1,3}\d{3}$/i.test(w))
  const s = words.join(', ')
  return s || (date ? `${date.slice(0, 4)} он` : '')
}

/**
 * Бичвэрийн догол мөр бүрийн дараа аль зургийг тавих (0-ээс эхэлсэн индекс).
 *   [зураг 2] тэмдэг — яг тэр мөрөнд; тэмдэггүй бол тайлбарын он/нэр хамгийн их давхцсан мөр.
 *   Эхний зураг (гол зураг) үргэлж гарчгийн дор; оноогдоогүй нь хэсгийн төгсгөлд цомог болно.
 */
export function placePhotos(paras: string[], captions: string[], count: number): { after: Map<number, number[]>; rest: number[]; clean: string[] } {
  const after = new Map<number, number[]>()
  const used = new Set<number>([0])
  const put = (p: number, i: number) => { if (used.has(i) || i >= count) return; used.add(i); after.set(p, [...(after.get(p) || []), i]) }
  const TAG = /\[\s*зураг\s*(\d+)\s*\]/gi
  paras.forEach((t, p) => { for (const m of t.matchAll(TAG)) put(p, Number(m[1]) - 1) })
  const clean = paras.map((t) => t.replace(TAG, '').replace(/\s{2,}/g, ' ').trim())
  for (let i = 1; i < count; i++) {
    if (used.has(i)) continue
    const cap = captions[i] || ''
    const ct = tokens(cap).filter((w) => w.length >= 4), cy = yearsOf(cap)
    if (!ct.length && !cy.length) continue
    let best = -1, bs = 0
    clean.forEach((t, p) => {
      const tt = tokens(t), ty = yearsOf(t)
      const s = ct.filter((w) => tt.some((x) => near(x, w))).length + 1.5 * cy.filter((y) => ty.includes(y)).length
      if (s > bs) { bs = s; best = p }
    })
    if (best >= 0 && bs >= 1.5) put(best, i)
  }
  const rest = Array.from({ length: count }, (_, i) => i).filter((i) => !used.has(i))
  return { after, rest, clean }
}
