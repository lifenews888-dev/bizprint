'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { apiFetch, API_URL } from '@/lib/api'
import { toast } from 'sonner'

const F = "'DM Sans','Segoe UI',system-ui,sans-serif"
const O = '#FF6B00'

const ZOOM_ELIGIBLE_TYPES = ['design', 'signage']
const ZOOM_ELIGIBLE_STATUSES = ['confirmed', 'pending_file', 'file_review', 'file_rejected']

const STATUS: Record<string, { label: string; color: string; bg: string }> = {
  draft: { label: 'Ноорог', color: '#6B7280', bg: '#F3F4F6' },
  quotation_sent: { label: 'Үнийн санал', color: '#8B5CF6', bg: '#EDE9FE' },
  confirmed: { label: 'Баталгаажсан', color: '#2563EB', bg: '#DBEAFE' },
  pending_file: { label: 'Файл хүлээж буй', color: '#D97706', bg: '#FEF3C7' },
  file_review: { label: 'Файл шалгаж буй', color: '#D97706', bg: '#FEF3C7' },
  file_rejected: { label: 'Файл буцаагдсан', color: '#DC2626', bg: '#FEE2E2' },
  on_hold: { label: 'Түр зогссон', color: '#6B7280', bg: '#F3F4F6' },
  in_production: { label: 'Үйлдвэрлэлд', color: '#DB2777', bg: '#FCE7F3' },
  finishing: { label: 'Боловсруулалт', color: '#DB2777', bg: '#FCE7F3' },
  partially_dispatched: { label: 'Хэсэгчлэн илгээсэн', color: '#059669', bg: '#D1FAE5' },
  dispatched: { label: 'Илгээгдсэн', color: '#059669', bg: '#D1FAE5' },
  delivered: { label: 'Хүргэгдсэн', color: '#047857', bg: '#D1FAE5' },
  completed: { label: 'Дууссан', color: '#047857', bg: '#D1FAE5' },
  cancelled: { label: 'Цуцлагдсан', color: '#DC2626', bg: '#FEE2E2' },
}

const STEPPER_STAGES = [
  { key: 'order', label: 'Захиалга', statuses: ['draft', 'quotation_sent', 'confirmed'] },
  { key: 'file', label: 'Файл', statuses: ['pending_file', 'file_review'] },
  { key: 'production', label: 'Үйлдвэрлэл', statuses: ['in_production'] },
  { key: 'finishing', label: 'Боловсруулалт', statuses: ['finishing'] },
  { key: 'delivery', label: 'Хүргэлт', statuses: ['dispatched', 'partially_dispatched'] },
  { key: 'done', label: 'Дууссан', statuses: ['delivered', 'completed'] },
]

type Tab = 'all' | 'active' | 'completed' | 'cancelled'

interface OrderItem {
  id: string
  specs?: { product_name?: string; business_card?: { print_file_url?: string | null }; artwork?: { mode: 'ready' | 'later' | 'chat' | 'design'; files?: unknown[]; note?: string } }
  product_id?: string
  quantity: number
  unit_price?: number | string
}

interface CustomerOrder {
  id: string
  status: string
  product_name?: string
  quantity?: number | string
  total_price?: number | string
  created_at: string
  items?: OrderItem[]
  options?: { product_type?: string; artwork?: { ready?: number; later?: number; chat?: number; design?: number; files?: number } }
  zoom_join_url?: string
  zoom_status?: string
  zoom_scheduled_at?: string
  zoom_meeting_id?: string
  zoom_password?: string
}

interface ScheduleZoomResponse {
  success?: boolean
  meeting_id?: string
  join_url?: string
  password?: string
  scheduled_at?: string
}

