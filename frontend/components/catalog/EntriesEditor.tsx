'use client'
/**
 * Хамтын номын хэсгүүд — нийтлэл/дурсамж, хүний намтар, фото цомог.
 *   Бүлэг сонгоход хэсгийн төрөл автоматаар; бичвэрийн үгийн тоо, зургийн тайлбар, гэр бүлийн холбоог
 *   стандартын дагуу шууд шалгаж, дутууг тодоор харуулна. Эзэн ба оролцогч хоёулаа ашиглана.
 */
import { useRef, useState } from 'react'
import { wordCount, type BookType, type CatalogGroup, type CatalogProduct, type CatalogSettings } from '@/lib/catalog/types'

const FONT = "'DM Sans','Segoe UI',system-ui,sans-serif"
const INP: React.CSSProperties = { width: '100%', padding: '9px 11px', borderRadius: 10, border: '1px solid #E5E7EB', fontSize: 14, background: '#fff', color: '#111827', boxSizing: 'border-box', fontFamily: FONT }
const LBL: React.CSSProperties = { fontSize: 12, fontWeight: 600, color: '#4B5563', display: 'block', marginBottom: 3 }
const BTN: React.CSSProperties = { border: '1px solid #E5E7EB', background: '#fff', color: '#111827', borderRadius: 10, padding: '7px 11px', fontSize: 13, fontWeight: 600, cursor: 'pointer' }
type Kind = 'article' | 'person' | 'album'
const KIND: Record<Kind, { add: string; title: string; icon: string }> = {
  article: { add: 'Нийтлэл, дурсамж', title: 'Гарчиг', icon: '📝' },
  person: { add: 'Хүний намтар', title: 'Овог нэр', icon: '👤' },
  album: { add: 'Фото цомог', title: 'Цомгийн нэр', icon: '🖼' },
}
const uid = () => 'e' + Math.random().toString(36).slice(2, 9)

