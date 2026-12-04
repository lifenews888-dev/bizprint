'use client'
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { apiFetch } from '@/lib/api'
import EbarimtReceiptBox from '@/components/checkout/EbarimtReceiptBox'
import { useOrderEvents } from '@/hooks/useOrderEvents'

/**
 * «Миний захиалга» — захиалга бүр одоо аль шатанд (төлбөр → загвар → үйлдвэрлэл → хүргэлт),
 * надаас юу хүлээж байгааг (төлөх, загвар батлах, файл оруулах) нэг дор харуулна.
 */

type Step = { key: string; label: string; state: 'done' | 'active' | 'waiting' | 'skipped'; detail?: string }
type Progress = {
  id: string
  code: string
  created_at: string
  title: string
  total: number
  status: string
  payment_status: string
  headline: string
  steps: Step[]
  action: { kind: string; label: string; href: string } | null
}
type Item = { id: string; quantity: number; total_price: number; specs?: { product_name?: string; description?: string; artwork?: { mode?: string; files?: Array<{ url: string; name?: string }> } } }

const money = (n: number) => `${Math.round(n || 0).toLocaleString('en-US')}₮`
const day = (d: string) => { const x = new Date(d); return `${x.getFullYear()}.${String(x.getMonth() + 1).padStart(2, '0')}.${String(x.getDate()).padStart(2, '0')}` }
const ACTIVE_DONE = ['delivered', 'completed', 'cancelled']
const ARTWORK: Record<string, string> = { ready: 'Файл илгээсэн', later: 'Файл хүлээгдэж байна', chat: 'BizPrint файл бэлтгэнэ', design: 'BizPrint загвар гаргана' }

function Stepper({ steps }: { steps: Step[] }) {
  return (
    <ol className="mt-4 flex items-start">
      {steps.map((s, i) => {
        const dot = s.state === 'done' ? 'bg-[#0B57D0] text-white' : s.state === 'active' ? 'border-2 border-[#0B57D0] bg-[var(--surface)] text-[#0B57D0]' : 'border-2 border-[var(--border)] bg-[var(--surface)] text-[var(--text3)]'
        const line = steps[i + 1] && (steps[i + 1].state === 'done' || steps[i + 1].state === 'active') ? 'bg-[#0B57D0]' : 'bg-[var(--border)]'
        return (
          <li key={s.key} className="relative flex flex-1 flex-col items-center text-center">
            {i < steps.length - 1 && <span className={`absolute left-1/2 top-3 h-0.5 w-full ${line}`} aria-hidden />}
            <span className={`relative z-10 flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${dot}`}>
              {s.state === 'done' ? (
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24" aria-hidden><path d="M5 13l4 4L19 7" /></svg>
              ) : i + 1}
            </span>
            <span className={`mt-1.5 px-0.5 text-[11px] leading-tight ${s.state === 'active' ? 'font-semibold text-[#0B57D0]' : s.state === 'done' ? 'text-[var(--text)]' : 'text-[var(--text3)]'}`}>{s.label}</span>
          </li>
        )
      })}
    </ol>
  )
}

