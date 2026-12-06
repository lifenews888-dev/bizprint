'use client'
import { useEffect, useMemo, useState } from 'react'
import { layoutCatalog, type LayoutResult } from '@/lib/catalog/layout'
import { canvasMeasure, loadCatalogFonts } from '@/lib/catalog/fonts'
import type { CatalogData } from '@/lib/catalog/types'

/** Фонт ачаалагдсаны дараа каталогийг хуудаслана (хэмжилт фонтоос хамаарна) */
export function useCatalogLayout(data: CatalogData | null, opts: { url?: string; pad4?: boolean } = {}): LayoutResult | null {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let on = true
    loadCatalogFonts().then(() => on && setReady(true)).catch(() => on && setReady(true))
    return () => { on = false }
  }, [])
  return useMemo(() => (ready && data ? layoutCatalog(data, { measure: canvasMeasure, url: opts.url, pad4: opts.pad4 }) : null), [ready, data, opts.url, opts.pad4])
}
