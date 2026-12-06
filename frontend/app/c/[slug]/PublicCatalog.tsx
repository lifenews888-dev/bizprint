'use client'
import { useEffect, useMemo, useState } from 'react'
import CatalogViewer from '@/components/catalog/CatalogViewer'
import { normalizeCatalog, type CatalogData } from '@/lib/catalog/types'
import { catalogsApi } from '@/lib/catalog/api'

export default function PublicCatalog({ initial, url }: { initial: Partial<CatalogData> & { slug: string }; url: string }) {
  const [raw, setRaw] = useState(initial)
  // Шинэчилсэн хувилбарыг авч, үзэлтийг тоолно
  useEffect(() => { catalogsApi.public(initial.slug).then((d) => setRaw(d)).catch(() => {}) }, [initial.slug])
  const data = useMemo(() => normalizeCatalog(raw), [raw])
  const b = data.brand
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: data.title || b.name, url })
      else { await navigator.clipboard.writeText(url); alert('Холбоос хуулагдлаа') }
    } catch { /* цуцалсан */ }
  }
  const tel = b.phone.split(/[,;/]/)[0]?.replace(/[^\d+]/g, '')
  const site = b.website && (/^https?:\/\//.test(b.website) ? b.website : `https://${b.website}`)
  const fb = b.facebook && (/^https?:\/\//.test(b.facebook) ? b.facebook : `https://facebook.com/${b.facebook.replace(/^@/, '')}`)
  const A: React.CSSProperties = { padding: '8px 12px', borderRadius: 10, fontSize: 13, fontWeight: 600, textDecoration: 'none', border: '1px solid #e5e7eb', color: '#111827', background: '#fff', cursor: 'pointer' }
  return (
    <main style={{ minHeight: '100vh', background: '#f6f7f9', padding: '12px clamp(8px, 2vw, 24px) 24px' }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12, flexWrap: 'wrap' }}>
        {b.logo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={b.logo} alt={b.name} style={{ height: 40, maxWidth: 120, objectFit: 'contain', background: '#fff', borderRadius: 8, padding: 4 }} />
        )}
        <div style={{ flex: 1, minWidth: 160 }}>
          <h1 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#111827' }}>{data.title || b.name}</h1>
          {b.tagline && <p style={{ margin: 0, fontSize: 13, color: '#6b7280' }}>{b.tagline}</p>}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {tel && <a href={`tel:${tel}`} style={{ ...A, background: b.primary, color: '#fff', border: 0 }}>Залгах</a>}
          {site && <a href={site} target="_blank" rel="noopener noreferrer" style={A}>Вэб</a>}
          {fb && <a href={fb} target="_blank" rel="noopener noreferrer" style={A}>Facebook</a>}
          <button onClick={share} style={A}>Хуваалцах</button>
        </div>
      </header>
      <CatalogViewer data={data} url={url} fileName={b.name || data.title} height="calc(100vh - 110px)" />
      <p style={{ textAlign: 'center', fontSize: 12, color: '#9ca3af', marginTop: 10 }}>
        Энэ каталогийг <a href="/catalog-maker" style={{ color: '#d9531f', fontWeight: 600 }}>BizPrint каталог үүсгэгч</a>-ээр бүтээв — та ч өөрийнхөө каталогийг үнэгүй хийгээрэй.
      </p>
    </main>
  )
}
