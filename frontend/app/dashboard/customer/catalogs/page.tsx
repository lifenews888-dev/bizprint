'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { catalogsApi, publicUrl } from '@/lib/catalog/api'
import type { BookType, CatalogRecord } from '@/lib/catalog/types'
import { BOOK_TYPES } from '@/lib/catalog/book'
import { StylePicker, bookPresetSettings } from '@/components/catalog/BookSettings'
import { SAMPLE_COVER, sampleEntries } from '@/lib/catalog/bookSamples'
import PrepressRequest from '@/components/catalog/PrepressRequest'
import { applyPreset, presetById } from '@/lib/catalog/presets'
import { DEFAULT_SETTINGS, EMPTY_BRAND, normalizeCatalog } from '@/lib/catalog/types'
import { BOOK_SIZES, type BookSize, type BookStyle } from '@/lib/catalog/types'

/** Хэвлэл бүтээгчийн нэг цэгээс очих бусад эх бэлтгэлийн хэрэгслүүд */
const OTHER = [
  { icon: '🪪', name: 'Нэрийн хуудас', hint: 'Загвараас сонгож өөрөө засна', href: '/business-cards/design' },
  { icon: '🖼️', name: 'Бэлэн загварууд', hint: 'Бүх төрлийн хэвлэлийн загвар', href: '/templates' },
]

const FONT = "'DM Sans','Segoe UI',system-ui,sans-serif"
const ORANGE = '#D9531F'

