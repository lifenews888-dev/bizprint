'use client'
/** Хамтын номын тохиргоо: төрөл, бүлгүүд (нийтлэл/намтар/цомог), бичвэр ба зургийн стандарт */
import { BOOK_STYLES, BOOK_TYPES, bookGroups } from '@/lib/catalog/book'
import { SAMPLE_COVER, sampleEntries } from '@/lib/catalog/bookSamples'
import { BOOK_SIZES, type BookSize, type BookStyle, type BookType, type CatalogData, type CatalogGroup, type CatalogProduct } from '@/lib/catalog/types'

const ORANGE = '#D9531F'
const INP: React.CSSProperties = { width: '100%', padding: '7px 9px', borderRadius: 8, border: '1px solid #E5E7EB', fontSize: 13, background: '#fff', color: '#111827', boxSizing: 'border-box' }
const BTN: React.CSSProperties = { border: '1px solid #E5E7EB', background: '#fff', color: '#111827', borderRadius: 8, padding: '6px 10px', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }
type Set = <K extends keyof CatalogData['settings']>(k: K, v: CatalogData['settings'][K]) => void
const KINDS: [NonNullable<CatalogGroup['kind']>, string][] = [['article', '📝 Нийтлэл, дурсамж'], ['person', '👤 Хүний намтар'], ['album', '🖼 Фото цомог']]

/** Төрөл сонгоход тохирох бүлэг, стандартыг нэг дор тавина */
export function bookPresetSettings(t: BookType, style: BookStyle = 'classic'): Partial<CatalogData['settings']> {
  const b = BOOK_TYPES[t]
  if (t === 'catalog') return { book: 'catalog', template: 'classic', groups: [] }
  return { book: t, template: 'book', book_style: style, font: BOOK_STYLES[style].font, cover: style === 'modern' ? 'full' : style === 'heritage' ? 'frame' : 'split', multi: true, group_by: 'product', groups: bookGroups(t), words_min: b.words_min, words_max: b.words_max, min_images: b.min_images, caption_required: true, require_images: true, show_prices: false, ordering: false, detailed: false, quota: 0 }
}

