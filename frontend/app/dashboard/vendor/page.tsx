'use client'
import { useCallback, useEffect, useMemo, useState } from 'react'
import DashboardLayout from '@/components/layouts/DashboardLayout'
import { useRoleGuard } from '@/lib/use-role-guard'
import { VENDOR_MENU } from '@/config/sidebar-config'
import { apiFetch, API_URL } from '@/lib/api'

/**
 * Түнш үйлдвэрийн ажлын самбар.
 * BizPrint-ээс хуваарилсан ажил бүр: Шинэ → Хүлээж авсан → Үйлдвэрлэлд → Бэлэн.
 * Үйлдвэр үйлчлүүлэгчийн холбоо барих мэдээлэл, төлсөн үнийг харахгүй — зөвхөн хийх ажил, файл, өөрийн орлого.
 */

type Job = {
  id: string
  code: string
  created_at: string
  deadline: string | null
  priority: string
  notes: string | null
  product_name: string | null
  quantity: number | null
  file_url: string | null
  status: 'pending' | 'accepted' | 'in_production' | 'ready'
  group_id: string | null
  earnings: number
  items: Array<{
    id: string
    quantity: number
    name: string
    description: string | null
    artwork: { mode: string | null; note: string | null; files: Array<{ url: string; name: string | null }> } | null
  }>
  /** BizPrint-ийн бэлтгэсэн үйлдвэрлэлийн багц (biz3dsign ZIP, DXF, техник PDF) */
  production_files?: Array<{ url: string; name: string; created_at?: string }>
}

const STEPS: Record<Job['status'], { label: string; tone: string; next?: { to: Job['status']; label: string } }> = {
  pending: { label: 'Шинэ', tone: 'bg-amber-100 text-amber-800', next: { to: 'accepted', label: 'Хүлээж авах' } },
  accepted: { label: 'Хүлээж авсан', tone: 'bg-sky-100 text-sky-800', next: { to: 'in_production', label: 'Үйлдвэрлэлд оруулах' } },
  in_production: { label: 'Үйлдвэрлэлд', tone: 'bg-violet-100 text-violet-800', next: { to: 'ready', label: 'Бэлэн боллоо' } },
  ready: { label: 'Бэлэн', tone: 'bg-emerald-100 text-emerald-800' },
}

const TABS = [
  { key: 'new', label: 'Шинэ', match: (s: Job['status']) => s === 'pending' },
  { key: 'work', label: 'Хийгдэж буй', match: (s: Job['status']) => s === 'accepted' || s === 'in_production' },
  { key: 'done', label: 'Бэлэн', match: (s: Job['status']) => s === 'ready' },
  { key: 'all', label: 'Бүгд', match: () => true },
] as const

const ARTWORK: Record<string, string> = {
  ready: 'Эх файл хавсаргасан',
  later: 'Эх файл дараа ирнэ — BizPrint илгээнэ',
  chat: 'Эх файлыг BizPrint бэлтгэж илгээнэ',
  design: 'Загварыг BizPrint гаргаж илгээнэ',
}

