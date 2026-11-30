import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import ShopCatalog from '@/components/site/ShopCatalog'
import { USE_CASES, useCase } from '@/lib/pricing/taxonomy'

export function generateStaticParams() {
  return USE_CASES.map((u) => ({ slug: u.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const u = useCase((await params).slug)
  return {
    title: `${u?.name || 'Дэлгүүр'} — хэвлэл, сурталчилгаа | BizPrint`,
    description: u?.about,
    alternates: { canonical: `https://bizprint.mn/shop/for/${u?.slug || ''}` },
  }
}

export default async function UseCasePage({ params }: { params: Promise<{ slug: string }> }) {
  const u = useCase((await params).slug)
  if (!u) notFound()
  return <ShopCatalog useCase={u} />
}
