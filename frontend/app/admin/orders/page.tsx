'use client'
import OrderItems from '@/components/admin/OrderItems'
import OrderProgressPanel from '@/components/admin/OrderProgressPanel'
import ProductionFiles from '@/components/admin/ProductionFiles'
import { apiFetch } from '@/lib/api'
import { useState, useEffect, useCallback } from 'react'
import { AdminPageHeader } from '@/components/admin/AdminPageHeader'
import { useOrderEvents } from '@/hooks/useOrderEvents'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { RefreshCw, Search, Download } from 'lucide-react'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

/** Хэрэглэгчийн 3D хаягийн загварыг biz3dsign-д бэлэн бөглөсөн байдлаар нээх линк (?bp=base64url JSON) */
const BIZ3D_URL = (process.env.NEXT_PUBLIC_BIZ3D_URL || 'http://localhost:3005').replace(/\/$/, '')
function biz3dUrl(spec: Record<string, unknown>, product?: string, order?: string) {
  // Бүтээгдэхүүн (нерж, ПВХ…) — biz3dsign хийцийг сонгоно; захиалгын дугаар — файлын нэр
  const bytes = new TextEncoder().encode(JSON.stringify({ ...spec, ...(product ? { product } : {}), ...(order ? { order: `BP-${order}` } : {}) }))
  let bin = ''
  bytes.forEach((b) => { bin += String.fromCharCode(b) })
  return `${BIZ3D_URL}/?bp=${btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`
}

/* ─────────────────────────────────────────
 *  ORDER OPERATIONS CONTROL CENTER
 *  KPI · Alerts · Filters · Table · Bulk · Detail
 * ───────────────────────────────────────── */

const STATUS_COLOR: Record<string, string> = {
  draft: '#94A3B8', quotation_sent: '#F59E0B', confirmed: '#3B82F6',
  pending_file: '#8B5CF6', file_review: '#06B6D4', file_rejected: '#EF4444',
  on_hold: '#2563EB', in_production: '#EC4899', finishing: '#8B5CF6',
  partially_dispatched: '#6366F1', dispatched: '#6366F1', delivered: '#10B981',
  completed: '#059669', cancelled: '#EF4444',
}
const STATUS_LABEL: Record<string, string> = {
  draft: 'Ноорог', quotation_sent: 'Санал илгээсэн', confirmed: 'Баталгаажсан',
  pending_file: 'Файл хүлээж буй', file_review: 'Файл шалгалт', file_rejected: 'Файл буцаасан',
  on_hold: 'Түр зогссон', in_production: 'Үйлдвэрлэлд', finishing: 'Боловсруулалт',
  partially_dispatched: 'Хэсэгчилэн', dispatched: 'Илгээсэн', delivered: 'Хүргэгдсэн',
  completed: 'Дууссан', cancelled: 'Цуцалсан',
}
const PRIORITY_COLOR: Record<string, string> = { low: '#94A3B8', normal: '#3B82F6', high: '#F59E0B', urgent: '#EF4444' }
const PRIORITY_LABEL: Record<string, string> = { low: 'Бага', normal: 'Энгийн', high: 'Өндөр', urgent: 'Яаралтай' }

const ALL_STATUSES = Object.keys(STATUS_LABEL)
const fmt = (n?: number | string | null) => Number(n || 0).toLocaleString()

type AdminOrder = {
  id: string
  status: string
  priority?: string
  customer_name?: string
  customer_email?: string
  customer_phone?: string
  product_name?: string
  factory_id?: string
  quantity?: number | string
  unit_price?: number | string
  total_price?: number | string
  width_mm?: number | string
  height_mm?: number | string
  paper_gsm?: number | string
  finishing?: string
  payment_status?: string
  deadline?: string
  created_at?: string
  is_delayed?: boolean
  notes?: string
  options?: { artwork?: ArtSummary; staff_confirm?: boolean; shipping_address?: string }
  payment_method?: string
  items?: Array<{ id: string; quantity?: number | string; unit_price?: number | string; total_price?: number | string; product?: { name?: string; name_mn?: string; slug?: string } | null; specs?: Record<string, any> & { product_name?: string; sign3d?: Record<string, unknown>; catalog?: { type?: string }; artwork?: { mode: string; note?: string; files?: Array<{ name: string; url: string }> } } }>
}
type ArtSummary = { ready?: number; later?: number; chat?: number; design?: number; files?: number; needs_contact?: boolean }
const ART: Record<string, [string, string]> = { ready: ['Файл ирсэн', '#16A34A'], later: ['Файл хүлээгдэж буй', '#D97706'], chat: ['Чатаар зөвлөх', '#DC2626'], design: ['Загвар гаргах', '#7C3AED'] }
function ArtBadges({ a }: { a?: ArtSummary }) {
  if (!a) return null
  return (
    <span style={{ display: 'inline-flex', gap: 4, flexWrap: 'wrap', marginTop: 3 }}>
      {(['chat', 'design', 'later', 'ready'] as const).filter((k) => a[k]).map((k) => (
        <span key={k} style={{ fontSize: 10, padding: '1px 7px', borderRadius: 99, background: ART[k][1] + '18', color: ART[k][1], fontWeight: 600 }}>{ART[k][0]}{(a[k] || 0) > 1 ? ` ×${a[k]}` : ''}</span>
      ))}
    </span>
  )
}

