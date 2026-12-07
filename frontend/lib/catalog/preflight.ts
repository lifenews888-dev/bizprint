/**
 * Эх бэлтгэлийн шалгалт (preflight) — хэвлэлд өгөхөөс өмнө:
 *   зургийн бодит нягтрал (dpi) хуудсан дээрх хэмжээгээр, тайлбаргүй зураг, стандартын дутуу хэсэг,
 *   хуудаснаас гарсан бичвэр, хоосон (тэмдэглэлийн) хуудас, хуудасны тоо 4-т хуваагдах эсэх.
 */
import type { LayoutResult } from './layout'
import { entryIssues, productIssues, type CatalogData } from './types'

export interface Check { level: 'error' | 'warn' | 'ok'; text: string; pages?: number[]; items?: string[] }

/** Хайрцагт тавигдсан зургийн бодит dpi: cover — дүүргэхээр томруулна (бага талаар), contain — багтаана (их талаар) */
export function placedDpi(px: { w: number; h: number }, box: { w: number; h: number }, fit: 'cover' | 'contain') {
  const a = (px.w * 25.4) / box.w, b = (px.h * 25.4) / box.h
  return Math.round(fit === 'cover' ? Math.min(a, b) : Math.max(a, b))
}

export function preflight(data: CatalogData, layout: LayoutResult): Check[] {
  const out: Check[] = []
  const meta = new Map<string, { w: number; h: number }>()
  for (const p of data.products) [p.image, ...(p.images || [])].forEach((src, i) => { const m = p.photo_meta?.[i]; if (src && m?.w) meta.set(src, m) })
  const low: number[] = [], bad: number[] = []
  let unknown = 0
  for (const pg of layout.pages) {
    if (pg.org) continue
    for (const e of pg.els) {
      if (e.t !== 'image') continue
      const m = meta.get(e.src)
      if (!m) { if (!e.src.startsWith('/book-samples/')) unknown++; continue }
      const dpi = placedDpi(m, e, e.fit)
      if (dpi < 150) bad.push(pg.n)
      else if (dpi < 220) low.push(pg.n)
    }
  }
  const uniq = (a: number[]) => [...new Set(a)]
  if (bad.length) out.push({ level: 'error', text: `${bad.length} зураг хэвлэхэд бүдэг гарна (150 dpi-аас бага) — илүү том зураг оруулах эсвэл жижигрүүлэх`, pages: uniq(bad) })
  if (low.length) out.push({ level: 'warn', text: `${low.length} зургийн нягтрал дунд зэрэг (150–220 dpi)`, pages: uniq(low) })
  if (!bad.length && !low.length) out.push({ level: 'ok', text: 'Зургийн нягтрал хэвлэлд хангалттай' + (unknown ? ` (${unknown} зургийн хэмжээ тодорхойгүй — өмнө оруулсан)` : '') })

  const book = data.settings.book && data.settings.book !== 'catalog'
  const inc = data.products.filter((p) => p.name.trim() && (book ? entryIssues(p, data.settings) : productIssues(p, data.settings)).length)
  if (inc.length) out.push({ level: 'warn', text: `${inc.length} ${book ? 'хэсэг' : 'бараа'} стандартын дагуу бүрэн бус`, items: inc.slice(0, 8).map((p) => p.name) })
  else out.push({ level: 'ok', text: `Бүх ${book ? 'хэсэг' : 'бараа'} стандартын дагуу бүрэн` })
  if (data.settings.caption_required !== false) {
    const noCap = data.products.reduce((n, p) => n + [p.image, ...(p.images || [])].filter((s, i) => s && !(p.captions?.[i] || '').trim()).length, 0)
    if (noCap && book) out.push({ level: 'warn', text: `${noCap} зураг тайлбаргүй` })
  }

  const over: number[] = []
  for (const pg of layout.pages) for (const e of pg.els) if (e.t === 'text' && !e.rot && (e.x < -0.5 || e.x + e.w > layout.w + 0.5 || e.y > layout.h)) over.push(pg.n)
  if (over.length) out.push({ level: 'error', text: 'Бичвэр хуудаснаас гарсан', pages: uniq(over) })

  const notes = layout.pages.filter((p) => p.kind === 'notes' && /Тэмдэглэл/.test(p.title)).map((p) => p.n)
  if (notes.length > 2) out.push({ level: 'warn', text: `${notes.length} хоосон тэмдэглэлийн хуудас — бичвэр, зураг нэмж эсвэл хасаж хуудасны тоог 4-т хуваагдахаар тохируулбал хэмнэлттэй`, pages: notes })
  const n = layout.pages.length
  out.push(n % 4 === 0 ? { level: 'ok', text: `${n} нүүр — 4-т хуваагдана (хэвлэлийн хуудаслалтад тохирно)` } : { level: 'warn', text: `${n} нүүр — 4-т хуваагдахгүй; хэвлэлийн PDF-д тэмдэглэлийн хуудас автоматаар нэмэгдэнэ` })
  return out
}
