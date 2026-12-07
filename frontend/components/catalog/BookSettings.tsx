'use client'
/** Хамтын номын тохиргоо: төрөл, бүлгүүд (нийтлэл/намтар/цомог), бичвэр ба зургийн стандарт */
import { BOOK_STYLES, BOOK_TYPES, bookGroups } from '@/lib/catalog/book'
import { SAMPLE_COVER, sampleEntries } from '@/lib/catalog/bookSamples'
import type { BookStyle, BookType, CatalogData, CatalogGroup, CatalogProduct } from '@/lib/catalog/types'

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
export function StylePicker({ value, onChange }: { value: BookStyle; onChange: (v: BookStyle) => void }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
      {(Object.keys(BOOK_STYLES) as BookStyle[]).map((k) => (
        <button key={k} type="button" onClick={() => onChange(k)} aria-pressed={value === k}
          style={{ border: value === k ? `2px solid ${ORANGE}` : '1px solid #E5E7EB', borderRadius: 12, padding: 6, background: value === k ? '#FFF7ED' : '#fff', cursor: 'pointer', textAlign: 'left', color: '#111827' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/book-samples/style-${k}.png`} alt="" style={{ width: '100%', aspectRatio: '420 / 297', objectFit: 'cover', borderRadius: 8, background: '#F3F4F6', display: 'block' }} />
          <b style={{ display: 'block', fontSize: 13, marginTop: 5 }}>{BOOK_STYLES[k].name}</b>
          <span style={{ fontSize: 11.5, color: '#6B7280' }}>{BOOK_STYLES[k].hint}</span>
        </button>
      ))}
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
          <StylePicker value={s.book_style || 'classic'} onChange={(v) => setMany({ book_style: v, font: BOOK_STYLES[v].font, cover: v === 'modern' ? 'full' : v === 'heritage' ? 'frame' : 'split' })} />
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
        <div style={{ fontSize: 12, color: '#6B7280' }}>1 хуудас A4 ≈ 600–700 үг (2 багана). Хүний намтарт доод хэмжээ 40 үг хүртэл зөөлөрнө, фото цомогт бичвэр заавал биш.</div>
      </fieldset>
    </section>
  )
}
