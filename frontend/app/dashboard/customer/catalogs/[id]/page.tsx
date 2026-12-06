'use client'
/**
 * Каталог засварлагч: Брэнд → Бүтээгдэхүүн → Загвар → Нийтлэх/Хэвлүүлэх.
 * Өөрчлөлт бүр автоматаар хадгалагдаж, баруун талд яг хэвлэгдэх хэлбэрээр шууд харагдана.
 */
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { QRCodeSVG } from 'qrcode.react'
import CatalogViewer from '@/components/catalog/CatalogViewer'
import { catalogsApi, publicUrl } from '@/lib/catalog/api'
import { COVER_LABEL, normalizeCatalog, TEMPLATE_LABEL, type CatalogData, type CatalogProduct, type CatalogRecord, type CatalogCover, type CatalogTemplate } from '@/lib/catalog/types'
import { COVER_STYLES, fmtPrice, gridOf, layoutCover } from '@/lib/catalog/layout'
import { canvasMeasure, loadCatalogFonts } from '@/lib/catalog/fonts'
import { CatalogPageView } from '@/components/catalog/CatalogPageView'
import { fileKey, localizeImage, uploadCatalogImage } from '@/lib/catalog/images'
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

type Tab = 'brand' | 'products' | 'design' | 'publish'
const TABS: { id: Tab; label: string }[] = [
  { id: 'brand', label: '1. Брэнд' },
  { id: 'products', label: '2. Бүтээгдэхүүн' },
  { id: 'design', label: '3. Загвар' },
  { id: 'publish', label: '4. Нийтлэх, хэвлүүлэх' },
]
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
  const dirtyRef = useRef(false)

  useEffect(() => {
    catalogsApi.get(id).then((r) => { setRec(r); setData(normalizeCatalog(r)) }).catch((e) => setErr(e.message))
  }, [id])

  const update = useCallback((fn: (d: CatalogData) => CatalogData) => {
    setData((d) => (d ? fn(d) : d))
    dirtyRef.current = true
    setSave('dirty')
  }, [])

  // Автоматаар хадгалах
  useEffect(() => {
    if (!data || !dirtyRef.current) return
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

  const preview = useDeferredValue(data)
  const url = rec ? publicUrl(rec.slug) : undefined

  if (err && !data) return <div style={{ padding: 24, fontFamily: FONT }}><p style={{ color: '#B91C1C' }}>{err}</p><Link href="/dashboard/customer/catalogs">← Миний каталог</Link></div>
  if (!data || !rec) return <div style={{ padding: 24, fontFamily: FONT, color: '#6B7280' }}>Ачаалж байна…</div>

  return (
    <div style={{ fontFamily: FONT }} className="cat-editor">
      <style>{`
        .cat-editor .cat-grid{display:grid;grid-template-columns:minmax(360px,460px) minmax(0,1fr);gap:16px;align-items:start}
        .cat-editor .cat-grid > *{min-width:0}
        .cat-editor .cat-panel{color:#111827}
        .cat-editor .cat-side{position:sticky;top:12px}
        .cat-editor .cat-mobile-toggle{display:none}
        @media (max-width: 980px){
          .cat-editor .cat-grid{grid-template-columns:1fr}
          .cat-editor .cat-side{position:static}
          .cat-editor .cat-mobile-toggle{display:inline-flex}
          .cat-editor .cat-side.hide-m{display:none}
        }
      `}</style>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12, flexWrap: 'wrap' }}>
        <Link href="/dashboard/customer/catalogs" style={{ color: '#6B7280', textDecoration: 'none', fontSize: 14 }}>← Каталогууд</Link>
        <input value={data.title} onChange={(e) => update((d) => ({ ...d, title: e.target.value }))} placeholder="Каталогийн нэр" aria-label="Каталогийн нэр"
          style={{ ...INP, flex: '1 1 220px', maxWidth: 420, fontWeight: 700, fontSize: 16 }} />
        <SaveBadge state={save} />
        <button className="cat-mobile-toggle" style={BTN} onClick={() => setMobilePreview((v) => !v)}>{mobilePreview ? 'Засах' : 'Харах'}</button>
      </div>
      {err && data && <div role="alert" style={{ background: '#FEF2F2', color: '#B91C1C', padding: 10, borderRadius: 10, marginBottom: 12, fontSize: 13 }}>{err} <button style={{ ...BTN, padding: '2px 8px', marginLeft: 8 }} onClick={() => setErr('')}>Хаах</button></div>}

      <div className="cat-grid">
        <div style={{ display: mobilePreview ? 'none' : 'block' }} className="cat-panel">
          <div role="tablist" style={{ display: 'flex', gap: 4, background: '#F3F4F6', padding: 4, borderRadius: 12, marginBottom: 12, overflowX: 'auto' }}>
            {TABS.map((t) => (
              <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
                style={{ flex: '1 0 auto', border: 0, borderRadius: 9, padding: '8px 10px', fontSize: 13, fontWeight: 700, cursor: 'pointer', background: tab === t.id ? '#fff' : 'transparent', color: tab === t.id ? '#111827' : '#6B7280', boxShadow: tab === t.id ? '0 1px 3px rgba(0,0,0,.08)' : 'none' }}>
                {t.label}{t.id === 'products' ? ` (${data.products.length})` : ''}
              </button>
            ))}
          </div>
          <div style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: 16, padding: 16 }}>
            {tab === 'brand' && <BrandTab data={data} update={update} onError={setErr} />}
            {tab === 'products' && <ProductsTab catalogId={id} data={data} update={update} onError={setErr} />}
            {tab === 'design' && <DesignTab data={data} update={update} />}
            {tab === 'publish' && <PublishTab rec={rec} setRec={setRec} data={data} onError={setErr} flush={async () => { if (dirtyRef.current) { dirtyRef.current = false; const r = await catalogsApi.update(id, data); setRec((o) => (o ? { ...o, slug: r.slug } : r)); setSave('saved'); return r.slug } return rec.slug }} />}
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
const PAGE = 40
function ProductsTab({ catalogId, data, update, onError }: { catalogId: string; data: CatalogData; update: Upd; onError: (e: string) => void }) {
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const [open, setOpen] = useState<string | null>(null)
  const [imp, setImp] = useState<{ products: CatalogProduct[]; name: string } | null>(null)
  const [busy, setBusy] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const imgsRef = useRef<HTMLInputElement>(null)
  const products = data.products
  const cats = useMemo(() => [...new Set(products.map((p) => p.category).filter(Boolean))], [products])
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase()
    return s ? products.filter((p) => [p.name, p.sku, p.category].some((v) => v.toLowerCase().includes(s))) : products
  }, [products, q])
  const shown = filtered.slice(page * PAGE, page * PAGE + PAGE)
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE))

  const setP = (pid: string, patch: Partial<CatalogProduct>) => update((d) => ({ ...d, products: d.products.map((p) => (p.id === pid ? { ...p, ...patch } : p)) }))
  const add = () => {
    if (products.length >= 1000) return onError('Нэг каталогт 1000 хүртэл бүтээгдэхүүн')
    const p: CatalogProduct = { id: `n${Date.now().toString(36)}`, sku: '', name: 'Шинэ бүтээгдэхүүн', price: null, old_price: null, unit: '', category: cats[cats.length - 1] || '', description: '', image: '' }
    update((d) => ({ ...d, products: [...d.products, p] }))
    setOpen(p.id); setQ(''); setPage(Math.floor(products.length / PAGE))
  }
  const del = (pid: string) => update((d) => ({ ...d, products: d.products.filter((p) => p.id !== pid) }))
  const move = (pid: string, dir: -1 | 1) => update((d) => {
    const a = [...d.products]; const i = a.findIndex((p) => p.id === pid); const j = i + dir
    if (i < 0 || j < 0 || j >= a.length) return d
    ;[a[i], a[j]] = [a[j], a[i]]
    return { ...d, products: a }
  })

  const readFile = async (f?: File) => {
    if (!f) return
    setBusy('Файл уншиж байна…')
    try {
      const { readProductFile } = await import('@/lib/catalog/importer')
      const r = await readProductFile(f)
      if (r.missingName) onError('«Нэр» багана олдсонгүй. Эхний мөрөнд баганын нэрс (Нэр, Код, Ангилал, Үнэ, Тайлбар, Зураг) байх ёстой — жишээ файлыг татаж үзээрэй.')
      else if (!r.products.length) onError('Файлд бүтээгдэхүүн олдсонгүй')
      else setImp({ products: r.products, name: f.name })
    } catch (e) { onError((e as Error).message) } finally { setBusy(''); if (fileRef.current) fileRef.current.value = '' }
  }
  const applyImport = async (mode: 'append' | 'replace') => {
    if (!imp) return
    const list = (mode === 'replace' ? imp.products : [...products, ...imp.products]).slice(0, 1000)
    update((d) => ({ ...d, products: list }))
    setImp(null); setPage(0)
    // гадны холбоостой зургийг манай сервер рүү хуулах (PDF-д гарахын тулд)
    const ext = imp.products.filter((p) => p.image && !p.image.includes('/uploads/') && !p.image.includes('cloudinary'))
    if (ext.length) {
      let ok = 0, fail = 0
      for (let i = 0; i < ext.length; i++) {
        setBusy(`Зургуудыг хуулж байна ${i + 1}/${ext.length}…`)
        const u = await localizeImage(ext[i].image)
        if (u) { ok++; setP(ext[i].id, { image: u }) } else fail++
      }
      setBusy('')
      if (fail) onError(`${ok} зураг хуулагдлаа, ${fail} зургийг сайт нь зөвшөөрөөгүй тул татаж чадсангүй — тэдгээрийг «Зураг бөөнөөр оруулах»-аар нэмнэ үү (вэб дээр харагдах ч PDF/хэвлэлд гарахгүй байж болно).`)
    }
  }
  const bulkImages = async (files: FileList | null) => {
    if (!files?.length) return
    const bySku = new Map<string, string>(), byName = new Map<string, string>()
    products.forEach((p) => { if (p.sku) bySku.set(p.sku.trim().toLowerCase(), p.id); byName.set(p.name.trim().toLowerCase(), p.id) })
    let ok = 0
    const miss: string[] = []
    const arr = [...files]
    for (let i = 0; i < arr.length; i++) {
      const f = arr[i]
      const k = fileKey(f.name)
      const pid = bySku.get(k) || byName.get(k) || bySku.get(k.replace(/ /g, '-')) || bySku.get(k.replace(/ /g, '_'))
      if (!pid) { miss.push(f.name); continue }
      setBusy(`Зураг хуулж байна ${i + 1}/${arr.length}…`)
      try { setP(pid, { image: (await uploadCatalogImage(f)).url }); ok++ } catch { miss.push(f.name) }
    }
    setBusy('')
    if (imgsRef.current) imgsRef.current.value = ''
    if (miss.length) onError(`${ok} зураг тохирлоо. Тохирох бүтээгдэхүүн олдоогүй: ${miss.slice(0, 8).join(', ')}${miss.length > 8 ? ` … (+${miss.length - 8})` : ''}. Файлын нэр бүтээгдэхүүний код (SKU) эсвэл нэртэй яг ижил байх ёстой.`)
  }
  const [sheet, setSheet] = useState(data.settings.sheet_url)
  const [sheetMsg, setSheetMsg] = useState('')
  const syncSheet = async () => {
    setSheetMsg(''); setBusy('Google Sheet-ээс уншиж байна…')
    try {
      const { csv } = await catalogsApi.sheet(catalogId, sheet.trim())
      const { parseCsv, rowsToProducts, mergeProducts } = await import('@/lib/catalog/importer')
      const r = rowsToProducts(parseCsv(csv))
      if (r.missingName) throw new Error('Sheet-ийн эхний мөрөнд «Нэр» багана олдсонгүй')
      const m = mergeProducts(products, r.products)
      update((d) => ({ ...d, products: m.products, settings: { ...d.settings, sheet_url: sheet.trim() } }))
      setSheetMsg(`✓ ${m.updated} шинэчлэгдэж, ${m.added} нэмэгдлээ${m.untouched ? ` · Sheet-д байхгүй ${m.untouched} бараа хэвээр үлдсэн` : ''}`)
    } catch (e) { onError((e as Error).message) } finally { setBusy('') }
  }
  const downloadTemplate = async () => {
    const { templateXlsx } = await import('@/lib/catalog/importer')
    const a = document.createElement('a'); a.href = URL.createObjectURL(await templateXlsx()); a.download = 'katalog-zagvar.xlsx'; a.click()
  }

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button style={PRIMARY} onClick={add}>+ Нэмэх</button>
        <button style={BTN} onClick={() => fileRef.current?.click()}>Excel / CSV оруулах</button>
        <button style={BTN} onClick={() => imgsRef.current?.click()} title="Файлын нэр = бүтээгдэхүүний код эсвэл нэр">Зураг бөөнөөр</button>
        <button style={{ ...BTN, border: 0, color: ORANGE }} onClick={downloadTemplate}>Жишээ Excel татах</button>
        <input ref={fileRef} type="file" hidden accept=".xlsx,.csv,.txt" onChange={(e) => readFile(e.target.files?.[0])} />
        <input ref={imgsRef} type="file" hidden multiple accept="image/*" onChange={(e) => bulkImages(e.target.files)} />
      </div>
      <details open={!!data.settings.sheet_url} style={{ border: '1px solid #E5E7EB', borderRadius: 12, padding: '8px 12px' }}>
        <summary style={{ cursor: 'pointer', fontSize: 13.5, fontWeight: 700 }}>Google Sheet-тэй холбох</summary>
        <p style={{ fontSize: 12.5, color: '#6B7280', margin: '6px 0' }}>Үнэ, үлдэгдлээ Sheet дээрээ засаад «Шинэчлэх» дарахад каталог тэр даруй шинэчлэгдэнэ (кодоор нь таарна, зураг хэвээр үлдэнэ). Sheet-ийн Share → «Anyone with the link: Viewer» болгоно уу.</p>
        <div style={{ display: 'flex', gap: 6 }}>
          <input value={sheet} onChange={(e) => setSheet(e.target.value)} placeholder="https://docs.google.com/spreadsheets/d/…" style={INP} aria-label="Google Sheet холбоос" />
          <button style={PRIMARY} onClick={syncSheet} disabled={!!busy || !sheet.trim()}>Шинэчлэх</button>
        </div>
        {sheetMsg && <div style={{ fontSize: 12.5, color: '#15803D', marginTop: 6 }}>{sheetMsg}</div>}
      </details>
      {busy && <div style={{ fontSize: 13, color: '#1D4ED8', background: '#EFF6FF', padding: '8px 10px', borderRadius: 8 }}>{busy}</div>}
      {imp && (
        <div style={{ border: `1px solid ${ORANGE}`, borderRadius: 12, padding: 12, background: '#FFF7ED' }}>
          <div style={{ fontWeight: 700, fontSize: 14 }}>«{imp.name}» — {imp.products.length} бүтээгдэхүүн олдлоо</div>
          <div style={{ fontSize: 12.5, color: '#6B7280', margin: '4px 0 8px' }}>
            Эхнийх: {imp.products.slice(0, 3).map((p) => p.name).join(', ')}{imp.products.length > 3 ? '…' : ''}
            {products.length + imp.products.length > 1000 && ' · 1000-аас хэтэрсэн хэсэг орохгүй.'}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button style={PRIMARY} onClick={() => applyImport('append')}>Одоогийнх дээр нэмэх</button>
            {products.length > 0 && <button style={BTN} onClick={() => { if (confirm(`Одоо байгаа ${products.length} бүтээгдэхүүнийг устгаад солих уу?`)) applyImport('replace') }}>Бүгдийг солих</button>}
            <button style={{ ...BTN, border: 0 }} onClick={() => setImp(null)}>Болих</button>
          </div>
        </div>
      )}
      {products.length > 0 && <input value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} placeholder={`${products.length} бүтээгдэхүүнээс хайх…`} style={INP} aria-label="Бүтээгдэхүүн хайх" />}
      {products.length === 0 && !imp && (
        <div style={{ textAlign: 'center', padding: '28px 12px', color: '#6B7280', fontSize: 14, border: '1.5px dashed #E5E7EB', borderRadius: 12 }}>
          Бүтээгдэхүүнээ нэг нэгээр нь нэмэх, эсвэл Excel жагсаалтаа оруулаарай.<br />Зургуудаа код (SKU)-оор нь нэрлээд «Зураг бөөнөөр» товчоор нэг дор оруулна.
        </div>
      )}
      <datalist id="cat-cats">{cats.map((c) => <option key={c} value={c} />)}</datalist>
      <div style={{ display: 'grid', gap: 8 }}>
        {shown.map((p) => (
          <ProductRow key={p.id} p={p} open={open === p.id} onToggle={() => setOpen(open === p.id ? null : p.id)} set={(patch) => setP(p.id, patch)} del={() => del(p.id)} move={(d) => move(p.id, d)} onError={onError} currency={data.settings.currency} />
        ))}
      </div>
      {pages > 1 && (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'center', fontSize: 13 }}>
          <button style={BTN} disabled={page === 0} onClick={() => setPage(page - 1)}>‹</button>
          <span>{page + 1} / {pages}</span>
          <button style={BTN} disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>›</button>
        </div>
      )}
    </div>
  )
}