export default function EntriesEditor({ entries, setEntries, upload, onError, groups, settings, readOnly, issues, max = 300 }: {
  entries: CatalogProduct[]
  setEntries: (fn: (l: CatalogProduct[]) => CatalogProduct[]) => void
  upload: (f: File) => Promise<string>
  onError: (e: string) => void
  groups: CatalogGroup[]
  settings: Pick<CatalogSettings, 'book' | 'words_min' | 'words_max' | 'min_images' | 'caption_required'>
  readOnly?: boolean
  issues: (p: CatalogProduct) => string[]
  max?: number
}) {
  const [open, setOpen] = useState<string | null>(entries[0]?.id || null)
  const [filter, setFilter] = useState('')
  const kindOf = (code?: string): Kind => groups.find((g) => g.code === code)?.kind || 'article'
  const add = (code: string) => {
    if (entries.length >= max) return onError(`${max}-аас олон хэсэг оруулах боломжгүй`)
    const kind = kindOf(code)
    const p: CatalogProduct = { id: uid(), sku: '', name: '', price: null, old_price: null, unit: '', category: groups.find((g) => g.code === code)?.name || '', description: '', image: '', images: [], group: code, kind, body: '', captions: [], attrs: {} }
    setEntries((l) => [...l, p]); setOpen(p.id)
  }
  const upd = (id: string, patch: Partial<CatalogProduct>) => setEntries((l) => l.map((p) => (p.id === id ? { ...p, ...patch } : p)))
  const move = (id: string, d: -1 | 1) => setEntries((l) => { const i = l.findIndex((p) => p.id === id), j = i + d; if (j < 0 || j >= l.length) return l; const n = [...l]; [n[i], n[j]] = [n[j], n[i]]; return n })
  const del = (id: string) => { if (confirm('Энэ хэсгийг устгах уу?')) setEntries((l) => l.filter((p) => p.id !== id)) }
  const people = [...new Set(entries.filter((p) => p.kind === 'person' && p.name.trim()).map((p) => p.name.trim()))]
  const shown = filter ? entries.filter((p) => p.group === filter) : entries
  const done = entries.filter((p) => p.name.trim() && !issues(p).length).length

  return (
    <div style={{ display: 'grid', gap: 10, fontFamily: FONT }}>
      <datalist id="book-people">{people.map((n) => <option key={n} value={n} />)}</datalist>
      {!readOnly && (
        <div style={{ display: 'grid', gap: 6 }}>
          <span style={LBL}>Шинэ хэсэг нэмэх — бүлгээ сонгоно уу:</span>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {groups.map((g) => <button key={g.code} type="button" style={BTN} onClick={() => add(g.code)}>{KIND[g.kind || 'article'].icon} {g.name}</button>)}
          </div>
        </div>
      )}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', fontSize: 12.5 }}>
        <select value={filter} onChange={(e) => setFilter(e.target.value)} style={{ ...INP, width: 'auto', padding: '5px 8px', fontSize: 12.5 }} aria-label="Бүлгээр шүүх">
          <option value="">Бүх бүлэг ({entries.length})</option>
          {groups.map((g) => <option key={g.code} value={g.code}>{g.name} ({entries.filter((p) => p.group === g.code).length})</option>)}
        </select>
        <span style={{ color: done === entries.length && entries.length ? '#15803D' : '#B45309', fontWeight: 700 }}>{done}/{entries.length} бүрэн</span>
      </div>
      {!entries.length && <div style={{ border: '1.5px dashed #D1D5DB', borderRadius: 12, padding: 18, textAlign: 'center', color: '#6B7280', fontSize: 13.5 }}>Одоогоор хэсэг алга. Дээрх бүлгээс сонгож нийтлэл, намтар, цомгоо нэмнэ үү.</div>}
      {shown.map((p) => {
        const is = p.name.trim() ? issues(p) : ['бөглөөгүй']
        const k = (p.kind as Kind) || 'article'
        const isOpen = open === p.id
        return (
          <div key={p.id} style={{ border: `1.5px solid ${is.length ? '#F59E0B' : '#BBF7D0'}`, borderRadius: 12, background: '#fff' }}>
            <button type="button" onClick={() => setOpen(isOpen ? null : p.id)} style={{ width: '100%', display: 'flex', gap: 10, alignItems: 'center', border: 0, background: 'transparent', padding: '10px 12px', cursor: 'pointer', textAlign: 'left', fontFamily: FONT, color: '#111827' }}>
              <span style={{ width: 44, height: 44, borderRadius: 8, background: p.image ? `#F3F4F6 url("${p.image}") center/cover` : '#F3F4F6', display: 'grid', placeItems: 'center', flex: '0 0 44px', fontSize: 18 }}>{p.image ? '' : KIND[k].icon}</span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <b style={{ display: 'block', fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name || `(${KIND[k].title} бичээгүй)`}</b>
                <span style={{ fontSize: 12, color: is.length ? '#B45309' : '#15803D' }}>{groups.find((g) => g.code === p.group)?.name || 'Бүлэггүй'} · {is.length ? `Дутуу: ${is.join(', ')}` : '✓ Бүрэн'}</span>
              </span>
              <span style={{ color: '#9CA3AF' }}>{isOpen ? '▲' : '▼'}</span>
            </button>
            {isOpen && (
              <fieldset disabled={readOnly} style={{ border: 0, margin: 0, padding: '0 12px 12px', display: 'grid', gap: 10 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8 }}>
                  <label><span style={LBL}>Бүлэг</span>
                    <select style={INP} value={p.group || ''} onChange={(e) => upd(p.id, { group: e.target.value, kind: kindOf(e.target.value), category: groups.find((g) => g.code === e.target.value)?.name || '' })}>
                      {groups.map((g) => <option key={g.code} value={g.code}>{g.name}</option>)}
                    </select>
                  </label>
                  {!readOnly && <span style={{ display: 'flex', gap: 4, alignItems: 'end' }}>
                    <button type="button" style={BTN} onClick={() => move(p.id, -1)} aria-label="Дээш">↑</button>
                    <button type="button" style={BTN} onClick={() => move(p.id, 1)} aria-label="Доош">↓</button>
                    <button type="button" style={{ ...BTN, color: '#B91C1C' }} onClick={() => del(p.id)} aria-label="Устгах">✕</button>
                  </span>}
                </div>
                <label><span style={LBL}>{KIND[k].title} *</span><input style={INP} value={p.name} maxLength={160} onChange={(e) => upd(p.id, { name: e.target.value })} placeholder={k === 'person' ? 'ж: Дамдины Батбаяр' : k === 'album' ? 'ж: 1970-аад оны дурсгалт зургууд' : 'ж: Миний анхны багш'} /></label>
                {k === 'person' ? <PersonFields p={p} upd={(a) => upd(p.id, { attrs: { ...p.attrs, ...a } })} /> : <ArticleFields p={p} book={settings.book} upd={(a) => upd(p.id, { attrs: { ...p.attrs, ...a } })} album={k === 'album'} />}
                <TextBody p={p} settings={settings} kind={k} onChange={(body) => upd(p.id, { body })} />
                <Photos p={p} kind={k} upload={upload} onError={onError} caption={settings.caption_required !== false} readOnly={readOnly}
                  onChange={(imgs, caps) => upd(p.id, { image: imgs[0] || '', images: imgs.slice(1), captions: caps })} />
              </fieldset>
            )}
          </div>
        )
      })}
    </div>
  )
}

function ArticleFields({ p, upd, book, album }: { p: CatalogProduct; upd: (a: CatalogProduct['attrs']) => void; book: BookType; album: boolean }) {
  const a = p.attrs || {}
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
      <label><span style={LBL}>{album ? 'Оруулсан' : 'Зохиогч *'}</span><input style={INP} value={a.author || ''} onChange={(e) => upd({ author: e.target.value })} placeholder="ж: Б.Сараа" /></label>
      <label><span style={LBL}>Албан тушаал, ажил</span><input style={INP} value={a.position || ''} onChange={(e) => upd({ position: e.target.value })} placeholder="ж: Ахлах багш" /></label>
      {book === 'anniversary' && <label><span style={LBL}>Төгссөн он, анги</span><input style={INP} value={a.class_of || ''} onChange={(e) => upd({ class_of: e.target.value })} placeholder="ж: 1985, 10б" /></label>}
      <label><span style={LBL}>Он, үе</span><input style={INP} value={a.year || ''} onChange={(e) => upd({ year: e.target.value })} placeholder="ж: 1970-аад он" /></label>
    </div>
  )
}

