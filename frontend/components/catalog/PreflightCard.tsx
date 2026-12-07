'use client'
/** Эх бэлтгэлийн шалгалтын тайлан — хэвлэлд өгөхөөс өмнө юуг засахыг хуудасны дугаартай нь харуулна */
import { useDeferredValue, useMemo } from 'react'
import { useCatalogLayout } from './useCatalogLayout'
import { preflight } from '@/lib/catalog/preflight'
import type { CatalogData } from '@/lib/catalog/types'

const C = { error: ['#B91C1C', '#FEF2F2', '✕'], warn: ['#B45309', '#FFFBEB', '!'], ok: ['#15803D', '#F0FDF4', '✓'] } as const

export default function PreflightCard({ data }: { data: CatalogData }) {
  const d = useDeferredValue(data)
  const layout = useCatalogLayout(d, { pad4: true })
  const checks = useMemo(() => (layout ? preflight(d, layout) : null), [d, layout])
  if (!checks) return <div style={{ fontSize: 12.5, color: '#6B7280' }}>Эх бэлтгэлийг шалгаж байна…</div>
  const err = checks.filter((c) => c.level === 'error').length, warn = checks.filter((c) => c.level === 'warn').length
  return (
    <details open={err > 0} style={{ border: `1px solid ${err ? '#FCA5A5' : warn ? '#FCD34D' : '#86EFAC'}`, borderRadius: 12, padding: '8px 12px', background: '#fff' }}>
      <summary style={{ cursor: 'pointer', fontWeight: 800, fontSize: 13.5, color: err ? '#B91C1C' : warn ? '#B45309' : '#15803D' }}>
        {err ? `✕ Эх бэлтгэл: ${err} алдаа${warn ? `, ${warn} анхааруулга` : ''}` : warn ? `! Эх бэлтгэл: ${warn} анхааруулга` : '✓ Эх бэлтгэл хэвлэлд бэлэн'} · {layout!.pages.length} нүүр
      </summary>
      <div style={{ display: 'grid', gap: 5, marginTop: 8 }}>
        {checks.map((c, i) => (
          <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', background: C[c.level][1], borderRadius: 8, padding: '6px 8px', fontSize: 12.5 }}>
            <b style={{ color: C[c.level][0], width: 14, textAlign: 'center' }}>{C[c.level][2]}</b>
            <span style={{ flex: 1, color: '#111827' }}>
              {c.text}
              {c.pages?.length ? <span style={{ color: '#6B7280' }}> — нүүр: {c.pages.slice(0, 12).join(', ')}{c.pages.length > 12 ? '…' : ''}</span> : null}
              {c.items?.length ? <span style={{ display: 'block', color: '#6B7280' }}>{c.items.join(' · ')}</span> : null}
            </span>
          </div>
        ))}
      </div>
    </details>
  )
}
