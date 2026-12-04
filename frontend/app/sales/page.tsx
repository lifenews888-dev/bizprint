'use client'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import DashboardLayout from '@/components/layouts/DashboardLayout'
import { useRoleGuard } from '@/lib/use-role-guard'
import { SALES_MENU } from '@/config/sidebar-config'
import { apiFetch } from '@/lib/api'
import { catalog } from '@/lib/pricing'
import { useOrderEvents } from '@/hooks/useOrderEvents'

/**
 * Борлуулагчийн самбар.
 * Борлуулагч өөрийн холбоосыг (?ref=КОД) тарааж, тэр холбоосоор орж ирсэн үйлчлүүлэгчийн төлсөн
 * захиалга бүрээс шагнал авна. Шагнал төлбөр орсны 48 цагийн дараа хэтэвчинд орно.
 */

type Referral = { code: string; commission_rate: number; referral_count: number; is_active: boolean }
type Summary = { totalOrders: number; pendingAmount: number; paidAmount: number; totalRevenue: number }
type Row = { id: string; order_id: string; order_total: number; commission_amount: number; commission_rate: number; status: string; created_at: string }
type Leader = { rank: number; salesUserId: string; name?: string; orderCount: number; totalCommission: number }

const SITE = 'https://bizprint.mn'
const money = (n: number) => `${Math.round(n || 0).toLocaleString('en-US')}₮`
const day = (d: string) => { const x = new Date(d); return `${x.getMonth() + 1}-р сарын ${x.getDate()}` }

