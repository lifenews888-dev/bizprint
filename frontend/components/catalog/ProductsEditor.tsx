'use client'
/**
 * Бүтээгдэхүүний жагсаалт засах — каталогийн эзэн ба оролцогч (нууц холбоосоор) хоёулаа ашиглана.
 * Нэмэх, Excel/CSV оруулах, зургийг кодоор нь бөөнөөр тааруулах (хувилбаруудыг бүлэглэж, таараагүйгээс шинэ бараа үүсгэх).
 */
import { useMemo, useRef, useState } from 'react'
import { ATTR_FIELDS, BADGE_LABEL, HHUEG_GROUPS, SERVICE_FIELDS, type CatalogBadge, type CatalogGroup, type CatalogProduct } from '@/lib/catalog/types'
import { fmtPrice } from '@/lib/catalog/layout'
import { localizeImage } from '@/lib/catalog/images'

const FONT = "'DM Sans','Segoe UI',system-ui,sans-serif"
const ORANGE = '#D9531F'
const INP: React.CSSProperties = { width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid #E5E7EB', fontSize: 14, background: '#fff', color: '#111827', fontFamily: FONT, boxSizing: 'border-box' }
const LBL: React.CSSProperties = { fontSize: 12.5, fontWeight: 600, color: '#4B5563', display: 'block', marginBottom: 4 }
const BTN: React.CSSProperties = { border: '1px solid #E5E7EB', background: '#fff', color: '#111827', borderRadius: 10, padding: '8px 12px', fontSize: 13, fontWeight: 600, cursor: 'pointer' }
const PRIMARY: React.CSSProperties = { ...BTN, background: ORANGE, border: `1px solid ${ORANGE}`, color: '#fff' }
const PAGE = 40

export type ProductsEditorProps = {
  products: CatalogProduct[]
  setProducts: (fn: (list: CatalogProduct[]) => CatalogProduct[]) => void
  upload: (f: File) => Promise<string>
  onError: (e: string) => void
  currency: string
  max: number
  /** Ангилал талбар харуулах (оролцогчид ангилал нь өөрийн нэр болдог тул нуух) */
  showCategory?: boolean
  /** Дээд хэсэгт нэмэлт зүйл (Google Sheet гэх мэт) */
  extra?: React.ReactNode
  /** Гадны зургийг манай сервер рүү хуулах (эзэнд л) */
  localize?: boolean
  readOnly?: boolean
  /** Салбарууд — бараа бүр салбар сонгоно (код автоматаар 01-001) */
  groups?: CatalogGroup[]
  /** Стандарт дэлгэрэнгүй маягт */
  detailed?: boolean
  /** Аймаг/дүүргийн горим: бараа бүрт үйлдвэрлэгч, сум/хороо, утас, салбар */
  byRegion?: boolean
  /** Олгосон кодууд: код бүрт яг нэг бараа (нэмэх, устгах боломжгүй — хүсэлтээр) */
  slots?: string[]
  /** Стандарт шалгалт: бараа бүрийн дутуу зүйлс */
  issues?: (p: CatalogProduct) => string[]
}

export default function ProductsEditor({ products, setProducts, upload, onError, currency, max, showCategory = true, extra, localize = true, readOnly, groups = [], detailed = false, byRegion = false, slots, issues }: ProductsEditorProps) {
  const slotMode = !!slots?.length
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const [open, setOpen] = useState<string | null>(null)
  const [imp, setImp] = useState<{ products: CatalogProduct[]; name: string } | null>(null)
  const [orphans, setOrphans] = useState<{ label: string; files: File[] }[] | null>(null)
  const [busy, setBusy] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const imgsRef = useRef<HTMLInputElement>(null)
  const cats = useMemo(() => [...new Set(products.map((p) => p.category).filter(Boolean))], [products])
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase()
    return s ? products.filter((p) => [p.name, p.sku, p.category].some((v) => v.toLowerCase().includes(s))) : products
  }, [products, q])
  const shown = filtered.slice(page * PAGE, page * PAGE + PAGE)
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE))
  const newId = () => `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

  const setP = (pid: string, patch: Partial<CatalogProduct>) => setProducts((l) => l.map((p) => (p.id === pid ? { ...p, ...patch } : p)))
  const add = () => {
    if (products.length >= max) return onError(`${max} хүртэл бүтээгдэхүүн оруулна`)
    const p: CatalogProduct = { id: newId(), sku: '', name: 'Шинэ бүтээгдэхүүн', price: null, old_price: null, unit: '', category: cats[cats.length - 1] || '', description: '', image: '', group: products[products.length - 1]?.group || '' }
    setProducts((l) => [...l, p])
    setOpen(p.id); setQ(''); setPage(Math.floor(products.length / PAGE))
  }
  const del = (pid: string) => setProducts((l) => l.filter((p) => p.id !== pid))
  const move = (pid: string, dir: -1 | 1) => setProducts((l) => {
    const a = [...l]; const i = a.findIndex((p) => p.id === pid); const j = i + dir
    if (i < 0 || j < 0 || j >= a.length) return l
    ;[a[i], a[j]] = [a[j], a[i]]
    return a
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
    if (slotMode) {
      // Код бүрт: Excel-ийн «Код/Дугаар» нь яг код (03-001) эсвэл дараалал (1, 2 …)
      const byCode = new Map<string, CatalogProduct>()
      for (const p of imp.products) {
        const k = slots!.includes(p.sku.trim()) ? p.sku.trim() : /^\d{1,3}$/.test(p.sku.trim()) ? slots![Number(p.sku) - 1] : ''
        if (k && !byCode.has(k)) byCode.set(k, p)
      }
      const miss = imp.products.length - byCode.size
      setProducts((l) => l.map((o) => {
        const n = byCode.get(o.sku)
        if (!n) return o
        const sector = n.group && !n.attrs?.sector ? HHUEG_GROUPS.find((g) => g.code === n.group!.padStart(2, '0') || n.group!.toLowerCase().includes(g.name.toLowerCase()))?.name || n.group : n.attrs?.sector
        return { ...o, ...n, id: o.id, sku: o.sku, group: '', image: n.image || o.image, images: n.images?.length ? n.images : o.images, attrs: { ...(o.attrs || {}), ...(n.attrs || {}), ...(sector ? { sector } : {}) } }
      }))
      setImp(null)
      if (miss) onError(`${miss} мөр таны кодтой таарсангүй — «Код» баганад өөрийн код (${slots![0]}…) эсвэл 1, 2, 3 гэж бичнэ үү`)
      return
    }
    if (byRegion) imp.products = imp.products.map((p) => {
      const v = (p.group || '').trim().toLowerCase()
      const sector = v && !p.attrs?.sector ? HHUEG_GROUPS.find((g) => g.code === v.padStart(2, '0') || v.includes(g.name.toLowerCase()) || g.name.toLowerCase().startsWith(v))?.name || p.group : p.attrs?.sector
      return { ...p, group: '', attrs: { ...(p.attrs || {}), ...(sector ? { sector } : {}) } }
    })
    else if (groups.length) {
      const { resolveGroup } = await import('@/lib/catalog/importer')
      imp.products = imp.products.map((p) => ({ ...p, group: resolveGroup(p.group, groups) }))
    }
    setProducts((l) => (mode === 'replace' ? imp.products : [...l, ...imp.products]).slice(0, max))
    const incoming = imp.products
    setImp(null); setPage(0)
    if (!localize) return
    const ext = incoming.filter((p) => p.image && !p.image.includes('/uploads/') && !p.image.includes('cloudinary'))
    if (ext.length) {
      let ok = 0, fail = 0
      for (let i = 0; i < ext.length; i++) {
        setBusy(`Зургуудыг хуулж байна ${i + 1}/${ext.length}…`)
        const u = await localizeImage(ext[i].image)
        if (u) { ok++; setP(ext[i].id, { image: u }) } else fail++
      }
      setBusy('')
      if (fail) onError(`${ok} зураг хуулагдлаа, ${fail} зургийг сайт нь зөвшөөрөөгүй тул татаж чадсангүй — тэдгээрийг «Зураг бөөнөөр»-өөр нэмнэ үү.`)
    }
  }
  const bulkImages = async (files: FileList | null) => {
    if (!files?.length) return
    const { matchImages } = await import('@/lib/catalog/importer')
    const { matched, orphans: orph } = matchImages([...files], products)
    let ok = 0
    const failed: string[] = []
    let why = ''
    // Нүүр зураг солигдоно; бусад хувилбар (v2, v3…) цомогт нэмэгдэнэ
    const extras = new Map<string, string[]>()
    for (let i = 0; i < matched.length; i++) {
      setBusy(`Зураг хуулж байна ${i + 1}/${matched.length}…`)
      try {
        const url = await upload(matched[i].file)
        if (matched[i].primary) setP(matched[i].id, { image: url })
        else extras.set(matched[i].id, [...(extras.get(matched[i].id) || []), url])
        ok++
      } catch (e) { failed.push(matched[i].file.name); why = why || (e as Error).message }
    }
    if (extras.size) setProducts((l) => l.map((p) => (extras.has(p.id) ? { ...p, images: extras.get(p.id)!.slice(0, 8) } : p)))
    setBusy('')
    if (imgsRef.current) imgsRef.current.value = ''
    if (failed.length) onError(failed.length === 1 && why ? why : `${failed.length} зураг хуулагдсангүй: ${failed.slice(0, 5).join(', ')}${why ? ` — ${why}` : ''}`)
    if (slotMode) { if (orph.length) onError(`${orph.reduce((a, o) => a + o.files.length, 0)} зураг кодтой таарсангүй: ${orph.slice(0, 4).map((o) => o.label).join(', ')}. Файлын нэр нь код байх ёстой — ж: ${slots![0]}_1.jpg, ${slots![0]}_2.jpg`) }
    else setOrphans(orph.length ? orph : null)
    if (ok && !orph.length) setOpen(null)
  }
  /** Таараагүй зургуудаас шинэ бараа: бүлэг бүр (p01_v1, p01_v2 …) нэг бараа */
  const createFromImages = async () => {
    if (!orphans) return
    const room = Math.max(0, max - products.length)
    const list = orphans.slice(0, room)
    const made: CatalogProduct[] = []
    for (let i = 0; i < list.length; i++) {
      setBusy(`Бараа үүсгэж байна ${i + 1}/${list.length}…`)
      try {
        const urls: string[] = []
        for (const f of list[i].files.slice(0, 9)) urls.push(await upload(f))
        made.push({ id: newId() + i, sku: list[i].label, name: list[i].label, price: null, old_price: null, unit: '', category: '', description: '', image: urls[0], images: urls.slice(1) })
      } catch { /* алгасна */ }
    }
    setBusy('')
    setProducts((l) => [...l, ...made])
    setOrphans(null)
    if (orphans.length > room) onError(`${max}-аас хэтэрсэн тул ${orphans.length - room} бараа үүссэнгүй`)
  }
  /** Өмнө оруулсан зургуудыг дахин боловсруулж (ирмэгийн хоосон зайг тайрч) жигдлэнэ */
  const normalizeAll = async () => {
    const list = products.filter((p) => p.image)
    if (!list.length || !confirm(`${list.length} зургийн ирмэгийн хоосон зайг тайрч, бүх барааг ижил томруулгатай болгох уу? (Фото дэвсгэртэй зураг өөрчлөгдөхгүй)`)) return
    let ok = 0
    for (let i = 0; i < list.length; i++) {
      setBusy(`Зураг жигдэлж байна ${i + 1}/${list.length}…`)
      try {
        const r = await fetch(list[i].image, { mode: 'cors' })
        const b = await r.blob()
        if (!r.ok || !b.type.startsWith('image/')) continue
        const name = (list[i].sku || list[i].name || 'zurag').replace(/[\\/:*?"<>|]+/g, '-') + (b.type === 'image/png' ? '.png' : '.jpg')
        setP(list[i].id, { image: await upload(new File([b], name, { type: b.type })) }); ok++
      } catch { /* алгасна */ }
    }
    setBusy('')
    if (ok < list.length) onError(`${ok}/${list.length} зураг жигдлэгдлээ — үлдсэнийг татаж чадсангүй`)
  }
  const downloadTemplate = async () => {
    const { templateXlsx } = await import('@/lib/catalog/importer')
    const a = document.createElement('a'); a.href = URL.createObjectURL(await templateXlsx({ groups, detailed, byRegion, sectors: HHUEG_GROUPS })); a.download = 'katalog-standart.xlsx'; a.click()
  }

  return (
    <div style={{ display: 'grid', gap: 12, fontFamily: FONT, color: '#111827' }}>
      {!readOnly && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {!slotMode && <button style={PRIMARY} onClick={add}>+ Нэмэх</button>}
          <button style={BTN} onClick={() => fileRef.current?.click()}>Excel / CSV оруулах</button>
          <button style={BTN} onClick={() => imgsRef.current?.click()} title="Файлын нэр = бүтээгдэхүүний код эсвэл нэр">Зураг бөөнөөр</button>
          {products.some((p) => p.image) && <button style={BTN} onClick={normalizeAll} disabled={!!busy} title="Ирмэгийн хоосон зайг тайрч бүх барааг ижил томруулгатай болгоно">Зургийг жигдлэх</button>}
          <button style={{ ...BTN, border: 0, color: ORANGE }} onClick={downloadTemplate}>Стандарт Excel татах</button>
          <input ref={fileRef} type="file" hidden accept=".xlsx,.csv,.txt" onChange={(e) => readFile(e.target.files?.[0])} />
          <input ref={imgsRef} type="file" hidden multiple accept="image/*" onChange={(e) => bulkImages(e.target.files)} />
        </div>
      )}
      {extra}
      {busy && <div style={{ fontSize: 13, color: '#1D4ED8', background: '#EFF6FF', padding: '8px 10px', borderRadius: 8 }}>{busy}</div>}
      {orphans && (
        <div style={{ border: `1px solid ${ORANGE}`, borderRadius: 12, padding: 12, background: '#FFF7ED' }}>
          <div style={{ fontWeight: 700, fontSize: 14 }}>{orphans.reduce((s, o) => s + o.files.length, 0)} зураг ямар ч бараатай таарсангүй</div>
          <div style={{ fontSize: 12.5, color: '#6B7280', margin: '4px 0 8px' }}>
            Нэр нь ижил, зөвхөн хувилбараараа ялгаатай зургуудыг (p01_v1, p01_v2…) нэг бараа гэж үзээд <b>{orphans.length} бараа</b> үүсгэж болно: {orphans.slice(0, 6).map((o) => o.label).join(', ')}{orphans.length > 6 ? '…' : ''}.
            Дараа нь нэр, үнийг засна — эсвэл эхлээд Excel жагсаалтаа оруулаад зургаа дахин оруулбал кодоор нь таарна.
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button style={PRIMARY} onClick={createFromImages} disabled={!!busy}>Зургаас {orphans.length} бараа үүсгэх</button>
            <button style={{ ...BTN, border: 0 }} onClick={() => setOrphans(null)}>Болих</button>
          </div>
        </div>
      )}
      {imp && (
        <div style={{ border: `1px solid ${ORANGE}`, borderRadius: 12, padding: 12, background: '#FFF7ED' }}>
          <div style={{ fontWeight: 700, fontSize: 14 }}>«{imp.name}» — {imp.products.length} бүтээгдэхүүн олдлоо</div>
          <div style={{ fontSize: 12.5, color: '#6B7280', margin: '4px 0 8px' }}>
            Эхнийх: {imp.products.slice(0, 3).map((p) => p.name).join(', ')}{imp.products.length > 3 ? '…' : ''}
            {products.length + imp.products.length > max && ` · ${max}-аас хэтэрсэн хэсэг орохгүй.`}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button style={PRIMARY} onClick={() => applyImport('append')}>Одоогийнх дээр нэмэх</button>
            {products.length > 0 && <button style={BTN} onClick={() => { if (confirm(`Одоо байгаа ${products.length} бүтээгдэхүүнийг устгаад солих уу?`)) applyImport('replace') }}>Бүгдийг солих</button>}
            <button style={{ ...BTN, border: 0 }} onClick={() => setImp(null)}>Болих</button>
          </div>
        </div>
      )}
      {products.length > 0 && <input value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} placeholder={`${products.length} бүтээгдэхүүнээс хайх…`} style={INP} aria-label="Бүтээгдэхүүн хайх" />}
      {products.length === 0 && !imp && !orphans && (
        <div style={{ textAlign: 'center', padding: '28px 12px', color: '#6B7280', fontSize: 14, border: '1.5px dashed #E5E7EB', borderRadius: 12 }}>
          Бүтээгдэхүүнээ нэг нэгээр нь нэмэх, эсвэл стандарт Excel жагсаалтаа оруулаарай.<br />Зургуудаа код (SKU)-оор нь нэрлээд «Зураг бөөнөөр» товчоор нэг дор оруулна. Жагсаалтгүй бол зургуудаас шууд бараа үүсгэнэ.
        </div>
      )}
      <datalist id="cat-cats">{cats.map((c) => <option key={c} value={c} />)}</datalist>
      <div style={{ display: 'grid', gap: 8 }}>
        {shown.map((p) => (
          <ProductRow key={p.id} p={p} open={open === p.id} onToggle={() => setOpen(open === p.id ? null : p.id)} set={(patch) => setP(p.id, patch)} del={() => del(p.id)} move={(d) => move(p.id, d)}
            onError={onError} currency={currency} upload={upload} showCategory={showCategory} readOnly={readOnly} groups={groups} detailed={detailed} byRegion={byRegion} slot={slotMode} issues={issues?.(p)} />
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

function ProductRow({ p, open, onToggle, set, del, move, onError, currency, upload, showCategory, readOnly, groups, detailed, byRegion, slot, issues }: {
  p: CatalogProduct; open: boolean; onToggle: () => void; set: (x: Partial<CatalogProduct>) => void; del: () => void; move: (d: -1 | 1) => void
  onError: (e: string) => void; currency: string; upload: (f: File) => Promise<string>; showCategory: boolean; readOnly?: boolean
  groups: CatalogGroup[]; detailed: boolean; byRegion: boolean; slot?: boolean; issues?: string[]
}) {
  const noGroup = (groups.length > 0 && !groups.some((g) => g.code === p.group)) || (byRegion && !p.attrs?.maker?.trim())
  const setAttr = (k: string, v: string) => set({ attrs: { ...(p.attrs || {}), [k]: v } })
  const [busy, setBusy] = useState(false)
  const ref = useRef<HTMLInputElement>(null)
  const moreRef = useRef<HTMLInputElement>(null)
  const addMore = async (files: FileList | null) => {
    if (!files?.length || readOnly) return
    setBusy(true)
    try {
      const urls: string[] = []
      for (const f of [...files].slice(0, 8 - (p.images || []).length)) urls.push(await upload(f))
      set({ images: [...(p.images || []), ...urls].slice(0, 8) })
    } catch (e) { onError((e as Error).message) } finally { setBusy(false); if (moreRef.current) moreRef.current.value = '' }
  }
  const pick = async (f?: File) => {
    if (!f || readOnly) return
    setBusy(true)
    try { set({ image: await upload(f) }) } catch (e) { onError((e as Error).message) } finally { setBusy(false); if (ref.current) ref.current.value = '' }
  }
  const num = (v: string) => { const n = Number(v.replace(/[\s,₮]/g, '')); return v.trim() === '' || !Number.isFinite(n) ? null : n }
  return (
    <div style={{ border: `1px solid ${(issues ? issues.length === 0 : p.image && !noGroup) ? '#E5E7EB' : '#FDE68A'}`, borderRadius: 12, background: '#fff' }}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', padding: 8 }}>
        <button type="button" onClick={() => ref.current?.click()} title="Зураг солих" aria-label="Зураг солих"
          onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]) }}
          style={{ width: 48, height: 48, flex: '0 0 48px', borderRadius: 8, border: '1px dashed #D1D5DB', background: p.image ? `#F4F5F7 url("${p.image}") center/contain no-repeat` : '#F9FAFB', cursor: 'pointer', fontSize: 10, color: '#9CA3AF' }}>
          {busy ? '…' : p.image ? '' : '+ зураг'}
        </button>
        <input ref={ref} type="file" hidden accept="image/*" onChange={(e) => pick(e.target.files?.[0])} />
        <button type="button" onClick={onToggle} style={{ flex: 1, minWidth: 0, textAlign: 'left', border: 0, background: 'none', cursor: 'pointer', padding: 0 }}>
          <div style={{ fontWeight: 600, fontSize: 14, color: '#111827', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{slot && <span style={{ color: '#1D4ED8', fontWeight: 800, marginRight: 6 }}>{p.sku}</span>}{p.kind === 'service' && <span style={{ fontSize: 10.5, fontWeight: 800, color: '#7C3AED', background: '#F3E8FF', borderRadius: 99, padding: '1px 6px', marginRight: 6 }}>ҮЙЛЧИЛГЭЭ</span>}{p.name || (slot ? 'бөглөөгүй' : '(нэргүй)')}</div>
          {issues && <div style={{ fontSize: 11.5, fontWeight: 600, color: issues.length ? '#B45309' : '#15803D' }}>{issues.length ? `Дутуу: ${issues.join(', ')}` : '✓ Бүрэн'}</div>}
          <div style={{ fontSize: 12, color: '#6B7280' }}>{[byRegion ? (p.attrs?.maker?.trim() ? p.attrs.maker : '⚠ үйлдвэрлэгч бичээгүй') : noGroup ? '⚠ салбар сонгоогүй' : groups.length ? `Салбар ${p.group}` : '', p.sku, showCategory && !groups.length ? p.category : '', fmtPrice(p.price, currency), p.images?.length ? `+${p.images.length} зураг` : '', p.badge ? BADGE_LABEL[p.badge as Exclude<CatalogBadge, ''>] : ''].filter(Boolean).join(' · ') || 'Дэлгэрэнгүйг нээх'}</div>
        </button>
        {!readOnly && !slot && <>
          <button type="button" style={{ ...BTN, padding: '4px 7px' }} onClick={() => move(-1)} aria-label="Дээш">↑</button>
          <button type="button" style={{ ...BTN, padding: '4px 7px' }} onClick={() => move(1)} aria-label="Доош">↓</button>
          <button type="button" style={{ ...BTN, padding: '4px 7px', color: '#B91C1C' }} onClick={() => { if (confirm(`«${p.name}» устгах уу?`)) del() }} aria-label="Устгах">✕</button>
        </>}
      </div>
      {open && (
        <fieldset disabled={readOnly} style={{ border: 0, margin: 0, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, padding: '4px 10px 12px' }}>
          <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 6 }} role="radiogroup" aria-label="Төрөл">
            {([['product', '📦 Бараа'], ['service', '🛠 Үйлчилгээ']] as const).map(([k, l]) => (
              <button key={k} type="button" role="radio" aria-checked={(p.kind || 'product') === k}
                onClick={() => set(k === 'service' ? { kind: 'service', attrs: { ...(p.attrs || {}), sector: p.attrs?.sector || (byRegion ? 'Үйлчилгээ' : p.attrs?.sector || '') } } : { kind: 'product' })}
                style={{ ...BTN, flex: 1, ...((p.kind || 'product') === k ? { background: '#111827', color: '#fff', borderColor: '#111827' } : {}) }}>{l}</button>
            ))}
          </div>
          <label style={{ gridColumn: '1 / -1' }}><span style={LBL}>{p.kind === 'service' ? 'Үйлчилгээний нэр' : 'Нэр'}</span><input value={p.name} onChange={(e) => set({ name: e.target.value })} style={INP} placeholder={p.kind === 'service' ? 'ж: Хувцасны оёдол, засвар' : ''} /></label>
          {byRegion && <>
            <label style={{ gridColumn: '1 / -1' }}><span style={LBL}>Үйлдвэрлэгч — овог нэр / брэнд *</span>
              <input value={p.attrs?.maker || ''} onChange={(e) => setAttr('maker', e.target.value)} style={{ ...INP, borderColor: p.attrs?.maker?.trim() ? '#E5E7EB' : '#F59E0B' }} placeholder="ж: Б.Сараа / «Сараа арьс»" maxLength={160} /></label>
            <label><span style={LBL}>Сум / хороо</span><input value={p.attrs?.region || ''} onChange={(e) => setAttr('region', e.target.value)} style={INP} placeholder="ж: Эрдэнэбулган сум" /></label>
            <label><span style={LBL}>Үйлдвэрлэгчийн утас</span><input value={p.attrs?.phone || ''} inputMode="tel" onChange={(e) => setAttr('phone', e.target.value)} style={INP} /></label>
            <label style={{ gridColumn: '1 / -1' }}><span style={LBL}>Салбар</span>
              <select value={p.attrs?.sector || ''} onChange={(e) => setAttr('sector', e.target.value)} style={INP}>
                <option value="">— Сонгох —</option>
                {HHUEG_GROUPS.map((g) => <option key={g.code} value={g.name}>{g.name}</option>)}
              </select>
            </label>
          </>}
          {groups.length > 0 && (
            <label style={{ gridColumn: '1 / -1' }}><span style={LBL}>Салбар *</span>
              <select value={p.group || ''} onChange={(e) => set({ group: e.target.value })} style={{ ...INP, borderColor: noGroup ? '#F59E0B' : '#E5E7EB' }}>
                <option value="">— Сонгох —</option>
                {groups.map((g) => <option key={g.code} value={g.code}>{g.code}. {g.name}</option>)}
              </select>
            </label>
          )}
          <label><span style={LBL}>{slot ? 'Код (олгосон — зургийн нэр: ' + p.sku + '_1.jpg)' : groups.length || byRegion ? 'Дугаар (зургийн нэр: 1_1.jpg)' : 'Код (SKU)'}</span><input value={p.sku} readOnly={slot} onChange={(e) => set({ sku: e.target.value })} style={{ ...INP, ...(slot ? { background: '#F3F4F6', fontWeight: 700 } : {}) }} /></label>
          {showCategory
            ? <label><span style={LBL}>Ангилал</span><input value={p.category} list="cat-cats" onChange={(e) => set({ category: e.target.value })} style={INP} placeholder="ж: Цай" /></label>
            : <label><span style={LBL}>Нэгж</span><input value={p.unit} onChange={(e) => set({ unit: e.target.value })} style={INP} placeholder="ш, кг, м…" /></label>}
          <label><span style={LBL}>{p.kind === 'service' ? `Үнэ (${currency}) — «-аас» эхлэх үнэ` : `Үнэ (${currency})`}</span><input inputMode="decimal" defaultValue={p.price ?? ''} onBlur={(e) => set({ price: num(e.target.value) })} style={INP} /></label>
          <label><span style={LBL}>Хуучин үнэ (хямдрал)</span><input inputMode="decimal" defaultValue={p.old_price ?? ''} onBlur={(e) => set({ old_price: num(e.target.value) })} style={INP} /></label>
          {showCategory && <label><span style={LBL}>Нэгж</span><input value={p.unit} onChange={(e) => set({ unit: e.target.value })} style={INP} placeholder="ш, кг, м…" /></label>}
          <label><span style={LBL}>Шошго</span>
            <select value={p.badge || ''} onChange={(e) => set({ badge: e.target.value as CatalogBadge })} style={INP}>
              <option value="">— Байхгүй{p.old_price && p.price != null && p.old_price > p.price ? ' (хямдрал автоматаар)' : ''}</option>
              {(Object.keys(BADGE_LABEL) as Exclude<CatalogBadge, ''>[]).map((b) => <option key={b} value={b}>{BADGE_LABEL[b]}</option>)}
            </select>
          </label>
          <label style={{ gridColumn: '1 / -1' }}><span style={LBL}>{detailed ? `Товч тайлбар — онцлог, давуу тал (150–300 тэмдэгт) · ${p.description.length}` : 'Тайлбар'}</span><textarea value={p.description} rows={3} maxLength={detailed ? 400 : 800} onChange={(e) => set({ description: e.target.value })} style={{ ...INP, resize: 'vertical' }} /></label>
          {detailed && p.kind === 'service' && SERVICE_FIELDS.map((f) => (
            <label key={f.k} style={f.k === 'includes' || f.k === 'experience' ? { gridColumn: '1 / -1' } : undefined}><span style={LBL}>{f.label}</span>
              <input value={p.attrs?.[f.k] || ''} placeholder={f.ph} maxLength={300} onChange={(e) => setAttr(f.k, e.target.value)} style={INP} /></label>
          ))}
          {detailed && p.kind === 'service' && <label style={{ gridColumn: '1 / -1' }}><span style={LBL}>Гэрчилгээ, тусгай зөвшөөрөл</span><input value={p.attrs?.certs || ''} maxLength={300} onChange={(e) => setAttr('certs', e.target.value)} style={INP} /></label>}
          {detailed && p.kind !== 'service' && ATTR_FIELDS.map((f) => (
            <label key={f.k} style={f.k === 'certs' || f.k === 'ingredients' ? { gridColumn: '1 / -1' } : undefined}><span style={LBL}>{f.label}</span>
              <input value={p.attrs?.[f.k] || ''} placeholder={f.ph} maxLength={300} onChange={(e) => setAttr(f.k, e.target.value)} style={INP} /></label>
          ))}
          <div style={{ gridColumn: '1 / -1' }}>
            <span style={LBL}>{p.kind === 'service' ? 'Нэмэлт зураг (гүйцэтгэсэн ажил, өмнө/дараа, ажлын байр) — вэб каталогт цомог болно' : 'Нэмэлт зураг (хувилбар, өөр өнцөг) — вэб каталогт цомог болно'}</span>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {(p.images || []).map((u, i) => (
                <span key={u + i} style={{ position: 'relative', width: 52, height: 52, borderRadius: 8, border: '1px solid #E5E7EB', background: `#fff url("${u}") center/contain no-repeat` }}>
                  {!readOnly && <button type="button" aria-label="Зураг хасах" onClick={() => set({ images: (p.images || []).filter((_, j) => j !== i) })}
                    style={{ position: 'absolute', top: -6, right: -6, width: 18, height: 18, borderRadius: 999, border: 0, background: '#B91C1C', color: '#fff', fontSize: 11, cursor: 'pointer', lineHeight: '18px', padding: 0 }}>×</button>}
                </span>
              ))}
              {!readOnly && (p.images || []).length < 8 && (
                <button type="button" onClick={() => moreRef.current?.click()} style={{ width: 52, height: 52, borderRadius: 8, border: '1px dashed #D1D5DB', background: '#F9FAFB', color: '#6B7280', cursor: 'pointer', fontSize: 18 }}>+</button>
              )}
              <input ref={moreRef} type="file" hidden multiple accept="image/*" onChange={(e) => addMore(e.target.files)} />
            </div>
          </div>
        </fieldset>
      )}
    </div>
  )
}
