'use client'

import { useCallback, useEffect, useState } from 'react'
import { API_URL, apiFetch } from '@/lib/api'
import { checkPrintFile, uploadPrintFile } from '@/lib/print-upload'

type OrderFile = { id: string; filename: string; path: string; size?: number; uploaded_by_role?: string; created_at?: string }

const href = (u: string) => (/^https?:\/\//.test(u) ? u : `${API_URL}${u.startsWith('/') ? '' : '/'}${u}`)

/**
 * Үйлдвэрлэлийн багц — biz3dsign-ээс татсан ZIP (STL, DXF, хажуу тууз, техник PDF) болон бусад
 * цехийн файлыг захиалгад хавсаргана. Оноогдсон үйлдвэр «Ажлууд» самбартаа шууд татна.
 */
export default function ProductionFiles({ orderId }: { orderId: string }) {
  const [files, setFiles] = useState<OrderFile[]>([])
  const [busy, setBusy] = useState<string | null>(null)
  const [err, setErr] = useState('')

  const load = useCallback(async () => {
    const all = await apiFetch<OrderFile[]>(`/orders/${orderId}/files`).catch(() => [] as OrderFile[])
    setFiles((Array.isArray(all) ? all : []).filter((f) => f.uploaded_by_role === 'production'))
  }, [orderId])

  useEffect(() => { void load() }, [load])

  const upload = async (list: FileList | null) => {
    if (!list?.length) return
    setErr('')
    try {
      for (const f of Array.from(list)) {
        const bad = checkPrintFile(f)
        if (bad) { setErr(bad); continue }
        setBusy(`${f.name} 0%`)
        const up = await uploadPrintFile(f, (p) => setBusy(`${f.name} ${p}%`))
        await apiFetch(`/orders/${orderId}/production-files`, { method: 'POST', body: JSON.stringify({ files: [up] }) })
      }
      await load()
    } catch (e) {
      setErr((e as Error).message || 'Хуулж чадсангүй')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div style={{ marginTop: 12, padding: 12, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div>
          <div style={{ fontWeight: 600, fontSize: 13 }}>Үйлдвэрлэлийн багц</div>
          <div style={{ fontSize: 11, color: 'var(--text3)' }}>biz3dsign-ийн ZIP, DXF, PDF — оноогдсон үйлдвэр «Ажлууд» самбартаа татна</div>
        </div>
        <label style={{ padding: '6px 12px', borderRadius: 999, background: '#D9531F', color: '#fff', fontWeight: 600, fontSize: 12, cursor: busy ? 'wait' : 'pointer', whiteSpace: 'nowrap' }}>
          {busy ? `Хуулж байна… ${busy.split(' ').pop()}` : 'Файл хавсаргах'}
          <input type="file" multiple accept=".zip,.pdf" disabled={!!busy} style={{ display: 'none' }}
            onChange={(e) => { void upload(e.target.files); e.target.value = '' }} />
        </label>
      </div>
      {err && <div style={{ marginTop: 6, fontSize: 12, color: '#DC2626' }}>{err}</div>}
      {files.length > 0 && (
        <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 4 }}>
          {files.map((f) => (
            <a key={f.id} href={href(f.path)} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: '#D9531F' }}>
              ⬇ {f.filename}{f.created_at ? ` · ${new Date(f.created_at).toLocaleString('mn-MN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}` : ''}
            </a>
          ))}
        </div>
      )}
    </div>
  )
}
