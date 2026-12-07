import { redirect } from 'next/navigation'

/** Хуучин «Эх бэлтгэл үнэгүй» бриф — одоо Хэвлэл бүтээгч дотор «Дизайнерт эх бэлтгүүлэх» болсон. */
const KIND: Record<string, string> = { bizcard: 'card', card: 'card', flyer: 'flyer', banner: 'banner', sign: 'sign', sticker: 'sticker', flag: 'flag', apparel: 'apparel', menu: 'menu', catalog: 'catalog', logo: 'logo' }

export default async function BriefPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const p = (await searchParams).product
  const k = KIND[String(Array.isArray(p) ? p[0] : p || '')]
  redirect('/dashboard/customer/catalogs?new=prepress' + (k ? `&kind=${k}` : ''))
}
