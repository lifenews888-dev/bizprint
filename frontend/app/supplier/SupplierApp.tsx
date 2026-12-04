'use client'
import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import DashboardLayout from '@/components/layouts/DashboardLayout'
import { SUPPLIER_MENU } from '@/config/sidebar-config'
import { apiFetch } from '@/lib/api'

/**
 * Нийлүүлэгч / тоног төхөөрөмж түрээслүүлэгчийн самбар (утсанд зориулсан).
 * BizPrint-ээс ирсэн хүсэлтийг хүлээн авч хүргэнэ; өөрийн бараа, машиныг үнэтэй нь бүртгэнэ.
 */

type Partner = { id: string; kind: 'material' | 'equipment' | 'both'; company_name: string; status: string; phone?: string }
type Me = {
  partner: Partner | null
  stats?: { new_requests: number; in_progress: number; unpaid: number; month_income: number }
  categories: Record<string, Record<string, string>>
  units: Record<string, string[]>
}
type Req = {
  id: string; kind: string; item_name: string; unit: string; qty: number; unit_price: number; total: number
  deliver_to?: string | null; needed_by?: string | null; rent_from?: string | null; rent_to?: string | null
  note?: string | null; partner_note?: string | null; status: string; created_at: string; vendor_name?: string | null; vendor_address?: string | null
}
type Item = { id: string; kind: string; category: string; name: string; unit: string; price: number; stock_qty: number | null; specs?: string | null; location?: string | null; active: boolean }

const money = (n: number) => `${Math.round(n || 0).toLocaleString('en-US')}₮`
const day = (d?: string | null) => { if (!d) return ''; const x = new Date(d); return `${x.getFullYear()}.${String(x.getMonth() + 1).padStart(2, '0')}.${String(x.getDate()).padStart(2, '0')}` }
const qtyFmt = (n: number) => (Number.isInteger(n) ? n.toLocaleString('en-US') : String(n))
const ST: Record<string, [string, string]> = {
  requested: ['Шинэ', 'bg-amber-100 text-amber-800'],
  accepted: ['Хүлээн авсан', 'bg-sky-100 text-sky-800'],
  delivered: ['Төлбөр хүлээж буй', 'bg-violet-100 text-violet-800'],
  paid: ['Төлөгдсөн', 'bg-emerald-100 text-emerald-800'],
  rejected: ['Татгалзсан', 'bg-red-100 text-red-700'],
  cancelled: ['Цуцлагдсан', 'bg-red-100 text-red-700'],
}
const card = 'rounded-2xl border border-[var(--border)] bg-[var(--surface)]'
const btn = 'inline-flex items-center justify-center rounded-full px-4 py-2 text-sm font-semibold transition disabled:opacity-50'
const inp = 'w-full rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 py-2.5 text-sm text-[var(--text)] outline-none focus:border-[#D9531F]'
const lbl = 'mb-1 block text-xs font-medium text-[var(--text3)]'
const EMPTY_ITEM = { id: '', kind: 'material', category: 'paper', name: '', unit: 'хуудас', price: '', stock_qty: '', specs: '', location: '', active: true }

