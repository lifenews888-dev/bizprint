import { loadOverrides } from '@/lib/pricing/overrides'
import { feedJson } from '@/lib/pricing/feed'

export const dynamic = 'force-dynamic' // үргэлж шинэ (CDN 5 мин кэшлэнэ)
export const revalidate = 300 // Prinity-ийн засвар 5 минутын дотор Яриа, Facebook-д хүрнэ

/** Яриа, n8n, бусад сайтад зориулсан бүтээгдэхүүний нэгдсэн feed (CORS нээлттэй) */
export async function GET() {
  await loadOverrides()
  return Response.json(feedJson(), {
    headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600' },
  })
}