function PersonFields({ p, upd }: { p: CatalogProduct; upd: (a: CatalogProduct['attrs']) => void }) {
  const a = p.attrs || {}
  const F = (k: keyof NonNullable<CatalogProduct['attrs']>, l: string, ph = '', list = false) => (
    <label><span style={LBL}>{l}</span><input style={INP} value={a[k] || ''} list={list ? 'book-people' : undefined} onChange={(e) => upd({ [k]: e.target.value })} placeholder={ph} /></label>
  )
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8 }}>
        {F('born', 'Төрсөн он *', '1948')}{F('died', 'Нас барсан он', '')}{F('gen', 'Үе', 'ж: 2')}{F('birthplace', 'Төрсөн газар', 'ж: Дорноговь, Сайншанд')}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
        {F('father', 'Эцэг', 'Номд байгаа нэрээр нь', true)}{F('mother', 'Эх', '', true)}{F('spouse', 'Гэр бүл (эхнэр/нөхөр)', '', true)}{F('occupation', 'Мэргэжил, ажил', '')}
      </div>
      <div style={{ fontSize: 11.5, color: '#6B7280' }}>Эцэг, эхийн нэрийг номд бүртгэгдсэн нэрээр нь сонговол <b>ургийн мод</b> автоматаар холбогдоно.</div>
    </div>
  )
}

function TextBody({ p, settings, kind, onChange }: { p: CatalogProduct; settings: Pick<CatalogSettings, 'words_min' | 'words_max'>; kind: Kind; onChange: (s: string) => void }) {
  const w = wordCount(p.body)
  const min = kind === 'album' ? 0 : kind === 'person' ? Math.min(settings.words_min, 40) : settings.words_min
  const max = settings.words_max
  const ok = w >= min && w <= max
  return (
    <label>
      <span style={{ ...LBL, display: 'flex', justifyContent: 'space-between' }}>
        <span>{kind === 'person' ? 'Намтар *' : kind === 'album' ? 'Товч тайлбар' : 'Бичвэр *'}</span>
        <span style={{ color: ok ? '#15803D' : '#B45309' }}>{w} үг {min ? `(${min}–${max})` : `(≤${max})`}</span>
      </span>
      <textarea style={{ ...INP, minHeight: kind === 'album' ? 70 : 180, resize: 'vertical', lineHeight: 1.55 }} value={p.body || ''} onChange={(e) => onChange(e.target.value)}
        placeholder={kind === 'person' ? 'Хаана төрж өссөн, сурсан, ажилласан, гэр бүл, үр хүүхэд, гавьяа шагнал, ах дүүсийн дурсамж…' : 'Догол мөр бүрийн хооронд хоосон мөр үлдээнэ үү. Word-оос хуулж буулгаж болно.'} />
    </label>
  )
}