export default function SupplierApp({ tab }: { tab: 'requests' | 'items' }) {
  const router = useRouter()
  const [user, setUser] = useState<{ full_name?: string; email?: string; role?: string } | undefined>(undefined)
  const [me, setMe] = useState<Me | null>(null)
  const [reqs, setReqs] = useState<Req[]>([])
  const [items, setItems] = useState<Item[]>([])
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [edit, setEdit] = useState<typeof EMPTY_ITEM | null>(null)
  const [apply, setApply] = useState({ company_name: '', kind: 'material', contact_name: '', phone: '', email: '', address: '', note: '' })

  useEffect(() => {
    const token = localStorage.getItem('access_token') || localStorage.getItem('token')
    if (!token) { router.push('/login?next=' + encodeURIComponent(window.location.pathname)); return }
    try { const u = JSON.parse(localStorage.getItem('user') || 'null'); if (u) setUser({ ...u, role: 'supplier' }) } catch {}
  }, [router])

  const load = useCallback(async () => {
    const m = await apiFetch<Me>('/supply/me').catch(() => null)
    setMe(m)
    if (m?.partner) {
      const [r, it] = await Promise.all([apiFetch<Req[]>('/supply/me/requests').catch(() => []), apiFetch<Item[]>('/supply/me/items').catch(() => [])])
      setReqs(r || []); setItems(it || [])
    }
  }, [])
  useEffect(() => { load() }, [load])

  const run = async (key: string, fn: () => Promise<unknown>, ok: string) => {
    setBusy(key); setMsg(null)
    try { await fn(); setMsg({ ok: true, text: ok }); await load(); return true }
    catch (e: any) { setMsg({ ok: false, text: e?.message || 'Алдаа гарлаа' }); return false }
    finally { setBusy('') }
  }

  const body = (() => {
    if (!me) return <p className="p-6 text-sm text-[var(--text3)]">Ачаалж байна…</p>

    if (!me.partner) {
      return (
        <div className="mx-auto max-w-xl space-y-4 p-4 sm:p-6">
          <div className={`${card} p-5`}>
            <span className="inline-block rounded-full bg-[#FFF2EC] px-3 py-1 text-xs font-semibold text-[#D9531F]">Түнш болох</span>
            <h1 className="mt-3 text-xl font-bold text-[var(--text)]">BizPrint-д бараа нийлүүлэх, тоног төхөөрөмж түрээслүүлэх</h1>
            <p className="mt-2 text-sm text-[var(--text2)]">Цаас, винил, баннер, бэх зэрэг материалаа эсвэл хэвлэгч, лазер, огтлогч машинаа бүртгүүлбэл BizPrint болон түнш үйлдвэрүүдийн захиалга танд шууд ирнэ. Төлбөрийг хүргэсний дараа шилжүүлнэ.</p>
          </div>
          <form className={`${card} grid gap-3 p-5 sm:grid-cols-2`} onSubmit={(e) => { e.preventDefault(); run('apply', () => apiFetch('/supply/apply', { method: 'POST', body: apply }), 'Хүсэлт илгээлээ — 1–2 ажлын өдөрт хариу өгнө') }}>
            <div className="sm:col-span-2"><label className={lbl} htmlFor="s-name">Байгууллагын нэр *</label><input id="s-name" required className={inp} value={apply.company_name} onChange={(e) => setApply({ ...apply, company_name: e.target.value })} /></div>
            <div className="sm:col-span-2">
              <span className={lbl}>Юу санал болгох вэ *</span>
              <div className="grid grid-cols-3 gap-2">
                {([['material', 'Бараа, материал'], ['equipment', 'Тоног төхөөрөмж'], ['both', 'Хоёулаа']] as const).map(([k, l]) => (
                  <button type="button" key={k} onClick={() => setApply({ ...apply, kind: k })} aria-pressed={apply.kind === k}
                    className={`rounded-xl border px-2 py-2.5 text-sm font-medium ${apply.kind === k ? 'border-[#D9531F] bg-[#FFF2EC] text-[#D9531F]' : 'border-[var(--border)] text-[var(--text2)]'}`}>{l}</button>
                ))}
              </div>
            </div>
            <div><label className={lbl} htmlFor="s-cn">Холбоо барих хүн</label><input id="s-cn" className={inp} value={apply.contact_name} onChange={(e) => setApply({ ...apply, contact_name: e.target.value })} /></div>
            <div><label className={lbl} htmlFor="s-ph">Утас *</label><input id="s-ph" required type="tel" className={inp} value={apply.phone} onChange={(e) => setApply({ ...apply, phone: e.target.value })} /></div>
            <div className="sm:col-span-2"><label className={lbl} htmlFor="s-addr">Агуулах / байршил</label><input id="s-addr" className={inp} value={apply.address} onChange={(e) => setApply({ ...apply, address: e.target.value })} /></div>
            <div className="sm:col-span-2"><label className={lbl} htmlFor="s-note">Товч танилцуулга</label><textarea id="s-note" rows={3} className={inp} value={apply.note} onChange={(e) => setApply({ ...apply, note: e.target.value })} placeholder="Ямар бараа, машин, хүчин чадал, хүргэлтийн нөхцөл" /></div>
            {msg && <p role="status" className={`sm:col-span-2 rounded-xl px-4 py-3 text-sm ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>{msg.text}</p>}
            <button disabled={!!busy} className={`${btn} sm:col-span-2 bg-[#D9531F] py-3 text-white hover:bg-[#B8431A]`}>Хүсэлт илгээх</button>
          </form>
        </div>
      )
    }

    const p = me.partner
    if (p.status !== 'active') {
      return (
        <div className="mx-auto max-w-xl p-4 sm:p-6">
          <div className={`${card} p-5`}>
            <h1 className="text-lg font-bold text-[var(--text)]">{p.company_name}</h1>
            <p className={`mt-3 rounded-xl px-4 py-3 text-sm ${p.status === 'pending' ? 'bg-amber-50 text-amber-800' : 'bg-red-50 text-red-700'}`}>
              {p.status === 'pending' ? 'Бүртгэл хянагдаж байна. Энэ хооронд бараа, тоног төхөөрөмжөө доор нэмж болно — идэвхжмэгц BizPrint-д харагдана.' : 'Түншлэл түр зогссон. BizPrint-тэй холбогдоно уу: 7200-0444.'}
            </p>
          </div>
          {p.status === 'pending' && <div className="mt-4">{itemsView()}</div>}
        </div>
      )
    }

    const open = reqs.filter((r) => ['requested', 'accepted'].includes(r.status))
    const rest = reqs.filter((r) => !['requested', 'accepted'].includes(r.status))
    return (
      <div className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Kpi label="Шинэ хүсэлт" value={String(me.stats?.new_requests || 0)} hot={(me.stats?.new_requests || 0) > 0} />
          <Kpi label="Хийгдэж буй" value={String(me.stats?.in_progress || 0)} />
          <Kpi label="Төлөгдөх" value={money(me.stats?.unpaid || 0)} />
          <Kpi label="Энэ сарын орлого" value={money(me.stats?.month_income || 0)} />
        </div>
        {msg && <div role="status" className={`rounded-xl px-4 py-3 text-sm ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>{msg.text}</div>}
        {tab === 'items' ? itemsView() : (
          <>
            <section>
              <h2 className="mb-2 text-sm font-bold text-[var(--text)]">Идэвхтэй</h2>
              {open.length === 0 && <p className={`${card} px-4 py-8 text-center text-sm text-[var(--text3)]`}>Шинэ хүсэлт алга. Бараа, машинаа бүрэн, үнэтэй нь бүртгэвэл хүсэлт ирнэ.</p>}
              <div className="space-y-3">{open.map((r) => reqCard(r))}</div>
            </section>
            {rest.length > 0 && (
              <section>
                <h2 className="mb-2 mt-6 text-sm font-bold text-[var(--text)]">Түүх</h2>
                <div className="space-y-3">{rest.map((r) => reqCard(r))}</div>
              </section>
            )}
          </>
        )}
      </div>
    )
  })()

  function reqCard(r: Req) {
    const st = ST[r.status] || [r.status, 'bg-slate-100 text-slate-700']
    const equip = r.kind === 'equipment'
    return (
      <div key={r.id} className={`${card} p-4`}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-[var(--text3)]">{equip ? 'Түрээс' : 'Нийлүүлэлт'} · {day(r.created_at)}</p>
            <p className="mt-0.5 font-semibold text-[var(--text)]">{r.item_name}</p>
            <p className="text-sm text-[var(--text2)]">{qtyFmt(r.qty)} {r.unit} × {money(r.unit_price)} = <b className="text-[var(--text)]">{money(r.total)}</b></p>
          </div>
          <span className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${st[1]}`}>{st[0]}</span>
        </div>
        <dl className="mt-3 grid gap-1 text-sm">
          {(r.vendor_name || r.deliver_to) && <div className="flex gap-2"><dt className="w-24 shrink-0 text-[var(--text3)]">{equip ? 'Хаана' : 'Хүргэх'}</dt><dd className="text-[var(--text)]">{[r.vendor_name, r.vendor_address, r.deliver_to].filter(Boolean).join(' · ')}</dd></div>}
          {r.needed_by && <div className="flex gap-2"><dt className="w-24 shrink-0 text-[var(--text3)]">Хугацаа</dt><dd className="text-[var(--text)]">{day(r.needed_by)}</dd></div>}
          {(r.rent_from || r.rent_to) && <div className="flex gap-2"><dt className="w-24 shrink-0 text-[var(--text3)]">Түрээс</dt><dd className="text-[var(--text)]">{day(r.rent_from)}{r.rent_to && r.rent_to !== r.rent_from ? ` – ${day(r.rent_to)}` : ''}</dd></div>}
          {r.note && <div className="flex gap-2"><dt className="w-24 shrink-0 text-[var(--text3)]">Тэмдэглэл</dt><dd className="text-[var(--text)]">{r.note}</dd></div>}
          {r.partner_note && <div className="flex gap-2"><dt className="w-24 shrink-0 text-[var(--text3)]">Таны хариу</dt><dd className="text-[var(--text2)]">{r.partner_note}</dd></div>}
        </dl>
        {r.status === 'requested' && (
          <div className="mt-4 flex gap-2">
            <button disabled={!!busy} onClick={() => { const n = window.prompt('Татгалзах шалтгаан (заавал биш)') ; if (n === null) return; run(`x${r.id}`, () => apiFetch(`/supply/me/requests/${r.id}`, { method: 'PATCH', body: { status: 'rejected', note: n } }), 'Татгалзлаа') }}
              className={`${btn} flex-1 border border-[var(--border)] text-[var(--text2)] hover:bg-[var(--surface2)]`}>Татгалзах</button>
            <button disabled={!!busy} onClick={() => run(`a${r.id}`, () => apiFetch(`/supply/me/requests/${r.id}`, { method: 'PATCH', body: { status: 'accepted' } }), 'Хүлээн авлаа')}
              className={`${btn} flex-[2] bg-[#D9531F] text-white hover:bg-[#B8431A]`}>Хүлээн авах</button>
          </div>
        )}
        {r.status === 'accepted' && (
          <button disabled={!!busy} onClick={() => run(`d${r.id}`, () => apiFetch(`/supply/me/requests/${r.id}`, { method: 'PATCH', body: { status: 'delivered' } }), equip ? 'Түрээс дууссаныг бүртгэлээ' : 'Хүргэснийг бүртгэлээ')}
            className={`${btn} mt-4 w-full bg-[#D9531F] text-white hover:bg-[#B8431A]`}>{equip ? 'Түрээс дууслаа' : 'Хүргэлээ'}</button>
        )}
      </div>
    )
  }

  function itemsView() {
    const kinds = me!.partner!.kind === 'both' ? ['material', 'equipment'] : [me!.partner!.kind]
    return (
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[var(--text)]">Бараа, тоног төхөөрөмж ({items.length})</h2>
          <button onClick={() => { const k = kinds[0]; setEdit({ ...EMPTY_ITEM, kind: k, category: Object.keys(me!.categories[k])[0], unit: me!.units[k][0] }) }} className={`${btn} bg-[#D9531F] text-white hover:bg-[#B8431A]`}>Нэмэх</button>
        </div>
        {edit && (
          <form className={`${card} grid gap-3 p-4 sm:grid-cols-2`} onSubmit={(e) => {
            e.preventDefault()
            const { id, ...dto } = edit
            run('save', () => apiFetch(id ? `/supply/me/items/${id}` : '/supply/me/items', { method: id ? 'PATCH' : 'POST', body: dto }), 'Хадгаллаа').then((ok) => { if (ok) setEdit(null) })
          }}>
            {kinds.length > 1 && (
              <div className="sm:col-span-2 grid grid-cols-2 gap-2">
                {kinds.map((k) => (
                  <button type="button" key={k} aria-pressed={edit.kind === k} onClick={() => setEdit({ ...edit, kind: k, category: Object.keys(me!.categories[k])[0], unit: me!.units[k][0] })}
                    className={`rounded-xl border py-2 text-sm font-medium ${edit.kind === k ? 'border-[#D9531F] bg-[#FFF2EC] text-[#D9531F]' : 'border-[var(--border)] text-[var(--text2)]'}`}>{k === 'material' ? 'Бараа, материал' : 'Тоног төхөөрөмж'}</button>
                ))}
              </div>
            )}
            <div className="sm:col-span-2"><label className={lbl} htmlFor="i-name">Нэр *</label><input id="i-name" required className={inp} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder={edit.kind === 'material' ? 'Мат цаас 300гр, SRA3' : 'Roland VG3-640 өргөн формат'} /></div>
            <div><label className={lbl} htmlFor="i-cat">Ангилал</label>
              <select id="i-cat" className={inp} value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })}>
                {Object.entries(me!.categories[edit.kind]).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-[1fr_6.5rem] gap-2">
              <div><label className={lbl} htmlFor="i-price">Үнэ (₮) *</label><input id="i-price" required inputMode="decimal" className={inp} value={edit.price} onChange={(e) => setEdit({ ...edit, price: e.target.value.replace(/[^\d.]/g, '') })} /></div>
              <div><label className={lbl} htmlFor="i-unit">Нэгж</label>
                <select id="i-unit" className={inp} value={edit.unit} onChange={(e) => setEdit({ ...edit, unit: e.target.value })}>
                  {me!.units[edit.kind].map((u) => <option key={u}>{u}</option>)}
                </select>
              </div>
            </div>
            {edit.kind === 'material' && <div><label className={lbl} htmlFor="i-stock">Үлдэгдэл</label><input id="i-stock" inputMode="decimal" className={inp} value={edit.stock_qty} onChange={(e) => setEdit({ ...edit, stock_qty: e.target.value.replace(/[^\d.]/g, '') })} placeholder="Хоосон = тодорхойгүй" /></div>}
            <div className={edit.kind === 'material' ? '' : 'sm:col-span-2'}><label className={lbl} htmlFor="i-loc">Байршил</label><input id="i-loc" className={inp} value={edit.location} onChange={(e) => setEdit({ ...edit, location: e.target.value })} /></div>
            <div className="sm:col-span-2"><label className={lbl} htmlFor="i-specs">Тодорхойлолт</label><textarea id="i-specs" rows={2} className={inp} value={edit.specs} onChange={(e) => setEdit({ ...edit, specs: e.target.value })} placeholder={edit.kind === 'material' ? 'Хэмжээ, жин, өнгө, брэнд' : 'Хамгийн их өргөн, нарийвчлал, операторын хамт эсэх'} /></div>
            <label className="flex items-center gap-2 text-sm text-[var(--text2)] sm:col-span-2"><input type="checkbox" checked={edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} />Идэвхтэй (BizPrint-д харагдана)</label>
            <div className="flex gap-2 sm:col-span-2">
              <button type="button" onClick={() => setEdit(null)} className={`${btn} flex-1 border border-[var(--border)] text-[var(--text2)]`}>Болих</button>
              <button disabled={!!busy} className={`${btn} flex-[2] bg-[#D9531F] text-white hover:bg-[#B8431A]`}>Хадгалах</button>
            </div>
          </form>
        )}
        {items.length === 0 && !edit && <p className={`${card} px-4 py-8 text-center text-sm text-[var(--text3)]`}>Одоогоор бүртгэлгүй. «Нэмэх» дарж эхний бараа, машинаа оруулна уу.</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          {items.map((it) => (
            <button key={it.id} onClick={() => setEdit({ id: it.id, kind: it.kind, category: it.category, name: it.name, unit: it.unit, price: String(it.price), stock_qty: it.stock_qty == null ? '' : String(it.stock_qty), specs: it.specs || '', location: it.location || '', active: it.active })}
              className={`${card} p-4 text-left transition hover:border-[#D9531F] ${it.active ? '' : 'opacity-60'}`}>
              <p className="text-xs text-[var(--text3)]">{me!.categories[it.kind]?.[it.category] || it.category}{it.active ? '' : ' · идэвхгүй'}</p>
              <p className="mt-0.5 font-semibold text-[var(--text)]">{it.name}</p>
              <p className="mt-1 text-sm"><b className="text-[#D9531F]">{money(it.price)}</b><span className="text-[var(--text3)]"> / {it.unit}</span>{it.stock_qty != null && <span className="text-[var(--text3)]"> · үлдэгдэл {qtyFmt(it.stock_qty)}</span>}</p>
            </button>
          ))}
        </div>
      </section>
    )
  }

  return <DashboardLayout navGroups={SUPPLIER_MENU} user={user}>{body}</DashboardLayout>
}

function Kpi({ label, value, hot }: { label: string; value: string; hot?: boolean }) {
  return (
    <div className={`rounded-2xl border p-3.5 ${hot ? 'border-[#FBD3C1] bg-[#FFF2EC]' : 'border-[var(--border)] bg-[var(--surface)]'}`}>
      <p className="text-xs text-[var(--text3)]">{label}</p>
      <p className={`mt-1 text-lg font-bold ${hot ? 'text-[#D9531F]' : 'text-[var(--text)]'}`}>{value}</p>
    </div>
  )
}
