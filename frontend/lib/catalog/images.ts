'use client'
/** Каталогийн зураг оруулах: том/WebP/HEIC-ээс бусад зургийг JPEG/PNG болгож, 2400px хүртэл жижигрүүлээд хуулна */
import { uploadPrintFile, type PrintFile } from '@/lib/print-upload'
import { API_URL } from '@/lib/api'
import { contentBox } from './trim'

const MAX_PX = 2400

function loadBitmap(file: Blob): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file)
    const im = new Image()
    im.onload = () => { res(im); setTimeout(() => URL.revokeObjectURL(url), 1000) }
    im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Зургийг уншиж чадсангүй')) }
    im.src = url
  })
}

/**
 * Зургийг хуулахаас өмнө бэлтгэнэ: WebP/HEIC → JPEG/PNG, 2400px хүртэл жижигрүүлнэ.
 * trim — барааны зургийн ирмэгийн нэг өнгийн хоосон зайг тайрч, ижил хэмжээний зай үлдээнэ
 * (бүх бараа каталогт ижил томруулгатай харагдах стандарт). Фото дэвсгэртэй зургийг тайрахгүй.
 */
export async function prepareImage(file: File, opt: { trim?: boolean } = {}): Promise<File> {
  const okType = /^image\/(png|jpe?g)$/.test(file.type)
  if (!file.type.startsWith('image/')) throw new Error(`«${file.name}» зураг биш байна`)
  const im = await loadBitmap(file)
  const iw = im.naturalWidth, ih = im.naturalHeight
  let crop = { x: 0, y: 0, w: iw, h: ih }
  if (opt.trim) {
    // Хурдан шинжилгээ: 500px хүртэл жижигрүүлж хүрээг олоод, бодит хэмжээ рүү хөрвүүлнэ
    const a = Math.min(1, 500 / Math.max(iw, ih))
    const aw = Math.max(1, Math.round(iw * a)), ah = Math.max(1, Math.round(ih * a))
    const ac = document.createElement('canvas'); ac.width = aw; ac.height = ah
    const ag = ac.getContext('2d', { willReadFrequently: true })
    if (ag) {
      ag.drawImage(im, 0, 0, aw, ah)
      const box = contentBox(ag.getImageData(0, 0, aw, ah).data, aw, ah)
      if (box) crop = { x: Math.floor(box.x / a), y: Math.floor(box.y / a), w: Math.min(iw, Math.ceil(box.w / a)), h: Math.min(ih, Math.ceil(box.h / a)) }
    }
  }
  const trimmed = crop.w !== iw || crop.h !== ih
  const big = Math.max(crop.w, crop.h) > MAX_PX
  if (okType && !big && !trimmed && file.size < 4 * 1024 * 1024) return file
  const s = Math.min(1, MAX_PX / Math.max(crop.w, crop.h))
  const cv = document.createElement('canvas')
  cv.width = Math.max(1, Math.round(crop.w * s)); cv.height = Math.max(1, Math.round(crop.h * s))
  const g = cv.getContext('2d')!
  const png = file.type === 'image/png' || file.type === 'image/webp' || file.type === 'image/svg+xml'
  if (!png) { g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height) }
  g.imageSmoothingQuality = 'high'
  g.drawImage(im, crop.x, crop.y, crop.w, crop.h, 0, 0, cv.width, cv.height)
  const type = png ? 'image/png' : 'image/jpeg'
  const blob: Blob = await new Promise((r, j) => cv.toBlob((b) => (b ? r(b) : j(new Error('Зураг хөрвүүлж чадсангүй'))), type, 0.9))
  const base = file.name.replace(/\.[^.]+$/, '') || 'zurag'
  return new File([blob], `${base}.${png ? 'png' : 'jpg'}`, { type })
}

export async function uploadCatalogImage(file: File, opt: { trim?: boolean } = {}): Promise<PrintFile> {
  return uploadPrintFile(await prepareImage(file, opt))
}

/** Оролцогчийн нууц холбоосоор зураг хуулах (нэвтрэхгүй) */
export async function uploadContribImage(token: string, file: File, minPx = 0): Promise<string> {
  if (minPx > 0 && file.type.startsWith('image/')) {
    // Зургийн стандарт: эх зургийн урт тал хамгийн багадаа minPx
    const im = await loadBitmap(file)
    const long = Math.max(im.naturalWidth, im.naturalHeight)
    if (long < minPx) throw new Error(`«${file.name}» нягтрал бага (${im.naturalWidth}×${im.naturalHeight}px) — хамгийн багадаа ${minPx}px байх ёстой. Утасны камераар бүтэн хэмжээгээр нь авсан эх зургаа оруулна уу`)
  }
  const f = await prepareImage(file, { trim: true })
  const fd = new FormData()
  fd.append('file', f, f.name)
  const r = await fetch(`${API_URL}/api/catalogs/contrib/${encodeURIComponent(token)}/files`, { method: 'POST', body: fd })
  const j = await r.json().catch(() => ({}))
  if (!r.ok || !j.file_url) throw new Error(j.message || 'Зураг хуулахад алдаа гарлаа')
  return String(j.file_url).startsWith('http') ? j.file_url : `${API_URL}${j.file_url}`
}

/** Гадны холбоостой зургийг татаж манай сервер рүү хуулна (CORS зөвшөөрсөн бол) — PDF-д зураг гарахын тулд */
export async function localizeImage(url: string): Promise<string | null> {
  try {
    const r = await fetch(url, { mode: 'cors' })
    if (!r.ok) return null
    const b = await r.blob()
    if (!b.type.startsWith('image/')) return null
    const name = (url.split('/').pop() || 'zurag').split('?')[0].slice(0, 60) || 'zurag'
    const f = await uploadCatalogImage(new File([b], /\.\w{3,4}$/.test(name) ? name : name + '.jpg', { type: b.type }), { trim: true })
    return f.url
  } catch { return null }
}

export { fileKey } from './importer'
