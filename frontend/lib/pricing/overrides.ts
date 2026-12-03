/**
 * Prinity (бараа удирдлага) → bizprint.mn: засварласан нэр, тайлбар, зураг, харагдах эсэх.
 * Серверт 5 мин кэштэй татна; Prinity унтарсан ч сайт албан жагсаалтынхаа өгөгдлөөр ажилласаар.
 */
import { type ProductOverride } from './taxonomy'
import { makeCatalogPatch, type CatalogDoc, type CatalogPatch } from './index'
import { applySiteData, type SiteData } from './live'

export const PRINITY_URL = (process.env.PRINITY_PUBLIC_URL || process.env.PRINITY_ORDER_URL || 'https://prinity-cloud-production.up.railway.app').replace(/\/+$/, '')

export async function fetchOverrides(): Promise<ProductOverride[]> {
  if (process.env.PRINITY_OVERRIDES === 'off') return []
  try {
    const res = await fetch(`${PRINITY_URL}/hooks/bizprint/products`, { next: { revalidate: 300 }, signal: AbortSignal.timeout(3000) })
    if (!res.ok) return []
    const j = await res.json()
    const list = j?.data?.products
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

const API = (process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || '').replace(/\/+$/, '').replace(/\/api$/, '')

/** Админ дээр засварласан каталог (60 сек кэш). Backend унтарсан эсвэл хоосон бол null → багцалсан catalog.json */
export async function fetchCatalogPatch(): Promise<CatalogPatch | null> {
  if (process.env.SITE_CATALOG === 'off' || !API) return null
  try {
    const res = await fetch(`${API}/api/site-catalog`, { next: { revalidate: 60, tags: ['site-catalog'] }, signal: AbortSignal.timeout(4000) })
    if (!res.ok) return null
    const j = await res.json()
    // {id, version, data} эсвэл {success, data: {id, version, data}}
    const body = j && 'success' in j && j.data && typeof j.data === 'object' && 'data' in j.data ? j.data : j
    const doc = (body?.data ?? null) as CatalogDoc | null
    return makeCatalogPatch(doc)
  } catch {
    return null
  }
}

/** Серверт: админы каталог + Prinity-ийн засварыг татаад хэрэглэнэ (feed, sitemap, layout) */
export async function loadSiteData(): Promise<SiteData> {
  const [patch, overrides] = await Promise.all([fetchCatalogPatch(), fetchOverrides()])
  const d = { patch, overrides }
  applySiteData(d)
  return d
}

/** Хуучин нэр — loadSiteData-тай ижил */
export async function loadOverrides() {
  return (await loadSiteData()).overrides
}
