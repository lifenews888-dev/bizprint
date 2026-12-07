'use client'
/**
 * Каталогийн PDF — layout.ts-ийн дүрсүүдийг jsPDF-ээр вектор хэлбэрээр зурна.
 *   • Montserrat TTF суулгагдсан (Ү, Ө, ₮ зөв гарна), текст сонгогдоно/хайгдана
 *   • Хэвлэлийн хувилбар: 3 мм bleed, хуудас 4-ийн үржвэр
 *   • Зургийг хайрцгийн хэмжээгээр ~200 dpi болгож шахна (файл хөнгөн)
 */
import { ASCENT, BLEED, PT, layoutCatalog, type El, type LayoutResult } from './layout'
import { FONT_FILES, HEADING_FONTS, canvasMeasure, loadCatalogFonts } from './fonts'
import type { CatalogData } from './types'

export interface PdfOptions {
  /** Хэвлэлийн хувилбар: 3 мм bleed, 4-ийн үржвэр */
  print?: boolean
  url?: string
  onProgress?: (done: number, total: number) => void
}

async function fontBase64(path: string) {
  const buf = await (await fetch(path)).arrayBuffer()
  let bin = ''
  const bytes = new Uint8Array(buf)
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}

const imgCache = new Map<string, Promise<HTMLImageElement | null>>()
function loadImage(src: string) {
  if (!imgCache.has(src)) {
    imgCache.set(src, new Promise((resolve) => {
      const im = new Image()
      im.crossOrigin = 'anonymous'
      im.onload = () => resolve(im)
      im.onerror = () => resolve(null)
      im.src = src
    }))
  }
  return imgCache.get(src)!
}

/** Зургийг хайрцагт тааруулж (cover/contain) canvas-аар бэлтгэнэ → dataURL */
async function boxImage(e: Extract<El, { t: 'image' }>, w: number, h: number): Promise<{ data: string; fmt: 'JPEG' } | null> {
  const im = await loadImage(e.src)
  if (!im || !im.naturalWidth) return null
  const dpi = 200
  const scale = Math.min(dpi / 25.4, 2400 / Math.max(w, h))
  const cw = Math.max(8, Math.round(w * scale)), ch = Math.max(8, Math.round(h * scale))
  const cv = document.createElement('canvas')
  cv.width = cw; cv.height = ch
  const g = cv.getContext('2d')
  if (!g) return null
  const iw = im.naturalWidth, ih = im.naturalHeight
  // Каталогт «contain» зураг бүр цагаан хүрээн дотор байрладаг тул цагаан дэвсгэртэй JPEG болгоно —
  // тунгалаг PNG-ийн зөөлөн маск зарим PDF уншигчид захдаа саарал шугам үүсгэдэг
  g.fillStyle = e.bg || '#ffffff'; g.fillRect(0, 0, cw, ch)
  g.imageSmoothingQuality = 'high'
  if (e.fit === 'cover') {
    const s = Math.max(cw / iw, ch / ih)
    const sw = cw / s, sh = ch / s
    g.drawImage(im, (iw - sw) / 2, (ih - sh) / 2, sw, sh, 0, 0, cw, ch)
  } else {
    const s = Math.min(cw / iw, ch / ih)
    // Бүхэл пикселд байрлуулна — бутархай ирмэг PDF-д нарийн шугам болж харагддаг
    const dw = Math.round(iw * s), dh = Math.round(ih * s)
    g.drawImage(im, Math.round((cw - dw) / 2), Math.round((ch - dh) / 2), dw, dh)
  }
  try {
    return { data: cv.toDataURL('image/jpeg', 0.86), fmt: 'JPEG' }
  } catch { return null } // CORS-оор бохирдсон canvas
}

