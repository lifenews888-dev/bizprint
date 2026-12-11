'use client'
import { useEffect, useMemo, useState } from 'react'
import CatalogPageView from '@/components/catalog/CatalogPageView'
import { layoutCover } from '@/lib/catalog/layout'
import { canvasMeasure, loadCatalogFonts } from '@/lib/catalog/fonts'
import { applyPreset, CATALOG_PRESETS, PRESET_CATEGORY, type CatalogPreset, type PresetCategory } from '@/lib/catalog/presets'
import { TEMPLATE_LABEL, type CatalogData } from '@/lib/catalog/types'

const ORANGE = '#D9531F'

/** 30 бэлэн загварын нүүрний жижиг зургууд — өгсөн өгөгдлөөр (жишээ эсвэл хэрэглэгчийн өөрийн) */
export default function PresetGallery({ data, value, onPick, compact = false }: { data: CatalogData; value?: string; onPick: (p: CatalogPreset) => void; compact?: boolean }) {
  const [ready, setReady] = useState(false)
  const [cat, setCat] = useState<PresetCategory | 'all'>('all')
  useEffect(() => { loadCatalogFonts('all').catch(() => {}).finally(() => setReady(true)) }, [])
  const list = useMemo(() => CATALOG_PRESETS.filter((p) => cat === 'all' || p.category === cat), [cat])
  const thumbs = useMemo(() => (ready ? list.map((p) => ({ p, ...layoutCover(applyPreset(data, p), { measure: canvasMeasure }) })) : []), [ready, list, data])
  const chip = (on: boolean) => ({ border: on ? `2px solid ${ORANGE}` : '1px solid #E5E7EB', background: on ? '#FFF7ED' : '#fff', color: on ? ORANGE : '#374151', borderRadius: 999, padding: '5px 11px', fontWeight: 600, fontSize: 13, cursor: 'pointer' } as const)
  return (
    <div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
        <button type="button" onClick={() => setCat('all')} style={chip(cat === 'all')}>Бүгд ({CATALOG_PRESETS.length})</button>
        {(Object.keys(PRESET_CATEGORY) as PresetCategory[]).map((c) => (
          <button key={c} type="button" onClick={() => setCat(c)} style={chip(cat === c)}>{PRESET_CATEGORY[c]}</button>
        ))}
      </div>
      {!ready && <div style={{ fontSize: 13, color: '#6B7280', padding: 12 }}>Загварууд ачаалж байна…</div>}
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${compact ? 112 : 150}px, 1fr))`, gap: compact ? 8 : 12 }}>
        {thumbs.map(({ p, w, h, page }) => (
          <button key={p.id} type="button" onClick={() => onPick(p)} aria-pressed={value === p.id} title={p.hint}
            style={{ padding: 4, textAlign: 'left', borderRadius: 10, cursor: 'pointer', border: value === p.id ? `2px solid ${ORANGE}` : '1px solid #E5E7EB', background: value === p.id ? '#FFF7ED' : '#fff' }}>
            <CatalogPageView page={page} w={w} h={h} style={{ width: '100%', height: 'auto', borderRadius: 6, display: 'block', boxShadow: '0 1px 3px rgba(0,0,0,.12)' }} />
            <span style={{ display: 'block', fontSize: compact ? 11.5 : 13, fontWeight: 700, marginTop: 5, color: '#111827', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</span>
            {!compact && <span style={{ display: 'block', fontSize: 11.5, color: '#6B7280', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{TEMPLATE_LABEL[p.template].name} · {p.size || data.settings.size}</span>}
          </button>
        ))}
      </div>
    </div>
  )
}
