'use client'
/**
 * Байгууллагын батлагдсан загварын жишээ нүүр дээр талбар тэмдэглэх:
 *   хулганаар (эсвэл хуруугаар) тэгш өнцөгт зурж, «Зураг», «Нэр», «Үнэ», «QR» гэх мэт үүрэг ононо.
 *   Бүтээгдэхүүний нүүрэнд эхлээд бараа бүрийн «хайрцаг»-ийг зурж, талбаруудыг зөвхөн 1-р барааны хайрцаг дотор зурна —
 *   систем бусад хайрцагт ижил байрлалаар хуулна. Систем каталог гаргахдаа яг эдгээр байрлалд мэдээллийг бөглөнө.
 */
import { useRef, useState } from 'react'
import type { OrgPage, OrgTemplate, TplRect } from '@/lib/catalog/types'

const BTN: React.CSSProperties = { border: '1px solid #E5E7EB', background: '#fff', color: '#111827', borderRadius: 8, padding: '5px 9px', fontSize: 12, fontWeight: 600, cursor: 'pointer' }

const pct = (v: number) => `${v * 100}%`
function R({ r, color, text, dashed, faint, onClick, active }: { r: TplRect; color: string; text: string; dashed?: boolean; faint?: boolean; onClick?: () => void; active?: boolean }) {
  return (
    <div onPointerDown={onClick ? (e) => { e.stopPropagation(); onClick() } : undefined}
      style={{ position: 'absolute', left: pct(r.x), top: pct(r.y), width: pct(r.w), height: pct(r.h), border: `${active ? 2.5 : 1.5}px ${dashed ? 'dashed' : 'solid'} ${color}`, background: faint ? 'transparent' : `${color}22`, opacity: faint ? 0.45 : 1, pointerEvents: onClick ? 'auto' : 'none', cursor: onClick ? 'pointer' : undefined, boxSizing: 'border-box' }}>
      <span style={{ position: 'absolute', left: 0, top: 0, fontSize: 9.5, fontWeight: 700, background: color, color: '#fff', padding: '0 3px', lineHeight: '13px', whiteSpace: 'nowrap', maxWidth: '100%', overflow: 'hidden' }}>{text}</span>
    </div>
  )
}

