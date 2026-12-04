'use client'
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { apiFetch } from '@/lib/api'

/**
 * Байгууллагын данс — ажилтнууд нэг данснаас захиалж, сарын эцэст нэг нэхэмжлэхээр төлнө.
 * Эзэн, менежер: батлах хүсэлт, ажилтнууд, сарын төсөв. Худалдан авагч: өөрийн захиалга, төсөв.
 */

type Account = {
  member: { id: string; role: string; monthly_budget: number | null; month_spent: number; requires_approval: boolean } | null
  company?: { id: string; name: string; registration_no?: string; status: string; payment_terms: string; net_days: number; discount_rate: number; credit_limit: number; outstanding: number; available: number }
  can_order_on_account?: boolean
  blocked_reason?: string | null
}
type Row = { id: string; created_at: string; product_name?: string; total_price: number; status: string; payment_status?: string; customer_name?: string; mine: boolean }
type Orders = { month: string; scope: 'company' | 'mine'; due_date: string; totals: { orders: number; total: number; paid: number; unpaid: number; awaiting_approval: number }; orders: Row[] }
type Approval = { id: string; order_id: string; created_at: string; total_price: number; title: string; customer_name?: string }
type Member = { id: string; role: string; monthly_budget: number | null; requires_approval: boolean; can_place_order: boolean; full_name?: string; email?: string; phone?: string; month_spent: number; you: boolean }

const money = (n: number) => `${Math.round(n || 0).toLocaleString('en-US')}₮`
const day = (d: string) => { const x = new Date(d); return `${x.getFullYear()}.${String(x.getMonth() + 1).padStart(2, '0')}.${String(x.getDate()).padStart(2, '0')}` }
const monthLabel = (k: string) => { const [y, m] = k.split('-'); return `${y} оны ${Number(m)}-р сар` }
const shiftMonth = (k: string, d: number) => { const [y, m] = k.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1 + d, 1)); return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}` }
const nowMonth = () => { const t = new Date(Date.now() + 8 * 3600_000); return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}` }
const ROLE: Record<string, string> = { owner: 'Эзэн', manager: 'Менежер', buyer: 'Захиалагч' }
const TERMS: Record<string, string> = { prepaid: 'Урьдчилж төлөх', net_15: '15 хоногт', net_30: '30 хоногт', net_60: '60 хоногт' }
const STATUS: Record<string, [string, string]> = {
  draft: ['Батлалт хүлээж буй', 'bg-amber-50 text-amber-700'],
  cancelled: ['Цуцлагдсан', 'bg-red-50 text-red-700'],
  delivered: ['Хүргэгдсэн', 'bg-emerald-50 text-emerald-700'],
  completed: ['Дууссан', 'bg-emerald-50 text-emerald-700'],
}
const card = 'rounded-2xl border border-[var(--border)] bg-[var(--surface)]'
const btn = 'inline-flex items-center justify-center rounded-full px-4 py-2 text-sm font-semibold transition disabled:opacity-50'

