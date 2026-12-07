'use client'
/** Каталогоос ирсэн захиалга, үнийн санал — каталогийн эзэн хэнтэй холбогдохоо эндээс харна */
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { catalogsApi } from '@/lib/catalog/api'
import { fmtPrice } from '@/lib/catalog/layout'
import type { CatalogInquiry } from '@/lib/catalog/types'

const FONT = "'DM Sans','Segoe UI',system-ui,sans-serif"
const STATUS: Record<CatalogInquiry['status'], { t: string; c: string; bg: string }> = {
  new: { t: 'Шинэ', c: '#B45309', bg: '#FEF3C7' },
  contacted: { t: 'Холбогдсон', c: '#1D4ED8', bg: '#DBEAFE' },
  done: { t: 'Дууссан', c: '#15803D', bg: '#DCFCE7' },
  cancelled: { t: 'Цуцалсан', c: '#6B7280', bg: '#F3F4F6' },
}

export default function CatalogInquiries() {
  const [list, setList] = useState<CatalogInquiry[] | null>(null)
  const [err, setErr] = useState('')
  const [filter, setFilter] = useState<'all' | CatalogInquiry['status']>('all')
  useEffect(() => { catalogsApi.inquiries().then(setList).catch((e) => { setErr(e.message); setList([]) }) }, [])
  const shown = useMemo(() => (list || []).filter((q) => filter === 'all' || q.status === filter), [list, filter])
  const setStatus = async (q: CatalogInquiry, status: CatalogInquiry['status']) => {
    try { await catalogsApi.setInquiryStatus(q.id, status); setList((l) => (l || []).map((x) => (x.id === q.id ? { ...x, status } : x))) } catch (e) { setErr((e as Error).message) }
  }
  const newCount = (list || []).filter((q) => q.status === 'new').length

  return (
    <div style={{ fontFamily: FONT, maxWidth: 980, margin: '0 auto', padding: '8px 0 40px' }}>
      <Link href="/dashboard/customer/catalogs" style={{ color: '#9CA3AF', textDecoration: 'none', fontSize: 14 }}>← Миний хэвлэлүүд</Link>
      <h1 style={{ fontSize: 24, fontWeight: 800, margin: '6px 0 4px' }}>Ирсэн захиалга, үнийн санал</h1>
      <p style={{ margin: '0 0 16px', color: '#9CA3AF', fontSize: 14 }}>Нийтэлсэн каталог дээр худалдан авагч бараа сонгоод нэр, утсаа үлдээхэд энд ирнэ.</p>
      {err && <div role="alert" style={{ background: '#FEF2F2', color: '#B91C1C', padding: 10, borderRadius: 10, marginBottom: 12, fontSize: 14 }}>{err}</div>}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
        {(['all', 'new', 'contacted', 'done', 'cancelled'] as const).map((k) => (
          <button key={k} onClick={() => setFilter(k)} aria-pressed={filter === k}
            style={{ border: '1px solid #E5E7EB', borderRadius: 999, padding: '6px 12px', fontSize: 13, fontWeight: 600, cursor: 'pointer', background: filter === k ? '#111827' : '#fff', color: filter === k ? '#fff' : '#111827' }}>
            {k === 'all' ? `Бүгд (${list?.length ?? 0})` : k === 'new' ? `Шинэ (${newCount})` : STATUS[k].t}
          </button>
        ))}
      </div>
      {list === null && <p style={{ color: '#9CA3AF' }}>Ачаалж байна…</p>}
      {list && shown.length === 0 && <div style={{ border: '2px dashed #374151', borderRadius: 14, padding: 28, textAlign: 'center', color: '#9CA3AF', fontSize: 14 }}>Одоогоор хүсэлт алга. Каталогоо нийтэлж, холбоосоо хуваалцаарай.</div>}
      <div style={{ display: 'grid', gap: 12 }}>
        {shown.map((q) => {
          const st = STATUS[q.status]
          const total = q.total != null ? Number(q.total) : null
          return (
            <div key={q.id} style={{ background: '#fff', color: '#111827', border: '1px solid #E5E7EB', borderRadius: 14, padding: 14 }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: 200 }}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <b style={{ fontSize: 15 }}>{q.name}</b>
                    <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: q.kind === 'quote' ? '#EDE9FE' : '#FFEDD5', color: q.kind === 'quote' ? '#6D28D9' : '#C2410C' }}>{q.kind === 'quote' ? 'Үнийн санал' : 'Захиалга'}</span>
                    <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: st.bg, color: st.c }}>{st.t}</span>
                  </div>
                  <div style={{ fontSize: 13, color: '#4B5563', marginTop: 4, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                    <a href={`tel:${q.phone.replace(/[^\d+]/g, '')}`} style={{ color: '#1D4ED8', fontWeight: 600 }}>{q.phone}</a>
                    {q.email && <a href={`mailto:${q.email}`} style={{ color: '#1D4ED8' }}>{q.email}</a>}
                    <span>«{q.catalog_title}»</span>
                    <span>{new Date(q.created_at).toLocaleString('mn-MN', { dateStyle: 'short', timeStyle: 'short' })}</span>
                  </div>
                </div>
                <select value={q.status} onChange={(e) => setStatus(q, e.target.value as CatalogInquiry['status'])} aria-label="Төлөв"
                  style={{ padding: '7px 10px', borderRadius: 10, border: '1px solid #E5E7EB', fontSize: 13, background: '#fff', color: '#111827' }}>
                  {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.t}</option>)}
                </select>
              </div>
              <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 10, fontSize: 13 }}>
                <tbody>
                  {q.items.map((it) => (
                    <tr key={it.id} style={{ borderTop: '1px solid #F3F4F6' }}>
                      <td style={{ padding: '6px 0' }}>{it.name}{it.sku ? <span style={{ color: '#9CA3AF' }}> · {it.sku}</span> : null}</td>
                      <td style={{ padding: '6px 8px', textAlign: 'right', whiteSpace: 'nowrap' }}>{it.qty} {it.unit || 'ш'}</td>
                      <td style={{ padding: '6px 0', textAlign: 'right', whiteSpace: 'nowrap', color: '#4B5563' }}>{it.price != null ? fmtPrice(it.price * it.qty) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {total != null && <div style={{ textAlign: 'right', fontWeight: 800, marginTop: 6 }}>Нийт: {fmtPrice(total)}</div>}
              {q.note && <div style={{ marginTop: 8, fontSize: 13, background: '#F9FAFB', borderRadius: 8, padding: '8px 10px', whiteSpace: 'pre-line' }}>{q.note}</div>}
            </div>
          )
        })}
      </div>
    </div>
  )
}