export default function TemplateMapper({ pages, tpl, roles, kind, onChange }: {
  pages: OrgPage[]; tpl: OrgTemplate; roles: [string, string][]; kind: 'product' | 'intro'; onChange: (t: OrgTemplate) => void
}) {
  const [role, setRole] = useState(roles[0][0])
  const [draft, setDraft] = useState<TplRect | null>(null)
  const [sel, setSel] = useState<{ t: 'card' | 'field'; i: number } | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const start = useRef<{ x: number; y: number } | null>(null)
  const pg = tpl.page >= 0 ? pages[tpl.page] : null
  const label = (r: string) => roles.find((x) => x[0] === r)?.[1] || r

  const pos = (e: React.PointerEvent) => {
    const b = box.current!.getBoundingClientRect()
    return { x: Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)), y: Math.max(0, Math.min(1, (e.clientY - b.top) / b.height)) }
  }
  const down = (e: React.PointerEvent) => { if (!pg) return; box.current?.setPointerCapture?.(e.pointerId); start.current = pos(e); setDraft({ ...start.current, w: 0, h: 0 }); setSel(null) }
  const move = (e: React.PointerEvent) => {
    if (!start.current) return
    const p = pos(e), s = start.current
    setDraft({ x: Math.min(s.x, p.x), y: Math.min(s.y, p.y), w: Math.abs(p.x - s.x), h: Math.abs(p.y - s.y) })
  }
  const upEv = () => {
    const d = draft
    start.current = null; setDraft(null)
    if (!d || d.w < 0.01 || d.h < 0.008) return
    const r = { x: +d.x.toFixed(4), y: +d.y.toFixed(4), w: +d.w.toFixed(4), h: +d.h.toFixed(4) }
    if (role === 'card') onChange({ ...tpl, cards: [...tpl.cards, r] })
    else onChange({ ...tpl, fields: [...tpl.fields.filter((f) => f.role !== role), { role, ...r }] }) // нэг үүрэгт нэг талбар
  }
  const del = () => {
    if (!sel) return
    if (sel.t === 'card') onChange({ ...tpl, cards: tpl.cards.filter((_, i) => i !== sel.i) })
    else onChange({ ...tpl, fields: tpl.fields.filter((_, i) => i !== sel.i) })
    setSel(null)
  }
  const c0 = tpl.cards[0]
  return (
    <div style={{ display: 'grid', gap: 8, fontSize: 12.5 }}>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        <select value={tpl.page} onChange={(e) => { const i = Number(e.target.value), a = pages[i]?.auto; onChange(a && !tpl.cards.length && !tpl.fields.length ? { ...tpl, ...a, page: i } : { ...tpl, page: i }) }} style={{ ...BTN, padding: '5px 6px' }} aria-label="Загвар болгох нүүр">
          <option value={-1}>— Нүүр сонгох —</option>
          {pages.map((_, i) => <option key={i} value={i}>{i + 1}-р нүүр</option>)}
        </select>
        {pg && <>
          <select value={role} onChange={(e) => setRole(e.target.value)} style={{ ...BTN, padding: '5px 6px', borderColor: '#D9531F' }} aria-label="Зурах талбарын үүрэг">
            {roles.map(([k, l]) => <option key={k} value={k}>Зурах: {l}</option>)}
          </select>
          <label style={{ display: 'flex', gap: 4, alignItems: 'center' }}><input type="checkbox" checked={tpl.whiteout} onChange={(e) => onChange({ ...tpl, whiteout: e.target.checked })} /> Жишээ агуулгыг цагаанаар дарах</label>
          {pg.auto && <button type="button" style={{ ...BTN, color: '#1D4ED8' }} onClick={() => { if (!tpl.fields.length || confirm('Зурсан талбаруудыг PDF-ээс автоматаар таньсан байрлалаар солих уу?')) onChange({ ...tpl, ...pg.auto!, page: tpl.page }) }}>✨ Автоматаар тэмдэглэх</button>}
          {sel && <button type="button" style={{ ...BTN, color: '#B91C1C' }} onClick={del}>Сонгосныг устгах</button>}
          {(tpl.cards.length > 0 || tpl.fields.length > 0) && <button type="button" style={{ ...BTN, color: '#B91C1C' }} onClick={() => { if (confirm('Бүх талбарыг арилгах уу?')) onChange({ ...tpl, cards: [], fields: [] }) }}>Бүгдийг арилгах</button>}
        </>}
      </div>
      {pg && (
        <>
          <div style={{ color: '#6B7280' }}>
            {kind === 'product'
              ? <>① «Барааны хайрцаг»-ийг сонгоод бараа бүрийн хүрээг дарааллаар нь зурна (1, 2, 3…). ② Бусад талбарыг (Зураг, Нэр, Үнэ, QR…) <b>зөвхөн 1-р барааны хайрцаг дотор</b> зурна — бусад хайрцагт систем өөрөө хуулна. Нэг нүүрэнд <b>{tpl.cards.length || 0}</b> бараа орно.</>
              : <>Аймаг/дүүргийн нэр, ХХҮГ, онцлох зураг, үйлдвэрлэгчдийн жагсаалт зэрэг талбарыг зурна. Нэг үүрэгт нэг талбар (дахин зурвал солигдоно).</>}
          </div>
          <div ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={upEv} onPointerCancel={upEv}
            style={{ position: 'relative', width: '100%', maxWidth: 440, aspectRatio: `${pg.w || 210} / ${pg.h || 297}`, background: `#fff url("${pg.url}") center/100% 100% no-repeat`, border: '1px solid #E5E7EB', cursor: 'crosshair', touchAction: 'none', userSelect: 'none' }}>
            {tpl.cards.map((r, i) => <R key={'c' + i} r={r} color="#1D4ED8" dashed text={`Бараа ${i + 1}`} active={sel?.t === 'card' && sel.i === i} />)}
            {tpl.fields.map((f, i) => <R key={'f' + i} r={f} color="#D9531F" text={label(f.role)} active={sel?.t === 'field' && sel.i === i} />)}
            {kind === 'product' && c0 && tpl.cards.slice(1).flatMap((cd, k) => tpl.fields.filter((f) => f.role !== 'region' && f.role !== 'page')
              .map((f, j) => <R key={`p${k}-${j}`} r={{ x: f.x + cd.x - c0.x, y: f.y + cd.y - c0.y, w: f.w, h: f.h }} color="#D9531F" text="" faint />))}
            {draft && <R r={draft} color={role === 'card' ? '#1D4ED8' : '#D9531F'} text={label(role)} dashed />}
          </div>
          {(tpl.cards.length > 0 || tpl.fields.length > 0) && (
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }} aria-label="Тэмдэглэсэн талбарууд">
              {tpl.cards.map((_, i) => <button key={'c' + i} type="button" onClick={() => setSel(sel?.t === 'card' && sel.i === i ? null : { t: 'card', i })} style={{ ...BTN, padding: '2px 7px', color: '#1D4ED8', borderColor: sel?.t === 'card' && sel.i === i ? '#1D4ED8' : '#E5E7EB' }}>Бараа {i + 1}</button>)}
              {tpl.fields.map((f, i) => <button key={'f' + i} type="button" onClick={() => setSel(sel?.t === 'field' && sel.i === i ? null : { t: 'field', i })} style={{ ...BTN, padding: '2px 7px', color: '#D9531F', borderColor: sel?.t === 'field' && sel.i === i ? '#D9531F' : '#E5E7EB' }}>{label(f.role)}</button>)}
            </div>
          )}
        </>
      )}
    </div>
  )
}
