'use client'
/**
 * Каталогийн фонтууд. Үндсэн текст — Montserrat (Ү Ө ₮ бүгд бий).
 * Гарчгийн фонтууд (зөвхөн Bold): Lora, Oswald, Comfortaa, Rubik — бүгд Монгол кирилл үсэгтэй (шалгасан).
 * Вэб үзүүлэгч, хэмжилт, PDF гурвуулаа ижил файл ашигладаг тул дэлгэц ба хэвлэл яг таарна.
 */
import { PT, type Measure } from './layout'

export const CATALOG_FONT = 'CatalogMontserrat'
export const FONT_FILES = { regular: '/catalog-fonts/Montserrat-Regular.ttf', bold: '/catalog-fonts/Montserrat-Bold.ttf' }
/** Гарчгийн фонтууд: id → CSS нэр, файл */
export const HEADING_FONTS: Record<string, { family: string; file: string }> = {
  lora: { family: 'CatalogLora', file: '/catalog-fonts/Lora-Bold.ttf' },
  oswald: { family: 'CatalogOswald', file: '/catalog-fonts/Oswald-Bold.ttf' },
  comfortaa: { family: 'CatalogComfortaa', file: '/catalog-fonts/Comfortaa-Bold.ttf' },
  rubik: { family: 'CatalogRubik', file: '/catalog-fonts/Rubik-Bold.ttf' },
}
export const familyOf = (font?: string) => (font && HEADING_FONTS[font] ? HEADING_FONTS[font].family : CATALOG_FONT)

const loaded = new Map<string, Promise<void>>()
function loadFace(key: string, family: string, url: string, weight: string) {
  if (!loaded.has(key)) {
    const pr = new FontFace(family, `url(${url})`, { weight }).load().then((f) => { document.fonts.add(f) })
    pr.catch(() => loaded.delete(key))
    loaded.set(key, pr)
  }
  return loaded.get(key)!
}

/** Үндсэн фонт + хүссэн гарчгийн фонтууд ('all' — бүгд, загвар сонгох хэсэгт) */
export function loadCatalogFonts(heading: string[] | 'all' = []): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve()
  const list = heading === 'all' ? Object.keys(HEADING_FONTS) : heading.filter((h) => HEADING_FONTS[h])
  return Promise.all([
    loadFace('r', CATALOG_FONT, FONT_FILES.regular, '400'),
    loadFace('b', CATALOG_FONT, FONT_FILES.bold, '700'),
    ...list.map((h) => loadFace('h:' + h, HEADING_FONTS[h].family, HEADING_FONTS[h].file, '700')),
  ]).then(() => undefined)
}

let ctx: CanvasRenderingContext2D | null = null
const cache = new Map<string, number>()
/** Canvas дээр 100px-ээр хэмжиж, pt → мм руу хөрвүүлнэ (фонт ачаалагдсаны дараа дуудна) */
export const canvasMeasure: Measure = (s, pt, bold, font) => {
  const fam = familyOf(font)
  const key = fam + (bold || font ? 'b' : 'r') + s
  let w100 = cache.get(key)
  if (w100 == null) {
    if (!ctx) ctx = document.createElement('canvas').getContext('2d')
    if (!ctx) return s.length * pt * PT * 0.55
    ctx.font = `${bold || font ? 700 : 400} 100px ${fam}`
    w100 = ctx.measureText(s).width
    if (cache.size > 50000) cache.clear()
    cache.set(key, w100)
  }
  return (w100 / 100) * pt * PT
}
