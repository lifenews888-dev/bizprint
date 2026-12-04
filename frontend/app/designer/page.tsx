'use client'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import DashboardLayout from '@/components/layouts/DashboardLayout'
import { useRoleGuard } from '@/lib/use-role-guard'
import { DESIGNER_MENU } from '@/config/sidebar-config'
import { apiFetch } from '@/lib/api'

/**
 * Дизайнерын «Ажлууд» самбар.
 * «Загвар гаргуулах» сонгосон захиалга баталгаажмагц энд «Чөлөөт ажил» болж гарна.
 * Дизайнер «Авах» дарж өөртөө авна → хувилбар илгээнэ → үйлчлүүлэгч батлахад хөлс хэтэвчинд орно.
 */

type Job = {
  id: string
  code: string
  status: string
  product_name: string | null
  requirements: string | null
  deadline: string | null
  design_fee: number
  current_version: number
  preview_url: string | null
  customer_name: string | null
  created_at: string
  updated_at: string
}

const STATUS: Record<string, { label: string; tone: string; hint?: string }> = {
  pending: { label: 'Чөлөөт', tone: 'bg-amber-100 text-amber-800' },
  assigned: { label: 'Эхлээгүй', tone: 'bg-sky-100 text-sky-800', hint: 'Анхны хувилбараа оруулна уу' },
  in_progress: { label: 'Хийж байна', tone: 'bg-sky-100 text-sky-800' },
  under_review: { label: 'Үйлчлүүлэгч хянаж байна', tone: 'bg-violet-100 text-violet-800' },
  revision_requested: { label: 'Засвар хүссэн', tone: 'bg-red-100 text-red-700', hint: 'Үйлчлүүлэгчийн тайлбарыг уншаад шинэ хувилбар оруулна уу' },
  updated_version: { label: 'Шинэ хувилбар илгээсэн', tone: 'bg-violet-100 text-violet-800' },
  zoom_scheduled: { label: 'Zoom товлосон', tone: 'bg-sky-100 text-sky-800' },
  approved: { label: 'Батлагдсан', tone: 'bg-emerald-100 text-emerald-800' },
  in_production: { label: 'Үйлдвэрлэлд', tone: 'bg-emerald-100 text-emerald-800' },
  rejected: { label: 'Цуцлагдсан', tone: 'bg-[var(--surface2)] text-[var(--text3)]' },
}
const DONE = ['approved', 'in_production', 'rejected']
const NEEDS_ME = ['assigned', 'in_progress', 'revision_requested']

const TABS = [
  { key: 'open', label: 'Чөлөөт ажил' },
  { key: 'mine', label: 'Миний ажил' },
  { key: 'done', label: 'Дууссан' },
] as const

const money = (n: number) => `${Math.round(n || 0).toLocaleString('en-US')}₮`
const day = (d: string) => { const x = new Date(d); return `${x.getMonth() + 1}-р сарын ${x.getDate()}` }

