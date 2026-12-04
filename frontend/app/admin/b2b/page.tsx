'use client'
import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '@/lib/api'
import { AdminPageHeader } from '@/components/admin/AdminPageHeader'

/**
 * Байгууллагын (B2B) данс — админ:
 *   өргөдөл идэвхжүүлэх, зээлийн хязгаар / нөхцөл / хөнгөлөлт, сарын нэхэмжлэх, «Төлбөр авсан»
 */

type Company = {
  id: string; name: string; registration_no?: string; status: string; payment_terms: string; discount_rate: number; credit_limit: number
  phone?: string; email?: string; address?: string; created_at: string; members: number; outstanding: number; overdue: number
  applicant?: { contact_name?: string; position?: string; industry?: string } | null
  month: { orders: number; total: number; paid: number; unpaid: number; due_date: string }
}
type Overview = { month: string; totals: { companies: number; pending: number; outstanding: number; overdue: number; month_total: number; month_unpaid: number }; companies: Company[] }
type Statement = {
  month: string; due_date: string
  company: { id: string; name: string; registration_no?: string; payment_terms: string; discount_rate: number; address?: string; phone?: string; email?: string }
  totals: { orders: number; total: number; paid: number; unpaid: number; discount: number }
  orders: Array<{ id: string; created_at: string; title: string; customer_name?: string; status: string; paid: boolean; total: number; discount: number; gross: number }>
}
type Member = { id: string; role: string; full_name?: string; email?: string; phone?: string; monthly_budget: number | null }

const money = (n: number) => `${Math.round(n || 0).toLocaleString('en-US')}₮`
const day = (d: string) => { const x = new Date(d); return `${x.getFullYear()}.${String(x.getMonth() + 1).padStart(2, '0')}.${String(x.getDate()).padStart(2, '0')}` }
const nowMonth = () => { const t = new Date(Date.now() + 8 * 3600_000); return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}` }
const shiftMonth = (k: string, d: number) => { const [y, m] = k.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1 + d, 1)); return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}` }
const monthLabel = (k: string) => { const [y, m] = k.split('-'); return `${y} оны ${Number(m)}-р сар` }
const TERMS: Record<string, string> = { prepaid: 'Урьдчилж төлөх', net_15: '15 хоног', net_30: '30 хоног', net_60: '60 хоног' }
const STATUS: Record<string, [string, string]> = {
  active: ['Идэвхтэй', 'bg-emerald-100 text-emerald-800'],
  pending: ['Өргөдөл', 'bg-amber-100 text-amber-800'],
  suspended: ['Хаагдсан', 'bg-red-100 text-red-700'],
}
const ROLE: Record<string, string> = { owner: 'Эзэн', manager: 'Менежер', buyer: 'Захиалагч' }
const btn = 'inline-flex items-center justify-center rounded-full px-4 py-2 text-sm font-semibold transition disabled:opacity-50'
const inp = 'w-full rounded-xl border border-border bg-background px-3 py-2 text-sm'

