'use client'
import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '@/lib/api'

/** Админ: захиалга дээр хэн юу хийж байгааг нэг дор — төлбөр, дизайнер, үйлдвэр(үүд), хүргэгч */

type Step = { key: string; label: string; state: 'done' | 'active' | 'waiting' | 'skipped'; detail?: string }
type Progress = {
  headline: string
  steps: Step[]
  staff?: {
    vendors: Array<{ group_id: string; name: string; status: string; items: number; subtotal: number; cost: number; cost_source: string | null }>
    finance?: { revenue: number; vat: number; vendor_cost: number; designer_fee: number; courier_fee: number; sales_commission: number; supply_cost?: number; profit: number; margin_pct: number; estimated: boolean }
    design: { id: string; status: string; designer: string | null } | null
    delivery: { id: number; status: string; courier: string | null } | null
    unrouted: number
  }
}

const GROUP: Record<string, string> = { pending: 'Хүлээж аваагүй', accepted: 'Хүлээж авсан', in_production: 'Хэвлэж байна', ready: 'Бэлэн' }
const DESIGN: Record<string, string> = {
  pending: 'Дизайнер аваагүй', assigned: 'Эхлээгүй', in_progress: 'Ажиллаж байна', under_review: 'Үйлчлүүлэгч хянаж байна',
  revision_requested: 'Засвар хүссэн', updated_version: 'Шинэ хувилбар', zoom_scheduled: 'Zoom товлосон', approved: 'Батлагдсан', in_production: 'Батлагдсан',
}
const DELIVERY: Record<string, string> = {
  pending: 'Хүргэгчгүй', assigned: 'Оноогдсон', picked_up: 'Авсан', on_the_way: 'Замд', in_transit: 'Замд', delivered: 'Хүргэсэн', failed: 'Хүргэж чадаагүй', cancelled: 'Цуцалсан',
}
const money = (n: number) => `${Math.round(n || 0).toLocaleString('en-US')}₮`
const tone = (s: string) =>
  ['ready', 'approved', 'delivered'].includes(s) ? 'bg-emerald-100 text-emerald-800'
    : ['pending', 'failed', 'revision_requested'].includes(s) ? 'bg-amber-100 text-amber-800'
      : 'bg-sky-100 text-sky-800'