export default function SalesHome() {
  const { user, loading: authLoading } = useRoleGuard(['sales', 'admin'])
  const [ref, setRef] = useState<Referral | null>(null)
  const [summary, setSummary] = useState<Summary | null>(null)
  const [rows, setRows] = useState<Row[]>([])
  const [leaders, setLeaders] = useState<Leader[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [target, setTarget] = useState('')
  const [copied, setCopied] = useState<string | null>(null)
  const [showQr, setShowQr] = useState(false)

  const load = useCallback(async () => {
    try {
      const [r, s, c, l] = await Promise.all([
        apiFetch<Referral | null>('/referral/my').catch(() => null),
        apiFetch<Summary | null>('/commission/sales/me/summary').catch(() => null),
        apiFetch<Row[]>('/commission/sales/me').catch(() => []),
        apiFetch<Leader[]>('/commission/sales/leaderboard?limit=5').catch(() => []),
      ])
      setRef(r)
      setSummary(s)
      setRows(Array.isArray(c) ? c : [])
      setLeaders(Array.isArray(l) ? l : [])
      setError(r ? '' : 'Таны борлуулалтын код үүсээгүй байна — админд хандана уу')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { if (!authLoading) void load() }, [authLoading, load])
  useOrderEvents({ rooms: user?.id ? [`user:${user.id}`] : [], onChange: () => { void load() }, enabled: !!user?.id })

  const link = (path: string) => (ref ? `${SITE}${path}${path.includes('?') ? '&' : '?'}ref=${ref.code}` : '')
  const mainLink = link('/')
  const targetLink = target ? link(target) : ''
  const storeLink = ref ? `${SITE}/s/${ref.code}` : ''

  const copy = async (text: string, key: string) => {
    try { await navigator.clipboard.writeText(text) } catch {}
    setCopied(key)
    setTimeout(() => setCopied(null), 1800)
  }
  const share = async (url: string) => {
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> }
    if (nav.share) {
      try { await nav.share({ title: 'BizPrint — хэвлэлийн бүх үйлчилгээ', text: 'Нэрийн хуудаснаас фасадны туг хүртэл — онлайнаар үнэ бодоод захиалаарай', url }) } catch {}
    } else {
      void copy(url, 'main')
    }
  }

  const month = useMemo(() => {
    const n = new Date()
    return rows.filter((r) => { const x = new Date(r.created_at); return x.getMonth() === n.getMonth() && x.getFullYear() === n.getFullYear() })
  }, [rows])

  return (
    <DashboardLayout navGroups={SALES_MENU} user={user || undefined}>
      <div className="mx-auto max-w-5xl space-y-4 px-4 py-4 md:px-6 md:py-6">
        {error && !loading && <div className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">{error}</div>}

        {/* Таны холбоос */}
        <section className="rounded-2xl bg-[#0B57D0] p-5 text-white md:p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center">
            <div className="min-w-0 flex-1">
              <div className="text-sm opacity-80">Таны борлуулалтын холбоос</div>
              <div className="mt-1 truncate font-mono text-lg font-bold md:text-xl">{loading ? '…' : mainLink.replace('https://', '') || '—'}</div>
              <p className="mt-2 text-sm opacity-90">
                Энэ холбоосоор орж ирсэн үйлчлүүлэгчийн төлсөн захиалга бүрээс ашгийн {ref?.commission_rate ?? 10}% таных.
                Нэг удаа орсон үйлчлүүлэгчийн дараагийн захиалгууд ч таньд бүртгэгдэнэ.
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <button onClick={() => share(mainLink)} disabled={!ref} className="flex-1 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#0B57D0] disabled:opacity-60 md:flex-none">Хуваалцах</button>
              <button onClick={() => copy(mainLink, 'main')} disabled={!ref} className="flex-1 rounded-full border border-white/40 px-5 py-2.5 text-sm font-semibold disabled:opacity-60 md:flex-none">{copied === 'main' ? 'Хуулагдлаа' : 'Хуулах'}</button>
              <button onClick={() => setShowQr((v) => !v)} disabled={!ref} aria-label="QR код" className="rounded-full border border-white/40 px-4 py-2.5 text-sm font-semibold disabled:opacity-60">QR</button>
            </div>
          </div>
          {showQr && ref && (
            <div className="mt-4 flex flex-col items-center gap-2 rounded-xl bg-white p-4 text-center text-[#0B1B33] md:flex-row md:text-left">
              <QRCodeSVG value={mainLink} size={148} level="M" />
              <p className="max-w-xs text-sm">Утасныхаа камераар уншуулахад сайт таны кодтойгоор нээгдэнэ. Нэрийн хуудас, ухуулах хуудсан дээр хэвлэж болно.</p>
            </div>
          )}
        </section>

        {/* Тодорхой бүтээгдэхүүний холбоос */}
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <h2 className="text-sm font-semibold">Тодорхой бүтээгдэхүүний холбоос</h2>
          <p className="mt-0.5 text-xs text-[var(--text3)]">Үйлчлүүлэгч яг хэрэгтэй хуудас руугаа шууд орно. Таны код хамт явна.</p>
          <div className="mt-3 flex flex-col gap-2 md:flex-row">
            <select value={target} onChange={(e) => setTarget(e.target.value)} className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-base md:flex-1 md:text-sm">
              <option value="">Ангилал сонгох…</option>
              <option value="/shop">Бүх бүтээгдэхүүн</option>
              {catalog.categories.map((c) => <option key={c} value={`/shop/category/${catalog.categorySlugs[c]}`}>{c}</option>)}
              <option value={`/s/${ref?.code || ''}`}>Миний дэлгүүр</option>
            </select>
            <button onClick={() => targetLink && copy(target.startsWith('/s/') ? storeLink : targetLink, 'target')} disabled={!target || !ref}
              className="rounded-full bg-[#0B57D0] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0842A0] disabled:opacity-50">
              {copied === 'target' ? 'Хуулагдлаа' : 'Холбоос хуулах'}
            </button>
          </div>
          {target && ref && <div className="mt-2 truncate font-mono text-xs text-[var(--text3)]">{target.startsWith('/s/') ? storeLink : targetLink}</div>}
        </section>

        {/* Үзүүлэлт */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            { label: 'Хүлээгдэж буй шагнал', value: money(summary?.pendingAmount || 0), sub: '48 цагийн дараа хэтэвчинд', hi: (summary?.pendingAmount || 0) > 0 },
            { label: 'Олгосон шагнал', value: money(summary?.paidAmount || 0) },
            { label: 'Энэ сарын захиалга', value: String(month.length), sub: money(month.reduce((s, r) => s + Number(r.order_total), 0)) },
            { label: 'Таны үйлчлүүлэгч', value: String(ref?.referral_count ?? 0) },
          ].map((k) => (
            <div key={k.label} className={`rounded-2xl border p-4 ${k.hi ? 'border-[#0B57D0] bg-[#0B57D0]/5' : 'border-[var(--border)] bg-[var(--surface)]'}`}>
              <div className="text-xs text-[var(--text3)]">{k.label}</div>
              <div className={`mt-1 text-xl font-bold md:text-2xl ${k.hi ? 'text-[#0B57D0]' : ''}`}>{k.value}</div>
              {k.sub && <div className="mt-0.5 text-[11px] text-[var(--text3)]">{k.sub}</div>}
            </div>
          ))}
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          {/* Сүүлийн шагналууд */}
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 lg:col-span-2">
            <h2 className="text-sm font-semibold">Сүүлийн захиалгууд</h2>
            {loading ? (
              <div className="mt-3 space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-12 animate-pulse rounded-xl bg-[var(--surface2)]" />)}</div>
            ) : rows.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-[var(--border)] px-4 py-8 text-center text-sm text-[var(--text3)]">
                Таны холбоосоор орсон үйлчлүүлэгч төлбөрөө төлмөгц энд гарна.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-[var(--border)]">
                {rows.slice(0, 10).map((r) => {
                  const paid = r.status === 'approved' || r.status === 'paid'
                  return (
                    <li key={r.id} className="flex items-center gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <div className="font-mono text-sm font-semibold">#{String(r.order_id).slice(0, 8).toUpperCase()}</div>
                        <div className="text-xs text-[var(--text3)]">{day(r.created_at)} · захиалга {money(Number(r.order_total))}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-bold">{money(Number(r.commission_amount))}</div>
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${paid ? 'bg-emerald-100 text-emerald-800' : r.status === 'cancelled' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'}`}>
                          {paid ? 'Олгосон' : r.status === 'cancelled' ? 'Цуцлагдсан' : 'Хүлээгдэж буй'}
                        </span>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          {/* Тэргүүлэгчид */}
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <h2 className="text-sm font-semibold">Тэргүүлэгчид</h2>
            {leaders.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--text3)]">Одоохондоо мэдээлэл алга.</p>
            ) : (
              <ol className="mt-2 space-y-1">
                {leaders.map((l) => {
                  const me = l.salesUserId === user?.id
                  return (
                    <li key={l.salesUserId} className={`flex items-center gap-3 rounded-xl px-2 py-2 ${me ? 'bg-[#0B57D0]/10' : ''}`}>
                      <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${l.rank === 1 ? 'bg-[#0B57D0] text-white' : 'bg-[var(--surface2)]'}`}>{l.rank}</span>
                      <span className={`flex-1 truncate text-sm ${me ? 'font-semibold text-[#0B57D0]' : ''}`}>{me ? 'Та' : l.name || 'Борлуулагч'}</span>
                      <span className="text-xs text-[var(--text3)]">{l.orderCount} захиалга</span>
                    </li>
                  )
                })}
              </ol>
            )}
          </section>
        </div>
      </div>
    </DashboardLayout>
  )
}