export default function AdminB2BPage() {
  const [month, setMonth] = useState(nowMonth())
  const [data, setData] = useState<Overview | null>(null)
  const [err, setErr] = useState('')
  const [filter, setFilter] = useState<'all' | 'pending' | 'unpaid'>('all')
  const [stmt, setStmt] = useState<Statement | null>(null)
  const [edit, setEdit] = useState<Partial<Company> & { isNew?: boolean } | null>(null)
  const [members, setMembers] = useState<Member[]>([])
  const [contact, setContact] = useState('')
  const [contactRole, setContactRole] = useState('owner')
  const [ref, setRef] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const load = useCallback(() => {
    apiFetch<Overview>(`/b2b/admin/overview?month=${month}`).then(setData).catch((e) => setErr(e?.message || 'Ачаалж чадсангүй'))
  }, [month])
  useEffect(() => { load() }, [load])

  const openStatement = async (id: string) => {
    setMsg(null); setRef('')
    setStmt(await apiFetch<Statement>(`/b2b/admin/companies/${id}/statement?month=${month}`).catch(() => null))
  }
  const openEdit = async (c: Company | null) => {
    setMsg(null); setContact('')
    if (!c) { setEdit({ isNew: true, name: '', status: 'active', payment_terms: 'net_30', discount_rate: 0, credit_limit: 0 }); setMembers([]); return }
    setEdit({ ...c })
    setMembers(await apiFetch<Member[]>(`/b2b/admin/companies/${c.id}/members`).catch(() => []))
  }

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true); setMsg(null)
    try { await fn(); setMsg({ ok: true, text: ok }); load(); return true }
    catch (e: any) { setMsg({ ok: false, text: e?.message || 'Алдаа гарлаа' }); return false }
    finally { setBusy(false) }
  }

  const saveEdit = () => {
    if (!edit) return
    const body = {
      name: edit.name, registrationNo: edit.registration_no, phone: edit.phone, email: edit.email, address: edit.address,
      status: edit.status, paymentTerms: edit.payment_terms, discountRate: Number(edit.discount_rate) || 0, creditLimit: Number(edit.credit_limit) || 0,
    }
    run(() => edit.isNew ? apiFetch('/b2b/companies', { method: 'POST', body }) : apiFetch(`/b2b/admin/companies/${edit.id}`, { method: 'PATCH', body }), 'Хадгаллаа')
      .then((ok) => { if (ok && edit.isNew) setEdit(null) })
  }

  const list = (data?.companies || []).filter((c) => filter === 'all' || (filter === 'pending' ? c.status === 'pending' : c.outstanding > 0))

  return (
    <div className="space-y-5">
      <AdminPageHeader title="Байгууллагын данс" description="Ажилтнууд нь дансаар захиалж, сарын эцэст нэг нэхэмжлэхээр төлдөг байгууллагууд. Нэхэмжлэхийн төлбөр орсон бол «Төлбөр авсан» дарна — и-баримт, комисс тэр үед бүртгэгдэнэ." />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-full border border-border bg-card p-1">
          <button aria-label="Өмнөх сар" onClick={() => setMonth((k) => shiftMonth(k, -1))} className="rounded-full px-3 py-1.5 text-sm hover:bg-muted">‹</button>
          <span className="min-w-[9rem] text-center text-sm font-semibold">{monthLabel(month)}</span>
          <button aria-label="Дараагийн сар" disabled={month >= nowMonth()} onClick={() => setMonth((k) => shiftMonth(k, 1))} className="rounded-full px-3 py-1.5 text-sm hover:bg-muted disabled:opacity-30">›</button>
        </div>
        <button onClick={() => openEdit(null)} className={`${btn} bg-[#D9531F] text-white hover:bg-[#B8431A]`}>Байгууллага нэмэх</button>
      </div>

      {err && <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{err}</div>}

      {data && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Байгууллага" value={String(data.totals.companies)} sub={data.totals.pending ? `${data.totals.pending} өргөдөл хүлээгдэж байна` : 'Шинэ өргөдөлгүй'} tone={data.totals.pending ? 'amber' : undefined} />
          <Stat label="Энэ сарын нэхэмжлэх" value={money(data.totals.month_total)} sub={`Төлөгдөөгүй ${money(data.totals.month_unpaid)}`} />
          <Stat label="Нийт төлөгдөөгүй" value={money(data.totals.outstanding)} sub="Бүх сарын" />
          <Stat label="Хугацаа хэтэрсэн" value={money(data.totals.overdue)} sub={data.totals.overdue ? 'Холбогдож авах' : 'Хэтэрсэн төлбөргүй'} tone={data.totals.overdue ? 'red' : undefined} />
        </div>
      )}

      <div className="flex gap-2 text-sm">
        {([['all', 'Бүгд'], ['pending', 'Өргөдөл'], ['unpaid', 'Төлөгдөөгүйтэй']] as const).map(([k, l]) => (
          <button key={k} onClick={() => setFilter(k)} className={`rounded-full px-3.5 py-1.5 font-medium ${filter === k ? 'bg-[#D9531F] text-white' : 'border border-border bg-card text-muted-foreground hover:bg-muted'}`}>{l}</button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="bg-muted text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Байгууллага</th><th className="px-4 py-3">Нөхцөл</th><th className="px-4 py-3">Зээл ашиглалт</th>
              <th className="px-4 py-3 text-right">{monthLabel(month)}</th><th className="px-4 py-3 text-right">Хэтэрсэн</th><th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {list.map((c) => {
              const pct = c.credit_limit > 0 ? Math.min(100, Math.round((c.outstanding / c.credit_limit) * 100)) : 0
              const st = STATUS[c.status] || [c.status, 'bg-slate-100 text-slate-700']
              return (
                <tr key={c.id} className="border-t border-border align-top">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2"><span className="font-semibold">{c.name}</span><span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${st[1]}`}>{st[0]}</span></div>
                    <div className="mt-0.5 text-xs text-muted-foreground">{c.registration_no || 'Регистргүй'} · {c.members} ажилтан{c.applicant?.contact_name ? ` · ${c.applicant.contact_name}${c.applicant.position ? `, ${c.applicant.position}` : ''}` : ''}{c.phone ? ` · ${c.phone}` : ''}</div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div className="font-medium">{TERMS[c.payment_terms] || c.payment_terms}</div>
                    <div className="text-muted-foreground">{c.discount_rate ? `${c.discount_rate}% хөнгөлөлт` : 'Хөнгөлөлтгүй'}</div>
                  </td>
                  <td className="w-56 px-4 py-3">
                    {c.credit_limit > 0 ? (
                      <>
                        <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className={`h-full rounded-full ${pct > 85 ? 'bg-red-500' : 'bg-[#D9531F]'}`} style={{ width: `${pct}%` }} /></div>
                        <div className="mt-1 text-xs text-muted-foreground">{money(c.outstanding)} / {money(c.credit_limit)}</div>
                      </>
                    ) : <span className="text-xs text-muted-foreground">Хязгаар тохируулаагүй</span>}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="font-semibold">{money(c.month.total)}</div>
                    <div className={`text-xs ${c.month.unpaid ? 'text-amber-700' : 'text-muted-foreground'}`}>{c.month.orders} захиалга{c.month.unpaid ? ` · ${money(c.month.unpaid)} үлдсэн` : ''}</div>
                  </td>
                  <td className={`px-4 py-3 text-right font-semibold ${c.overdue ? 'text-red-600' : 'text-muted-foreground'}`}>{c.overdue ? money(c.overdue) : '—'}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <button onClick={() => openStatement(c.id)} className={`${btn} border border-border px-3 py-1.5 text-xs hover:bg-muted`}>Нэхэмжлэх</button>
                    <button onClick={() => openEdit(c)} className={`${btn} ml-1 px-3 py-1.5 text-xs text-[#D9531F] hover:bg-[#FFF2EC]`}>{c.status === 'pending' ? 'Идэвхжүүлэх' : 'Нөхцөл'}</button>
                  </td>
                </tr>
              )
            })}
            {data && list.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">Байгууллага алга</td></tr>}
          </tbody>
        </table>
      </div>

      {/* Сарын нэхэмжлэх */}
      {stmt && (
        <Drawer onClose={() => setStmt(null)} title={`${stmt.company.name} — ${monthLabel(stmt.month)}`}>
          <div className="print:text-black" id="b2b-statement">
            <div className="text-xs text-muted-foreground">{stmt.company.registration_no ? `Регистр ${stmt.company.registration_no} · ` : ''}{TERMS[stmt.company.payment_terms]} · төлөх хугацаа {day(stmt.due_date)}</div>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <Stat label="Нийт" value={money(stmt.totals.total)} />
              <Stat label="Төлөгдсөн" value={money(stmt.totals.paid)} />
              <Stat label="Үлдэгдэл" value={money(stmt.totals.unpaid)} tone={stmt.totals.unpaid ? 'amber' : undefined} />
            </div>
            {stmt.totals.discount > 0 && <p className="mt-2 text-xs text-emerald-700">Хөнгөлөлт нийт {money(stmt.totals.discount)} ({stmt.company.discount_rate}%) — дүнд тусгагдсан</p>}
            <ul className="mt-4 divide-y divide-border rounded-xl border border-border">
              {stmt.orders.map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                  <div className="min-w-0">
                    <div className="truncate font-medium">{o.title}</div>
                    <div className="text-xs text-muted-foreground">{day(o.created_at)} · #{o.id.slice(0, 8).toUpperCase()}{o.customer_name ? ` · ${o.customer_name}` : ''}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${o.paid ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>{o.paid ? 'Төлөгдсөн' : 'Төлөгдөөгүй'}</span>
                    <span className="w-24 text-right font-semibold">{money(o.total)}</span>
                  </div>
                </li>
              ))}
              {stmt.orders.length === 0 && <li className="px-3 py-8 text-center text-sm text-muted-foreground">Энэ сард дансаар захиалга алга</li>}
            </ul>
          </div>
          {msg && <div role="status" className={`mt-4 rounded-xl px-4 py-3 text-sm ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>{msg.text}</div>}
          {stmt.totals.unpaid > 0 && (
            <div className="mt-4 space-y-2 rounded-xl bg-muted p-4">
              <label className="block text-xs font-medium text-muted-foreground" htmlFor="b2b-ref">Гүйлгээний утга / дансны хуулга (заавал биш)</label>
              <input id="b2b-ref" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="ХААН банк, 2027.01.12 гүйлгээ" className={inp} />
              <button disabled={busy} onClick={() => {
                if (!window.confirm(`${stmt.company.name}: ${money(stmt.totals.unpaid)} төлбөр орсныг бүртгэх үү? Захиалга бүрийн и-баримт, комисс одоо үүснэ.`)) return
                run(() => apiFetch(`/b2b/admin/companies/${stmt.company.id}/settle`, { method: 'POST', body: { month: stmt.month, ref } }), 'Төлбөр бүртгэгдлээ').then((ok) => { if (ok) openStatement(stmt.company.id) })
              }} className={`${btn} w-full bg-[#D9531F] text-white hover:bg-[#B8431A]`}>Төлбөр авсан — {money(stmt.totals.unpaid)}</button>
            </div>
          )}
          <button onClick={() => window.print()} className={`${btn} mt-3 w-full border border-border hover:bg-muted`}>Хэвлэх</button>
        </Drawer>
      )}

      {/* Нөхцөл, гишүүд */}
      {edit && (
        <Drawer onClose={() => setEdit(null)} title={edit.isNew ? 'Байгууллага нэмэх' : edit.name || 'Байгууллага'}>
          {edit.applicant && (edit.applicant.contact_name || edit.applicant.industry) && (
            <div className="mb-4 rounded-xl bg-muted px-4 py-3 text-xs">Өргөдөл: {edit.applicant.contact_name}{edit.applicant.position ? `, ${edit.applicant.position}` : ''}{edit.applicant.industry ? ` · ${edit.applicant.industry}` : ''}{edit.created_at ? ` · ${day(edit.created_at)}` : ''}</div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Нэр" className="sm:col-span-2"><input className={inp} value={edit.name || ''} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="Регистр (7 орон)"><input className={inp} inputMode="numeric" value={edit.registration_no || ''} onChange={(e) => setEdit({ ...edit, registration_no: e.target.value.replace(/\D/g, '').slice(0, 7) })} /></Field>
            <Field label="Төлөв">
              <select className={inp} value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}>
                <option value="active">Идэвхтэй</option><option value="pending">Өргөдөл (хүлээгдэж буй)</option><option value="suspended">Түр хаах</option>
              </select>
            </Field>
            <Field label="Төлбөрийн нөхцөл">
              <select className={inp} value={edit.payment_terms} onChange={(e) => setEdit({ ...edit, payment_terms: e.target.value })}>
                {Object.entries(TERMS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Field>
            <Field label="Зээлийн хязгаар (₮)"><input className={inp} inputMode="numeric" value={edit.credit_limit ? String(edit.credit_limit) : ''} onChange={(e) => setEdit({ ...edit, credit_limit: Number(e.target.value.replace(/\D/g, '')) || 0 })} placeholder="2000000" /></Field>
            <Field label="Хөнгөлөлт (%)"><input className={inp} inputMode="decimal" value={edit.discount_rate ? String(edit.discount_rate) : ''} onChange={(e) => setEdit({ ...edit, discount_rate: Number(e.target.value.replace(/[^\d.]/g, '')) || 0 })} placeholder="0" /></Field>
            <Field label="Утас"><input className={inp} value={edit.phone || ''} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} /></Field>
            <Field label="Имэйл"><input className={inp} value={edit.email || ''} onChange={(e) => setEdit({ ...edit, email: e.target.value })} /></Field>
            <Field label="Хаяг" className="sm:col-span-2"><input className={inp} value={edit.address || ''} onChange={(e) => setEdit({ ...edit, address: e.target.value })} /></Field>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Дансаар захиалахад «Идэвхтэй», урьдчилж төлөхөөс өөр нөхцөл, 0-ээс их хязгаар хэрэгтэй.</p>
          {msg && <div role="status" className={`mt-4 rounded-xl px-4 py-3 text-sm ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>{msg.text}</div>}
          <button disabled={busy} onClick={saveEdit} className={`${btn} mt-4 w-full bg-[#D9531F] text-white hover:bg-[#B8431A]`}>Хадгалах</button>

          {!edit.isNew && (
            <div className="mt-6">
              <h3 className="text-sm font-bold">Ажилтнууд</h3>
              <ul className="mt-2 divide-y divide-border rounded-xl border border-border">
                {members.map((m) => (
                  <li key={m.id} className="flex items-center justify-between px-3 py-2 text-sm">
                    <span className="truncate">{m.full_name || m.email}<span className="ml-2 text-xs text-muted-foreground">{m.phone || m.email}</span></span>
                    <span className="text-xs font-semibold text-muted-foreground">{ROLE[m.role] || m.role}</span>
                  </li>
                ))}
                {members.length === 0 && <li className="px-3 py-4 text-center text-xs text-muted-foreground">Ажилтангүй — эзнийг нэмнэ үү</li>}
              </ul>
              <div className="mt-2 flex gap-2">
                <input className={inp} value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Хэрэглэгчийн имэйл эсвэл утас" aria-label="Нэмэх хэрэглэгч" />
                <select className="rounded-xl border border-border bg-background px-2 text-sm" value={contactRole} onChange={(e) => setContactRole(e.target.value)} aria-label="Эрх">
                  <option value="owner">Эзэн</option><option value="manager">Менежер</option><option value="buyer">Захиалагч</option>
                </select>
                <button disabled={busy || !contact.trim()} onClick={() => run(() => apiFetch(`/b2b/admin/companies/${edit.id}/members`, { method: 'POST', body: { contact, role: contactRole } }), 'Нэмэгдлээ')
                  .then(async (ok) => { if (ok) { setContact(''); setMembers(await apiFetch<Member[]>(`/b2b/admin/companies/${edit.id}/members`).catch(() => [])) } })}
                  className={`${btn} shrink-0 bg-[#D9531F] text-white`}>Нэмэх</button>
              </div>
            </div>
          )}
        </Drawer>
      )}
    </div>
  )
}

function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: 'red' | 'amber' }) {
  return (
    <div className={`rounded-2xl border p-4 ${tone === 'red' ? 'border-red-200 bg-red-50' : tone === 'amber' ? 'border-amber-200 bg-amber-50' : 'border-border bg-card'}`}>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={`mt-1 text-lg font-bold ${tone === 'red' ? 'text-red-700' : ''}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-muted-foreground">{sub}</div>}
    </div>
  )
}

function Field({ label, children, className = '' }: { label: string; children: React.ReactNode; className?: string }) {
  return <label className={`block ${className}`}><span className="mb-1 block text-xs font-medium text-muted-foreground">{label}</span>{children}</label>
}

function Drawer({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div className="h-full w-full max-w-lg overflow-y-auto bg-card p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} aria-label="Хаах" className="rounded-full p-1.5 text-muted-foreground hover:bg-muted">
            <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