export default function OrderProgressPanel({ orderId }: { orderId: string }) {
  const [p, setP] = useState<Progress | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [edit, setEdit] = useState<{ id: string; value: string } | null>(null)

  const saveCost = async () => {
    if (!edit) return
    setBusy(true)
    try {
      await apiFetch(`/admin/vendor-routing/groups/${edit.id}/cost`, { method: 'PATCH', body: JSON.stringify({ amount: Number(edit.value) }), headers: { 'Content-Type': 'application/json' } })
      setEdit(null)
      load()
    } catch (e: any) {
      setMsg(e?.message || 'Хадгалж чадсангүй')
    } finally {
      setBusy(false)
    }
  }

  const load = useCallback(() => {
    apiFetch<Progress>(`/orders/${orderId}/progress`).then(setP).catch(() => setP(null))
  }, [orderId])
  useEffect(() => { load() }, [load])

  const route = async () => {
    setBusy(true)
    setMsg('')
    try {
      const r = await apiFetch<{ routed: number; unrouted: number; vendors: string[]; skipped?: string }>(`/admin/vendor-routing/orders/${orderId}`, { method: 'POST' })
      setMsg(r.skipped === 'already_routed' ? 'Аль хэдийн хуваарилагдсан'
        : r.vendors.length ? `Хуваарилав: ${r.vendors.join(', ')}${r.unrouted ? ` · ${r.unrouted} мөр дүрэмгүй` : ''}`
          : 'Дүрэм тохирсонгүй — «Үйлдвэрийн хуваарилалт»-д төрлийг нь оноо')
      load()
    } catch (e: any) {
      setMsg(e?.message || 'Хуваарилж чадсангүй')
    } finally {
      setBusy(false)
    }
  }

  if (!p) return null
  const s = p.staff
  return (
    <div className="mb-4 rounded-2xl border border-[var(--border)] bg-[var(--surface2)] p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="text-sm font-semibold">Явц</div>
        <div className="truncate text-xs text-[var(--text2)]">{p.headline}</div>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {p.steps.map((st) => (
          <span key={st.key} title={st.detail}
            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${st.state === 'done' ? 'bg-[#D9531F] text-white' : st.state === 'active' ? 'border border-[#D9531F] text-[#D9531F]' : 'border border-[var(--border)] text-[var(--text3)]'}`}>
            {st.label}
          </span>
        ))}
      </div>
      {s && (
        <div className="mt-3 space-y-1.5 text-xs">
          {s.design && (
            <div className="flex items-center gap-2"><span className="w-20 shrink-0 text-[var(--text3)]">Дизайнер</span>
              <span className="truncate">{s.design.designer || '—'}</span>
              <span className={`ml-auto rounded-full px-2 py-0.5 font-semibold ${tone(s.design.status)}`}>{DESIGN[s.design.status] || s.design.status}</span></div>
          )}
          {s.vendors.map((v) => (
            <div key={v.group_id}>
              <div className="flex items-center gap-2"><span className="w-20 shrink-0 text-[var(--text3)]">Үйлдвэр</span>
                <span className="truncate">{v.name} · {v.items} мөр</span>
                <span className={`ml-auto rounded-full px-2 py-0.5 font-semibold ${tone(v.status)}`}>{GROUP[v.status] || v.status}</span></div>
              <div className="ml-20 mt-1 flex items-center gap-2 text-[var(--text2)]">
                {edit?.id === v.group_id ? (
                  <>
                    <input autoFocus inputMode="numeric" value={edit.value} onChange={(e) => setEdit({ id: v.group_id, value: e.target.value.replace(/\D/g, '') })}
                      className="w-28 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-right" aria-label="Үйлдвэрийн үнэ" />
                    <span>₮</span>
                    <button onClick={saveCost} disabled={busy || !edit.value} className="rounded-full bg-[#D9531F] px-3 py-1 font-semibold text-white disabled:opacity-60">Хадгалах</button>
                    <button onClick={() => setEdit(null)} className="px-2 py-1">Болих</button>
                  </>
                ) : (
                  <>
                    <span>Үйлдвэрийн үнэ: <b className="text-[var(--text)]">{money(v.cost)}</b> / {money(v.subtotal)}{v.cost_source === 'manual' ? ' · үнийн санал' : v.cost_source ? ' · дүрмээр' : ' · шимтгэлээр'}</span>
                    <button onClick={() => setEdit({ id: v.group_id, value: String(v.cost) })} className="ml-auto font-semibold text-[#D9531F]">Засах</button>
                  </>
                )}
              </div>
            </div>
          ))}
          {s.delivery && (
            <div className="flex items-center gap-2"><span className="w-20 shrink-0 text-[var(--text3)]">Хүргэгч</span>
              <span className="truncate">{s.delivery.courier || '—'}</span>
              <span className={`ml-auto rounded-full px-2 py-0.5 font-semibold ${tone(s.delivery.status)}`}>{DELIVERY[s.delivery.status] || s.delivery.status}</span></div>
          )}
          {s.unrouted > 0 && (
            <div className="flex items-center gap-2 pt-1">
              <span className="text-amber-800">{s.unrouted} мөр үйлдвэрт хуваарилагдаагүй</span>
              <button onClick={route} disabled={busy} className="ml-auto rounded-full bg-[#D9531F] px-3 py-1.5 font-semibold text-white disabled:opacity-60">{busy ? '…' : 'Үйлдвэрт хуваарилах'}</button>
            </div>
          )}
          {msg && <div className="text-[var(--text2)]">{msg}</div>}
          {s.finance && (
            <div className="mt-2 rounded-xl bg-[var(--surface)] p-3">
              <div className="flex items-baseline justify-between">
                <span className="font-semibold">Ашиг{s.finance.estimated ? ' (таамаг)' : ''}</span>
                <span className={`text-base font-bold ${s.finance.profit < 0 ? 'text-red-600' : 'text-emerald-700'}`}>{money(s.finance.profit)} <span className="text-xs font-semibold text-[var(--text3)]">{s.finance.margin_pct}%</span></span>
              </div>
              <div className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-0.5 text-[var(--text2)]">
                <span>Орлого</span><span className="text-right">{money(s.finance.revenue)}</span>
                <span>НӨАТ</span><span className="text-right">−{money(s.finance.vat)}</span>
                <span>Үйлдвэр</span><span className="text-right">−{money(s.finance.vendor_cost)}</span>
                {s.finance.designer_fee > 0 && <><span>Дизайнер</span><span className="text-right">−{money(s.finance.designer_fee)}</span></>}
                {s.finance.courier_fee > 0 && <><span>Хүргэлт</span><span className="text-right">−{money(s.finance.courier_fee)}</span></>}
                {s.finance.sales_commission > 0 && <><span>Борлуулагч</span><span className="text-right">−{money(s.finance.sales_commission)}</span></>}
                {(s.finance.supply_cost || 0) > 0 && <><span>Материал, түрээс</span><span className="text-right">−{money(s.finance.supply_cost || 0)}</span></>}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