function ProductRow({ p, open, onToggle, set, del, move, onError, currency }: { p: CatalogProduct; open: boolean; onToggle: () => void; set: (x: Partial<CatalogProduct>) => void; del: () => void; move: (d: -1 | 1) => void; onError: (e: string) => void; currency: string }) {
  const [busy, setBusy] = useState(false)
  const ref = useRef<HTMLInputElement>(null)
  const pick = async (f?: File) => {
    if (!f) return
    setBusy(true)
    try { set({ image: (await uploadCatalogImage(f)).url }) } catch (e) { onError((e as Error).message) } finally { setBusy(false); if (ref.current) ref.current.value = '' }
  }
  const num = (v: string) => { const n = Number(v.replace(/[\s,₮]/g, '')); return v.trim() === '' || !Number.isFinite(n) ? null : n }
  return (
    <div style={{ border: '1px solid #E5E7EB', borderRadius: 12, background: '#fff' }}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', padding: 8 }}>
        <button type="button" onClick={() => ref.current?.click()} title="Зураг солих" aria-label="Зураг солих"
          onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]) }}
          style={{ width: 48, height: 48, flex: '0 0 48px', borderRadius: 8, border: '1px dashed #D1D5DB', background: p.image ? `#F4F5F7 url("${p.image}") center/contain no-repeat` : '#F9FAFB', cursor: 'pointer', fontSize: 10, color: '#9CA3AF' }}>
          {busy ? '…' : p.image ? '' : '+ зураг'}
        </button>
        <input ref={ref} type="file" hidden accept="image/*" onChange={(e) => pick(e.target.files?.[0])} />
        <button type="button" onClick={onToggle} style={{ flex: 1, minWidth: 0, textAlign: 'left', border: 0, background: 'none', cursor: 'pointer', padding: 0 }}>
          <div style={{ fontWeight: 600, fontSize: 14, color: '#111827', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name || '(нэргүй)'}</div>
          <div style={{ fontSize: 12, color: '#6B7280' }}>{[p.sku, p.category, fmtPrice(p.price, currency)].filter(Boolean).join(' · ') || 'Дэлгэрэнгүйг нээх'}</div>
        </button>
        <button type="button" style={{ ...BTN, padding: '4px 7px' }} onClick={() => move(-1)} aria-label="Дээш">↑</button>
        <button type="button" style={{ ...BTN, padding: '4px 7px' }} onClick={() => move(1)} aria-label="Доош">↓</button>
        <button type="button" style={{ ...BTN, padding: '4px 7px', color: '#B91C1C' }} onClick={() => { if (confirm(`«${p.name}» устгах уу?`)) del() }} aria-label="Устгах">✕</button>
      </div>
      {open && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, padding: '4px 10px 12px' }}>
          <label style={{ gridColumn: '1 / -1' }}><span style={LBL}>Нэр</span><input value={p.name} onChange={(e) => set({ name: e.target.value })} style={INP} /></label>
          <label><span style={LBL}>Код (SKU)</span><input value={p.sku} onChange={(e) => set({ sku: e.target.value })} style={INP} /></label>
          <label><span style={LBL}>Ангилал</span><input value={p.category} list="cat-cats" onChange={(e) => set({ category: e.target.value })} style={INP} placeholder="ж: Цай" /></label>
          <label><span style={LBL}>Үнэ ({currency})</span><input inputMode="decimal" defaultValue={p.price ?? ''} onBlur={(e) => set({ price: num(e.target.value) })} style={INP} /></label>
          <label><span style={LBL}>Хуучин үнэ (хямдрал)</span><input inputMode="decimal" defaultValue={p.old_price ?? ''} onBlur={(e) => set({ old_price: num(e.target.value) })} style={INP} /></label>
          <label><span style={LBL}>Нэгж</span><input value={p.unit} onChange={(e) => set({ unit: e.target.value })} style={INP} placeholder="ш, кг, м…" /></label>
          <label style={{ gridColumn: '1 / -1' }}><span style={LBL}>Тайлбар</span><textarea value={p.description} rows={3} onChange={(e) => set({ description: e.target.value })} style={{ ...INP, resize: 'vertical' }} /></label>
        </div>
      )}
    </div>
  )
}

