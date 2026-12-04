'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle, ArrowRight, Clock, CreditCard, Edit3, Factory, FileWarning, Inbox,
  Package, RefreshCw, TrendingUp, Truck, Zap,
} from 'lucide-react'
import { apiFetch } from '@/lib/api'
import TodayChecks, { type OverviewCheck } from '@/components/admin/TodayChecks'

/* ───────────── Төрөл ───────────── */
type Order = {
  id: string
  status: string
  payment_status?: string
  total_price?: number | string
  created_at?: string
  product_name?: string
  customer_name?: string
  customer_phone?: string
}
type Kpi = {
  active: { count: number; value: number }
  pending: { count: number; value: number }
  production: { count: number; value: number }
  completed: { count: number; value: number }
  delayed: { count: number }
  urgent: { count: number }
}
type AlertList = { count: number; orders: { id: string; product?: string }[] }
type Alerts = { delayed: AlertList; no_vendor: AlertList; urgent: AlertList; stale: AlertList; file_pending: AlertList; total_alerts: number }
type Counts = { counts?: Record<string, number> }

const BLUE = '#0B57D0'

const STATUS: Record<string, { label: string; color: string }> = {
  draft: { label: 'Ноорог', color: '#6B7280' },
  quotation_sent: { label: 'Үнэ илгээсэн', color: '#8B5CF6' },
  confirmed: { label: 'Баталгаажсан', color: '#0B57D0' },
  pending_file: { label: 'Файл хүлээж буй', color: '#D97706' },
  file_review: { label: 'Файл шалгаж буй', color: '#D97706' },
  file_rejected: { label: 'Файл буцаасан', color: '#DC2626' },
  on_hold: { label: 'Түр зогссон', color: '#6B7280' },
  in_production: { label: 'Үйлдвэрт', color: '#2563EB' },
  finishing: { label: 'Боловсруулалт', color: '#2563EB' },
  partially_dispatched: { label: 'Хэсэгчлэн илгээсэн', color: '#0891B2' },
  dispatched: { label: 'Хүргэлтэнд', color: '#0891B2' },
  delivered: { label: 'Хүргэгдсэн', color: '#059669' },
  completed: { label: 'Дууссан', color: '#059669' },
  cancelled: { label: 'Цуцалсан', color: '#9CA3AF' },
}

/** Ажлын урсгалын үе шат — самбарын дээд талын шугам */
const STAGES: { key: string; label: string; statuses: string[]; icon: typeof Inbox }[] = [
  { key: 'new', label: 'Шинэ, үнэ', statuses: ['draft', 'quotation_sent'], icon: Inbox },
  { key: 'pay', label: 'Баталгаажсан', statuses: ['confirmed'], icon: CreditCard },
  { key: 'file', label: 'Файл, эх бэлтгэл', statuses: ['pending_file', 'file_review', 'file_rejected'], icon: Edit3 },
  { key: 'prod', label: 'Үйлдвэрт', statuses: ['in_production', 'finishing', 'on_hold'], icon: Factory },
  { key: 'ship', label: 'Хүргэлтэнд', statuses: ['partially_dispatched', 'dispatched'], icon: Truck },
]

const money = (n: number) => `${Math.round(n).toLocaleString('en-US')}₮`
// Хөтчүүд mn-MN огноог англиар харуулдаг тул гараар
const WEEKDAYS = ['Ням', 'Даваа', 'Мягмар', 'Лхагва', 'Пүрэв', 'Баасан', 'Бямба']
const pad = (n: number) => String(n).padStart(2, '0')
const mnDate = (d: Date) => `${d.getMonth() + 1}-р сарын ${d.getDate()}, ${WEEKDAYS[d.getDay()]}`
const hhmm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`
const num = (v: unknown) => Number(v) || 0
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
const isPaid = (o: Order) => o.payment_status === 'paid' || ['in_production', 'finishing', 'dispatched', 'delivered', 'completed'].includes(o.status)

function greeting() {
  const h = new Date().getHours()
  return h < 11 ? 'Өглөөний мэнд' : h < 18 ? 'Өдрийн мэнд' : 'Оройн мэнд'
}

/* ───────────── Жижиг бүрэлдэхүүн ───────────── */
function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-border bg-card ${className}`}>{children}</div>
}

