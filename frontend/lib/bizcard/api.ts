'use client'
import { API_URL, apiFetch, getToken } from '@/lib/api'
import { STARTERS as BASE, clone, type Design, type DesignRow } from './design'
import { CARD_STARTERS, DECO_STARTERS, INVITE_STARTERS } from './starters'

const STARTERS = [...BASE, ...DECO_STARTERS, ...CARD_STARTERS, ...INVITE_STARTERS]

const unwrap = <T,>(r: unknown): T => (r && typeof r === 'object' && 'success' in (r as object) && 'data' in (r as object) ? (r as { data: T }).data : (r as T))
export const absUrl = (u: string) => (!u ? '' : /^(https?:|data:|blob:)/.test(u) ? u : `${API_URL}${u.startsWith('/') ? '' : '/'}${u}`)

/** Идэвхтэй загварууд (сервер) + дэвсгэр зураггүй эхлэлийн загварууд */
export async function listDesigns(): Promise<DesignRow[]> {
  const rows = await apiFetch('/bizcard-designs', { auth: false }).then((r) => unwrap<DesignRow[]>(r)).catch(() => [] as DesignRow[])
  return Array.isArray(rows) ? rows : []
}

export const starterRows = (): (DesignRow & { industry: string; style: string; colors: string[]; kind: string })[] =>
  STARTERS.map((s, i) => ({ kind: s.kind || 'business', id: s.code, code: s.code, name: s.name, category: s.category, industry: s.industry, style: s.style, colors: [] as string[], tags: [], design: s.design(), thumb_url: null, legacy_code: null, is_active: true, sort_order: 1000 + i }))

export async function getDesign(code: string): Promise<DesignRow | null> {
  const st = starterRows().find((s) => s.code === code)
  if (st) return st
  try {
    const r = unwrap<DesignRow>(await apiFetch(`/bizcard-designs/${encodeURIComponent(code)}`, { auth: false }))
    return r && r.design ? { ...r, design: clone(r.design) as Design } : null
  } catch {
    return null
  }
}

/** Файлыг backend-д хуулна (нэвтэрсэн байх шаардлагатай) — бүтэн холбоос буцаана */
export async function uploadFile(file: Blob, name: string): Promise<string> {
  const fd = new FormData()
  fd.append('file', file, name)
  const tok = getToken()
  const res = await fetch(`${API_URL}/api/upload/file`, { method: 'POST', body: fd, headers: tok ? { Authorization: `Bearer ${tok}` } : {} })
  const j = unwrap<{ file_url?: string; url?: string; error?: string; message?: string }>(await res.json().catch(() => ({})))
  const u = j?.file_url || j?.url
  if (!res.ok || !u) throw new Error(j?.error || j?.message || 'Файл хуулахад алдаа гарлаа')
  return absUrl(u)
}
