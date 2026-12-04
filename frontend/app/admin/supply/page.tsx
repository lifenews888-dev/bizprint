'use client'
import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '@/lib/api'
import { AdminPageHeader } from '@/components/admin/AdminPageHeader'

/**
 * Нийлүүлэгч, түрээс — админ:
 *   каталогоос цаас/материал авах, тоног төхөөрөмж түрээслэх (аль үйлдвэрт хүргэх, аль захиалгад),
 *   хүсэлтийн явц, хүргэгдсэнийг төлөх, шинэ түнш идэвхжүүлэх.
 */

type Partner = { id: string; kind: string; company_name: string; contact_name?: string; phone?: string; email?: string; address?: string; note?: string; status: string; user_name?: string; items: number; open: number; unpaid: number; created_at: string }
type Overview = { totals: { partners: number; pending: number; open: number; payable: number; month_spend: number }; partners: Partner[]; categories: Record<string, Record<string, string>>; units: Record<string, string[]> }
type Item = { id: string; kind: string; category: string; name: string; unit: string; price: number; stock_qty: number | null; specs?: string; location?: string; partner_name: string; partner_phone?: string }
type Req = { id: string; kind: string; item_name: string; unit: string; qty: number; unit_price: number; total: number; status: string; partner_name: string; vendor_name?: string; deliver_to?: string; order_id?: string; needed_by?: string; rent_from?: string; rent_to?: string; partner_note?: string; created_at: string }
type Vendor = { id: string; company_name: string }

const money = (n: number) => `${Math.round(n || 0).toLocaleString('en-US')}₮`
const day = (d?: string) => { if (!d) return ''; const x = new Date(d); return `${x.getFullYear()}.${String(x.getMonth() + 1).padStart(2, '0')}.${String(x.getDate()).padStart(2, '0')}` }
const KIND: Record<string, string> = { material: 'Бараа', equipment: 'Тоног төхөөрөмж', both: 'Бараа + тоног' }
const ST: Record<string, [string, string]> = {
  requested: ['Хүлээгдэж буй', 'bg-amber-100 text-amber-800'],
  accepted: ['Хүлээн авсан', 'bg-sky-100 text-sky-800'],
  delivered: ['Хүргэсэн — төлөх', 'bg-violet-100 text-violet-800'],
  paid: ['Төлсөн', 'bg-emerald-100 text-emerald-800'],
  rejected: ['Татгалзсан', 'bg-red-100 text-red-700'],
  cancelled: ['Цуцалсан', 'bg-red-100 text-red-700'],
  pending: ['Өргөдөл', 'bg-amber-100 text-amber-800'],
  active: ['Идэвхтэй', 'bg-emerald-100 text-emerald-800'],
  suspended: ['Зогсоосон', 'bg-red-100 text-red-700'],
}
const btn = 'inline-flex items-center justify-center rounded-full px-4 py-2 text-sm font-semibold transition disabled:opacity-50'
const inp = 'w-full rounded-xl border border-border bg-background px-3 py-2 text-sm'

