'use client'
/**
 * Хамтын номын хэсгүүд — нийтлэл/дурсамж, хүний намтар, фото цомог.
 *   Бүлэг сонгоход хэсгийн төрөл автоматаар; бичвэрийн үгийн тоо, зургийн тайлбар, гэр бүлийн холбоог
 *   стандартын дагуу шууд шалгаж, дутууг тодоор харуулна. Эзэн ба оролцогч хоёулаа ашиглана.
 */
import { useRef, useState } from 'react'
import { wordCount, type BookType, type CatalogGroup, type CatalogProduct, type CatalogSettings } from '@/lib/catalog/types'
import { hamming, photoMeta, type PhotoMeta } from '@/lib/catalog/photoMeta'
import { captionFromName, confident, rankEntries, type Match } from '@/lib/catalog/photoMatch'
import type { FaceSuggestion } from '@/lib/catalog/faces'
import { downscale, ERA_LABEL, KIND_LABEL, suggestCaption, type Vision, type VisionResult } from '@/lib/catalog/vision'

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
type Photo = { src: string; cap: string; meta?: PhotoMeta }
const photosOf = (p: CatalogProduct): Photo[] => [p.image, ...(p.images || [])].map((src, i) => ({ src, cap: p.captions?.[i] || '', meta: p.photo_meta?.[i] })).filter((x) => x.src)
const withPhotos = (ph: Photo[]): Partial<CatalogProduct> => ({ image: ph[0]?.src || '', images: ph.slice(1).map((x) => x.src), captions: ph.map((x) => x.cap), photo_meta: ph.map((x) => x.meta || { w: 0, h: 0 }) })
/** Номд аль хэдийн байгаа зурагтай давхардсан эсэх (dHash ≤ 5 бит ялгаа) */
function dupOf(meta: PhotoMeta, entries: CatalogProduct[]): string {
  if (!meta.hash) return ''
  for (const e of entries) if (photosOf(e).some((x) => x.meta?.hash && hamming(x.meta.hash, meta.hash!) <= 5)) return e.name || 'нэргүй хэсэг'
  return ''
}
/** Файлыг уншиж (мета), давхардлыг шалгаад хуулна */
/** AI таних алдааг нэг л удаа харуулна (зураг бүрт давтахгүй) */
let visionErrShown = 0
let onVisionErr: (m: string) => void = () => {}
function visionErr(e: unknown) {
  if (Date.now() - visionErrShown < 60_000) return
  visionErrShown = Date.now()
  onVisionErr('🤖 ' + ((e as Error)?.message || 'Зураг таних амжилтгүй') + ' — зураг AI-гүйгээр орлоо')
}
async function intake(f: File, entries: CatalogProduct[], upload: (f: File) => Promise<string>, vision?: Vision): Promise<{ ph?: Photo; dup?: string; v?: VisionResult }> {
  let meta: PhotoMeta = { w: 0, h: 0 }
  try { meta = await photoMeta(f) } catch { /* */ }
  const dup = dupOf(meta, entries)
  if (dup) return { dup }
  const [src, v] = await Promise.all([upload(f), vision ? downscale(f).then((im) => vision(im, f.name, entries)).catch((e) => { visionErr(e); return undefined }) : Promise.resolve(undefined)])
  if (v) meta = { ...meta, ai: { kind: v.kind, people: v.people, era: v.era, text: v.text } }
  return { ph: { src, cap: captionFromName(f.name, meta.date) || (v ? suggestCaption(v) : ''), meta }, v }
}
const aiLine = (m?: PhotoMeta) => (m?.ai ? `🤖 ${KIND_LABEL[m.ai.kind] || m.ai.kind}${m.ai.people > 1 ? ` (${m.ai.people} хүн)` : ''}${m.ai.era ? ` · ${ERA_LABEL(m.ai.era)}` : ''}${m.ai.text ? ` · бичиг: «${m.ai.text.slice(0, 60)}»` : ''}` : '')
interface Inbox { key: string; ph: Photo; name: string; sugg: Match[]; pick: string }

