'use client'
import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '@/lib/api'
import { AdminPageHeader } from '@/components/admin/AdminPageHeader'

/** И-баримт (PosAPI 3.0): холболтын байдал, баримтын жагсаалт, дахин илгээх */

type Row = {
  id: string; order_id: string; code: string; status: string; buyer_type: string; buyer_reg_no: string | null; buyer_name: string | null
  total_amount: number; total_vat: number; ddtd: string | null; lottery: string | null; error: string | null; attempts: number; created_at: string; sent_at: string | null
}
type Data = { config: { mode: string; missing: string[]; merchant_tin: string | null; pos_no: string | null }; counts: Record<string, number>; rows: Row[] }

const ST: Record<string, { label: string; tone: string }> = {
  pending: { label: 'Хүлээгдэж буй', tone: 'bg-amber-100 text-amber-800' },
  sent: { label: 'Илгээсэн', tone: 'bg-emerald-100 text-emerald-800' },
  failed: { label: 'Алдаатай', tone: 'bg-red-100 text-red-700' },
  returned: { label: 'Буцаасан', tone: 'bg-slate-100 text-slate-700' },
  skipped: { label: 'Алгассан', tone: 'bg-slate-100 text-slate-500' },
}
const money = (n: number) => `${Math.round(n || 0).toLocaleString('en-US')}₮`

export default function EbarimtAdminPage() {
  const [d, setD] = useState<Data | null>(null)
  const [filter, setFilter] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [err, setErr] = useState('')

  const load = useCallback(() => {
    apiFetch<Data>(`/admin/ebarimt${filter ? `?status=${filter}` : ''}`).then(setD).catch((e) => setErr(e?.message || 'Ачаалж чадсангүй'))
  }, [filter])
  useEffect(() => { load() }, [load])

  const retry = async (id: string) => {
    setBusy(id)
    try { await apiFetch(`/admin/ebarimt/${id}/retry`, { method: 'POST' }); load() } catch (e: any) { setErr(e?.message || 'Илгээж чадсангүй') } finally { setBusy(null) }
  }

  const live = d && d.config.missing.length === 0
  return (
    <div className="space-y-5">
      <AdminPageHeader title="И-баримт" description="Төлбөр орох бүрд НӨАТ-ын баримт бэлтгэгдэнэ. Холболт идэвхжмэгц хүлээгдэж буй бүгд автоматаар илгээгдэнэ." />

      {d && (
        <div className={`rounded-2xl border p-4 ${live ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'}`}>
          <div className="text-sm font-semibold">{live ? 'Татварын системтэй холбогдсон' : 'Холболт идэвхжээгүй — баримтууд хүлээгдэж байна'}</div>
          {live ? (
            <div className="mt-1 text-xs text-emerald-900">ТТД {d.config.merchant_tin} · ПОС {d.config.pos_no}</div>
          ) : (
            <div className="mt-1 text-xs text-amber-900">
              ТЕГ-т PosAPI-н холболтын хүсэлт батлагдсаны дараа Railway-д эдгээр тохиргоог оруулна: <span className="font-mono">{d.config.missing.join(', ')}</span>
            </div>
          )}
        </div>
      )}

      {err && <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{err}</div>}

      <div className="flex flex-wrap gap-2">
        {['', 'pending', 'failed', 'sent', 'returned'].map((k) => (
          <button key={k || 'all'} onClick={() => setFilter(k)}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${filter === k ? 'bg-[#0B57D0] text-white' : 'border border-[var(--border)] text-[var(--text2)]'}`}>
            {k ? ST[k].label : 'Бүгд'}{k && d?.counts[k] ? ` ${d.counts[k]}` : ''}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-[var(--surface2)] text-left text-xs text-[var(--text3)]">
            <tr><th className="px-4 py-3">Захиалга</th><th className="px-4 py-3">Худалдан авагч</th><th className="px-4 py-3 text-right">Дүн</th><th className="px-4 py-3 text-right">НӨАТ</th><th className="px-4 py-3">Төлөв</th><th className="px-4 py-3">ДДТД / алдаа</th><th className="px-4 py-3" /></tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {!d ? (
              <tr><td colSpan={7} className="px-4 py-10 text-center text-[var(--text3)]">Ачаалж байна…</td></tr>
            ) : d.rows.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-10 text-center text-[var(--text3)]">Баримт алга. Төлбөр орсон захиалга бүрд энд мөр нэмэгдэнэ.</td></tr>
            ) : d.rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3 font-mono font-semibold">#{r.code}</td>
                <td className="px-4 py-3">{r.buyer_type === 'company' ? `${r.buyer_name || 'Байгууллага'} · ${r.buyer_reg_no}` : 'Хувь хүн'}</td>
                <td className="px-4 py-3 text-right">{money(r.total_amount)}</td>
                <td className="px-4 py-3 text-right">{r.total_vat ? money(r.total_vat) : '—'}</td>
                <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${(ST[r.status] || ST.pending).tone}`}>{(ST[r.status] || { label: r.status }).label}</span></td>
                <td className="max-w-[260px] px-4 py-3 text-xs">{r.ddtd ? <span className="font-mono">{r.ddtd}</span> : <span className="text-red-700">{r.error || ''}</span>}</td>
                <td className="px-4 py-3 text-right">
                  {(r.status === 'pending' || r.status === 'failed') && live && (
                    <button onClick={() => retry(r.id)} disabled={busy === r.id} className="rounded-full bg-[#0B57D0] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60">{busy === r.id ? '…' : 'Илгээх'}</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
