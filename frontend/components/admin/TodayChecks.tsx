'use client'
import { useState } from 'react'
import Link from 'next/link'

/** Админы нүүр: «Өнөөдөр хийх» — захиалга гацсан алхам бүр, дотор нь захиалгууд */

export type OverviewItem = { order_id: string; code: string; title: string; who: string | null; since: string | null; note?: string | null }
export type OverviewCheck = { key: string; label: string; hint: string; tone: 'red' | 'amber' | 'blue'; count: number; items: OverviewItem[]; href?: string }

const TONE = {
  red: { dot: 'bg-red-500', badge: 'bg-red-100 text-red-700' },
  amber: { dot: 'bg-amber-500', badge: 'bg-amber-100 text-amber-800' },
  blue: { dot: 'bg-[#0B57D0]', badge: 'bg-[#EEF4FF] text-[#0B57D0]' },
}
const PAY: Record<string, string> = { cash: 'бэлэн', bank: 'данс', invoice: 'нэхэмжлэх' }

function ago(iso: string | null) {
  if (!iso) return ''
  const ms = Date.now() - new Date(iso).getTime()
  const h = Math.round(ms / 3600000)
  if (ms < 0) { const d = Math.ceil(-ms / 86400000); return `${d} хоногийн дараа` }
  if (h < 1) return 'саяхан'
  if (h < 24) return `${h} цаг`
  return `${Math.round(h / 24)} хоног`
}

export default function TodayChecks({ checks, loading }: { checks: OverviewCheck[]; loading: boolean }) {
  const active = checks.filter((c) => c.count > 0)
  const [open, setOpen] = useState<string | null>(null)
  const order = { red: 0, amber: 1, blue: 2 }
  const list = [...active].sort((a, b) => order[a.tone] - order[b.tone])

  return (
    <div className="rounded-2xl border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-4 py-3 sm:px-5">
        <h2 className="text-[15px] font-semibold text-foreground">Өнөөдөр хийх</h2>
        <span className="text-[13px] text-muted-foreground">{active.reduce((s, c) => s + c.count, 0)} зүйл</span>
      </div>
      {loading && !checks.length ? (
        <div className="space-y-2 p-4">{[0, 1, 2].map((i) => <div key={i} className="h-12 animate-pulse rounded-xl bg-muted" />)}</div>
      ) : list.length === 0 ? (
        <p className="px-5 py-8 text-center text-[14px] text-muted-foreground">Гацсан зүйл алга — бүх захиалга хэвийн явж байна.</p>
      ) : (
        <ul className="divide-y divide-border">
          {list.map((c) => {
            const t = TONE[c.tone]
            const isOpen = open === c.key
            return (
              <li key={c.key}>
                <button onClick={() => setOpen(isOpen ? null : c.key)} aria-expanded={isOpen}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50 sm:px-5">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${t.dot}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-medium text-foreground">{c.label}</span>
                    {isOpen && <span className="mt-0.5 block text-[12.5px] text-muted-foreground">{c.hint}</span>}
                  </span>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${t.badge}`}>{c.count}</span>
                  <svg className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${isOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden><path d="M6 9l6 6 6-6" /></svg>
                </button>
                {isOpen && (
                  <div className="bg-muted/30 px-4 pb-3 sm:px-5">
                    {c.items.map((it, i) => (
                      <Link key={`${it.order_id}-${i}`} href={it.order_id ? `/admin/orders?id=${it.order_id}` : '/admin/orders'}
                        className="flex items-center gap-3 rounded-xl px-2 py-2 text-[13px] hover:bg-card">
                        <span className="font-mono font-semibold text-foreground">#{it.code}</span>
                        <span className="min-w-0 flex-1 truncate text-muted-foreground">
                          {[it.title, it.who, it.note ? PAY[it.note] || it.note : null].filter(Boolean).join(' · ')}
                        </span>
                        <span className="shrink-0 text-[12px] text-muted-foreground">{ago(it.since)}</span>
                      </Link>
                    ))}
                    <div className="flex items-center gap-4 px-2 pt-1 text-[12.5px]">
                      {c.count > c.items.length && <span className="text-muted-foreground">+{c.count - c.items.length} бусад</span>}
                      {c.href && <Link href={c.href} className="font-semibold text-[#0B57D0] hover:underline">Нээх →</Link>}
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
