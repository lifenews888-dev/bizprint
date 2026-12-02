'use client'

import { applySiteData, type SiteData } from '@/lib/pricing/live'

/** Админы каталог ба Prinity-ийн засварыг хөтчийн талд (hydration-аас өмнө) хэрэглэнэ — layout-д children-ээс өмнө байрлана */
export default function CatalogOverrides({ data }: { data: SiteData }) {
  applySiteData(data)
  return null
}
