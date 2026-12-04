'use client'
import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '@/lib/api'
import { AdminPageHeader } from '@/components/admin/AdminPageHeader'

/**
 * Сарын ашиг: төлөгдсөн захиалга бүрийн орлогоос НӨАТ, үйлдвэрийн үнэ, дизайнер, хүргэлт,
 * борлуулагчийн шагналыг хасна. Үйлдвэрийн үнэ тогтоогүй хэсгийг үйлдвэрийн шимтгэлийн хувиар тооцно.
 */

type Row = { id: string; code: string; created_at: string; revenue: number; vat: number; vendor_cost: number; designer_fee: number; courier_fee: number; sales_commission: number; supply_cost?: number; profit: number; unrouted: boolean }
type Report = { totals: { orders: number; revenue: number; vat: number; vendor_cost: number; designer_fee: number; courier_fee: number; sales_commission: number; supply_cost?: number; profit: number; unrouted_orders: number }; orders: Row[] }

const money = (n: number) => `${Math.round(n || 0).toLocaleString('en-US')}₮`
const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` }
const shift = (m: string, k: number) => { const [y, mo] = m.split('-').map(Number); const d = new Date(y, mo - 1 + k, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` }
const day = (d: string) => { const x = new Date(d); return `${x.getMonth() + 1}/${x.getDate()}` }

export default function ProfitPage() {
  const [month, setMonth] = useState(thisMonth())
  const [r, setR] = useState<Report | null>(null)
  const [err, setErr] = useState('')

  const load = useCallback(() => {
    setR(null)
    apiFetch<Report>(`/admin/profit?month=${month}`).then(setR).catch((e) => setErr(e?.message || 'Ачаалж чадсангүй'))
  }, [month])
  useEffect(() => { load() }, [load])

  const t = r?.totals
  const net = t ? t.revenue - t.vat : 0
  const parts = t ? [
    { label: 'Үйлдвэр', v: t.vendor_cost, c: '#D9531F' },
    { label: 'Дизайнер', v: t.designer_fee, c: '#7C3AED' },
    { label: 'Хүргэлт', v: t.courier_fee, c: '#0891B2' },
    { label: 'Борлуулагч', v: t.sales_commission, c: '#D97706' },
    { label: 'Материал, түрээс', v: t.supply_cost || 0, c: '#64748B' },
    { label: 'Ашиг', v: Math.max(0, t.profit), c: '#059669' },
  ] : []

  return (
    <div className="space-y-5">
      <AdminPageHeader title="Ашиг" description="Төлөгдсөн захиалгын орлого хаашаа явж, BizPrint-д хэд үлдэж байгааг сараар харуулна.">
        <div className="flex items-center gap-1">
          <button onClick={() => setMonth((m) => shift(m, -1))} aria-label="Өмнөх сар" className="rounded-full border border-border px-3 py-2 text-sm">‹</button>
          <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className="rounded-full border border-border bg-background px-3 py-2 text-sm" />
          <button onClick={() => setMonth((m) => shift(m, 1))} aria-label="Дараагийн сар" className="rounded-full border border-border px-3 py-2 text-sm">›</button>
        </div>
      </AdminPageHeader>

      {err && <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{err}</div>}

      {!t ? (
        <div className="h-40 animate-pulse rounded-2xl bg-muted" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              { label: 'Орлого', value: money(t.revenue), sub: `${t.orders} захиалга` },
              { label: 'НӨАТ-гүй орлого', value: money(net), sub: `НӨАТ ${money(t.vat)}` },
              { label: 'Зардал', value: money(t.vendor_cost + t.designer_fee + t.courier_fee + t.sales_commission + (t.supply_cost || 0)), sub: 'үйлдвэр, дизайнер, хүргэлт, борлуулагч, материал' },
              { label: 'Ашиг', value: money(t.profit), sub: net > 0 ? `${Math.round((t.profit / net) * 1000) / 10}%` : '—', hi: true },
            ].map((k) => (
              <div key={k.label} className={`rounded-2xl border p-4 ${k.hi ? 'border-emerald-300 bg-emerald-50' : 'border-border bg-card'}`}>
                <div className="text-xs text-muted-foreground">{k.label}</div>
                <div className={`mt-1 text-xl font-bold md:text-2xl ${k.hi ? (t.profit < 0 ? 'text-red-600' : 'text-emerald-700') : ''}`}>{k.value}</div>
                <div className="mt-0.5 text-[11px] text-muted-foreground">{k.sub}</div>
              </div>
            ))}
          </div>

          {net > 0 && (
            <div className="rounded-2xl border border-border bg-card p-4">
              <div className="text-sm font-semibold">НӨАТ-гүй орлого хаашаа явж байна</div>
              <div className="mt-3 flex h-4 overflow-hidden rounded-full bg-muted">
                {parts.filter((p) => p.v > 0).map((p) => <div key={p.label} style={{ width: `${(p.v / net) * 100}%`, background: p.c }} title={`${p.label}: ${money(p.v)}`} />)}
              </div>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs">
                {parts.map((p) => (
                  <span key={p.label} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: p.c }} />{p.label} <b>{money(p.v)}</b> <span className="text-muted-foreground">{Math.round((p.v / net) * 100)}%</span></span>
                ))}
              </div>
            </div>
          )}

          {t.unrouted_orders > 0 && (
            <div className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
              {t.unrouted_orders} захиалгад үйлдвэрт хуваарилагдаагүй мөр байна — тэдгээрийн үйлдвэрийн зардал тайланд ороогүй тул ашиг өндөр харагдаж болно.
            </div>
          )}

          <div className="overflow-x-auto rounded-2xl border border-border bg-card">
            <table className="w-full min-w-[860px] text-sm">
              <thead className="bg-muted text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Захиалга</th><th className="px-4 py-3 text-right">Орлого</th><th className="px-4 py-3 text-right">Үйлдвэр</th>
                  <th className="px-4 py-3 text-right">Дизайнер</th><th className="px-4 py-3 text-right">Хүргэлт</th><th className="px-4 py-3 text-right">Борлуулагч</th><th className="px-4 py-3 text-right">Материал</th><th className="px-4 py-3 text-right">Ашиг</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {r!.orders.length === 0 ? (
                  <tr><td colSpan={8} className="px-4 py-10 text-center text-muted-foreground">Энэ сард төлөгдсөн захиалга алга.</td></tr>
                ) : r!.orders.map((o) => (
                  <tr key={o.id}>
                    <td className="px-4 py-3"><span className="font-mono font-semibold">#{o.code}</span> <span className="text-xs text-muted-foreground">{day(o.created_at)}</span>{o.unrouted && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">хуваарилаагүй</span>}</td>
                    <td className="px-4 py-3 text-right">{money(o.revenue)}</td>
                    <td className="px-4 py-3 text-right">{money(o.vendor_cost)}</td>
                    <td className="px-4 py-3 text-right">{o.designer_fee ? money(o.designer_fee) : '—'}</td>
                    <td className="px-4 py-3 text-right">{o.courier_fee ? money(o.courier_fee) : '—'}</td>
                    <td className="px-4 py-3 text-right">{o.sales_commission ? money(o.sales_commission) : '—'}</td>
                    <td className="px-4 py-3 text-right">{o.supply_cost ? money(o.supply_cost) : '—'}</td>
                    <td className={`px-4 py-3 text-right font-semibold ${o.profit < 0 ? 'text-red-600' : 'text-emerald-700'}`}>{money(o.profit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
