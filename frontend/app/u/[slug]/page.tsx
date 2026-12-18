'use client'
import { useState, useEffect, type CSSProperties, type ReactNode } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { QRCodeSVG } from 'qrcode.react'
import { ArrowUpRight, Check, Copy, Globe, Mail, MapPin, Pencil, Phone, QrCode, Share2, UserPlus, X } from 'lucide-react'

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'

const SOCIAL_META: Record<string, { short: string; color: string; label: string }> = {
  facebook:  { short: 'f',  color: '#1877F2', label: 'Facebook' },
  instagram: { short: 'IG', color: '#E4405F', label: 'Instagram' },
  linkedin:  { short: 'in', color: '#0A66C2', label: 'LinkedIn' },
  tiktok:    { short: 'TT', color: '#111111', label: 'TikTok' },
  twitter:   { short: 'X',  color: '#111111', label: 'X' },
  telegram:  { short: 'TG', color: '#229ED9', label: 'Telegram' },
  youtube:   { short: 'YT', color: '#FF0000', label: 'YouTube' },
  wechat:    { short: 'WC', color: '#07C160', label: 'WeChat' },
  viber:     { short: 'Vb', color: '#7360F2', label: 'Viber' },
  whatsapp:  { short: 'WA', color: '#25D366', label: 'WhatsApp' },
}

interface SocialLink { platform?: string; value?: string }
interface DigitalCard {
  accent_color?: string; logo_url?: string; avatar_url?: string; display_name?: string; company_name?: string
  job_title?: string; company_message?: string; phone?: string; email?: string; website?: string; address?: string
  social_links?: SocialLink[]
}
interface PublicCardData {
  error?: 'not_found' | 'network' | string
  status?: 'expired' | string
  display_name?: string
  company_name?: string
  card?: DigitalCard
  subscription?: { is_trial?: boolean; days_left?: number }
  is_owner?: boolean
}

const fmtPhone = (p: string) => {
  const d = p.replace(/[^\d+]/g, '')
  const m = /^(?:\+?976)?(\d{4})(\d{4})$/.exec(d)
  return m ? `${m[1]} ${m[2]}` : p
}
const hostOf = (u: string) => u.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, '')
const initials = (n?: string) => (n || '?').replace(/^[A-ZА-ЯӨҮЁ]\.\s*/i, '').trim().slice(0, 1).toUpperCase() || '?'

function Screen({ children }: { children: ReactNode }) {
  return <div className="flex min-h-[100dvh] items-center justify-center bg-[#0B0B0F] px-6 text-center text-white">{children}</div>
}