type OrderMetric = { count?: number; value?: number }
type OrderKpi = {
  total_orders?: number
  total_revenue?: number
  pending?: OrderMetric
  production?: OrderMetric
  completed?: OrderMetric
  delayed?: OrderMetric
  today?: OrderMetric
  urgent?: OrderMetric
}
type OrderAlerts = {
  total_alerts?: number
  delayed?: OrderMetric
  no_vendor?: OrderMetric
  urgent?: OrderMetric
  stale?: OrderMetric
  file_pending?: OrderMetric
}
type Vendor = { id: string; company_name?: string; load_status?: string }
type TimelineItem = { status?: string; label?: string; date?: string; completed?: boolean }
type OrderTimelineResponse = { timeline?: TimelineItem[] }
type GateCheck = { status?: string; detail?: string }
type GateFileResult = {
  filename?: string
  score: number
  risk?: string
  checks?: Record<string, GateCheck>
  blocking_issues?: string[]
  warnings?: string[]
}
type ProductionGateResult = {
  total_files?: number
  checked?: number
  production_ready?: boolean
  summary?: string
  results?: GateFileResult[]
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<AdminOrder[]>([])
  const [kpi, setKpi] = useState<OrderKpi | null>(null)
  const [alerts, setAlerts] = useState<OrderAlerts | null>(null)
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [detail, setDetail] = useState<AdminOrder | null>(null)
  const [timeline, setTimeline] = useState<TimelineItem[]>([])
  const [vendors, setVendors] = useState<Vendor[]>([])
  const [bulkAction, setBulkAction] = useState('')
  const [gateResult, setGateResult] = useState<ProductionGateResult | null>(null)
  const [gateLoading, setGateLoading] = useState(false)
  // «Төлбөр авсан» — бэлэн / данс / нэхэмжлэхийн төлбөрийг бүртгэх (2 дарж баталгаажуулна)
  const [payMethod, setPayMethod] = useState('cash')
  const [payArm, setPayArm] = useState(false)
  const [payBusy, setPayBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      const [o, k, a, v] = await Promise.all([
        apiFetch<AdminOrder[]>('/orders'),
        apiFetch<OrderKpi>('/orders/ops/summary').catch(() => null),
        apiFetch<OrderAlerts>('/orders/ops/alerts').catch(() => null),
        apiFetch<Vendor[]>('/vendors').catch(() => []),
      ])
      setOrders(Array.isArray(o) ? o : [])
      setKpi(k)
      setAlerts(a)
      setVendors(Array.isArray(v) ? v : [])
    } catch {} finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  // Нүүр самбараас ?status=…, ?id=… холбоосоор ирэхэд шүүлтүүр, дэлгэрэнгүйг нээнэ
  const [deepId, setDeepId] = useState<string | null>(null)
  useEffect(() => {
    const p = new URLSearchParams(window.location.search)
    if (p.get('status')) setFilter(p.get('status') as string)
    if (p.get('id')) setDeepId(p.get('id'))
  }, [])
  useEffect(() => {
    if (!deepId || !orders.length) return
    const o = orders.find((x) => x.id === deepId)
    if (o) { setDeepId(null); openDetail(o) }
  }, [deepId, orders]) // eslint-disable-line react-hooks/exhaustive-deps

  // Live updates: admin sees every order change as it happens (vendor
  // advances production, courier marks delivered, payment confirmed).
  useOrderEvents({ rooms: ['admin'], onChange: load })

  const updateStatus = async (id: string, status: string) => {
    await apiFetch(`/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) })
    load()
    if (detail?.id === id) setDetail(p => p ? { ...p, status } : null)
  }

  const markPaid = async (order: AdminOrder) => {
    if (!payArm) { setPayArm(true); return }
    setPayBusy(true)
    try {
      const res = await apiFetch<{ ok?: boolean; alreadyPaid?: boolean; flagged?: string }>(`/payment/orders/${order.id}/mark-paid`, {
        method: 'POST', body: JSON.stringify({ method: payMethod }),
      })
      if (res?.flagged) toast.error('Дүн таарахгүй байна — захиалгыг шалгана уу')
      else {
        toast.success(res?.alreadyPaid ? 'Аль хэдийн төлөгдсөн байна' : 'Төлбөр бүртгэгдлээ — захиалга баталгаажлаа')
        setDetail((d) => (d && d.id === order.id ? { ...d, payment_status: 'paid', payment_method: payMethod, status: d.status === 'draft' ? 'confirmed' : d.status } : d))
        load()
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Төлбөр бүртгэхэд алдаа гарлаа')
    } finally {
      setPayBusy(false); setPayArm(false)
    }
  }

  const openDetail = async (order: AdminOrder) => {
    setPayArm(false)
    setPayMethod(['cash', 'bank', 'invoice'].includes(order.payment_method || '') ? (order.payment_method as string) : 'cash')
    setDetail(order)
    setGateResult(null)
    // барааны мөр (хэвлэлийн эх файлын сонголт) — жагсаалтад ирдэггүй тул тусад нь
    apiFetch<AdminOrder | { data?: AdminOrder }>(`/orders/${order.id}`)
      .then((r) => {
        const full = (r && 'data' in r && r.data ? r.data : r) as AdminOrder
        if (full?.id === order.id) setDetail((d) => (d && d.id === order.id ? { ...d, items: full.items, options: full.options || d.options } : d))
      })
      .catch(() => {})
    try {
      const tl = await apiFetch<OrderTimelineResponse>(`/orders/${order.id}/timeline`)
      setTimeline(tl?.timeline || [])
    } catch { setTimeline([]) }
    // Auto-load gate check
    try {
      const g = await apiFetch<ProductionGateResult>(`/order-files/gate/order/${order.id}`)
      setGateResult(g)
    } catch { setGateResult(null) }
  }

  const runGateCheck = async (orderId: string) => {
    setGateLoading(true)
    try {
      const g = await apiFetch<ProductionGateResult>(`/order-files/gate/order/${orderId}`)
      setGateResult(g)
    } catch {} finally { setGateLoading(false) }
  }

  const toggleSelect = (id: string) => {
    setSelected(prev => {
      const n = new Set(prev)
      n.has(id) ? n.delete(id) : n.add(id)
      return n
    })
  }

  const selectAll = () => {
    if (selected.size === filtered.length) setSelected(new Set())
    else setSelected(new Set(filtered.map(o => o.id)))
  }

  const executeBulk = async () => {
    const ids = Array.from(selected)
    if (!ids.length || !bulkAction) return
    if (bulkAction === 'cancel') {
      if (!confirm(`${ids.length} захиалга цуцлах уу?`)) return
      await apiFetch('/orders/bulk/cancel', { method: 'POST', body: JSON.stringify({ order_ids: ids }) })
    } else if (bulkAction.startsWith('status:')) {
      const status = bulkAction.replace('status:', '')
      await apiFetch('/orders/bulk/status', { method: 'POST', body: JSON.stringify({ order_ids: ids, status }) })
    } else if (bulkAction.startsWith('priority:')) {
      const priority = bulkAction.replace('priority:', '')
      await apiFetch('/orders/bulk/priority', { method: 'POST', body: JSON.stringify({ order_ids: ids, priority }) })
    }
    setSelected(new Set())
    setBulkAction('')
    load()
  }

  const assignVendor = async (orderId: string, vendorId: string) => {
    await apiFetch(`/orders/${orderId}/reassign-vendor`, { method: 'POST', body: JSON.stringify({ vendor_id: vendorId }) })
    load()
  }

  // Filter + Search
  const filtered = orders.filter(o => {
    if (filter && o.status !== filter) return false
    if (search) {
      const s = search.toLowerCase()
      return (o.customer_name || '').toLowerCase().includes(s) ||
        (o.product_name || '').toLowerCase().includes(s) ||
        (o.id || '').toLowerCase().includes(s) ||
        (o.customer_email || '').toLowerCase().includes(s)
    }
    return true
  })

  const stLabel = (s: string) => STATUS_LABEL[s] || s
  const stColor = (s: string) => STATUS_COLOR[s] || '#888'
  const detailPriorityKey = detail?.priority || 'normal'

  // ── CSV / Excel export ───────────────────────────────────────────────
  const handleExport = async (format: 'csv' | 'excel') => {
    try {
      const params = new URLSearchParams({ format })
      if (search) params.set('search', search)
      const res = await fetch(`/api/orders/export?${params.toString()}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}` },
      })
      if (!res.ok) { toast.error('Export амжилтгүй боллоо'); return; }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = format === 'excel' ? 'orders.csv' : 'orders.csv'
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      toast.success('Export амжилттай!')
    } catch {
      toast.error('Export явцад алдаа гарлаа')
    }
  }


  return (
    <div className="p-4 md:p-6">
      <style>{`
        @keyframes fadeIn{from{opacity:0}to{opacity:1}}
        @keyframes slideUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
        .ord-row{transition:background .15s}.ord-row:hover{background:var(--surface2)!important}
      `}</style>

      {/* Header */}
      <AdminPageHeader title="Захиалгын удирдлага" description={`Operations Control Center · ${orders.length} захиалга`}>
        <Button variant="outline" size="sm" onClick={() => handleExport('csv')} className="flex items-center gap-1">
          <Download className="h-4 w-4 mr-1" />
          CSV татах
        </Button>
        <Button variant="outline" size="sm" onClick={load}>
          <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
          Шинэчлэх
        </Button>
      </AdminPageHeader>

      {/* KPI SUMMARY */}
      {kpi && (
        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2.5 mb-5">
          {[
            { label: 'Нийт захиалга', value: kpi.total_orders, color: '#64748B', icon: '📋' },
            { label: 'Нийт орлого', value: `₮${fmt(kpi.total_revenue)}`, color: '#D9531F', icon: '💰' },
            { label: 'Хүлээгдэж буй', value: `${kpi.pending?.count || 0}`, sub: `₮${fmt(kpi.pending?.value || 0)}`, color: '#F59E0B', icon: '⏳' },
            { label: 'Үйлдвэрлэлд', value: `${kpi.production?.count || 0}`, sub: `₮${fmt(kpi.production?.value || 0)}`, color: '#EC4899', icon: '🏭' },
            { label: 'Дууссан', value: `${kpi.completed?.count || 0}`, sub: `₮${fmt(kpi.completed?.value || 0)}`, color: '#059669', icon: '✅' },
            { label: 'Хоцорсон', value: `${kpi.delayed?.count || 0}`, color: '#EF4444', icon: '🔴' },
            { label: 'Өнөөдөр', value: `${kpi.today?.count || 0}`, color: '#3B82F6', icon: '📅' },
            { label: 'Яаралтай', value: `${kpi.urgent?.count || 0}`, color: '#EF4444', icon: '🚨' },
          ].map(k => (
            <div key={k.label} className="rounded-xl border border-border bg-card px-4 py-3.5" style={{ borderLeftWidth: 4, borderLeftColor: k.color }}>
              <div className="text-[11px] text-muted-foreground mb-1">{k.icon} {k.label}</div>
              <div className="text-xl font-bold" style={{ color: k.color }}>{k.value}</div>
              {k.sub && <div className="text-[11px] text-muted-foreground mt-0.5">{k.sub}</div>}
            </div>
          ))}
        </div>
      )}

      {/* ALERTS */}
      {alerts && (alerts.total_alerts || 0) > 0 && (
        <div className="flex flex-wrap items-center gap-5 rounded-xl border border-red-200 bg-red-50 dark:bg-red-500/10 px-5 py-3.5 mb-5">
          <span className="text-sm font-bold text-red-600">🔥 Анхааруулга ({alerts.total_alerts})</span>
          {(alerts.delayed?.count || 0) > 0 && <span className="text-sm text-red-600">⏰ Хоцорсон: {alerts.delayed?.count}</span>}
          {(alerts.no_vendor?.count || 0) > 0 && <span className="text-sm text-red-600">🏭 Vendor-гүй: {alerts.no_vendor?.count}</span>}
          {(alerts.urgent?.count || 0) > 0 && <span className="text-sm text-red-600">🚨 Яаралтай: {alerts.urgent?.count}</span>}
          {(alerts.stale?.count || 0) > 0 && <span className="text-sm text-red-600">⚠️ Хөдөлгөөнгүй: {alerts.stale?.count}</span>}
          {(alerts.file_pending?.count || 0) > 0 && <span className="text-sm text-red-600">📁 Файл хүлээж: {alerts.file_pending?.count}</span>}
        </div>
      )}

      {/* FILTERS + SEARCH */}
      <div className="flex flex-wrap items-center gap-2.5 mb-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Хайх... (нэр, бүтээгдэхүүн, ID)"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9 h-9 w-[260px] text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-1">
          <button onClick={() => setFilter('')} className={cn('px-3 py-1.5 rounded-md text-[11px] font-medium cursor-pointer border-none transition-colors', !filter ? 'bg-primary text-white' : 'bg-muted text-muted-foreground hover:bg-muted/80')}>Бүгд</button>
          {ALL_STATUSES.map(s => (
            <button key={s} onClick={() => setFilter(filter === s ? '' : s)} className={cn('px-3 py-1.5 rounded-md text-[11px] cursor-pointer border-none transition-colors', filter === s ? 'text-white font-semibold' : 'bg-muted text-muted-foreground hover:bg-muted/80')} style={filter === s ? { background: stColor(s) } : undefined}>
              {stLabel(s)}
            </button>
          ))}
        </div>
      </div>

      {/* BULK ACTION BAR */}
      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-blue-200 bg-blue-50 dark:bg-blue-500/10 px-4 py-2.5 mb-4">
          <Badge variant="secondary" className="text-blue-700 bg-blue-100">{selected.size} сонгосон</Badge>
          <select value={bulkAction} onChange={e => setBulkAction(e.target.value)} className="rounded-md border border-blue-200 bg-background px-2.5 py-1.5 text-xs">
            <option value="">Үйлдэл сонгох...</option>
            <optgroup label="Төлөв солих">
              {ALL_STATUSES.map(s => <option key={s} value={`status:${s}`}>{stLabel(s)}</option>)}
            </optgroup>
            <optgroup label="Ач холбогдол">
              {Object.keys(PRIORITY_LABEL).map(p => <option key={p} value={`priority:${p}`}>{PRIORITY_LABEL[p]}</option>)}
            </optgroup>
            <option value="cancel">❌ Цуцлах</option>
          </select>
          <Button size="sm" onClick={executeBulk} disabled={!bulkAction} className="h-7 text-xs">Гүйцэтгэх</Button>
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())} className="h-7 text-xs text-blue-700">Болих</Button>
        </div>
      )}

      {/* ORDERS TABLE */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ background: 'var(--surface2)' }}>
              <th style={{ padding: '10px 12px', width: 32 }}>
                <input type="checkbox" checked={selected.size === filtered.length && filtered.length > 0} onChange={selectAll} />
              </th>
              {['ID', 'Хэрэглэгч', 'Бүтээгдэхүүн', 'Vendor', 'Тоо', 'Үнэ', 'Төлөв', 'Зэрэг', 'Хугацаа', 'Үйлдэл'].map(h => (
                <th key={h} style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--text2)', fontWeight: 500, whiteSpace: 'nowrap', fontSize: 11, textTransform: 'uppercase' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={11} style={{ padding: 40, textAlign: 'center', color: 'var(--text2)' }}>Уншиж байна...</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={11} style={{ padding: 40, textAlign: 'center', color: 'var(--text2)' }}>Захиалга байхгүй</td></tr>
            ) : filtered.map(o => {
              const isDelayed = o.is_delayed || (o.deadline && new Date(o.deadline) < new Date() && !['completed', 'cancelled', 'delivered'].includes(o.status))
              const vendorName = vendors.find(v => v.id === o.factory_id)?.company_name
              const priorityKey = o.priority || 'normal'
              return (
                <tr key={o.id} className="ord-row" style={{ borderTop: '1px solid var(--border)', cursor: 'pointer', background: isDelayed ? '#FEF2F220' : undefined }} onClick={() => openDetail(o)}>
                  <td style={{ padding: '8px 12px' }} onClick={e => e.stopPropagation()}>
                    <input type="checkbox" checked={selected.has(o.id)} onChange={() => toggleSelect(o.id)} />
                  </td>
                  <td style={{ padding: '8px 12px', fontFamily: 'monospace', color: 'var(--text3)', fontSize: 11 }}>#{o.id?.slice(0, 8)}</td>
                  <td style={{ padding: '8px 12px' }}>
                    <div style={{ fontWeight: 500, fontSize: 13 }}>{o.customer_name || '—'}</div>
                    <div style={{ fontSize: 11, color: 'var(--text3)' }}>{o.customer_email || ''}</div>
                  </td>
                  <td style={{ padding: '8px 12px', color: 'var(--text2)', fontSize: 12 }}>{o.product_name || '—'}<div>{o.options?.staff_confirm && o.status === 'draft' && <span style={{ fontSize: 10, padding: '1px 7px', borderRadius: 99, background: '#FEE2E2', color: '#B91C1C', fontWeight: 700, marginRight: 4 }}>📞 Утсаар баталгаажуулах{o.payment_method === 'cash' ? ' · бэлэн' : ''}</span>}<ArtBadges a={o.options?.artwork} /></div></td>
                  <td style={{ padding: '8px 12px', fontSize: 12 }}>
                    {vendorName ? (
                      <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 6, background: '#EFF6FF', color: '#1D4ED8' }}>{vendorName}</span>
                    ) : o.factory_id ? (
                      <span style={{ fontSize: 11, color: 'var(--text3)' }}>#{o.factory_id.slice(0, 6)}</span>
                    ) : (
                      <span style={{ fontSize: 11, color: '#EF4444' }}>—</span>
                    )}
                  </td>
                  <td style={{ padding: '8px 12px', color: 'var(--text2)' }}>{o.quantity || '—'}</td>
                  <td style={{ padding: '8px 12px', color: '#D9531F', fontWeight: 600, whiteSpace: 'nowrap' }}>₮{fmt(Number(o.total_price || 0))}</td>
                  <td style={{ padding: '8px 12px' }}>
                    <span style={{ fontSize: 10, padding: '3px 8px', borderRadius: 99, background: stColor(o.status) + '18', color: stColor(o.status), fontWeight: 600 }}>
                      {stLabel(o.status)}
                    </span>
                  </td>
                  <td style={{ padding: '8px 12px' }}>
                    <span style={{ fontSize: 10, padding: '2px 6px', borderRadius: 4, background: (PRIORITY_COLOR[priorityKey] || '#94A3B8') + '18', color: PRIORITY_COLOR[priorityKey] || '#94A3B8', fontWeight: 600 }}>
                      {PRIORITY_LABEL[priorityKey] || 'Энгийн'}
                    </span>
                  </td>
                  <td style={{ padding: '8px 12px', fontSize: 11 }}>
                    {o.deadline ? (
                      <span style={{ color: isDelayed ? '#EF4444' : 'var(--text2)', fontWeight: isDelayed ? 700 : 400 }}>
                        {isDelayed && '🔴 '}{new Date(o.deadline).toLocaleDateString('mn-MN')}
                      </span>
                    ) : (
                      <span style={{ color: 'var(--text3)' }}>—</span>
                    )}
                  </td>
                  <td style={{ padding: '8px 12px' }} onClick={e => e.stopPropagation()}>
                    <button onClick={() => openDetail(o)} style={{ padding: '4px 10px', background: 'rgba(59,130,246,0.1)', color: '#3B82F6', border: 'none', borderRadius: 6, cursor: 'pointer', fontSize: 11, fontWeight: 500 }}>Дэлгэрэнгүй</button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* DETAIL MODAL */}
      {detail && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', animation: 'fadeIn 0.2s ease' }} onClick={() => setDetail(null)}>
          <div style={{ background: 'var(--surface)', borderRadius: 16, width: '100%', maxWidth: 700, border: '1px solid var(--border)', maxHeight: '90vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 20px 60px rgba(0,0,0,0.3)', animation: 'slideUp 0.25s ease' }} onClick={e => e.stopPropagation()}>

            {/* Header */}
            <div style={{ padding: '20px 24px 16px', borderBottom: '1px solid var(--border)', flexShrink: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <span style={{ fontSize: 12, fontFamily: 'monospace', color: 'var(--text3)' }}>#{detail.id?.slice(0, 12)}</span>
                    <span style={{ fontSize: 10, padding: '2px 10px', borderRadius: 99, background: stColor(detail.status) + '15', color: stColor(detail.status), fontWeight: 600 }}>{stLabel(detail.status)}</span>
                    {detail.is_delayed && <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 99, background: '#FEE2E2', color: '#DC2626', fontWeight: 700 }}>🔴 ХОЦОРСОН</span>}
                    <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 4, background: (PRIORITY_COLOR[detailPriorityKey] || '#94A3B8') + '15', color: PRIORITY_COLOR[detailPriorityKey] || '#94A3B8', fontWeight: 600 }}>{PRIORITY_LABEL[detailPriorityKey] || 'Энгийн'}</span>
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 2 }}>{detail.product_name || detail.items?.[0]?.specs?.product_name || 'Захиалга'}{(detail.items?.length || 0) > 1 ? ` +${(detail.items?.length || 0) - 1}` : ''}</div>
                  <div style={{ fontSize: 13, color: 'var(--text2)' }}>
                    {detail.customer_name || detail.customer_email || '—'} · {detail.quantity || 0}ш · <span style={{ color: '#D9531F', fontWeight: 600 }}>₮{fmt(Number(detail.total_price || 0))}</span>
                  </div>
                </div>
                <button onClick={() => setDetail(null)} style={{ background: 'var(--surface2)', border: '1px solid var(--border)', color: 'var(--text2)', width: 32, height: 32, borderRadius: 8, cursor: 'pointer', fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✕</button>
              </div>
            </div>

            {/* Body */}
            <div style={{ flex: 1, overflow: 'auto', padding: '16px 24px 24px' }}>

              {/* Явц: хэн юу хийж байгаа (дизайнер, үйлдвэр, хүргэгч) */}
              {/* Яг юу захиалсан — бараа бүрийн нэр, сонголт, тоо, үнэ */}
              <OrderItems items={detail.items} />
              <OrderProgressPanel key={`${detail.id}-${detail.status}-${detail.payment_status}`} orderId={detail.id} />
              <ProductionFiles key={`pf-${detail.id}`} orderId={detail.id} />

              {/* Хэвлэлийн эх файл */}
              {(detail.options?.artwork || detail.items?.some((it) => it.specs?.artwork)) && (
                <div style={{ marginBottom: 16, padding: 12, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface2)' }}>
                  <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>Хэвлэлийн эх файл <ArtBadges a={detail.options?.artwork} /></div>
                  {detail.options?.artwork?.needs_contact && (
                    <div style={{ fontSize: 12, color: '#B91C1C', marginBottom: 6 }}>⚠ Хэрэглэгчтэй холбогдож файл/загварыг тодруулна уу{detail.customer_phone ? ` — ${detail.customer_phone}` : ''}.</div>
                  )}
                  {detail.items?.filter((it) => it.specs?.artwork).map((it) => (
                    <div key={it.id} style={{ fontSize: 12, padding: '6px 0', borderTop: '1px solid var(--border)' }}>
                      <b>{it.specs?.product_name || 'Бараа'}</b> — {ART[it.specs!.artwork!.mode]?.[0] || it.specs!.artwork!.mode}
                      {it.specs!.artwork!.note && <div style={{ color: 'var(--text2)', whiteSpace: 'pre-wrap' }}>«{it.specs!.artwork!.note}»</div>}
                      {!!it.specs?.sign3d && (
                        <div style={{ margin: '6px 0' }}>
                          <a href={biz3dUrl(it.specs.sign3d!, it.specs.catalog?.type, detail.id?.slice(0, 8))} target="_blank" rel="noreferrer"
                            style={{ display: 'inline-block', padding: '6px 12px', borderRadius: 999, background: '#D9531F', color: '#fff', fontWeight: 600, textDecoration: 'none' }}>
                            biz3dsign-д нээх (STL/DXF)
                          </a>
                        </div>
                      )}
                      {it.specs!.artwork!.files?.map((f) => (
                        <div key={f.url}>
                          {/\.(png|jpe?g)$/i.test(f.url) && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <a href={f.url} target="_blank" rel="noreferrer"><img src={f.url} alt={f.name} style={{ display: 'block', maxWidth: 320, maxHeight: 200, borderRadius: 8, margin: '4px 0', background: '#05070d' }} /></a>
                          )}
                          <a href={f.url} target="_blank" rel="noreferrer" style={{ color: '#D9531F' }}>⬇ {f.name}</a>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}

              {/* Төлбөр бүртгэх — бэлэн / данс / нэхэмжлэх (онлайн төлбөр автоматаар бүртгэгдэнэ) */}
              {detail.payment_status !== 'paid' && detail.status !== 'cancelled' && (
                <div style={{ marginBottom: 20, padding: 14, borderRadius: 12, border: '1px solid #BFD3F7', background: '#FFF2EC' }}>
                  <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>Төлбөр бүртгэх</div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <select value={payMethod} onChange={(e) => { setPayMethod(e.target.value); setPayArm(false) }}
                      style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border)', fontSize: 13 }}>
                      <option value="cash">Бэлэн мөнгө</option>
                      <option value="bank">Банк шилжүүлэг</option>
                      <option value="invoice">Нэхэмжлэх</option>
                    </select>
                    <button onClick={() => markPaid(detail)} disabled={payBusy}
                      style={{ padding: '8px 16px', borderRadius: 999, border: 'none', fontSize: 13, fontWeight: 600, cursor: 'pointer', color: '#fff', background: payArm ? '#059669' : '#D9531F', opacity: payBusy ? 0.6 : 1 }}>
                      {payBusy ? 'Бүртгэж байна...' : payArm ? `Тийм, ₮${fmt(Number(detail.total_price || 0))} авсан` : 'Төлбөр авсан'}
                    </button>
                    {payArm && !payBusy && <button onClick={() => setPayArm(false)} style={{ fontSize: 12, background: 'none', border: 'none', color: 'var(--text2)', cursor: 'pointer' }}>Болих</button>}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 6 }}>Захиалга «Баталгаажсан» болж, хэрэглэгчид имэйл, Prinity-д бүртгэл, комисс автоматаар үүснэ.</div>
                </div>
              )}

              {/* Info Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 16px', marginBottom: 20 }}>
                {[
                  { label: 'Хэрэглэгч', value: detail.customer_name || '—' },
                  { label: 'Утас', value: detail.customer_phone ? <a href={`tel:${detail.customer_phone}`} style={{ color: '#D9531F' }}>{detail.customer_phone}</a> : '—' },
                  { label: 'Төлбөрийн хэлбэр', value: ({ cash: 'Бэлэн мөнгө', bank: 'Банк шилжүүлэг', invoice: 'Нэхэмжлэх', bonum: 'Онлайн (QPay/карт)' } as Record<string, string>)[detail.payment_method || ''] || detail.payment_method || '—' },
                  { label: 'Хүргэх хаяг', value: detail.options?.shipping_address || '—' },
                  { label: 'И-мэйл', value: detail.customer_email || '—' },
                  { label: 'Тоо ширхэг', value: detail.quantity || '—' },
                  { label: 'Нэгж үнэ', value: detail.unit_price ? `₮${fmt(Number(detail.unit_price))}` : '—' },
                  { label: 'Нийт дүн', value: detail.total_price ? `₮${fmt(Number(detail.total_price))}` : '—' },
                  { label: 'Хэмжээ', value: detail.width_mm && detail.height_mm ? `${detail.width_mm}×${detail.height_mm}мм` : '—' },
                  { label: 'Цаас', value: detail.paper_gsm ? `${detail.paper_gsm}gsm` : '—' },
                  { label: 'Finishing', value: detail.finishing || '—' },
                  { label: 'Төлбөр', value: detail.payment_status || '—' },
                  { label: 'Дуусах хугацаа', value: detail.deadline ? new Date(detail.deadline).toLocaleDateString('mn-MN') : '—' },
                  { label: 'Огноо', value: detail.created_at ? new Date(detail.created_at).toLocaleString('mn-MN') : '—' },
                ].map(item => (
                  <div key={item.label} style={{ fontSize: 12 }}>
                    <span style={{ color: 'var(--text3)', marginRight: 6 }}>{item.label}:</span>
                    <span style={{ fontWeight: 500 }}>{item.value}</span>
                  </div>
                ))}
              </div>

              {/* Vendor Assignment */}
              <div style={{ marginBottom: 20 }}>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8, color: 'var(--text2)' }}>Vendor хуваарилалт</div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <select
                    value={detail.factory_id || ''}
                    onChange={e => { if (e.target.value) assignVendor(detail.id, e.target.value) }}
                    style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border)', fontSize: 13, flex: 1 }}
                  >
                    <option value="">— Vendor сонгох —</option>
                    {vendors.map(v => (
                      <option key={v.id} value={v.id}>{v.company_name} ({v.load_status || 'available'})</option>
                    ))}
                  </select>
                  {detail.factory_id && (
                    <span style={{ fontSize: 12, color: '#10B981', fontWeight: 600 }}>
                      ✓ {vendors.find(v => v.id === detail.factory_id)?.company_name || detail.factory_id.slice(0, 8)}
                    </span>
                  )}
                </div>
              </div>

              {/* PRODUCTION GATE — Preflight Panel */}
              <div style={{ marginBottom: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text2)' }}>Файл шалгалт (Production Gate)</div>
                  <button onClick={() => runGateCheck(detail.id)} disabled={gateLoading} style={{ padding: '4px 12px', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--surface)', fontSize: 11, cursor: 'pointer' }}>
                    {gateLoading ? '⏳ Шалгаж байна...' : '🔄 Дахин шалгах'}
                  </button>
                </div>

                {!gateResult ? (
                  <div style={{ padding: 16, background: 'var(--surface2)', borderRadius: 10, fontSize: 12, color: 'var(--text3)', textAlign: 'center' }}>
                    Файл байхгүй эсвэл шалгалт хийгдээгүй
                  </div>
                ) : gateResult.total_files === 0 ? (
                  <div style={{ padding: 16, background: '#FEF3C7', border: '1px solid #FDE68A', borderRadius: 10, fontSize: 12, color: '#92400E' }}>
                    ⚠️ Файл оруулагдаагүй байна
                  </div>
                ) : (
                  <div style={{ border: '1px solid var(--border)', borderRadius: 10, overflow: 'hidden' }}>
                    {/* Gate Summary */}
                    <div style={{
                      padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                      background: gateResult.production_ready ? '#F0FDF4' : '#FEF2F2',
                      borderBottom: '1px solid var(--border)',
                    }}>
                      <div>
                        <span style={{ fontSize: 14, fontWeight: 700, color: gateResult.production_ready ? '#16A34A' : '#DC2626' }}>
                          {gateResult.production_ready ? '✅ Үйлдвэрт бэлэн' : '❌ Шалгалт давсангүй'}
                        </span>
                        <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>{gateResult.summary}</div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: 11, color: 'var(--text3)' }}>Файл: {gateResult.total_files}</div>
                        <div style={{ fontSize: 11, color: 'var(--text3)' }}>Шалгасан: {gateResult.checked}</div>
                      </div>
                    </div>

                    {/* Per-file results */}
                    {gateResult.results?.map((r, i) => {
                      const blockingIssues = r.blocking_issues || []
                      const warnings = r.warnings || []
                      return (
                      <div key={i} style={{ padding: '10px 16px', borderBottom: '1px solid var(--border)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                          <span style={{ fontSize: 12, fontWeight: 600 }}>📄 {r.filename}</span>
                          <span style={{
                            fontSize: 11, padding: '2px 10px', borderRadius: 99, fontWeight: 700,
                            background: r.score >= 80 ? '#DCFCE7' : r.score >= 60 ? '#FEF3C7' : '#FEE2E2',
                            color: r.score >= 80 ? '#16A34A' : r.score >= 60 ? '#D97706' : '#DC2626',
                          }}>
                            {r.score}/100 · {r.risk}
                          </span>
                        </div>

                        {/* Checks Grid */}
                        {r.checks && (
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 12px' }}>
                            {Object.entries(r.checks).map(([key, val]) => {
                              const icon = val.status === 'pass' ? '✅' : val.status === 'fail' ? '❌' : val.status === 'warning' ? '⚠️' : 'ℹ️'
                              const color = val.status === 'pass' ? '#16A34A' : val.status === 'fail' ? '#DC2626' : val.status === 'warning' ? '#D97706' : '#64748B'
                              const labels: Record<string, string> = {
                                resolution: 'Нягтрал (DPI)', color_mode: 'Өнгө (CMYK)', bleed: 'Bleed (3мм)',
                                fonts: 'Фонт embed', page_size: 'Хэмжээ', transparency: 'Transparency',
                                image_count: 'Зургууд', bleed_box: 'BleedBox',
                              }
                              return (
                                <div key={key} style={{ fontSize: 11, display: 'flex', gap: 4, alignItems: 'start' }}>
                                  <span>{icon}</span>
                                  <div>
                                    <span style={{ fontWeight: 600, color }}>{labels[key] || key}</span>
                                    <div style={{ color: 'var(--text3)', fontSize: 10 }}>{val.detail}</div>
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        )}

                        {/* Blocking issues */}
                        {blockingIssues.length > 0 && (
                          <div style={{ marginTop: 8, padding: '6px 10px', background: '#FEE2E2', borderRadius: 6 }}>
                            {blockingIssues.map((issue: string, j: number) => (
                              <div key={j} style={{ fontSize: 11, color: '#DC2626', fontWeight: 500 }}>❌ {issue}</div>
                            ))}
                          </div>
                        )}

                        {/* Warnings */}
                        {warnings.length > 0 && (
                          <div style={{ marginTop: 6, padding: '6px 10px', background: '#FEF3C7', borderRadius: 6 }}>
                            {warnings.map((w: string, j: number) => (
                              <div key={j} style={{ fontSize: 11, color: '#92400E' }}>⚠️ {w}</div>
                            ))}
                          </div>
                        )}
                      </div>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Timeline */}
              {timeline.length > 0 && (
                <div style={{ marginBottom: 20 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8, color: 'var(--text2)' }}>Түүх (Timeline)</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 0, paddingLeft: 12 }}>
                    {timeline.map((t, i) => (
                      <div key={i} style={{ display: 'flex', gap: 12, position: 'relative', paddingBottom: i < timeline.length - 1 ? 16 : 0 }}>
                        {i < timeline.length - 1 && <div style={{ position: 'absolute', left: 5, top: 14, bottom: -2, width: 2, background: 'var(--border)' }} />}
                        <div style={{ width: 12, height: 12, borderRadius: '50%', background: t.completed ? stColor(t.status || '') : 'var(--border)', flexShrink: 0, marginTop: 2, border: '2px solid var(--surface)', zIndex: 1 }} />
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 500 }}>{t.label}</div>
                          <div style={{ fontSize: 11, color: 'var(--text3)' }}>{t.date ? new Date(t.date).toLocaleString('mn-MN') : ''}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Үйлдвэрт илгээх — хурдан товч */}
              {(detail.status === 'file_review' || detail.status === 'confirmed' || detail.status === 'paid') && (
                <div style={{ marginBottom: 16, padding: 16, background: '#F0FDF4', borderRadius: 12, border: '1px solid #BBF7D0' }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#059669', marginBottom: 8 }}>🏭 Үйлдвэрлэлд бэлэн</div>
                  <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 10 }}>Файл шалгалт дууссан бол үйлдвэрт илгээнэ</div>
                  <button onClick={async () => {
                    await updateStatus(detail.id, 'in_production')
                    setDetail({ ...detail, status: 'in_production' })
                    alert('Үйлдвэрлэлд илгээгдлээ!')
                  }} style={{ width: '100%', padding: '12px 0', borderRadius: 10, border: 'none', background: '#10B981', color: '#fff', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>
                    🏭 Үйлдвэрлэлд илгээх
                  </button>
                </div>
              )}

              {/* Quick Actions */}
              <div style={{ marginBottom: 20 }}>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8, color: 'var(--text2)' }}>Төлөв солих</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {ALL_STATUSES.map(s => (
                    <button key={s} onClick={() => updateStatus(detail.id, s)} style={{
                      padding: '5px 10px', borderRadius: 6, border: 'none', fontSize: 11, cursor: 'pointer',
                      background: detail.status === s ? stColor(s) : stColor(s) + '15',
                      color: detail.status === s ? '#fff' : stColor(s),
                      fontWeight: detail.status === s ? 700 : 500, transition: 'all 0.15s',
                    }}>
                      {stLabel(s)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Priority */}
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8, color: 'var(--text2)' }}>Ач холбогдол</div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {Object.entries(PRIORITY_LABEL).map(([k, v]) => (
                    <button key={k} onClick={async () => {
                      await apiFetch(`/orders/${detail.id}/status`, { method: 'PATCH', body: JSON.stringify({ priority: k }) })
                      setDetail(p => p ? { ...p, priority: k } : null)
                      load()
                    }} style={{
                      padding: '6px 14px', borderRadius: 6, border: detail.priority === k ? `2px solid ${PRIORITY_COLOR[k]}` : '1px solid var(--border)',
                      background: detail.priority === k ? PRIORITY_COLOR[k] + '15' : 'transparent',
                      color: PRIORITY_COLOR[k], fontSize: 12, cursor: 'pointer', fontWeight: detail.priority === k ? 700 : 400,
                    }}>
                      {v}
                    </button>
                  ))}
                </div>
              </div>

              {/* Notes */}
              {detail.notes && (
                <div style={{ marginTop: 16 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6, color: 'var(--text2)' }}>Тэмдэглэл</div>
                  <div style={{ fontSize: 12, color: 'var(--text2)', background: 'var(--surface2)', padding: '10px 14px', borderRadius: 8 }}>{detail.notes}</div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
