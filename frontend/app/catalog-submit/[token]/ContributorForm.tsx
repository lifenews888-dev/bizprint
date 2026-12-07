'use client'
/**
 * Оролцогчийн маягт (нэвтрэхгүй, нууц холбоосоор): каталогийн эзний баталсан загварын дагуу
 * өөрийн мэдээлэл, бараа, зургаа оруулаад илгээнэ. Яг хэвлэгдэх хэлбэрээр урьдчилж харна.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import CatalogViewer from '@/components/catalog/CatalogViewer'
import ProductsEditor from '@/components/catalog/ProductsEditor'
import { contribVision } from '@/lib/catalog/vision'
import EntriesEditor from '@/components/catalog/EntriesEditor'
import { BOOK_TYPES, isBook } from '@/lib/catalog/book'
import ContributorGuide from '@/components/catalog/ContributorGuide'
import { catalogsApi, type ContribData, type ContribView } from '@/lib/catalog/api'
import type { CodeRequest } from '@/lib/catalog/types'
import { uploadContribImage } from '@/lib/catalog/images'
import { contribGroup, normalizeCatalog, productIssues, wordCount, REGIONS, type CatalogProduct, type ContributorProfile } from '@/lib/catalog/types'

const FONT = "'DM Sans','Segoe UI',system-ui,sans-serif"
const INP: React.CSSProperties = { width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid #E5E7EB', fontSize: 14, background: '#fff', color: '#111827', boxSizing: 'border-box', fontFamily: FONT }
const LBL: React.CSSProperties = { fontSize: 12.5, fontWeight: 600, color: '#4B5563', display: 'block', marginBottom: 4 }
const MAX = 1000

/** Олгосон код бүрт нэг бараа (хоосон бол бөглөх мөр) — кодын дарааллаар */
function ensureSlots(list: CatalogProduct[], codes: string[]): CatalogProduct[] {
  if (!codes.length) return list
  return codes.map((code) => list.find((p) => p.sku === code) || { id: `s${code}`, sku: code, name: '', price: null, old_price: null, unit: '', category: '', description: '', image: '', images: [], attrs: {} })
}

