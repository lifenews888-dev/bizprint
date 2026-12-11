'use client'
/**
 * Каталог засварлагч: Брэнд → Бүтээгдэхүүн → Загвар → Нийтлэх/Хэвлүүлэх.
 * Өөрчлөлт бүр автоматаар хадгалагдаж, баруун талд яг хэвлэгдэх хэлбэрээр шууд харагдана.
 */
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { QRCodeSVG } from 'qrcode.react'
import CatalogViewer from '@/components/catalog/CatalogViewer'
import { catalogsApi, publicUrl } from '@/lib/catalog/api'
import OrgDesignCard from '@/components/catalog/OrgDesignCard'
import { ownerVision } from '@/lib/catalog/vision'
import PrepressRequest from '@/components/catalog/PrepressRequest'
import EntriesEditor from '@/components/catalog/EntriesEditor'
import PreflightCard from '@/components/catalog/PreflightCard'
import BookSettings from '@/components/catalog/BookSettings'
import { isBook } from '@/lib/catalog/book'
import { entryIssues, pageDims, COVER_LABEL, FONT_LABEL, HHUEG_GROUPS, HHUEG_REGIONS, normalizeCatalog, type CatalogExtraPage, type CatalogGroup, TEMPLATE_LABEL, type CatalogData, type CatalogRecord, type CatalogCover, type CatalogFont, type CatalogTemplate, type DesignChangeKind, type EditionsInfo } from '@/lib/catalog/types'
import { COVER_STYLES, gridOf, layoutCover } from '@/lib/catalog/layout'
import PresetGallery from '@/components/catalog/PresetGallery'
import { applyPreset } from '@/lib/catalog/presets'
import { canvasMeasure, familyOf, loadCatalogFonts } from '@/lib/catalog/fonts'
import { CatalogPageView } from '@/components/catalog/CatalogPageView'
import { uploadCatalogImage } from '@/lib/catalog/images'
import ProductsEditor from '@/components/catalog/ProductsEditor'
import ContributorsTab from '@/components/catalog/ContributorsTab'
import StatsTab from '@/components/catalog/StatsTab'
import { PRINT_MIN_QTY, catalogPrintCartItem, printEstimate } from '@/lib/catalog/print'
import { uploadPrintFile } from '@/lib/print-upload'
import { useStore } from '@/lib/store'
import { notifyCartAdded } from '@/lib/pricing/cart'

const FONT = "'DM Sans','Segoe UI',system-ui,sans-serif"
const ORANGE = '#D9531F'
const INP: React.CSSProperties = { width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid #E5E7EB', fontSize: 14, background: '#fff', color: '#111827', fontFamily: FONT, boxSizing: 'border-box' }
const LBL: React.CSSProperties = { fontSize: 12.5, fontWeight: 600, color: '#4B5563', display: 'block', marginBottom: 4 }
const BTN: React.CSSProperties = { border: '1px solid #E5E7EB', background: '#fff', color: '#111827', borderRadius: 10, padding: '8px 12px', fontSize: 13, fontWeight: 600, cursor: 'pointer' }
const PRIMARY: React.CSSProperties = { ...BTN, background: ORANGE, border: `1px solid ${ORANGE}`, color: '#fff' }

type Tab = 'brand' | 'products' | 'design' | 'contributors' | 'publish' | 'stats'
interface Step { id: Tab; n: string; label: string; sub: string; done: boolean; icon: string }
/** Алхам бүрийн нэр, товч тайлбар, төлөв */
function stepsFor(data: CatalogData, rec: CatalogRecord): Step[] {
  const multi = data.settings.multi
  const st = data.settings
  const secs = st.sections?.length || 0
  const list: Omit<Step, 'n'>[] = [
    { id: 'brand', icon: '🏷', label: 'Брэнд', sub: data.brand.name ? data.brand.name : 'Нэр, лого, өнгө', done: !!(data.brand.name && data.brand.logo) },
    { id: 'products', icon: '📦', label: st.book !== 'catalog' ? 'Хэсгүүд' : 'Бүтээгдэхүүн', sub: data.products.length ? `${data.products.length} ${st.book !== 'catalog' ? 'хэсэг' : 'бараа'}` : multi ? 'Оролцогчдоос ирнэ' : 'Нэмэх', done: data.products.length > 0 },
    { id: 'design', icon: '🎨', label: 'Загвар', sub: st.design_approved ? 'Батлагдсан' : st.org?.pages?.length ? 'Байгууллагын загвар' : 'Загвар, стандарт', done: !!st.design_approved },
    ...(multi ? [{ id: 'contributors' as Tab, icon: '👥', label: 'Оролцогчид', sub: secs ? `${secs} газар батлагдсан` : 'Холбоос илгээх, хянах', done: secs > 0 }] : []),
    { id: 'publish', icon: '🚀', label: 'Нийтлэх, хэвлүүлэх', sub: rec.finalized_at ? `${rec.edition_year || ''} он эцэслэгдсэн` : rec.status === 'published' ? 'Нийтлэгдсэн' : 'Холбоос, PDF, хэвлэл', done: rec.status === 'published' },
  ]
  return [...list.map((x, i) => ({ ...x, n: String(i + 1) })), { id: 'stats', icon: '📊', n: '', label: 'Статистик', sub: rec.views ? `${rec.views} үзэлт` : 'Үзэлт, захиалга', done: false }]
}
const PALETTES: [string, string][] = [
  ['#d9531f', '#1f2937'], ['#0f766e', '#134e4a'], ['#1d4ed8', '#0f172a'], ['#be123c', '#1c1917'],
  ['#ca8a04', '#292524'], ['#7c3aed', '#1e1b4b'], ['#15803d', '#052e16'], ['#111827', '#d4a373'],
]

export default function CatalogEditor() {
  const { id } = useParams<{ id: string }>()
  const [rec, setRec] = useState<CatalogRecord | null>(null)
  const [data, setData] = useState<CatalogData | null>(null)
  const [err, setErr] = useState('')
  const [tab, setTab] = useState<Tab>('brand')
  const [save, setSave] = useState<'saved' | 'dirty' | 'saving' | 'error'>('saved')
  const [mobilePreview, setMobilePreview] = useState(false)
  useEffect(() => { document.querySelector('.cat-steps .on')?.scrollIntoView({ inline: 'center', block: 'nearest' }) }, [tab])
  const dirtyRef = useRef(false)
  const lockedRef = useRef(false)
  useEffect(() => { lockedRef.current = !!rec?.finalized_at }, [rec?.finalized_at])

  useEffect(() => {
    catalogsApi.get(id).then((r) => { setRec(r); setData(normalizeCatalog(r)) }).catch((e) => setErr(e.message))
  }, [id])

  const update = useCallback((fn: (d: CatalogData) => CatalogData) => {
    // Эцэслэгдсэн дугаарыг засахгүй
    if (lockedRef.current) return
    setData((d) => (d ? fn(d) : d))
    dirtyRef.current = true
    setSave('dirty')
  }, [])

  // Автоматаар хадгалах
  useEffect(() => {
    if (!data || !dirtyRef.current || lockedRef.current) return
    const t = setTimeout(async () => {
      dirtyRef.current = false
      setSave('saving')
      try {
        const r = await catalogsApi.update(id, data)
        setRec((old) => (old ? { ...old, slug: r.slug, status: r.status, views: r.views, updated_at: r.updated_at } : r))
        setSave(dirtyRef.current ? 'dirty' : 'saved')
      } catch (e) {
        dirtyRef.current = true
        setSave('error')
        setErr((e as Error).message)
      }
    }, 1200)
    return () => clearTimeout(t)
  }, [data, id])

  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (dirtyRef.current) { e.preventDefault(); e.returnValue = '' } }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [])

  /** Хүлээгдэж буй өөрчлөлтийг одоо хадгална (холбоос үүсгэх, нийтлэхээс өмнө) */
  const flush = async () => {
    if (!data || !rec) return ''
    if (dirtyRef.current) {
      dirtyRef.current = false
      const r = await catalogsApi.update(id, data)
      setRec((o) => (o ? { ...o, slug: r.slug } : r)); setSave('saved')
      return r.slug
    }
    return rec.slug
  }
  const preview = useDeferredValue(data)
  const url = rec ? publicUrl(rec.slug) : undefined

  if (err && !data) return <div style={{ padding: 24, fontFamily: FONT }}><p style={{ color: '#B91C1C' }}>{err}</p><Link href="/dashboard/customer/catalogs">← Миний хэвлэлүүд</Link></div>
  if (!data || !rec) return <div style={{ padding: 24, fontFamily: FONT, color: '#6B7280' }}>Ачаалж байна…</div>
  const steps = stepsFor(data, rec)

  return (
    <div style={{ fontFamily: FONT }} className="cat-editor">
      <style>{`
        .cat-editor .cat-grid{display:grid;grid-template-columns:200px minmax(360px,460px) minmax(0,1fr);gap:16px;align-items:start}
        .cat-editor .cat-steps{position:sticky;top:12px;display:flex;flex-direction:column;gap:2px;background:#fff;border:1px solid #E5E7EB;border-radius:16px;padding:8px}
        .cat-editor .cat-steps button{display:flex;gap:10px;align-items:center;text-align:left;border:0;background:transparent;border-radius:10px;padding:9px 8px;cursor:pointer;color:#111827;font-family:inherit;position:relative}
        .cat-editor .cat-steps button:hover{background:#F9FAFB}
        .cat-editor .cat-steps button.on{background:#FFF7ED}
        .cat-editor .cat-steps button.on::before{content:'';position:absolute;left:-8px;top:8px;bottom:8px;width:3px;border-radius:3px;background:#D9531F}
        .cat-editor .cat-steps button:last-child{margin-top:6px;border-top:1px solid #F3F4F6;border-radius:0 0 10px 10px}
        .cat-editor .cat-steps .dot{flex:0 0 26px;height:26px;border-radius:50%;display:grid;place-items:center;font-size:12.5px;font-weight:800}
        .cat-editor .cat-steps .txt{display:grid;min-width:0}
        .cat-editor .cat-steps b{font-size:13.5px}
        .cat-editor .cat-steps small{font-size:11.5px;color:#6B7280;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        @media (max-width: 1280px){
          .cat-editor .cat-grid{grid-template-columns:96px minmax(360px,460px) minmax(0,1fr)}
          .cat-editor .cat-steps button{flex-direction:column;gap:4px;padding:8px 2px;text-align:center}
          .cat-editor .cat-steps .txt{width:100%}
          .cat-editor .cat-steps b{font-size:10.5px;line-height:1.2;overflow-wrap:anywhere}
          .cat-editor .cat-steps small{display:none}
          .cat-editor .cat-steps .dot{flex-basis:30px;width:30px;height:30px}
        }
        .cat-editor .cat-grid > *{min-width:0}
        .cat-editor .cat-panel{color:#111827}
        .cat-editor .cat-side{position:sticky;top:12px}
        .cat-editor .cat-mobile-toggle{display:none}
        @media (max-width: 980px){
          .cat-editor .cat-grid{grid-template-columns:1fr}
          .cat-editor .cat-steps{position:static;flex-direction:row;overflow-x:auto;padding:4px}
          .cat-editor .cat-steps button{flex:0 0 auto;flex-direction:row;padding:6px 8px;justify-content:flex-start;text-align:left}
          .cat-editor .cat-steps b{font-size:13px}
          .cat-editor .cat-steps button:last-child{margin-top:0;border-top:0;border-radius:10px}
          .cat-editor .cat-steps button.on::before{left:8px;right:8px;top:auto;bottom:-4px;width:auto;height:3px}
          .cat-editor .cat-steps small{display:none}
          .cat-editor .cat-side{position:static}
          .cat-editor .cat-mobile-toggle{display:inline-flex}
          .cat-editor .cat-side.hide-m{display:none}
        }
      `}</style>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12, flexWrap: 'wrap' }}>
        <Link href="/dashboard/customer/catalogs" style={{ color: '#6B7280', textDecoration: 'none', fontSize: 14 }}>← Миний хэвлэлүүд</Link>
        <input value={data.title} onChange={(e) => update((d) => ({ ...d, title: e.target.value }))} placeholder="Каталогийн нэр" aria-label="Каталогийн нэр"
          style={{ ...INP, flex: '1 1 220px', maxWidth: 420, fontWeight: 700, fontSize: 16 }} />
        <SaveBadge state={save} />
        <button className="cat-mobile-toggle" style={BTN} onClick={() => setMobilePreview((v) => !v)}>{mobilePreview ? 'Засах' : 'Харах'}</button>
      </div>
      {rec.finalized_at && (
        <div style={{ background: '#EEF2FF', border: '1px solid #C7D2FE', color: '#3730A3', padding: '10px 12px', borderRadius: 12, marginBottom: 12, fontSize: 13.5, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ flex: 1, minWidth: 220 }}>🔒 <b>{rec.edition_year || ''} оны дугаар эцэслэгдсэн</b> ({new Date(rec.finalized_at).toLocaleDateString('mn-MN')}) — засах боломжгүй, хэвлэлийн PDF архивт хадгалагдсан. Дараагийн жилийн дугаарыг «Нийтлэх» табаас үүсгэнэ.</span>
          {rec.final_pdf && <a href={rec.final_pdf} target="_blank" rel="noopener noreferrer" style={{ ...BTN, textDecoration: 'none' }}>Хэвлэлийн PDF</a>}
          <button style={BTN} onClick={() => setTab('publish')}>Жилийн дугаар →</button>
        </div>
      )}
      {err && data && <div role="alert" style={{ background: '#FEF2F2', color: '#B91C1C', padding: 10, borderRadius: 10, marginBottom: 12, fontSize: 13 }}>{err} <button style={{ ...BTN, padding: '2px 8px', marginLeft: 8 }} onClick={() => setErr('')}>Хаах</button></div>}

      <div className="cat-grid">
        <nav className="cat-steps" role="tablist" aria-label="Каталогийн алхмууд" style={{ display: mobilePreview ? 'none' : undefined }}>
          {steps.map((t) => {
            const on = tab === t.id
            return (
              <button key={t.id} role="tab" aria-selected={on} onClick={() => setTab(t.id)} className={on ? 'on' : ''} title={`${t.label} — ${t.sub}`}>
                <span className="dot" style={{ background: on ? ORANGE : t.done ? '#16A34A' : '#E5E7EB', color: on || t.done ? '#fff' : '#6B7280' }}>{t.done && !on ? '✓' : t.n || t.icon}</span>
                <span className="txt"><b>{t.label}</b><small>{t.sub}</small></span>
              </button>
            )
          })}
        </nav>
        <div style={{ display: mobilePreview ? 'none' : 'block' }} className="cat-panel">
          <div style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: 16, padding: 16 }}>
            {tab === 'brand' && <BrandTab data={data} update={update} onError={setErr} />}
            {tab === 'products' && <ProductsTab catalogId={id} data={data} update={update} onError={setErr} />}
            {tab === 'design' && <DesignTab data={data} update={update} goContributors={() => setTab('contributors')} />}
            {tab === 'contributors' && <ContributorsTab catalogId={id} data={data} onError={setErr} flush={flush} goDesign={() => setTab('design')}
              onCatalog={(r) => { setData((d) => (d ? { ...d, products: normalizeCatalog(r).products, settings: { ...d.settings, sections: normalizeCatalog(r).settings.sections } } : d)) }} />}
            {tab === 'stats' && <StatsTab catalogId={id} published={rec.status === 'published'} currency={data.settings.currency} primary={data.brand.primary} />}
            {tab === 'publish' && <PublishTab rec={rec} setRec={setRec} data={data} onError={setErr} flush={flush} />}
            {(() => { const i = steps.findIndex((x) => x.id === tab), nx = steps[i + 1]; return nx && nx.id !== 'stats' ? (
              <div style={{ display: 'flex', justifyContent: 'flex-end', borderTop: '1px solid #F3F4F6', marginTop: 16, paddingTop: 12 }}>
                <button style={PRIMARY} onClick={() => { setTab(nx.id); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>Дараагийн алхам: {nx.label} →</button>
              </div>) : null })()}
          </div>
        </div>
        <div className={`cat-side${mobilePreview ? '' : ' hide-m'}`}>
          {preview && <CatalogViewer data={preview} url={url} height="calc(100vh - 120px)" fileName={data.brand.name || data.title} />}
        </div>
      </div>
    </div>
  )
}

