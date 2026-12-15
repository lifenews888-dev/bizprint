'use client'
/**
 * Админы захиалгын цонх: захиалсан бараа бүр — нэр, зураг, сонголт (каталогийн код, хэмжээ, нэмэлт,
 * хэвлэлийн тохиргоо), тоо, үнэ. Бараа бүрийн specs-ээс уншина (сагснаас checkout-оор хадгалагддаг).
 */
import { getItem, getType } from '@/lib/pricing'

type Specs = Record<string, any>
export type AdminOrderItem = { id: string; quantity?: number | string; unit_price?: number | string; total_price?: number | string; product?: { name?: string; name_mn?: string; slug?: string } | null; specs?: Specs }

const money = (n: unknown) => `₮${Math.round(Number(n) || 0).toLocaleString('en-US')}`
const API = process.env.NEXT_PUBLIC_API_URL || ''
// /uploads/… — backend-ийн файл; бусад (/catalog-img/… г.м.) — сайтын өөрийн зураг
const abs = (u?: string) => (!u ? '' : /^(https?:|data:|blob:)/.test(u) ? u : u.startsWith('/uploads') ? `${API}${u}` : u.startsWith('/') ? u : `/${u}`)

const itemLabel = (code?: string) => {
  if (!code) return ''
  const it = getItem(code)
  return it ? [it.type, it.option].filter(Boolean).join(' · ') + ` (${code})` : code
}

/** Барааны сонголтыг хүнд ойлгомжтой мөрүүд болгоно */
export function itemDetails(s: Specs = {}): [string, string][] {
  const out: [string, string][] = []
  const line = s.catalog?.line
  const type = s.catalog?.type ? getType(s.catalog.type) : null
  if (type) out.push(['Төрөл', type.name])
  if (line?.code) out.push(['Сонголт', itemLabel(line.code)])
  // хэмжээ, олс — зөвхөн м²-ээр бодогддог бараанд (ширхгийн бараанд анхдагч 1×1 хадгалагддаг)
  const m2 = line?.code ? getItem(line.code)?.unit === 'm2' : false
  if (m2 && line?.w && line?.h) out.push(['Хэмжээ', `${line.w} × ${line.h} м`])
  if (m2 && line?.rope && getItem(line.code)?.rope) out.push(['Олс', 'Тийм'])
  if (line?.addons && typeof line.addons === 'object') {
    const a = Object.entries(line.addons as Record<string, number>).filter(([, q]) => Number(q) > 0).map(([c, q]) => `${itemLabel(c)} × ${q}`)
    if (a.length) out.push(['Нэмэлт', a.join(', ')])
  }
  const p = line?.spec
  if (p) {
    const size = p.paperSize === 'custom' ? `${p.customW}×${p.customH} мм` : p.paperSize
    out.push(['Хэвлэл', [size, p.totalPages ? `${p.totalPages} нүүр` : '', p.paperGsm ? `${p.paperGsm}гр${p.paperFinish === 'matte' ? ' матт' : p.paperFinish === 'gloss' ? ' гялгар' : ''}` : '', p.colorMode === 'bw' ? 'хар цагаан' : 'өнгөт', p.method === 'offset' ? 'офсет' : p.method === 'digital' ? 'дижитал' : ''].filter(Boolean).join(' · ')])
    const fin = [p.hasCover && `хавтас ${p.coverGsm}гр${p.coverFinish === 'matte' ? ' матт' : p.coverFinish === 'gloss' ? ' гялгар' : ''}`, p.bindingType, p.folding && 'нугалаа', p.uvCoating && 'UV лак', p.dieCutting && 'хэвээр зүсэх', p.embossing && 'товгор'].filter(Boolean)
    if (fin.length) out.push(['Боловсруулалт', fin.join(', ')])
  }
  const bc = s.business_card
  if (bc) {
    out.push(['Карт', [bc.template_name || bc.template, bc.paper, bc.size].filter(Boolean).join(' · ')])
    const extra = [bc.corners && 'бөөрөнхий булан', bc.numbering && 'дугаарлалт', bc.nfc?.enabled && 'NFC чип', bc.spot_lacquer && (bc.spot_kind === 'foil' ? 'фойл' : 'товгор UV'), bc.bilingual && 'хоёр хэл', bc.qr_mode && bc.qr_mode !== 'link' && `QR: ${bc.qr_mode}`].filter(Boolean)
    if (extra.length) out.push(['Нэмэлт', extra.join(', ')])
  }
  const inv = s.invitation
  if (inv) out.push(['Урилга', [inv.paper_gsm && `${inv.paper_gsm}гр`, inv.uv && 'UV лак', inv.personal ? `хувийн (${inv.guests?.length || 0} зочин)` : 'нийтлэг QR', inv.url].filter(Boolean).join(' · ')])
  if (s.sign3d) out.push(['3D үсэг', 'biz3dsign загвартай'])
  if (s.description && !p && !bc) out.push(['Тайлбар', String(s.description)])
  if (s.notes || s.note) out.push(['Хэрэглэгчийн тэмдэглэл', String(s.notes || s.note)])
  return out
}

export default function OrderItems({ items }: { items?: AdminOrderItem[] }) {
  if (!items) return <div style={{ fontSize: 12, color: 'var(--text3)', marginBottom: 16 }}>Бараа ачаалж байна…</div>
  if (!items.length) return (
    <div style={{ marginBottom: 16, padding: 12, borderRadius: 10, border: '1px dashed #F59E0B', background: '#FFFBEB', fontSize: 12.5, color: '#92400E' }}>
      Энэ захиалгад барааны мөр бүртгэгдээгүй байна — хэрэглэгчтэй холбогдож юу захиалсныг тодруулна уу.
    </div>
  )
  return (
    <div style={{ marginBottom: 16, borderRadius: 12, border: '1px solid var(--border)', overflow: 'hidden' }}>
      <div style={{ padding: '10px 14px', background: 'var(--surface2)', fontSize: 13, fontWeight: 700 }}>🛒 Захиалсан бараа ({items.length})</div>
      {items.map((it) => {
        const s = it.specs || {}
        const name = s.product_name || it.product?.name_mn || it.product?.name || 'Бараа'
        const img = abs(s.business_card?.thumb_url || s.product_image)
        const qty = Number(it.quantity || s.pricing?.quantity || 0)
        const details = itemDetails(s)
        return (
          <div key={it.id} style={{ display: 'flex', gap: 12, padding: 14, borderTop: '1px solid var(--border)' }}>
            {img ? <a href={img} target="_blank" rel="noreferrer"><img src={img} alt="" onError={(e) => { e.currentTarget.style.opacity = '0' }} style={{ background: 'var(--surface2)', width: 72, height: 72, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--border)', flexShrink: 0 }} /></a>
              : <div style={{ width: 72, height: 72, borderRadius: 8, background: 'var(--surface2)', flexShrink: 0 }} />}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.35 }}>{name}</div>
              <div style={{ fontSize: 12.5, color: 'var(--text2)', margin: '3px 0 6px' }}>
                {qty ? `${qty.toLocaleString('en-US')} ш` : '—'} × {money(it.unit_price)} = <b style={{ color: '#D9531F' }}>{money(it.total_price || Number(it.unit_price || 0) * qty)}</b>
              </div>
              {details.length > 0 && (
                <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '3px 10px', fontSize: 12 }}>
                  {details.map(([k, v], i) => (
                    <div key={i} style={{ display: 'contents' }}>
                      <span style={{ color: 'var(--text3)', whiteSpace: 'nowrap' }}>{k}</span>
                      <span style={{ wordBreak: 'break-word' }}>{v}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