/* ───────────── 3. Загвар ───────────── */
function DesignTab({ data, update }: { data: CatalogData; update: Upd }) {
  const s = data.settings
  const set = <K extends keyof CatalogData['settings']>(k: K, v: CatalogData['settings'][K]) => update((d) => ({ ...d, settings: { ...d.settings, [k]: v } }))
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <CoverPicker data={data} value={s.cover} onChange={(v) => set('cover', v)} />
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
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14 }}>
        <input type="checkbox" checked={s.show_prices} onChange={(e) => set('show_prices', e.target.checked)} /> Үнэ харуулах
      </label>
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

/** Нүүрний 5 загвар — хэрэглэгчийн өөрийн лого, зураг, өнгөөр жинхэнэ жижиг зураг */
function CoverPicker({ data, value, onChange }: { data: CatalogData; value: CatalogCover; onChange: (v: CatalogCover) => void }) {
  const [ready, setReady] = useState(false)
  useEffect(() => { loadCatalogFonts().catch(() => {}).finally(() => setReady(true)) }, [])
  const covers = useMemo(() => (ready ? COVER_STYLES.map((cv) => ({ cv, ...layoutCover({ ...data, settings: { ...data.settings, cover: cv } }, { measure: canvasMeasure }) })) : []), [ready, data])
  return (
    <div>
      <span style={LBL}>Нүүрний загвар</span>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8 }}>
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
      [0, 1, 2, 3, 4, 5].map((i) => [4, 8 + i * 6.5, 32, 5])
  return (
    <svg width="40" height="54" viewBox="0 0 40 54" style={{ flex: '0 0 40px', background: '#fff', border: '1px solid #E5E7EB', borderRadius: 4 }} aria-hidden>
      <rect x="0" y="0" width="40" height="3" fill={color} />
      {cells.map(([x, y, w, h], i) => <rect key={i} x={x} y={y} width={w} height={h} rx="1.2" fill={i % 2 ? '#E5E7EB' : '#D1D5DB'} />)}
    </svg>
  )
}