/** Хэв маяг сонгох жижиг зурагтай товчнууд (нүүр ба бүлгийн нээлт) */
export function StylePicker({ value, onChange, book = 'anniversary' }: { value: BookStyle; onChange: (v: BookStyle) => void; book?: BookType }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
      {(Object.keys(BOOK_STYLES) as BookStyle[]).map((k) => (
        <button key={k} type="button" onClick={() => onChange(k)} aria-pressed={value === k}
          style={{ border: value === k ? `2px solid ${ORANGE}` : '1px solid #E5E7EB', borderRadius: 12, padding: 6, background: value === k ? '#FFF7ED' : '#fff', cursor: 'pointer', textAlign: 'left', color: '#111827' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/book-samples/style-${book === 'catalog' ? 'anniversary' : book}-${k}.jpg`} alt="" style={{ width: '100%', aspectRatio: '420 / 297', objectFit: 'cover', borderRadius: 8, background: '#F3F4F6', display: 'block' }} />
          <b style={{ display: 'block', fontSize: 13, marginTop: 5 }}>{BOOK_STYLES[k].name}</b>
          <span style={{ fontSize: 11.5, color: '#6B7280' }}>{BOOK_STYLES[k].hint}</span>
        </button>
      ))}
    </div>
  )
}

/** Номын хэмжээ: бүлгээр, харьцааг нь жижиг тэгш өнцөгтөөр харуулна */
export function SizePicker({ s, setMany }: { s: CatalogData['settings']; setMany: (p: Partial<CatalogData['settings']>) => void }) {
  const groups = [...new Set(Object.values(BOOK_SIZES).map((z) => z.group))]
  const cur = s.book_size || 'a4'
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      {groups.map((g) => (
        <div key={g} style={{ display: 'grid', gap: 4 }}>
          <span style={{ fontSize: 11.5, color: '#6B7280', fontWeight: 700 }}>{g}</span>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {(Object.keys(BOOK_SIZES) as BookSize[]).filter((k) => BOOK_SIZES[k].group === g).map((k) => {
              const z = BOOK_SIZES[k], on = cur === k
              const w = z.w || s.book_w || 170, h = z.h || s.book_h || 240, sc = 34 / Math.max(w, h)
              return (
                <button key={k} type="button" title={z.hint} aria-pressed={on} onClick={() => setMany({ book_size: k })}
                  style={{ display: 'flex', gap: 7, alignItems: 'center', border: on ? `2px solid ${ORANGE}` : '1px solid #E5E7EB', background: on ? '#FFF7ED' : '#fff', borderRadius: 10, padding: '5px 9px', cursor: 'pointer', color: '#111827' }}>
                  <span style={{ width: 36, height: 36, display: 'grid', placeItems: 'center' }}><span style={{ width: w * sc, height: h * sc, background: on ? ORANGE : '#CBD5E1', borderRadius: 2 }} /></span>
                  <span style={{ textAlign: 'left' }}><b style={{ display: 'block', fontSize: 12.5 }}>{z.label}</b><span style={{ fontSize: 10.5, color: '#6B7280' }}>{k === 'custom' ? z.hint : `${z.w}×${z.h} мм`}</span></span>
                </button>
              )
            })}
          </div>
        </div>
      ))}
      {cur === 'custom' && (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <label>Өргөн <input type="number" min={90} max={420} value={s.book_w} onChange={(e) => setMany({ book_w: Number(e.target.value) || 170 })} style={{ ...INP, width: 80 }} /></label>
          <label>Өндөр <input type="number" min={90} max={420} value={s.book_h} onChange={(e) => setMany({ book_h: Number(e.target.value) || 240 })} style={{ ...INP, width: 80 }} /></label>
          <span style={{ color: '#6B7280' }}>мм (тайралтын дараах эцсийн хэмжээ)</span>
        </div>
      )}
      <div style={{ fontSize: 11.5, color: '#6B7280' }}>Хэмжээ сольход бичвэрийн багана (1–3), захын зай, үсгийн хэмжээ, нурууны талын зай өөрөө тохирно. PDF нь 3 мм-ийн тайралтын нэмэлттэй гарна.</div>
    </div>
  )
}

export default function BookSettings({ s, set, setMany, locked, empty, addSample }: { s: CatalogData['settings']; set: Set; setMany: (p: Partial<CatalogData['settings']>) => void; locked?: boolean; empty?: boolean; addSample?: (list: CatalogProduct[], cover?: string) => void }) {
  const groups = s.groups || []
  const upd = (i: number, patch: Partial<CatalogGroup>) => set('groups', groups.map((g, j) => (j === i ? { ...g, ...patch } : g)))
  const move = (i: number, d: number) => { const j = i + d; if (j < 0 || j >= groups.length) return; const n = [...groups]; [n[i], n[j]] = [n[j], n[i]]; set('groups', n) }
  const add = () => { const used = new Set(groups.map((g) => g.code)); let c = groups.length + 1; while (used.has(String(c).padStart(2, '0'))) c++; set('groups', [...groups, { code: String(c).padStart(2, '0'), name: 'Шинэ бүлэг', about: '', kind: 'article' }]) }
  return (
    <section style={{ border: `1px solid ${ORANGE}`, background: '#FFF7ED', borderRadius: 12, padding: 12, display: 'grid', gap: 10, fontSize: 13 }}>
      <div>
        <b style={{ fontSize: 14 }}>{BOOK_TYPES[s.book].icon} {BOOK_TYPES[s.book].name} — бүлэг, стандарт</b>
        <div style={{ color: '#6B7280' }}>Бүлэг бүрт ямар төрлийн хэсэг орохыг (нийтлэл, хүний намтар, фото цомог) заана. Оролцогч бүр бүлгээ сонгож бичвэр, зургаа стандартын дагуу оруулна; систем бүлгийн нээлт, агуулга, {s.book === 'genealogy' ? 'ургийн мод, ' : ''}нэрийн индексийг өөрөө хийнэ.</div>
      </div>
      <fieldset disabled={locked} style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 10 }}>
        <div>
          <span style={{ fontSize: 12.5, fontWeight: 700 }}>Дизайны хэв маяг</span>
          <StylePicker book={s.book} value={s.book_style || 'classic'} onChange={(v) => setMany({ book_style: v, font: BOOK_STYLES[v].font, cover: v === 'modern' ? 'full' : v === 'heritage' ? 'frame' : 'split' })} />
        </div>
        <div>
          <span style={{ fontSize: 12.5, fontWeight: 700 }}>Номын хэмжээ</span>
          <SizePicker s={s} setMany={setMany} />
        </div>
        {addSample && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', background: '#fff', borderRadius: 10, padding: '8px 10px', border: '1px dashed #F3C9A8' }}>
            <span style={{ flex: 1, minWidth: 200, color: '#6B7280' }}>Жишээ агуулгаар номыг бүтэн харах — бүлэг бүрт хэр хэмжээний бичвэр, зураг орохыг харуулна. Дараа нь устгаж болно.</span>
            <button type="button" style={{ ...BTN, borderColor: ORANGE, color: ORANGE }} onClick={() => { if (empty || confirm('Одоогийн хэсгүүд дээр жишээ хэсгүүд нэмэх үү?')) addSample(sampleEntries(s.book), SAMPLE_COVER[s.book]) }}>✨ Жишээ агуулга нэмэх</button>
          </div>
        )}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {(['anniversary', 'genealogy', 'anthology'] as BookType[]).map((t) => (
            <button key={t} type="button" aria-pressed={s.book === t} onClick={() => { if (t !== s.book && confirm(`«${BOOK_TYPES[t].name}» болгож бүлгүүдийг шинэчлэх үү?`)) setMany(bookPresetSettings(t, s.book_style)) }}
              style={{ ...BTN, ...(s.book === t ? { borderColor: ORANGE, color: ORANGE, background: '#fff' } : {}) }}>{BOOK_TYPES[t].icon} {BOOK_TYPES[t].name}</button>
          ))}
        </div>
        <div style={{ display: 'grid', gap: 6 }}>
          {groups.map((g, i) => (
            <div key={g.code} style={{ display: 'grid', gridTemplateColumns: '28px 1fr 150px auto', gap: 6, alignItems: 'center', background: '#fff', border: '1px solid #F3E8DA', borderRadius: 10, padding: 6 }}>
              <b style={{ color: ORANGE, textAlign: 'center' }}>{i + 1}</b>
              <span style={{ display: 'grid', gap: 4 }}>
                <input style={{ ...INP, fontWeight: 700 }} value={g.name} onChange={(e) => upd(i, { name: e.target.value })} aria-label="Бүлгийн нэр" />
                <input style={INP} value={g.about || ''} onChange={(e) => upd(i, { about: e.target.value })} placeholder="Бүлгийн товч тайлбар (нээлтийн хуудсанд)" aria-label="Бүлгийн тайлбар" />
              </span>
              <select style={INP} value={g.kind || 'article'} onChange={(e) => upd(i, { kind: e.target.value as CatalogGroup['kind'] })} aria-label="Хэсгийн төрөл">
                {KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
              <span style={{ display: 'flex', gap: 3 }}>
                <button type="button" style={BTN} onClick={() => move(i, -1)} aria-label="Дээш">↑</button>
                <button type="button" style={BTN} onClick={() => move(i, 1)} aria-label="Доош">↓</button>
                <button type="button" style={{ ...BTN, color: '#B91C1C' }} onClick={() => { if (confirm(`«${g.name}» бүлгийг хасах уу?`)) set('groups', groups.filter((_, j) => j !== i)) }} aria-label="Хасах">✕</button>
              </span>
            </div>
          ))}
          <button type="button" style={{ ...BTN, justifySelf: 'start' }} onClick={add}>+ Бүлэг нэмэх</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
          <label><span style={{ fontSize: 12, fontWeight: 600 }}>Бичвэр — доод (үг)</span><input type="number" min={0} max={5000} style={INP} value={s.words_min} onChange={(e) => set('words_min', Math.max(0, Number(e.target.value) || 0))} /></label>
          <label><span style={{ fontSize: 12, fontWeight: 600 }}>Бичвэр — дээд (үг)</span><input type="number" min={50} max={5000} style={INP} value={s.words_max} onChange={(e) => set('words_max', Math.max(50, Number(e.target.value) || 50))} /></label>
          <label><span style={{ fontSize: 12, fontWeight: 600 }}>Хэсэг бүрт зураг (доод)</span><input type="number" min={1} max={4} style={INP} value={s.min_images} onChange={(e) => set('min_images', Math.max(1, Math.min(4, Number(e.target.value) || 1)))} /></label>
          <label><span style={{ fontSize: 12, fontWeight: 600 }}>Зургийн нягтрал (px)</span><input type="number" min={0} max={6000} step={100} style={INP} value={s.min_px} onChange={(e) => set('min_px', Math.max(0, Number(e.target.value) || 0))} /></label>
        </div>
        <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={s.caption_required} onChange={(e) => set('caption_required', e.target.checked)} /> Зураг бүрт тайлбар заавал (хэн, хаана, хэзээ)</label>
        <label style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}><input type="checkbox" checked={!!s.ai_photos} onChange={(e) => set('ai_photos', e.target.checked)} style={{ marginTop: 3 }} /> <span>🤖 Зургийг AI-аар таних — юуны зураг (хөрөг, бүлэг, барилга, баримт), аль үеийнх, дээрх бичгийг уншиж, тайлбар болон хэнийх болохыг санал болгоно. <span style={{ color: '#6B7280' }}>Зураг бүрт нэг л удаа, ойролцоогоор ₮5–10.</span></span></label>
        <div style={{ fontSize: 12, color: '#6B7280' }}>1 хуудас A4 ≈ 600–700 үг (2 багана). Хүний намтарт доод хэмжээ 40 үг хүртэл зөөлөрнө, фото цомогт бичвэр заавал биш.</div>
      </fieldset>
    </section>
  )
}
