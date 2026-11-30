'use client'

import { applyOverrides, type ProductOverride } from '@/lib/pricing/taxonomy'

/** Prinity-ийн засварыг хөтчийн талд (hydration-аас өмнө) хэрэглэнэ — layout-д children-ээс өмнө байрлана */
export default function CatalogOverrides({ data }: { data: ProductOverride[] }) {
  applyOverrides(data)
  return null
}