export default function AdminSupplyPage() {
  const [tab, setTab] = useState<'requests' | 'catalog' | 'partners'>('requests')
  const [ov, setOv] = useState<Overview | null>(null)
  const [reqs, setReqs] = useState<Req[]>([])
  const [reqFilter, setReqFilter] = useState('open')
  const [cat, setCat] = useState<Item[]>([])
  const [kind, setKind] = useState('')
  const [q, setQ] = useState('')
  const [vendors, setVendors] = useState<Vendor[]>([])
  const [order, setOrder] = useState<(Item & { qty: string; unit_price: string; vendor_id: string; order_id: string; deliver_to: string; needed_by: string; rent_from: string; rent_to: string; note: string }) | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [err, setErr] = useState('')

  const load = useCallback(() => {
    apiFetch<Overview>('/supply/admin/overview').then(setOv).catch((e) => setErr(e?.message || 'Ачаалж чадсангүй'))
    apiFetch<Req[]>(`/supply/admin/requests${reqFilter ? `?status=${reqFilter}` : ''}`).then(setReqs).catch(() => setReqs([]))
  }, [reqFilter])
  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (tab !== 'catalog') return
    const t = setTimeout(() => {
      const p = new URLSearchParams(); if (kind) p.set('kind', kind); if (q.trim()) p.set('q', q.trim())
      apiFetch<Item[]>(`/supply/admin/catalog?${p}`).then(setCat).catch(() => setCat([]))
    }, 250)
    return () => clearTimeout(t)
  }, [tab, kind, q])
  useEffect(() => { apiFetch<{ vendors: Vendor[] }>('/admin/vendor-routing').then((d) => setVendors(d?.vendors || [])).catch(() => {}) }, [])

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true); setMsg(null)
    try { await fn(); setMsg({ ok: true, text: ok }); load(); return true }
    catch (e: any) { setMsg({ ok: false, text: e?.message || 'Алдаа гарлаа' }); return false }
    finally { setBusy(false) }
  }

  const total = order ? Math.round((Number(order.qty) || 0) * (order.unit_price === '' ? order.price : Number(order.unit_price) || 0)) : 0

  return (
    <div className="space-y-5">
      <AdminPageHeader title="Нийлүүлэгч, түрээс" description="Цаас, винил, бэх зэрэг материалыг нийлүүлэгчээс авч түнш үйлдвэрт хүргүүлэх, тоног төхөөрөмж түрээслэх. Захиалгад холбосон зардал тухайн захиалгын ашгаас хасагдана." />

      {err && <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{err}</div>}
      {ov && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Түнш" value={String(ov.totals.partners)} sub={ov.totals.pending ? `${ov.totals.pending} өргөдөл хүлээгдэж байна` : 'Шинэ өргөдөлгүй'} tone={ov.totals.pending ? 'amber' : undefined} />
          <Stat label="Нээлттэй хүсэлт" value={String(ov.totals.open)} sub="Хүлээгдэж буй, хүлээн авсан" />
          <Stat label="Төлөх" value={money(ov.totals.payable)} sub="Хүргэгдсэн, төлөөгүй" tone={ov.totals.payable ? 'amber' : undefined} />
          <Stat label="Энэ сарын зардал" value={money(ov.totals.month_spend)} sub="Хүргэгдсэн, төлсөн" />
        </div>
      )}

      <div className="flex flex-wrap gap-2 text-sm">
        {([['requests', 'Хүсэлтүүд'], ['catalog', 'Каталог — захиалах'], ['partners', `Түншүүд${ov?.totals.pending ? ` (${ov.totals.pending})` : ''}`]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`rounded-full px-4 py-2 font-medium ${tab === k ? 'bg-[#D9531F] text-white' : 'border border-border bg-card text-muted-foreground hover:bg-muted'}`}>{l}</button>
        ))}
      </div>

      {msg && !order && <div role="status" className={`rounded-xl px-4 py-3 text-sm ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>{msg.text}</div>}

      {tab === 'requests' && (
        <>
          <div className="flex gap-2 text-xs">
            {([['open', 'Нээлттэй'], ['delivered', 'Төлөх'], ['paid', 'Төлсөн'], ['', 'Бүгд']] as const).map(([k, l]) => (
              <button key={k} onClick={() => setReqFilter(k)} className={`rounded-full px-3 py-1.5 font-medium ${reqFilter === k ? 'bg-foreground text-background' : 'border border-border bg-card'}`}>{l}</button>
            ))}
          </div>
          <div className="overflow-x-auto rounded-2xl border border-border bg-card">
            <table className="w-full min-w-[820px] text-sm">
              <thead className="bg-muted text-left text-xs text-muted-foreground">
                <tr><th className="px-4 py-3">Юу</th><th className="px-4 py-3">Түнш</th><th className="px-4 py-3">Хаана, хэзээ</th><th className="px-4 py-3 text-right">Дүн</th><th className="px-4 py-3">Төлөв</th><th className="px-4 py-3" /></tr>
              </thead>
              <tbody>
                {reqs.map((r) => {
                  const st = ST[r.status] || [r.status, 'bg-slate-100']
                  return (
                    <tr key={r.id} className="border-t border-border align-top">
                      <td className="px-4 py-3"><div className="font-medium">{r.item_name}</div><div className="text-xs text-muted-foreground">{r.kind === 'equipment' ? 'Түрээс' : 'Нийлүүлэлт'} · {r.qty} {r.unit} × {money(r.unit_price)}{r.order_id ? ` · захиалга #${r.order_id.slice(0, 8).toUpperCase()}` : ''}</div></td>
                      <td className="px-4 py-3">{r.partner_name}{r.partner_note && <div className="text-xs text-muted-foreground">«{r.partner_note}»</div>}</td>
                      <td className="px-4 py-3 text-xs">{[r.vendor_name, r.deliver_to].filter(Boolean).join(' · ') || '—'}<div className="text-muted-foreground">{r.needed_by ? `Хугацаа ${day(r.needed_by)}` : r.rent_from ? `${day(r.rent_from)}${r.rent_to && r.rent_to !== r.rent_from ? ` – ${day(r.rent_to)}` : ''}` : day(r.created_at)}</div></td>
                      <td className="px-4 py-3 text-right font-semibold">{money(r.total)}</td>
                      <td className="px-4 py-3"><span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${st[1]}`}>{st[0]}</span></td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        {r.status === 'delivered' && <button disabled={busy} onClick={() => window.confirm(`${r.partner_name}-д ${money(r.total)} төлснийг бүртгэх үү?`) && run(() => apiFetch(`/supply/admin/requests/${r.id}`, { method: 'PATCH', body: { status: 'paid' } }), 'Төлбөр бүртгэлээ')} className={`${btn} bg-[#D9531F] px-3 py-1.5 text-xs text-white`}>Төлсөн</button>}
                        {r.status === 'accepted' && <button disabled={busy} onClick={() => run(() => apiFetch(`/supply/admin/requests/${r.id}`, { method: 'PATCH', body: { status: 'delivered' } }), 'Хүлээн авснаар бүртгэлээ')} className={`${btn} border border-border px-3 py-1.5 text-xs`}>Ирсэн</button>}
                        {['requested', 'accepted'].includes(r.status) && <button disabled={busy} onClick={() => window.confirm('Цуцлах уу?') && run(() => apiFetch(`/supply/admin/requests/${r.id}`, { method: 'PATCH', body: { status: 'cancelled' } }), 'Цуцаллаа')} className={`${btn} ml-1 px-3 py-1.5 text-xs text-red-600 hover:bg-red-50`}>Цуцлах</button>}
                      </td>
                    </tr>
                  )
                })}
                {reqs.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">Хүсэлт алга — «Каталог — захиалах»-аас эхлүүлнэ</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'catalog' && (
        <>
          <div className="flex flex-wrap gap-2">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Хайх: цаас, винил, лазер…" aria-label="Каталогоос хайх" className={`${inp} max-w-xs`} />
            {([['', 'Бүгд'], ['material', 'Бараа, материал'], ['equipment', 'Тоног төхөөрөмж']] as const).map(([k, l]) => (
              <button key={k} onClick={() => setKind(k)} className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${kind === k ? 'bg-foreground text-background' : 'border border-border bg-card'}`}>{l}</button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {cat.map((it) => (
              <div key={it.id} className="flex flex-col rounded-2xl border border-border bg-card p-4">
                <div className="text-xs text-muted-foreground">{ov?.categories[it.kind]?.[it.category] || it.category} · {it.partner_name}</div>
                <div className="mt-0.5 font-semibold">{it.name}</div>
                {it.specs && <div className="mt-1 line-clamp-2 text-xs text-muted-foreground">{it.specs}</div>}
                <div className="mt-2 text-sm"><b className="text-[#D9531F]">{money(it.price)}</b><span className="text-muted-foreground"> / {it.unit}{it.stock_qty != null ? ` · үлдэгдэл ${it.stock_qty}` : ''}</span></div>
                <button onClick={() => { setMsg(null); setOrder({ ...it, qty: '', unit_price: '', vendor_id: '', order_id: '', deliver_to: '', needed_by: '', rent_from: '', rent_to: '', note: '' }) }} className={`${btn} mt-3 bg-[#D9531F] text-white hover:bg-[#B8431A]`}>{it.kind === 'equipment' ? 'Түрээслэх' : 'Захиалах'}</button>
              </div>
            ))}
            {cat.length === 0 && <div className="col-span-full rounded-2xl border border-border bg-card px-4 py-10 text-center text-sm text-muted-foreground">Идэвхтэй түншийн бараа алга. Түнш bizprint.mn/supplier-ээр бүртгүүлж, бараагаа нэмнэ.</div>}
          </div>
        </>
      )}

      {tab === 'partners' && ov && (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-muted text-left text-xs text-muted-foreground"><tr><th className="px-4 py-3">Түнш</th><th className="px-4 py-3">Төрөл</th><th className="px-4 py-3 text-right">Бараа</th><th className="px-4 py-3 text-right">Нээлттэй</th><th className="px-4 py-3 text-right">Төлөх</th><th className="px-4 py-3" /></tr></thead>
            <tbody>
              {ov.partners.map((p) => {
                const st = ST[p.status] || [p.status, '']
                return (
                  <tr key={p.id} className="border-t border-border align-top">
                    <td className="px-4 py-3"><div className="flex items-center gap-2"><span className="font-semibold">{p.company_name}</span><span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${st[1]}`}>{st[0]}</span></div>
                      <div className="text-xs text-muted-foreground">{[p.contact_name || p.user_name, p.phone, p.address].filter(Boolean).join(' · ')}</div>
                      {p.note && <div className="mt-1 max-w-md text-xs text-muted-foreground">{p.note}</div>}</td>
                    <td className="px-4 py-3 text-xs">{KIND[p.kind] || p.kind}</td>
                    <td className="px-4 py-3 text-right">{p.items}</td>
                    <td className="px-4 py-3 text-right">{p.open}</td>
                    <td className="px-4 py-3 text-right font-semibold">{p.unpaid ? money(p.unpaid) : '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      {p.status !== 'active' && <button disabled={busy} onClick={() => run(() => apiFetch(`/supply/admin/partners/${p.id}`, { method: 'PATCH', body: { status: 'active' } }), `${p.company_name} идэвхжлээ`)} className={`${btn} bg-[#D9531F] px-3 py-1.5 text-xs text-white`}>Идэвхжүүлэх</button>}
                      {p.status === 'active' && <button disabled={busy} onClick={() => window.confirm(`${p.company_name}-г түр зогсоох уу?`) && run(() => apiFetch(`/supply/admin/partners/${p.id}`, { method: 'PATCH', body: { status: 'suspended' } }), 'Зогсоолоо')} className={`${btn} px-3 py-1.5 text-xs text-red-600 hover:bg-red-50`}>Зогсоох</button>}
                    </td>
                  </tr>
                )
              })}
              {ov.partners.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">Түнш алга. Нийлүүлэгч, түрээслүүлэгч нар bizprint.mn/supplier хуудсаар бүртгүүлнэ.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {order && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={() => setOrder(null)} role="dialog" aria-modal="true" aria-label="Захиалах">
          <div className="h-full w-full max-w-md overflow-y-auto bg-card p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="text-xs text-muted-foreground">{order.partner_name}</div>
            <h2 className="text-lg font-bold">{order.kind === 'equipment' ? 'Түрээслэх' : 'Захиалах'}: {order.name}</h2>
            <form className="mt-4 grid gap-3" onSubmit={(e) => {
              e.preventDefault()
              run(() => apiFetch('/supply/admin/requests', { method: 'POST', body: { item_id: order.id, qty: Number(order.qty), unit_price: order.unit_price === '' ? undefined : Number(order.unit_price), vendor_id: order.vendor_id || undefined, order_id: order.order_id.trim() || undefined, deliver_to: order.deliver_to || undefined, needed_by: order.needed_by || undefined, rent_from: order.rent_from || undefined, rent_to: order.rent_to || undefined, note: order.note || undefined } }), 'Хүсэлт илгээлээ — түншид мэдэгдэл, SMS очно')
                .then((ok) => { if (ok) { setOrder(null); setTab('requests'); setReqFilter('open') } })
            }}>
              <div className="grid grid-cols-2 gap-2">
                <Field label={`Тоо (${order.unit}) *`}><input required inputMode="decimal" className={inp} value={order.qty} onChange={(e) => setOrder({ ...order, qty: e.target.value.replace(/[^\d.]/g, '') })} /></Field>
                <Field label="Нэгж үнэ (₮)"><input inputMode="decimal" className={inp} value={order.unit_price} onChange={(e) => setOrder({ ...order, unit_price: e.target.value.replace(/[^\d.]/g, '') })} placeholder={String(order.price)} /></Field>
              </div>
              <Field label={order.kind === 'equipment' ? 'Аль үйлдвэрт ашиглах' : 'Аль үйлдвэрт хүргэх'}>
                <select className={inp} value={order.vendor_id} onChange={(e) => setOrder({ ...order, vendor_id: e.target.value })}>
                  <option value="">— BizPrint / доор бичнэ —</option>
                  {vendors.map((v) => <option key={v.id} value={v.id}>{v.company_name}</option>)}
                </select>
              </Field>
              <Field label="Хаяг, нэмэлт"><input className={inp} value={order.deliver_to} onChange={(e) => setOrder({ ...order, deliver_to: e.target.value })} placeholder="Логос төв 7 давхар" /></Field>
              {order.kind === 'equipment' ? (
                <div className="grid grid-cols-2 gap-2">
                  <Field label="Эхлэх"><input type="date" className={inp} value={order.rent_from} onChange={(e) => setOrder({ ...order, rent_from: e.target.value })} /></Field>
                  <Field label="Дуусах"><input type="date" className={inp} value={order.rent_to} onChange={(e) => setOrder({ ...order, rent_to: e.target.value })} /></Field>
                </div>
              ) : (
                <Field label="Хэрэгтэй огноо"><input type="date" className={inp} value={order.needed_by} onChange={(e) => setOrder({ ...order, needed_by: e.target.value })} /></Field>
              )}
              <Field label="Захиалгын дугаар (ашгийн тооцоонд, заавал биш)"><input className={inp} value={order.order_id} onChange={(e) => setOrder({ ...order, order_id: e.target.value })} placeholder="Захиалгын бүтэн id" /></Field>
              <Field label="Тэмдэглэл"><textarea rows={2} className={inp} value={order.note} onChange={(e) => setOrder({ ...order, note: e.target.value })} /></Field>
              <div className="rounded-xl bg-muted px-4 py-3 text-sm">Нийт: <b>{money(total)}</b></div>
              {msg && <div role="status" className={`rounded-xl px-4 py-3 text-sm ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>{msg.text}</div>}
              <div className="flex gap-2">
                <button type="button" onClick={() => setOrder(null)} className={`${btn} flex-1 border border-border`}>Болих</button>
                <button disabled={busy || !Number(order.qty)} className={`${btn} flex-[2] bg-[#D9531F] text-white hover:bg-[#B8431A]`}>Илгээх</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: 'amber' }) {
  return (
    <div className={`rounded-2xl border p-4 ${tone === 'amber' ? 'border-amber-200 bg-amber-50' : 'border-border bg-card'}`}>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-lg font-bold">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-muted-foreground">{sub}</div>}
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1 block text-xs font-medium text-muted-foreground">{label}</span>{children}</label>
}