const money = (n: number) => `${Math.round(n || 0).toLocaleString('en-US')}₮`
const day = (d: string) => { const x = new Date(d); return `${x.getMonth() + 1}-р сарын ${x.getDate()}` }
const fileHref = (u: string) => (/^https?:\/\//.test(u) ? u : `${API_URL}${u.startsWith('/') ? '' : '/'}${u}`)

function dueInfo(deadline: string | null) {
  if (!deadline) return null
  const days = Math.ceil((new Date(deadline).getTime() - Date.now()) / 86400000)
  if (days < 0) return { text: `${-days} хоног хоцорсон`, tone: 'bg-red-100 text-red-700' }
  if (days === 0) return { text: 'Өнөөдөр дуусна', tone: 'bg-red-100 text-red-700' }
  if (days <= 2) return { text: `${days} хоногийн дараа`, tone: 'bg-amber-100 text-amber-800' }
  return { text: `Хугацаа: ${day(deadline)}`, tone: 'bg-[var(--surface2)] text-[var(--text2)]' }
}

export default function VendorJobsPage() {
  const { user, loading: authLoading } = useRoleGuard(['vendor', 'admin'])
  const [jobs, setJobs] = useState<Job[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('new')
  const [busy, setBusy] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const data = await apiFetch<Job[]>('/orders/vendor/me')
      setJobs(Array.isArray(data) ? data : [])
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

  // Эхлээд шинэ ажил байхгүй бол хийгдэж буй руу шилжинэ
  useEffect(() => {
    if (!loading && tab === 'new' && !jobs.some((j) => j.status === 'pending') && jobs.some((j) => j.status !== 'ready')) setTab('work')
  }, [loading]) // eslint-disable-line react-hooks/exhaustive-deps

  const counts = useMemo(() => Object.fromEntries(TABS.map((t) => [t.key, jobs.filter((j) => t.match(j.status)).length])), [jobs])
  const monthEarnings = useMemo(() => {
    const now = new Date()
    return jobs
      .filter((j) => j.status === 'ready' && new Date(j.created_at).getMonth() === now.getMonth() && new Date(j.created_at).getFullYear() === now.getFullYear())
      .reduce((s, j) => s + j.earnings, 0)
  }, [jobs])
  const shown = jobs.filter((j) => TABS.find((t) => t.key === tab)!.match(j.status))

  const advance = async (job: Job) => {
    const next = STEPS[job.status].next
    if (!job.group_id || !next) return
    setBusy(job.id)
    try {
      await apiFetch(`/orders/vendor/groups/${job.group_id}/status`, { method: 'PATCH', body: JSON.stringify({ status: next.to }), headers: { 'Content-Type': 'application/json' } })
      setJobs((list) => list.map((j) => (j.id === job.id ? { ...j, status: next.to } : j)))
    } catch (e: any) {
      setError(e?.message || 'Төлөв шинэчилж чадсангүй')
    } finally {
      setBusy(null)
    }
  }

  return (
    <DashboardLayout navGroups={VENDOR_MENU} user={user || undefined}>
      <div className="mx-auto max-w-5xl space-y-4 px-4 py-4 md:px-6 md:py-6">
        {/* Тойм */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            { label: 'Шинэ ажил', value: String(counts.new || 0), hi: (counts.new || 0) > 0 },
            { label: 'Хийгдэж буй', value: String(counts.work || 0) },
            { label: 'Бэлэн болсон', value: String(counts.done || 0) },
            { label: 'Энэ сарын орлого', value: money(monthEarnings) },
          ].map((k) => (
            <div key={k.label} className={`rounded-2xl border p-4 ${k.hi ? 'border-[#D9531F] bg-[#D9531F]/5' : 'border-[var(--border)] bg-[var(--surface)]'}`}>
              <div className="text-xs text-[var(--text3)]">{k.label}</div>
              <div className={`mt-1 text-xl font-bold md:text-2xl ${k.hi ? 'text-[#D9531F]' : ''}`}>{k.value}</div>
            </div>
          ))}
        </div>

        {/* Шүүлт */}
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
        ) : shown.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border)] px-6 py-14 text-center">
            <div className="text-base font-semibold">{tab === 'new' ? 'Шинэ ажил алга' : 'Энд ажил алга'}</div>
            <p className="mt-1 text-sm text-[var(--text3)]">BizPrint танд ажил хуваарилмагц энд гарч, имэйлээр мэдэгдэнэ.</p>
          </div>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {shown.map((j) => {
              const step = STEPS[j.status]
              const due = j.status !== 'ready' ? dueInfo(j.deadline) : null
              const files = j.items.flatMap((i) => i.artwork?.files || [])
              const expanded = open === j.id
              return (
                <article key={j.id} className="flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold">#{j.code}</span>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${step.tone}`}>{step.label}</span>
                    {j.priority === 'urgent' || j.priority === 'high' ? <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">Яаралтай</span> : null}
                    {due && <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${due.tone}`}>{due.text}</span>}
                    <span className="ml-auto text-xs text-[var(--text3)]">{day(j.created_at)}</span>
                  </div>

                  <ul className="mt-3 space-y-1.5">
                    {(j.items.length ? j.items : [{ id: 'x', name: j.product_name || 'Бүтээгдэхүүн', quantity: j.quantity || 0, description: null, artwork: null }]).map((i) => (
                      <li key={i.id} className="text-sm">
                        <div className="flex items-baseline justify-between gap-3">
                          <span className="font-semibold">{i.name}</span>
                          <span className="shrink-0 font-semibold text-[#D9531F]">× {i.quantity}</span>
                        </div>
                        {expanded && i.description && <p className="mt-0.5 text-xs leading-relaxed text-[var(--text2)]">{i.description}</p>}
                        {expanded && i.artwork?.mode && <p className="mt-0.5 text-xs text-[var(--text3)]">{ARTWORK[i.artwork.mode] || i.artwork.mode}{i.artwork.note ? ` · ${i.artwork.note}` : ''}</p>}
                      </li>
                    ))}
                  </ul>

                  {expanded && j.notes && <p className="mt-2 rounded-xl bg-[var(--surface2)] px-3 py-2 text-xs text-[var(--text2)]">{j.notes}</p>}

                  {!!j.production_files?.length && (
                    <div className="mt-3 rounded-xl border border-[#FBD3C1] bg-[#FFF2EC] p-3">
                      <div className="text-xs font-semibold text-[#B8431A]">Үйлдвэрлэлийн багц — эндээс хийнэ</div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {j.production_files.map((f, k) => (
                          <a key={k} href={fileHref(f.url)} target="_blank" rel="noopener noreferrer" download
                            className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-[#D9531F] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#B8431A]">
                            <svg className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M12 4v12m0 0l-4-4m4 4l4-4M4 20h16" /></svg>
                            <span className="truncate">{f.name}</span>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  {(files.length > 0 || j.file_url) && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {files.map((f, k) => (
                        <a key={k} href={fileHref(f.url)} target="_blank" rel="noopener noreferrer" download
                          className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[var(--border)] px-3 py-1.5 text-xs font-medium hover:border-[#D9531F] hover:text-[#D9531F]">
                          <svg className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M12 4v12m0 0l-4-4m4 4l4-4M4 20h16" /></svg>
                          <span className="truncate">{f.name || `Файл ${k + 1}`}</span>
                        </a>
                      ))}
                      {!files.length && j.file_url && (
                        <a href={fileHref(j.file_url)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] px-3 py-1.5 text-xs font-medium hover:border-[#D9531F] hover:text-[#D9531F]">Эх файл татах</a>
                      )}
                    </div>
                  )}

                  <div className="mt-4 flex items-center gap-3 border-t border-[var(--border)] pt-3">
                    <div className="min-w-0">
                      <div className="text-[11px] text-[var(--text3)]">Таны орлого</div>
                      <div className="text-sm font-bold">{money(j.earnings)}</div>
                    </div>
                    <button onClick={() => setOpen(expanded ? null : j.id)} className="ml-auto rounded-full px-3 py-2 text-xs font-semibold text-[var(--text2)] hover:bg-[var(--surface2)]">
                      {expanded ? 'Хураах' : 'Дэлгэрэнгүй'}
                    </button>
                    {step.next && j.group_id ? (
                      <button onClick={() => advance(j)} disabled={busy === j.id}
                        className="rounded-full bg-[#D9531F] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#B8431A] disabled:opacity-60">
                        {busy === j.id ? '…' : step.next.label}
                      </button>
                    ) : j.status === 'ready' ? (
                      <span className="text-xs font-medium text-emerald-700">BizPrint хүргэлтэд гаргана</span>
                    ) : null}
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