export default function B2BAccountPage() {
  const [acct, setAcct] = useState<Account | null>(null)
  const [month, setMonth] = useState(nowMonth())
  const [orders, setOrders] = useState<Orders | null>(null)
  const [approvals, setApprovals] = useState<Approval[]>([])
  const [members, setMembers] = useState<Member[]>([])
  const [busy, setBusy] = useState('')
  const [tick, setTick] = useState(0)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [form, setForm] = useState({ contact: '', role: 'buyer', monthlyBudget: '', requiresApproval: true })

  const isManager = !!acct?.member && ['owner', 'manager'].includes(acct.member.role)

  const loadAccount = useCallback(async () => {
    const a = await apiFetch<Account>('/b2b/me/account').catch(() => ({ member: null }) as Account)
    setAcct(a)
    if (a.member && ['owner', 'manager'].includes(a.member.role)) {
      const [ap, mm] = await Promise.all([
        apiFetch<Approval[]>('/b2b/me/approvals').catch(() => []),
        apiFetch<Member[]>('/b2b/me/members').catch(() => []),
      ])
      setApprovals(ap || [])
      setMembers(mm || [])
    }
  }, [])

  useEffect(() => { loadAccount() }, [loadAccount])
  useEffect(() => {
    if (!acct?.member) return
    apiFetch<Orders>(`/b2b/me/orders?month=${month}`).then(setOrders).catch(() => setOrders(null))
  }, [acct?.member, month, tick])

  const act = async (key: string, fn: () => Promise<unknown>, ok: string) => {
    setBusy(key); setMsg(null)
    try { await fn(); setMsg({ ok: true, text: ok }); await loadAccount(); setTick((t) => t + 1); return true }
    catch (e: any) { setMsg({ ok: false, text: e?.message || 'Алдаа гарлаа' }); return false }
    finally { setBusy('') }
  }

  if (!acct) return <div className="p-6 text-sm text-[var(--text3)]">Ачаалж байна…</div>

  if (!acct.member || !acct.company) {
    return (
      <div className="mx-auto max-w-2xl p-4 sm:p-6">
        <div className={`${card} p-6 sm:p-8`}>
          <span className="inline-block rounded-full bg-[#FFF2EC] px-3 py-1 text-xs font-semibold text-[#D9531F]">Байгууллагын данс</span>
          <h1 className="mt-3 text-2xl font-bold text-[var(--text)]">Ажилтнууд тань нэг данснаас захиалаг</h1>
          <ul className="mt-4 space-y-2 text-sm text-[var(--text2)]">
            <li>Урьдчилж төлөхгүй — сарын эцэст нэг нэхэмжлэх, байгууллагын нэр дээр и-баримт</li>
            <li>Ажилтан бүрт сарын төсөв, менежерийн батлалт тохируулна</li>
            <li>Тогтмол харилцагчид тусгай хөнгөлөлт</li>
          </ul>
          <p className="mt-4 text-sm text-[var(--text3)]">Танай байгууллага бүртгэлтэй бол эзэн эсвэл менежерээс таныг нэмэхийг хүснэ үү.</p>
          <Link href="/b2b" className={`${btn} mt-5 bg-[#D9531F] text-white hover:bg-[#B8431A]`}>Байгууллагын данс нээх</Link>
        </div>
      </div>
    )
  }

  const c = acct.company
  const m = acct.member
  const used = c.credit_limit > 0 ? Math.min(100, Math.round((c.outstanding / c.credit_limit) * 100)) : 0
  const budgetLeft = m.monthly_budget ? Math.max(0, m.monthly_budget - m.month_spent) : null

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 sm:p-6">
      {/* Толгой */}
      <div className={`${card} p-5`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text3)]">Байгууллагын данс</p>
            <h1 className="mt-1 text-xl font-bold text-[var(--text)]">{c.name}</h1>
            <p className="mt-0.5 text-sm text-[var(--text3)]">{c.registration_no ? `Регистр ${c.registration_no} · ` : ''}{ROLE[m.role] || m.role}</p>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${c.status === 'active' ? 'bg-emerald-50 text-emerald-700' : c.status === 'pending' ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-700'}`}>
            {c.status === 'active' ? 'Идэвхтэй' : c.status === 'pending' ? 'Хянагдаж байна' : 'Түр хаагдсан'}
          </span>
        </div>
        {c.status === 'pending' && (
          <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">Өргөдлийг тань хүлээн авлаа. Манай ажилтан холбогдож зээлийн хязгаар, төлбөрийн нөхцөлийг тохируулсны дараа дансаар захиалах боломжтой болно.</p>
        )}
        {c.status === 'active' && !acct.can_order_on_account && acct.blocked_reason && (
          <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">{acct.blocked_reason}</p>
        )}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="col-span-2 rounded-xl bg-[var(--surface2)] p-4">
            <p className="text-xs text-[var(--text3)]">Боломжит үлдэгдэл</p>
            <p className="mt-1 text-2xl font-bold text-[var(--text)]">{money(c.available)}</p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--border)]" aria-label={`Ашигласан ${used}%`}>
              <div className={`h-full rounded-full ${used > 85 ? 'bg-red-500' : 'bg-[#D9531F]'}`} style={{ width: `${used}%` }} />
            </div>
            <p className="mt-1.5 text-xs text-[var(--text3)]">Төлөгдөөгүй {money(c.outstanding)} / хязгаар {money(c.credit_limit)}</p>
          </div>
          <div className="rounded-xl bg-[var(--surface2)] p-4">
            <p className="text-xs text-[var(--text3)]">Төлбөрийн нөхцөл</p>
            <p className="mt-1 text-base font-bold text-[var(--text)]">{TERMS[c.payment_terms] || c.payment_terms}</p>
            <p className="mt-0.5 text-xs text-[var(--text3)]">{c.discount_rate > 0 ? `${c.discount_rate}% хөнгөлөлт` : 'Хөнгөлөлтгүй'}</p>
          </div>
          <div className="rounded-xl bg-[var(--surface2)] p-4">
            <p className="text-xs text-[var(--text3)]">Таны энэ сар</p>
            <p className="mt-1 text-base font-bold text-[var(--text)]">{money(m.month_spent)}</p>
            <p className="mt-0.5 text-xs text-[var(--text3)]">{budgetLeft === null ? 'Төсвийн хязгааргүй' : `Төсвөөс үлдсэн ${money(budgetLeft)}`}</p>
          </div>
        </div>
        {acct.can_order_on_account && (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Link href="/shop" className={`${btn} bg-[#D9531F] text-white hover:bg-[#B8431A]`}>Захиалга өгөх</Link>
            <span className="text-xs text-[var(--text3)]">Төлбөрийн алхамд «Байгууллагын данс» автоматаар сонгогдоно{m.requires_approval ? ' · таны захиалгыг менежер батална' : ''}</span>
          </div>
        )}
      </div>

      {msg && <div role="status" className={`rounded-xl px-4 py-3 text-sm ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>{msg.text}</div>}

      {/* Батлах хүсэлт */}
      {isManager && approvals.length > 0 && (
        <section className={`${card} p-5`}>
          <h2 className="text-base font-bold text-[var(--text)]">Батлах хүсэлт <span className="ml-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-700">{approvals.length}</span></h2>
          <ul className="mt-3 divide-y divide-[var(--border)]">
            {approvals.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--text)]">{a.title}</p>
                  <p className="text-xs text-[var(--text3)]">{a.customer_name || 'Ажилтан'} · {day(a.created_at)} · #{a.order_id.slice(0, 8).toUpperCase()}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="mr-1 text-sm font-bold text-[var(--text)]">{money(a.total_price)}</span>
                  <button disabled={!!busy} onClick={() => act(`r${a.id}`, () => apiFetch(`/b2b/me/approvals/${a.id}/reject`, { method: 'POST', body: {} }), 'Татгалзлаа — захиалга цуцлагдсан')} className={`${btn} border border-[var(--border)] text-[var(--text2)] hover:bg-[var(--surface2)]`}>Татгалзах</button>
                  <button disabled={!!busy} onClick={() => act(`a${a.id}`, () => apiFetch(`/b2b/me/approvals/${a.id}/approve`, { method: 'POST', body: {} }), 'Батлагдлаа — ажил эхэллээ')} className={`${btn} bg-[#D9531F] text-white hover:bg-[#B8431A]`}>Батлах</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Сарын захиалга */}
      <section className={`${card} p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-[var(--text)]">{orders?.scope === 'mine' ? 'Миний захиалга' : 'Байгууллагын захиалга'}</h2>
          <div className="flex items-center gap-1">
            <button aria-label="Өмнөх сар" onClick={() => setMonth((k) => shiftMonth(k, -1))} className="rounded-full p-2 text-[var(--text2)] hover:bg-[var(--surface2)]">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" viewBox="0 0 24 24"><path d="M15 19l-7-7 7-7" /></svg>
            </button>
            <span className="min-w-[9rem] text-center text-sm font-semibold text-[var(--text)]">{monthLabel(month)}</span>
            <button aria-label="Дараагийн сар" disabled={month >= nowMonth()} onClick={() => setMonth((k) => shiftMonth(k, 1))} className="rounded-full p-2 text-[var(--text2)] hover:bg-[var(--surface2)] disabled:opacity-30">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" /></svg>
            </button>
          </div>
        </div>
        {orders && (
          <>
            <div className="mt-4 grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-[var(--surface2)] p-3"><p className="text-xs text-[var(--text3)]">Нийт</p><p className="mt-0.5 font-bold text-[var(--text)]">{money(orders.totals.total)}</p></div>
              <div className="rounded-xl bg-[var(--surface2)] p-3"><p className="text-xs text-[var(--text3)]">Төлөгдөөгүй</p><p className={`mt-0.5 font-bold ${orders.totals.unpaid > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>{money(orders.totals.unpaid)}</p></div>
              <div className="rounded-xl bg-[var(--surface2)] p-3"><p className="text-xs text-[var(--text3)]">Төлөх хугацаа</p><p className="mt-0.5 font-bold text-[var(--text)]">{day(orders.due_date)}</p></div>
            </div>
            {orders.orders.length === 0 ? (
              <p className="py-8 text-center text-sm text-[var(--text3)]">Энэ сард дансаар захиалга алга</p>
            ) : (
              <ul className="mt-3 divide-y divide-[var(--border)]">
                {orders.orders.map((o) => {
                  const st = o.payment_status === 'paid' ? ['Төлөгдсөн', 'bg-emerald-50 text-emerald-700'] : STATUS[o.status] || ['Ажил явж байна', 'bg-sky-50 text-sky-700']
                  return (
                    <li key={o.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[var(--text)]">{o.product_name || 'Захиалга'}</p>
                        <p className="text-xs text-[var(--text3)]">{day(o.created_at)} · #{o.id.slice(0, 8).toUpperCase()}{orders.scope === 'company' && o.customer_name ? ` · ${o.customer_name}` : ''}</p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-2">
                        <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${st[1]}`}>{st[0]}</span>
                        <span className={`text-right text-sm font-bold sm:w-24 ${o.status === 'cancelled' ? 'text-[var(--text3)] line-through' : 'text-[var(--text)]'}`}>{money(o.total_price)}</span>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </>
        )}
      </section>

      {/* Ажилтнууд */}
      {isManager && (
        <section className={`${card} p-5`}>
          <h2 className="text-base font-bold text-[var(--text)]">Ажилтнууд</h2>
          <p className="mt-0.5 text-xs text-[var(--text3)]">Сарын төсөв хоосон бол хязгааргүй. «Батлалттай» бол захиалга менежер батласны дараа эхэлнэ.</p>
          <ul className="mt-3 divide-y divide-[var(--border)]">
            {members.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--text)]">{u.full_name || u.email}{u.you ? ' (та)' : ''}</p>
                  <p className="text-xs text-[var(--text3)]">{ROLE[u.role] || u.role} · {u.phone || u.email} · энэ сар {money(u.month_spent)}{u.monthly_budget ? ` / ${money(u.monthly_budget)}` : ''}</p>
                </div>
                {u.role !== 'owner' && !u.you && (
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="flex items-center gap-1.5 text-xs text-[var(--text2)]">
                      <input type="checkbox" checked={u.requires_approval} disabled={!!busy}
                        onChange={(e) => act(`m${u.id}`, () => apiFetch(`/b2b/me/members/${u.id}`, { method: 'PATCH', body: { requiresApproval: e.target.checked } }), 'Хадгаллаа')} />
                      Батлалттай
                    </label>
                    <button disabled={!!busy} onClick={() => {
                      const v = window.prompt('Сарын төсөв (₮, хоосон = хязгааргүй)', u.monthly_budget ? String(u.monthly_budget) : '')
                      if (v === null) return
                      act(`b${u.id}`, () => apiFetch(`/b2b/me/members/${u.id}`, { method: 'PATCH', body: { monthlyBudget: v.trim() ? Number(v.replace(/\D/g, '')) : null } }), 'Төсөв шинэчлэгдлээ')
                    }} className={`${btn} border border-[var(--border)] px-3 py-1.5 text-xs text-[var(--text2)] hover:bg-[var(--surface2)]`}>Төсөв</button>
                    <button disabled={!!busy} onClick={() => { if (window.confirm(`${u.full_name || u.email}-г хасах уу?`)) act(`d${u.id}`, () => apiFetch(`/b2b/me/members/${u.id}`, { method: 'DELETE' }), 'Хаслаа') }}
                      className={`${btn} px-3 py-1.5 text-xs text-red-600 hover:bg-red-50`}>Хасах</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
          <form className="mt-4 grid gap-2 rounded-xl bg-[var(--surface2)] p-4 sm:grid-cols-[1fr_auto_8rem_auto_auto] sm:items-center"
            onSubmit={(e) => {
              e.preventDefault()
              act('add', () => apiFetch('/b2b/me/members', { method: 'POST', body: { contact: form.contact, role: form.role, monthlyBudget: form.monthlyBudget ? Number(form.monthlyBudget.replace(/\D/g, '')) : null, requiresApproval: form.requiresApproval } }), 'Ажилтан нэмэгдлээ')
                .then((done) => { if (done) setForm((f) => ({ ...f, contact: '', monthlyBudget: '' })) })
            }}>
            <input required value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} placeholder="Имэйл эсвэл утас" aria-label="Ажилтны имэйл эсвэл утас"
              className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)]" />
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} aria-label="Эрх" className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)]">
              <option value="buyer">Захиалагч</option>
              {acct.member.role === 'owner' && <option value="manager">Менежер</option>}
            </select>
            <input value={form.monthlyBudget} onChange={(e) => setForm({ ...form, monthlyBudget: e.target.value })} inputMode="numeric" placeholder="Сарын төсөв" aria-label="Сарын төсөв"
              className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)]" />
            <label className="flex items-center gap-1.5 text-xs text-[var(--text2)]"><input type="checkbox" checked={form.requiresApproval} onChange={(e) => setForm({ ...form, requiresApproval: e.target.checked })} />Батлалттай</label>
            <button disabled={!!busy} className={`${btn} bg-[#D9531F] text-white hover:bg-[#B8431A]`}>Нэмэх</button>
          </form>
          <p className="mt-2 text-xs text-[var(--text3)]">Ажилтан эхлээд bizprint.mn-д бүртгүүлсэн байх ёстой.</p>
        </section>
      )}
    </div>
  )
}
