'use client'
import { useEffect, useMemo, useState } from 'react'
import { layoutCatalog, type LayoutResult } from '@/lib/catalog/layout'
import { canvasMeasure, loadCatalogFonts } from '@/lib/catalog/fonts'
import type { CatalogData } from '@/lib/catalog/types'

/** Фонт ачаалагдсаны дараа каталогийг хуудаслана (хэмжилт фонтоос хамаарна) */
export function useCatalogLayout(data: CatalogData | null, opts: { url?: string; pad4?: boolean } = {}): LayoutResult | null {
  const font = data?.settings.font || 'montserrat'
  const [ready, setReady] = useState('')
  useEffect(() => {
    let on = true
    const done = () => on && setReady(font)
    loadCatalogFonts([font]).then(done).catch(done)
    return () => { on = false }
  }, [font])
  // Фонт ачаалагдаагүй байхад хэмжвэл мөр таслалт буруу болох тул хүлээнэ
  return useMemo(() => (ready === font && data ? layoutCatalog(data, { measure: canvasMeasure, url: opts.url, pad4: opts.pad4 }) : null), [ready, font, data, opts.url, opts.pad4])
}
