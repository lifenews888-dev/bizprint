'use client'
/**
 * Байгууллагын батлагдсан загвар (PDF) ба стандарт:
 *  - PDF-ийн хуудас бүрийг бичвэрээр нь танин үүрэг автоматаар санал болгож ононо;
 *  - нүүр бүрт нэг цэгээс үүрэг сонгоно: яг байгаагаар орох / загвар (систем бөглөнө) / мастер / ашиглахгүй;
 *  - буруу оноолтыг (жишээ бараатай хуудсыг мастер болгох гэх мэт) анхааруулна;
 *  - каталогийн эцсийн дарааллыг харуулна; хуудсыг томоор харна.
 */
import { useEffect, useState } from 'react'
import TemplateMapper from './TemplateMapper'
import { EMPTY_ORG, EMPTY_TPL, INTRO_ROLES, PRODUCT_ROLES, type CatalogData, type OrgDesign } from '@/lib/catalog/types'
import { HINT_LABEL, applyHints, roleWarning } from '@/lib/catalog/orgclassify'

const ORANGE = '#D9531F'
const BTN: React.CSSProperties = { border: '1px solid #E5E7EB', background: '#fff', color: '#111827', borderRadius: 10, padding: '8px 12px', fontSize: 13, fontWeight: 600, cursor: 'pointer' }
const SEL: React.CSSProperties = { width: '100%', padding: '5px 6px', borderRadius: 8, border: '1px solid #E5E7EB', fontSize: 12, background: '#fff', color: '#111827' }

type Role = '' | 'cover' | 'back' | 'front' | 'end' | 'tpl_product' | 'tpl_intro' | 'master_odd' | 'master_even'
const ROLE: Record<Role, { l: string; c: string; d: string }> = {
  '': { l: 'Ашиглахгүй', c: '#9CA3AF', d: 'Каталогт орохгүй (төлөвлөгөө, лавлах хуудас г.м.)' },
  cover: { l: 'Нүүр', c: '#B91C1C', d: 'Каталогийн нүүр — яг байгаагаар' },
  front: { l: 'Удиртгал', c: '#7C3AED', d: 'Нүүрний дараа — мэндчилгээ, газрын зураг г.м. яг байгаагаар' },
  end: { l: 'Хавсралт', c: '#0E7490', d: 'Индексийн дараа, ар нүүрний өмнө — яг байгаагаар' },
  back: { l: 'Ар нүүр', c: '#B91C1C', d: 'Каталогийн ар нүүр — яг байгаагаар' },
  tpl_product: { l: 'Бүтээгдэхүүний загвар', c: ORANGE, d: 'Энэ нүүрийн дизайнаар бараа бүрийг систем бөглөнө' },
  tpl_intro: { l: 'Аймаг/дүүргийн загвар', c: '#C2410C', d: 'Аймаг/дүүрэг бүрийн танилцуулгыг энэ дизайнаар бөглөнө' },
  master_odd: { l: 'Мастер — сондгой', c: '#1D4ED8', d: 'Зөвхөн толгой, хөл, хүрээтэй ХООСОН хуудас' },
  master_even: { l: 'Мастер — тэгш', c: '#1D4ED8', d: 'Зөвхөн толгой, хөл, хүрээтэй ХООСОН хуудас' },
}
const GROUPS: [string, Role[]][] = [
  ['Каталогт яг байгаагаар', ['cover', 'front', 'end', 'back']],
  ['Загвар — систем мэдээллээр бөглөнө', ['tpl_product', 'tpl_intro']],
  ['Хоосон дэвсгэр', ['master_odd', 'master_even']],
]

