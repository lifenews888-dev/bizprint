import { loadOverrides } from '@/lib/pricing/overrides'
import { facebookCsv } from '@/lib/pricing/feed'

export const dynamic = 'force-dynamic' // үргэлж шинэ (CDN 5 мин кэшлэнэ)
export const revalidate = 300 // Prinity-ийн засвар 5 минутын дотор Яриа, Facebook-д хүрнэ

/** Facebook / Instagram Commerce Manager → Data sources → Scheduled feed: https://bizprint.mn/feed/facebook.csv */
export async function GET() {
  await loadOverrides()
  return new Response(facebookCsv(), {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600' },
  })
}
