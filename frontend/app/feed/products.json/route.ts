import { loadOverrides } from '@/lib/pricing/overrides'
import { feedJson } from '@/lib/pricing/feed'

export const revalidate = 3600

/** Яриа, n8n, бусад сайтад зориулсан бүтээгдэхүүний нэгдсэн feed (CORS нээлттэй) */
export async function GET() {
  await loadOverrides()
  return Response.json(feedJson(), {
    headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' },
  })
}
