import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import PublicCatalog from './PublicCatalog'
import type { CatalogData } from '@/lib/catalog/types'

const API = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/$/, '')
const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://bizprint.mn').replace(/\/$/, '')

type Pub = CatalogData & { slug: string; updated_at?: string }

async function load(slug: string): Promise<Pub | null> {
  if (!/^[a-z0-9-]{1,80}$/i.test(slug)) return null
  try {
    const r = await fetch(`${API}/api/catalogs/public/${encodeURIComponent(slug)}`, { next: { revalidate: 60 } })
    if (!r.ok) return null
    return (await r.json()) as Pub
  } catch { return null }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const c = await load(slug)
  if (!c) return { title: 'Каталог олдсонгүй', robots: { index: false } }
  const name = c.brand?.name || c.title
  const desc = (c.brand?.tagline || c.brand?.about || `${name} — бүтээгдэхүүний каталог`).slice(0, 160)
  const image = c.brand?.cover || c.brand?.logo
  return {
    title: `${c.title || name} | Каталог`,
    description: desc,
    alternates: { canonical: `${SITE}/c/${c.slug}` },
    openGraph: { title: c.title || name, description: desc, url: `${SITE}/c/${c.slug}`, type: 'website', images: image ? [{ url: image }] : undefined },
  }
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const c = await load(slug)
  if (!c) notFound()
  return <PublicCatalog initial={c} url={`${SITE}/c/${c.slug}`} />
}