export default function ContributorForm({ token }: { token: string }) {
  const [view, setView] = useState<ContribView | null>(null)
  const [err, setErr] = useState('')
  const [fatal, setFatal] = useState('')
  const [profile, setProfile] = useState<ContributorProfile>({ name: '', about: '', phone: '', address: '', logo: '' })
  const [products, setProducts] = useState<CatalogProduct[]>([])
  const [save, setSave] = useState<'saved' | 'dirty' | 'saving'>('saved')
  const [sending, setSending] = useState(false)
  const [tab, setTab] = useState<'form' | 'preview'>('form')
  const dirty = useRef(false)
  const [guide, setGuide] = useState(false)

  useEffect(() => {
    catalogsApi.contribGet(token).then((v) => {
      // Анх нээхэд зурагтай заавар автоматаар
      try { if (!isBook(v.catalog) && !localStorage.getItem(`cg_seen_${token}`)) { setGuide(true); localStorage.setItem(`cg_seen_${token}`, '1') } } catch { /* */ }
      setView(v); setProfile({ ...v.contributor.data.profile, name: v.contributor.data.profile.name || v.contributor.name }); setProducts(ensureSlots(v.contributor.data.products, v.contributor.codes || []))
    }).catch((e) => setFatal((e as Error).message))
  }, [token])

  const status = view?.contributor.status
  // Засвар хэзээ ч хийж болно — батлагдсан хувилбар каталогт хэвээр, дахин илгээхэд зохион байгуулагч хянана
  const editable = !!status && !view?.finalized
  const codes = view?.contributor.codes || []
  const touch = () => { dirty.current = true; setSave('dirty') }

  // Ноорог автоматаар хадгална
  useEffect(() => {
    if (!dirty.current || !editable) return
    const t = setTimeout(async () => {
      dirty.current = false; setSave('saving')
      try { await catalogsApi.contribSave(token, { profile, products: products.filter((p) => p.name.trim()) }); setSave(dirty.current ? 'dirty' : 'saved') } catch (e) { dirty.current = true; setSave('dirty'); setErr((e as Error).message) }
    }, 1500)
    return () => clearTimeout(t)
  }, [profile, products, token, editable])

  const preview = useMemo(() => {
    if (!view) return null
    const title = profile.name || view.contributor.name
    const groups = view.catalog.settings.groups || []
    if (isBook(view.catalog)) {
      // Ном: зөвхөн өөрийн хэсгүүд — бүлэг, агуулга, ургийн модтойгоо яг хэвлэгдэх байдлаар
      return normalizeCatalog({
        title: view.catalog.title, brand: view.catalog.brand, settings: { ...view.catalog.settings, ordering: false },
        products: products.filter((p) => p.name.trim()).map((p) => ({ ...p, category: groups.find((g) => g.code === p.group)?.name || '' })),
      })
    }
    if (groups.length && view.catalog.settings.group_by === 'region') {
      const code = view.contributor.codes?.[0]?.slice(0, 2) || contribGroup(view.contributor.name, profile.region, groups)
      const g = groups.find((x) => x.code === code)
      const gname = g?.name || 'Аймаг / дүүрэг сонгоогүй'
      const list = products.filter((p) => p.name.trim()).map((p, i) => ({ ...p, category: gname, sku: /^\d{2}-\d{3}$/.test(p.sku) ? p.sku : `${code || '00'}-${String(i + 1).padStart(3, '0')}`, attrs: { ...(p.attrs || {}), region: [g?.name, p.attrs?.region].filter(Boolean).join(', '), phone: p.attrs?.phone || profile.phone } }))
      const makers = [...new Map(list.filter((p) => p.attrs.maker).map((p) => [p.attrs.maker, { name: p.attrs.maker!, region: p.attrs.region, phone: p.attrs.phone || '' }])).values()]
      return normalizeCatalog({
        title: view.catalog.title, brand: view.catalog.brand,
        settings: { ...view.catalog.settings, ordering: false, sections: [{ title: gname, code, zone: g?.zone || '', name: title, about: profile.about, phone: profile.phone, address: profile.address, logo: profile.logo, makers }] },
        products: list,
      })
    }
    if (groups.length) {
      // Салбараар бүлэглэж, код автоматаар (01-001) — каталогт яг ийм болно
      const attrs = (p: CatalogProduct) => ({ ...(p.attrs || {}), maker: title, region: profile.region || '', phone: p.attrs?.phone || profile.phone })
      const list = groups.flatMap((g) => products.filter((p) => p.group === g.code).map((p, i) => ({ ...p, category: g.name, sku: `${g.code}-${String(i + 1).padStart(3, '0')}`, attrs: attrs(p) })))
      const used = groups.filter((g) => products.some((p) => p.group === g.code))
      return normalizeCatalog({
        title: view.catalog.title, brand: view.catalog.brand,
        settings: { ...view.catalog.settings, ordering: false, sections: used.map((g) => ({ title: g.name, code: g.code, name: '', about: g.about || '', phone: '', address: '', logo: '', makers: [{ name: title, region: profile.region || '', phone: profile.phone }] })) },
        products: list,
      })
    }
    return normalizeCatalog({
      title: view.catalog.title, brand: view.catalog.brand,
      settings: { ...view.catalog.settings, ordering: false, sections: [{ title, ...profile, name: title }] },
      products: products.map((p) => ({ ...p, category: title })),
    })
  }, [view, profile, products])

  const missingImg = products.filter((p) => !p.image).length
  const needImg = view?.catalog.settings.require_images !== false
  const allGroups = view?.catalog.settings.groups || []
  const byRegion = view?.catalog.settings.group_by === 'region' && allGroups.length > 0
  const groups = byRegion ? [] : allGroups
  const detailed = !!view?.catalog.settings.detailed
  const myGroup = byRegion ? view!.contributor.codes?.[0]?.slice(0, 2) || contribGroup(view!.contributor.name, profile.region, allGroups) : ''
  const quota = view?.catalog.settings.quota || 0
  const noGroup = groups.length ? products.filter((p) => !groups.some((g) => g.code === p.group)).length : 0
  const noMaker = byRegion ? products.filter((p) => !p.attrs?.maker?.trim()).length : 0
  const book = !!view && isBook(view.catalog)
  const N = book ? 'хэсэг' : 'бараа'
  const setPf = (patch: Partial<ContributorProfile>) => { setProfile({ ...profile, ...patch }); touch() }
  const submit = async () => {
    setErr('')
    if (!profile.name.trim()) return setErr('Нэрээ бичнэ үү')
    if (!products.some((p) => p.name.trim())) return setErr(`Дор хаяж нэг ${N} оруулна уу`)
    const emptySlots = products.filter((p) => !p.name.trim()).map((p) => p.sku)
    if (emptySlots.length) return setErr(`${emptySlots.length} кодод бараа оруулаагүй байна (${emptySlots.slice(0, 4).join(', ')}). Бараа байхгүй бол доороос «Код хасуулах» хүсэлт илгээнэ үү`)
    const bad = products.map((p) => ({ p, is: productIssues(p, view!.catalog.settings, profile) })).filter((x) => x.is.length)
    if (bad.length) return setErr(`${bad.length} ${N} стандартын дагуу бүрэн бөглөгдөөгүй: ` + bad.slice(0, 3).map((x) => `${x.p.sku || x.p.name} — ${x.is.join(', ')}`).join('; ') + (bad.length > 3 ? '…' : '') + `. Шар хүрээтэй ${N}үүдийг нээж нөхнө үү`)
    if (noGroup) return setErr(`${noGroup} ${N}т ${book ? 'бүлэг' : 'салбар'} сонгоогүй байна (шар хүрээтэй)`)
    if (byRegion && !myGroup) return setErr('Аймаг / дүүргээ сонгоно уу')
    if (noMaker) return setErr(`${noMaker} бараанд үйлдвэрлэгчийн нэр бичээгүй байна (шар хүрээтэй)`)
    if (detailed && !byRegion && !profile.region) return setErr('Аймаг-сум / дүүргээ сонгоно уу')
    if (detailed && !profile.confirmed_by?.trim()) return setErr('Доор мэдээлэл үнэн зөв болохыг баталгаажуулж, нэрээ бичнэ үү')
    if (!confirm('Илгээсний дараа зохион байгуулагч хянаж батална. Дараа нь ч засвар хийж дахин илгээж болно. Илгээх үү?')) return
    setSending(true)
    try { const v = await catalogsApi.contribSave(token, { profile, products: products.filter((p) => p.name.trim()) } as ContribData, true); setView(v); setProducts(ensureSlots(v.contributor.data.products, v.contributor.codes || [])); dirty.current = false; setSave('saved') } catch (e) { setErr((e as Error).message) } finally { setSending(false) }
  }

  if (fatal) return <Shell><div style={{ padding: 40, textAlign: 'center' }}><h1 style={{ fontSize: 20 }}>Холбоос нээгдсэнгүй</h1><p style={{ color: '#6B7280' }}>{fatal}. Каталогийн зохион байгуулагчаас шинэ холбоос авна уу.</p></div></Shell>
  if (!view || !preview) return <Shell><p style={{ padding: 40, color: '#6B7280' }}>Ачаалж байна…</p></Shell>
  const b = view.catalog.brand

  return (
    <Shell>
      <style>{`.cs-grid{display:grid;grid-template-columns:minmax(340px,520px) minmax(0,1fr);gap:16px;align-items:start}.cs-grid>*{min-width:0}.cs-side{position:sticky;top:12px}.cs-tabs{display:none}
        @media(max-width:980px){.cs-grid{grid-template-columns:1fr}.cs-side{position:static}.cs-tabs{display:flex}.cs-hide{display:none}}`}</style>
      <header style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 12, flexWrap: 'wrap' }}>
        {b.logo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={b.logo} alt="" style={{ height: 44, maxWidth: 120, objectFit: 'contain', background: '#fff', borderRadius: 8, padding: 4 }} />
        )}
        <div style={{ flex: 1, minWidth: 200 }}>
          <div style={{ fontSize: 12.5, color: '#6B7280' }}>{isBook(view.catalog) ? `${BOOK_TYPES[view.catalog.settings.book].name}т бичвэр, зураг оруулах маягт` : 'Каталогт мэдээлэл оруулах маягт'}</div>
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>{view.catalog.title || b.name}</h1>
        </div>
        <button onClick={() => setGuide(true)} style={{ border: '1px solid #1D4ED8', background: '#EFF6FF', color: '#1D4ED8', borderRadius: 10, padding: '7px 12px', fontWeight: 700, cursor: 'pointer' }}>📘 Заавар</button>
        {editable && <span style={{ fontSize: 12.5, fontWeight: 600, color: save === 'saved' ? '#15803D' : '#6B7280' }}>{save === 'saved' ? '✓ Ноорог хадгалагдсан' : save === 'saving' ? 'Хадгалж байна…' : 'Өөрчлөлттэй…'}</span>}
      </header>

      {view.finalized && <Banner color="#3730A3" bg="#EEF2FF">🔒 {view.edition_year || ''} оны каталог эцэслэгдэж хэвлэлд орсон тул засвар хүлээж авахгүй. Дараагийн жилийн дугаарын шинэ холбоосоо зохион байгуулагчаас авна уу.</Banner>}
      {status === 'submitted' && <Banner color="#B45309" bg="#FEF3C7">Таны мэдээлэл илгээгдсэн — зохион байгуулагч хянаж байна.{view.contributor.has_approved ? ' Өмнө батлагдсан хувилбар каталогт хэвээр байгаа.' : ''} Шаардлагатай бол засаад дахин илгээж болно.</Banner>}
      {status === 'approved' && <Banner color="#15803D" bg="#DCFCE7">✓ Таны хэсэг батлагдаж каталогт орсон. Засвар хийх бол засаад «Илгээх» дарна — зохион байгуулагч баталмагц каталог автоматаар шинэчлэгдэнэ.</Banner>}
      {status === 'returned' && <Banner color="#B91C1C" bg="#FEE2E2">Засуулахаар буцаасан{view.contributor.review_note ? `: «${view.contributor.review_note}»` : ''}. Засаад дахин илгээнэ үү.</Banner>}
      <Standards s={view.catalog.settings} codes={codes} byRegion={byRegion} onGuide={() => setGuide(true)} />
      {guide && <ContributorGuide settings={view.catalog.settings} codes={codes} primary={b.primary || '#D9531F'} onClose={() => setGuide(false)} />}
      {status === 'invited' && book && <Banner color="#1D4ED8" bg="#EFF6FF">
        <b>{view.contributor.name}</b>, та <b>1)</b> өөрийн нэрээ бичээд <b>2)</b> бүлгээ сонгож нийтлэл, дурсамж, намтар, зургаа оруулна. Зураг бүрт «хэн, хаана, хэзээ» гэсэн тайлбар бичнэ. Баруун талд номонд яг хэрхэн хэвлэгдэхийг харна. Ноорог автоматаар хадгалагдана — дуусмагц «Илгээх» дарна.
      </Banner>}
      {status === 'invited' && !book && <Banner color="#1D4ED8" bg="#EFF6FF">
        <b>{view.contributor.name}</b>, та доорх 2 алхмаар өөрийн хэсгийг оруулна: <b>1)</b> байгууллага/үйлдвэрлэгчийн мэдээлэл, <b>2)</b> бараа (нэг нэгээр, эсвэл стандарт Excel + зургуудаа {codes.length ? `кодоор нь «${codes[0]}_1.jpg, ${codes[0]}_2.jpg»` : 'дугаараар нь «1_1.jpg, 1_2.jpg»'} гэж нэрлэж бөөнөөр){detailed ? <>, <b>3)</b> баталгаажуулалт</> : null}. Баруун талд каталогт яг хэрхэн харагдахыг харна. Ноорог автоматаар хадгалагдана — дуусмагц «Илгээх» дарна.
      </Banner>}

      <div className="cs-tabs" style={{ gap: 6, marginBottom: 10 }}>
        {(['form', 'preview'] as const).map((k) => (
          <button key={k} onClick={() => setTab(k)} style={{ flex: 1, padding: 10, borderRadius: 10, border: '1px solid #E5E7EB', fontWeight: 700, background: tab === k ? '#111827' : '#fff', color: tab === k ? '#fff' : '#111827' }}>{k === 'form' ? 'Маягт' : 'Урьдчилж харах'}</button>
        ))}
      </div>

      <div className="cs-grid">
        <div className={tab === 'preview' ? 'cs-hide' : ''} style={{ display: 'grid', gap: 14 }}>
          <section style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: 16, padding: 16 }}>
            <h2 style={{ fontSize: 15, margin: '0 0 10px' }}>1. Мэдээлэл</h2>
            <fieldset disabled={!editable} style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 10 }}>
              <label><span style={LBL}>{book ? 'Оруулагч (таны нэр, анги эсвэл гэр бүл — ж: 1985 оны 10б анги) *' : byRegion ? 'Байгууллага (ж: Баянгол дүүргийн ХХҮХ) *' : 'Байгууллага / үйлдвэрлэгчийн нэр *'}</span><input style={INP} value={profile.name} onChange={(e) => { setProfile({ ...profile, name: e.target.value }); touch() }} /></label>
              <label><span style={LBL}>Товч танилцуулга</span><textarea style={{ ...INP, resize: 'vertical' }} rows={3} maxLength={800} value={profile.about} onChange={(e) => { setProfile({ ...profile, about: e.target.value }); touch() }} placeholder={book ? 'Зохион байгуулагчид хэлэх зүйл (заавал биш)' : 'Юу үйлдвэрлэдэг, хэдэн оноос, онцлог…'} /></label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <label><span style={LBL}>Утас</span><input style={INP} inputMode="tel" value={profile.phone} onChange={(e) => { setProfile({ ...profile, phone: e.target.value }); touch() }} /></label>
                <label><span style={LBL}>Хаяг</span><input style={INP} value={profile.address} onChange={(e) => { setProfile({ ...profile, address: e.target.value }); touch() }} /></label>
              </div>
              {byRegion && codes.length > 0 && (
                <div><span style={LBL}>Аймаг / дүүрэг</span>
                  <div style={{ ...INP, background: '#F3F4F6', fontWeight: 700 }}>{myGroup}. {allGroups.find((g) => g.code === myGroup)?.name || '—'} · таны кодууд: {codes[0]}{codes.length > 1 ? ` … ${codes[codes.length - 1]}` : ''} ({codes.length})</div>
                </div>
              )}
              {byRegion && !codes.length && (
                <label><span style={LBL}>Аймаг / дүүрэг *</span>
                  <select style={{ ...INP, borderColor: myGroup ? '#E5E7EB' : '#F59E0B' }} value={allGroups.find((g) => g.code === myGroup)?.name || ''} onChange={(e) => setPf({ region: e.target.value })}>
                    <option value="">— Сонгох —</option>
                    {[...new Set(allGroups.map((g) => g.zone || ''))].map((z) => (
                      <optgroup key={z} label={z || 'Бусад'}>{allGroups.filter((g) => (g.zone || '') === z).map((g) => <option key={g.code} value={g.name}>{g.code}. {g.name}</option>)}</optgroup>
                    ))}
                  </select>
                </label>
              )}
              {detailed && <>
                {!byRegion && <label><span style={LBL}>Аймаг / дүүрэг *</span>
                  <select style={INP} value={profile.region || ''} onChange={(e) => setPf({ region: e.target.value })}>
                    <option value="">— Сонгох —</option>
                    <optgroup label="Аймаг">{REGIONS.slice(0, 21).map((r) => <option key={r} value={r}>{r}</option>)}</optgroup>
                    <optgroup label="Нийслэлийн дүүрэг">{REGIONS.slice(21).map((r) => <option key={r} value={r}>{r}</option>)}</optgroup>
                  </select>
                </label>}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <label><span style={LBL}>И-мэйл</span><input style={INP} type="email" value={profile.email || ''} onChange={(e) => setPf({ email: e.target.value })} /></label>
                  <label><span style={LBL}>Facebook / Instagram</span><input style={INP} value={profile.social || ''} onChange={(e) => setPf({ social: e.target.value })} /></label>
                </div>
              </>}
            </fieldset>
          </section>
          <section style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: 16, padding: 16 }}>
            {book ? <>
              <h2 style={{ fontSize: 15, margin: '0 0 10px' }}>2. Таны бичвэр, зураг ({products.filter((p) => p.name.trim()).length} хэсэг · {products.reduce((n, p) => n + wordCount(p.body), 0)} үг)</h2>
              <EntriesEditor entries={products} setEntries={(fn) => { setProducts(fn); touch() }} upload={(f) => uploadContribImage(token, f, view.catalog.settings.min_px || 0)}
                onError={setErr} groups={allGroups} settings={view.catalog.settings} readOnly={!editable} issues={(p) => productIssues(p, view.catalog.settings, profile)} max={MAX}
                vision={view.catalog.settings.ai_photos ? contribVision(token) : undefined} />
            </> : <>
            <h2 style={{ fontSize: 15, margin: '0 0 10px' }}>2. Бараа ({codes.length ? `${products.filter((p) => p.name.trim()).length}/${codes.length} код бөглөсөн` : `${products.length}/${MAX}`})</h2>
            {quota > 0 && !codes.length && <p style={{ fontSize: 12.5, color: '#4B5563', margin: '-4px 0 10px' }}>Каталогт таны аймаг/дүүргээс <b>{quota} бараа</b> орно. Илүү илгээвэл зохион байгуулагч шилдгийг нь сонгоно — хамгийн сайн бараагаа эхэнд байрлуулаарай (↑↓).</p>}
            <ProductsEditor products={products} setProducts={(fn) => { setProducts(fn); touch() }} upload={(f) => uploadContribImage(token, f, detailed ? view.catalog.settings.min_px || 0 : 0)}
              onError={setErr} currency={view.catalog.settings.currency || '₮'} max={MAX} showCategory={false} localize={false} readOnly={!editable}
              groups={groups} detailed={detailed} byRegion={byRegion} slots={codes.length ? codes : undefined}
              issues={(p) => (p.name.trim() || !codes.length ? productIssues(p, view.catalog.settings, profile) : ['бөглөөгүй'])} />
            </>}
            {codes.length > 0 && <Requests token={token} codes={codes} requests={view.contributor.requests || []} onView={(v) => { setView(v); setProducts((l) => ensureSlots(l, v.contributor.codes || [])) }} onError={setErr} />}
          </section>
          {detailed && (
            <section style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: 16, padding: 16 }}>
              <h2 style={{ fontSize: 15, margin: '0 0 6px' }}>3. Баталгаажуулалт</h2>
              <p style={{ fontSize: 13, color: '#4B5563', margin: '0 0 8px' }}>Дээрх мэдээлэл, үнэ, зураг үнэн зөв бөгөөд каталогт нийтлэхийг зөвшөөрч байна.</p>
              <label><span style={LBL}>Баталгаажуулсан хүний овог, нэр *</span>
                <input style={INP} disabled={!editable} value={profile.confirmed_by || ''} onChange={(e) => setPf({ confirmed_by: e.target.value })} placeholder="ж: Батын Сараа" /></label>
              {profile.confirmed_at && <div style={{ fontSize: 12, color: '#15803D', marginTop: 6 }}>✓ {new Date(profile.confirmed_at).toLocaleString('mn-MN')}-д баталгаажуулсан</div>}
            </section>
          )}
          {err && <div role="alert" style={{ background: '#FEF2F2', color: '#B91C1C', padding: 10, borderRadius: 10, fontSize: 13.5 }}>{err} <button onClick={() => setErr('')} style={{ marginLeft: 6, border: 0, background: 'none', color: '#B91C1C', cursor: 'pointer', fontWeight: 700 }}>×</button></div>}
          {editable && (
            <div style={{ display: 'grid', gap: 6 }}>
              {needImg && missingImg > 0 && <div style={{ fontSize: 13, color: '#B45309' }}>{missingImg} бараанд зураг дутуу байна (шар хүрээтэй).</div>}
              {noMaker > 0 && <div style={{ fontSize: 13, color: '#B45309' }}>{noMaker} бараанд үйлдвэрлэгчийн нэр бичээгүй байна.</div>}
              {noGroup > 0 && <div style={{ fontSize: 13, color: '#B45309' }}>{noGroup} бараанд салбар сонгоогүй байна.</div>}
              <button onClick={submit} disabled={sending} style={{ padding: '14px 16px', borderRadius: 12, border: 0, background: b.primary || '#D9531F', color: '#fff', fontWeight: 800, fontSize: 16, cursor: 'pointer' }}>
                {sending ? 'Илгээж байна…' : 'Зохион байгуулагчид илгээх'}
              </button>
            </div>
          )}
        </div>
        <div className={`cs-side${tab === 'form' ? ' cs-hide' : ''}`}>
          <CatalogViewer data={preview} allowDownload={false} height="calc(100vh - 140px)" />
        </div>
      </div>
    </Shell>
  )
}