export default function EntriesEditor({ entries, setEntries, upload, onError, groups, settings, readOnly, issues, max = 300, vision }: {
  entries: CatalogProduct[]
  setEntries: (fn: (l: CatalogProduct[]) => CatalogProduct[]) => void
  upload: (f: File) => Promise<string>
  onError: (e: string) => void
  groups: CatalogGroup[]
  settings: Pick<CatalogSettings, 'book' | 'words_min' | 'words_max' | 'min_images' | 'caption_required' | 'min_px'>
  readOnly?: boolean
  issues: (p: CatalogProduct) => string[]
  max?: number
  /** Зураг таних AI (асаалттай үед) */
  vision?: Vision
}) {
  onVisionErr = onError
  const [open, setOpen] = useState<string | null>(entries[0]?.id || null)
  const [filter, setFilter] = useState('')
  const [inbox, setInbox] = useState<Inbox[]>([])
  const [bulk, setBulk] = useState('')
  const bulkRef = useRef<HTMLInputElement>(null)
  const attach = (id: string, ph: Photo) => setEntries((l) => l.map((p) => (p.id === id ? { ...p, ...withPhotos([...photosOf(p), ph].slice(0, 9)) } : p)))
  const bulkPick = async (files: FileList | null) => {
    if (!files?.length) return
    const list = [...files].slice(0, 200)
    let auto = 0, ask = 0, dup = 0, fail = 0
    const seen: CatalogProduct[] = [...entries]
    for (let i = 0; i < list.length; i++) {
      const f = list[i]
      setBulk(`Уншиж, хуулж байна ${i + 1}/${list.length}…`)
      try {
        const r = await intake(f, seen, upload, vision)
        if (r.dup) { dup++; continue }
        const ph = r.ph!
        seen.push({ id: 'tmp' + i, name: f.name, sku: '', price: null, old_price: null, unit: '', category: '', description: '', image: ph.src, photo_meta: [ph.meta!] })
        let sugg = rankEntries(f.name + ' ' + ph.cap, entries)
        // AI-ийн санал: файлын нэрээр тодорхойгүй үед
        if (r.v?.entry && !confident(sugg)) sugg = [{ id: r.v.entry, score: Math.round(r.v.confidence * 100) / 100 }, ...sugg.filter((m) => m.id !== r.v!.entry)]
        if (confident(sugg) || (r.v?.entry && r.v.confidence >= 0.85 && sugg[0]?.id === r.v.entry)) { attach(sugg[0].id, ph); auto++ }
        else { setInbox((b) => [...b, { key: ph.src, ph, name: f.name, sugg, pick: sugg[0]?.id || '' }]); ask++ }
      } catch (e) { fail++; onError((e as Error).message) }
    }
    setBulk(`✓ ${auto} зураг өөрөө оноогдлоо${ask ? ` · ${ask} нь тодруулах жагсаалтад` : ''}${dup ? ` · ${dup} давхар зураг алгаслаа` : ''}${fail ? ` · ${fail} алдаатай` : ''}`)
    if (bulkRef.current) bulkRef.current.value = ''
  }
  /** Өмнө оруулсан зургуудыг AI-аар таних (тайлбаргүйд санал бөглөнө) */
  const recognizeAll = async () => {
    if (!vision) return
    const todo = entries.flatMap((p) => photosOf(p).map((ph, i) => ({ p, ph, i })).filter((x) => !x.ph.meta?.ai && !x.ph.src.startsWith('/book-samples/')))
    if (!todo.length) { setBulk('Бүх зураг аль хэдийн танигдсан байна'); return }
    if (!confirm(`${todo.length} зургийг AI-аар таних уу? (зураг бүрт нэг удаа, хямд зардалтай)`)) return
    let n = 0
    for (const t of todo) {
      setBulk(`🤖 Таньж байна ${++n}/${todo.length}…`)
      try {
        const v = await vision(await downscale(t.ph.src), t.ph.src.split('/').pop() || '', entries)
        setEntries((l) => l.map((p) => {
          if (p.id !== t.p.id) return p
          const ph = photosOf(p).map((x, j) => (j === t.i ? { ...x, cap: x.cap || suggestCaption(v), meta: { ...(x.meta || { w: 0, h: 0 }), ai: { kind: v.kind, people: v.people, era: v.era, text: v.text } } } : x))
          return { ...p, ...withPhotos(ph) }
        }))
      } catch (e) { onError((e as Error).message); break }
    }
    setBulk(`✓ ${n} зураг танигдлаа — тайлбаргүй зурагт санал бөглөгдсөн, шалгаад засна уу`)
  }
  const [faces, setFaces] = useState<FaceSuggestion[] | null>(null)
  const findFaces = async () => {
    if (!confirm('Номын зургуудаас хүмүүсийг нүүрээр нь таньж, намтартай нь холбох уу?\n\nЗөвхөн энэ номын зургуудын хооронд, таны хөтөч дээр ажиллана — зураг гадагш илгээгдэхгүй. Анх удаа ≈6MB загвар ачаална.')) return
    setBulk('👤 Нүүр таних загвар ачаалж байна…')
    try {
      const { findPeople } = await import('@/lib/catalog/faces')
      const r = await findPeople(entries, (d, t) => setBulk(`👤 Зургуудыг шалгаж байна ${d}/${t}…`))
      setFaces(r); setBulk(r.length ? `👤 ${r.length} санал олдлоо — доор баталгаажуулна уу` : '👤 Намтрын хүмүүс бусад зурагт олдсонгүй')
    } catch (e) { setBulk(''); onError('Нүүр таних загвар ачаалж чадсангүй: ' + (e as Error).message) }
  }
  const tagFace = (s: FaceSuggestion) => {
    setEntries((l) => l.map((p) => {
      if (p.id !== s.entryId) return p
      const ph = photosOf(p).map((x, j) => (j === s.photo ? { ...x, cap: x.cap && !x.cap.includes(s.person) ? `${x.cap} — ${s.person}` : x.cap || s.person, meta: { ...(x.meta || { w: 0, h: 0 }), people: [...new Set([...(x.meta?.people || []), s.person])] } } : x))
      return { ...p, ...withPhotos(ph) }
    }))
    setFaces((f) => (f || []).filter((x) => !(x.entryId === s.entryId && x.photo === s.photo && x.personId === s.personId)))
  }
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
      {!readOnly && entries.length > 0 && (
        <div style={{ border: '1px dashed #93C5FD', background: '#EFF6FF', borderRadius: 12, padding: '10px 12px', display: 'grid', gap: 6, fontSize: 12.5 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <label style={{ ...BTN, borderColor: '#1D4ED8', color: '#1D4ED8', background: '#fff' }}>📥 Зургуудыг бөөнөөр оруулах
              <input ref={bulkRef} type="file" accept="image/*" multiple hidden onChange={(e) => bulkPick(e.target.files)} />
            </label>
            {vision && <button type="button" style={{ ...BTN, background: '#fff' }} onClick={recognizeAll}>🤖 Бүх зургийг таних</button>}
            {entries.some((p) => p.kind === 'person' && p.image) && <button type="button" style={{ ...BTN, background: '#fff' }} onClick={findFaces}>👤 Нүүрээр холбох</button>}
            <span style={{ color: '#1E3A8A', flex: 1, minWidth: 200 }}>Файлыг <b>хүний нэр, анги, он</b>-оор нэрлэвэл (ж: <code>Дорж_1975.jpg</code>, <code>10б_1985.jpg</code>) систем тохирох хэсэгт нь өөрөө оноож, тайлбарыг нь бөглөнө. Давхар зургийг алгасна.</span>
          </div>
          {bulk && <div style={{ color: '#1D4ED8', fontWeight: 700 }}>{bulk}</div>}
        </div>
      )}
      {faces && faces.length > 0 && (
        <div style={{ border: '1.5px solid #8B5CF6', background: '#F5F3FF', borderRadius: 12, padding: 10, display: 'grid', gap: 8 }}>
          <span style={{ display: 'flex', justifyContent: 'space-between' }}><b style={{ fontSize: 13.5 }}>👤 Нүүрээр олсон ({faces.length}) — баталсан зураг тухайн хүний намтарт «бусад зураг» болж орно</b>
            <button type="button" style={{ ...BTN, padding: '3px 8px' }} onClick={() => setFaces(null)}>Хаах</button></span>
          {faces.slice(0, 30).map((f) => {
            const owner = entries.find((p) => p.id === f.entryId)
            return (
              <div key={f.entryId + f.photo + f.personId} style={{ display: 'flex', gap: 8, alignItems: 'center', background: '#fff', borderRadius: 10, padding: 6 }}>
                <span style={{ width: 64, height: 48, borderRadius: 6, background: `#F3F4F6 url("${f.src}") center/cover`, flex: '0 0 64px' }} />
                <span style={{ flex: 1, fontSize: 12.5 }}>Энэ зурагт <b>{f.person}</b> байх уу? <span style={{ color: '#6B7280' }}>({Math.round(f.score * 100)}% · «{owner?.name}» хэсгийн {f.photo + 1}-р зураг)</span></span>
                <button type="button" style={{ ...BTN, padding: '5px 10px', background: '#111827', color: '#fff' }} onClick={() => tagFace(f)}>Тийм</button>
                <button type="button" style={{ ...BTN, padding: '5px 10px' }} onClick={() => setFaces((x) => (x || []).filter((y) => y !== f))}>Үгүй</button>
              </div>
            )
          })}
        </div>
      )}
      {inbox.length > 0 && (
        <div style={{ border: '1.5px solid #F59E0B', background: '#FFFBEB', borderRadius: 12, padding: 10, display: 'grid', gap: 8 }}>
          <b style={{ fontSize: 13.5 }}>🔎 Тодруулах ({inbox.length}) — эдгээр зураг аль хэсэгт хамаарах нь тодорхойгүй байна</b>
          {inbox.map((it) => (
            <div key={it.key} style={{ display: 'grid', gridTemplateColumns: '72px 1fr', gap: 8, alignItems: 'start', background: '#fff', borderRadius: 10, padding: 6 }}>
              <span style={{ width: 72, height: 54, borderRadius: 6, background: `#F3F4F6 url("${it.ph.src}") center/cover` }} />
              <div style={{ display: 'grid', gap: 5 }}>
                <span style={{ fontSize: 11.5, color: '#6B7280' }}>{it.name}{it.ph.meta?.date ? ` · ${it.ph.meta.date}` : ''}{it.ph.meta?.old ? ' · хуучин зураг' : ''}{it.ph.meta?.ai ? <><br />{aiLine(it.ph.meta)}</> : null}</span>
                <select value={it.pick} onChange={(e) => setInbox((b) => b.map((x) => (x.key === it.key ? { ...x, pick: e.target.value } : x)))} style={{ ...INP, padding: '6px 8px', fontSize: 13 }} aria-label="Аль хэсэгт">
                  <option value="">— Хэсэг сонгох —</option>
                  {it.sugg.length > 0 && <optgroup label="Санал">{it.sugg.slice(0, 3).map((m) => <option key={m.id} value={m.id}>{entries.find((p) => p.id === m.id)?.name} ({Math.round(m.score * 100)}%)</option>)}</optgroup>}
                  <optgroup label="Бүх хэсэг">{entries.map((p) => <option key={p.id} value={p.id}>{p.name || '(нэргүй)'}</option>)}</optgroup>
                </select>
                <input value={it.ph.cap} onChange={(e) => setInbox((b) => b.map((x) => (x.key === it.key ? { ...x, ph: { ...x.ph, cap: e.target.value } } : x)))} placeholder="Тайлбар: хэн, хаана, хэзээ" style={{ ...INP, padding: '6px 8px', fontSize: 13 }} aria-label="Тайлбар" />
                <span style={{ display: 'flex', gap: 6 }}>
                  <button type="button" disabled={!it.pick} style={{ ...BTN, padding: '5px 10px', background: it.pick ? '#111827' : '#F3F4F6', color: it.pick ? '#fff' : '#9CA3AF' }} onClick={() => { attach(it.pick, it.ph); setInbox((b) => b.filter((x) => x.key !== it.key)) }}>✓ Оноох</button>
                  <button type="button" style={{ ...BTN, padding: '5px 10px', color: '#B91C1C' }} onClick={() => setInbox((b) => b.filter((x) => x.key !== it.key))}>Хасах</button>
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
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
                <Photos p={p} kind={k} upload={upload} onError={onError} caption={settings.caption_required !== false} readOnly={readOnly} minPx={settings.min_px || 0} all={entries} vision={vision}
                  onChange={(ph) => upd(p.id, withPhotos(ph))} />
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

function Photos({ p, kind, upload, onError, caption, onChange, readOnly, minPx, all, vision }: { p: CatalogProduct; kind: Kind; upload: (f: File) => Promise<string>; onError: (e: string) => void; caption: boolean; onChange: (ph: Photo[]) => void; readOnly?: boolean; minPx: number; all: CatalogProduct[]; vision?: Vision }) {
  const ph = photosOf(p)
  const [busy, setBusy] = useState(0)
  const ref = useRef<HTMLInputElement>(null)
  const pick = async (files: FileList | null) => {
    if (!files?.length) return
    const list = [...files].slice(0, 9 - ph.length)
    setBusy(list.length)
    const out = [...ph]
    for (const f of list) {
      try {
        const r = await intake(f, all, upload, vision)
        if (r.dup) onError(`«${f.name}» зураг «${r.dup}» хэсэгт орсон зурагтай давхардаж байна — алгаслаа`)
        else out.push(r.ph!)
      } catch (e) { onError((e as Error).message) } finally { setBusy((b) => b - 1) }
    }
    onChange(out)
    if (ref.current) ref.current.value = ''
  }
  const set = (i: number, cap: string) => onChange(ph.map((x, j) => (j === i ? { ...x, cap } : x)))
  const rm = (i: number) => onChange(ph.filter((_, j) => j !== i))
  const first = (i: number) => onChange([ph[i], ...ph.filter((_, j) => j !== i)])
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      <span style={LBL}>{kind === 'person' ? 'Зураг (эхнийх нь хөрөг) *' : kind === 'album' ? 'Зургууд (2-оос дээш) *' : 'Зураг (эхнийх нь том гарна) *'} — {ph.length}/9{caption ? ', зураг бүрт тайлбар заавал' : ''}. Бичвэр дотор <code>[зураг 2]</code> гэж бичвэл тэр зураг яг тэнд гарна.</span>
      {ph.map((x, i) => {
        const m = x.meta, small = !!(m?.w && minPx && Math.max(m.w, m.h) < minPx)
        return (
          <div key={x.src + i} style={{ display: 'grid', gridTemplateColumns: '72px 1fr auto', gap: 8, alignItems: 'center' }}>
            <span style={{ position: 'relative', width: 72, height: 54, borderRadius: 6, background: `#F3F4F6 url("${x.src}") center/cover`, border: i === 0 ? '2px solid #D9531F' : '1px solid #E5E7EB' }}>
              <span style={{ position: 'absolute', left: 2, top: 2, background: '#111827cc', color: '#fff', fontSize: 9.5, fontWeight: 700, borderRadius: 4, padding: '0 4px' }}>{i + 1}</span>
            </span>
            <span style={{ display: 'grid', gap: 3 }}>
              <input style={{ ...INP, borderColor: caption && !x.cap.trim() ? '#F59E0B' : '#E5E7EB' }} value={x.cap} maxLength={240} onChange={(e) => set(i, e.target.value)}
                placeholder={kind === 'person' ? 'ж: 1975 он, Сайншанд' : 'Хэн, хаана, хэзээ — ж: 1985 оны төгсөлтийн баяр'} aria-label={`${i + 1}-р зургийн тайлбар`} />
              {m && (m.w > 0 || m.date || m.old || m.ai || m.people?.length) && <span style={{ fontSize: 10.5, color: small ? '#B45309' : '#6B7280' }}>
                {m.w > 0 ? `${m.w}×${m.h}px` : ''}{small ? ' — нягтрал бага, жижиг гарна' : ''}{m.date ? ` · ${m.date}` : ''}{m.lat != null ? ' · 📍 байршилтай' : ''}{m.old ? ' · хуучин зураг' : ''}
                {m.ai ? <><br />{aiLine(m)}</> : null}{m.people?.length ? <><br />👤 {m.people.join(', ')}</> : null}
              </span>}
            </span>
            {!readOnly && <span style={{ display: 'flex', gap: 4 }}>
              {i > 0 && <button type="button" style={{ ...BTN, padding: '5px 8px' }} onClick={() => first(i)} title="Эхний (гол) зураг болгох">★</button>}
              <button type="button" style={{ ...BTN, padding: '5px 8px', color: '#B91C1C' }} onClick={() => rm(i)} aria-label="Зураг хасах">✕</button>
            </span>}
          </div>
        )
      })}
      {!readOnly && ph.length < 9 && (
        <label style={{ ...BTN, textAlign: 'center', borderStyle: 'dashed', padding: 10 }}>
          {busy ? `Хуулж байна… (${busy})` : '+ Зураг нэмэх (олноор сонгож болно)'}
          <input ref={ref} type="file" accept="image/*" multiple hidden onChange={(e) => pick(e.target.files)} />
        </label>
      )}
    </div>
  )
}
