'use client'
/**
 * Байгууллагын батлагдсан загвар / стандартын PDF-ийг хуудас бүрээр нь зураг (JPEG, ~300 dpi) болгож хуулна.
 * Эдгээр хуудсыг каталогийн нүүр, ар нүүр, удиртгал, мастер дэвсгэр болгон яг байгаагаар нь ашиглана.
 */
import { uploadPrintFile } from '@/lib/print-upload'
import type { OrgPage } from './types'
import { classifyPage } from './orgclassify'
import { autoIntroTpl, autoProductTpl, extractLayout } from './orglayout'

/** Урт тал ~3508px (A4 300 dpi) */
const LONG_PX = 3508

export async function pdfToPages(file: File, onProgress?: (done: number, total: number) => void, maxPages = 40): Promise<OrgPage[]> {
  if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') throw new Error('PDF файл сонгоно уу')
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
  const total = Math.min(doc.numPages, maxPages)
  const out: OrgPage[] = []
  for (let i = 1; i <= total; i++) {
    onProgress?.(i - 1, total)
    const page = await doc.getPage(i)
    const vp1 = page.getViewport({ scale: 1 })
    const scale = LONG_PX / Math.max(vp1.width, vp1.height)
    const vp = page.getViewport({ scale })
    const cv = document.createElement('canvas')
    cv.width = Math.round(vp.width); cv.height = Math.round(vp.height)
    const g = cv.getContext('2d')!
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, cv.width, cv.height)
    await page.render({ canvasContext: g, viewport: vp }).promise
    const blob: Blob = await new Promise((r, j) => cv.toBlob((b) => (b ? r(b) : j(new Error('Хуудсыг зураг болгож чадсангүй'))), 'image/jpeg', 0.9))
    const base = file.name.replace(/\.pdf$/i, '').replace(/[^\wЀ-ӿ-]+/g, '-').slice(0, 40) || 'zagvar'
    const up = await uploadPrintFile(new File([blob], `${base}-${String(i).padStart(2, '0')}.jpg`, { type: 'image/jpeg' }))
    // мм: PDF pt → мм
    let text = ''
    try { text = (await page.getTextContent()).items.map((x) => ('str' in x ? x.str : '')).join(' ') } catch { /* бичвэргүй (зураг) PDF */ }
    const pg: OrgPage = { url: up.url, w: Math.round(vp1.width * 0.3528 * 10) / 10, h: Math.round(vp1.height * 0.3528 * 10) / 10 }
    const cls = classifyPage(text, pg, i - 1, doc.numPages)
    let auto: OrgPage['auto'] | null = null
    if (cls.hint === 'product' || cls.hint === 'intro') {
      try { const L = await extractLayout(page, pdfjs.OPS); auto = cls.hint === 'product' ? autoProductTpl(L) : autoIntroTpl(L) } catch { /* гараар тэмдэглэнэ */ }
    }
    out.push({ ...pg, ...cls, ...(auto ? { auto } : {}) })
    page.cleanup()
    cv.width = cv.height = 0
  }
  onProgress?.(total, total)
  await doc.destroy()
  return out
}