/** QR-ийн нүднүүдийг (тэгш өнцөгт) qrcode.react-ийн SVG замаас гаргана */
async function qrRects(value: string): Promise<{ n: number; rects: [number, number, number][] }> {
  const [{ renderToStaticMarkup }, { createElement }, { QRCodeSVG }] = await Promise.all([import('react-dom/server'), import('react'), import('qrcode.react')])
  const svg = renderToStaticMarkup(createElement(QRCodeSVG, { value, level: 'M', marginSize: 0 }))
  const n = Number(/viewBox="0 0 (\d+) \d+"/.exec(svg)?.[1] || 0)
  const paths = [...svg.matchAll(/ d="([^"]+)"/g)].map((m) => m[1])
  const d = paths[paths.length - 1] || ''
  const rects: [number, number, number][] = []
  for (const m of d.matchAll(/M(\d+) (\d+)h(\d+)v1H\d+z/g)) rects.push([+m[1], +m[2], +m[3]])
  return { n, rects }
}

function rgb(hex: string): [number, number, number] {
  const n = parseInt((hex || '#000000').replace('#', '').slice(0, 6), 16) || 0
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export async function buildCatalogPdf(data: CatalogData, opt: PdfOptions = {}): Promise<{ blob: Blob; pages: number; layout: LayoutResult }> {
  const hfont = data.settings.font && HEADING_FONTS[data.settings.font] ? data.settings.font : ''
  await loadCatalogFonts(hfont ? [hfont] : [])
  const layout = layoutCatalog(data, { measure: canvasMeasure, pad4: !!opt.print, url: opt.url })
  const { w: W, h: H } = layout
  const b = opt.print ? BLEED : 0
  const off = b
  const PW = W + 2 * off, PH = H + 2 * off

  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: [PW, PH], orientation: PW > PH ? 'landscape' : 'portrait', compress: true })
  const [reg, bold] = await Promise.all([fontBase64(FONT_FILES.regular), fontBase64(FONT_FILES.bold)])
  doc.addFileToVFS('Montserrat-Regular.ttf', reg)
  doc.addFont('Montserrat-Regular.ttf', 'Montserrat', 'normal')
  doc.addFileToVFS('Montserrat-Bold.ttf', bold)
  doc.addFont('Montserrat-Bold.ttf', 'Montserrat', 'bold')
  if (hfont) {
    doc.addFileToVFS(`H-${hfont}.ttf`, await fontBase64(HEADING_FONTS[hfont].file))
    doc.addFont(`H-${hfont}.ttf`, `H-${hfont}`, 'bold')
  }
  doc.setProperties({ title: data.title || data.brand.name || 'Каталог', creator: 'BizPrint каталог үүсгэгч', author: data.brand.name || '' })

  // Хуудсанд хүрсэн ирмэгийг bleed руу сунгана
  const grow = (x: number, y: number, w: number, h: number) => {
    if (!b) return { x, y, w, h }
    const e = 0.01
    const l = x <= e ? b : 0, t = y <= e ? b : 0
    const r = x + w >= W - e ? b : 0, bt = y + h >= H - e ? b : 0
    return { x: x - l, y: y - t, w: w + l + r, h: h + t + bt }
  }
  const qrCache = new Map<string, Awaited<ReturnType<typeof qrRects>>>()
  const GState = (doc as unknown as { GState: new (o: { opacity: number }) => unknown }).GState
  const withOpacity = (o: number | undefined, fn: () => void) => {
    if (o == null || o >= 1) return fn()
    doc.saveGraphicsState()
    ;(doc as unknown as { setGState: (g: unknown) => void }).setGState(new GState({ opacity: o }))
    fn()
    doc.restoreGraphicsState()
  }

  for (let pi = 0; pi < layout.pages.length; pi++) {
    const page = layout.pages[pi]
    if (pi > 0) doc.addPage([PW, PH], PW > PH ? 'landscape' : 'portrait')
    for (const e of page.els) {
      switch (e.t) {
        case 'rect': {
          const g = e.bleed ? grow(e.x, e.y, e.w, e.h) : e
          doc.setFillColor(...rgb(e.fill))
          if (e.stroke) { doc.setDrawColor(...rgb(e.stroke)); doc.setLineWidth(e.sw || 0.25) }
          const style = e.stroke ? 'FD' : 'F'
          withOpacity(e.opacity, () => {
            if (e.r) doc.roundedRect(g.x + off, g.y + off, g.w, g.h, Math.min(e.r!, g.w / 2), Math.min(e.r!, g.h / 2), style)
            else doc.rect(g.x + off, g.y + off, g.w, g.h, style)
          })
          break
        }
        case 'circle':
          doc.setFillColor(...rgb(e.fill))
          withOpacity(e.opacity, () => doc.circle(e.cx + off, e.cy + off, e.r, 'F'))
          break
        case 'line':
          doc.setDrawColor(...rgb(e.color)); doc.setLineWidth(e.w)
          if (e.dash) doc.setLineDashPattern([0.6, 0.9], 0)
          doc.line(e.x1 + off, e.y1 + off, e.x2 + off, e.y2 + off)
          if (e.dash) doc.setLineDashPattern([], 0)
          break
        case 'image': {
          const g = e.bleed ? grow(e.x, e.y, e.w, e.h) : { x: e.x, y: e.y, w: e.w, h: e.h }
          const im = await boxImage(e, g.w, g.h)
          if (!im) break
          if (e.r) {
            doc.saveGraphicsState()
            doc.roundedRect(g.x + off, g.y + off, g.w, g.h, e.r, e.r, null as unknown as string)
            ;(doc as unknown as { clip: () => void; discardPath: () => void }).clip()
            ;(doc as unknown as { discardPath: () => void }).discardPath()
            doc.addImage(im.data, im.fmt, g.x + off, g.y + off, g.w, g.h, undefined, 'FAST')
            doc.restoreGraphicsState()
          } else doc.addImage(im.data, im.fmt, g.x + off, g.y + off, g.w, g.h, undefined, 'FAST')
          break
        }
        case 'text': {
          if (e.font && hfont && e.font === hfont) doc.setFont(`H-${hfont}`, 'bold')
          else doc.setFont('Montserrat', e.bold ? 'bold' : 'normal')
          doc.setFontSize(e.size)
          doc.setTextColor(...rgb(e.color))
          const fs = e.size * PT
          e.lines.forEach((l, j) => {
            if (!l) return
            const lw = canvasMeasure(l, e.size, e.bold, e.font)
            const x = e.align === 'center' ? e.x + (e.w - lw) / 2 : e.align === 'right' ? e.x + e.w - lw : e.x
            const y = e.y + fs * ASCENT + j * e.lh
            if (e.rot) {
              // (cx, cy)-г тойруулан −90°: (x, y) → (cx + (y − cy), cy − (x − cx)), бичиг доороос дээш
              const { cx, cy } = e.rot
              doc.text(l, cx + (y - cy) + off, cy - (x - cx) + off, { angle: 90 })
            } else doc.text(l, x + off, y + off)
          })
          break
        }
        case 'qr': {
          if (!qrCache.has(e.value)) qrCache.set(e.value, await qrRects(e.value))
          const q = qrCache.get(e.value)!
          if (!q.n) break
          const cell = e.size / q.n
          doc.setFillColor(...rgb(e.bg)); doc.rect(e.x + off, e.y + off, e.size, e.size, 'F')
          doc.setFillColor(...rgb(e.color))
          for (const [x, y, w] of q.rects) doc.rect(e.x + off + x * cell, e.y + off + y * cell, w * cell + 0.01, cell + 0.01, 'F')
          break
        }
      }
    }
    opt.onProgress?.(pi + 1, layout.pages.length)
    if (pi % 4 === 3) await new Promise((r) => setTimeout(r, 0)) // UI-г гацаахгүй
  }
  const blob = doc.output('blob')
  return { blob, pages: layout.pages.length, layout }
}
