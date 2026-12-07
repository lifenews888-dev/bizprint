'use client'
/**
 * Эх бэлтгүүлэх хүсэлт — Хэвлэл бүтээгчийн дотор.
 * Хэрэглэгч өөрөө хийхгүй бол дизайнерт даатгана: юу, хэмжээ/тоо, гарах бичвэр, зураг файл, холбоо барих.
 * Хуучин /design-briefs backend-ийг ашиглана (админы «Дизайны бриф» жагсаалтад орно).
 */
import { useState } from 'react'
import { apiFetch, getToken } from '@/lib/api'

export const PREPRESS_KINDS = [
  { id: 'card', name: 'Нэрийн хуудас' },
  { id: 'flyer', name: 'Флаер, брошур' },
  { id: 'banner', name: 'Баннер, стенд' },
  { id: 'sign', name: 'Хаяг реклам' },
  { id: 'sticker', name: 'Наалт, стикер' },
  { id: 'flag', name: 'Туг далбаа' },
  { id: 'apparel', name: 'Хувцас, малгай' },
  { id: 'menu', name: 'Меню' },
  { id: 'catalog', name: 'Каталог, ном, сэтгүүл' },
  { id: 'logo', name: 'Лого' },
  { id: 'other', name: 'Бусад' },
] as const

const INP: React.CSSProperties = { padding: '9px 11px', borderRadius: 10, border: '1px solid #E5E7EB', fontSize: 14, fontFamily: 'inherit', width: '100%', boxSizing: 'border-box' }
const LBL: React.CSSProperties = { display: 'grid', gap: 4, fontSize: 13, fontWeight: 600 }

function me(): { name: string; phone: string; email: string } {
  try {
    const u = JSON.parse(localStorage.getItem('user') || '{}')
    return { name: u.full_name || u.name || '', phone: u.phone || '', email: u.email || '' }
  } catch { return { name: '', phone: '', email: '' } }
}

export default function PrepressRequest({ kind = 'flyer', title = '', context = '', onDone, onCancel }: {
  kind?: string
  /** Номын нэр гэх мэт — урьдчилан бөглөнө */
  title?: string
  /** Дизайнерт очих нэмэлт мэдээлэл (номын холбоос, хуудасны тоо…) */
  context?: string
  onDone?: () => void
  onCancel?: () => void
}) {
  const [k, setK] = useState(kind)
  const [size, setSize] = useState('')
  const [qty, setQty] = useState('')
  const [text, setText] = useState(title)
  const [files, setFiles] = useState<File[]>([])
  const [c, setC] = useState(me)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [done, setDone] = useState(false)

  const send = async () => {
    if (!c.name.trim() || !/\d{8}/.test(c.phone.replace(/\D/g, ''))) return setErr('Нэр, 8 оронтой утсаа бичнэ үү')
    if (!text.trim() && !files.length) return setErr('Дизайн дээр гарах бичвэр эсвэл файлаа оруулна уу')
    setBusy(true); setErr('')
    try {
      const fd = new FormData()
      const name = PREPRESS_KINDS.find((x) => x.id === k)?.name || k
      const fields: Record<string, string> = {
        name: c.name, phone: c.phone, email: c.email, product: name,
        text_content: [size && `Хэмжээ: ${size}`, text].filter(Boolean).join('\n'),
        notes: context, quantity: /^\d+$/.test(qty.trim()) ? qty.trim() : '',
      }
      Object.entries(fields).forEach(([key, v]) => v && v.trim() && fd.append(key, v.trim()))
      fd.append('details', JSON.stringify({ product_id: k, source: 'хэвлэл бүтээгч', size, qty }))
      files.slice(0, 10).forEach((f) => fd.append(f.type.startsWith('image/') ? 'photos' : 'refs', f))
      await apiFetch('/design-briefs', { method: 'POST', body: fd, auth: !!getToken() })
      setDone(true)
    } catch (e) { setErr((e as Error).message || 'Илгээж чадсангүй') } finally { setBusy(false) }
  }

  if (done) return (
    <div style={{ display: 'grid', gap: 10, textAlign: 'center', padding: '16px 0' }}>
      <div style={{ fontSize: 34 }}>✓</div>
      <b>Хүсэлт илгээгдлээ</b>
      <span style={{ fontSize: 13.5, color: '#4B5563' }}>Дизайнер тантай холбогдож, эх бэлтгэлийн нөхцөл, хугацааг тохирно. Бэлэн загварыг «Загвар батлах» хэсэгт батлуулна.</span>
      {onDone && <button onClick={onDone} style={{ justifySelf: 'center', border: '1px solid #E5E7EB', background: '#fff', borderRadius: 10, padding: '9px 16px', fontWeight: 700, cursor: 'pointer' }}>Хаах</button>}
    </div>
  )

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
        <label style={LBL}>Юу хийлгэх вэ
          <select value={k} onChange={(e) => setK(e.target.value)} style={INP}>{PREPRESS_KINDS.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        </label>
        <label style={LBL}>Хэмжээ <input value={size} onChange={(e) => setSize(e.target.value)} placeholder="ж: 90×50 мм, A4, 3×1 м" style={INP} /></label>
        <label style={LBL}>Тоо ширхэг <input value={qty} onChange={(e) => setQty(e.target.value)} inputMode="numeric" placeholder="ж: 500" style={INP} /></label>
      </div>
      <label style={LBL}>Дизайн дээр гарах бичвэр, санаа
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} placeholder="Байгууллагын нэр, гарчиг, утас, хаяг, хүссэн өнгө, жишээ…" style={{ ...INP, resize: 'vertical' }} />
      </label>
      <label style={LBL}>Лого, зураг, жишээ файл (10 хүртэл)
        <input type="file" multiple accept="image/*,.pdf,.ai,.eps,.psd,.cdr,.doc,.docx,.xls,.xlsx,.zip" onChange={(e) => setFiles([...(e.target.files || [])])} style={{ fontSize: 13 }} />
        {files.length > 0 && <span style={{ fontSize: 12, color: '#6B7280', fontWeight: 400 }}>{files.length} файл сонгосон</span>}
      </label>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
        <label style={LBL}>Нэр <input value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} style={INP} /></label>
        <label style={LBL}>Утас <input value={c.phone} onChange={(e) => setC({ ...c, phone: e.target.value })} inputMode="tel" style={INP} /></label>
      </div>
      {err && <span style={{ color: '#B91C1C', fontSize: 13 }}>{err}</span>}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        {onCancel && <button onClick={onCancel} style={{ border: '1px solid #E5E7EB', background: '#fff', borderRadius: 10, padding: '10px 14px', fontWeight: 700, cursor: 'pointer' }}>← Буцах</button>}
        <button onClick={send} disabled={busy} style={{ background: '#D9531F', color: '#fff', border: 0, borderRadius: 10, padding: '10px 16px', fontWeight: 800, cursor: 'pointer' }}>{busy ? 'Илгээж байна…' : 'Дизайнерт илгээх →'}</button>
      </div>
    </div>
  )
}