export default function OrgDesignCard({ s, set }: { s: CatalogData['settings']; set: <K extends keyof CatalogData['settings']>(k: K, v: CatalogData['settings'][K]) => void }) {
  const o: OrgDesign = { ...EMPTY_ORG, ...(s.org || {}) }
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const [note, setNote] = useState('')
  const [view, setView] = useState(-1)
  const put = (patch: Partial<OrgDesign>) => set('org', { ...o, ...patch })
  const roleOf = (i: number): Role => (o.cover === i ? 'cover' : o.back === i ? 'back' : o.front.includes(i) ? 'front' : o.end.includes(i) ? 'end'
    : o.product_tpl.page === i ? 'tpl_product' : o.intro_tpl.page === i ? 'tpl_intro' : o.master_odd === i ? 'master_odd' : o.master_even === i ? 'master_even' : '')
  const setRole = (i: number, r: Role) => {
    const n: OrgDesign = { ...o, front: o.front.filter((x) => x !== i), end: o.end.filter((x) => x !== i) }
    for (const k of ['cover', 'back', 'master_odd', 'master_even'] as const) if (n[k] === i) n[k] = -1
    if (n.product_tpl.page === i) n.product_tpl = { ...n.product_tpl, page: -1 }
    if (n.intro_tpl.page === i) n.intro_tpl = { ...n.intro_tpl, page: -1 }
    if (r === 'front') n.front = [...n.front, i].sort((a, b) => a - b)
    else if (r === 'end') n.end = [...n.end, i].sort((a, b) => a - b)
    else if (r === 'tpl_product') n.product_tpl = { ...n.product_tpl, ...(o.pages[i].auto && o.product_tpl.page !== i ? o.pages[i].auto : {}), page: i }
    else if (r === 'tpl_intro') n.intro_tpl = { ...n.intro_tpl, ...(o.pages[i].auto && o.intro_tpl.page !== i ? o.pages[i].auto : {}), page: i }
    else if (r) n[r] = i
    set('org', n)
  }
  const load = async (f: File | undefined, kind: 'design' | 'standard') => {
    if (!f) return
    setErr(''); setNote('')
    try {
      const { pdfToPages } = await import('@/lib/catalog/orgpdf')
      const { uploadPrintFile } = await import('@/lib/print-upload')
      setBusy('PDF хуулж байна…')
      const pdf = await uploadPrintFile(f)
      const pages = await pdfToPages(f, (d, t) => setBusy(`Хуудас зураг болгож, танилт хийж байна ${d}/${t}…`))
      if (kind === 'design') {
        set('org', applyHints({ ...o, pdf: pdf.url, name: f.name, pages }, true))
        setNote(pages.some((p) => p.hint && p.hint !== 'other') ? 'Хуудас бүрийг бичвэрээр нь танин үүрэг автоматаар оноолоо — доор шалгаад шаардлагатай бол өөрчилнө үү.' : '')
      } else put({ standard_pdf: pdf.url, standard_name: f.name, standard_pages: pages })
    } catch (e) { setErr((e as Error).message) } finally { setBusy('') }
  }
  const auto = () => {
    if (!o.pages.some((p) => p.hint)) { setNote('Энэ PDF-ийг өмнөх хувилбараар оруулсан тул танилтын мэдээлэлгүй. «Загвар солих»-оор дахин оруулна уу.'); return }
    if (!confirm('Одоогийн үүргийг арилгаж, автоматаар дахин оноох уу? (Тэмдэглэсэн талбарууд хадгалагдахгүй)')) return
    set('org', applyHints(o, true)); setNote('Автоматаар дахин оноолоо.')
  }
  const clear = () => put({ pdf: '', name: '', pages: [], cover: -1, back: -1, front: [], end: [], master_odd: -1, master_even: -1, product_tpl: EMPTY_TPL, intro_tpl: EMPTY_TPL })

  const warns = o.pages.map((p, i) => roleWarning(p, roleOf(i)))
  const nWarn = warns.filter(Boolean).length

  return (
    <section style={{ border: `1px solid ${o.pages.length ? ORANGE : '#E5E7EB'}`, borderRadius: 12, padding: 12, display: 'grid', gap: 10, fontSize: 13 }}>
      <div>
        <b style={{ fontSize: 14 }}>Байгууллагын батлагдсан загвар, стандарт</b>
        <div style={{ color: '#6B7280' }}>Байгууллагын баталсан дизайн (Illustrator/InDesign-ээс гаргасан PDF)-ыг оруулахад систем хуудас бүрийг таньж үүрэг ононо: нүүр, мэндчилгээ, ар нүүр <b>яг байгаагаар</b> орж, бүтээгдэхүүн болон аймаг/дүүргийн жишээ хуудас <b>загвар</b> болж бодит мэдээллээр бөглөгдөнө. Хэвтээ дэлгэмэл PDF нүүр нүүрээр хуваагдана.</div>
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <label style={{ ...BTN, display: 'inline-block' }}>{o.pages.length ? 'Загвар солих (PDF)' : '+ Батлагдсан загвар (PDF)'}<input type="file" hidden accept="application/pdf,.pdf" disabled={!!busy} onChange={(e) => { load(e.target.files?.[0], 'design'); e.target.value = '' }} /></label>
        <label style={{ ...BTN, display: 'inline-block' }}>{o.standard_pages.length ? 'Стандарт солих (PDF)' : '+ Батлагдсан стандарт (PDF)'}<input type="file" hidden accept="application/pdf,.pdf" disabled={!!busy} onChange={(e) => { load(e.target.files?.[0], 'standard'); e.target.value = '' }} /></label>
        {busy && <span style={{ color: '#1D4ED8' }}>{busy}</span>}
      </div>
      {err && <div style={{ color: '#B91C1C' }}>{err}</div>}
      {note && <div style={{ background: '#EFF6FF', color: '#1E3A8A', borderRadius: 8, padding: '6px 10px' }}>{note}</div>}

      {o.pages.length > 0 && (
        <div style={{ display: 'grid', gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <b>«{o.name}» — {o.pages.length} нүүр</b>
            <span style={{ display: 'flex', gap: 6 }}>
              <button type="button" style={{ ...BTN, padding: '4px 10px' }} onClick={auto}>✨ Автоматаар оноох</button>
              <button type="button" style={{ ...BTN, padding: '4px 10px', color: '#B91C1C' }} onClick={() => { if (confirm('Загварыг хасах уу?')) clear() }}>Загвар хасах</button>
            </span>
          </div>
          <Sequence o={o} />
          {nWarn > 0 && <div style={{ background: '#FEF2F2', color: '#991B1B', borderRadius: 8, padding: '6px 10px' }}>⚠ {nWarn} нүүрний үүрэг эргэлзээтэй — улаан хүрээтэй нүүрийг шалгана уу.</div>}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(128px, 1fr))', gap: 10 }}>
            {o.pages.map((p, i) => {
              const r = roleOf(i), R = ROLE[r], w = warns[i]
              return (
                <div key={p.url + i} style={{ display: 'grid', gap: 4, alignContent: 'start', opacity: r ? 1 : 0.72 }}>
                  <button type="button" onClick={() => setView(i)} title="Томоор харах" aria-label={`${i + 1}-р нүүрийг томоор харах`}
                    style={{ position: 'relative', height: 168, padding: 0, background: `#F9FAFB url("${p.url}") center/contain no-repeat`, border: `2px solid ${w ? '#DC2626' : r ? R.c : '#E5E7EB'}`, borderRadius: 8, cursor: 'zoom-in' }}>
                    <span style={{ position: 'absolute', left: 4, top: 4, background: '#111827cc', color: '#fff', fontSize: 10.5, fontWeight: 700, borderRadius: 5, padding: '0 5px' }}>{i + 1}</span>
                    {r && <span style={{ position: 'absolute', left: 0, right: 0, bottom: 0, background: R.c, color: '#fff', fontSize: 10.5, fontWeight: 700, padding: '2px 4px', borderRadius: '0 0 6px 6px' }}>{R.l}</span>}
                  </button>
                  <select value={r} onChange={(e) => setRole(i, e.target.value as Role)} style={{ ...SEL, borderColor: w ? '#DC2626' : '#E5E7EB' }} aria-label={`${i + 1}-р нүүрийн үүрэг`}>
                    <option value="">— Ашиглахгүй</option>
                    {GROUPS.map(([g, rs]) => <optgroup key={g} label={g}>{rs.map((k) => <option key={k} value={k}>{ROLE[k].l}</option>)}</optgroup>)}
                  </select>
                  {p.hint && p.hint !== 'other' && <div title={p.why} style={{ fontSize: 10.5, color: '#6B7280', lineHeight: 1.25 }}>Танисан: {HINT_LABEL[p.hint]}</div>}
                  {w && <div style={{ fontSize: 10.5, color: '#B91C1C', lineHeight: 1.25 }}>{w}</div>}
                </div>
              )
            })}
          </div>
          <details style={{ fontSize: 12, color: '#6B7280' }}>
            <summary style={{ cursor: 'pointer' }}>Үүрэг тус бүрийн тайлбар</summary>
            <div style={{ display: 'grid', gap: 3, marginTop: 6 }}>
              {(Object.keys(ROLE) as Role[]).map((k) => <div key={k}><b style={{ color: ROLE[k].c }}>{ROLE[k].l}</b> — {ROLE[k].d}</div>)}
              <div>«Агуулга», «Каталогийн тухай» (тоо), «Индекс»-ийг систем бодит мэдээлэл, хуудасны дугаартай өөрөө гаргадаг тул загварын эдгээр хуудсыг «Ашиглахгүй» үлдээнэ.</div>
            </div>
          </details>
        </div>
      )}

      {o.pages.length > 0 && (
        <div style={{ display: 'grid', gap: 10, borderTop: '1px dashed #E5E7EB', paddingTop: 10 }}>
          <div>
            <b>Загварын нүүр дээр талбар тэмдэглэх</b>
            <div style={{ color: '#6B7280', fontSize: 12.5 }}>«Загвар» үүрэгтэй нүүр дээр бараа бүрийн хайрцаг, зураг, нэр, үнэ зэрэг талбарын байрлалыг зурна. Систем жишээ бичвэр, зургийг цагаанаар дарж, таны зурсан байрлалд бодит мэдээллийг бөглөнө — дизайн батлагдсанаараа үлдэнэ.</div>
          </div>
          <details open={o.product_tpl.page >= 0}>
            <summary style={{ cursor: 'pointer', fontWeight: 700 }}>Бүтээгдэхүүний нүүрний загвар {o.product_tpl.page >= 0 ? `— ${o.product_tpl.page + 1}-р нүүр, ${o.product_tpl.cards.length || 'хайрцаг зураагүй'}${o.product_tpl.cards.length ? ' бараа' : ''}` : ''}</summary>
            <div style={{ marginTop: 8 }}><TemplateMapper kind="product" pages={o.pages} tpl={o.product_tpl} roles={PRODUCT_ROLES} onChange={(t) => put({ product_tpl: t })} /></div>
          </details>
          <details open={o.intro_tpl.page >= 0}>
            <summary style={{ cursor: 'pointer', fontWeight: 700 }}>Аймаг/дүүргийн танилцуулга нүүрний загвар {o.intro_tpl.page >= 0 ? `— ${o.intro_tpl.page + 1}-р нүүр` : ''}</summary>
            <div style={{ marginTop: 8 }}><TemplateMapper kind="intro" pages={o.pages} tpl={o.intro_tpl} roles={INTRO_ROLES} onChange={(t) => put({ intro_tpl: t })} /></div>
          </details>
          {(o.product_tpl.page >= 0 && !o.product_tpl.cards.length) && <div style={{ color: '#B45309', fontSize: 12.5 }}>⚠ Бүтээгдэхүүний загварт барааны хайрцаг зураагүй байна — зурах хүртэл систем өөрийн бүтээгдэхүүний нүүрийг ашиглана.</div>}
        </div>
      )}

      {o.standard_pages.length > 0 && (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <span>✓ Стандарт: <a href={o.standard_pdf} target="_blank" rel="noopener noreferrer">«{o.standard_name}»</a> ({o.standard_pages.length} нүүр) — оролцогчдод харагдана</span>
          <button type="button" style={{ ...BTN, padding: '3px 8px', color: '#B91C1C' }} onClick={() => put({ standard_pdf: '', standard_name: '', standard_pages: [] })}>Хасах</button>
        </div>
      )}
      {view >= 0 && o.pages[view] && <Viewer o={o} i={view} setI={setView} role={roleOf(view)} setRole={(r) => setRole(view, r)} />}
    </section>
  )
}

/** Каталогийн эцсийн дараалал: байгууллагын хуудас (дугаартай) ба систем үүсгэх хэсгүүд */
function Sequence({ o }: { o: OrgDesign }) {
  const pg = (i: number) => `${i + 1}`
  const items: [string, string, boolean][] = [
    ['Нүүр', o.cover >= 0 ? pg(o.cover) : 'систем', o.cover >= 0],
    ...o.front.map((i): [string, string, boolean] => ['Удиртгал', pg(i), true]),
    ['Агуулга', 'систем', false],
    ['Каталогийн тухай', 'систем', false],
    ['Аймаг бүр: танилцуулга', o.intro_tpl.page >= 0 ? `${pg(o.intro_tpl.page)} загвар` : 'систем', o.intro_tpl.page >= 0],
    ['+ бүтээгдэхүүн', o.product_tpl.page >= 0 && o.product_tpl.cards.length ? `${pg(o.product_tpl.page)} загвар` : 'систем', o.product_tpl.page >= 0 && o.product_tpl.cards.length > 0],
    ['Индекс', 'систем', false],
    ...o.end.map((i): [string, string, boolean] => ['Хавсралт', pg(i), true]),
    ['Ар нүүр', o.back >= 0 ? pg(o.back) : 'систем', o.back >= 0],
  ]
  return (
    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center', fontSize: 11.5, background: '#F9FAFB', borderRadius: 8, padding: '6px 8px' }} aria-label="Каталогийн дараалал">
      <b style={{ marginRight: 4 }}>Дараалал:</b>
      {items.map(([l, v, org], k) => (
        <span key={k} style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
          {k > 0 && <span style={{ color: '#9CA3AF' }}>→</span>}
          <span style={{ border: `1px solid ${org ? ORANGE : '#E5E7EB'}`, background: org ? '#FFF7ED' : '#fff', borderRadius: 6, padding: '1px 6px' }}>{l} <span style={{ color: org ? ORANGE : '#9CA3AF' }}>({v})</span></span>
        </span>
      ))}
      {(o.master_odd >= 0 || o.master_even >= 0) && <span style={{ color: '#1D4ED8', marginLeft: 6 }}>· мастер: {[o.master_odd, o.master_even].filter((x) => x >= 0).map(pg).join(', ')}</span>}
    </div>
  )
}

function Viewer({ o, i, setI, role, setRole }: { o: OrgDesign; i: number; setI: (i: number) => void; role: Role; setRole: (r: Role) => void }) {
  const p = o.pages[i]
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setI(-1)
      else if (e.key === 'ArrowRight' && i < o.pages.length - 1) setI(i + 1)
      else if (e.key === 'ArrowLeft' && i > 0) setI(i - 1)
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [i, o.pages.length, setI])
  const w = roleWarning(p, role)
  return (
    <div role="dialog" aria-modal="true" aria-label={`${i + 1}-р нүүр`} onClick={() => setI(-1)}
      style={{ position: 'fixed', inset: 0, background: '#000000b3', zIndex: 1000, display: 'grid', placeItems: 'center', padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: '#fff', borderRadius: 12, padding: 12, display: 'grid', gap: 8, maxWidth: 'min(96vw, 900px)', maxHeight: '96vh', gridTemplateRows: 'auto 1fr auto' }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <b>{i + 1} / {o.pages.length}-р нүүр{p.hint && p.hint !== 'other' ? ` · танисан: ${HINT_LABEL[p.hint]}` : ''}</b>
          <span style={{ display: 'flex', gap: 6 }}>
            <button type="button" style={{ ...BTN, padding: '4px 10px' }} disabled={i === 0} onClick={() => setI(i - 1)} aria-label="Өмнөх">‹</button>
            <button type="button" style={{ ...BTN, padding: '4px 10px' }} disabled={i === o.pages.length - 1} onClick={() => setI(i + 1)} aria-label="Дараах">›</button>
            <button type="button" style={{ ...BTN, padding: '4px 10px' }} onClick={() => setI(-1)} aria-label="Хаах">✕</button>
          </span>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={p.url} alt={`${i + 1}-р нүүр`} style={{ maxWidth: '100%', maxHeight: '74vh', objectFit: 'contain', margin: '0 auto', border: '1px solid #E5E7EB' }} />
        <div style={{ display: 'grid', gap: 4 }}>
          <select value={role} onChange={(e) => setRole(e.target.value as Role)} style={{ ...SEL, fontSize: 13, padding: 8 }} aria-label="Энэ нүүрийн үүрэг">
            <option value="">— Ашиглахгүй</option>
            {GROUPS.map(([g, rs]) => <optgroup key={g} label={g}>{rs.map((k) => <option key={k} value={k}>{ROLE[k].l} — {ROLE[k].d}</option>)}</optgroup>)}
          </select>
          {p.why && <div style={{ fontSize: 12, color: '#6B7280' }}>Танилт: {p.why}</div>}
          {w && <div style={{ fontSize: 12, color: '#B91C1C' }}>⚠ {w}</div>}
        </div>
      </div>
    </div>
  )
}
