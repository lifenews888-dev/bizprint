'use client'
/**
 * Каталогийн статистик: хэдэн хүн үзэж, ямар бараа хамгийн их сонирхол татаж, жагсаалтад нэмэгдэж,
 * захиалга болж байгаа нь. Борлуулагч аль барааг урагшлуулахаа шийдэхэд тусална.
 */
import { useEffect, useState } from 'react'
import { catalogsApi, type CatalogStats } from '@/lib/catalog/api'
import { fmtPrice } from '@/lib/catalog/layout'

const ORANGE = '#D9531F'

export default function StatsTab({ catalogId, published, currency, primary }: { catalogId: string; published: boolean; currency: string; primary: string }) {
  const [days, setDays] = useState(30)
  const [st, setSt] = useState<CatalogStats | null>(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    let on = true
    catalogsApi.stats(catalogId, days).then((r) => on && setSt(r)).catch((e) => on && setErr((e as Error).message))
    return () => { on = false }
  }, [catalogId, days])

  if (err) return <p style={{ color: '#B91C1C', fontSize: 13 }}>{err}</p>
  const t = st?.totals
  const conv = t && t.visitors ? Math.round(((st?.inquiries.n || 0) / t.visitors) * 1000) / 10 : 0
  const cards: [string, string | number, string?][] = st && t ? [
    ['Зочин', t.visitors, `${t.views} үзэлт`],
    ['Бараа нээсэн', t.products, t.visitors ? `${(t.products / t.visitors).toFixed(1)} / зочин` : ''],
    ['Жагсаалтад нэмсэн', t.adds],
    ['Захиалга, санал', st.inquiries.n, st.inquiries.sum ? fmtPrice(st.inquiries.sum, currency) : `${st.inquiries.orders} захиалга · ${st.inquiries.quotes} санал`],
    ['Хөрвүүлэлт', `${conv}%`, 'зочин → хүсэлт'],
    ['Залгасан / хуваалцсан', `${t.calls} / ${t.shares}`, `${t.pdfs} PDF татсан`],
  ] : []
  const max = Math.max(1, ...(st?.daily || []).map((d) => d.views + d.products))

  return (
    <div style={{ display: 'grid', gap: 16, color: '#111827' }}>
      {!published && <div style={{ fontSize: 13, background: '#FEF3C7', color: '#92400E', borderRadius: 10, padding: '8px 10px' }}>Каталог нийтлэгдээгүй байна — нийтэлж, холбоосоо хуваалцсаны дараа статистик цуглана.</div>}
      <div style={{ display: 'flex', gap: 6 }}>
        {[7, 30, 90, 365].map((d) => (
          <button key={d} onClick={() => setDays(d)} aria-pressed={days === d}
            style={{ flex: 1, border: `1px solid ${days === d ? ORANGE : '#E5E7EB'}`, background: days === d ? '#FFF7ED' : '#fff', borderRadius: 10, padding: '7px 6px', fontSize: 12.5, fontWeight: 700, cursor: 'pointer', color: '#111827' }}>
            {d === 365 ? '1 жил' : `${d} хоног`}
          </button>
        ))}
      </div>
      {!st && <p style={{ color: '#6B7280', fontSize: 13 }}>Ачаалж байна…</p>}
      {st && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
            {cards.map(([l, v, sub]) => (
              <div key={l} style={{ border: '1px solid #E5E7EB', borderRadius: 12, padding: '10px 12px', background: '#fff' }}>
                <div style={{ fontSize: 12, color: '#6B7280', fontWeight: 600 }}>{l}</div>
                <div style={{ fontSize: 22, fontWeight: 800, color: primary }}>{v}</div>
                {sub && <div style={{ fontSize: 11.5, color: '#9CA3AF' }}>{sub}</div>}
              </div>
            ))}
          </div>

          <section>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Өдөр бүрийн идэвх</div>
            {st.daily.length === 0 ? <p style={{ fontSize: 13, color: '#6B7280', margin: 0 }}>Энэ хугацаанд идэвх алга.</p> : (
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: 110, borderBottom: '1px solid #E5E7EB', paddingTop: 6 }} role="img" aria-label="Өдөр бүрийн үзэлт ба бараа нээлт">
                {st.daily.map((d) => (
                  <div key={d.day} title={`${d.day}: ${d.views} үзэлт, ${d.products} бараа нээсэн, ${d.adds} нэмсэн`} style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', minWidth: 3, height: '100%' }}>
                    <div style={{ height: `${(d.products / max) * 100}%`, background: primary, opacity: 0.45, borderRadius: '2px 2px 0 0' }} />
                    <div style={{ height: `${(d.views / max) * 100}%`, background: primary }} />
                  </div>
                ))}
              </div>
            )}
            <div style={{ display: 'flex', gap: 12, fontSize: 11.5, color: '#6B7280', marginTop: 4 }}>
              <span><i style={{ display: 'inline-block', width: 8, height: 8, background: primary, marginRight: 4 }} />Үзэлт</span>
              <span><i style={{ display: 'inline-block', width: 8, height: 8, background: primary, opacity: 0.45, marginRight: 4 }} />Бараа нээсэн</span>
            </div>
          </section>

          <section>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Хамгийн их сонирхол татсан бараа</div>
            {st.top.length === 0 ? <p style={{ fontSize: 13, color: '#6B7280', margin: 0 }}>Одоогоор мэдээлэл алга.</p> : (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ color: '#6B7280', fontSize: 11.5, textAlign: 'right' }}>
                    <th style={{ textAlign: 'left', fontWeight: 600, padding: '4px 0' }}>Бараа</th>
                    <th style={{ fontWeight: 600 }}>Нээсэн</th><th style={{ fontWeight: 600 }}>Нэмсэн</th><th style={{ fontWeight: 600 }}>%</th>
                  </tr>
                </thead>
                <tbody>
                  {st.top.map((p) => (
                    <tr key={p.id} style={{ borderTop: '1px solid #F3F4F6' }}>
                      <td style={{ padding: '6px 0', display: 'flex', gap: 8, alignItems: 'center' }}>
                        <span style={{ width: 30, height: 30, flex: '0 0 30px', borderRadius: 6, border: '1px solid #F3F4F6', background: p.image ? `#fff url("${p.image}") center/contain no-repeat` : '#F3F4F6' }} />
                        <span style={{ minWidth: 0 }}>
                          <span style={{ display: 'block', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 200 }}>{p.name}</span>
                          {p.price != null && <span style={{ fontSize: 11.5, color: '#6B7280' }}>{fmtPrice(p.price, currency)}</span>}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>{p.opens}</td>
                      <td style={{ textAlign: 'right' }}>{p.adds}</td>
                      <td style={{ textAlign: 'right', color: '#6B7280' }}>{p.opens ? Math.round((p.adds / p.opens) * 100) : 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <p style={{ fontSize: 12, color: '#6B7280', margin: '8px 0 0' }}>Олон нээгдсэн ч цөөн нэмэгдсэн бараа — үнэ, тайлбар, зургийг нь сайжруулах боломж. Олон нэмэгдсэн барааг «ЭРЭЛТТЭЙ» шошгоор онцлоорой.</p>
          </section>
          <div style={{ fontSize: 12, color: '#9CA3AF' }}>Нийт үзэлт (бүх хугацаа): {st.all_time_views}</div>
        </>
      )}
    </div>
  )
}