export default function OrdersPage() {
  const router = useRouter()
  const [orders, setOrders] = useState<CustomerOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<Tab>('all')
  const [expanded, setExpanded] = useState<string | null>(null)

  useEffect(() => {
    apiFetch<CustomerOrder[]>('/orders/my')
      .then(d => setOrders(Array.isArray(d) ? d : []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const activeStatuses = ['draft','quotation_sent','confirmed','pending_file','file_review','file_rejected','on_hold','in_production','finishing','partially_dispatched','dispatched']
  const filtered = orders.filter(o => {
    if (tab === 'active') return activeStatuses.includes(o.status)
    if (tab === 'completed') return o.status === 'completed' || o.status === 'delivered'
    if (tab === 'cancelled') return o.status === 'cancelled'
    return true
  })
  const counts = {
    all: orders.length,
    active: orders.filter(o => activeStatuses.includes(o.status)).length,
    completed: orders.filter(o => o.status === 'completed' || o.status === 'delivered').length,
    cancelled: orders.filter(o => o.status === 'cancelled').length,
  }

  const downloadInvoice = async (orderId: string) => {
    try {
      const token = localStorage.getItem('token') || ''
      const res = await fetch('/api/orders/' + orderId + '/invoice', { headers: { Authorization: 'Bearer ' + token } })
      if (!res.ok) throw new Error('Failed')
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'invoice-' + orderId.slice(0, 8) + '.pdf'
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      alert('Invoice PDF татахад алдаа гарлаа')
    }
  }

  if (loading) return (
    <div style={{ padding: 40, textAlign: 'center', fontFamily: F, color: 'var(--text3)' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {[1,2,3].map(i => <div key={i} style={{ height: 100, background: 'var(--surface)', borderRadius: 14, animation: 'pulse 1.5s infinite' }} />)}
      </div>
      <style>{`@keyframes pulse{0%,100%{opacity:1}50%{opacity:0.5}}`}</style>
    </div>
  )

  return (
    <div style={{ padding: '24px 28px', fontFamily: F, maxWidth: 960, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, margin: '0 0 4px' }}>Захиалгууд</h1>
          <p style={{ color: 'var(--text3)', fontSize: 14, margin: 0 }}>Таны хэвлэлийн захиалгууд</p>
        </div>
        <button onClick={() => router.push('/dashboard/customer/new-order')} style={{ background: O, color: '#fff', border: 'none', borderRadius: 10, padding: '10px 20px', fontSize: 13, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
          + Шинэ захиалга
        </button>
      </div>

      <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: 12, padding: '12px 16px', marginBottom: 16, fontSize: 13, lineHeight: 1.6, color: '#92400E' }}>
        📁 <b>Хэвлэлийн файлаа татаж аваарай.</b> Эх бэлтгэл, хэвлэлийн файл захиалга дууссанаас хойш {RETENTION_DAYS} хоногийн дараа системээс устгагдана.
        Захиалгын түүх, дизайны мэдээлэл хадгалагдсаар байх тул дахин хэвлүүлэх бол бидэнд хэлэхэд болно.
      </div>

      <div style={{ display: 'flex', gap: 4, marginBottom: 20, borderBottom: '1px solid var(--border)' }}>
        {([{ key: 'all', label: 'Бүгд' }, { key: 'active', label: 'Идэвхтэй' }, { key: 'completed', label: 'Дууссан' }, { key: 'cancelled', label: 'Цуцлагдсан' }] as { key: Tab; label: string }[]).map(t => (
          <button key={t.key} onClick={() => setTab(t.key)} style={{ background: 'none', border: 'none', padding: '10px 16px', fontSize: 13, fontWeight: 600, cursor: 'pointer', color: tab === t.key ? O : 'var(--text3)', borderBottom: tab === t.key ? `2px solid ${O}` : '2px solid transparent', marginBottom: -1 }}>
            {t.label} <span style={{ fontSize: 11, opacity: 0.7 }}>({counts[t.key]})</span>
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div style={{ background: 'var(--surface)', borderRadius: 16, padding: 48, textAlign: 'center', border: '1px solid var(--border)' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>📦</div>
          <div style={{ fontSize: 18, fontWeight: 600 }}>Захиалга байхгүй</div>
          <p style={{ color: 'var(--text3)', fontSize: 14, marginTop: 8 }}>Эхний захиалгаа өгөөрэй</p>
          <button onClick={() => router.push('/dashboard/customer/new-order')} style={{ marginTop: 16, background: O, color: '#fff', border: 'none', borderRadius: 10, padding: '10px 24px', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
            Захиалга өгөх
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {filtered.map(o => {
            const s = STATUS[o.status] || STATUS.draft
            const isExpanded = expanded === o.id
            const orderItems = o.items ?? []
            return (
              <div key={o.id} style={{ background: 'var(--surface)', borderRadius: 14, border: '1px solid var(--border)', overflow: 'hidden', transition: 'box-shadow 0.15s' }}>
                <div onClick={() => setExpanded(isExpanded ? null : o.id)} style={{ padding: '18px 22px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
                      <span style={{ fontSize: 15, fontWeight: 600 }}>{o.product_name || 'Захиалга'}</span>
                      <span style={{ padding: '2px 10px', borderRadius: 20, background: s.bg, color: s.color, fontSize: 11, fontWeight: 600 }}>{s.label}</span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text3)' }}>#{o.id?.slice(0, 8)} · {o.quantity}ш · {new Date(o.created_at).toLocaleDateString('mn-MN')}</div>
                  </div>
                  <div style={{ textAlign: 'right', display: 'flex', alignItems: 'center', gap: 16 }}>
                    <div style={{ fontSize: 17, fontWeight: 700 }}>₮{Number(o.total_price || 0).toLocaleString()}</div>
                    <span style={{ fontSize: 16, color: 'var(--text3)', transition: 'transform 0.2s', transform: isExpanded ? 'rotate(180deg)' : 'none' }}>▾</span>
                  </div>
                </div>

                {isExpanded && o.status !== 'cancelled' && (
                  <div style={{ padding: '0 22px 20px', borderTop: '1px solid var(--border)' }}>
                    <div style={{ padding: '18px 0 10px', display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div style={{ flex: 1 }}><OrderStepper status={o.status} /></div>
                      <button onClick={(e) => { e.stopPropagation(); downloadInvoice(o.id) }} style={{ background: 'none', border: '1px solid #FF6B00', color: '#FF6B00', padding: '3px 10px', borderRadius: 4, cursor: 'pointer', fontSize: 12 }}>PDF</button>
                    </div>

                    {orderItems.length > 0 && (
                      <div style={{ marginBottom: 12 }}>
                        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text3)', marginBottom: 6 }}>Барааны жагсаалт:</div>
                        {orderItems.map(item => (
                          <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '4px 0', borderBottom: '1px solid var(--border)' }}>
                            <span>
                              {item.specs?.product_name || item.product_id?.slice(0, 8)}
                              {item.specs?.artwork && (
                                <span style={{ marginLeft: 8, fontSize: 11.5, padding: '1px 8px', borderRadius: 99, background: item.specs.artwork.mode === 'ready' ? '#DCFCE7' : '#FEF3C7', color: item.specs.artwork.mode === 'ready' ? '#166534' : '#92400E' }}>
                                  {{ ready: `Файл илгээсэн (${item.specs.artwork.files?.length || 0})`, later: 'Файл хүлээгдэж байна', chat: 'Зөвлөгөө — бид холбогдоно', design: 'Загвар гаргуулна' }[item.specs.artwork.mode]}
                                </span>
                              )}
                              {item.specs?.business_card?.print_file_url && (
                                <a href={item.specs.business_card.print_file_url} target="_blank" rel="noreferrer" download style={{ marginLeft: 8, color: O, fontWeight: 600 }}>⬇ Хэвлэлийн PDF</a>
                              )}
                            </span>
                            <span style={{ fontWeight: 600 }}>{item.quantity}ш × ₮{Number(item.unit_price).toLocaleString()}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    <OrderFiles orderId={o.id} />

                    <ZoomSection order={o} onUpdate={(updated) => setOrders(prev => prev.map(ord => ord.id === updated.id ? { ...ord, ...updated } : ord))} />

                    <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                      {(o.status === 'pending_file' || o.status === 'file_rejected' || (['draft', 'confirmed'].includes(o.status) && !!(o.options?.artwork?.later || o.options?.artwork?.chat || o.options?.artwork?.design))) && <ActionButton label="📁 Файл / лого илгээх" color="#D97706" onClick={() => router.push(`/dashboard/customer/orders/${o.id}/upload`)} />}
                      <ActionButton label="💬 Чат" color="#3B82F6" onClick={() => router.push('/dashboard/customer/chat')} />
                      {(o.status === 'delivered' || o.status === 'completed') && <ActionButton label="⭐ Үнэлгээ" color="#F59E0B" onClick={() => {}} />}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
      <style>{`@keyframes pulse{0%,100%{opacity:1}50%{opacity:0.5}}`}</style>
    </div>
  )
}

function OrderStepper({ status }: { status: string }) {
  let activeStageIndex = -1
  for (let i = 0; i < STEPPER_STAGES.length; i++) {
    if (STEPPER_STAGES[i].statuses.includes(status)) { activeStageIndex = i; break }
  }
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 0 }}>
      {STEPPER_STAGES.map((stage, i) => {
        const isPast = i < activeStageIndex
        const isActive = i === activeStageIndex
        const color = isPast ? '#10B981' : isActive ? O : 'var(--border)'
        const textColor = isPast ? '#10B981' : isActive ? O : 'var(--text3)'
        return (
          <div key={stage.key} style={{ display: 'flex', alignItems: 'center', flex: i < STEPPER_STAGES.length - 1 ? 1 : 'none' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, minWidth: 50 }}>
              <div style={{ width: isActive ? 28 : 22, height: isActive ? 28 : 22, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: isPast || isActive ? color : 'transparent', border: `2px solid ${color}`, color: isPast || isActive ? '#fff' : 'var(--text3)', fontSize: isActive ? 13 : 11, fontWeight: 700, transition: 'all 0.3s' }}>{isPast ? '✓' : i + 1}</div>
              <span style={{ fontSize: 10, fontWeight: isActive ? 700 : 500, color: textColor, whiteSpace: 'nowrap' }}>{stage.label}</span>
            </div>
            {i < STEPPER_STAGES.length - 1 && <div style={{ flex: 1, height: 2, background: isPast ? '#10B981' : 'var(--border)', margin: '0 4px', marginBottom: 18, transition: 'background 0.3s' }} />}
          </div>
        )
      })}
    </div>
  )
}

function ZoomSection({ order, onUpdate }: { order: CustomerOrder; onUpdate: (o: Partial<CustomerOrder> & { id: string }) => void }) {
  const [scheduling, setScheduling] = useState(false)
  const [showPicker, setShowPicker] = useState(false)
  const [scheduledAt, setScheduledAt] = useState('')
  const productType = order.options?.product_type || ''
  const productName = order.product_name || ''
  const isEligible = ZOOM_ELIGIBLE_STATUSES.includes(order.status) && (ZOOM_ELIGIBLE_TYPES.includes(productType) || productName.includes('Хаяг') || productName.includes('реклам') || productName.includes('Эх бэлтгэл') || productName.includes('дизайн') || productName.includes('самбар') || productName.includes('signage') || productName.includes('design'))

  if (order.zoom_join_url && order.zoom_status !== 'completed') return (
    <div style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: 12, padding: 16, marginBottom: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}><span style={{ fontSize: 16 }}>📹</span><span style={{ fontSize: 14, fontWeight: 700, color: '#1D4ED8' }}>Zoom уулзалт {order.zoom_status === 'active' ? '— Идэвхтэй!' : '— Товлогдсон'}</span></div>
      {order.zoom_scheduled_at && <div style={{ fontSize: 13, color: '#1E40AF', marginBottom: 8 }}>🕐 {new Date(order.zoom_scheduled_at).toLocaleString('mn-MN', { timeZone: 'Asia/Ulaanbaatar' })}</div>}
      {order.zoom_meeting_id && <div style={{ fontSize: 12, color: '#3B82F6', marginBottom: 4 }}>Meeting ID: <strong>{order.zoom_meeting_id}</strong></div>}
      {order.zoom_password && <div style={{ fontSize: 12, color: '#3B82F6', marginBottom: 8 }}>Passcode: <strong style={{ letterSpacing: 1 }}>{order.zoom_password}</strong></div>}
      <a href={order.zoom_join_url} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: '#2563EB', color: '#fff', padding: '8px 20px', borderRadius: 8, textDecoration: 'none', fontWeight: 700, fontSize: 13 }}>📹 Zoom-д нэгдэх</a>
    </div>
  )

  if (order.zoom_status === 'completed') return <div style={{ background: '#F0FDF4', border: '1px solid #86EFAC', borderRadius: 12, padding: 12, marginBottom: 12, fontSize: 13, color: '#166534' }}>✅ Zoom уулзалт амжилттай дууслаа. Файлаа оруулна уу.</div>
  if (!isEligible) return null

  const handleSchedule = async () => {
    setScheduling(true)
    try {
      const res = await apiFetch<ScheduleZoomResponse>(`/orders/${order.id}/schedule-zoom`, { method: 'POST', body: { scheduled_at: scheduledAt || undefined } })
      if (res?.success) {
        toast.success('Zoom уулзалт товлогдлоо!')
        onUpdate({ id: order.id, zoom_meeting_id: res.meeting_id, zoom_join_url: res.join_url, zoom_password: res.password, zoom_scheduled_at: res.scheduled_at, zoom_status: 'scheduled' })
        setShowPicker(false)
      }
    } catch (e: unknown) { toast.error(e instanceof Error ? e.message : 'Алдаа гарлаа') } finally { setScheduling(false) }
  }

  return (
    <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: 12, padding: 16, marginBottom: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}><span style={{ fontSize: 16 }}>📹</span><span style={{ fontSize: 14, fontWeight: 700, color: '#92400E' }}>Zoom уулзалт товлох</span></div>
      <p style={{ fontSize: 12, color: '#92400E', margin: '0 0 12px' }}>Эх бэлтгэл / хаяг самбарын дизайны талаар ярилцах уулзалт товлох боломжтой.</p>
      {showPicker ? (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <input type="datetime-local" value={scheduledAt} onChange={e => setScheduledAt(e.target.value)} onClick={e => e.stopPropagation()} style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #FDE68A', fontSize: 13, background: '#fff', color: '#374151' }} />
          <button onClick={(e) => { e.stopPropagation(); handleSchedule() }} disabled={scheduling} style={{ background: '#2563EB', color: '#fff', border: 'none', borderRadius: 8, padding: '8px 16px', fontSize: 13, fontWeight: 700, cursor: 'pointer', opacity: scheduling ? 0.6 : 1 }}>{scheduling ? '⏳...' : '✅ Товлох'}</button>
          <button onClick={(e) => { e.stopPropagation(); handleSchedule() }} disabled={scheduling} style={{ background: '#059669', color: '#fff', border: 'none', borderRadius: 8, padding: '8px 16px', fontSize: 13, fontWeight: 700, cursor: 'pointer', opacity: scheduling ? 0.6 : 1 }}>⚡ Одоо эхлүүлэх</button>
          <button onClick={(e) => { e.stopPropagation(); setShowPicker(false) }} style={{ background: 'none', border: 'none', color: '#92400E', fontSize: 12, cursor: 'pointer' }}>Болих</button>
        </div>
      ) : <button onClick={(e) => { e.stopPropagation(); setShowPicker(true) }} style={{ background: '#2563EB', color: '#fff', border: 'none', borderRadius: 8, padding: '8px 18px', fontSize: 13, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>📹 Zoom уулзалт товлох</button>}
    </div>
  )
}

function ActionButton({ label, color, onClick }: { label: string; color: string; onClick: () => void }) {
  return <button onClick={(e) => { e.stopPropagation(); onClick() }} style={{ background: `${color}15`, color, border: `1px solid ${color}30`, borderRadius: 8, padding: '6px 14px', fontSize: 12, fontWeight: 600, cursor: 'pointer', transition: 'all 0.15s' }}>{label}</button>
}

/** Хэвлэлийн файл хадгалах хугацаа (backend FILE_RETENTION_DAYS-тэй ижил) */
const RETENTION_DAYS = 60
const DELETED_MARK = 'хадгалах хугацаа дууссан'

type OrderFile = { id: string; filename: string; path: string; created_at: string; notes?: string | null }

/** Захиалгын файлууд: татах холбоос; хугацаа дууссан файлыг «устгагдсан» гэж харуулна. */
function OrderFiles({ orderId }: { orderId: string }) {
  const [files, setFiles] = useState<OrderFile[] | null>(null)
  useEffect(() => {
    apiFetch<OrderFile[] | { files?: OrderFile[] }>(`/orders/${orderId}/files`)
      .then((d) => setFiles(Array.isArray(d) ? d : d?.files || []))
      .catch(() => setFiles([]))
  }, [orderId])
  if (!files?.length) return null
  const href = (p: string) => (p.startsWith('http') ? p : `${API_URL}${p.startsWith('/') ? '' : '/'}${p}`)
  return (
    <div style={{ marginTop: 10, marginBottom: 10 }}>
      <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text3)', marginBottom: 6 }}>Файлууд</div>
      {files.map((f) => {
        const gone = String(f.notes || '').includes(DELETED_MARK)
        return (
          <div key={f.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13, padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.filename}</span>
            {gone
              ? <span style={{ color: 'var(--text3)', whiteSpace: 'nowrap' }}>Хугацаа дуусч устгагдсан</span>
              : <a href={href(f.path)} target="_blank" rel="noreferrer" download style={{ color: O, fontWeight: 600, whiteSpace: 'nowrap' }}>⬇ Татах</a>}
          </div>
        )
      })}
    </div>
  )
}