/** Зураг, мэдээллийн стандарт — оролцогч эхлээд уншина */
function Standards({ s, codes, byRegion, onGuide }: { s: ContribView['catalog']['settings']; codes: string[]; byRegion: boolean; onGuide: () => void }) {
  if (s.book && s.book !== 'catalog') return (
    <details open style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: 14, padding: '10px 14px', marginBottom: 12, fontSize: 13, lineHeight: 1.55 }}>
      <summary style={{ cursor: 'pointer', fontWeight: 800, fontSize: 14 }}>Стандарт шаардлага — илгээхээс өмнө уншина уу</summary>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14, marginTop: 8 }}>
        <div><b>📝 Бичвэр</b><ul style={{ margin: '4px 0', paddingLeft: 18 }}>
          <li>Нийтлэл, дурсамж: <b>{s.words_min}–{s.words_max} үг</b> (A4 нэг хуудас ≈ 650 үг), гарчиг, зохиогчийн нэртэй</li>
          <li>Хүний намтар: овог нэр, төрсөн он, эцэг/эх эсвэл үе (ургийн модонд холбогдоно), намтар</li>
          <li>Догол мөр бүрийн хооронд хоосон мөр; Word-оос хуулж буулгаж болно. Алдаагүй, үнэн зөв бичнэ</li>
        </ul></div>
        <div><b>📷 Зураг</b><ul style={{ margin: '4px 0', paddingLeft: 18 }}>
          <li>Хэсэг бүрт <b>{s.min_images}+ зураг</b>, фото цомогт 2-оос дээш; хамгийн ихдээ 9</li>
          <li>Нягтрал: урт тал нь <b>{s.min_px}px-ээс багагүй</b> — хуучин зургийг утсаар биш, сканнердаж (300 dpi) оруулбал сайн</li>
          {s.caption_required !== false && <li>Зураг бүрт тайлбар заавал: <b>хэн, хаана, хэзээ</b></li>}
          <li>Эхний зураг нь гол (том) зураг болно — ★ дарж сольж болно</li>
        </ul>
        {s.org?.standard_pdf && <a href={s.org.standard_pdf} target="_blank" rel="noopener noreferrer" style={{ color: '#1D4ED8', fontWeight: 700 }}>Батлагдсан стандарт (PDF)</a>}
        </div>
      </div>
    </details>
  )
  if (!s.detailed) return <div style={{ marginBottom: 12 }}><button onClick={onGuide} style={{ border: 0, background: 'none', color: '#1D4ED8', fontWeight: 700, cursor: 'pointer', padding: 0 }}>📘 Зурагтай заавар харах →</button></div>
  const code = codes[0] || '03-001'
  const req = ['Нэр', `Товч тайлбар ${s.desc_min}–${s.desc_max} тэмдэгт (онцлог, давуу тал)`, 'Бараа: үнэ, материал, хэмжээ', 'Үйлчилгээ: үнэ эсвэл «тохиролцоно», багтах зүйл, гүйцэтгэх хугацаа, үйлчлэх бүс', ...(byRegion ? ['Үйлдвэрлэгч / үйлчилгээ үзүүлэгчийн овог нэр', 'Салбар'] : []), 'Утас (бараа эсвэл байгууллагын)']
  return (
    <details open style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: 14, padding: '10px 14px', marginBottom: 12, fontSize: 13, lineHeight: 1.55 }}>
      <summary style={{ cursor: 'pointer', fontWeight: 800, fontSize: 14 }}>Стандарт шаардлага — илгээхээс өмнө заавал уншина уу</summary>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14, marginTop: 8 }}>
        <div>
          <b>📷 Зураг</b>
          <ul style={{ margin: '4px 0', paddingLeft: 18 }}>
            <li>Бараа бүрт <b>хамгийн багадаа {s.min_images} зураг</b>: нүүр зураг + өөр өнцөг / хэрэглээний зураг</li>
            <li>Нягтрал: урт тал нь <b>{s.min_px}px-ээс багагүй</b> (утасны камераар бүтэн хэмжээгээр нь). Жижиг зургийг систем хүлээж авахгүй</li>
            <li>Цагаан эсвэл цайвар саарал дэвсгэр, тод гэрэл, бараа бүтэн харагдана</li>
            <li>Файлын нэр = код: <code>{code}_1.jpg</code> (нүүр), <code>{code}_2.jpg</code>… — «Зураг бөөнөөр»-өөр оруулахад өөрөө таарна</li>
            <li>JPG эсвэл PNG, нэг файл 15MB хүртэл</li>
          </ul>
        </div>
        <div>
          <b>📝 Мэдээлэл (бүгд заавал) — бараа ба 🛠 үйлчилгээ</b>
          <ul style={{ margin: '4px 0', paddingLeft: 18 }}>{req.map((r) => <li key={r}>{r}</li>)}</ul>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '4px 0' }}>
            <button onClick={onGuide} style={{ border: 0, background: '#1D4ED8', color: '#fff', borderRadius: 8, padding: '6px 10px', fontWeight: 700, cursor: 'pointer' }}>📘 Зурагтай заавар (зөв / буруу жишээ)</button>
            {s.org?.standard_pdf && <a href={s.org.standard_pdf} target="_blank" rel="noopener noreferrer" style={{ border: '1px solid #1D4ED8', color: '#1D4ED8', borderRadius: 8, padding: '5px 10px', fontWeight: 700, textDecoration: 'none' }}>Байгууллагын батлагдсан стандарт (PDF)</a>}
          </div>
          <div style={{ color: '#6B7280' }}>Дутуу бөглөсөн бараа шар хүрээтэй, «Дутуу: …» гэж харагдана — бүгд «✓ Бүрэн» болоход илгээх боломжтой.{codes.length ? ' Танд олгосон код бүрт яг нэг бараа оруулна; дутвал/илүүдвэл доороос хүсэлт илгээнэ.' : ''}</div>
        </div>
      </div>
    </details>
  )
}