function SaveBadge({ state }: { state: 'saved' | 'dirty' | 'saving' | 'error' }) {
  const m = { saved: ['Хадгалагдсан', '#15803D'], dirty: ['Өөрчлөлттэй…', '#6B7280'], saving: ['Хадгалж байна…', '#6B7280'], error: ['Хадгалж чадсангүй — дахин оролдоно', '#B91C1C'] }[state]
  return <span aria-live="polite" style={{ fontSize: 12.5, color: m[1], fontWeight: 600 }}>{state === 'saved' ? '✓ ' : ''}{m[0]}</span>
}

type Upd = (fn: (d: CatalogData) => CatalogData) => void
const LOCKED: React.CSSProperties = { pointerEvents: 'none', opacity: 0.55 }
function Locked() {
  return <div style={{ fontSize: 12.5, background: '#F0FDF4', color: '#166534', border: '1px solid #BBF7D0', borderRadius: 10, padding: '8px 10px' }}>🔒 Загвар батлагдсан тул лого, өнгө, нүүр, загвар түгжигдсэн. Өөрчлөх бол «Загвар» хэсгээс түгжээг тайлна.</div>
}

/* ───────────── Зураг оруулах талбар ───────────── */
function ImageField({ label, value, onChange, onError, hint, aspect = '16/10' }: { label: string; value: string; onChange: (v: string) => void; onError: (e: string) => void; hint?: string; aspect?: string }) {
  const [busy, setBusy] = useState(false)
  const ref = useRef<HTMLInputElement>(null)
  const pick = async (f?: File) => {
    if (!f) return
    setBusy(true)
    try { onChange((await uploadCatalogImage(f)).url) } catch (e) { onError((e as Error).message) } finally { setBusy(false); if (ref.current) ref.current.value = '' }
  }
  return (
    <div>
      <span style={LBL}>{label}</span>
      <div onClick={() => ref.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]) }}
        style={{ aspectRatio: aspect, border: '1.5px dashed #D1D5DB', borderRadius: 12, background: value ? `#F9FAFB url("${value}") center/contain no-repeat` : '#F9FAFB', display: 'grid', placeItems: 'center', cursor: 'pointer', fontSize: 13, color: '#6B7280', position: 'relative' }}>
        {busy ? 'Хуулж байна…' : value ? '' : 'Зураг сонгох эсвэл чирж оруулах'}
      </div>
      <input ref={ref} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 4 }}>
        {hint && <span style={{ fontSize: 12, color: '#9CA3AF', flex: 1 }}>{hint}</span>}
        {value && <button type="button" style={{ ...BTN, padding: '3px 8px', fontSize: 12 }} onClick={() => onChange('')}>Хасах</button>}
      </div>
    </div>
  )
}

