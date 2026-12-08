'use client'

/**
 * Дэлгүүр — Vistaprint маягаар: Ангилал → Дэд ангилал → Бараа (lib/pricing/taxonomy).
 * /shop: ангиллын chip, салбар/арга хэмжээ, ангилал бүрийн хэсэг; /shop/category/[slug]: дэд ангиллаар бүлэглэсэн бараа;
 * /shop/for/[slug]: салбар, арга хэмжээний бараа. Хайлт, эрэмбэлэлт бүгдэд.
 */
import { useEffect, useMemo, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { BookOpen, Heart, Search, ShoppingCart } from 'lucide-react'
import { useStore } from '@/lib/store'
import { catalog, catSlug, getItem, typeFromPrice, typesOf, type ProductType } from '@/lib/pricing'
import { USE_CASES, products, productsOfCat, productsOfUseCase, subsOfCat, type UseCase } from '@/lib/pricing/taxonomy'
import { defaultLine, money } from '@/lib/pricing/cart'
import { BLUE } from './blue'
import { scrollToHash } from './SiteNav'

type Sort = 'featured' | 'price-asc' | 'price-desc' | 'name'
const SORTS: Array<[Sort, string]> = [['featured', 'Онцолсон'], ['price-asc', 'Үнэ: багаас их'], ['price-desc', 'Үнэ: ихээс бага'], ['name', 'Нэрээр']]

/** Картанд харуулах үнэ: шууд нэмэх анхдагч сонголтын үнэ, байхгүй бол «-аас» үнэ */
export function cardPrice(t: ProductType) {
  const d = defaultLine(t)
  // Тиражаар бодогдох бараанд (үзэг, дэвтэр, power bank …) нийт дүн биш ширхгийн «-аас» үнэ — 770,000₮ мэт харагдахгүй
  if (d && getItem(d.line.code)?.unit !== 'tier') return { value: d.priced.inc, from: false, per: '' }
  const f = typeFromPrice(t)
  return { value: f.inc, from: true, per: f.per }
}

export function ProductCard({ t }: { t: ProductType }) {
  const { toggleWishlist, isWished } = useStore()
  const price = cardPrice(t)
  const quick = defaultLine(t)
  const wished = isWished(`type:${t.slug}`)
  return (
    <div className="group flex flex-col rounded-xl border border-gray-200 bg-white p-2.5 transition-shadow duration-300 hover:shadow-[0_8px_24px_rgba(17,24,39,0.08)]">
      <Link href={`/product/${t.slug}`} className="relative block aspect-square overflow-hidden rounded-lg bg-gray-100">
        <Image src={t.img[0]} alt={t.name} fill sizes="(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 50vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
      </Link>
      <Link href={`/product/${t.slug}`} className="mt-2.5 line-clamp-2 text-[17px] leading-snug text-gray-900 hover:underline">{t.name}</Link>
      <p className="mt-1 text-[16px] font-bold text-gray-900">{money(price.value)}{price.from && <span className="font-normal text-gray-500">{price.per ? ` / ${price.per}` : ''}-аас</span>}</p>
      <div className="mt-auto flex items-center gap-1.5 pt-3">
        {/* Шууд сагсанд нэмэхгүй: захиалга бүрт хэвлэлийн эх файлын сонголт (файл бэлэн / зөвлөгөө / загвар) заавал хийгдэнэ */}
        {quick ? (
          <Link href={`/product/${t.slug}#artwork`} className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-[14px] font-medium text-white transition-colors hover:bg-[#B8431A]" style={{ background: BLUE }}>
            <ShoppingCart size={14} /> Захиалах
          </Link>
        ) : (
          <Link href={`/product/${t.slug}`} className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-[14px] font-medium text-white hover:bg-[#B8431A]" style={{ background: BLUE }}>
            {t.print ? 'Үнэ бодох' : 'Хэмжээ сонгох'}
          </Link>
        )}
        <button type="button" onClick={() => toggleWishlist(`type:${t.slug}`)} aria-pressed={wished} aria-label="Хадгалах"
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors ${wished ? 'border-red-200 text-red-500' : 'border-gray-300 text-gray-700 hover:border-gray-400'}`}>
          <Heart size={14} fill={wished ? 'currentColor' : 'none'} />
        </button>
      </div>
    </div>
  )
}

export function TypeGrid({ types }: { types: ProductType[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
      {types.map((t) => <ProductCard key={t.slug} t={t} />)}
    </div>
  )
}


const Crumbs = ({ items }: { items: Array<[string, string?]> }) => (
  <nav className="mb-4 flex flex-wrap items-center gap-2 text-[16px]" aria-label="Байршил">
    {items.map(([label, href], i) => (
      <span key={label} className="flex items-center gap-2">
        {i > 0 && <span className="text-gray-400">/</span>}
        {href ? <Link href={href} className="hover:underline" style={{ color: BLUE }}>{label}</Link> : <span className="text-gray-900">{label}</span>}
      </span>
    ))}
  </nav>
)

/** Салбар, арга хэмжээний chip-үүд (Vistaprint «Shop by industry») */
export function UseCaseChips({ current }: { current?: string }) {
  return (
    // Утсан дээр нэг мөрөнд хажуу тийш гүйлгэнэ (өмнө нь 10 том товч бүтэн дэлгэц дүүргэдэг байв)
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
      {USE_CASES.map((u) => (
        <Link key={u.slug} href={`/shop/for/${u.slug}`} aria-current={u.slug === current ? 'page' : undefined}
          className={`shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-[14px] sm:px-4 sm:py-2 sm:text-[15px] transition-colors ${u.slug === current ? 'border-transparent text-white' : 'border-gray-300 text-gray-800 hover:border-gray-500'}`}
          style={u.slug === current ? { background: BLUE } : undefined}>
          {u.name}
        </Link>
      ))}
    </div>
  )
}

function Section({ id, title, href, count, list }: { id?: string; title: string; href?: string; count?: number; list: ProductType[] }) {
  return (
    <section id={id} className="scroll-mt-24 pt-10 first:pt-4">
      <div className="mb-4 flex items-end justify-between gap-4 border-b border-gray-200 pb-3">
        <h2 className="text-[24px] font-normal text-gray-900">{title}{count !== undefined && <span className="ml-2 text-[16px] text-gray-500">{count}</span>}</h2>
        {href && <Link href={href} className="shrink-0 text-[15px] font-medium hover:underline" style={{ color: BLUE }}>Бүгдийг харах →</Link>}
      </div>
      <TypeGrid types={list} />
    </section>
  )
}

export default function ShopCatalog({ active, useCase }: { active?: string; useCase?: UseCase }) {
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<Sort>('featured')
  const all = useMemo(() => (useCase ? productsOfUseCase(useCase) : active ? productsOfCat(active) : products), [active, useCase])
  const flat = useMemo(() => {
    const s = q.trim().toLowerCase()
    const list = s ? all.filter((t) => `${t.name} ${t.subName} ${t.cat} ${t.about || ''}`.toLowerCase().includes(s)) : [...all]
    if (sort === 'price-asc') list.sort((a, b) => cardPrice(a).value - cardPrice(b).value)
    if (sort === 'price-desc') list.sort((a, b) => cardPrice(b).value - cardPrice(a).value)
    if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'mn'))
    return list
  }, [all, q, sort])
  const grouped = !q.trim() && sort === 'featured'

  // /shop/category/x#sub — өөр хуудаснаас ирэхэд тухайн төрөл рүү гүйлгэнэ (зураг ачаалахыг хүлээж давтана)
  useEffect(() => {
    const go = () => {
      const h = window.location.hash.slice(1)
      if (!h) return
      let n = 0
      const tick = () => { if (!scrollToHash(h, false) && ++n < 20) setTimeout(tick, 100) }
      tick()
      setTimeout(() => scrollToHash(h, false), 700)
    }
    go()
    window.addEventListener('hashchange', go)
    return () => window.removeEventListener('hashchange', go)
  }, [])
  const subs = active ? subsOfCat(active) : []
  // Төрөл бүр нэг л бараатай олон төрөл (жишээ нь 24 бэлгийн сет) — төрлөөр хуваахгүй, нэг сүлжээгээр харуулна
  const flatCat = active ? subs.length > 6 && subs.every((s) => s.products.length === 1) : false
  const title = useCase?.name || active || 'Бүх бараа'

  return (
    <div className="bg-white">
      <div className="mx-auto max-w-[1240px] px-4 pb-20 pt-6 sm:px-6">
        {(active || useCase) && <Crumbs items={[['Бүх бараа', '/shop'], [title]]} />}
        <h1 data-keep-size className="text-[34px] font-normal tracking-[-0.01em] text-gray-900 sm:text-[40px]">{title}</h1>
        <p className="mt-2 max-w-[760px] text-[17px] leading-[1.6] text-gray-600">
          {useCase?.about || (active ? `${all.length} бараа · ${subs.length} төрөл. Албан үнэ, НӨАТ орсон — сонголтоо хийгээд шууд захиална.` : `${products.length} бараа, ${catalog.types.length} төрөл, ${catalog.categories.length} ангилал. Албан үнэ, НӨАТ орсон.`)}
        </p>

        {!active && !useCase && (
          <Link href="/catalog-download" className="mt-4 inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[15px] font-medium hover:bg-orange-50" style={{ color: BLUE, borderColor: BLUE }}>
            <BookOpen size={16} /> Каталог, үнийн санал татах (PDF)
          </Link>
        )}
        {!active && !useCase && (
          <Link href="/zagvar" className="ml-2 mt-4 inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[15px] font-medium hover:bg-orange-50" style={{ color: BLUE, borderColor: BLUE }}>
            ✏️ Флаер, бланк, урилгаа загвараар өөрөө бэлдэх
          </Link>
        )}
        {!active && !useCase && (
          <nav className="-mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-2" style={{ scrollbarWidth: 'thin' }} aria-label="Ангилал">
            {catalog.categories.map((c) => {
              const img = typesOf(c)[0]?.img[0]
              return (
                <Link key={c} href={`/shop/category/${catSlug(c)}`} className="flex shrink-0 items-center gap-2.5 rounded-xl border border-gray-200 bg-white py-1.5 pl-1.5 pr-4 text-[16px] text-gray-800 transition-colors hover:border-gray-400">
                  {img && <span className="relative h-9 w-9 overflow-hidden rounded-md bg-gray-100"><Image src={img} alt="" fill sizes="36px" className="object-cover" /></span>}
                  {c}
                </Link>
              )
            })}
          </nav>
        )}
        {active && subs.length > 1 && !flatCat && (
          <nav className="-mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-2" aria-label="Төрөл">
            {subs.map((s) => (
              <a key={s.slug} href={`#${s.slug}`} className="flex shrink-0 items-center gap-2.5 rounded-xl border border-gray-200 bg-white py-1.5 pl-1.5 pr-4 text-[16px] text-gray-800 transition-colors hover:border-gray-400">
                {s.img && <span className="relative h-9 w-9 overflow-hidden rounded-md bg-gray-100"><Image src={s.img} alt="" fill sizes="36px" className="object-cover" /></span>}
                {s.name} <span className="text-gray-400">{s.products.length}</span>
              </a>
            ))}
          </nav>
        )}
        {!active && (
          <div className="mt-5">
            <p className="mb-2 text-[13.5px] font-medium uppercase tracking-[0.08em] text-gray-500">Салбар, арга хэмжээгээр</p>
            <UseCaseChips current={useCase?.slug} />
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <label className="relative w-full max-w-[340px]">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`${title}-аас хайх…`}
              className="h-11 w-full rounded-lg border-0 bg-gray-100 pl-3 pr-9 text-[16px] text-gray-900 outline-none focus:ring-2 focus:ring-[#D9531F]/30" aria-label="Бараа хайх" />
            <Search size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500" />
          </label>
          <label className="flex items-center gap-1.5 text-[15px] text-gray-500">
            Эрэмбэлэх:
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="cursor-pointer border-0 bg-transparent text-[16px] font-medium text-gray-900 outline-none">
              {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
        </div>

        <div className="mt-2">
          {!grouped ? (
            flat.length ? <div className="pt-4"><TypeGrid types={flat} /></div> : <p className="py-16 text-center text-[16px] text-gray-500">«{q}» олдсонгүй.</p>
          ) : active && flatCat ? (
            <div className="pt-4"><TypeGrid types={all} /></div>
          ) : active ? (
            subs.map((s) => <Section key={s.slug} id={s.slug} title={s.name} count={s.products.length} list={s.products} />)
          ) : useCase ? (
            catalog.categories
              .map((c) => ({ c, list: all.filter((p) => p.cat === c) }))
              .filter((g) => g.list.length)
              .map((g) => <Section key={g.c} title={g.c} href={`/shop/category/${catSlug(g.c)}`} list={g.list} />)
          ) : (
            catalog.categories.map((c) => {
              const list = productsOfCat(c)
              return <Section key={c} id={catSlug(c)} title={c} count={list.length} href={`/shop/category/${catSlug(c)}`} list={list.slice(0, 8)} />
            })
          )}
        </div>
        <p className="mt-10 text-center text-[13.5px] text-gray-500">Бүх үнэ НӨАТ орсон · {catalog.version}</p>
      </div>
    </div>
  )
}
