'use client'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ExternalLink, Search, ShoppingCart } from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { AdminPageHeader } from '@/components/admin/AdminPageHeader'

/**
 * Импортын бараа материал — админ:
 *   Таобао нийлүүлэгчийн бараа (монгол нэр, заавар, ¥ үнэ, дэлгүүр) хайх, «Захиалах» (бичлэг + Таобао нээх),
 *   сайтад «Захиалгаар нийлүүлнэ» хэсэгт гаргах/нуух, ханш/карго/ашиг тохируулах, худалдан авалт, хүсэлтийн явц.
 */
type Settings = { cny_rate: number | null; cargo_pct: number; margin_pct: number; lead_days: string }
type Item = { id: string; code: string; section: string; grp: string; grp_note?: string; name_mn: string; keyword_zh?: string; usage?: string; unit: string; price_cny: number | null; price_mnt: number | null; sales?: string; shop_name?: string; shop_place?: string; shop_years?: number; source_url?: string; image?: string; image2?: string; published: boolean; price_note?: string }
type Data = { settings: Settings; sections: { name: string; count: number }[]; items: Item[] }
type Order = { id: string; item_name: string; source: string; qty: number; price_cny: number | null; est_total_mnt: number | null; customer_name?: string; customer_phone?: string; note?: string; status: string; shop_name?: string; source_url?: string; unit?: string; created_at: string }

const money = (n: number | null | undefined) => (n == null ? '—' : `${Math.round(n).toLocaleString('en-US')}₮`)
const yuan = (n: number | null | undefined) => (n == null ? '—' : `¥${n.toLocaleString('en-US')}`)
const day = (d: string) => { const x = new Date(d); return `${x.getFullYear()}.${String(x.getMonth() + 1).padStart(2, '0')}.${String(x.getDate()).padStart(2, '0')}` }
const ST: Record<string, [string, string]> = {
  new: ['Шинэ', 'bg-amber-100 text-amber-800'],
  ordered: ['Захиалсан', 'bg-sky-100 text-sky-800'],
  shipped: ['Замд', 'bg-violet-100 text-violet-800'],
  arrived: ['УБ-д ирсэн', 'bg-indigo-100 text-indigo-800'],
  delivered: ['Хүлээлгэн өгсөн', 'bg-emerald-100 text-emerald-800'],
  cancelled: ['Цуцалсан', 'bg-red-100 text-red-700'],
}
const NEXT: Record<string, string[]> = { new: ['ordered', 'cancelled'], ordered: ['shipped', 'cancelled'], shipped: ['arrived'], arrived: ['delivered'] }
const btn = 'inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition disabled:opacity-50'
const inp = 'w-full rounded-xl border border-border bg-background px-3 py-2 text-sm'

