/**
 * Хэвлэлийн эх файлын сонголт (захиалгын мөр бүрт specs.artwork):
 *   ready  — файл бэлэн, захиалахдаа хуулсан (files)
 *   later  — файл бэлэн, захиалгын дараа илгээнэ
 *   chat   — файл бэлэн биш; манай ажилтан чатаар/утсаар холбогдож зөвлөнө
 *   design — загвар гаргуулна (бэлэн загвараас эсвэл дизайнер шинээр); энгийн эх бэлтгэл үнэгүй
 */
export type ArtworkMode = 'ready' | 'later' | 'chat' | 'design'
export type ArtworkFile = { url: string; name: string; size: number }
export type Artwork = { mode: ArtworkMode; files: ArtworkFile[]; note: string; contact?: string; template?: string }

const MODES: ArtworkMode[] = ['ready', 'later', 'chat', 'design']
/** Зөвхөн манай сервер дээр хуулагдсан файл (гадны холбоос, javascript: г.м. хүлээн авахгүй) */
const OWN = /^(?:https?:\/\/[^/\s]+)?\/uploads\/(?:print-files\/)?[A-Za-z0-9][A-Za-z0-9._-]{0,200}$/

export function sanitizeArtwork(raw: unknown): Artwork | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const a = raw as Record<string, unknown>
  const mode = MODES.includes(a.mode as ArtworkMode) ? (a.mode as ArtworkMode) : undefined
  if (!mode) return undefined
  const files = (Array.isArray(a.files) ? a.files : [])
    .filter((f): f is Record<string, unknown> => !!f && typeof f === 'object')
    .map((f) => ({ url: String(f.url || '').trim(), name: String(f.name || 'файл').slice(0, 200), size: Math.max(0, Number(f.size) || 0) }))
    .filter((f) => OWN.test(f.url))
    .slice(0, 20)
  const out: Artwork = { mode: mode === 'ready' && !files.length ? 'later' : mode, files, note: String(a.note || '').slice(0, 1500) }
  if (a.contact) out.contact = String(a.contact).slice(0, 120)
  if (a.template) out.template = String(a.template).slice(0, 80)
  return out
}

export const ARTWORK_LABEL: Record<ArtworkMode, string> = {
  ready: 'Файл илгээсэн',
  later: 'Файлаа дараа илгээнэ',
  chat: 'Файлгүй — чатаар зөвлөх',
  design: 'Загвар гаргуулах',
}

/** Захиалгын товч: хэдэн мөр ямар төлөвтэй, нийт файл */
export function artworkSummary(specsList: Array<Record<string, any> | null | undefined>) {
  const s = { ready: 0, later: 0, chat: 0, design: 0, files: 0, needs_contact: false }
  for (const sp of specsList) {
    const a = sp?.artwork as Artwork | undefined
    if (!a) continue
    s[a.mode]++
    s.files += a.files?.length || 0
  }
  s.needs_contact = s.chat > 0 || s.design > 0
  return s
}

/** Хуулсан файлын нэрээс зам: /uploads/print-files/x.pdf (бүтэн холбоосыг замд шилжүүлнэ) */
export const uploadPath = (url: string) => url.replace(/^https?:\/\/[^/]+/, '')