export default function PublicDigitalCard() {
  const params = useParams<{ slug: string }>()
  const slug = params?.slug
  const [data, setData] = useState<PublicCardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState('')
  const [qrOpen, setQrOpen] = useState(false)
  const [url, setUrl] = useState('')

  useEffect(() => { setUrl(window.location.href.split('?')[0]) }, [])
  useEffect(() => {
    if (!slug) return
    const tok = localStorage.getItem('access_token') || localStorage.getItem('token')
    const headers: Record<string, string> = {}
    if (tok) headers.Authorization = `Bearer ${tok}`
    fetch(`${API}/api/u/${slug}`, { headers })
      .then(r => r.json())
      .then((d: PublicCardData) => setData(d))
      .catch(() => setData({ error: 'network' }))
      .finally(() => setLoading(false))
  }, [slug])

  if (loading) return (
    <Screen>
      <div className="w-full max-w-[420px] animate-pulse space-y-4">
        <div className="mx-auto h-28 w-28 rounded-full bg-white/10" />
        <div className="mx-auto h-6 w-48 rounded-full bg-white/10" />
        <div className="mx-auto h-4 w-32 rounded-full bg-white/10" />
      </div>
    </Screen>
  )

  if (!data || data.error === 'not_found' || data.error === 'network') return (
    <Screen>
      <div>
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10"><QrCode size={28} /></div>
        <div className="text-[20px] font-semibold">Карт олдсонгүй</div>
        <p className="mt-2 text-[14px] text-white/50">Энэ хаягаар дижитал нэрийн хуудас бүртгэгдээгүй байна.</p>
        <Link href="/business-cards" className="mt-6 inline-flex rounded-full bg-white px-5 py-3 text-[14px] font-semibold text-black">Өөрийн картаа үүсгэх</Link>
      </div>
    </Screen>
  )

  if (data.status === 'expired') return (
    <Screen>
      <div className="max-w-[360px]">
        <div className="text-[22px] font-semibold">{data.display_name || 'Хэрэглэгч'}</div>
        {data.company_name && <div className="mt-1 text-[14px] text-white/50">{data.company_name}</div>}
        <div className="mt-6 rounded-2xl border border-amber-300/20 bg-amber-300/10 px-4 py-3 text-[14px] text-amber-200">Дижитал картны хугацаа дууссан байна</div>
        <a href="/dashboard/customer/digital-card" className="mt-5 inline-flex rounded-full bg-white px-5 py-3 text-[14px] font-semibold text-black">Сэргээх</a>
      </div>
    </Screen>
  )

  if (!data.card) return null
  const c = data.card
  const accent = c.accent_color || '#FF6A1A'
  const socials = (Array.isArray(c.social_links) ? c.social_links : []).filter(s => s.value)
  const site = c.website ? (c.website.startsWith('http') ? c.website : `https://${c.website}`) : ''
  const mapUrl = c.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.address)}` : ''

  const saveContact = () => {
    const esc = (v: string) => v.replace(/[,;]/g, (m) => `\\${m}`)
    const lines = ['BEGIN:VCARD', 'VERSION:3.0']
    if (c.display_name) lines.push(`FN:${esc(c.display_name)}`, `N:${esc(c.display_name)};;;;`)
    if (c.company_name) lines.push(`ORG:${esc(c.company_name)}`)
    if (c.job_title) lines.push(`TITLE:${esc(c.job_title)}`)
    if (c.phone) lines.push(`TEL;TYPE=CELL:${c.phone}`)
    if (c.email) lines.push(`EMAIL;TYPE=WORK:${c.email}`)
    if (site) lines.push(`URL:${site}`)
    if (c.address) lines.push(`ADR;TYPE=WORK:;;${esc(c.address)};;;;`)
    if (url) lines.push(`NOTE:${url}`)
    lines.push('END:VCARD')
    const blob = new Blob([lines.join('\r\n')], { type: 'text/vcard;charset=utf-8' })
    const href = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = href
    a.download = `${c.display_name || 'contact'}.vcf`
    a.click()
    setTimeout(() => URL.revokeObjectURL(href), 1500)
    fetch(`${API}/api/u/${slug}/save-contact`, { method: 'POST' }).catch(() => {})
  }
  const copy = async (key: string, text: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(key); setTimeout(() => setCopied(''), 1600) } catch { /* */ }
  }
  const share = async () => {
    const payload = { title: c.display_name || 'Нэрийн хуудас', text: [c.display_name, c.job_title, c.company_name].filter(Boolean).join(' · '), url }
    try {
      if (navigator.share) { await navigator.share(payload); return }
    } catch { return }
    setQrOpen(true)
  }

  const quick = [
    c.phone && { k: 'call', label: 'Залгах', href: `tel:${c.phone}`, icon: <Phone size={20} /> },
    c.email && { k: 'mail', label: 'Имэйл', href: `mailto:${c.email}`, icon: <Mail size={20} /> },
    site && { k: 'web', label: 'Вэб', href: site, icon: <Globe size={20} />, ext: true },
    mapUrl && { k: 'map', label: 'Байршил', href: mapUrl, icon: <MapPin size={20} />, ext: true },
  ].filter(Boolean) as { k: string; label: string; href: string; icon: ReactNode; ext?: boolean }[]

  const rows = [
    c.phone && { k: 'phone', label: 'Утас', value: fmtPhone(c.phone), raw: c.phone, href: `tel:${c.phone}`, icon: <Phone size={18} /> },
    c.email && { k: 'email', label: 'Имэйл', value: c.email, raw: c.email, href: `mailto:${c.email}`, icon: <Mail size={18} /> },
    site && { k: 'site', label: 'Вэбсайт', value: hostOf(site), raw: site, href: site, icon: <Globe size={18} />, ext: true },
    c.address && { k: 'addr', label: 'Хаяг', value: c.address, raw: c.address, href: mapUrl, icon: <MapPin size={18} />, ext: true },
  ].filter(Boolean) as { k: string; label: string; value: string; raw: string; href: string; icon: ReactNode; ext?: boolean }[]

  const vars = { '--a': accent } as CSSProperties

  return (
    <div style={vars} className="relative min-h-[100dvh] overflow-hidden bg-[#0B0B0F] text-white antialiased">
      {/* Арын гэрэлтэлт */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[520px]">
        <div className="absolute -top-40 left-1/2 h-[520px] w-[520px] -translate-x-1/2 rounded-full opacity-60 blur-[110px]" style={{ background: accent }} />
        <div className="absolute -left-24 top-24 h-64 w-64 rounded-full bg-fuchsia-500/20 blur-[90px]" />
        <div className="absolute inset-0 opacity-[0.07]" style={{ backgroundImage: 'radial-gradient(rgba(255,255,255,.9) 1px, transparent 1px)', backgroundSize: '18px 18px', maskImage: 'linear-gradient(to bottom, black, transparent)' }} />
      </div>

      <main className="relative mx-auto flex w-full max-w-[440px] flex-col px-5 pb-36 pt-6">
        {/* Дээд мөр */}
        <div className="flex items-center justify-between">
          {c.logo_url
            ? <img src={c.logo_url} alt={c.company_name || ''} className="h-9 max-w-[140px] object-contain" />
            : <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[12px] font-medium tracking-wide text-white/70 backdrop-blur">{c.company_name || 'Нэрийн хуудас'}</span>}
          <div className="flex gap-2">
            <button type="button" onClick={() => setQrOpen(true)} aria-label="QR код" className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/80 backdrop-blur transition hover:bg-white/10"><QrCode size={18} /></button>
            <button type="button" onClick={share} aria-label="Хуваалцах" className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/80 backdrop-blur transition hover:bg-white/10"><Share2 size={18} /></button>
          </div>
        </div>

        {/* Профайл */}
        <section className="mt-10 flex flex-col items-center text-center motion-safe:animate-[fadeUp_.6s_ease-out_both]">
          <div className="relative">
            <div className="absolute -inset-[3px] rounded-full opacity-90" style={{ background: `conic-gradient(from 200deg, ${accent}, #ffffff40, ${accent})` }} />
            <div className="relative flex h-[116px] w-[116px] items-center justify-center overflow-hidden rounded-full border-4 border-[#0B0B0F] bg-[#16161C] text-[44px] font-semibold" style={{ color: accent }}>
              {c.avatar_url ? <img src={c.avatar_url} alt={c.display_name || ''} className="h-full w-full object-cover" /> : initials(c.display_name)}
            </div>
            <span className="absolute bottom-1.5 right-1.5 h-4 w-4 rounded-full border-[3px] border-[#0B0B0F] bg-emerald-400" title="Холбогдох боломжтой" />
          </div>
          <h1 className="mt-6 text-[30px] font-semibold leading-tight tracking-[-0.02em]">{c.display_name}</h1>
          {c.job_title && <p className="mt-1.5 text-[15px] text-white/60">{c.job_title}</p>}
          {c.company_name && (
            <span className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3.5 py-1.5 text-[13px] font-medium backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: accent }} />{c.company_name}
            </span>
          )}
          {c.company_message && (
            <div className="mt-4 flex flex-wrap justify-center gap-1.5">
              {c.company_message.split(/\s*[·•|,]\s*/).filter(Boolean).slice(0, 5).map(t => (
                <span key={t} className="rounded-md bg-white/[0.04] px-2 py-1 text-[12px] text-white/55">{t}</span>
              ))}
            </div>
          )}
        </section>

        {/* Хурдан үйлдэл */}
        {quick.length > 0 && (
          <nav className="mt-8 grid gap-2.5 motion-safe:animate-[fadeUp_.6s_.08s_ease-out_both]" style={{ gridTemplateColumns: `repeat(${quick.length}, minmax(0,1fr))` }}>
            {quick.map((q, i) => (
              <a key={q.k} href={q.href} target={q.ext ? '_blank' : undefined} rel={q.ext ? 'noopener' : undefined}
                className={`group flex flex-col items-center gap-2 rounded-2xl border py-3.5 text-[12px] font-medium transition active:scale-[.97] ${i === 0 ? 'border-transparent text-white' : 'border-white/10 bg-white/[0.04] text-white/80 hover:bg-white/[0.08]'}`}
                style={i === 0 ? { background: accent, boxShadow: `0 10px 30px -10px ${accent}` } : undefined}>
                {q.icon}{q.label}
              </a>
            ))}
          </nav>
        )}

        {/* Холбоо барих */}
        {rows.length > 0 && (
          <section className="mt-6 overflow-hidden rounded-3xl border border-white/10 bg-white/[0.04] backdrop-blur-xl motion-safe:animate-[fadeUp_.6s_.16s_ease-out_both]">
            {rows.map((r, i) => (
              <div key={r.k} className={`flex items-center gap-3.5 px-4 py-3.5 ${i ? 'border-t border-white/[0.06]' : ''}`}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ background: `${accent}1F`, color: accent }}>{r.icon}</span>
                <a href={r.href} target={r.ext ? '_blank' : undefined} rel={r.ext ? 'noopener' : undefined} className="min-w-0 flex-1">
                  <span className="block text-[11px] uppercase tracking-[0.08em] text-white/40">{r.label}</span>
                  <span className="mt-0.5 block text-[15px] leading-snug text-white/90 [overflow-wrap:anywhere]">{r.value}</span>
                </a>
                <button type="button" onClick={() => copy(r.k, r.raw)} aria-label={`${r.label} хуулах`} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white/40 transition hover:bg-white/10 hover:text-white">
                  {copied === r.k ? <Check size={16} className="text-emerald-400" /> : <Copy size={16} />}
                </button>
              </div>
            ))}
          </section>
        )}

        {/* Сошиал */}
        {socials.length > 0 && (
          <section className="mt-4 grid grid-cols-2 gap-2.5 motion-safe:animate-[fadeUp_.6s_.24s_ease-out_both]">
            {socials.map((s, i) => {
              const meta = SOCIAL_META[s.platform || ''] || { short: (s.platform || '?').slice(0, 2), color: '#6B7280', label: s.platform || 'Сошиал' }
              const v = s.value || ''
              return (
                <a key={i} href={v.startsWith('http') ? v : `https://${v}`} target="_blank" rel="noopener"
                  className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3 transition hover:bg-white/[0.08]">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl text-[12px] font-bold" style={{ background: meta.color }}>{meta.short}</span>
                  <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-white/85">{meta.label}</span>
                  <ArrowUpRight size={15} className="text-white/35" />
                </a>
              )
            })}
          </section>
        )}

        {data.subscription?.is_trial && data.is_owner && (
          <p className="mt-5 rounded-2xl border border-amber-300/15 bg-amber-300/[0.07] px-4 py-2.5 text-center text-[12px] text-amber-200/90">Туршилтын хугацаа — {data.subscription.days_left} өдөр үлдсэн</p>
        )}
        {data.is_owner && (
          <a href="/dashboard/customer/digital-card" className="mt-3 flex items-center justify-center gap-2 rounded-2xl border border-white/10 py-3 text-[13px] font-medium text-white/70 hover:bg-white/[0.05]"><Pencil size={14} /> Профайл засах</a>
        )}

        {/* BizPrint */}
        <Link href="/business-cards" className="mt-10 flex items-center justify-center gap-2 text-[12px] text-white/35 transition hover:text-white/60">
          <span>Дижитал нэрийн хуудас</span><span className="text-white/20">·</span><span className="font-semibold text-white/60">BizPrint</span>
        </Link>
      </main>

      {/* Доод товч */}
      <div className="fixed inset-x-0 bottom-0 z-20 px-5 pb-[max(16px,env(safe-area-inset-bottom))] pt-6" style={{ background: 'linear-gradient(to top, #0B0B0F 55%, transparent)' }}>
        <div className="mx-auto flex max-w-[440px] gap-2.5">
          <button type="button" onClick={saveContact} className="flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-white text-[15px] font-semibold text-black shadow-[0_10px_40px_-10px_rgba(255,255,255,.35)] transition active:scale-[.98]">
            <UserPlus size={19} /> Контакт хадгалах
          </button>
          <button type="button" onClick={share} aria-label="Хуваалцах" className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.06] text-white backdrop-blur transition active:scale-[.97]"><Share2 size={19} /></button>
        </div>
      </div>

      {/* QR */}
      {qrOpen && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/70 p-4 backdrop-blur-sm sm:items-center" onClick={() => setQrOpen(false)}>
          <div className="w-full max-w-[360px] rounded-3xl bg-white p-6 text-center text-black" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <span className="text-[15px] font-semibold">Картаа хуваалцах</span>
              <button type="button" onClick={() => setQrOpen(false)} aria-label="Хаах" className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100"><X size={16} /></button>
            </div>
            <div className="mx-auto mt-5 w-fit rounded-2xl border border-gray-100 p-4">
              {url && <QRCodeSVG value={url} size={200} fgColor="#0B0B0F" level="M" />}
            </div>
            <p className="mt-3 text-[13px] text-gray-500">Камераар уншуулж шууд нээнэ</p>
            <button type="button" onClick={() => copy('link', url)} className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-gray-100 py-3 text-[14px] font-medium">
              {copied === 'link' ? <><Check size={16} className="text-emerald-600" /> Хуулагдлаа</> : <><Copy size={16} /> Холбоос хуулах</>}
            </button>
          </div>
        </div>
      )}

      <style>{'@keyframes fadeUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}'}</style>
    </div>
  )
}
