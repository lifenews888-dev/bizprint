'use client'
/**
 * Нүүрээр нэг хүнийг холбох — ЗӨВХӨН хөтөч дээр (сервер, AI зардалгүй), зөвхөн тухайн номын зургуудын хооронд.
 *   Хүний намтрын хөрөг бүрээс нүүрний 128 хэмжээст тэмдэг гаргаж, бусад зургуудын нүүртэй харьцуулна.
 *   Ойролцоо бол «энэ зурагт … байх магадлалтай» гэж санал болгоно — хүн баталсны дараа л тэмдэглэнэ.
 *   Загвар (≈6.5MB) анх ашиглахад л ачаална.
 */
import type { CatalogProduct } from './types'

const MODELS = process.env.NEXT_PUBLIC_FACE_MODELS || 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/model'
type FaceApi = typeof import('@vladmandic/face-api')
let api: Promise<FaceApi> | null = null

async function load(): Promise<FaceApi> {
  api ||= (async () => {
    const f = (await import('@vladmandic/face-api')) as FaceApi
    await (f.tf as unknown as { ready: () => Promise<void> }).ready()
    await Promise.all([f.nets.tinyFaceDetector.loadFromUri(MODELS), f.nets.faceLandmark68TinyNet.loadFromUri(MODELS), f.nets.faceRecognitionNet.loadFromUri(MODELS)])
    return f
  })()
  try { return await api } catch (e) { api = null; throw e }
}

async function imageOf(src: string): Promise<HTMLImageElement> {
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.src = src
  await img.decode()
  return img
}

/** Евклидийн зай: 0.5-аас бага — нэг хүн байх магадлал өндөр */
export const distance = (a: Float32Array | number[], b: Float32Array | number[]) => { let s = 0; for (let i = 0; i < a.length; i++) { const d = a[i] - b[i]; s += d * d } return Math.sqrt(s) }
/** Зайг итгэлийн хувь болгох (0.35 → ~95%, 0.55 → ~50%) */
export const likeness = (d: number) => Math.max(0, Math.min(1, 1 - (d - 0.3) / 0.5))

export interface FaceSuggestion { personId: string; person: string; entryId: string; photo: number; src: string; score: number }

/**
 * Номын хүмүүсийг бусад зургуудаас хайна.
 * persons — kind=person, эхний зураг нь хөрөг; бусад бүх хэсгийн зургуудаас хайна.
 */
export async function findPeople(entries: CatalogProduct[], onProgress?: (done: number, total: number) => void): Promise<FaceSuggestion[]> {
  const f = await load()
  const opt = new f.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.45 })
  const refs: { id: string; name: string; d: Float32Array; src: string }[] = []
  const persons = entries.filter((p) => p.kind === 'person' && p.image)
  const targets = entries.flatMap((p) => [p.image, ...(p.images || [])].map((src, i) => ({ entry: p, i, src })).filter((x) => x.src && !(p.kind === 'person' && x.i === 0)))
  const total = persons.length + targets.length
  let done = 0
  for (const p of persons) {
    try {
      const r = await f.detectSingleFace(await imageOf(p.image), opt).withFaceLandmarks(true).withFaceDescriptor()
      if (r) refs.push({ id: p.id, name: p.name, d: r.descriptor, src: p.image })
    } catch { /* зураг уншигдсангүй */ }
    onProgress?.(++done, total)
  }
  const out: FaceSuggestion[] = []
  for (const t of targets) {
    try {
      if (refs.length) {
        const faces = await f.detectAllFaces(await imageOf(t.src), opt).withFaceLandmarks(true).withFaceDescriptors()
        const tagged = new Set(t.entry.photo_meta?.[t.i]?.people || [])
        for (const ref of refs) {
          if (tagged.has(ref.name) || ref.id === t.entry.id && t.i === 0) continue
          const best = Math.min(...faces.map((fc) => distance(fc.descriptor, ref.d)))
          if (best < 0.52) out.push({ personId: ref.id, person: ref.name, entryId: t.entry.id, photo: t.i, src: t.src, score: Math.round(likeness(best) * 100) / 100 })
        }
      }
    } catch { /* */ }
    onProgress?.(++done, total)
  }
  return out.sort((a, b) => b.score - a.score)
}