/* ───────────── 1. Брэнд ───────────── */
function BrandTab({ data, update, onError }: { data: CatalogData; update: Upd; onError: (e: string) => void }) {
  const b = data.brand
  const set = (k: keyof CatalogData['brand'], v: string) => update((d) => ({ ...d, brand: { ...d.brand, [k]: v } }))
  const field = (k: keyof CatalogData['brand'], label: string, ph = '', type = 'text') => (
    <label style={{ display: 'block' }}><span style={LBL}>{label}</span><input type={type} value={b[k]} placeholder={ph} onChange={(e) => set(k, e.target.value)} style={INP} /></label>
  )
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      {field('name', 'Брэнд / байгууллагын нэр', 'ж: Номин Трейд')}
      {field('tagline', 'Уриа үг', 'ж: Чанартай бараа, найдвартай үйлчилгээ')}
      {data.settings.design_approved && <Locked />}
      <div style={{ display: 'grid', gap: 14, ...(data.settings.design_approved ? LOCKED : {}) }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <ImageField label="Лого" value={b.logo} onChange={(v) => set('logo', v)} onError={onError} aspect="3/2" hint="PNG (тунгалаг дэвсгэртэй) хамгийн гоё" />
        <ImageField label="Нүүрний зураг" value={b.cover} onChange={(v) => set('cover', v)} onError={onError} aspect="3/2" hint="Заавал биш" />
      </div>
      <div>
        <span style={LBL}>Брэндийн өнгө</span>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}><input type="color" value={b.primary} onChange={(e) => set('primary', e.target.value)} style={{ width: 40, height: 32, border: 0, background: 'none' }} /> Үндсэн</label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}><input type="color" value={b.secondary} onChange={(e) => set('secondary', e.target.value)} style={{ width: 40, height: 32, border: 0, background: 'none' }} /> Хоёрдогч</label>
        </div>
        <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
          {PALETTES.map(([p, s]) => (
            <button key={p + s} type="button" title="Энэ өнгийг сонгох" aria-label={`Өнгө ${p}`} onClick={() => update((d) => ({ ...d, brand: { ...d.brand, primary: p, secondary: s } }))}
              style={{ width: 34, height: 22, borderRadius: 6, border: b.primary === p ? '2px solid #111827' : '1px solid #E5E7EB', background: `linear-gradient(135deg, ${p} 60%, ${s} 60%)`, cursor: 'pointer', padding: 0 }} />
          ))}
        </div>
      </div>
      </div>
      <label style={{ display: 'block' }}>
        <span style={LBL}>Бидний тухай (танилцуулга)</span>
        <textarea value={b.about} onChange={(e) => set('about', e.target.value)} rows={5} placeholder="Хэзээ байгуулагдсан, юу хийдэг, давуу тал…" style={{ ...INP, resize: 'vertical' }} />
      </label>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        {field('phone', 'Утас', '9911-2233')}
        {field('email', 'И-мэйл', 'info@…', 'email')}
        {field('website', 'Вэбсайт', 'www.…')}
        {field('facebook', 'Facebook', 'facebook.com/…')}
      </div>
      {field('address', 'Хаяг', 'Дүүрэг, хороо, байр…')}
    </div>
  )
}

/* ───────────── 2. Бүтээгдэхүүн ───────────── */
function ProductsTab(props: { catalogId: string; data: CatalogData; update: Upd; onError: (e: string) => void }) {
  if (isBook(props.data)) return <BookEntriesTab {...props} />
  return <CatalogProductsTab {...props} />
}
/** Номын хэсгүүд: эзэн өөрөө нэмж, оролцогчдоос ирснийг засна */
function BookEntriesTab({ catalogId, data, update, onError }: { catalogId: string; data: CatalogData; update: Upd; onError: (e: string) => void }) {
  const fromContrib = data.products.filter((p) => p.id.startsWith('k:')).length
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <PreflightCard data={data} />
      {fromContrib > 0 && <div style={{ fontSize: 12.5, color: '#1D4ED8', background: '#EFF6FF', padding: '8px 10px', borderRadius: 8 }}>{fromContrib} хэсэг оролцогчдоос ирсэн. Тэднийг «Оролцогчид» хэсгээс дахин батлахад энд хийсэн засвар солигдоно.</div>}
      <EntriesEditor entries={data.products} setEntries={(fn) => update((d) => ({ ...d, products: fn(d.products) }))} upload={async (f) => (await uploadCatalogImage(f)).url}
        onError={onError} groups={data.settings.groups} settings={data.settings} issues={(p) => entryIssues(p, data.settings)} max={5000}
        vision={data.settings.ai_photos ? ownerVision(catalogId) : undefined} />
    </div>
  )
}
function CatalogProductsTab({ catalogId, data, update, onError }: { catalogId: string; data: CatalogData; update: Upd; onError: (e: string) => void }) {
  const [sheet, setSheet] = useState(data.settings.sheet_url)
  const [sheetMsg, setSheetMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const syncSheet = async () => {
    setSheetMsg(''); setBusy(true)
    try {
      const { csv } = await catalogsApi.sheet(catalogId, sheet.trim())
      const { parseCsv, rowsToProducts, mergeProducts } = await import('@/lib/catalog/importer')
      const r = rowsToProducts(parseCsv(csv))
      if (r.missingName) throw new Error('Sheet-ийн эхний мөрөнд «Нэр» багана олдсонгүй')
      const m = mergeProducts(data.products, r.products)
      update((d) => ({ ...d, products: m.products, settings: { ...d.settings, sheet_url: sheet.trim() } }))
      setSheetMsg(`✓ ${m.updated} шинэчлэгдэж, ${m.added} нэмэгдлээ${m.untouched ? ` · Sheet-д байхгүй ${m.untouched} бараа хэвээр үлдсэн` : ''}`)
    } catch (e) { onError((e as Error).message) } finally { setBusy(false) }
  }
  const fromContrib = data.products.filter((p) => p.id.startsWith('k:')).length
  return (
    <ProductsEditor products={data.products} setProducts={(fn) => update((d) => ({ ...d, products: fn(d.products) }))}
      upload={async (f) => (await uploadCatalogImage(f, { trim: true })).url} onError={onError} currency={data.settings.currency} max={5000}
      groups={data.settings.group_by === 'region' ? [] : data.settings.groups} detailed={data.settings.detailed} showCategory={!data.settings.groups?.length} byRegion={data.settings.group_by === 'region'}
      extra={<>
        {fromContrib > 0 && <div style={{ fontSize: 12.5, color: '#1D4ED8', background: '#EFF6FF', padding: '8px 10px', borderRadius: 8 }}>{fromContrib} бараа оролцогчдоос ирсэн. Тэднийг «Оролцогчид» хэсгээс дахин батлахад энд хийсэн засвар солигдоно.</div>}
        <details open={!!data.settings.sheet_url} style={{ border: '1px solid #E5E7EB', borderRadius: 12, padding: '8px 12px' }}>
          <summary style={{ cursor: 'pointer', fontSize: 13.5, fontWeight: 700 }}>Google Sheet-тэй холбох</summary>
          <p style={{ fontSize: 12.5, color: '#6B7280', margin: '6px 0' }}>Үнэ, үлдэгдлээ Sheet дээрээ засаад «Шинэчлэх» дарахад каталог тэр даруй шинэчлэгдэнэ (кодоор нь таарна, зураг хэвээр үлдэнэ). Sheet-ийн Share → «Anyone with the link: Viewer» болгоно уу.</p>
          <div style={{ display: 'flex', gap: 6 }}>
            <input value={sheet} onChange={(e) => setSheet(e.target.value)} placeholder="https://docs.google.com/spreadsheets/d/…" style={INP} aria-label="Google Sheet холбоос" />
            <button style={PRIMARY} onClick={syncSheet} disabled={busy || !sheet.trim()}>{busy ? '…' : 'Шинэчлэх'}</button>
          </div>
          {sheetMsg && <div style={{ fontSize: 12.5, color: '#15803D', marginTop: 6 }}>{sheetMsg}</div>}
        </details>
      </>} />
  )
}

/* ───────────── 3. Загвар ───────────── */
function DesignTab({ data, update, goContributors }: { data: CatalogData; update: Upd; goContributors: () => void }) {
  const s = data.settings
  const set = <K extends keyof CatalogData['settings']>(k: K, v: CatalogData['settings'][K]) => update((d) => ({ ...d, settings: { ...d.settings, [k]: v } }))
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {isBook(data) && <BookSettings s={s} set={set} setMany={(p) => update((d) => ({ ...d, settings: { ...d.settings, ...p } }))} locked={s.design_approved} empty={!data.products.length}
        addSample={(list, cover) => update((d) => ({ ...d, products: [...d.products, ...list.map((p) => ({ ...p, id: p.id + '-' + Date.now().toString(36) }))], brand: { ...d.brand, cover: d.brand.cover || cover || '' } }))} />}
      <OrgDesignCard s={s} set={set} />
      <MultiCard data={data} set={set} goContributors={goContributors} />
      <div style={{ display: 'grid', gap: 16, ...(s.design_approved ? LOCKED : {}) }}>
      {!isBook(data) && <PresetPicker data={data} onPick={(p) => update((d) => applyPreset(d, p))} />}
      <CoverPicker data={data} value={s.cover} onChange={(v) => set('cover', v)} />
      <FontPicker value={s.font} onChange={(v) => set('font', v)} />
      {!isBook(data) && <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 14 }}>
        <input type="checkbox" checked={s.openers} onChange={(e) => set('openers', e.target.checked)} style={{ marginTop: 3 }} />
        <span>Ангилал бүрийн өмнө нээлтийн хуудас<br /><span style={{ fontSize: 12.5, color: '#6B7280' }}>Барааны зургуудын коллаж, дугаар, том гарчигтай бүтэн хуудас — сэтгүүл маягийн каталог.</span></span>
      </label>}
      {s.template === 'regions' && (
        <div>
          <span style={LBL}>Нэг нүүрэнд хэдэн бараа</span>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {([[4, '4 — том зураг, онцлохтой'], [6, '6 — дунд'], [9, '9 — нягт (олон зээлдэгчтэй бол)']] as const).map(([v, l]) => (
              <button key={v} type="button" onClick={() => set('per_page', v)} aria-pressed={s.per_page === v}
                style={{ ...BTN, padding: '6px 10px', ...(s.per_page === v ? { borderColor: ORANGE, background: '#FFF7ED', color: ORANGE } : {}) }}>{l}</button>
            ))}
          </div>
          <div style={{ fontSize: 12, color: '#6B7280', marginTop: 4 }}>Бүх зээлдэгчийг хамруулбал бараа олон болно — 9 сонговол хуудасны тоо ~2 дахин цөөрнө. Хуудасны тоо «Нийтлэх» таб дээр харагдана.</div>
        </div>
      )}
      {s.template === 'regions' && <ExtraPages s={s} set={set} />}
      {!isBook(data) && (
      <div>
          <span style={LBL}>Бүтээгдэхүүний хуудасны загвар</span>
          <div style={{ display: 'grid', gap: 8 }}>
            {(Object.keys(TEMPLATE_LABEL) as CatalogTemplate[]).map((t) => {
              const g = gridOf(t, s.size)
              return (
                <button key={t} type="button" onClick={() => set('template', t)} aria-pressed={s.template === t}
                  style={{ display: 'flex', gap: 12, alignItems: 'center', textAlign: 'left', padding: 10, borderRadius: 12, cursor: 'pointer', border: s.template === t ? `2px solid ${ORANGE}` : '1px solid #E5E7EB', background: s.template === t ? '#FFF7ED' : '#fff' }}>
                  <TemplateIcon t={t} color={data.brand.primary} />
                  <span>
                    <span style={{ display: 'block', fontWeight: 700, fontSize: 14 }}>{TEMPLATE_LABEL[t].name}</span>
                    <span style={{ fontSize: 12.5, color: '#6B7280' }}>{TEMPLATE_LABEL[t].hint} · хуудсанд {g.cols * g.rows}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}
      <ImageStandard data={data} set={set} />
      {!isBook(data) && (
      <div>
          <span style={LBL}>Хэмжээ</span>
          <div style={{ display: 'flex', gap: 8 }}>
            {(['A4', 'A5'] as const).map((z) => (
              <button key={z} type="button" onClick={() => set('size', z)} aria-pressed={s.size === z}
                style={{ ...BTN, flex: 1, border: `1px solid ${s.size === z ? ORANGE : '#E5E7EB'}`, background: s.size === z ? '#FFF7ED' : '#fff' }}>
                {z} <span style={{ fontWeight: 400, color: '#6B7280' }}>{z === 'A4' ? '21×29.7 см' : '14.8×21 см'}</span>
              </button>
            ))}
          </div>
      </div>
      )}
      </div>
      {!isBook(data) && <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14 }}>
        <input type="checkbox" checked={s.show_prices} onChange={(e) => set('show_prices', e.target.checked)} /> Үнэ харуулах
      </label>}
      <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 14 }}>
        <input type="checkbox" checked={s.ordering} onChange={(e) => set('ordering', e.target.checked)} style={{ marginTop: 3 }} />
        <span>Вэб каталогоос захиалга, үнийн санал авах<br /><span style={{ fontSize: 12.5, color: '#6B7280' }}>Худалдан авагч бараа дээр дарж жагсаалтдаа нэмээд нэр, утсаа үлдээнэ — «Ирсэн захиалга» хэсэгт ирж, мэдэгдэл очно.</span></span>
      </label>
      <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: 12 }}>
        <label><span style={LBL}>Мөнгөн тэмдэгт</span><input value={s.currency} maxLength={6} onChange={(e) => set('currency', e.target.value)} style={INP} /></label>
        <label><span style={LBL}>Хуудасны доод бичиг</span><input value={s.footer} maxLength={160} onChange={(e) => set('footer', e.target.value)} placeholder="ж: Үнэ 2026 оны 12-р сарын байдлаар" style={INP} /></label>
      </div>
    </div>
  )
}

