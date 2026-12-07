/**
 * bizprint.mn-ийн өөрийн бүтээгдэхүүний каталог / үнийн санал — сайтын хамгийн сүүлийн каталогоос (админы засвар,
 * Prinity-ийн нэр/зураг орсон) автоматаар CatalogData бүтээнэ. PDF-ийг каталог үүсгэгчийн хөдөлгүүрээр (buildCatalogPdf) гаргана.
 */
import { catalog, fmt, fromPrice, getItem } from '@/lib/pricing'
import { products, type CatalogProduct as SiteProduct } from '@/lib/pricing/taxonomy'
import { cardPrice } from '@/components/site/ShopCatalog'
import { SITE_CONFIG } from '@/lib/config'
import { DEFAULT_SETTINGS, normalizeCatalog, type CatalogData, type CatalogTemplate } from './types'

export const SITE_BRAND = {
  name: 'BizPrint',
  tagline: 'Хэвлэл, сурталчилгааны бүх шийдэл нэг дор',
  about:
    'BizPrint нь нэрийн хуудаснаас эхлээд брошур, ном, баннер, туг, хаяг реклам, промо бэлэг, шагнал хүртэл хэвлэл, ' +
    'сурталчилгааны бүтээгдэхүүнийг нэг дороос, албан үнээр нийлүүлдэг. Үнэ бүгд НӨАТ орсон; дизайн, эх бэлтгэлийг манай мэргэжилтнүүд хийж өгнө. ' +
    'Захиалгаа bizprint.mn-ээр онлайнаар эсвэл утсаар өгөөрэй.',
  logo: '/brand/bizprint-logo-1024.png',
  cover: '/brand/store-cover.jpg',
  primary: '#D9531F',
  secondary: '#1f2937',
  phone: SITE_CONFIG.phoneDisplay,
  email: SITE_CONFIG.email,
  website: 'bizprint.mn',
  address: SITE_CONFIG.address,
  facebook: 'facebook.com/bizprintpro',
}

/** Каталогт орох ангилал → бараа (сайтын цэсийн дараалал) */
export function siteTree() {
  return catalog.categories
    .map((cat) => ({ cat, items: products.filter((p) => p.cat === cat && p.img?.[0]) }))
    .filter((g) => g.items.length)
}

const abs = (u: string) => (u.startsWith('/') && typeof window !== 'undefined' ? window.location.origin + u : u)

/** Барааны үнийн сонголтууд (хамгийн ихдээ 4) — «300гр, энгийн: 450₮/ш» */
function optionLines(p: SiteProduct) {
  const seen = new Set<string>()
  const out: string[] = []
  for (const c of p.codes) {
    const it = getItem(c)
    if (!it || it.addon) continue
    const label = (it.option || it.family || '').trim()
    if (!label || seen.has(label)) continue
    seen.add(label)
    const f = fromPrice(it)
    out.push(`${label}: ${fmt(f.inc)}/${f.per}`)
    if (out.length >= 4) break
  }
  return out
}

export type SiteCatalogOptions = {
  slugs: string[]
  template: CatalogTemplate
  prices: boolean
  /** Хэнд зориулж бэлтгэсэн (нэвтэрсэн хэрэглэгч, байгууллага) */
  forName?: string
  full: boolean
}

export function buildSiteCatalog(o: SiteCatalogOptions): CatalogData {
  const want = new Set(o.slugs)
  const picked = siteTree().flatMap((g) => g.items.filter((p) => want.has(p.slug)))
  const date = new Date()
  const ym = `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}`
  const cats = [...new Set(picked.map((p) => p.cat))]
  const title = o.full ? `Бүтээгдэхүүний каталог ${ym}` : `Үнийн санал ${ym}`
  const forLine = o.forName ? `${o.forName}-д зориулж бэлтгэв · ` : ''
  return normalizeCatalog({
    title,
    brand: { ...SITE_BRAND, tagline: o.full ? SITE_BRAND.tagline : cats.slice(0, 6).join(' · '), logo: abs(SITE_BRAND.logo), cover: abs(SITE_BRAND.cover) },
    products: picked.map((p) => {
      const pr = cardPrice(p)
      const opts = optionLines(p)
      const about = (p.about || '').trim()
      return {
        id: p.slug,
        sku: p.slug,
        name: p.name,
        price: o.prices && pr.value ? pr.value : null,
        old_price: null,
        unit: o.prices && pr.value ? (pr.from ? `${pr.per || 'ш'}-аас` : '') : '',
        category: p.cat,
        description: [about, o.prices && opts.length ? opts.join(' · ') : ''].filter(Boolean).join('\n'),
        image: abs(p.img[0]),
        images: (p.img || []).slice(1, 4).map(abs),
        kind: 'product' as const,
      }
    }),
    settings: {
      ...DEFAULT_SETTINGS,
      template: o.template,
      cover: 'full',
      size: 'A4',
      show_prices: o.prices,
      currency: '₮',
      footer: `${forLine}Үнэ ${date.toISOString().slice(0, 10)}-ны байдлаар, НӨАТ орсон · bizprint.mn`,
      image_fit: 'cover',
      image_ratio: '1:1',
      openers: o.full && o.template !== 'list',
      font: 'montserrat',
      ordering: true,
    },
  })
}
