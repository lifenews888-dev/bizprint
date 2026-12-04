'use client'
import { useEffect, useState } from 'react'
import { apiFetch } from '@/lib/api'
import { AdminPageHeader } from '@/components/admin/AdminPageHeader'

/** SMS мэдэгдэл: холболтын байдал, явсан (эсвэл холболтгүй үед явах байсан) мессежүүд */

type Row = { id: string; to_phone: string; body: string; purpose: string; status: string; error: string | null; created_at: string }
type Data = { config: { mode: string; connected: boolean; from: string | null }; counts: Record<string, number>; rows: Row[] }

const PURPOSE: Record<string, string> = {
  order_paid: 'Төлбөр орсон', design_ready: 'Загвар бэлэн', file_rejected: 'Файл буцаагдсан', dispatched: 'Хүргэлтэд гарсан',
  delivered: 'Хүргэгдсэн', vendor_job: 'Үйлдвэрт шинэ ажил', courier_job: 'Хүргэгчид шинэ хүргэлт',
}
const ST: Record<string, { label: string; tone: string }> = {
  sent: { label: 'Явсан', tone: 'bg-emerald-100 text-emerald-800' },
  off: { label: 'Холболтгүй', tone: 'bg-slate-100 text-slate-600' },
  failed: { label: 'Алдаа', tone: 'bg-red-100 text-red-700' },
  queued: { label: 'Дараалалд', tone: 'bg-amber-100 text-amber-800' },
}
const when = (d: string) => { const x = new Date(d); const p = (n: number) => String(n).padStart(2, '0'); return `${p(x.getMonth() + 1)}/${p(x.getDate())} ${p(x.getHours())}:${p(x.getMinutes())}` }

export default function SmsAdminPage() {
  const [d, setD] = useState<Data | null>(null)
  const [err, setErr] = useState('')
  useEffect(() => { apiFetch<Data>('/admin/sms').then(setD).catch((e) => setErr(e?.message || 'Ачаалж чадсангүй')) }, [])

  return (
    <div className="space-y-5">
      <AdminPageHeader title="SMS мэдэгдэл" description="Төлбөр орох, загвар бэлэн болох, хүргэлтэд гарах үед үйлчлүүлэгчид; шинэ ажил ирэхэд үйлдвэр, хүргэгчид богино мессеж." />
      {d && (
        <div className={`rounded-2xl border p-4 ${d.config.connected ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'}`}>
          <div className="text-sm font-semibold">{d.config.connected ? `SMS холбогдсон${d.config.from ? ` · илгээгч ${d.config.from}` : ''}` : 'SMS үйлчилгээ холбогдоогүй — мессеж явахгүй, гэхдээ доор юу явах байсан нь бүртгэгдэнэ'}</div>
          {!d.config.connected && (
            <div className="mt-1 text-xs text-amber-900">
              SMS үйлчилгээ үзүүлэгчтэй гэрээ хийсний дараа Railway-д <span className="font-mono">SMS_MODE=http</span>, <span className="font-mono">SMS_URL</span> (жишээ нь <span className="font-mono">…/send?key={'{key}'}&amp;from={'{from}'}&amp;to={'{to}'}&amp;text={'{text}'}</span>), <span className="font-mono">SMS_KEY</span>, <span className="font-mono">SMS_FROM</span> оруулна.
            </div>
          )}
        </div>
      )}
      {err && <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{err}</div>}
      {d && (
        <div className="flex flex-wrap gap-2 text-xs">
          {Object.entries(d.counts).map(([k, n]) => <span key={k} className={`rounded-full px-3 py-1 font-semibold ${(ST[k] || ST.queued).tone}`}>{(ST[k] || { label: k }).label}: {n} (30 хоног)</span>)}
        </div>
      )}
      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-muted text-left text-xs text-muted-foreground">
            <tr><th className="px-4 py-3">Хэзээ</th><th className="px-4 py-3">Төрөл</th><th className="px-4 py-3">Дугаар</th><th className="px-4 py-3">Мессеж</th><th className="px-4 py-3">Төлөв</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {!d ? (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">Ачаалж байна…</td></tr>
            ) : d.rows.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">Одоохондоо мессеж алга.</td></tr>
            ) : d.rows.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">{when(r.created_at)}</td>
                <td className="whitespace-nowrap px-4 py-3">{PURPOSE[r.purpose] || r.purpose}</td>
                <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">{r.to_phone}</td>
                <td className="px-4 py-3 text-xs">{r.body}{r.error && <div className="mt-1 text-red-700">{r.error}</div>}</td>
                <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${(ST[r.status] || ST.queued).tone}`}>{(ST[r.status] || { label: r.status }).label}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