export default function MyOrdersPage() {
  const [list, setList] = useState<Progress[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [tab, setTab] = useState<'active' | 'done'>('active')
  const [open, setOpen] = useState<string | null>(null)
  const [items, setItems] = useState<Record<string, Item[]>>({})
  const [userId, setUserId] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const d = await apiFetch<Progress[]>('/orders/my/progress')
      setList(Array.isArray(d) ? d : [])
      setError('')
    } catch (e: any) {
      setError(e?.message || 'Захиалгуудыг ачаалж чадсангүй')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
    try { setUserId(JSON.parse(localStorage.getItem('user') || 'null')?.id || null) } catch {}
  }, [load])
  useOrderEvents({ rooms: userId ? [`user:${userId}`] : [], onChange: () => { void load() }, enabled: !!userId })

  const toggle = async (id: string) => {
    if (open === id) { setOpen(null); return }
    setOpen(id)
    if (!items[id]) {
      const o = await apiFetch<{ items?: Item[] }>(`/orders/${id}`).catch(() => null)
      setItems((m) => ({ ...m, [id]: o?.items || [] }))
    }
  }

  const active = list.filter((o) => !ACTIVE_DONE.includes(o.status))
  const done = list.filter((o) => ACTIVE_DONE.includes(o.status))
  const shown = tab === 'active' ? active : done
  const waitingOnMe = active.filter((o) => o.action && o.action.kind !== 'track')

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-4 md:px-6 md:py-6">
      {waitingOnMe.length > 0 && (
        <div className="rounded-2xl border border-[#0B57D0] bg-[#0B57D0]/5 px-4 py-3 text-sm">
          <span className="font-semibold text-[#0B57D0]">{waitingOnMe.length} захиалга таныг хүлээж байна</span>
          <span className="text-[var(--text2)]"> — доорх цэнхэр товчоор үргэлжлүүлнэ үү.</span>
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <div className="inline-flex gap-1 rounded-full bg-[var(--surface2)] p-1">
          {([['active', 'Явцад', active.length], ['done', 'Дууссан', done.length]] as const).map(([k, label, n]) => (
            <button key={k} onClick={() => setTab(k)}
              className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition ${tab === k ? 'bg-[var(--surface)] text-[#0B57D0] shadow-sm' : 'text-[var(--text3)]'}`}>
              {label}{n ? <span className="ml-1.5 text-xs opacity-70">{n}</span> : null}
            </button>
          ))}
        </div>
        <Link href="/shop" className="whitespace-nowrap rounded-full bg-[#0B57D0] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0842A0]">+ Захиалах</Link>
      </div>

      {error && <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      {loading ? (
        <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-44 animate-pulse rounded-2xl bg-[var(--surface2)]" />)}</div>
      ) : shown.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border)] px-6 py-14 text-center">
          <div className="text-base font-semibold">{tab === 'active' ? 'Явагдаж буй захиалга алга' : 'Дууссан захиалга алга'}</div>
          <p className="mt-1 text-sm text-[var(--text3)]">Нэрийн хуудаснаас фасадны туг хүртэл — үнээ бодоод шууд захиална.</p>
          <Link href="/shop" className="mt-4 inline-block rounded-full bg-[#0B57D0] px-5 py-2.5 text-sm font-semibold text-white">Бүтээгдэхүүн үзэх</Link>
        </div>
      ) : (
        <div className="space-y-3">
          {shown.map((o) => {
            const expanded = open === o.id
            const paid = ['paid', 'completed'].includes(o.payment_status)
            return (
              <article key={o.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold">{o.title}</div>
                    <div className="mt-0.5 text-xs text-[var(--text3)]">#{o.code} · {day(o.created_at)}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-bold">{money(o.total)}</div>
                    <div className={`text-[11px] font-semibold ${paid ? 'text-emerald-700' : 'text-amber-700'}`}>{paid ? 'Төлөгдсөн' : 'Төлөгдөөгүй'}</div>
                  </div>
                </div>

                {o.status !== 'cancelled' && <Stepper steps={o.steps} />}
                <p className={`mt-3 text-sm ${o.status === 'cancelled' ? 'text-red-700' : 'text-[var(--text2)]'}`}>{o.headline}</p>

                {expanded && (
                  <div className="mt-3 space-y-2 border-t border-[var(--border)] pt-3">
                    {(items[o.id] || []).map((i) => (
                      <div key={i.id} className="text-sm">
                        <div className="flex justify-between gap-3">
                          <span className="font-medium">{i.specs?.product_name || 'Бүтээгдэхүүн'}</span>
                          <span className="shrink-0 text-[var(--text2)]">× {i.quantity}</span>
                        </div>
                        {i.specs?.description && <p className="text-xs text-[var(--text3)]">{i.specs.description}</p>}
                        {i.specs?.artwork?.mode && <p className="text-xs text-[var(--text3)]">{ARTWORK[i.specs.artwork.mode] || i.specs.artwork.mode}</p>}
                      </div>
                    ))}
                    {!items[o.id] && <div className="h-10 animate-pulse rounded-xl bg-[var(--surface2)]" />}
                    {paid && <EbarimtReceiptBox orderId={o.id} />}
                    {paid && (
                      <Link href="/dashboard/customer/invoices" className="text-xs font-semibold text-[#0B57D0]">Нэхэмжлэх харах</Link>
                    )}
                  </div>
                )}

                <div className="mt-3 flex items-center gap-2">
                  <button onClick={() => toggle(o.id)} className="rounded-full px-3 py-2 text-xs font-semibold text-[var(--text2)] hover:bg-[var(--surface2)]">
                    {expanded ? 'Хураах' : 'Дэлгэрэнгүй'}
                  </button>
                  {o.action && (
                    <Link href={o.action.href}
                      className={`ml-auto rounded-full px-5 py-2.5 text-sm font-semibold ${o.action.kind === 'track' ? 'border border-[var(--border)] hover:bg-[var(--surface2)]' : 'bg-[#0B57D0] text-white hover:bg-[#0842A0]'}`}>
                      {o.action.label}
                    </Link>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
