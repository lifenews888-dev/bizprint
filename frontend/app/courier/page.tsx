'use client'
import { useCallback, useEffect, useMemo, useState } from 'react'
import DashboardLayout from '@/components/layouts/DashboardLayout'
import { useRoleGuard } from '@/lib/use-role-guard'
import { COURIER_MENU } from '@/config/sidebar-config'
import { apiFetch } from '@/lib/api'
import { useOrderEvents } from '@/hooks/useOrderEvents'

/**
 * Хүргэгчийн самбар (утсанд зориулсан).
 * Админ захиалгыг «Хүргэлтэд гаргасан» болгомогц хамгийн сул хүргэгчид оноогдоно.
 * Хүргэгч: Авсан → Замд гарсан → Хүргэсэн (эсвэл хүргэж чадсангүй). Хүргэмэгц хөлс хэтэвчинд орно.
 */

type Job = {
  id: number
  code: string
  status: 'assigned' | 'picked_up' | 'on_the_way' | 'in_transit' | 'delivered' | 'failed' | 'pending' | 'cancelled'
  address: string
  district: string | null
  recipient_name: string | null
  recipient_phone: string | null
  note: string | null
  product_name: string | null
  quantity: number | null
  lat: number | null
  lng: number | null
  fee: number
  created_at: string
  updated_at: string
}

const STEP: Record<string, { label: string; tone: string; next?: { to: Job['status']; label: string } }> = {
  assigned: { label: 'Шинэ', tone: 'bg-amber-100 text-amber-800', next: { to: 'picked_up', label: 'Барааг авлаа' } },
  picked_up: { label: 'Авсан', tone: 'bg-sky-100 text-sky-800', next: { to: 'on_the_way', label: 'Замд гарлаа' } },
  on_the_way: { label: 'Замд', tone: 'bg-violet-100 text-violet-800', next: { to: 'delivered', label: 'Хүргэлээ' } },
  in_transit: { label: 'Замд', tone: 'bg-violet-100 text-violet-800', next: { to: 'delivered', label: 'Хүргэлээ' } },
  delivered: { label: 'Хүргэсэн', tone: 'bg-emerald-100 text-emerald-800' },
  failed: { label: 'Хүргэж чадаагүй', tone: 'bg-red-100 text-red-700' },
}

