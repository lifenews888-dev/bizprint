'use client'
/**
 * Оролцогчийн маягт (нэвтрэхгүй, нууц холбоосоор): каталогийн эзний баталсан загварын дагуу
 * өөрийн мэдээлэл, бараа, зургаа оруулаад илгээнэ. Яг хэвлэгдэх хэлбэрээр урьдчилж харна.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import CatalogViewer from '@/components/catalog/CatalogViewer'
import ProductsEditor from '@/components/catalog/ProductsEditor'
import { catalogsApi, type ContribData, type ContribView } from '@/lib/catalog/api'
import { uploadContribImage } from '@/lib/catalog/images'
import { contribGroup, normalizeCatalog, REGIONS, type CatalogProduct, type ContributorProfile } from '@/lib/catalog/types'

const FONT = "'DM Sans','Segoe UI',system-ui,sans-serif"
const INP: React.CSSProperties = { width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid #E5E7EB', fontSize: 14, background: '#fff', color: '#111827', boxSizing: 'border-box', fontFamily: FONT }
const LBL: React.CSSProperties = { fontSize: 12.5, fontWeight: 600, color: '#4B5563', display: 'block', marginBottom: 4 }
const MAX = 300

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

  useEffect(() => {
    catalogsApi.contribGet(token).then((v) => {
      setView(v); setProfile({ ...v.contributor.data.profile, name: v.contributor.data.profile.name || v.contributor.name }); setProducts(v.contributor.data.products)
    }).catch((e) => setFatal((e as Error).message))
  }, [token])

  const status = view?.contributor.status
  const editable = status === 'invited' || status === 'returned'
  const touch = () => { dirty.current = true; setSave('dirty') }

  // Ноорог автоматаар хадгална
  useEffect(() => {
    if (!dirty.current || !editable) return
    const t = setTimeout(async () => {
      dirty.current = false; setSave('saving')
      try { await catalogsApi.contribSave(token, { profile, products }); setSave(dirty.current ? 'dirty' : 'saved') } catch (e) { dirty.current = true; setSave('dirty'); setErr((e as Error).message) }
    }, 1500)
    return () => clearTimeout(t)
  }, [profile, products, token, editable])

  const preview = useMemo(() => {
    if (!view) return null
    const title = profile.name || view.contributor.name
    const groups = view.catalog.settings.groups || []
    if (groups.length && view.catalog.settings.group_by === 'region') {
      const code = contribGroup(view.contributor.name, profile.region, groups)
      const g = groups.find((x) => x.code === code)
      const gname = g?.name || 'Аймаг / дүүрэг сонгоогүй'
      const list = products.map((p, i) => ({ ...p, category: gname, sku: `${code || '00'}-${String(i + 1).padStart(3, '0')}`, attrs: { ...(p.attrs || {}), region: [g?.name, p.attrs?.region].filter(Boolean).join(', '), phone: p.attrs?.phone || profile.phone } }))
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
  const myGroup = byRegion ? contribGroup(view!.contributor.name, profile.region, allGroups) : ''
  const quota = view?.catalog.settings.quota || 0
  const noGroup = groups.length ? products.filter((p) => !groups.some((g) => g.code === p.group)).length : 0
  const noMaker = byRegion ? products.filter((p) => !p.attrs?.maker?.trim()).length : 0
  const setPf = (patch: Partial<ContributorProfile>) => { setProfile({ ...profile, ...patch }); touch() }
  const submit = async () => {
    setErr('')
    if (!profile.name.trim()) return setErr('Нэрээ бичнэ үү')
    if (!products.length) return setErr('Дор хаяж нэг бараа оруулна уу')
    if (needImg && missingImg) return setErr(`${missingImg} бараанд зураг дутуу байна`)
    if (noGroup) return setErr(`${noGroup} бараанд салбар сонгоогүй байна (шар хүрээтэй)`)
    if (byRegion && !myGroup) return setErr('Аймаг / дүүргээ сонгоно уу')
    if (noMaker) return setErr(`${noMaker} бараанд үйлдвэрлэгчийн нэр бичээгүй байна (шар хүрээтэй)`)
    if (detailed && !byRegion && !profile.region) return setErr('Аймаг-сум / дүүргээ сонгоно уу')
    if (detailed && !profile.confirmed_by?.trim()) return setErr('Доор мэдээлэл үнэн зөв болохыг баталгаажуулж, нэрээ бичнэ үү')
    if (!confirm('Илгээсний дараа каталогийн эзэн хянаж батална. Засах шаардлагатай бол тэр буцааж илгээнэ. Илгээх үү?')) return
    setSending(true)
    try { const v = await catalogsApi.contribSave(token, { profile, products } as ContribData, true); setView(v); dirty.current = false; setSave('saved') } catch (e) { setErr((e as Error).message) } finally { setSending(false) }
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
          <div style={{ fontSize: 12.5, color: '#6B7280' }}>Каталогт мэдээлэл оруулах маягт</div>
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>{view.catalog.title || b.name}</h1>
        </div>
        {editable && <span style={{ fontSize: 12.5, fontWeight: 600, color: save === 'saved' ? '#15803D' : '#6B7280' }}>{save === 'saved' ? '✓ Ноорог хадгалагдсан' : save === 'saving' ? 'Хадгалж байна…' : 'Өөрчлөлттэй…'}</span>}
      </header>

      {status === 'submitted' && <Banner color="#B45309" bg="#FEF3C7">Таны мэдээлэл илгээгдсэн — зохион байгуулагч хянаж байна. Засах шаардлагатай бол тэр буцааж илгээнэ.</Banner>}
      {status === 'approved' && <Banner color="#15803D" bg="#DCFCE7">✓ Таны хэсэг батлагдаж каталогт орсон. Баярлалаа!</Banner>}
      {status === 'returned' && <Banner color="#B91C1C" bg="#FEE2E2">Засуулахаар буцаасан{view.contributor.review_note ? `: «${view.contributor.review_note}»` : ''}. Засаад дахин илгээнэ үү.</Banner>}
      {status === 'invited' && <Banner color="#1D4ED8" bg="#EFF6FF">
        <b>{view.contributor.name}</b>, та доорх 2 алхмаар өөрийн хэсгийг оруулна: <b>1)</b> байгууллага/үйлдвэрлэгчийн мэдээлэл, <b>2)</b> бараа (нэг нэгээр, эсвэл стандарт Excel + зургуудаа дугаараар нь «1_1.jpg, 1_2.jpg» гэж нэрлэж бөөнөөр){detailed ? <>, <b>3)</b> баталгаажуулалт</> : null}. Баруун талд каталогт яг хэрхэн харагдахыг харна. Ноорог автоматаар хадгалагдана — дуусмагц «Илгээх» дарна.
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
              <label><span style={LBL}>{byRegion ? 'Байгууллага (ж: Баянгол дүүргийн ХХҮХ) *' : 'Байгууллага / үйлдвэрлэгчийн нэр *'}</span><input style={INP} value={profile.name} onChange={(e) => { setProfile({ ...profile, name: e.target.value }); touch() }} /></label>
              <label><span style={LBL}>Товч танилцуулга</span><textarea style={{ ...INP, resize: 'vertical' }} rows={3} maxLength={800} value={profile.about} onChange={(e) => { setProfile({ ...profile, about: e.target.value }); touch() }} placeholder="Юу үйлдвэрлэдэг, хэдэн оноос, онцлог…" /></label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <label><span style={LBL}>Утас</span><input style={INP} inputMode="tel" value={profile.phone} onChange={(e) => { setProfile({ ...profile, phone: e.target.value }); touch() }} /></label>
                <label><span style={LBL}>Хаяг</span><input style={INP} value={profile.address} onChange={(e) => { setProfile({ ...profile, address: e.target.value }); touch() }} /></label>
              </div>
              {byRegion && (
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
            <h2 style={{ fontSize: 15, margin: '0 0 10px' }}>2. Бараа ({products.length}/{MAX})</h2>
            {quota > 0 && <p style={{ fontSize: 12.5, color: '#4B5563', margin: '-4px 0 10px' }}>Каталогт таны аймаг/дүүргээс <b>{quota} бараа</b> орно. Илүү илгээвэл зохион байгуулагч шилдгийг нь сонгоно — хамгийн сайн бараагаа эхэнд байрлуулаарай (↑↓).</p>}
            <ProductsEditor products={products} setProducts={(fn) => { setProducts(fn); touch() }} upload={(f) => uploadContribImage(token, f)}
              onError={setErr} currency={view.catalog.settings.currency || '₮'} max={MAX} showCategory={false} localize={false} readOnly={!editable}
              groups={groups} detailed={detailed} byRegion={byRegion} />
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

function Shell({ children }: { children: React.ReactNode }) {
  return <main style={{ minHeight: '100vh', background: '#F6F7F9', color: '#111827', fontFamily: FONT, padding: '14px clamp(8px, 2vw, 24px) 40px' }}>{children}</main>
}
function Banner({ children, color, bg }: { children: React.ReactNode; color: string; bg: string }) {
  return <div style={{ background: bg, color, borderRadius: 12, padding: '10px 12px', fontSize: 13.5, lineHeight: 1.55, marginBottom: 12 }}>{children}</div>
}
