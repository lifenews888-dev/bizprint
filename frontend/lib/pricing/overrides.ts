/**
 * Prinity (бараа удирдлага) → bizprint.mn: засварласан нэр, тайлбар, зураг, харагдах эсэх.
 * Серверт 5 мин кэштэй татна; Prinity унтарсан ч сайт албан жагсаалтынхаа өгөгдлөөр ажилласаар.
 */
import { applyOverrides, type ProductOverride } from './taxonomy'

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

/** Серверт: татаад шууд хэрэглэнэ (feed, sitemap, layout) */
export async function loadOverrides() {
  const list = await fetchOverrides()
  applyOverrides(list)
  return list
}