const money = (n: number) => `${Math.round(n || 0).toLocaleString('en-US')}₮`
const day = (d: string) => { const x = new Date(d); return `${x.getMonth() + 1}-р сарын ${x.getDate()}` }
const mapHref = (j: Job) =>
  j.lat && j.lng ? `https://www.google.com/maps/search/?api=1&query=${j.lat},${j.lng}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${j.address} Улаанбаатар`)}`

export default function CourierPage() {
  const { user, loading: authLoading } = useRoleGuard(['courier', 'admin'])
  const [active, setActive] = useState<Job[]>([])
  const [done, setDone] = useState<Job[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [tab, setTab] = useState<'active' | 'done'>('active')
  const [busy, setBusy] = useState<number | null>(null)
  const [failFor, setFailFor] = useState<number | null>(null)
  const [failNote, setFailNote] = useState('')

  const load = useCallback(async () => {
    try {
      const d = await apiFetch<{ active: Job[]; done: Job[] }>('/delivery/driver/board')
      setActive(d.active || [])
      setDone(d.done || [])
      setError('')
    } catch (e: any) {
      setError(e?.message || 'Хүргэлтүүдийг ачаалж чадсангүй')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (authLoading) return
    void load()
    const t = setInterval(() => { if (document.visibilityState === 'visible') void load() }, 30000)
    return () => clearInterval(t)
  }, [authLoading, load])

  // Шинэ хүргэлт оноогдох, захиалга өөрчлөгдөхөд шууд шинэчилнэ
  useOrderEvents({ rooms: user?.id ? [`user:${user.id}`] : [], onChange: () => { void load() }, enabled: !!user?.id })

  const today = useMemo(() => {
    const n = new Date()
    return done.filter((j) => { const x = new Date(j.updated_at); return x.toDateString() === n.toDateString() })
  }, [done])

  const move = async (j: Job, to: Job['status'], note?: string) => {
    setBusy(j.id)
    setError('')
    try {
      await apiFetch(`/delivery/${j.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: to, note }), headers: { 'Content-Type': 'application/json' } })
      setFailFor(null)
      setFailNote('')
      await load()
    } catch (e: any) {
      setError(e?.message || 'Төлөв шинэчилж чадсангүй')
    } finally {
      setBusy(null)
    }
  }

  const list = tab === 'active' ? active : done

  return (
    <DashboardLayout navGroups={COURIER_MENU} user={user || undefined}>
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-4 md:px-6 md:py-6">
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Хүргэх', value: String(active.length), hi: active.length > 0 },
            { label: 'Өнөөдөр хүргэсэн', value: String(today.length) },
            { label: 'Өнөөдрийн хөлс', value: money(today.reduce((s, j) => s + j.fee, 0)) },
          ].map((k) => (
            <div key={k.label} className={`rounded-2xl border p-3 md:p-4 ${k.hi ? 'border-[#0B57D0] bg-[#0B57D0]/5' : 'border-[var(--border)] bg-[var(--surface)]'}`}>
              <div className="text-[11px] text-[var(--text3)] md:text-xs">{k.label}</div>
              <div className={`mt-1 text-lg font-bold md:text-2xl ${k.hi ? 'text-[#0B57D0]' : ''}`}>{k.value}</div>
            </div>
          ))}
        </div>

        <div className="inline-flex gap-1 rounded-full bg-[var(--surface2)] p-1">
          {([['active', 'Хүргэх', active.length], ['done', 'Хүргэсэн', done.length]] as const).map(([k, label, n]) => (
            <button key={k} onClick={() => setTab(k)}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition ${tab === k ? 'bg-[var(--surface)] text-[#0B57D0] shadow-sm' : 'text-[var(--text3)]'}`}>
              {label}{n ? <span className="ml-1.5 text-xs opacity-70">{n}</span> : null}
            </button>
          ))}
        </div>

        {error && <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

        {loading ? (
          <div className="space-y-3">{[0, 1].map((i) => <div key={i} className="h-40 animate-pulse rounded-2xl bg-[var(--surface2)]" />)}</div>
        ) : list.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border)] px-6 py-14 text-center">
            <div className="text-base font-semibold">{tab === 'active' ? 'Одоогоор хүргэлт алга' : 'Хүргэсэн хүргэлт алга'}</div>
            <p className="mt-1 text-sm text-[var(--text3)]">Танд хүргэлт оноогдмогц энд гарч, мэдэгдэл ирнэ.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {list.map((j) => {
              const st = STEP[j.status] || { label: j.status, tone: 'bg-[var(--surface2)] text-[var(--text2)]' }
              return (
                <article key={j.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold">#{j.code}</span>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${st.tone}`}>{st.label}</span>
                    <span className="ml-auto text-xs text-[var(--text3)]">{day(j.created_at)}</span>
                  </div>

                  <div className="mt-3 text-base font-semibold leading-snug">{j.address || 'Хаяг тодорхойгүй — залгаж асуух'}</div>
                  {j.district && <div className="text-xs text-[var(--text3)]">{j.district}</div>}
                  <div className="mt-2 text-sm text-[var(--text2)]">
                    {j.recipient_name || 'Хүлээн авагч'}{j.product_name ? ` · ${j.product_name}${j.quantity ? ` × ${j.quantity}` : ''}` : ''}
                  </div>
                  {j.note && <p className="mt-2 rounded-xl bg-[var(--surface2)] px-3 py-2 text-xs text-[var(--text2)]">{j.note}</p>}

                  {tab === 'active' && (
                    <>
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        {j.recipient_phone ? (
                          <a href={`tel:${j.recipient_phone}`} className="flex items-center justify-center gap-2 rounded-full border border-[var(--border)] py-2.5 text-sm font-semibold hover:bg-[var(--surface2)]">
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden><path d="M3 5a2 2 0 012-2h3.28a1 1 0 01.95.68l1.5 4.49a1 1 0 01-.5 1.21l-2.26 1.13a11.04 11.04 0 005.52 5.52l1.13-2.26a1 1 0 011.21-.5l4.49 1.5a1 1 0 01.68.95V19a2 2 0 01-2 2h-1C9.72 21 3 14.28 3 6V5z" /></svg>
                            Залгах
                          </a>
                        ) : <span />}
                        <a href={mapHref(j)} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 rounded-full border border-[var(--border)] py-2.5 text-sm font-semibold hover:bg-[var(--surface2)]">
                          <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden><path d="M17.66 16.66L13.41 20.9a2 2 0 01-2.83 0l-4.24-4.24a8 8 0 1111.32 0z" /><path d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                          Газрын зураг
                        </a>
                      </div>

                      {failFor === j.id ? (
                        <div className="mt-3 space-y-2">
                          <textarea value={failNote} onChange={(e) => setFailNote(e.target.value)} rows={2} placeholder="Яагаад хүргэж чадсангүй? (утас аваагүй, хаяг буруу…)"
                            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-base" />
                          <div className="flex gap-2">
                            <button onClick={() => setFailFor(null)} className="flex-1 rounded-full border border-[var(--border)] py-2.5 text-sm font-semibold">Болих</button>
                            <button onClick={() => move(j, 'failed', failNote)} disabled={!failNote.trim() || busy === j.id}
                              className="flex-1 rounded-full bg-red-600 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Илгээх</button>
                          </div>
                        </div>
                      ) : st.next ? (
                        <div className="mt-3 flex items-center gap-2">
                          {(j.status === 'picked_up' || j.status === 'on_the_way' || j.status === 'in_transit') && (
                            <button onClick={() => { setFailFor(j.id); setFailNote('') }} className="rounded-full px-3 py-3 text-xs font-semibold text-[var(--text3)] hover:text-red-600">Чадсангүй</button>
                          )}
                          <button onClick={() => move(j, st.next!.to)} disabled={busy === j.id}
                            className="flex-1 rounded-full bg-[#0B57D0] py-3 text-sm font-semibold text-white hover:bg-[#0842A0] disabled:opacity-60">
                            {busy === j.id ? '…' : st.next.label}
                          </button>
                        </div>
                      ) : null}
                    </>
                  )}
                  {tab === 'done' && <div className="mt-3 text-xs text-[var(--text3)]">Хөлс: <span className="font-semibold text-[var(--text)]">{money(j.fee)}</span></div>}
                </article>
              )
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
