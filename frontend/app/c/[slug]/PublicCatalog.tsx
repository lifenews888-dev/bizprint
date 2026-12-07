'use client'
/**
 * Нийтэлсэн каталог: ном шиг үзэх + бүтээгдэхүүн дээр дарж дэлгэрэнгүй харах,
 * сонгосон бараагаа «Миний жагсаалт»-д нэмж, захиалга эсвэл үнийн санал илгээх (эзэнд самбарт нь очно).
 */
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import CatalogViewer from '@/components/catalog/CatalogViewer'
import { ATTR_FIELDS, SERVICE_FIELDS, normalizeCatalog, type CatalogData, type CatalogProduct } from '@/lib/catalog/types'
import { catalogsApi } from '@/lib/catalog/api'
import { badgeOf, fmtPrice } from '@/lib/catalog/layout'
import { track } from '@/lib/catalog/track'

type Line = { id: string; qty: number }
const A: React.CSSProperties = { padding: '8px 12px', borderRadius: 10, fontSize: 13, fontWeight: 600, textDecoration: 'none', border: '1px solid #e5e7eb', color: '#111827', background: '#fff', cursor: 'pointer' }
const INP: React.CSSProperties = { width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid #e5e7eb', fontSize: 14, boxSizing: 'border-box', background: '#fff', color: '#111827' }

export default function PublicCatalog({ initial, url }: { initial: Partial<CatalogData> & { slug: string }; url: string }) {
  const [raw, setRaw] = useState(initial)
  useEffect(() => { catalogsApi.public(initial.slug).then((d) => setRaw(d)).catch(() => {}) }, [initial.slug])
  useEffect(() => { track(initial.slug, 'view') }, [initial.slug])
  const data = useMemo(() => normalizeCatalog(raw), [raw])
  const b = data.brand
  const ordering = data.settings.ordering !== false
  const cur = data.settings.currency || '₮'
  const byId = useMemo(() => new Map(data.products.map((p) => [p.id, p])), [data.products])

  // Жагсаалт хөтөч дээр хадгалагдана (дахин орж ирэхэд үлдэнэ)
  const key = `bp-catalog-cart:${initial.slug}`
  const [cart, setCart] = useState<Line[]>([])
  // localStorage-ийг hydration-ий дараа уншина
  useEffect(() => { Promise.resolve().then(() => { try { setCart(JSON.parse(localStorage.getItem(key) || '[]')) } catch { /* */ } }) }, [key])
  const saveCart = (c: Line[]) => { setCart(c); try { localStorage.setItem(key, JSON.stringify(c)) } catch { /* */ } }
  const lines = cart.map((l) => ({ ...l, p: byId.get(l.id) })).filter((l): l is Line & { p: CatalogProduct } => !!l.p)
  const count = lines.reduce((s, l) => s + l.qty, 0)
  const priced = data.settings.show_prices && lines.every((l) => l.p.price != null)
  const total = lines.reduce((s, l) => s + (l.p.price || 0) * l.qty, 0)

  const [open, setOpen] = useState<CatalogProduct | null>(null)
  const [qty, setQty] = useState(1)
  const [drawer, setDrawer] = useState(false)
  const showProduct = (id: string) => { const p = byId.get(id); if (p) { setOpen(p); setQty(cart.find((l) => l.id === id)?.qty || 1); track(initial.slug, 'product', id) } }
  // Хэвлэмэл каталогийн QR: ?p=<код> → тухайн барааг шууд нээнэ
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('p')
    if (!q) return
    const p = data.products.find((x) => x.sku === q || x.id === q)
    if (p) Promise.resolve().then(() => showProduct(p.id))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const add = (p: CatalogProduct, n: number) => {
    const rest = cart.filter((l) => l.id !== p.id)
    if (n > 0 && !cart.some((l) => l.id === p.id)) track(initial.slug, 'add', p.id)
    saveCart(n > 0 ? [...rest, { id: p.id, qty: n }] : rest)
  }

  const share = async () => {
    track(initial.slug, 'share')
    try {
      if (navigator.share) await navigator.share({ title: data.title || b.name, url })
      else { await navigator.clipboard.writeText(url); alert('Холбоос хуулагдлаа') }
    } catch { /* цуцалсан */ }
  }
  const tel = b.phone.split(/[,;/]/)[0]?.replace(/[^\d+]/g, '')
  const site = b.website && (/^https?:\/\//.test(b.website) ? b.website : `https://${b.website}`)
  const fb = b.facebook && (/^https?:\/\//.test(b.facebook) ? b.facebook : `https://facebook.com/${b.facebook.replace(/^@/, '')}`)

  return (
    <main style={{ minHeight: '100vh', background: '#f6f7f9', padding: '12px clamp(8px, 2vw, 24px) 24px', color: '#111827' }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12, flexWrap: 'wrap' }}>
        {b.logo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={b.logo} alt="" style={{ height: 40, maxWidth: 120, objectFit: 'contain', background: '#fff', borderRadius: 8, padding: 4 }} />
        )}
        <div style={{ flex: 1, minWidth: 160 }}>
          <h1 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>{data.title || b.name}</h1>
          {b.tagline && <p style={{ margin: 0, fontSize: 13, color: '#6b7280' }}>{b.tagline}</p>}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {tel && <a href={`tel:${tel}`} onClick={() => track(initial.slug, 'call')} style={{ ...A, background: b.primary, color: '#fff', border: 0 }}>Залгах</a>}
          {site && <a href={site} target="_blank" rel="noopener noreferrer" style={A}>Вэб</a>}
          {fb && <a href={fb} target="_blank" rel="noopener noreferrer" style={A}>Facebook</a>}
          <button onClick={share} style={A}>Хуваалцах</button>
          {ordering && (
            <button onClick={() => setDrawer(true)} style={{ ...A, background: '#111827', color: '#fff', border: 0 }}>
              Миний жагсаалт{count ? ` (${count})` : ''}
            </button>
          )}
        </div>
      </header>
      {ordering && <p style={{ margin: '0 0 8px', fontSize: 13, color: '#6b7280' }}>Бүтээгдэхүүн дээр дарж дэлгэрэнгүйг харж, жагсаалтдаа нэмээд захиалга эсвэл үнийн санал илгээнэ үү.</p>}
      <CatalogViewer data={data} url={url} fileName={b.name || data.title} height="calc(100vh - 130px)" onProduct={showProduct} onDownload={() => track(initial.slug, 'pdf')} />
      {(() => {
        const eds = (raw as { editions?: { slug: string; edition_year: number }[] }).editions || []
        return eds.length > 1 ? (
          <div style={{ textAlign: 'center', fontSize: 13, marginTop: 10, color: '#374151' }}>
            Каталогийн дугаарууд: {eds.map((e, i) => (
              <span key={e.slug}>{i ? ' · ' : ''}{e.slug === initial.slug ? <b>{e.edition_year}</b> : <a href={`/c/${e.slug}`} style={{ color: b.primary, fontWeight: 600 }}>{e.edition_year}</a>}</span>
            ))}
          </div>
        ) : null
      })()}
      <p style={{ textAlign: 'center', fontSize: 12, color: '#9ca3af', marginTop: 10 }}>
        Энэ каталогийг <a href="/catalog-maker" style={{ color: '#d9531f', fontWeight: 600 }}>BizPrint каталог үүсгэгч</a>-ээр бүтээв — та ч өөрийнхөө каталогийг үнэгүй хийгээрэй.
      </p>

      {open && (
        <Modal onClose={() => setOpen(null)} label={open.name}>
          <div style={{ display: 'grid', gap: 14 }}>
            {open.image && <Gallery images={[open.image, ...(open.images || [])]} alt={open.name} primary={b.primary} />}
            <div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                {open.category && <span style={{ fontSize: 12, color: b.primary, fontWeight: 700, textTransform: 'uppercase' }}>{open.category}</span>}
                {open.kind === 'service' && <span style={{ fontSize: 11, fontWeight: 800, color: '#fff', background: '#7c3aed', borderRadius: 999, padding: '2px 8px' }}>ҮЙЛЧИЛГЭЭ</span>}
                {badgeOf(open) && <span style={{ fontSize: 11, fontWeight: 800, color: '#fff', background: badgeOf(open)!.color, borderRadius: 999, padding: '2px 8px' }}>{badgeOf(open)!.text}</span>}
              </div>
              <h2 style={{ margin: '2px 0 4px', fontSize: 20 }}>{open.name}</h2>
              {open.sku && <div style={{ fontSize: 13, color: '#6b7280' }}>Код: {open.sku}</div>}
            </div>
            {data.settings.show_prices && open.price != null && (
              <div style={{ fontSize: 22, fontWeight: 800, color: b.primary }}>
                {fmtPrice(open.price, cur)}{open.unit ? <span style={{ fontSize: 14, color: '#6b7280', fontWeight: 500 }}> / {open.unit}</span> : null}
                {open.old_price && open.old_price > open.price ? <s style={{ fontSize: 14, color: '#9ca3af', marginLeft: 8, fontWeight: 500 }}>{fmtPrice(open.old_price, cur)}</s> : null}
              </div>
            )}
            {open.description && <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: '#374151', whiteSpace: 'pre-line' }}>{open.description}</p>}
            {open.attrs && Object.keys(open.attrs).length > 0 && (
              <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '4px 12px', fontSize: 13.5 }}>
                {([['maker', open.kind === 'service' ? 'Үйлчилгээ үзүүлэгч' : 'Үйлдвэрлэгч'], ['region', 'Байршил'], ['sector', 'Салбар'], ...(open.kind === 'service' ? SERVICE_FIELDS : ATTR_FIELDS).map((f) => [f.k, f.label] as const), ...(open.kind === 'service' ? [['certs', 'Гэрчилгээ, тусгай зөвшөөрөл'] as const] : [])] as const).filter(([k]) => open.attrs?.[k]).map(([k, l]) => (
                  <Fragment key={k}><dt style={{ color: '#6b7280' }}>{l}</dt><dd style={{ margin: 0, color: '#111827' }}>{open.attrs![k]}</dd></Fragment>
                ))}
              </dl>
            )}
            {open.attrs?.phone && <a href={`tel:${open.attrs.phone.split(/[,;/]/)[0].replace(/[^\d+]/g, '')}`} onClick={() => track(initial.slug, 'call', open.id)} style={{ ...A, textAlign: 'center', textDecoration: 'none', background: '#fff', color: b.primary, border: `1.5px solid ${b.primary}`, padding: '10px 14px' }}>📞 {open.kind === 'service' ? 'Үйлчилгээ захиалах' : 'Үйлдвэрлэгч рүү залгах'} · {open.attrs.phone}</a>}
            {ordering && (
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <Qty value={qty} onChange={setQty} />
                <button onClick={() => { add(open, qty); setOpen(null); setDrawer(true) }} style={{ ...A, flex: 1, background: b.primary, color: '#fff', border: 0, padding: '12px 14px', fontSize: 15 }}>
                  {cart.some((l) => l.id === open.id) ? 'Жагсаалтад шинэчлэх' : 'Жагсаалтад нэмэх'}
                </button>
              </div>
            )}
          </div>
        </Modal>
      )}

      {drawer && (
        <Modal onClose={() => setDrawer(false)} label="Миний жагсаалт">
          <Checkout slug={initial.slug} lines={lines} priced={priced} total={total} cur={cur} primary={b.primary} brand={b.name}
            setQty={(id, n) => saveCart(n > 0 ? cart.map((l) => (l.id === id ? { ...l, qty: n } : l)) : cart.filter((l) => l.id !== id))}
            onDone={() => saveCart([])} />
        </Modal>
      )}
    </main>
  )
}

