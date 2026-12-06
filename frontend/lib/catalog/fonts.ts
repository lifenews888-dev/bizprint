'use client'
/** Каталогийн фонт (Montserrat — Ү Ө ₮ бүгд бий). Вэб үзүүлэгч, хэмжилт, PDF гурвуулаа нэг файл ашиглана. */
import { PT, type Measure } from './layout'

export const CATALOG_FONT = 'CatalogMontserrat'
export const FONT_FILES = { regular: '/catalog-fonts/Montserrat-Regular.ttf', bold: '/catalog-fonts/Montserrat-Bold.ttf' }

let loading: Promise<void> | null = null
export function loadCatalogFonts(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve()
  if (!loading) {
    loading = (async () => {
      const faces = [
        new FontFace(CATALOG_FONT, `url(${FONT_FILES.regular})`, { weight: '400' }),
        new FontFace(CATALOG_FONT, `url(${FONT_FILES.bold})`, { weight: '700' }),
      ]
      await Promise.all(faces.map((f) => f.load()))
      faces.forEach((f) => document.fonts.add(f))
    })().catch((e) => { loading = null; throw e })
  }
  return loading
}

let ctx: CanvasRenderingContext2D | null = null
const cache = new Map<string, number>()
/** Canvas дээр 100px-ээр хэмжиж, pt → мм руу хөрвүүлнэ (фонт ачаалагдсаны дараа дуудна) */
export const canvasMeasure: Measure = (s, pt, bold) => {
  const key = (bold ? 'b' : 'r') + s
  let w100 = cache.get(key)
  if (w100 == null) {
    if (!ctx) ctx = document.createElement('canvas').getContext('2d')
    if (!ctx) return s.length * pt * PT * 0.55
    ctx.font = `${bold ? 700 : 400} 100px ${CATALOG_FONT}`
    w100 = ctx.measureText(s).width
    if (cache.size > 50000) cache.clear()
    cache.set(key, w100)
  }
  return (w100 / 100) * pt * PT
}