function Photos({ p, kind, upload, onError, caption, onChange, readOnly }: { p: CatalogProduct; kind: Kind; upload: (f: File) => Promise<string>; onError: (e: string) => void; caption: boolean; onChange: (imgs: string[], caps: string[]) => void; readOnly?: boolean }) {
  const imgs = [p.image, ...(p.images || [])].filter(Boolean)
  const caps = imgs.map((_, i) => p.captions?.[i] || '')
  const [busy, setBusy] = useState(0)
  const ref = useRef<HTMLInputElement>(null)
  const pick = async (files: FileList | null) => {
    if (!files?.length) return
    const list = [...files].slice(0, 9 - imgs.length)
    setBusy(list.length)
    const out = [...imgs], oc = [...caps]
    for (const f of list) {
      try { out.push(await upload(f)); oc.push('') } catch (e) { onError((e as Error).message) } finally { setBusy((b) => b - 1) }
    }
    onChange(out, oc)
    if (ref.current) ref.current.value = ''
  }
  const set = (i: number, cap: string) => { const c = [...caps]; c[i] = cap; onChange(imgs, c) }
  const rm = (i: number) => onChange(imgs.filter((_, j) => j !== i), caps.filter((_, j) => j !== i))
  const first = (i: number) => onChange([imgs[i], ...imgs.filter((_, j) => j !== i)], [caps[i], ...caps.filter((_, j) => j !== i)])
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      <span style={LBL}>{kind === 'person' ? 'Зураг (эхнийх нь хөрөг) *' : kind === 'album' ? 'Зургууд (2-оос дээш) *' : 'Зураг (эхнийх нь том гарна) *'} — {imgs.length}/9{caption ? ', зураг бүрт тайлбар заавал' : ''}</span>
      {imgs.map((src, i) => (
        <div key={src + i} style={{ display: 'grid', gridTemplateColumns: '72px 1fr auto', gap: 8, alignItems: 'center' }}>
          <span style={{ width: 72, height: 54, borderRadius: 6, background: `#F3F4F6 url("${src}") center/cover`, border: i === 0 ? '2px solid #D9531F' : '1px solid #E5E7EB' }} />
          <input style={{ ...INP, borderColor: caption && !caps[i].trim() ? '#F59E0B' : '#E5E7EB' }} value={caps[i]} maxLength={240} onChange={(e) => set(i, e.target.value)}
            placeholder={kind === 'person' ? 'ж: 1975 он, Сайншанд' : 'Хэн, хаана, хэзээ — ж: 1985 оны төгсөлтийн баяр'} aria-label={`${i + 1}-р зургийн тайлбар`} />
          {!readOnly && <span style={{ display: 'flex', gap: 4 }}>
            {i > 0 && <button type="button" style={{ ...BTN, padding: '5px 8px' }} onClick={() => first(i)} title="Эхний (гол) зураг болгох">★</button>}
            <button type="button" style={{ ...BTN, padding: '5px 8px', color: '#B91C1C' }} onClick={() => rm(i)} aria-label="Зураг хасах">✕</button>
          </span>}
        </div>
      ))}
      {!readOnly && imgs.length < 9 && (
        <label style={{ ...BTN, textAlign: 'center', borderStyle: 'dashed', padding: 10 }}>
          {busy ? `Хуулж байна… (${busy})` : '+ Зураг нэмэх (олноор сонгож болно)'}
          <input ref={ref} type="file" accept="image/*" multiple hidden onChange={(e) => pick(e.target.files)} />
        </label>
      )}
    </div>
  )
}
