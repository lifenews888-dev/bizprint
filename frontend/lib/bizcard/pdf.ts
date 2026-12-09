'use client'
/**
 * Хэвлэлд бэлэн PDF: хуудас бүр 96×61 мм (90×55 + тал бүр 3 мм bleed), 1-р хуудас нүүр, 2-р хуудас ар.
 * 600 dpi-ээр зурж JPEG-ээр шингээнэ (текст 600 dpi-д хурц). Тайралтын тэмдэг тавихгүй — үйлдвэр өөрөө нэмнэ.
 */
import { jsPDF } from 'jspdf'
import { BLEED, PRINT_DPI, TRIM, setTrim, type CardData, type Design } from './design'
import { prepare, renderCanvas, stampCanvas } from './render'

export async function buildPdf(d: Design, data: CardData, dpi = PRINT_DPI, variants?: CardData[]): Promise<Blob> {
  await prepare(d, data)
  if (variants?.length) return buildVariantPdf(d, data, variants, dpi)
  setTrim(d.size)
  const W = TRIM.w + 2 * BLEED
  const H = TRIM.h + 2 * BLEED
  const orient = W >= H ? 'landscape' : 'portrait'
  const pdf = new jsPDF({ unit: 'mm', format: [W, H], orientation: orient, compress: true })
  pdf.setProperties({ title: `Нэрийн хуудас — ${data.name || ''}`.trim(), creator: 'bizprint.mn', subject: `${TRIM.w}×${TRIM.h} мм, bleed ${BLEED} мм` })
  const sides = [d.front, d.back].filter(Boolean) as NonNullable<Design['back']>[]
  sides.forEach((side, i) => {
    if (i > 0) pdf.addPage([W, H], orient)
    const c = renderCanvas(side, data, dpi / 25.4, true)
    pdf.addImage(c.toDataURL('image/jpeg', 0.93), 'JPEG', 0, 0, W, H, undefined, 'FAST')
  })
  // Цэгэн лак (spot UV): сонгосон элемент бүхий тал бүрт хар-цагаан маск хуудас (хар = лак)
  sides.forEach((side, i) => {
    if (!side.els.some((e) => e.spot)) return
    pdf.addPage([W, H], orient)
    const m = renderCanvas(side, data, dpi / 25.4, true, true)
    pdf.addImage(m.toDataURL('image/png'), 'PNG', 0, 0, W, H, undefined, 'FAST')
    pdf.setFontSize(4)
    pdf.setTextColor(150)
    pdf.text(`LAK MASK - ${i === 0 ? 'NUUR' : 'AR'}`, 1.2, 1.8)
  })
  return pdf.output('blob')
}

/** Захиалгын жижиг зураг (нүүр тал, тайралтын хэмжээгээр) */
export async function buildThumb(d: Design, data: CardData, width = 540): Promise<Blob | null> {
  await prepare(d, data)
  setTrim(d.size)
  const c = renderCanvas(d.front, data, width / TRIM.w, false)
  stampCanvas(c.getContext('2d')!, c.width, c.height) // захиалгын жижиг зураг — татаж аваад хэвлүүлэхээс сэргийлж тамгална
  return new Promise((r) => c.toBlob((b) => r(b), 'image/jpeg', 0.85))
}

/**
 * Хувийн урилга (хувьсах өгөгдөлтэй хэвлэл): зочин бүрт нүүр, ар хос хуудас —
 * зочны нэр (guest), хувийн QR (qr) солигдоно. Хуудас тус бүрийг тусад нь хэвлэнэ.
 */
async function buildVariantPdf(d: Design, base: CardData, variants: CardData[], dpi: number): Promise<Blob> {
  setTrim(d.size)
  const W = TRIM.w + 2 * BLEED
  const H = TRIM.h + 2 * BLEED
  const orient = W >= H ? 'landscape' : 'portrait'
  const pdf = new jsPDF({ unit: 'mm', format: [W, H], orientation: orient, compress: true })
  pdf.setProperties({ title: `Хувийн урилга — ${variants.length} зочин`, creator: 'bizprint.mn', subject: `${TRIM.w}×${TRIM.h} мм, bleed ${BLEED} мм, зочин бүрт нүүр+ар` })
  const sides = [d.front, d.back].filter(Boolean) as NonNullable<Design['back']>[]
  // хувьсах өгөгдөлгүй тал (QR, зочны нэргүй) бол нэг удаа зурж дахин ашиглана
  const varies = (side: (typeof sides)[number]) => side.els.some((e) => e.kind === 'qr' || (e.kind === 'text' && e.key === 'guest'))
  const cache = new Map<number, string>()
  let first = true
  for (const v of variants) {
    const data = { ...base, ...v }
    await prepare(d, data) // зочин бүрийн QR-ийг урьдчилан ачаална
    for (let i = 0; i < sides.length; i++) {
      const side = sides[i]
      if (!first) pdf.addPage([W, H], orient)
      first = false
      let img = !varies(side) ? cache.get(i) : undefined
      if (!img) {
        const c = renderCanvas(side, data, dpi / 25.4, true)
        img = c.toDataURL('image/jpeg', 0.9)
        if (!varies(side)) cache.set(i, img)
      }
      pdf.addImage(img, 'JPEG', 0, 0, W, H, undefined, 'FAST')
    }
    await new Promise((r) => setTimeout(r, 0)) // UI царцахгүй
  }
  return pdf.output('blob')
}