export default function CatalogsPage() {
  const router = useRouter()
  const [list, setList] = useState<CatalogRecord[] | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [pick, setPick] = useState(false)
  const [kind, setKind] = useState<BookType | null>(null)
  /** Дизайнерт эх бэлтгүүлэх хүсэлтийн маягт (null = хаалттай, эсвэл бүтээгдэхүүний төрөл) */
  const [prep, setPrep] = useState<string | null>(null)
  // /brief болон бусад хуудаснаас: ?new=prepress&kind=card
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (q.get('new') === 'prepress') { setPick(true); setPrep(q.get('kind') || 'flyer') }
    if (presetById(q.get('preset'))) setPick(true)
  }, [])
  const [style, setStyle] = useState<BookStyle>('heritage')
  const [withSample, setWithSample] = useState(true)
  const [bsize, setBsize] = useState<BookSize>('a4')

  useEffect(() => { catalogsApi.mine().then(setList).catch((e) => { setErr(e.message); setList([]) }) }, [])

  const create = async (t: BookType = 'catalog') => {
    setBusy(true); setPick(false); setKind(null)
    try {
      let u: { full_name?: string; company_name?: string; phone?: string; email?: string } = {}
      try { u = JSON.parse(localStorage.getItem('user') || '{}') } catch {}
      const title = t === 'catalog' ? '' : `${u.company_name ? u.company_name + ' — ' : ''}${BOOK_TYPES[t].name}`
      const sample = t !== 'catalog' && withSample
      // Нүүр хуудаснаас бэлэн загвар сонгож ирсэн бол (?preset=) өнгө, тохиргоог нь хэрэглэнэ
      const pr = t === 'catalog' ? presetById(new URLSearchParams(window.location.search).get('preset')) : undefined
      const pd = pr ? applyPreset(normalizeCatalog({ brand: { ...EMPTY_BRAND }, settings: { ...DEFAULT_SETTINGS } }), pr) : null
      const c = await catalogsApi.create({
        title, brand: { name: u.company_name || '', phone: u.phone || '', email: u.email || '', cover: sample ? SAMPLE_COVER[t] || '' : '', ...(t !== 'catalog' ? { primary: { classic: '#1f3a7a', modern: '#b91c1c', heritage: '#7c2d12' }[style], secondary: '#111827' } : {}), ...(pd ? { primary: pd.brand.primary, secondary: pd.brand.secondary } : {}) } as CatalogRecord['brand'],
        settings: { ...bookPresetSettings(t, style), ...(t !== 'catalog' ? { book_size: bsize } : {}), ...(pd ? { template: pd.settings.template, cover: pd.settings.cover, font: pd.settings.font, size: pd.settings.size, openers: pd.settings.openers, show_prices: pd.settings.show_prices, image_ratio: pd.settings.image_ratio, image_fit: pd.settings.image_fit } : {}) } as CatalogRecord['settings'], products: sample ? sampleEntries(t) : [],
      })
      router.push(`/dashboard/customer/catalogs/${c.id}`)
    } catch (e) { setErr((e as Error).message); setBusy(false) }
  }
  const remove = async (c: CatalogRecord) => {
    if (!confirm(`«${c.title}» каталогийг устгах уу? Нийтэлсэн холбоос ажиллахаа болино.`)) return
    try { await catalogsApi.remove(c.id); setList((l) => (l || []).filter((x) => x.id !== c.id)) } catch (e) { setErr((e as Error).message) }
  }

  return (
    <div style={{ fontFamily: FONT, maxWidth: 1100, margin: '0 auto', padding: '8px 0 40px' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap', marginBottom: 20 }}>
        <div style={{ flex: 1, minWidth: 260 }}>
          <h1 style={{ fontSize: 24, fontWeight: 800, margin: 0 }}>Миний хэвлэлүүд</h1>
          <p style={{ margin: '6px 0 0', color: '#6B7280', fontSize: 14 }}>
            Каталог, ойн ном, ураг удмын ном, сэтгүүл — материалаа оруулахад систем хуудаслана. Вэб холбоосоор хуваалцаж, PDF татаж, BizPrint-ээр хэвлүүлнэ.
          </p>
        </div>
        <Link href="/dashboard/customer/catalogs/inquiries" style={{ border: '1px solid #E5E7EB', background: '#fff', color: '#111827', borderRadius: 12, padding: '12px 16px', fontWeight: 700, fontSize: 15, textDecoration: 'none' }}>
          Ирсэн захиалга
        </Link>
        <button onClick={() => setPick(true)} disabled={busy} style={{ background: ORANGE, color: '#fff', border: 0, borderRadius: 12, padding: '12px 18px', fontWeight: 700, fontSize: 15, cursor: 'pointer' }}>
          {busy ? 'Үүсгэж байна…' : '+ Шинэ хэвлэл'}
        </button>
      </div>
      {err && <div role="alert" style={{ background: '#FEF2F2', color: '#B91C1C', padding: 12, borderRadius: 10, marginBottom: 16, fontSize: 14 }}>{err}</div>}
      {pick && (
        <div role="dialog" aria-modal="true" aria-label="Юу бүтээх вэ" onClick={() => { setPick(false); setPrep(null) }} style={{ position: 'fixed', inset: 0, background: '#0008', zIndex: 1000, display: 'grid', placeItems: 'center', padding: 16 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: '#fff', color: '#111827', borderRadius: 16, padding: 18, maxWidth: 720, width: '100%', display: 'grid', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <b style={{ fontSize: 18 }}>{prep ? 'Дизайнерт эх бэлтгүүлэх' : 'Юу бүтээх вэ?'}</b>
              <button onClick={() => { setPick(false); setKind(null); setPrep(null) }} aria-label="Хаах" style={{ border: 0, background: 'none', fontSize: 20, cursor: 'pointer' }}>✕</button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 10 }}>
              {!kind && !prep && (Object.keys(BOOK_TYPES) as BookType[]).map((t) => (
                <button key={t} onClick={() => (t === 'catalog' ? create(t) : setKind(t))} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', textAlign: 'left', border: '1px solid #E5E7EB', borderRadius: 14, padding: 14, background: '#fff', cursor: 'pointer', fontFamily: FONT, color: '#111827' }}>
                  {t === 'catalog'
                    ? <span style={{ fontSize: 30, width: 92, textAlign: 'center' }}>{BOOK_TYPES[t].icon}</span>
                    // eslint-disable-next-line @next/next/no-img-element
                    : <img src={`/book-samples/style-${t}-modern.jpg`} alt="" style={{ width: 92, aspectRatio: '420 / 297', objectFit: 'cover', borderRadius: 6, flex: '0 0 92px' }} />}
                  <span><b style={{ display: 'block', fontSize: 15 }}>{BOOK_TYPES[t].name}</b><span style={{ fontSize: 12.5, color: '#6B7280' }}>{BOOK_TYPES[t].hint}</span></span>
                </button>
              ))}
            </div>
            {prep && <PrepressRequest kind={prep} onCancel={() => setPrep(null)} onDone={() => { setPrep(null); setPick(false) }} />}
            {!kind && !prep && <>
              <b style={{ fontSize: 13, color: '#6B7280', marginTop: 4 }}>Бусад хэвлэлийн эх бэлтгэл</b>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
                <button onClick={() => setPrep('flyer')} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', textAlign: 'left', border: '1px solid #E5E7EB', borderRadius: 14, padding: 12, background: '#fff', cursor: 'pointer', fontFamily: FONT, color: '#111827' }}>
                  <span style={{ fontSize: 24 }}>✏️</span>
                  <span><b style={{ display: 'block', fontSize: 14 }}>Дизайнерт эх бэлтгүүлэх</b><span style={{ fontSize: 12, color: '#6B7280' }}>Флаер, баннер, туг, меню — бичвэр, файлаа өгөхөд дизайнер хийнэ</span></span>
                </button>
                {OTHER.map((o) => (
                  <Link key={o.href} href={o.href} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', border: '1px solid #E5E7EB', borderRadius: 14, padding: 12, background: '#fff', textDecoration: 'none', color: '#111827' }}>
                    <span style={{ fontSize: 24 }}>{o.icon}</span>
                    <span><b style={{ display: 'block', fontSize: 14 }}>{o.name}</b><span style={{ fontSize: 12, color: '#6B7280' }}>{o.hint}</span></span>
                  </Link>
                ))}
              </div>
            </>}
            {kind && (
              <div style={{ display: 'grid', gap: 10 }}>
                <b>{BOOK_TYPES[kind].icon} {BOOK_TYPES[kind].name} — дизайны хэв маягаа сонгоно уу</b>
                <StylePicker book={kind} value={style} onChange={setStyle} />
                <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13.5, flexWrap: 'wrap' }}>
                  <b>Хэмжээ</b>
                  <select value={bsize} onChange={(e) => setBsize(e.target.value as BookSize)} style={{ padding: '7px 9px', borderRadius: 8, border: '1px solid #E5E7EB', fontSize: 13.5 }}>
                    {[...new Set(Object.values(BOOK_SIZES).map((z) => z.group))].filter((g) => g !== 'Бусад').map((g) => (
                      <optgroup key={g} label={g}>{(Object.keys(BOOK_SIZES) as BookSize[]).filter((k) => BOOK_SIZES[k].group === g).map((k) => <option key={k} value={k}>{BOOK_SIZES[k].label}{BOOK_SIZES[k].label.includes('×') ? '' : ` (${BOOK_SIZES[k].w}×${BOOK_SIZES[k].h})`} мм — {BOOK_SIZES[k].hint}</option>)}</optgroup>
                    ))}
                  </select>
                  <span style={{ color: '#6B7280', fontSize: 12 }}>дараа нь өөрчилж болно</span>
                </label>
                <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 13.5 }}>
                  <input type="checkbox" checked={withSample} onChange={(e) => setWithSample(e.target.checked)} style={{ marginTop: 3 }} />
                  <span><b>Жишээ агуулгатай эхлэх</b><br /><span style={{ color: '#6B7280', fontSize: 12.5 }}>Бүлэг бүрт жишээ бичвэр, зураг орсон бүтэн номыг шууд харна — хэрэглэгч, оролцогчдод юу оруулахыг ойлгуулахад тохиромжтой. Дараа нь устгана.</span></span>
                </label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button onClick={() => setKind(null)} style={{ border: '1px solid #E5E7EB', background: '#fff', borderRadius: 10, padding: '10px 14px', fontWeight: 700, cursor: 'pointer' }}>← Буцах</button>
                  <button onClick={() => create(kind)} style={{ background: ORANGE, color: '#fff', border: 0, borderRadius: 10, padding: '10px 16px', fontWeight: 800, cursor: 'pointer' }}>Ном үүсгэх →</button>
                </div>
              </div>
            )}
            {!prep && <div style={{ fontSize: 12.5, color: '#6B7280' }}>Ном: оролцогч бүрт холбоос өгч бичвэр, зургаа стандартын дагуу оруулуулна — систем бүлэг, агуулга, ургийн мод, индексийг өөрөө хуудаслаж хэвлэлд бэлэн PDF гаргана.</div>}
          </div>
        </div>
      )}
      {list === null && <p style={{ color: '#6B7280' }}>Ачаалж байна…</p>}
      {list && list.length === 0 && !err && (
        <div style={{ border: '2px dashed #E5E7EB', borderRadius: 16, padding: '48px 24px', textAlign: 'center' }}>
          <div style={{ fontSize: 40 }}>📘</div>
          <h2 style={{ fontSize: 18, margin: '8px 0', color: 'inherit' }}>Анхны каталог, номоо бүтээгээрэй</h2>
          <p style={{ color: '#6B7280', fontSize: 14, maxWidth: 480, margin: '0 auto 16px' }}>Лого, өнгө, бүтээгдэхүүний Excel жагсаалт, зургуудаа оруулахад л хангалттай. Хуудаслалт, загварыг систем хийнэ.</p>
          <button onClick={() => setPick(true)} disabled={busy} style={{ background: ORANGE, color: '#fff', border: 0, borderRadius: 12, padding: '12px 20px', fontWeight: 700, cursor: 'pointer' }}>Шинэ хэвлэл эхлүүлэх</button>
        </div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 16 }}>
        {list?.map((c) => {
          const b = c.brand || ({} as CatalogRecord['brand'])
          const pub = c.status === 'published'
          return (
            <div key={c.id} style={{ border: '1px solid #E5E7EB', borderRadius: 16, overflow: 'hidden', background: '#fff', display: 'flex', flexDirection: 'column' }}>
              <Link href={`/dashboard/customer/catalogs/${c.id}`} style={{ textDecoration: 'none' }}>
                <div style={{ height: 130, background: b.primary || ORANGE, position: 'relative', display: 'flex', alignItems: 'flex-end', padding: 14 }}>
                  {b.logo && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={b.logo} alt="" style={{ position: 'absolute', top: 12, left: 12, height: 34, maxWidth: 90, objectFit: 'contain', background: '#fff', borderRadius: 6, padding: 3 }} />
                  )}
                  <span style={{ color: '#fff', fontWeight: 800, fontSize: 18, textShadow: '0 1px 3px rgba(0,0,0,.25)', lineHeight: 1.2 }}>{b.name || c.title}</span>
                </div>
              </Link>
              <div style={{ padding: 14, flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ fontWeight: 700, fontSize: 15, color: '#111827' }}>{c.finalized_at ? '🔒 ' : ''}{c.title}{c.edition_year ? <span style={{ marginLeft: 6, fontSize: 11, fontWeight: 800, color: '#3730A3', background: '#EEF2FF', borderRadius: 99, padding: '2px 7px' }}>{c.edition_year} оны дугаар</span> : null}</div>
                <div style={{ fontSize: 13, color: '#6B7280' }}>
                  {c.products_count ?? 0} {c.settings?.book && c.settings.book !== 'catalog' ? 'хэсэг' : 'бүтээгдэхүүн'} · {c.views || 0} үзэлт
                </div>
                <span style={{ alignSelf: 'flex-start', fontSize: 12, fontWeight: 700, padding: '3px 8px', borderRadius: 999, background: pub ? '#DCFCE7' : '#F3F4F6', color: pub ? '#15803D' : '#6B7280' }}>{pub ? 'Нийтэлсэн' : 'Ноорог'}</span>
                <div style={{ display: 'flex', gap: 8, marginTop: 'auto', paddingTop: 8 }}>
                  <Link href={`/dashboard/customer/catalogs/${c.id}`} style={{ flex: 1, textAlign: 'center', background: '#111827', color: '#fff', borderRadius: 10, padding: '8px 10px', fontSize: 13, fontWeight: 600, textDecoration: 'none' }}>Засах</Link>
                  {pub && <a href={publicUrl(c.slug)} target="_blank" rel="noopener noreferrer" style={{ flex: 1, textAlign: 'center', border: '1px solid #E5E7EB', color: '#111827', borderRadius: 10, padding: '8px 10px', fontSize: 13, fontWeight: 600, textDecoration: 'none' }}>Нээх</a>}
                  <button onClick={() => remove(c)} aria-label="Устгах" title="Устгах" style={{ border: '1px solid #FECACA', background: '#fff', color: '#B91C1C', borderRadius: 10, padding: '8px 10px', cursor: 'pointer' }}>✕</button>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