function Stat({ label, value, sub, icon: Icon, href }: { label: string; value: string; sub?: string; icon: typeof Inbox; href?: string }) {
  const body = (
    <Card className="h-full p-4 transition-colors hover:border-[#0B57D0]/40">
      <div className="flex items-center justify-between">
        <span className="text-[13px] text-muted-foreground">{label}</span>
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EEF4FF] text-[#0B57D0]"><Icon className="h-4 w-4" /></span>
      </div>
      <div className="mt-2 text-[26px] font-semibold leading-tight tracking-tight text-foreground">{value}</div>
      {sub && <div className="mt-1 text-[12.5px] text-muted-foreground">{sub}</div>}
    </Card>
  )
  return href ? <Link href={href} className="block">{body}</Link> : body
}

function Attention({ icon: Icon, label, count, href, tone = 'amber' }: { icon: typeof Inbox; label: string; count: number; href: string; tone?: 'amber' | 'red' | 'blue' }) {
  if (!count) return null
  const c = tone === 'red' ? 'bg-red-50 text-red-700' : tone === 'blue' ? 'bg-[#EEF4FF] text-[#0B57D0]' : 'bg-amber-50 text-amber-800'
  return (
    <Link href={href} className="flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-muted">
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${c}`}><Icon className="h-4 w-4" /></span>
      <span className="flex-1 text-[14px] text-foreground">{label}</span>
      <span className={`rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${c}`}>{count}</span>
      <ArrowRight className="h-4 w-4 text-muted-foreground" />
    </Link>
  )
}

/* ───────────── Нүүр самбар ───────────── */
export default function AdminHome() {
  const [orders, setOrders] = useState<Order[]>([])
  const [kpi, setKpi] = useState<Kpi | null>(null)
  const [alerts, setAlerts] = useState<Alerts | null>(null)
  const [inquiries, setInquiries] = useState(0)
  const [briefs, setBriefs] = useState({ new: 0, quote: 0 })
  const [designs, setDesigns] = useState(0)
  const [errors, setErrors] = useState(0)
  const [loading, setLoading] = useState(true)
  const [updated, setUpdated] = useState<Date | null>(null)
  const [name, setName] = useState('')
  const [checks, setChecks] = useState<OverviewCheck[]>([])
  const [profit, setProfit] = useState<{ profit: number; net: number } | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    const [o, k, a, inq, br, dr, er, ov, pr] = await Promise.all([
      apiFetch<Order[] | { data?: Order[] }>('/orders').catch(() => []),
      apiFetch<Kpi>('/orders/ops/summary').catch(() => null),
      apiFetch<Alerts>('/orders/ops/alerts').catch(() => null),
      apiFetch<unknown>('/inquiries?status=new').catch(() => null),
      apiFetch<Counts & { items?: { scope?: string; status?: string }[] }>('/design-briefs?status=new').catch(() => null),
      apiFetch<unknown[]>('/design-requests/pending').catch(() => []),
      apiFetch<{ unresolved?: number; total_unresolved?: number; open?: number }>('/errors/summary').catch(() => null),
      apiFetch<{ checks: OverviewCheck[] }>('/admin/overview').catch(() => null),
      apiFetch<{ totals: { profit: number; revenue: number; vat: number; orders: number } }>('/admin/profit').catch(() => null),
    ])
    setOrders(Array.isArray(o) ? o : o?.data || [])
    setKpi(k)
    setAlerts(a)
    const inqList = Array.isArray(inq) ? inq : (inq as { items?: unknown[]; data?: unknown[] })?.items || (inq as { data?: unknown[] })?.data || []
    setInquiries(Array.isArray(inqList) ? inqList.length : 0)
    setBriefs({ new: br?.counts?.new || 0, quote: (br?.items || []).filter((b) => b.scope === 'quote').length })
    setDesigns(Array.isArray(dr) ? dr.length : 0)
    setErrors(num(er?.unresolved ?? er?.total_unresolved ?? er?.open))
    setChecks(ov?.checks || [])
    setProfit(pr?.totals ? { profit: pr.totals.profit, net: pr.totals.revenue - pr.totals.vat } : null)
    setUpdated(new Date())
    setLoading(false)
  }, [])

  useEffect(() => {
    try { const u = JSON.parse(localStorage.getItem('user') || '{}'); setName((u.full_name || '').split(' ')[0] || '') } catch {}
    load()
    const t = setInterval(load, 60_000)
    return () => clearInterval(t)
  }, [load])

  const stats = useMemo(() => {
    const today = dayKey(new Date())
    const now = new Date()
    const todayOrders = orders.filter((o) => o.created_at && dayKey(new Date(o.created_at)) === today)
    const month = orders.filter((o) => {
      if (!o.created_at || !isPaid(o) || o.status === 'cancelled') return false
      const d = new Date(o.created_at)
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
    })
    // Сүүлийн 14 хоногийн төлөгдсөн орлого
    const days: { key: string; label: string; value: number }[] = []
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
      days.push({ key: dayKey(d), label: `${d.getMonth() + 1}/${d.getDate()}`, value: 0 })
    }
    for (const o of orders) {
      if (!o.created_at || !isPaid(o) || o.status === 'cancelled') continue
      const day = days.find((x) => x.key === dayKey(new Date(o.created_at!)))
      if (day) day.value += num(o.total_price)
    }
    const stage = STAGES.map((s) => {
      const list = orders.filter((o) => s.statuses.includes(o.status))
      return { ...s, count: list.length, value: list.reduce((a, o) => a + num(o.total_price), 0) }
    })
    const latest = [...orders].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, 8)
    return {
      todayCount: todayOrders.length,
      todayValue: todayOrders.reduce((a, o) => a + num(o.total_price), 0),
      monthValue: month.reduce((a, o) => a + num(o.total_price), 0),
      monthCount: month.length,
      days,
      stage,
      latest,
    }
  }, [orders])

  const maxDay = Math.max(1, ...stats.days.map((d) => d.value))
  const todayTotal = checks.reduce((sum, c) => sum + c.count, 0)
  const attentionTotal = inquiries + briefs.new + errors + todayTotal

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8">
      {/* Мэндчилгээ */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[13px] font-medium uppercase tracking-[0.12em] text-[#0B57D0]">
            {mnDate(new Date())}
          </p>
          <h1 className="mt-1 text-[26px] font-semibold tracking-tight text-foreground sm:text-[30px]">
            {greeting()}{name ? `, ${name}` : ''}
          </h1>
          <p className="mt-1 text-[14px] text-muted-foreground">
            {attentionTotal ? `${attentionTotal} зүйл таны анхаарлыг хүлээж байна.` : 'Анхаарах зүйл алга — бүх зүйл хэвийн.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {updated && <span className="text-[12px] text-muted-foreground">Шинэчилсэн {hhmm(updated)}</span>}
          <button onClick={load} disabled={loading} className="flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-[13px] text-foreground transition-colors hover:border-[#0B57D0] hover:text-[#0B57D0] disabled:opacity-60">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Шинэчлэх
          </button>
        </div>
      </div>

      {/* Гол үзүүлэлт */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Өнөөдрийн захиалга" value={String(stats.todayCount)} sub={money(stats.todayValue)} icon={Package} href="/admin/orders" />
        <Stat label="Энэ сарын орлого" value={money(stats.monthValue)} sub={`${stats.monthCount} төлөгдсөн захиалга`} icon={TrendingUp} href="/admin/reports" />
        <Stat label="Идэвхтэй захиалга" value={String(kpi?.active?.count ?? '—')} sub={kpi?.active ? money(kpi.active.value) : undefined} icon={Clock} href="/admin/orders" />
        <Stat label="Энэ сарын ашиг" value={profit ? money(profit.profit) : '—'} sub={profit && profit.net > 0 ? `НӨАТ-гүй орлогын ${Math.round((profit.profit / profit.net) * 100)}%` : 'Санхүү → Ашиг'} icon={TrendingUp} href="/admin/profit" />
      </div>

      {/* Өнөөдөр хийх: гацсан алхмууд */}
      <div className="mt-4"><TodayChecks checks={checks} loading={loading} /></div>

      {/* Ажлын урсгал */}
      <Card className="mt-4 p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-foreground">Ажлын урсгал</h2>
          <Link href="/admin/workflow" className="flex items-center gap-1 text-[13px] text-[#0B57D0] hover:underline">Дэлгэрэнгүй <ArrowRight className="h-3.5 w-3.5" /></Link>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {stats.stage.map((s, i) => {
            const Icon = s.icon
            return (
              <Link key={s.key} href={`/admin/orders?status=${s.statuses[0]}`} className="relative rounded-xl bg-muted/50 p-3 transition-colors hover:bg-[#EEF4FF]">
                <div className="flex items-center gap-2 text-[12.5px] text-muted-foreground"><Icon className="h-3.5 w-3.5" />{i + 1}. {s.label}</div>
                <div className="mt-1.5 text-[22px] font-semibold text-foreground">{s.count}</div>
                <div className="text-[12px] text-muted-foreground">{money(s.value)}</div>
              </Link>
            )
          })}
        </div>
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_380px]">
        {/* Сүүлийн захиалгууд */}
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-4 py-3 sm:px-5">
            <h2 className="text-[15px] font-semibold text-foreground">Сүүлийн захиалгууд</h2>
            <Link href="/admin/orders" className="flex items-center gap-1 text-[13px] text-[#0B57D0] hover:underline">Бүгд <ArrowRight className="h-3.5 w-3.5" /></Link>
          </div>
          {stats.latest.length === 0 ? (
            <p className="px-5 py-10 text-center text-[14px] text-muted-foreground">{loading ? 'Уншиж байна…' : 'Захиалга алга'}</p>
          ) : (
            <div className="divide-y divide-border">
              {stats.latest.map((o) => {
                const st = STATUS[o.status] || { label: o.status, color: '#6B7280' }
                return (
                  <Link key={o.id} href={`/admin/orders?id=${o.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50 sm:px-5">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[14px] font-medium text-foreground">{o.product_name || 'Захиалга'}</div>
                      <div className="truncate text-[12.5px] text-muted-foreground">
                        {[o.customer_name, o.customer_phone].filter(Boolean).join(' · ') || '—'}
                        {o.created_at && ` · ${pad(new Date(o.created_at).getMonth() + 1)}/${pad(new Date(o.created_at).getDate())} ${hhmm(new Date(o.created_at))}`}
                      </div>
                    </div>
                    <span className="hidden shrink-0 rounded-full px-2.5 py-0.5 text-[12px] font-medium sm:inline" style={{ color: st.color, background: `${st.color}14` }}>{st.label}</span>
                    <span className="w-[96px] shrink-0 text-right text-[14px] font-semibold text-foreground">{money(num(o.total_price))}</span>
                  </Link>
                )
              })}
            </div>
          )}
        </Card>

        <div className="space-y-4">
          {/* Анхаарах */}
          <Card className="p-2">
            <h2 className="px-3 pb-1 pt-2 text-[15px] font-semibold text-foreground">Бусад</h2>
            <Attention icon={Inbox} label="Шинэ үнийн санал хүсэлт" count={inquiries} href="/admin/inquiries" tone="blue" />
            <Attention icon={Edit3} label="Шинэ эх бэлтгэлийн захиалга" count={briefs.new} href="/admin/design-briefs" tone="blue" />
            <Attention icon={Zap} label="Яаралтай захиалга" count={alerts?.urgent?.count || 0} href="/admin/orders" tone="red" />
            <Attention icon={FileWarning} label="Файл 24+ цаг хүлээж буй" count={alerts?.file_pending?.count || 0} href="/admin/orders" />
            <Attention icon={Clock} label="2+ хоног хөдлөөгүй" count={alerts?.stale?.count || 0} href="/admin/orders" />
            <Attention icon={AlertTriangle} label="Системийн алдаа" count={errors} href="/admin/system" tone="red" />
          </Card>

          {/* 14 хоногийн орлого */}
          <Card className="p-4">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-[15px] font-semibold text-foreground">Орлого · 14 хоног</h2>
              <span className="text-[13px] text-muted-foreground">{money(stats.days.reduce((a, d) => a + d.value, 0))}</span>
            </div>
            <div className="flex h-[120px] items-end gap-1" role="img" aria-label="Сүүлийн 14 хоногийн орлого">
              {stats.days.map((d) => (
                <div key={d.key} className="group relative flex flex-1 flex-col items-center justify-end" title={`${d.label}: ${money(d.value)}`}>
                  <div className="w-full rounded-t-md bg-[#0B57D0]/85 transition-colors group-hover:bg-[#0B57D0]" style={{ height: `${Math.max(2, (d.value / maxDay) * 100)}%`, opacity: d.value ? 1 : 0.25 }} />
                </div>
              ))}
            </div>
            <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground">
              <span>{stats.days[0]?.label}</span><span>{stats.days[13]?.label}</span>
            </div>
          </Card>

          {/* Шуурхай холбоос */}
          <Card className="grid grid-cols-2 gap-2 p-3">
            {[
              { href: '/admin/products', label: 'Бүтээгдэхүүн' },
              { href: '/admin/pricing-catalog', label: 'Үнийн каталог' },
              { href: '/admin/customers', label: 'Харилцагч' },
              { href: '/admin/chat', label: 'Чат' },
            ].map((l) => (
              <Link key={l.href} href={l.href} className="rounded-xl bg-muted/50 px-3 py-2.5 text-center text-[13px] font-medium text-foreground transition-colors hover:bg-[#EEF4FF] hover:text-[#0B57D0]">{l.label}</Link>
            ))}
          </Card>
        </div>
      </div>
    </div>
  )
}