/** Код нэмүүлэх (дутах) / хасуулах (илүүдэх) хүсэлт */
function Requests({ token, codes, requests, onView, onError }: { token: string; codes: string[]; requests: CodeRequest[]; onView: (v: ContribView) => void; onError: (e: string) => void }) {
  const [type, setType] = useState<'add' | 'remove'>('add')
  const [count, setCount] = useState(1)
  const [code, setCode] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const send = async () => {
    if (!reason.trim()) return onError('Хүсэлтийн шалтгаанаа бичнэ үү')
    if (type === 'remove' && !code) return onError('Хасуулах кодоо сонгоно уу')
    setBusy(true)
    try { onView(await catalogsApi.contribRequest(token, { type, count, code, reason })); setReason('') } catch (e) { onError((e as Error).message) } finally { setBusy(false) }
  }
  const ST = { pending: ['Хүлээгдэж буй', '#B45309'], done: ['Зөвшөөрсөн', '#15803D'], rejected: ['Татгалзсан', '#B91C1C'] } as const
  return (
    <details style={{ marginTop: 12, border: '1px dashed #CBD5E1', borderRadius: 12, padding: '8px 12px' }}>
      <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: 13.5 }}>Код дутах / илүүдэх хүсэлт {requests.some((r) => r.status === 'pending') ? `(${requests.filter((r) => r.status === 'pending').length} хүлээгдэж буй)` : ''}</summary>
      <div style={{ display: 'grid', gap: 8, marginTop: 8, fontSize: 13 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <select value={type} onChange={(e) => setType(e.target.value as 'add' | 'remove')} style={{ ...INP, width: 'auto' }} aria-label="Хүсэлтийн төрөл">
            <option value="add">Код нэмүүлэх (бараа илүү байгаа)</option>
            <option value="remove">Код хасуулах (бараа хүрэлцэхгүй)</option>
          </select>
          {type === 'add'
            ? <input type="number" min={1} max={50} value={count} onChange={(e) => setCount(Math.max(1, Math.min(50, Number(e.target.value) || 1)))} style={{ ...INP, width: 80 }} aria-label="Хэдэн код" />
            : <select value={code} onChange={(e) => setCode(e.target.value)} style={{ ...INP, width: 'auto' }} aria-label="Хасуулах код"><option value="">— Код —</option>{codes.map((c) => <option key={c} value={c}>{c}</option>)}</select>}
        </div>
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} placeholder="Шалтгаан (ж: 2 үйлдвэрлэгч нэмэгдсэн / нэг үйлдвэрлэгч үйл ажиллагаагаа зогсоосон)" style={{ ...INP, resize: 'vertical' }} aria-label="Шалтгаан" />
        <button onClick={send} disabled={busy} style={{ justifySelf: 'start', padding: '8px 14px', borderRadius: 10, border: 0, background: '#111827', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>{busy ? 'Илгээж…' : 'Хүсэлт илгээх'}</button>
        {requests.length > 0 && (
          <div style={{ display: 'grid', gap: 4 }}>
            {[...requests].reverse().map((r) => (
              <div key={r.id} style={{ fontSize: 12.5, color: '#374151' }}>
                <b style={{ color: ST[r.status][1] }}>{ST[r.status][0]}</b> · {r.type === 'add' ? `${r.count} код нэмүүлэх` : `${r.code} хасуулах`} — {r.reason}{r.note ? ` (хариу: ${r.note})` : ''}
              </div>
            ))}
          </div>
        )}
        <div style={{ fontSize: 12, color: '#6B7280' }}>Зохион байгуулагч зөвшөөрмөгц таны кодын жагсаалт автоматаар шинэчлэгдэнэ (хуудсаа дахин ачаална уу).</div>
      </div>
    </details>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return <main style={{ minHeight: '100vh', background: '#F6F7F9', color: '#111827', fontFamily: FONT, padding: '14px clamp(8px, 2vw, 24px) 40px' }}>{children}</main>
}
function Banner({ children, color, bg }: { children: React.ReactNode; color: string; bg: string }) {
  return <div style={{ background: bg, color, borderRadius: 12, padding: '10px 12px', fontSize: 13.5, lineHeight: 1.55, marginBottom: 12 }}>{children}</div>
}