/** Гарчгийн фонт — үндсэн текст Montserrat хэвээр */
function FontPicker({ value, onChange }: { value: CatalogFont; onChange: (v: CatalogFont) => void }) {
  return (
    <div>
      <span style={LBL}>Гарчгийн фонт</span>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(max(130px, 18%), 1fr))', gap: 6 }}>
        {(Object.keys(FONT_LABEL) as CatalogFont[]).map((f) => (
          <button key={f} type="button" onClick={() => onChange(f)} aria-pressed={value === f} title={FONT_LABEL[f].hint}
            style={{ border: value === f ? `2px solid ${ORANGE}` : '1px solid #E5E7EB', background: value === f ? '#FFF7ED' : '#fff', borderRadius: 10, padding: '8px 4px', cursor: 'pointer' }}>
            <span style={{ display: 'block', fontFamily: `${familyOf(f)}, sans-serif`, fontWeight: 700, fontSize: 20, color: '#111827', lineHeight: 1.1 }}>Үө</span>
            <span style={{ display: 'block', fontSize: 10.5, fontWeight: 600, color: '#374151', marginTop: 3 }}>{FONT_LABEL[f].name}</span>
          </button>
        ))}
      </div>
      <p style={{ fontSize: 12, color: '#6B7280', margin: '6px 0 0' }}>{FONT_LABEL[value]?.hint}. Нүүр, хэсгийн гарчигт хэрэглэгдэнэ.</p>
    </div>
  )
}

/** Зургийн стандарт: бүх барааны зураг ижил харьцаатай хүрээнд, тайрах эсэх */
function ImageStandard({ data, set }: { data: CatalogData; set: <K extends keyof CatalogData['settings']>(k: K, v: CatalogData['settings'][K]) => void }) {
  const s = data.settings
  const sample = data.products.find((p) => p.image)?.image
  const opts: { v: CatalogData['settings']['image_ratio']; t: string; r: number }[] = [
    { v: 'auto', t: 'Загварын', r: 0.82 }, { v: '1:1', t: '1:1 дөрвөлжин', r: 1 }, { v: '3:4', t: '3:4 босоо', r: 0.75 }, { v: '4:3', t: '4:3 хэвтээ', r: 4 / 3 },
  ]
  return (
    <div>
      <span style={LBL}>Зургийн стандарт</span>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(max(150px, 22%), 1fr))', gap: 6 }}>
        {opts.map((o) => (
          <button key={o.v} type="button" onClick={() => set('image_ratio', o.v)} aria-pressed={s.image_ratio === o.v}
            style={{ border: s.image_ratio === o.v ? `2px solid ${ORANGE}` : '1px solid #E5E7EB', background: s.image_ratio === o.v ? '#FFF7ED' : '#fff', borderRadius: 10, padding: 6, cursor: 'pointer', display: 'grid', justifyItems: 'center', gap: 4 }}>
            <span style={{ width: o.r >= 1 ? 44 : 44 * o.r, height: o.r >= 1 ? 44 / o.r : 44, borderRadius: 4, border: '1px solid #E5E7EB',
              background: sample ? `#F4F5F7 url("${sample}") center/${s.image_fit === 'cover' ? 'cover' : 'contain'} no-repeat` : '#E5E7EB' }} />
            <span style={{ fontSize: 11, fontWeight: 600, color: '#374151' }}>{o.t}</span>
          </button>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
        {([['contain', 'Бүтэн харуулах (тайрахгүй)'], ['cover', 'Хүрээг дүүргэх (ирмэг тайрагдана)']] as const).map(([v, t]) => (
          <button key={v} type="button" onClick={() => set('image_fit', v)} aria-pressed={s.image_fit === v}
            style={{ ...BTN, flex: 1, fontSize: 12, border: `1px solid ${s.image_fit === v ? ORANGE : '#E5E7EB'}`, background: s.image_fit === v ? '#FFF7ED' : '#fff' }}>{t}</button>
        ))}
      </div>
      <p style={{ fontSize: 12, color: '#6B7280', margin: '6px 0 0' }}>Бүх барааны зураг ижил хэлбэртэй хүрээнд орно. Шил, лонх мэт өндөр бараанд «3:4 босоо», хувцас, тавилгад «1:1» тохиромжтой. Шинээр оруулсан зургийн ирмэгийн хоосон зай автоматаар тайрагдаж, бүх бараа ижил томруулгатай харагдана.</p>
    </div>
  )
}

/** Олон газраас бүрдэх каталог: горим асаах → загвар батлах → оролцогчдод холбоос */
function MultiCard({ data, set, goContributors }: { data: CatalogData; set: <K extends keyof CatalogData['settings']>(k: K, v: CatalogData['settings'][K]) => void; goContributors: () => void }) {
  const s = data.settings
  return (
    <section style={{ border: `1px solid ${s.multi ? ORANGE : '#E5E7EB'}`, background: s.multi ? '#FFF7ED' : '#fff', borderRadius: 12, padding: 12 }}>
      <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 14, fontWeight: 700 }}>
        <input type="checkbox" checked={s.multi} disabled={s.design_approved} onChange={(e) => set('multi', e.target.checked)} style={{ marginTop: 3 }} />
        <span>Олон газраас бүрдэх каталог<br /><span style={{ fontSize: 12.5, color: '#6B7280', fontWeight: 400 }}>Дүүрэг, салбар, үйлдвэрлэгч бүр өөрийн хэсгийг нэг стандарт маягтаар оруулж, нэгдсэн каталог болно.</span></span>
      </label>
      {s.multi && (
        <div style={{ marginTop: 10, display: 'grid', gap: 8, fontSize: 13 }}>
          <ol style={{ margin: 0, paddingLeft: 18, color: '#374151', lineHeight: 1.6 }}>
            <li style={{ fontWeight: s.design_approved ? 400 : 700 }}>Брэнд, нүүр, хуудасны загвараа тохируулаад <b>батална</b></li>
            <li>Оролцогч бүрт нууц холбоос илгээнэ</li>
            <li>Тэд стандарт маягтаар (мэдээлэл, Excel, зураг) оруулж илгээнэ</li>
            <li>Та хянаж баталсан хэсэг каталогт автоматаар нэмэгдэнэ</li>
          </ol>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input type="checkbox" checked={s.require_images} onChange={(e) => set('require_images', e.target.checked)} /> Оролцогч бараа бүрдээ зураг заавал оруулна
          </label>
          {!isBook(data) && <StandardForm s={s} set={set} />}
          {s.design_approved ? (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ color: '#15803D', fontWeight: 700 }}>✓ Загвар батлагдсан</span>
              <button style={PRIMARY} onClick={goContributors}>Оролцогчид руу →</button>
              <button style={{ ...BTN, color: '#B91C1C' }} onClick={() => { if (confirm('Загварын түгжээг тайлах уу? Оролцогчдын харж буй загвар өөрчлөгдөж болно.')) set('design_approved', false) }}>Түгжээ тайлах</button>
            </div>
          ) : (
            <button style={{ ...PRIMARY, justifySelf: 'start' }} onClick={() => { if (confirm('Одоогийн брэнд, нүүр, хуудасны загварыг батлах уу? Батласны дараа оролцогчид энэ загварын дагуу оруулна.')) set('design_approved', true) }}>Загварыг батлах</button>
          )}
        </div>
      )}
    </section>
  )
}

