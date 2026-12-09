/**
 * «Хурдан захиалга» (/quick-order) — файлаа илгээгээд менежерээс үнээ авах маягтын бүтээгдэхүүнүүд.
 * Үнэ нь албан каталогоос (typeFromPrice) — хуучин cms/quote-config-ийн ойролцоо томьёог хэрэглэхгүй.
 * Бэлэн загвартай бол «загвараас хийх» холбоос нь Загвар бүтээх цэстэй ижил газар руу заана.
 */
import { fmt, getType, typeFromPrice } from './pricing'

export type QuickType = { slug: string; name: string; emoji: string; from: string; template?: string }

const QUICK: Array<{ slug: string; name?: string; emoji: string; template?: string }> = [
  { slug: 'bizcard', emoji: '🪪', template: '/business-cards' },
  { slug: 'brochure', name: 'Флаер, брошур', emoji: '📄', template: '/zagvar?cat=flyer' },
  { slug: 'poster', name: 'Постер', emoji: '🖼️', template: '/zagvar?cat=poster' },
  { slug: 'sticker', name: 'Стикер, наалт', emoji: '🏷️', template: '/zagvar?cat=sticker' },
  { slug: 'banner', name: 'Хулдаасан баннер', emoji: '▬', template: '/zagvar?cat=banner' },
  { slug: 'xstand', name: 'Стенд, ролл-ап', emoji: '🧍', template: '/zagvar?cat=rollup' },
  { slug: 'letterhead', emoji: '📃', template: '/zagvar?cat=letterhead' },
  { slug: 'menu', emoji: '🍽️', template: '/zagvar?cat=menu' },
  { slug: 'book', name: 'Ном, каталог', emoji: '📘', template: '/catalog-maker' },
]

/** Каталогт байгаа, үнэтэй төрлүүд (админ нуусан, устгасан бол харуулахгүй) */
export function quickTypes(): QuickType[] {
  const out: QuickType[] = []
  for (const q of QUICK) {
    const t = getType(q.slug)
    if (!t || (t as { hidden?: boolean }).hidden) continue
    const p = typeFromPrice(t)
    out.push({ slug: q.slug, name: q.name || t.name, emoji: q.emoji, template: q.template, from: p.inc > 0 ? `${fmt(p.inc)}${p.per ? ` / ${p.per}` : ''}-аас` : 'Үнэ тохирно' })
  }
  return out
}
