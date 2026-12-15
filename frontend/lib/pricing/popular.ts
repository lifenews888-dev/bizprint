/**
 * Нүүр хуудасны жишээ үнэ, ангилал — каталогоос (админы засвар орсон) шууд тооцно.
 * Өмнө нь popular.json-д хадгалдаг байсан тул админ дээр үнэ солиход нүүр хуудас хоцордог байв.
 */
import { catalog, getItem, isQuoteType, roundp, typeFromPrice } from './index'

type PopularItem = { code: string; title: string; calc: string; inc: number }

const n = (x: number) => x.toLocaleString('en-US')
const tierAt = (code: string, qty: number) => {
  const tiers = getItem(code)?.tiers || []
  return [...tiers].filter((t) => t.min <= qty).pop()?.inc ?? tiers[0]?.inc
}
const presetAt = (code: string, w: number, h: number) => getItem(code)?.presets?.find((p) => p.w === w && p.h === h)?.inc

function items(): PopularItem[] {
  const out: PopularItem[] = []
  const bc = getItem('BP-077')
  if (bc) out.push({ code: 'BP-077', title: 'Нэрийн хуудас 500ш', calc: '300гр, энгийн · 500ш багц', inc: bc.inc })
  const ban = getItem('BP-007')
  const p13 = presetAt('BP-007', 1, 3)
  if (ban && p13) {
    out.push({ code: 'BP-007', title: 'Бельги баннер 1×3 м', calc: `Бэлэн хэмжээ ${n(p13)}₮ + олс, бөгж`, inc: p13 + roundp((ban.rope || 0) * 3) })
  }
  const x = getItem('BP-001')
  if (x) out.push({ code: 'BP-001', title: 'X баннер стенд', calc: '160×60 см, хүрээ + хэвлэл', inc: x.inc })
  const flag = getItem('BP-056')
  if (flag) out.push({ code: 'BP-056', title: 'Байгууллагын туг 2×1 м', calc: 'Суурьтай иж бүрдэл', inc: flag.inc })
  const pen = tierAt('PR-01', 100)
  if (pen) out.push({ code: 'PR-01', title: 'Логотой үзэг 100ш', calc: `100 × ${n(pen)}₮`, inc: pen * 100 })
  return out
}

export const popular = {
  get version() {
    return catalog.version
  },
  get categories() {
    return catalog.categories
  },
  get types() {
    return catalog.types.filter((t) => !isQuoteType(t)).map((t) => {
      const f = typeFromPrice(t)
      return { name: t.name, slug: t.slug, cat: t.cat, img: t.img[0], from: f.inc, per: f.per }
    })
  },
  get items() {
    return items()
  },
}