export default function DesignerJobsPage() {
  const router = useRouter()
  const { user, loading: authLoading } = useRoleGuard(['designer', 'admin'])
  const [open, setOpen] = useState<Job[]>([])
  const [mine, setMine] = useState<Job[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('open')
  const [busy, setBusy] = useState<string | null>(null)
  const [more, setMore] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const d = await apiFetch<{ open: Job[]; mine: Job[] }>('/design-requests/board/me')
      setOpen(d.open || [])
      setMine(d.mine || [])
      setError('')
    } catch (e: any) {
      setError(e?.message || 'Ажлуудыг ачаалж чадсангүй')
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

  // Чөлөөт ажил байхгүй бол өөрийн ажил руу
  useEffect(() => {
    if (!loading && tab === 'open' && !open.length && mine.some((j) => !DONE.includes(j.status))) setTab('mine')
  }, [loading]) // eslint-disable-line react-hooks/exhaustive-deps

  const active = mine.filter((j) => !DONE.includes(j.status))
  const done = mine.filter((j) => DONE.includes(j.status))
  const list = tab === 'open' ? open : tab === 'mine' ? active : done
  const month = useMemo(() => {
    const n = new Date()
    return mine
      .filter((j) => ['approved', 'in_production'].includes(j.status) && new Date(j.updated_at).getMonth() === n.getMonth() && new Date(j.updated_at).getFullYear() === n.getFullYear())
      .reduce((s, j) => s + j.design_fee, 0)
  }, [mine])

  const claim = async (j: Job) => {
    setBusy(j.id)
    setError('')
    try {
      await apiFetch(`/design-requests/${j.id}/claim`, { method: 'PATCH' })
      router.push(`/designer/approval?id=${j.id}`)
    } catch (e: any) {
      setError(e?.message || 'Авч чадсангүй')
      void load()
    } finally {
      setBusy(null)
    }
  }

  const counts = { open: open.length, mine: active.length, done: done.length }

  return (
    <DashboardLayout navGroups={DESIGNER_MENU} user={user || undefined}>
      <div className="mx-auto max-w-5xl space-y-4 px-4 py-4 md:px-6 md:py-6">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            { label: 'Чөлөөт ажил', value: String(open.length), hi: open.length > 0 },
            { label: 'Надаас хүлээж буй', value: String(active.filter((j) => NEEDS_ME.includes(j.status)).length) },
            { label: 'Хянагдаж буй', value: String(active.filter((j) => !NEEDS_ME.includes(j.status)).length) },
            { label: 'Энэ сарын хөлс', value: money(month) },
          ].map((k) => (
            <div key={k.label} className={`rounded-2xl border p-4 ${k.hi ? 'border-[#D9531F] bg-[#D9531F]/5' : 'border-[var(--border)] bg-[var(--surface)]'}`}>
              <div className="text-xs text-[var(--text3)]">{k.label}</div>
              <div className={`mt-1 text-xl font-bold md:text-2xl ${k.hi ? 'text-[#D9531F]' : ''}`}>{k.value}</div>
            </div>
          ))}
        </div>

        <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
          <div className="inline-flex gap-1 rounded-full bg-[var(--surface2)] p-1">
            {TABS.map((t) => (
              <button key={t.key} onClick={() => setTab(t.key)}
                className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition ${tab === t.key ? 'bg-[var(--surface)] text-[#D9531F] shadow-sm' : 'text-[var(--text3)]'}`}>
                {t.label}{counts[t.key] ? <span className="ml-1.5 text-xs opacity-70">{counts[t.key]}</span> : null}
              </button>
            ))}
          </div>
        </div>

        {error && <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

        {loading ? (
          <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-32 animate-pulse rounded-2xl bg-[var(--surface2)]" />)}</div>
        ) : list.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border)] px-6 py-14 text-center">
            <div className="text-base font-semibold">{tab === 'open' ? 'Чөлөөт ажил алга' : 'Энд ажил алга'}</div>
            <p className="mt-1 text-sm text-[var(--text3)]">Үйлчлүүлэгч «Загвар гаргуулах» сонгож захиалмагц энд гарч, мэдэгдэл ирнэ.</p>
          </div>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {list.map((j) => {
              const st = STATUS[j.status] || { label: j.status, tone: 'bg-[var(--surface2)] text-[var(--text2)]' }
              const expanded = more === j.id
              const req = j.requirements || ''
              return (
                <article key={j.id} className="flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold">#{j.code}</span>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${st.tone}`}>{st.label}</span>
                    {j.current_version > 0 && <span className="rounded-full bg-[var(--surface2)] px-2.5 py-0.5 text-xs text-[var(--text2)]">v{j.current_version}</span>}
                    <span className="ml-auto text-xs text-[var(--text3)]">{day(j.created_at)}</span>
                  </div>
                  <h3 className="mt-3 text-sm font-semibold">{j.product_name || 'Загвар'}</h3>
                  {req && (
                    <p className={`mt-1 whitespace-pre-line text-xs leading-relaxed text-[var(--text2)] ${expanded ? '' : 'line-clamp-3'}`}>{req}</p>
                  )}
                  {req.length > 160 && (
                    <button onClick={() => setMore(expanded ? null : j.id)} className="mt-1 self-start text-xs font-semibold text-[#D9531F]">{expanded ? 'Хураах' : 'Бүгдийг унших'}</button>
                  )}
                  {st.hint && tab === 'mine' && <p className="mt-2 rounded-xl bg-[var(--surface2)] px-3 py-2 text-xs text-[var(--text2)]">{st.hint}</p>}

                  <div className="mt-4 flex items-center gap-3 border-t border-[var(--border)] pt-3">
                    <div>
                      <div className="text-[11px] text-[var(--text3)]">Хөлс</div>
                      <div className="text-sm font-bold">{money(j.design_fee)}</div>
                    </div>
                    {j.deadline && <div className="text-xs text-[var(--text3)]">Хугацаа: {day(j.deadline)}</div>}
                    <div className="ml-auto">
                      {tab === 'open' ? (
                        <button onClick={() => claim(j)} disabled={busy === j.id}
                          className="rounded-full bg-[#D9531F] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#B8431A] disabled:opacity-60">
                          {busy === j.id ? '…' : 'Авах'}
                        </button>
                      ) : (
                        <button onClick={() => router.push(`/designer/approval?id=${j.id}`)}
                          className={`rounded-full px-5 py-2.5 text-sm font-semibold ${NEEDS_ME.includes(j.status) ? 'bg-[#D9531F] text-white hover:bg-[#B8431A]' : 'border border-[var(--border)] hover:bg-[var(--surface2)]'}`}>
                          {NEEDS_ME.includes(j.status) ? (j.current_version ? 'Шинэ хувилбар' : 'Ажиллах') : 'Нээх'}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