/** Барааны зургийн цомог: том зураг + жижиг зургууд, шударч солих */
function Gallery({ images, alt, primary }: { images: string[]; alt: string; primary: string }) {
  const [i, setI] = useState(0)
  const touch = useRef<number | null>(null)
  const n = images.length
  const go = (d: number) => setI((x) => (x + d + n) % n)
  return (
    <div>
      <div style={{ position: 'relative', background: '#fff', border: '1px solid #f3f4f6', borderRadius: 12 }}
        onTouchStart={(e) => { touch.current = e.touches[0].clientX }}
        onTouchEnd={(e) => { if (touch.current != null && Math.abs(e.changedTouches[0].clientX - touch.current) > 40) go(e.changedTouches[0].clientX < touch.current ? 1 : -1); touch.current = null }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={images[i]} alt={alt} style={{ width: '100%', height: 340, objectFit: 'contain', display: 'block' }} />
        {n > 1 && <>
          <button onClick={() => go(-1)} aria-label="Өмнөх зураг" style={{ position: 'absolute', left: 6, top: '50%', transform: 'translateY(-50%)', width: 32, height: 32, borderRadius: 999, border: 0, background: 'rgba(17,24,39,.55)', color: '#fff', cursor: 'pointer' }}>‹</button>
          <button onClick={() => go(1)} aria-label="Дараагийн зураг" style={{ position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)', width: 32, height: 32, borderRadius: 999, border: 0, background: 'rgba(17,24,39,.55)', color: '#fff', cursor: 'pointer' }}>›</button>
        </>}
      </div>
      {n > 1 && (
        <div style={{ display: 'flex', gap: 6, marginTop: 8, overflowX: 'auto' }}>
          {images.map((u, j) => (
            <button key={u + j} onClick={() => setI(j)} aria-label={`Зураг ${j + 1}`}
              style={{ flex: '0 0 54px', height: 54, borderRadius: 8, border: j === i ? `2px solid ${primary}` : '1px solid #e5e7eb', background: `#fff url("${u}") center/contain no-repeat`, cursor: 'pointer' }} />
          ))}
        </div>
      )}
    </div>
  )
}

function Qty({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const B: React.CSSProperties = { width: 34, height: 38, border: 0, background: '#f3f4f6', fontSize: 18, cursor: 'pointer', color: '#111827' }
  return (
    <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #e5e7eb', borderRadius: 10, overflow: 'hidden' }}>
      <button style={B} onClick={() => onChange(Math.max(1, value - 1))} aria-label="Хасах">−</button>
      <input value={value} inputMode="numeric" aria-label="Тоо ширхэг" onChange={(e) => onChange(Math.max(1, Math.min(1000000, parseInt(e.target.value.replace(/\D/g, '')) || 1)))}
        style={{ width: 54, textAlign: 'center', border: 0, fontSize: 15, height: 38, color: '#111827', background: '#fff' }} />
      <button style={B} onClick={() => onChange(value + 1)} aria-label="Нэмэх">+</button>
    </div>
  )
}

function Modal({ children, onClose, label }: { children: React.ReactNode; onClose: () => void; label: string }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div role="dialog" aria-modal="true" aria-label={label} onClick={onClose}
      style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.55)', zIndex: 1000, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', padding: 12 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: '#fff', color: '#111827', borderRadius: 18, width: 'min(520px, 100%)', maxHeight: 'calc(100vh - 24px)', overflow: 'auto', padding: 18, position: 'relative', margin: 'auto' }}>
        <button onClick={onClose} aria-label="Хаах" style={{ position: 'absolute', top: 10, right: 10, width: 34, height: 34, borderRadius: 999, border: 0, background: '#f3f4f6', fontSize: 18, cursor: 'pointer', color: '#111827' }}>×</button>
        {children}
      </div>
    </div>
  )
}

