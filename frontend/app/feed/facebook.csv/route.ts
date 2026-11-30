import { loadOverrides } from '@/lib/pricing/overrides'
import { facebookCsv } from '@/lib/pricing/feed'

export const revalidate = 3600

/** Facebook / Instagram Commerce Manager → Data sources → Scheduled feed: https://bizprint.mn/feed/facebook.csv */
export async function GET() {
  await loadOverrides()
  return new Response(facebookCsv(), {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' },
  })
}
