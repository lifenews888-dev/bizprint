'use client'
import { useState, useEffect } from 'react'
import { useParams } from 'next/navigation'
import { apiFetch } from '@/lib/api'
import { QRCodeSVG } from 'qrcode.react'
import type { CSSProperties } from 'react'
import InvitationEditor from '@/components/invitations/InvitationEditor'

const FONT = "'DM Sans','Segoe UI',system-ui,sans-serif"
const ORANGE = '#D9531F'

const RSVP_LABELS: Record<string, { text: string; color: string }> = {
  attending: { text: 'Ирнэ', color: '#10B981' },
  declined: { text: 'Ирэхгүй', color: '#EF4444' },
  maybe: { text: 'Магадгүй', color: '#F59E0B' },
  pending: { text: 'Хүлээгдэж буй', color: '#6B7280' },
}

export default function InvitationDetail() {
  const { id } = useParams()
  const [inv, setInv] = useState<any>(null)
  const [guests, setGuests] = useState<any[]>([])
  const [stats, setStats] = useState<any>(null)
  const [tab, setTab] = useState<'details' | 'edit' | 'guests' | 'analytics'>(() => {
    if (typeof window === 'undefined') return 'details'
    const t = new URLSearchParams(window.location.search).get('tab')
    return t === 'edit' || t === 'guests' || t === 'analytics' ? t : 'details'
  })
  const [guestForm, setGuestForm] = useState({ name: '', phone: '', email: '', delivery: 'digital' })
  const [bulk, setBulk] = useState('')
  const [showBulk, setShowBulk] = useState(false)
  const [filter, setFilter] = useState<'all' | 'paper' | 'digital'>('all')
  const [toast, setToast] = useState('')
  const flash = (m: string) => { setToast(m); setTimeout(() => setToast(''), 2200) }
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      apiFetch(`/invitations/my`).then((list: any) => (Array.isArray(list) ? list : []).find((i: any) => i.id === id)),
      apiFetch(`/invitations/${id}/guests`).catch(() => []),
      apiFetch(`/invitations/${id}/rsvp-stats`).catch(() => null),
    ]).then(([i, g, s]: any[]) => { setInv(i); setGuests(g as any); setStats(s) }).finally(() => setLoading(false))
  }, [id])

  const addGuest = async () => {
    if (!guestForm.name) return
    const g = await apiFetch(`/invitations/${id}/guests`, { method: 'POST', body: guestForm })
    setGuests([...guests, g])
    setGuestForm({ name: '', phone: '', email: '', delivery: guestForm.delivery })
  }

  /** Мөр бүрт «Нэр, утас» — Excel-ээс хуулж буулгаж болно (таб, таслал) */
  const addBulk = async () => {
    const rows = bulk.split('\n').map((l) => l.split(/\t|,|;/).map((x) => x.trim())).filter((r) => r[0])
    if (!rows.length) return
    const list = rows.map(([name, phone]) => ({ name, phone: phone || undefined, delivery: guestForm.delivery }))
    const r = await apiFetch(`/invitations/${id}/guests/bulk`, { method: 'POST', body: { guests: list } }).catch(() => null)
    if (Array.isArray(r)) { setGuests([...guests, ...r]); setBulk(''); setShowBulk(false); flash(`${r.length} зочин нэмэгдлээ`) }
  }

  const setDelivery = async (g: any, delivery: string) => {
    setGuests((xs) => xs.map((x) => (x.id === g.id ? { ...x, delivery } : x)))
    await apiFetch(`/invitations/guests/${g.id}`, { method: 'PATCH', body: { delivery } }).catch(() => flash('Хадгалж чадсангүй'))
  }

  const removeGuest = async (g: any) => {
    if (!window.confirm(`${g.name}-г жагсаалтаас хасах уу?`)) return
    await apiFetch(`/invitations/guests/${g.id}`, { method: 'DELETE' }).catch(() => null)
    setGuests((xs) => xs.filter((x) => x.id !== g.id))
  }

  const publishInvitation = async () => {
    const updated = await apiFetch(`/invitations/${id}/publish`, { method: 'POST' })
    setInv(updated)
  }

  if (loading) return <div style={{ padding: 40, textAlign: 'center', fontFamily: FONT, color: '#9CA3AF' }}>Ачааллаж байна...</div>
  if (!inv) return <div style={{ padding: 40, textAlign: 'center', fontFamily: FONT, color: '#EF4444' }}>Урилга олдсонгүй</div>

  const baseUrl = typeof window !== 'undefined' ? window.location.origin : (process.env.NEXT_PUBLIC_SITE_URL || 'https://bizprint.mn')
  const inviteUrl = `${baseUrl}/invite/${inv.slug}`
  const guestUrl = (g: any) => `${baseUrl}/invite/${inv.slug}?t=${g.invite_token}`
  const guestText = (g: any) => `Эрхэм ${g.name} танаа, ${inv.title}-д хүндэтгэн урьж байна. Урилга, байршил, ирэх эсэхээ мэдэгдэх: ${guestUrl(g)}`
  const shareGuest = async (g: any) => {
    const text = guestText(g)
    try {
      if (navigator.share) { await navigator.share({ title: inv.title, text }); return }
    } catch { return }
    await navigator.clipboard.writeText(text); flash('Урилгын текст, холбоос хуулагдлаа — Messenger, Viber-т буулгана уу')
  }
  const paperCount = guests.filter((g) => g.delivery === 'paper' || g.delivery === 'both').length
  const digitalOnly = guests.filter((g) => !g.delivery || g.delivery === 'digital')
  const shown = guests.filter((g) => filter === 'all' || (filter === 'paper' ? g.delivery === 'paper' || g.delivery === 'both' : !g.delivery || g.delivery === 'digital' || g.delivery === 'both'))
  const designUrl = (personal: boolean) => `/business-cards/design?t=IV-01&kind=invitation&inv=${inv.id}${personal ? '&personal=1' : ''}`

  return (
    <div style={{ padding: 24, fontFamily: FONT, maxWidth: 900, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <a href="/dashboard/customer/invitations" style={{ fontSize: 13, color: ORANGE, textDecoration: 'none' }}>&larr; Бүх урилгууд</a>
          <h1 style={{ fontSize: 22, fontWeight: 700, margin: '4px 0 0' }}>{inv.title}</h1>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {inv.status === 'draft' && (
            <button onClick={publishInvitation} style={{ padding: '10px 24px', background: '#10B981', color: '#fff', border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>Нийтлэх</button>
          )}
          <button onClick={() => navigator.clipboard.writeText(inviteUrl)} style={{ padding: '10px 24px', background: 'var(--surface2, #F3F4F6)', color: 'var(--text, #374151)', border: 'none', borderRadius: 10, fontSize: 14, cursor: 'pointer' }}>Линк хуулах</button>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 0, marginBottom: 24, borderBottom: '1px solid var(--border, #E5E7EB)' }}>
        {(['details', 'edit', 'guests', 'analytics'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)} style={{ padding: '12px 24px', background: 'none', border: 'none', borderBottom: tab === t ? `2px solid ${ORANGE}` : '2px solid transparent', color: tab === t ? ORANGE : '#6B7280', fontWeight: tab === t ? 600 : 400, cursor: 'pointer', fontSize: 14 }}>
            {t === 'details' ? 'Дэлгэрэнгүй' : t === 'edit' ? 'Засах' : t === 'guests' ? `Зочид (${guests.length})` : 'Аналитик'}
          </button>
        ))}
      </div>

      {/* Details Tab */}
      {tab === 'details' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          {/* QR + Link */}
          <div style={{ background: 'var(--surface, #fff)', borderRadius: 16, padding: 24, border: '1px solid var(--border, #E5E7EB)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
            <QRCodeSVG value={inviteUrl} size={180} bgColor="#FFFFFF" fgColor="#000000" level="M" />
            <div style={{ fontSize: 13, color: '#6B7280', textAlign: 'center', wordBreak: 'break-all' }}>{inviteUrl}</div>
            <div style={{ display: 'flex', gap: 12, fontSize: 13 }}>
              <span style={{ color: '#6B7280' }}>{inv.view_count} үзсэн</span>
              <span style={{ color: '#10B981' }}>{inv.rsvp_count} хариулсан</span>
            </div>
          </div>

          {/* Event info */}
          <div style={{ background: 'var(--surface, #fff)', borderRadius: 16, padding: 24, border: '1px solid var(--border, #E5E7EB)' }}>
            <h3 style={{ fontSize: 16, fontWeight: 600, margin: '0 0 16px' }}>Арга хэмжээ</h3>
            <div style={{ display: 'grid', gap: 12 }}>
              <Info label="Огноо" value={inv.event_date ? new Date(inv.event_date).toLocaleDateString('mn-MN') : '-'} />
              <Info label="Цаг" value={inv.event_time || '-'} />
              <Info label="Байршил" value={inv.venue_name || '-'} />
              <Info label="Хаяг" value={inv.venue_address || '-'} />
              <Info label="Статус" value={inv.status} />
            </div>
          </div>
        </div>
      )}

      {tab === 'edit' && <InvitationEditor inv={inv} onSaved={(x) => setInv(x)} />}

      {/* Хэвлэмэл урилга */}
      {tab === 'details' && (
        <div style={{ marginTop: 16, background: 'linear-gradient(135deg,#fff7ed,#fff)', borderRadius: 16, padding: 24, border: '1px solid #fed7aa' }}>
          <h3 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 6px' }}>🖨️ Цаасан урилга хэвлүүлэх</h3>
          <p style={{ fontSize: 13.5, color: '#4b5563', margin: '0 0 14px', lineHeight: 1.5 }}>
            Энэ урилгын мэдээллээр цаасан урилгаа загварчилна — ар талд нь энэ цахим урилга руу орох QR хэвлэгдэнэ.
            «Хувийн урилга» сонговол зочин бүрийн нэр, хувийн QR тус тусдаа хэвлэгдэж, хэн ирэхийг та хянана.
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <a href={designUrl(false)} style={{ padding: '10px 18px', background: ORANGE, color: '#fff', borderRadius: 10, fontSize: 14, fontWeight: 600, textDecoration: 'none' }}>Нийтлэг урилга (нэг QR)</a>
            <a href={designUrl(true)} style={{ padding: '10px 18px', background: '#fff', color: ORANGE, border: `1.5px solid ${ORANGE}`, borderRadius: 10, fontSize: 14, fontWeight: 600, textDecoration: 'none' }}>Хувийн урилга — {paperCount} зочин</a>
          </div>
          {paperCount === 0 && <p style={{ fontSize: 12, color: '#9a3412', margin: '10px 0 0' }}>Хувийн урилгад «Зочид» хэсэгт зочдоо нэмээд «Цаасан» гэж тэмдэглэнэ.</p>}
        </div>
      )}

      {/* Guests Tab */}
      {tab === 'guests' && (
        <div>
          {/* RSVP Summary */}
          {stats && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(max(150px, 22%), 1fr))', gap: 12, marginBottom: 20 }}>
              <KpiBox label="Ирнэ" value={stats.attending} color="#10B981" />
              <KpiBox label={`Ирэх хүн (хүүхэд ${guests.filter((g: any) => g.rsvp_status === 'attending').reduce((n: number, g: any) => n + (g.children_count || 0), 0)})`} value={stats.total_guest_count || 0} color="#2563EB" />
              <KpiBox label="Ирэхгүй" value={stats.declined} color="#EF4444" />
              <KpiBox label="Магадгүй" value={stats.maybe} color="#F59E0B" />
              <KpiBox label="Хүлээгдэж буй" value={stats.pending} color="#6B7280" />
            </div>
          )}

          {/* Add guest */}
          <div style={{ background: 'var(--surface, #fff)', borderRadius: 16, padding: 20, border: '1px solid var(--border, #E5E7EB)', marginBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ fontSize: 15, fontWeight: 600, margin: 0 }}>Зочин нэмэх</h3>
              <button onClick={() => setShowBulk(!showBulk)} style={{ background: 'none', border: 'none', color: ORANGE, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>{showBulk ? 'Нэг нэгээр' : 'Олноор нэмэх (жагсаалт буулгах)'}</button>
            </div>
            {showBulk ? (
              <div>
                <textarea value={bulk} onChange={(e) => setBulk(e.target.value)} rows={6} placeholder={'Мөр бүрт: Нэр, утас\nБатбаяр, 99112233\nСарангэрэл, 88001122'} style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid var(--border, #E5E7EB)', fontSize: 14, fontFamily: FONT, boxSizing: 'border-box' }} />
                <div style={{ display: 'flex', gap: 8, marginTop: 8, alignItems: 'center' }}>
                  <DeliverySelect value={guestForm.delivery} onChange={(v) => setGuestForm({ ...guestForm, delivery: v })} />
                  <button onClick={addBulk} style={{ padding: '10px 20px', background: ORANGE, color: '#fff', border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>Жагсаалтыг нэмэх</button>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input value={guestForm.name} onChange={e => setGuestForm({ ...guestForm, name: e.target.value })} placeholder="Нэр *" style={{ flex: 1, minWidth: 140, padding: '10px 14px', borderRadius: 10, border: '1px solid var(--border, #E5E7EB)', fontSize: 14, background: 'var(--bg, #fff)', color: 'var(--text, #000)' }} />
                <input value={guestForm.phone} onChange={e => setGuestForm({ ...guestForm, phone: e.target.value })} placeholder="Утас" style={{ flex: 1, minWidth: 120, padding: '10px 14px', borderRadius: 10, border: '1px solid var(--border, #E5E7EB)', fontSize: 14, background: 'var(--bg, #fff)', color: 'var(--text, #000)' }} />
                <DeliverySelect value={guestForm.delivery} onChange={(v) => setGuestForm({ ...guestForm, delivery: v })} />
                <button onClick={addGuest} style={{ padding: '10px 20px', background: ORANGE, color: '#fff', border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}>Нэмэх</button>
              </div>
            )}
            <p style={{ fontSize: 12, color: '#6B7280', margin: '10px 0 0' }}>«Цаасан» — хэвлэмэл урилга гардуулна. «Цахим» — хувийн холбоосыг Messenger, Viber, SMS-ээр илгээнэ. Зочин бүрийн холбоос өөр тул хэн үзсэн, хэн ирэхийг харна.</p>
          </div>

          {/* Цахимаар илгээх */}
          {digitalOnly.length > 0 && (
            <div style={{ background: '#EFF6FF', borderRadius: 14, padding: 14, border: '1px solid #BFDBFE', marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 13.5, color: '#1E3A8A' }}>📲 {digitalOnly.length} зочинд цаасан урилга очихгүй — хувийн холбоосыг нь илгээнэ үү.</span>
              <button onClick={async () => { await navigator.clipboard.writeText(digitalOnly.map(guestText).join('\n\n')); flash('Бүх цахим зочны урилгын текст хуулагдлаа') }} style={{ padding: '8px 14px', background: '#1D4ED8', color: '#fff', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>Бүгдийг хуулах</button>
            </div>
          )}

          <div style={{ display: 'flex', gap: 6, marginBottom: 10, flexWrap: 'wrap' }}>
            <button onClick={() => {
              const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
              const head = ['Нэр', 'Утас', 'Урилга', 'Хариу', 'Хүн', 'Үүнээс хүүхэд', 'Үзсэн', 'Мессеж', 'Хувийн холбоос']
              const rows = guests.map((g: any) => [g.name, g.phone, g.delivery === 'paper' ? 'Цаасан' : g.delivery === 'both' ? 'Хоёулаа' : 'Цахим', (RSVP_LABELS[g.rsvp_status] || RSVP_LABELS.pending).text, g.rsvp_status === 'attending' ? g.guest_count : '', g.rsvp_status === 'attending' ? g.children_count || 0 : '', g.has_viewed ? 'Тийм' : 'Үгүй', g.message, guestUrl(g)])
              const csv = '\ufeff' + [head, ...rows].map((r) => r.map(esc).join(',')).join('\n')
              const a = document.createElement('a')
              a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
              a.download = `${inv.slug}-zochid.csv`
              a.click()
            }} style={{ padding: '6px 12px', borderRadius: 999, border: '1px solid var(--border, #E5E7EB)', background: 'transparent', color: '#374151', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', order: 9, marginLeft: 'auto' }}>⬇ Excel (CSV)</button>
            {([['all', `Бүгд (${guests.length})`], ['paper', `Цаасан (${paperCount})`], ['digital', `Цахим (${guests.length - guests.filter((g) => g.delivery === 'paper').length})`]] as const).map(([k, l]) => (
              <button key={k} onClick={() => setFilter(k)} style={{ padding: '6px 12px', borderRadius: 999, border: filter === k ? `1.5px solid ${ORANGE}` : '1px solid var(--border, #E5E7EB)', background: filter === k ? '#FFF7ED' : 'transparent', color: filter === k ? ORANGE : '#6B7280', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}>{l}</button>
            ))}
          </div>

          {/* Guest list */}
          <div style={{ background: 'var(--surface, #fff)', borderRadius: 16, border: '1px solid var(--border, #E5E7EB)', overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
              <thead>
                <tr style={{ background: 'var(--surface2, #F9FAFB)' }}>
                  <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 600, color: '#6B7280' }}>Нэр</th>
                  <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 600, color: '#6B7280' }}>Утас</th>
                  <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 600, color: '#6B7280' }}>Урилга</th>
                  <th style={{ padding: '12px 16px', textAlign: 'center', fontWeight: 600, color: '#6B7280' }}>RSVP</th>
                  <th style={{ padding: '12px 16px', textAlign: 'center', fontWeight: 600, color: '#6B7280' }}>Үзсэн</th>
                  <th style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 600, color: '#6B7280' }}>Илгээх</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((g: any) => {
                  const rs = RSVP_LABELS[g.rsvp_status] || RSVP_LABELS.pending
                  return (
                    <tr key={g.id} style={{ borderTop: '1px solid var(--border, #E5E7EB)' }}>
                      <td style={{ padding: '10px 16px', color: 'var(--text, #111)' }}>{g.name}{g.guest_count > 1 ? <span style={{ color: '#9CA3AF', fontSize: 12 }}> · {g.guest_count} хүн</span> : null}</td>
                      <td style={{ padding: '10px 16px', color: '#6B7280' }}>{g.phone || '-'}</td>
                      <td style={{ padding: '10px 16px' }}><DeliverySelect small value={g.delivery || 'digital'} onChange={(v) => setDelivery(g, v)} /></td>
                      <td style={{ padding: '10px 16px', textAlign: 'center' }}><span style={{ color: rs.color, fontWeight: 600 }}>{rs.text}</span></td>
                      <td style={{ padding: '10px 16px', textAlign: 'center', color: '#6B7280' }}>{g.has_viewed ? 'Тийм' : 'Үгүй'}</td>
                      <td style={{ padding: '10px 16px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <button title="Хуваалцах / хуулах" onClick={() => shareGuest(g)} style={iconBtn}>📤</button>
                        {g.phone && <a title="SMS" href={`sms:${String(g.phone).replace(/\s/g, '')}?&body=${encodeURIComponent(guestText(g))}`} style={{ ...iconBtn, textDecoration: 'none', display: 'inline-block' }}>💬</a>}
                        <button title="Холбоос хуулах" onClick={async () => { await navigator.clipboard.writeText(guestUrl(g)); flash('Холбоос хуулагдлаа') }} style={iconBtn}>🔗</button>
                        <button title="Хасах" onClick={() => removeGuest(g)} style={{ ...iconBtn, color: '#EF4444' }}>✕</button>
                      </td>
                    </tr>
                  )
                })}
                {shown.length === 0 && (
                  <tr><td colSpan={6} style={{ padding: 32, textAlign: 'center', color: '#9CA3AF' }}>Зочин нэмээгүй байна</td></tr>
                )}
              </tbody>
            </table>
          </div>
          {inv.status === 'draft' && <p style={{ fontSize: 12.5, color: '#B45309', marginTop: 10 }}>Урилга ноорог байна — зочдод илгээхээс өмнө «Нийтлэх» дарна уу.</p>}
        </div>
      )}

      {/* Analytics Tab */}
      {tab === 'analytics' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(max(160px, 30%), 1fr))', gap: 16 }}>
          <KpiBox label="Нийт үзсэн" value={inv.view_count} color={ORANGE} />
          <KpiBox label="RSVP хариулсан" value={inv.rsvp_count} color="#10B981" />
          <KpiBox label="Хуваалцсан" value={inv.share_count} color="#8B5CF6" />
        </div>
      )}
      {toast && <div style={{ position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)', background: '#111827', color: '#fff', padding: '10px 18px', borderRadius: 10, fontSize: 13.5, zIndex: 50 }}>{toast}</div>}
    </div>
  )
}

const iconBtn: CSSProperties = { marginLeft: 4, width: 32, height: 32, borderRadius: 8, border: '1px solid var(--border, #E5E7EB)', background: 'var(--surface, #fff)', cursor: 'pointer', fontSize: 14, lineHeight: '30px', textAlign: 'center' }

function DeliverySelect({ value, onChange, small }: { value: string; onChange: (v: string) => void; small?: boolean }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} style={{ padding: small ? '6px 8px' : '10px 12px', borderRadius: 10, border: '1px solid var(--border, #E5E7EB)', fontSize: small ? 13 : 14, background: 'var(--bg, #fff)', color: 'var(--text, #000)' }}>
      <option value="digital">📲 Цахим</option>
      <option value="paper">🖨️ Цаасан</option>
      <option value="both">Хоёулаа</option>
    </select>
  )
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div style={{ fontSize: 12, color: '#9CA3AF', marginBottom: 2 }}>{label}</div>
      <div style={{ fontSize: 14, color: 'var(--text, #111)' }}>{value}</div>
    </div>
  )
}

function KpiBox({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div style={{ background: 'var(--surface, #fff)', borderRadius: 14, padding: 20, border: '1px solid var(--border, #E5E7EB)', textAlign: 'center' }}>
      <div style={{ fontSize: 28, fontWeight: 700, color }}>{value}</div>
      <div style={{ fontSize: 13, color: '#6B7280', marginTop: 4 }}>{label}</div>
    </div>
  )
}