function Checkout({ slug, lines, priced, total, cur, primary, brand, setQty, onDone }: {
  slug: string; lines: (Line & { p: CatalogProduct })[]; priced: boolean; total: number; cur: string; primary: string; brand: string
  setQty: (id: string, n: number) => void; onDone: () => void
}) {
  const [kind, setKind] = useState<'order' | 'quote'>('order')
  const [f, setF] = useState({ name: '', phone: '', email: '', note: '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [sent, setSent] = useState(false)
  useEffect(() => { Promise.resolve().then(() => { try { const s = JSON.parse(localStorage.getItem('bp-catalog-buyer') || '{}'); setF((x) => ({ ...x, name: s.name || '', phone: s.phone || '', email: s.email || '' })) } catch { /* */ } }) }, [])
  const send = async () => {
    setErr('')
    if (!f.name.trim()) return setErr('Нэрээ бичнэ үү')
    if ((f.phone.match(/\d/g) || []).length < 6) return setErr('Утасны дугаараа бичнэ үү')
    setBusy(true)
    try {
      await catalogsApi.inquire(slug, { kind, ...f, items: lines.map((l) => ({ id: l.id, qty: l.qty })) })
      try { localStorage.setItem('bp-catalog-buyer', JSON.stringify({ name: f.name, phone: f.phone, email: f.email })) } catch { /* */ }
      setSent(true); onDone()
    } catch (e) { setErr((e as Error).message) } finally { setBusy(false) }
  }
  if (sent) return (
    <div style={{ textAlign: 'center', padding: '24px 8px' }}>
      <div style={{ fontSize: 44 }}>✓</div>
      <h2 style={{ margin: '6px 0', fontSize: 20 }}>{kind === 'quote' ? 'Үнийн санал хүсэлт илгээгдлээ' : 'Захиалга илгээгдлээ'}</h2>
      <p style={{ color: '#6b7280', fontSize: 14 }}>{brand || 'Борлуулагч'} тантай удахгүй холбогдоно.</p>
    </div>
  )
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <h2 style={{ margin: 0, fontSize: 19 }}>Миний жагсаалт</h2>
      {lines.length === 0 && <p style={{ color: '#6b7280', fontSize: 14, margin: 0 }}>Жагсаалт хоосон. Каталог дээрх бүтээгдэхүүн дээр дарж нэмээрэй.</p>}
      {lines.map((l) => (
        <div key={l.id} style={{ display: 'flex', gap: 10, alignItems: 'center', borderBottom: '1px solid #f3f4f6', paddingBottom: 10 }}>
          {l.p.image
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={l.p.image} alt="" style={{ width: 48, height: 48, objectFit: 'contain', background: '#f4f5f7', borderRadius: 8 }} />
            : <span style={{ width: 48, height: 48, background: '#f4f5f7', borderRadius: 8 }} />}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 14, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.p.name}</div>
            <div style={{ fontSize: 12, color: '#6b7280' }}>{[l.p.sku, priced ? fmtPrice(l.p.price, cur) : ''].filter(Boolean).join(' · ')}</div>
          </div>
          <Qty value={l.qty} onChange={(n) => setQty(l.id, n)} />
          <button onClick={() => setQty(l.id, 0)} aria-label="Хасах" style={{ border: 0, background: 'none', color: '#b91c1c', cursor: 'pointer', fontSize: 16 }}>✕</button>
        </div>
      ))}
      {lines.length > 0 && (
        <>
          {priced && <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 16 }}><span>Нийт</span><span>{fmtPrice(total, cur)}</span></div>}
          <div style={{ display: 'flex', gap: 6, background: '#f3f4f6', padding: 4, borderRadius: 10 }}>
            {([['order', 'Захиалах'], ['quote', 'Үнийн санал авах']] as const).map(([k, t]) => (
              <button key={k} onClick={() => setKind(k)} aria-pressed={kind === k}
                style={{ flex: 1, border: 0, borderRadius: 8, padding: '8px 10px', fontWeight: 700, fontSize: 13, cursor: 'pointer', background: kind === k ? '#fff' : 'transparent', color: '#111827' }}>{t}</button>
            ))}
          </div>
          <input style={INP} placeholder="Нэр, байгууллага *" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} aria-label="Нэр" />
          <input style={INP} placeholder="Утас *" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} aria-label="Утас" />
          <input style={INP} placeholder="И-мэйл" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} aria-label="И-мэйл" />
          <textarea style={{ ...INP, resize: 'vertical' }} rows={3} placeholder={kind === 'quote' ? 'Тоо хэмжээ, хугацаа, нэмэлт хүсэлт…' : 'Хүргэлтийн хаяг, нэмэлт тайлбар…'} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} aria-label="Тэмдэглэл" />
          {err && <div role="alert" style={{ color: '#b91c1c', fontSize: 13 }}>{err}</div>}
          <button onClick={send} disabled={busy} style={{ ...A, background: primary, color: '#fff', border: 0, padding: '13px 14px', fontSize: 15 }}>
            {busy ? 'Илгээж байна…' : kind === 'quote' ? 'Үнийн санал хүсэх' : 'Захиалга илгээх'}
          </button>
          <p style={{ margin: 0, fontSize: 12, color: '#9ca3af' }}>Таны мэдээлэл зөвхөн {brand || 'борлуулагч'}-д очно. Төлбөрийг борлуулагчтай тохирно.</p>
        </>
      )}
    </div>
  )
}