/** Стандарт маягт: дэлгэрэнгүй талбарууд + бүлэг (салбар эсвэл аймаг/дүүрэг), 01-001 код, квот */
function StandardForm({ s, set }: { s: CatalogData['settings']; set: <K extends keyof CatalogData['settings']>(k: K, v: CatalogData['settings'][K]) => void }) {
  const toText = (g: CatalogGroup[]) => g.map((x) => `${x.code} ${x.name}${x.zone ? ` | ${x.zone}` : ''}`).join('\n')
  const [txt, setTxt] = useState(() => toText(s.groups || []))
  const region = s.group_by === 'region'
  const apply = (t: string) => {
    setTxt(t)
    const seen = new Set<string>()
    const list = t.split('\n').map((l) => l.trim()).filter(Boolean).map((l, i) => {
      const [head, zone = ''] = l.split('|').map((x) => x.trim())
      const m = /^(\d{1,3})[.)\s-]+(.+)$/.exec(head)
      return m ? { code: m[1].padStart(2, '0'), name: m[2].trim(), zone } : { code: String(i + 1).padStart(2, '0'), name: head, zone }
    }).filter((g) => g.name && !seen.has(g.code) && seen.add(g.code))
    set('groups', list)
  }
  const preset = (mode: 'product' | 'region') => { set('group_by', mode); if (mode === 'region') set('template', 'regions'); apply(toText(mode === 'region' ? HHUEG_REGIONS : HHUEG_GROUPS)) }
  return (
    <div style={{ border: '1px solid #E5E7EB', background: '#fff', borderRadius: 10, padding: 10, display: 'grid', gap: 8 }}>
      <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
        <input type="checkbox" checked={!!s.detailed} onChange={(e) => set('detailed', e.target.checked)} style={{ marginTop: 3 }} />
        <span><b>Стандарт дэлгэрэнгүй маягт</b><br /><span style={{ color: '#6B7280' }}>Материал, хэмжээ, савлагаа, хүнсний хадгалах хугацаа/харшил, бөөний үнэ, доод захиалга, хүчин чадал, гэрчилгээ; мэдээлэл үнэн зөвийг баталгаажуулах.</span></span>
      </label>
      {s.detailed && (
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', fontSize: 12.5, paddingLeft: 24 }}>
          {([['min_px', 'Зураг, урт тал ≥', 'px', 0, 6000], ['min_images', 'Бараа бүрт зураг ≥', 'ш', 1, 8], ['desc_min', 'Тайлбар', 'тэмдэгтээс', 0, 800], ['desc_max', '', 'хүртэл', 50, 800]] as const).map(([k, l, u, lo, hi]) => (
            <label key={k} style={{ display: 'flex', gap: 4, alignItems: 'center' }}>{l}
              <input type="number" min={lo} max={hi} value={s[k]} onChange={(e) => set(k, Math.max(lo, Math.min(hi, Number(e.target.value) || 0)))} style={{ ...INP, width: 74, padding: '5px 8px' }} aria-label={l || 'Тайлбар хүртэл'} />{u}
            </label>
          ))}
          <span style={{ color: '#6B7280', width: '100%' }}>Дутуу бөглөсөн бараатай илгээх боломжгүй: нэр, тайлбар, үнэ, материал, хэмжээ, утас{s.group_by === 'region' ? ', үйлдвэрлэгч, салбар' : ''}, зураг заавал.</span>
        </div>
      )}
      <div style={{ display: 'grid', gap: 6 }}>
        <b>Бүлэглэх</b>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {([['product', 'Салбараар', 'Бараа бүр салбараа сонгоно'], ['region', 'Аймаг, дүүргээр', 'Оролцогчийн аймаг/дүүрэг нь бүлэг; бараа бүрт үйлдвэрлэгч, салбар']] as const).map(([k, t, h]) => (
            <button key={k} type="button" onClick={() => set('group_by', k)} aria-pressed={s.group_by === k} title={h}
              style={{ ...BTN, padding: '6px 10px', ...(s.group_by === k ? { borderColor: ORANGE, background: '#FFF7ED', color: ORANGE } : {}) }}>{t}</button>
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <b>{region ? 'Аймаг, дүүргүүд' : 'Салбарууд'} {s.groups?.length ? `(${s.groups.length})` : ''}</b>
          <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button type="button" style={{ ...BTN, padding: '4px 10px' }} onClick={() => preset('region')}>21 аймаг, 9 дүүрэг (5 бүс)</button>
            <button type="button" style={{ ...BTN, padding: '4px 10px' }} onClick={() => preset('product')}>11 салбар</button>
          </span>
        </div>
        <textarea value={txt} onChange={(e) => apply(e.target.value)} rows={Math.min(14, Math.max(3, (s.groups?.length || 0) + 1))} placeholder={region ? '01 Багануур | Улаанбаатар хот\n02 Багахангай | Улаанбаатар хот' : '01 Арьс ширний үйлдвэрлэл\n02 Оёмол бүтээгдэхүүн, хувцас'} style={{ ...INP, fontFamily: 'ui-monospace, monospace', fontSize: 12.5 }} aria-label="Бүлгүүд" />
        <span style={{ color: '#6B7280', fontSize: 12 }}>Мөр бүрт «код нэр | бүс». Каталогт бараа бүлгээрээ эрэмбэлэгдэж <b>03-001, 03-002…</b> код автоматаар авна, бүлэг бүрт үйлдвэрлэгчдийн жагсаалт гарна.{region ? ' Оролцогчийн нэрэнд аймаг/дүүргийн нэр орсон бол (ж: «Баянгол дүүргийн ХХҮХ») өөрөө таарна, эс бөгөөс маягт дээр сонгоно.' : ''}</span>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          Бүлэг бүрт дээд тал нь
          <input type="number" min={0} max={100} value={s.quota || ''} placeholder="∞" onChange={(e) => set('quota', Math.max(0, Math.min(100, Number(e.target.value) || 0)))} style={{ ...INP, width: 80 }} aria-label="Квот" />
          бараа <span style={{ color: '#6B7280', fontSize: 12 }}>(v4: 12 — илүү ирвэл «Оролцогчид» дээр сонгоно)</span>
        </label>
      </div>
    </div>
  )
}

/** Байгууллагын батлагдсан загвар (PDF) ба стандарт — системийн загварын оронд яг байгаагаар нь */

/** Удиртгалын нэмэлт хуудсууд (бүсчилсэн загвар): мэндчилгээ, хөтөлбөр, хэрхэн ашиглах, захиалах заавар */
function ExtraPages({ s, set }: { s: CatalogData['settings']; set: <K extends keyof CatalogData['settings']>(k: K, v: CatalogData['settings'][K]) => void }) {
  const list = s.pages || []
  const upd = (i: number, patch: Partial<CatalogExtraPage>) => set('pages', list.map((x, j) => (j === i ? { ...x, ...patch } : x)))
  const [busy, setBusy] = useState(-1)
  const pick = async (i: number, f?: File) => {
    if (!f) return
    setBusy(i)
    try { upd(i, { image: (await uploadCatalogImage(f)).url }) } catch { /* */ } finally { setBusy(-1) }
  }
  const presets = ['Мэндчилгээ', 'Хөтөлбөр, зээлийн нөхцөл', 'Каталогийг хэрхэн ашиглах', 'Захиалах заавар']
  return (
    <section style={{ border: '1px solid #E5E7EB', borderRadius: 12, padding: 12, display: 'grid', gap: 10 }}>
      <div>
        <b style={{ fontSize: 14 }}>Удиртгалын хуудсууд</b>
        <div style={{ fontSize: 12.5, color: '#6B7280' }}>Нүүрний дараа, агуулгын өмнө орно. «Агуулга», «Каталогийн тухай» (тоо, бүс, салбарын график), аймаг/дүүргийн хуудсууд, индекс, холбоо барих автоматаар үүснэ.</div>
      </div>
      {list.map((x, i) => (
        <div key={i} style={{ border: '1px solid #F3F4F6', borderRadius: 10, padding: 10, display: 'grid', gap: 6 }}>
          <div style={{ display: 'flex', gap: 6 }}>
            <input value={x.title} onChange={(e) => upd(i, { title: e.target.value })} placeholder="Гарчиг" style={INP} aria-label="Хуудасны гарчиг" />
            <button type="button" style={{ ...BTN, color: '#B91C1C' }} onClick={() => set('pages', list.filter((_, j) => j !== i))} aria-label="Хасах">✕</button>
          </div>
          <textarea value={x.body} onChange={(e) => upd(i, { body: e.target.value })} rows={5} placeholder="Текст" style={{ ...INP, resize: 'vertical' }} aria-label="Хуудасны текст" />
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <label style={{ ...BTN, display: 'inline-block' }}>{busy === i ? 'Ачаалж…' : x.image ? 'Зураг солих' : '+ Зураг (хөрөг)'}<input type="file" hidden accept="image/*" onChange={(e) => pick(i, e.target.files?.[0])} /></label>
            {x.image && <button type="button" style={{ ...BTN, border: 0 }} onClick={() => upd(i, { image: '' })}>Зураг хасах</button>}
            <input value={x.caption} onChange={(e) => upd(i, { caption: e.target.value })} placeholder="Зургийн доорх бичиг (ж: Б.Бат, дарга)" style={{ ...INP, flex: 1, minWidth: 160 }} aria-label="Зургийн тайлбар" />
          </div>
        </div>
      ))}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {list.length < 12 && presets.filter((t) => !list.some((x) => x.title === t)).map((t) => (
          <button key={t} type="button" style={{ ...BTN, padding: '5px 10px' }} onClick={() => set('pages', [...list, { title: t, body: '', image: '', caption: '' }])}>+ {t}</button>
        ))}
        {list.length < 12 && <button type="button" style={{ ...BTN, padding: '5px 10px' }} onClick={() => set('pages', [...list, { title: '', body: '', image: '', caption: '' }])}>+ Хоосон хуудас</button>}
      </div>
    </section>
  )
}

/** 30 бэлэн загвар — нэг товчоор өнгө, фонт, нүүр, бүтцийг солино (бараа, текст хэвээр) */
function PresetPicker({ data, onPick }: { data: CatalogData; onPick: (p: Parameters<typeof applyPreset>[1]) => void }) {
  const [open, setOpen] = useState(false)
  const [last, setLast] = useState('')
  return (
    <div style={{ border: '1px solid #E5E7EB', borderRadius: 12, padding: 12, background: '#FAFAFA' }}>
      <button type="button" onClick={() => setOpen((o) => !o)} style={{ all: 'unset', cursor: 'pointer', display: 'flex', width: '100%', alignItems: 'center', gap: 8 }}>
        <span style={{ fontWeight: 800, fontSize: 14 }}>✨ Бэлэн загвар (30)</span>
        <span style={{ fontSize: 12.5, color: '#6B7280' }}>Каталог, үнийн жагсаалт, сэтгүүл, брошур, түүхэн ном — өнгө, фонт, нүүрийг нэг дор</span>
        <span style={{ marginLeft: 'auto', fontSize: 13, color: '#D9531F', fontWeight: 700 }}>{open ? 'Хаах ▲' : 'Нээх ▼'}</span>
      </button>
      {open && <div style={{ marginTop: 10 }}>
        <PresetGallery data={data} value={last} compact onPick={(p) => { setLast(p.id); onPick(p) }} />
        <p style={{ fontSize: 12, color: '#6B7280', margin: '8px 0 0' }}>Загвар сонгоход брэндийн өнгө, фонт, нүүр, хуудасны бүтэц солигдоно. Бараа, лого, текст хэвээр үлдэнэ.</p>
      </div>}
    </div>
  )
}

/** Нүүрний 9 загвар — хэрэглэгчийн өөрийн лого, зураг, өнгөөр жинхэнэ жижиг зураг */
function CoverPicker({ data, value, onChange }: { data: CatalogData; value: CatalogCover; onChange: (v: CatalogCover) => void }) {
  const [ready, setReady] = useState(false)
  useEffect(() => { loadCatalogFonts('all').catch(() => {}).finally(() => setReady(true)) }, [])
  const covers = useMemo(() => (ready ? COVER_STYLES.map((cv) => ({ cv, ...layoutCover({ ...data, settings: { ...data.settings, cover: cv } }, { measure: canvasMeasure }) })) : []), [ready, data])
  return (
    <div>
      <span style={LBL}>Нүүрний загвар</span>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(max(130px, 18%), 1fr))', gap: 8 }}>
        {covers.map(({ cv, w, h, page }) => (
          <button key={cv} type="button" onClick={() => onChange(cv)} aria-pressed={value === cv} title={COVER_LABEL[cv]}
            style={{ padding: 3, borderRadius: 8, cursor: 'pointer', border: value === cv ? `2px solid ${ORANGE}` : '1px solid #E5E7EB', background: '#fff' }}>
            <CatalogPageView page={page} w={w} h={h} style={{ width: '100%', height: 'auto', borderRadius: 4 }} />
            <span style={{ display: 'block', fontSize: 10.5, fontWeight: 600, marginTop: 3, color: '#374151', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{COVER_LABEL[cv]}</span>
          </button>
        ))}
      </div>
      {!data.brand.cover && <p style={{ fontSize: 12, color: '#6B7280', margin: '6px 0 0' }}>«Брэнд» хэсэгт нүүрний зураг оруулбал илүү гоё харагдана.</p>}
    </div>
  )
}

function TemplateIcon({ t, color }: { t: CatalogTemplate; color: string }) {
  const cells = t === 'classic' ? [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => [4 + (i % 3) * 11, 8 + Math.floor(i / 3) * 13, 9, 11]) :
    t === 'modern' ? [0, 1, 2, 3].map((i) => [4 + (i % 2) * 17, 8 + Math.floor(i / 2) * 20, 15, 18]) :
    t === 'regions' ? [[4, 8, 32, 20], [4, 31, 10, 18], [15, 31, 10, 18], [26, 31, 10, 18]] :
      [0, 1, 2, 3, 4, 5].map((i) => [4, 8 + i * 6.5, 32, 5])
  return (
    <svg width="40" height="54" viewBox="0 0 40 54" style={{ flex: '0 0 40px', background: '#fff', border: '1px solid #E5E7EB', borderRadius: 4 }} aria-hidden>
      <rect x="0" y="0" width="40" height="3" fill={color} />
      {cells.map(([x, y, w, h], i) => <rect key={i} x={x} y={y} width={w} height={h} rx="1.2" fill={i % 2 ? '#E5E7EB' : '#D1D5DB'} />)}
    </svg>
  )
}

/* ───────────── 4. Нийтлэх / хэвлүүлэх ───────────── */
const fmt = (n: number | string) => Number(n).toLocaleString('en-US') + '₮'
const SHORT: Record<DesignChangeKind, string> = { cover: 'Нүүр солих', refresh: 'Загвар шинэчлэх', full: 'Бүрэн шинэ загвар' }
/** Жилийн дугаар: эцэслэх (түгжих, хэвлэлийн PDF архивлах), дараагийн жилийн дугаар, загвар өөрчлөлтийн бүртгэл */
function EditionsCard({ rec, setRec, data, flush, onError }: { rec: CatalogRecord; setRec: (r: CatalogRecord) => void; data: CatalogData; flush: () => Promise<string>; onError: (e: string) => void }) {
  const router = useRouter()
  const [info, setInfo] = useState<EditionsInfo | null>(null)
  const [busy, setBusy] = useState('')
  const [design, setDesign] = useState<DesignChangeKind | ''>('')
  const [note, setNote] = useState('')
  const [year, setYear] = useState<number>(rec.edition_year || new Date().getFullYear())
  const load = useCallback(() => { catalogsApi.editions(rec.id).then(setInfo).catch(() => {}) }, [rec.id])
  useEffect(() => { load() }, [load, rec.finalized_at])
  const locked = !!rec.finalized_at
  const curYear = rec.edition_year || year

  const saveYear = async (y: number) => {
    setYear(y)
    if (y < 2000 || y > 2100) return
    try { await flush(); const r = await catalogsApi.update(rec.id, { edition_year: y }); setRec({ ...rec, edition_year: r.edition_year }) } catch (e) { onError((e as Error).message) }
  }
  const finalize = async () => {
    if (!confirm(`${curYear} оны дугаарыг эцэслэх үү?\n\n• Каталог түгжигдэж, засах боломжгүй болно (оролцогчид ч засахгүй)\n• Хэвлэлийн PDF бэлтгэгдэж архивт хадгалагдана\n• Дараа нь дараагийн жилийн дугаарыг үүсгэнэ`)) return
    try {
      const slugNow = await flush()
      if (!rec.edition_year) await catalogsApi.update(rec.id, { edition_year: curYear })
      setBusy('Хэвлэлийн PDF бэлтгэж байна…')
      const { buildCatalogPdf } = await import('@/lib/catalog/pdf')
      const { blob, pages } = await buildCatalogPdf(data, { print: true, url: publicUrl(slugNow), onProgress: (d, t) => setBusy(`PDF ${d}/${t} хуудас…`) })
      const { uploadPrintFile } = await import('@/lib/print-upload')
      const f = await uploadPrintFile(new File([blob], `katalog-${slugNow}-${curYear}-${pages}n.pdf`, { type: 'application/pdf' }), (p) => setBusy(`PDF архивлаж байна ${p}%`))
      const r = await catalogsApi.finalize(rec.id, f.url)
      setRec({ ...rec, ...r })
    } catch (e) { onError((e as Error).message) } finally { setBusy('') }
  }
  const unlock = async () => {
    if (!confirm('Түгжээг тайлах уу? Каталог дахин засагдах боломжтой болно — дараа нь дахин эцэслэнэ.')) return
    setBusy('unlock')
    try { setRec({ ...rec, ...(await catalogsApi.unfinalize(rec.id)) }) } catch (e) { onError((e as Error).message) } finally { setBusy('') }
  }
  const next = async () => {
    const p = design && info ? info.prices[design] : null
    if (!confirm(`${curYear + 1} оны дугаар үүсгэх үү?\n\nБараа, оролцогчид, кодууд шилжинэ; оролцогчдод ШИНЭ холбоос үүснэ.${p ? `\nЗагвар өөрчлөлт: ${p.label} — ${fmt(p.price)} (төлбөрт бүртгэгдэнэ)` : '\nЗагвар хэвээр.'}`)) return
    setBusy('next')
    try { const r = await catalogsApi.newEdition(rec.id, { year: curYear + 1, design, note }); router.push(`/dashboard/customer/catalogs/${r.id}`) } catch (e) { onError((e as Error).message); setBusy('') }
  }
  const midChange = async (kind: DesignChangeKind) => {
    if (!info || !confirm(`«${info.prices[kind].label}» — ${fmt(info.prices[kind].price)} төлбөрт бүртгэх үү?`)) return
    try { setInfo(await catalogsApi.designChange(rec.id, kind)) } catch (e) { onError((e as Error).message) }
  }
  const open = (info?.changes || []).filter((c) => c.status === 'open')
  const BOX: React.CSSProperties = { border: '1px solid #E5E7EB', borderRadius: 12, padding: 12, display: 'grid', gap: 10, fontSize: 13.5 }
  return (
    <section style={{ ...BOX, borderColor: locked ? '#C7D2FE' : '#E5E7EB', background: locked ? '#F8FAFF' : '#fff' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <h3 style={{ fontSize: 15, margin: 0 }}>Жилийн дугаар</h3>
        {!locked
          ? <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}>Он <input type="number" min={2000} max={2100} value={year} onChange={(e) => saveYear(Number(e.target.value))} style={{ ...INP, width: 90, padding: '5px 8px' }} aria-label="Дугаарын он" /></label>
          : <b style={{ color: '#3730A3' }}>🔒 {curYear} — эцэслэгдсэн</b>}
      </div>
      {!locked ? (
        <>
          <div style={{ color: '#4B5563' }}>Жилийн турш бараа нэмэгдэж, вэб каталог шинэчлэгдэнэ. Жилийн эцэст <b>эцэслэхэд</b> каталог түгжигдэж, хэвлэлийн PDF архивлагдана — дараа нь хэвлэлд өгөөд дараагийн жилийн дугаарыг үүсгэнэ.</div>
          <button style={{ ...PRIMARY, justifySelf: 'start' }} disabled={!!busy} onClick={finalize}>{busy && busy !== 'unlock' ? busy : `${curYear} оны дугаарыг эцэслэх`}</button>
        </>
      ) : (
        <>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            {rec.final_pdf && <a href={rec.final_pdf} target="_blank" rel="noopener noreferrer" style={{ ...BTN, textDecoration: 'none' }}>📄 Архивласан хэвлэлийн PDF</a>}
            <button style={BTN} disabled={!!busy} onClick={unlock}>Түгжээ тайлах</button>
          </div>
          <div style={{ border: '1px dashed #A5B4FC', borderRadius: 10, padding: 10, display: 'grid', gap: 8 }}>
            <b>{curYear + 1} оны дугаар үүсгэх</b>
            <div style={{ color: '#4B5563', fontSize: 12.5 }}>Брэнд, тохиргоо, бүх бараа, оролцогчид, кодууд шилжинэ. Оролцогчдод шинэ жилийн <b>шинэ холбоос</b> үүснэ (хуучин холбоос энэ дугаартаа үлдэнэ). Нүүр, загвараа өөрчлөх эсэхээ сонгоно уу:</div>
            {([['', 'Загвар хэвээр', 0], ...(info ? (Object.entries(info.prices) as [DesignChangeKind, { label: string; price: number }][]).map(([k, v]) => [k, v.label, v.price]) : [])] as [DesignChangeKind | '', string, number][]).map(([k, l, pr]) => (
              <label key={k || 'keep'} style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer' }}>
                <input type="radio" name="design" checked={design === k} onChange={() => setDesign(k)} />
                <span style={{ flex: 1 }}>{l}</span>{pr > 0 && <b>{fmt(pr)}</b>}
              </label>
            ))}
            {design && <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Тэмдэглэл (ж: шинэ нүүрний санаа, баталсан албан бичгийн дугаар)" style={INP} aria-label="Загвар өөрчлөлтийн тэмдэглэл" />}
            <button style={{ ...PRIMARY, justifySelf: 'start' }} disabled={!!busy} onClick={next}>{busy === 'next' ? 'Үүсгэж байна…' : `${curYear + 1} оны дугаар үүсгэх →`}</button>
          </div>
        </>
      )}
      {info && info.editions.length > 1 && (
        <div>
          <b>Дугаарууд</b>
          <div style={{ display: 'grid', gap: 4, marginTop: 4 }}>
            {info.editions.map((e) => (
              <div key={e.id} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <Link href={`/dashboard/customer/catalogs/${e.id}`} style={{ fontWeight: e.id === rec.id ? 800 : 600, color: '#1D4ED8' }}>{e.edition_year || '—'} · {e.title}</Link>
                <span style={{ fontSize: 12, color: '#6B7280' }}>{e.finalized_at ? '🔒 эцэслэгдсэн' : e.id === rec.id ? 'одоогийн' : 'нээлттэй'} · {e.status === 'published' ? 'нийтлэгдсэн' : 'ноорог'}</span>
                {e.final_pdf && <a href={e.final_pdf} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12 }}>PDF</a>}
              </div>
            ))}
          </div>
        </div>
      )}
      {info && (
        <div>
          <b>Загвар өөрчлөлт (төлбөртэй үйлчилгээ)</b>
          {info.changes.length === 0 && <div style={{ color: '#6B7280', fontSize: 12.5 }}>Одоогоор бүртгэл алга.</div>}
          <div style={{ display: 'grid', gap: 4, marginTop: 4 }}>
            {info.changes.map((c) => (
              <div key={c.id} style={{ display: 'flex', gap: 8, fontSize: 12.5, flexWrap: 'wrap' }}>
                <span style={{ color: '#6B7280' }}>{new Date(c.created_at).toLocaleDateString('mn-MN')}</span>
                <span>{c.edition_year ? `${c.edition_year} · ` : ''}{info.prices[c.kind]?.label || c.kind}{c.note ? ` — ${c.note}` : ''}</span>
                <b>{fmt(c.price)}</b>
                <span style={{ color: c.status === 'paid' ? '#15803D' : c.status === 'open' ? '#B45309' : '#6B7280' }}>{{ open: 'төлөгдөөгүй', invoiced: 'нэхэмжилсэн', paid: 'төлсөн', cancelled: 'цуцалсан' }[c.status]}</span>
              </div>
            ))}
          </div>
          {open.length > 0 && <div style={{ marginTop: 4, fontWeight: 700 }}>Төлөгдөөгүй нийт: {fmt(open.reduce((a, c) => a + Number(c.price), 0))}</div>}
          {!locked && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
              <span style={{ fontSize: 12.5, color: '#6B7280', alignSelf: 'center' }}>Жилийн дунд загвар солих:</span>
              {(Object.keys(info.prices) as DesignChangeKind[]).map((k) => <button key={k} style={{ ...BTN, padding: '4px 8px', fontSize: 12 }} onClick={() => midChange(k)}>{SHORT[k]} · {fmt(info.prices[k].price)}</button>)}
            </div>
          )}
        </div>
      )}
    </section>
  )
}

function PublishTab({ rec, setRec, data, onError, flush }: { rec: CatalogRecord; setRec: (r: CatalogRecord) => void; data: CatalogData; onError: (e: string) => void; flush: () => Promise<string> }) {
  const [slug, setSlug] = useState(rec.slug)
  const [busy, setBusy] = useState('')
  const [qty, setQty] = useState(100)
  const [done, setDone] = useState(false)
  const [pages, setPages] = useState<number | null>(null)
  const [prep, setPrep] = useState(false)
  const { addToCart } = useStore()
  const url = publicUrl(rec.slug)
  const pub = rec.status === 'published'

  // Хэвлэлийн хуудасны тоо (4-ийн үржвэр)
  useEffect(() => {
    let on = true
    Promise.all([import('@/lib/catalog/layout'), import('@/lib/catalog/fonts')]).then(async ([L, F]) => {
      await F.loadCatalogFonts([data.settings.font]).catch(() => {})
      if (on) setPages(L.layoutCatalog(data, { measure: F.canvasMeasure, pad4: true, url }).pages.length)
    })
    return () => { on = false }
  }, [data, url])

  const toggle = async () => {
    if (!pub && data.products.length === 0 && !confirm('Бүтээгдэхүүн нэмээгүй байна. Тэгсэн ч нийтлэх үү?')) return
    setBusy('pub')
    try { await flush(); setRec({ ...rec, ...(await catalogsApi.setPublished(rec.id, !pub)) }) } catch (e) { onError((e as Error).message) } finally { setBusy('') }
  }
  const saveSlug = async () => {
    setBusy('slug')
    try { await flush(); const r = await catalogsApi.update(rec.id, { slug }); setRec({ ...rec, slug: r.slug }); setSlug(r.slug) } catch (e) { onError((e as Error).message) } finally { setBusy('') }
  }
  const copy = async () => { try { await navigator.clipboard.writeText(url); setBusy('copied'); setTimeout(() => setBusy(''), 1500) } catch { /* */ } }
  const pdf = async (print: boolean) => {
    setBusy(print ? 'Хэвлэлийн PDF бэлтгэж байна…' : 'PDF бэлтгэж байна…')
    try {
      const { buildCatalogPdf } = await import('@/lib/catalog/pdf')
      const { blob } = await buildCatalogPdf(data, { print, url, onProgress: (d, t) => setBusy(`PDF ${d}/${t} хуудас…`) })
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob)
      a.download = `${(data.brand.name || data.title || 'katalog').replace(/[\\/:*?"<>|]+/g, '-')}${print ? '-hevleh' : ''}.pdf`; a.click()
    } catch (e) { onError('PDF: ' + (e as Error).message) } finally { setBusy('') }
  }
  const est = pages ? printEstimate(pages, pageDims(data.settings).label, qty) : null
  const order = async () => {
    if (!pages) return
    setBusy('Хэвлэлийн PDF бэлтгэж байна…')
    try {
      const slugNow = await flush()
      const { buildCatalogPdf } = await import('@/lib/catalog/pdf')
      const { blob, pages: n } = await buildCatalogPdf(data, { print: true, url: publicUrl(slugNow), onProgress: (d, t) => setBusy(`PDF ${d}/${t} хуудас…`) })
      setBusy('PDF-ийг илгээж байна…')
      const f = await uploadPrintFile(new File([blob], `katalog-${slugNow}-${pageDims(data.settings).label.replace(/\s+/g, '')}-${n}n.pdf`, { type: 'application/pdf' }), (p) => setBusy(`PDF илгээж байна ${p}%`))
      const c = catalogPrintCartItem({ title: data.title || data.brand.name || 'Каталог', pages: n, size: pageDims(data.settings).label, qty, pdf: f, publicUrl: pub ? publicUrl(slugNow) : '', catalogId: rec.id })
      if (!c) throw new Error('Каталогийн хэвлэлийн үнэ олдсонгүй')
      addToCart(c.item, c.qty)
      notifyCartAdded(c.added)
      setDone(true)
    } catch (e) { onError((e as Error).message) } finally { setBusy('') }
  }

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <PreflightCard data={data} />
      <EditionsCard rec={rec} setRec={setRec} data={data} flush={flush} onError={onError} />
      <section>
        <h3 style={{ fontSize: 15, margin: '0 0 8px' }}>Вэб холбоос</h3>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', padding: 12, borderRadius: 12, background: pub ? '#F0FDF4' : '#F9FAFB', border: `1px solid ${pub ? '#BBF7D0' : '#E5E7EB'}` }}>
          <div style={{ flex: 1, fontSize: 13.5 }}>
            <b>{pub ? 'Нийтлэгдсэн' : 'Ноорог'}</b> — {pub ? 'холбоос авсан хэн ч үзэж, PDF татна.' : 'зөвхөн та харж байна.'}
          </div>
          <button style={pub ? BTN : PRIMARY} onClick={toggle} disabled={busy === 'pub'}>{pub ? 'Нийтлэлээс авах' : 'Нийтлэх'}</button>
        </div>
        <label style={{ display: 'block', marginTop: 10 }}>
          <span style={LBL}>Холбоосын нэр</span>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <span style={{ fontSize: 13, color: '#6B7280', whiteSpace: 'nowrap' }}>bizprint.mn/c/</span>
            <input value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))} style={INP} maxLength={50} />
            {slug !== rec.slug && <button style={BTN} onClick={saveSlug} disabled={busy === 'slug'}>Хадгалах</button>}
          </div>
        </label>
        {pub && (
          <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginTop: 12 }}>
            <div style={{ background: '#fff', padding: 6, border: '1px solid #E5E7EB', borderRadius: 8 }}><QRCodeSVG value={url} size={92} /></div>
            <div style={{ display: 'grid', gap: 6, minWidth: 0 }}>
              <a href={url} target="_blank" rel="noopener noreferrer" style={{ fontSize: 13.5, color: '#1D4ED8', wordBreak: 'break-all' }}>{url}</a>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button style={BTN} onClick={copy}>{busy === 'copied' ? 'Хуулагдлаа ✓' : 'Холбоос хуулах'}</button>
                <a style={{ ...BTN, textDecoration: 'none' }} target="_blank" rel="noopener noreferrer" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`}>Facebook-т хуваалцах</a>
              </div>
            </div>
          </div>
        )}
      </section>

      <section>
        <h3 style={{ fontSize: 15, margin: '0 0 8px' }}>PDF татах</h3>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button style={BTN} onClick={() => pdf(false)} disabled={!!busy}>Дэлгэцийн PDF</button>
          <button style={BTN} onClick={() => pdf(true)} disabled={!!busy} title="3 мм bleed, хуудас 4-ийн үржвэр">Хэвлэлийн PDF (bleed)</button>
        </div>
        <p style={{ fontSize: 12.5, color: '#6B7280', margin: '6px 0 0' }}>Хэвлэлийн PDF нь 3 мм илүү талбайтай (bleed), хуудасны тоо 4-ийн үржвэр болтлоо «Тэмдэглэл» хуудсаар нөхөгдөнө.</p>
      </section>

      <section style={{ border: '1px solid #E5E7EB', borderRadius: 14, padding: 14 }}>
        <h3 style={{ fontSize: 15, margin: '0 0 4px' }}>Эх бэлтгэлийг дизайнерт даатгах</h3>
        {!prep ? <>
          <p style={{ fontSize: 13, color: '#4B5563', margin: '0 0 10px' }}>Нүүр хавтас, зургийн засвар, өнгө тохируулга, эцсийн эх бэлтгэлийг манай дизайнер хийж, танд батлуулна. Цуглуулсан бичвэр, зураг нь хүсэлтэд автоматаар холбогдоно.</p>
          <button type="button" onClick={() => setPrep(true)} style={{ border: '1px solid #E5E7EB', background: '#fff', borderRadius: 10, padding: '9px 14px', fontWeight: 700, cursor: 'pointer' }}>✏️ Эх бэлтгүүлэх хүсэлт</button>
        </> : <PrepressRequest kind="catalog" title={data.title}
          context={`Хэвлэл бүтээгч: «${data.title}»${pages ? ` · ${pages} нүүр` : ''} · засварлах: ${typeof window !== 'undefined' ? window.location.href : ''}${pub ? ` · вэб: ${url}` : ''}`}
          onCancel={() => setPrep(false)} onDone={() => setPrep(false)} />}
      </section>

      <section style={{ border: `1px solid ${ORANGE}33`, background: '#FFF7ED', borderRadius: 14, padding: 14 }}>
        <h3 style={{ fontSize: 15, margin: '0 0 4px' }}>BizPrint-ээр хэвлүүлэх</h3>
        <p style={{ fontSize: 13, color: '#4B5563', margin: '0 0 10px' }}>Бүрэн өнгөт, дотор 105 гр, хавтас 157 гр цаас. PDF автоматаар захиалгад хавсарна.</p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, alignItems: 'end' }}>
          <label><span style={LBL}>Тоо ширхэг (≥{PRINT_MIN_QTY})</span><input type="number" min={PRINT_MIN_QTY} step={10} value={qty} onChange={(e) => setQty(Math.max(1, +e.target.value || 0))} style={INP} /></label>
          <div style={{ fontSize: 13, color: '#374151' }}>{pageDims(data.settings).label} · {pages ?? '…'} нүүр{est ? ` · ${est.binding}` : ''}</div>
        </div>
        {est && (
          <div style={{ marginTop: 10, fontSize: 14 }}>
            Урьдчилсан үнэ: <b>{est.total.toLocaleString('en-US')}₮</b> <span style={{ color: '#6B7280' }}>({est.perCopy.toLocaleString('en-US')}₮ × {est.qty} ш, НӨАТ орсон)</span>
            <div style={{ fontSize: 12, color: '#9CA3AF' }}>Эцсийн үнийг манай ажилтан цаас, хавтаслалтаас хамааруулан баталгаажуулна.</div>
          </div>
        )}
        {qty < PRINT_MIN_QTY && <div style={{ fontSize: 12.5, color: '#B91C1C', marginTop: 6 }}>Хамгийн багадаа {PRINT_MIN_QTY} ширхэг</div>}
        {done ? (
          <div style={{ marginTop: 12, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ color: '#15803D', fontWeight: 700, fontSize: 14 }}>✓ Сагсанд нэмэгдлээ</span>
            <Link href="/cart" style={{ ...PRIMARY, textDecoration: 'none' }}>Сагс руу очих</Link>
          </div>
        ) : (
          <button style={{ ...PRIMARY, marginTop: 12, width: '100%', padding: '11px 14px', fontSize: 14 }} onClick={order} disabled={!!busy || !pages || data.products.length === 0 || qty < PRINT_MIN_QTY}>
            {busy && busy.length > 8 ? busy : 'Хэвлэлийн захиалга сагсанд нэмэх'}
          </button>
        )}
        {data.products.length === 0 && <div style={{ fontSize: 12.5, color: '#6B7280', marginTop: 6 }}>Эхлээд бүтээгдэхүүн нэмнэ үү.</div>}
      </section>
      {busy && busy.length > 8 && <div aria-live="polite" style={{ fontSize: 13, color: '#1D4ED8' }}>{busy}</div>}
    </div>
  )
}
