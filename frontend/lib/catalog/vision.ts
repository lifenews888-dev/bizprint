'use client'
/**
 * Зураг таних (AI) — хөтөч зургийг 768px хүртэл жижигрүүлж backend руу илгээнэ (зардал бага).
 * Эзэн: /catalogs/:id/vision, оролцогч: /catalogs/contrib/:token/vision.
 */
import { API_URL, apiFetch } from '@/lib/api'
import type { CatalogProduct } from './types'

export interface VisionResult { kind: string; people: number; era: string; text: string; caption: string; entry: string; confidence: number }
export type Vision = (image: string, filename: string, entries: CatalogProduct[]) => Promise<VisionResult>

export const KIND_LABEL: Record<string, string> = { portrait: 'хөрөг', group: 'бүлэг хүн', building: 'барилга', landscape: 'байгаль', event: 'арга хэмжээ', document: 'баримт бичиг', product: 'бараа', other: 'бусад' }
export const ERA_LABEL = (e: string) => (e ? `${e.slice(0, 4)}-аад он` : '')

/** Файл эсвэл URL-аас 768px JPEG dataURL */
export async function downscale(src: File | string, max = 768): Promise<string> {
  const blob = typeof src === 'string' ? await (await fetch(src, { mode: 'cors' })).blob() : src
  const bmp = await createImageBitmap(blob)
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k)
  cv.getContext('2d')!.drawImage(bmp, 0, 0, cv.width, cv.height)
  bmp.close()
  return cv.toDataURL('image/jpeg', 0.82)
}

const payload = (image: string, filename: string, entries: CatalogProduct[]) => ({ image, filename, entries: entries.filter((e) => e.name.trim()).slice(0, 80).map((e) => ({ id: e.id, name: e.name })) })
function post(url: string): Vision {
  return async (image, filename, entries) => {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload(image, filename, entries)) })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) throw new Error(j?.message || 'Зураг таних амжилтгүй')
    return j as VisionResult
  }
}
export const ownerVision = (catalogId: string): Vision => (image, filename, entries) => apiFetch<VisionResult>(`/catalogs/${catalogId}/vision`, { method: 'POST', body: payload(image, filename, entries) })
export const contribVision = (token: string) => post(`${API_URL}/api/catalogs/contrib/${encodeURIComponent(token)}/vision`)

/** AI-ийн хариунаас тайлбарын санал: тайлбар, эсвэл зурган дээрх бичиг, эсвэл он */
export function suggestCaption(v: VisionResult): string {
  return v.caption || v.text || ERA_LABEL(v.era)
}