export default function AdminSourcingPage() {
  const [tab, setTab] = useState<'items' | 'orders' | 'settings'>('items')
  const [data, setData] = useState<Data | null>(null)
  const [q, setQ] = useState('')
  const [section, setSection] = useState('')
  const [orders, setOrders] = useState<Order[]>([])
  const [oFilter, setOFilter] = useState('open')
  const [st, setSt] = useState<Settings | null>(null)
  const [edit, setEdit] = useState<Item | null>(null)
  const [buy, setBuy] = useState<{ item: Item; qty: string; note: string } | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  const loadItems = useCallback(() => {
    const p = new URLSearchParams(); if (q.trim()) p.set('q', q.trim()); if (section) p.set('section', section)
    apiFetch<Data>(`/sourcing/admin/items?${p}`).then((d) => { setData(d); setSt((s) => s ?? d.settings) }).catch((e) => setMsg({ ok: false, text: e?.message || 'Ачаалж чадсангүй' }))
  }, [q, section])
  useEffect(() => { const t = setTimeout(loadItems, 250); return () => clearTimeout(t) }, [loadItems])
  const loadOrders = useCallback(() => { apiFetch<Order[]>(`/sourcing/admin/orders?status=${oFilter}`).then(setOrders).catch(() => setOrders([])) }, [oFilter])
  useEffect(() => { if (tab === 'orders') loadOrders() }, [tab, loadOrders])

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true); setMsg(null)
    try { await fn(); setMsg({ ok: true, text: ok }); return true }
    catch (e: any) { setMsg({ ok: false, text: e?.message || 'Алдаа гарлаа' }); return false }
    finally { setBusy(false) }
  }

  const groups = useMemo(() => {
    const m = new Map<string, { section: string; grp: string; note?: string; image?: string; image2?: string; items: Item[] }>()
    for (const it of data?.items || []) {
      const k = `${it.section}|${it.grp}`
      if (!m.has(k)) m.set(k, { section: it.section, grp: it.grp, note: it.grp_note, image: it.image, image2: it.image2, items: [] })
      m.get(k)!.items.push(it)
    }
    return [...m.values()]
  }, [data])

  const togglePub = (it: Item) => run(() => apiFetch(`/sourcing/admin/items/${it.id}`, { method: 'PATCH', body: JSON.stringify({ published: !it.published }) }), it.published ? 'Сайтаас нуулаа' : 'Сайтад гаргалаа').then((ok) => ok && loadItems())

  const doBuy = async () => {
    if (!buy) return
    let url: string | undefined
    const ok = await run(async () => {
      const r = await apiFetch<{ source_url?: string }>('/sourcing/admin/orders', { method: 'POST', body: JSON.stringify({ item_id: buy.item.id, qty: Number(buy.qty) || 1, note: buy.note }) })
      url = r?.source_url
    }, 'Худалдан авалтын бичлэг үүслээ — Таобао дээр захиалгаа хийнэ үү')
    if (ok) { setBuy(null); if (url) window.open(url, '_blank', 'noopener') }
  }

  const saveEdit = async () => {
    if (!edit) return
    const ok = await run(() => apiFetch(`/sourcing/admin/items/${edit.id}`, { method: 'PATCH', body: JSON.stringify({ name_mn: edit.name_mn, usage: edit.usage, unit: edit.unit, price_cny: edit.price_cny, source_url: edit.source_url, image: edit.image, price_note: edit.price_note }) }), 'Хадгаллаа')
    if (ok) { setEdit(null); loadItems() }
  }

  return (
    <div className="space-y-5 p-4 md:p-6">
      <AdminPageHeader title="Импортын бараа материал" description="Таобао нийлүүлэгчийн бараа: хайх, захиалах, сайтад «Захиалгаар нийлүүлнэ» хэсэгт гаргах" />

      <div className="flex flex-wrap gap-2">
        {([['items', 'Бараа хайх'], ['orders', 'Худалдан авалт, хүсэлт'], ['settings', 'Ханш, үнийн тохиргоо']] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`${btn} ${tab === k ? 'bg-orange-600 text-white' : 'border border-border bg-background'}`}>{l}</button>
        ))}
      </div>
      {msg && <div className={`rounded-xl px-4 py-2 text-sm ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>{msg.text}</div>}
      {data && data.settings.cny_rate == null && tab !== 'settings' && (
        <div className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">Юанийн ханш тохируулаагүй тул сайтад үнэ гарахгүй («Үнийн санал авах» гэж харагдана). «Ханш, үнийн тохиргоо» хэсэгт оруулна уу.</div>
      )}

      {tab === 'items' && (
        <>
          <div className="flex flex-col gap-2 md:flex-row">
            <label className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Хайх: бараа, хятад үг, дэлгүүр (жишээ нь усан суурь, 旗杆)" className={`${inp} pl-9`} />
            </label>
            <select value={section} onChange={(e) => setSection(e.target.value)} className={`${inp} md:w-72`}>
              <option value="">Бүх бүлэг ({data?.sections.reduce((a, s) => a + s.count, 0) ?? 0})</option>
              {data?.sections.map((s) => <option key={s.name} value={s.name}>{s.name} ({s.count})</option>)}
            </select>
          </div>

          {groups.map((g) => (
            <section key={`${g.section}|${g.grp}`} className="overflow-hidden rounded-2xl border border-border bg-card">
              <header className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3">
                <div><p className="text-xs text-muted-foreground">{g.section}</p><h2 className="text-lg font-bold">{g.grp}</h2></div>
                {g.items[0]?.keyword_zh && <a href={g.items[0].source_url} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-sm text-orange-700 hover:underline">{g.items[0].keyword_zh} <ExternalLink className="h-3.5 w-3.5" /></a>}
              </header>
              {[g.image, g.image2].filter(Boolean).map((src) => <img key={src} src={src} alt={g.grp} loading="lazy" className="block w-full border-y border-border bg-white" />)}
              {g.note && <p className="px-4 pt-3 text-sm text-muted-foreground">{g.note}</p>}
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-sm">
                  <thead className="text-left text-xs text-muted-foreground"><tr><th className="px-4 py-2">Бараа</th><th className="px-2 py-2">Дэлгүүр</th><th className="px-2 py-2 text-right">Үнэ</th><th className="px-2 py-2 text-right">Сайтын үнэ</th><th className="px-2 py-2">Сайтад</th><th className="px-4 py-2" /></tr></thead>
                  <tbody>
                    {g.items.map((it) => (
                      <tr key={it.id} className="border-t border-border align-top">
                        <td className="px-4 py-2">{it.name_mn}{it.price_note && <p className="mt-1 text-xs text-amber-700">{it.price_note}</p>}</td>
                        <td className="px-2 py-2"><span className="font-medium">{it.shop_name}</span><br /><span className="text-xs text-muted-foreground">{it.shop_place}{it.sales ? ` · ${it.sales} төлбөр` : ''}</span></td>
                        <td className="whitespace-nowrap px-2 py-2 text-right font-semibold">{yuan(it.price_cny)}</td>
                        <td className="whitespace-nowrap px-2 py-2 text-right">{money(it.price_mnt)}<span className="text-xs text-muted-foreground"> /{it.unit}</span></td>
                        <td className="px-2 py-2"><button onClick={() => togglePub(it)} disabled={busy} className={`rounded-full px-3 py-1 text-xs font-semibold ${it.published ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-600'}`}>{it.published ? 'Харагдана' : 'Нуусан'}</button></td>
                        <td className="whitespace-nowrap px-4 py-2 text-right">
                          <button onClick={() => setEdit({ ...it })} className="mr-2 text-xs text-muted-foreground hover:underline">Засах</button>
                          <button onClick={() => setBuy({ item: it, qty: '1', note: '' })} className={`${btn} bg-orange-600 px-3 py-1.5 text-white`}><ShoppingCart className="h-4 w-4" />Захиалах</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {g.items[0]?.usage && <details className="border-t border-border px-4 py-3 text-sm"><summary className="cursor-pointer font-medium">Хэрэглэх арга</summary><p className="mt-2 text-muted-foreground">{g.items[0].usage}</p></details>}
            </section>
          ))}
          {data && !groups.length && <p className="py-10 text-center text-muted-foreground">Илэрц олдсонгүй</p>}
        </>
      )}

      {tab === 'orders' && (
        <div className="space-y-3">
          <select value={oFilter} onChange={(e) => setOFilter(e.target.value)} className={`${inp} w-60`}>
            <option value="open">Нээлттэй</option>
            {Object.entries(ST).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
            <option value="">Бүгд</option>
          </select>
          <div className="overflow-x-auto rounded-2xl border border-border bg-card">
            <table className="w-full min-w-[820px] text-sm">
              <thead className="text-left text-xs text-muted-foreground"><tr><th className="px-4 py-2">Огноо</th><th className="px-2 py-2">Бараа</th><th className="px-2 py-2">Хэнээс</th><th className="px-2 py-2 text-right">Тоо</th><th className="px-2 py-2 text-right">Дүн</th><th className="px-2 py-2">Төлөв</th><th className="px-4 py-2" /></tr></thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id} className="border-t border-border align-top">
                    <td className="whitespace-nowrap px-4 py-2">{day(o.created_at)}</td>
                    <td className="px-2 py-2">{o.item_name}{o.shop_name && <p className="text-xs text-muted-foreground">{o.shop_name}</p>}{o.note && <p className="text-xs text-muted-foreground">«{o.note}»</p>}</td>
                    <td className="px-2 py-2">{o.source === 'customer' ? <>{o.customer_name}<br /><span className="text-xs">{o.customer_phone}</span></> : 'Админ'}</td>
                    <td className="px-2 py-2 text-right">{o.qty} {o.unit}</td>
                    <td className="whitespace-nowrap px-2 py-2 text-right">{yuan(o.price_cny == null ? null : o.price_cny * o.qty)}<br /><span className="text-xs text-muted-foreground">{money(o.est_total_mnt)}</span></td>
                    <td className="px-2 py-2"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${ST[o.status]?.[1]}`}>{ST[o.status]?.[0] || o.status}</span></td>
                    <td className="whitespace-nowrap px-4 py-2 text-right">
                      {o.source_url && <a href={o.source_url} target="_blank" rel="noopener" className="mr-2 text-xs text-orange-700 hover:underline">Таобао</a>}
                      {(NEXT[o.status] || []).map((n) => (
                        <button key={n} disabled={busy} onClick={() => run(() => apiFetch(`/sourcing/admin/orders/${o.id}`, { method: 'PATCH', body: JSON.stringify({ status: n }) }), 'Төлөв шинэчиллээ').then((ok) => ok && loadOrders())} className="ml-1 rounded-full border border-border px-2.5 py-1 text-xs">{ST[n][0]}</button>
                      ))}
                    </td>
                  </tr>
                ))}
                {!orders.length && <tr><td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">Бичлэг алга</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'settings' && st && (
        <div className="max-w-xl space-y-4 rounded-2xl border border-border bg-card p-5">
          <p className="text-sm text-muted-foreground">Сайтын үнэ = ¥ үнэ × ханш × (1 + карго%) × (1 + ашиг%), 100₮-өөр бүхэлчилнэ. Ханш хоосон бол сайтад «Үнийн санал авах» гэж харагдана.</p>
          <label className="block text-sm font-medium">1 юань = ? төгрөг<input type="number" step="0.01" value={st.cny_rate ?? ''} onChange={(e) => setSt({ ...st, cny_rate: e.target.value === '' ? null : Number(e.target.value) })} className={inp} /></label>
          <label className="block text-sm font-medium">Карго, гааль (%)<input type="number" value={st.cargo_pct} onChange={(e) => setSt({ ...st, cargo_pct: Number(e.target.value) })} className={inp} /></label>
          <label className="block text-sm font-medium">Ашиг (%) — хамгийн багадаа 20<input type="number" value={st.margin_pct} onChange={(e) => setSt({ ...st, margin_pct: Number(e.target.value) })} className={inp} /></label>
          <label className="block text-sm font-medium">Хүргэлтийн хугацаа<input value={st.lead_days} onChange={(e) => setSt({ ...st, lead_days: e.target.value })} className={inp} /></label>
          <button disabled={busy} onClick={() => run(() => apiFetch<Settings>('/sourcing/admin/settings', { method: 'PATCH', body: JSON.stringify(st) }).then(setSt), 'Тохиргоо хадгаллаа').then((ok) => ok && loadItems())} className={`${btn} bg-orange-600 text-white`}>Хадгалах</button>
        </div>
      )}

      {buy && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setBuy(null)}>
          <div className="w-full max-w-md space-y-3 rounded-2xl bg-background p-5" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold">Захиалах</h3>
            <p className="text-sm">{buy.item.grp} — {buy.item.name_mn}<br /><span className="text-muted-foreground">{buy.item.shop_name} · {yuan(buy.item.price_cny)} /{buy.item.unit}</span></p>
            <label className="block text-sm font-medium">Тоо хэмжээ ({buy.item.unit})<input type="number" min={1} value={buy.qty} onChange={(e) => setBuy({ ...buy, qty: e.target.value })} className={inp} /></label>
            <label className="block text-sm font-medium">Тэмдэглэл (хэмжээ, өнгө, аль захиалгад)<textarea value={buy.note} onChange={(e) => setBuy({ ...buy, note: e.target.value })} rows={3} className={inp} /></label>
            <p className="text-xs text-muted-foreground">Бичлэг үүсгээд Таобао хуудсыг шинэ цонхонд нээнэ. Төлбөрийг Таобао дээр өөрөө хийнэ.</p>
            <div className="flex justify-end gap-2"><button onClick={() => setBuy(null)} className={`${btn} border border-border`}>Болих</button><button disabled={busy} onClick={doBuy} className={`${btn} bg-orange-600 text-white`}>Бичлэг үүсгэж Таобао нээх</button></div>
          </div>
        </div>
      )}

      {edit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setEdit(null)}>
          <div className="max-h-[90vh] w-full max-w-lg space-y-3 overflow-y-auto rounded-2xl bg-background p-5" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold">Бараа засах</h3>
            <label className="block text-sm font-medium">Монгол нэр<input value={edit.name_mn} onChange={(e) => setEdit({ ...edit, name_mn: e.target.value })} className={inp} /></label>
            <label className="block text-sm font-medium">Хэрэглэх арга<textarea value={edit.usage || ''} onChange={(e) => setEdit({ ...edit, usage: e.target.value })} rows={4} className={inp} /></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm font-medium">¥ үнэ<input type="number" step="0.01" value={edit.price_cny ?? ''} onChange={(e) => setEdit({ ...edit, price_cny: e.target.value === '' ? null : Number(e.target.value) })} className={inp} /></label>
              <label className="block text-sm font-medium">Нэгж<input value={edit.unit} onChange={(e) => setEdit({ ...edit, unit: e.target.value })} className={inp} /></label>
            </div>
            <label className="block text-sm font-medium">Барааны яг холбоос (Таобао/1688)<input value={edit.source_url || ''} onChange={(e) => setEdit({ ...edit, source_url: e.target.value })} className={inp} /></label>
            <label className="block text-sm font-medium">Зургийн холбоос<input value={edit.image || ''} onChange={(e) => setEdit({ ...edit, image: e.target.value })} className={inp} /></label>
            <label className="block text-sm font-medium">Үнийн тэмдэглэл<input value={edit.price_note || ''} onChange={(e) => setEdit({ ...edit, price_note: e.target.value })} className={inp} /></label>
            <div className="flex justify-end gap-2"><button onClick={() => setEdit(null)} className={`${btn} border border-border`}>Болих</button><button disabled={busy} onClick={saveEdit} className={`${btn} bg-orange-600 text-white`}>Хадгалах</button></div>
          </div>
        </div>
      )}
    </div>
  )
}