/* ───────────── 4. Нийтлэх / хэвлүүлэх ───────────── */
function PublishTab({ rec, setRec, data, onError, flush }: { rec: CatalogRecord; setRec: (r: CatalogRecord) => void; data: CatalogData; onError: (e: string) => void; flush: () => Promise<string> }) {
  const [slug, setSlug] = useState(rec.slug)
  const [busy, setBusy] = useState('')
  const [qty, setQty] = useState(100)
  const [done, setDone] = useState(false)
  const [pages, setPages] = useState<number | null>(null)
  const { addToCart } = useStore()
  const url = publicUrl(rec.slug)
  const pub = rec.status === 'published'

  // Хэвлэлийн хуудасны тоо (4-ийн үржвэр)
  useEffect(() => {
    let on = true
    Promise.all([import('@/lib/catalog/layout'), import('@/lib/catalog/fonts')]).then(async ([L, F]) => {
      await F.loadCatalogFonts().catch(() => {})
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
  const est = pages ? printEstimate(pages, data.settings.size, qty) : null
  const order = async () => {
    if (!pages) return
    setBusy('Хэвлэлийн PDF бэлтгэж байна…')
    try {
      const slugNow = await flush()
      const { buildCatalogPdf } = await import('@/lib/catalog/pdf')
      const { blob, pages: n } = await buildCatalogPdf(data, { print: true, url: publicUrl(slugNow), onProgress: (d, t) => setBusy(`PDF ${d}/${t} хуудас…`) })
      setBusy('PDF-ийг илгээж байна…')
      const f = await uploadPrintFile(new File([blob], `katalog-${slugNow}-${data.settings.size}-${n}n.pdf`, { type: 'application/pdf' }), (p) => setBusy(`PDF илгээж байна ${p}%`))
      const c = catalogPrintCartItem({ title: data.title || data.brand.name || 'Каталог', pages: n, size: data.settings.size, qty, pdf: f, publicUrl: pub ? publicUrl(slugNow) : '', catalogId: rec.id })
      if (!c) throw new Error('Каталогийн хэвлэлийн үнэ олдсонгүй')
      addToCart(c.item, c.qty)
      notifyCartAdded(c.added)
      setDone(true)
    } catch (e) { onError((e as Error).message) } finally { setBusy('') }
  }

  return (
    <div style={{ display: 'grid', gap: 18 }}>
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

      <section style={{ border: `1px solid ${ORANGE}33`, background: '#FFF7ED', borderRadius: 14, padding: 14 }}>
        <h3 style={{ fontSize: 15, margin: '0 0 4px' }}>BizPrint-ээр хэвлүүлэх</h3>
        <p style={{ fontSize: 13, color: '#4B5563', margin: '0 0 10px' }}>Бүрэн өнгөт, дотор 105 гр, хавтас 157 гр цаас. PDF автоматаар захиалгад хавсарна.</p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, alignItems: 'end' }}>
          <label><span style={LBL}>Тоо ширхэг (≥{PRINT_MIN_QTY})</span><input type="number" min={PRINT_MIN_QTY} step={10} value={qty} onChange={(e) => setQty(Math.max(1, +e.target.value || 0))} style={INP} /></label>
          <div style={{ fontSize: 13, color: '#374151' }}>{data.settings.size} · {pages ?? '…'} нүүр{est ? ` · ${est.binding}` : ''}</div>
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
