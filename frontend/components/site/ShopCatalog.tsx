'use client'

/**
 * Дэлгүүр — онлайн дэлгүүрийн хэлбэр: зүүн талд ангилал (дэд ангилалтай), үнийн хязгаар, шошго (Шинэ, Хямдралтай, Эрэлттэй),
 * салбараар шүүлт; дээр нь төрлийн chip, эрэмбэлэлт, сүлжээ/жагсаалт харагдац. Шүүлт URL-д (?sort=new&tag=hot&sub=…) хадгалагдана.
 * /shop — бүх бараа, /shop/category/[slug] — ангилал, /shop/for/[slug] — салбар, арга хэмжээ. Өгөгдөл: lib/pricing/taxonomy.
 */
import { useEffect, useMemo, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { BookOpen, ChevronDown, Heart, LayoutGrid, List, Search, ShoppingCart, SlidersHorizontal, X } from 'lucide-react'
import { useStore } from '@/lib/store'
import { catalog, catSlug, getItem, isQuoteType, typeFromPrice, typesOf, type ProductType } from '@/lib/pricing'
import { USE_CASES, products, productsOfCat, productsOfUseCase, subsOfCat, type UseCase } from '@/lib/pricing/taxonomy'
import { defaultLine, money } from '@/lib/pricing/cart'
import { BLUE } from './blue'
import { TAGS, tagsOf, type Tag } from '@/lib/pricing/tags'

type Sort = 'featured' | 'new' | 'hot' | 'sale' | 'price-asc' | 'price-desc' | 'name'
const SORTS: Array<[Sort, string]> = [['featured', 'Онцолсон'], ['new', 'Шинэ эхэндээ'], ['hot', 'Эрэлттэй эхэндээ'], ['sale', 'Хямдралтай эхэндээ'], ['price-asc', 'Үнэ: багаас их'], ['price-desc', 'Үнэ: ихээс бага'], ['name', 'Нэрээр']]
type View = 'grid' | 'list'
type P = ProductType & { sub?: string; subName?: string }
const tagsOfP = (t: P) => tagsOf(t, t.sub || t.slug)

function Badges({ t }: { t: P }) {
  const tg = tagsOfP(t)
  if (!tg.length) return null
  return (
    <span className="absolute right-2 top-2 z-[1] flex flex-col items-end gap-1">
      {TAGS.filter(([k]) => tg.includes(k)).map(([k, l, c]) => (
        <span key={k} className="rounded-full px-2 py-0.5 text-[11.5px] font-semibold text-white shadow-sm" style={{ background: c }}>{l}</span>
      ))}
    </span>
  )
}

/** Картанд харуулах үнэ: шууд нэмэх анхдагч сонголтын үнэ, байхгүй бол «-аас» үнэ */
export function cardPrice(t: ProductType) {
  const d = defaultLine(t)
  // Тиражаар бодогдох бараанд (үзэг, дэвтэр, power bank …) нийт дүн биш ширхгийн «-аас» үнэ — 770,000₮ мэт харагдахгүй
  if (d && getItem(d.line.code)?.unit !== 'tier') return { value: d.priced.inc, from: false, per: '' }
  const f = typeFromPrice(t)
  return { value: f.inc, from: true, per: f.per }
}

export function ProductCard({ t, view = 'grid' }: { t: P; view?: View }) {
  const { toggleWishlist, isWished } = useStore()
  const quote = isQuoteType(t)
  const price = cardPrice(t)
  const quick = quote ? null : defaultLine(t)
  const wished = isWished(`type:${t.slug}`)
  const list = view === 'list'
  return (
    <div className={`group flex rounded-xl border border-gray-200 bg-white p-2.5 transition-shadow duration-300 hover:shadow-[0_8px_24px_rgba(17,24,39,0.08)] ${list ? 'flex-row items-center gap-4' : 'flex-col'}`}>
      <Link href={`/product/${t.slug}`} className={`relative block aspect-square shrink-0 overflow-hidden rounded-lg bg-gray-100 ${list ? 'w-28 sm:w-36' : ''}`}>
        <Image src={t.img[0]} alt={t.name} fill sizes={list ? '144px' : '(min-width: 1536px) 18vw, (min-width: 1280px) 22vw, (min-width: 768px) 30vw, 50vw'} className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
        <Badges t={t} />
      </Link>
      <div className={`flex min-w-0 flex-1 ${list ? 'flex-col sm:flex-row sm:items-center sm:gap-6' : 'flex-col'}`}>
      <div className="min-w-0 flex-1">
      <Link href={`/product/${t.slug}`} className={`line-clamp-2 leading-snug text-gray-900 hover:underline ${list ? 'text-[17px] font-medium' : 'mt-2.5 text-[15.5px]'}`}>{t.name}</Link>
      {list && t.about && <p className="mt-1 line-clamp-2 text-[14px] text-gray-500">{t.about}</p>}
      {quote ? (
        <p className={`mt-1 font-medium text-gray-600 ${list ? 'text-[16px]' : 'text-[14.5px]'}`}>Үнийн санал авна</p>
      ) : (
        <p className={`mt-1 font-bold text-gray-900 ${list ? 'text-[17px]' : 'text-[16px]'}`}>{money(price.value)}{price.from && <span className="font-normal text-gray-500">{price.per ? ` / ${price.per}` : ''}-аас</span>}</p>
      )}
      </div>
      <div className={`flex items-center gap-1.5 ${list ? 'mt-2 sm:mt-0 sm:w-[220px]' : 'mt-auto pt-3'}`}>
        {/* Шууд сагсанд нэмэхгүй: захиалга бүрт хэвлэлийн эх файлын сонголт (файл бэлэн / зөвлөгөө / загвар) заавал хийгдэнэ */}
        {quick ? (
          <Link href={`/product/${t.slug}#artwork`} className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-[14px] font-medium text-white transition-colors hover:bg-[#B8431A]" style={{ background: BLUE }}>
            <ShoppingCart size={14} /> Захиалах
          </Link>
        ) : (
          <Link href={`/product/${t.slug}${quote ? '#quote' : ''}`} className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-[14px] font-medium text-white hover:bg-[#B8431A]" style={{ background: BLUE }}>
            {quote ? 'Үнийн санал авах' : t.print ? 'Үнэ бодох' : 'Хэмжээ сонгох'}
          </Link>
        )}
        <button type="button" onClick={() => toggleWishlist(`type:${t.slug}`)} aria-pressed={wished} aria-label="Хадгалах"
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors ${wished ? 'border-red-200 text-red-500' : 'border-gray-300 text-gray-700 hover:border-gray-400'}`}>
          <Heart size={14} fill={wished ? 'currentColor' : 'none'} />
        </button>
      </div>
      </div>
    </div>
  )
}

export function TypeGrid({ types, view = 'grid', dense = false }: { types: P[]; view?: View; dense?: boolean }) {
  if (view === 'list') return <div className="space-y-3">{types.map((t) => <ProductCard key={t.slug} t={t} view="list" />)}</div>
  return (
    <div className={`grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 ${dense ? 'xl:grid-cols-4 2xl:grid-cols-5' : 'xl:grid-cols-4'}`}>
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

/** Зүүн талын шүүлтүүр (компьютерт байнга, утсанд «Шүүлтүүр» товчоор гарна) */
function Sidebar({ active, sub, setSub, useCase, tags, toggleTag, lo, hi, range, setRange, counts }: {
  active?: string; sub: string; setSub: (s: string) => void; useCase?: UseCase
  tags: Tag[]; toggleTag: (t: Tag) => void; lo: number; hi: number; range: [number, number]; setRange: (r: [number, number]) => void
  counts: Record<Tag, number>
}) {
  const [openCat, setOpenCat] = useState<string | null>(active || null)
  const step = hi > 200000 ? 1000 : 100
  return (
    <div className="space-y-6 text-[15px]">
      <section>
        <p className="mb-2 text-[13px] font-semibold uppercase tracking-[0.08em] text-gray-500">Ангилал</p>
        <ul className="divide-y divide-gray-100">
          <li>
            <Link href="/shop" className={`flex items-center gap-2.5 py-2 ${!active && !useCase ? 'font-semibold text-gray-900' : 'text-gray-700 hover:text-gray-900'}`}>Бүх бараа <span className="ml-auto text-[12.5px] text-gray-400">{products.length}</span></Link>
          </li>
          {catalog.categories.map((c) => {
            const img = typesOf(c)[0]?.img[0]
            const open = openCat === c
            const subs = subsOfCat(c)
            const on = c === active
            return (
              <li key={c}>
                <div className="flex items-center">
                  <Link href={`/shop/category/${catSlug(c)}`} className={`flex min-w-0 flex-1 items-center gap-2.5 py-2 ${on ? 'font-semibold text-gray-900' : 'text-gray-700 hover:text-gray-900'}`}>
                    {img && <span className="relative h-8 w-8 shrink-0 overflow-hidden rounded-md bg-gray-100"><Image src={img} alt="" fill sizes="32px" className="object-cover" /></span>}
                    <span className="truncate">{c}</span>
                  </Link>
                  {subs.length > 1 && (
                    <button type="button" onClick={() => setOpenCat(open ? null : c)} aria-expanded={open} aria-label={`${c} дэд ангилал`} className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100">
                      <ChevronDown size={15} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
                    </button>
                  )}
                </div>
                {open && subs.length > 1 && (
                  <ul className="mb-2 ml-[42px] space-y-1">
                    {subs.map((s) => (
                      <li key={s.slug}>
                        {on ? (
                          <button type="button" onClick={() => setSub(sub === s.slug ? '' : s.slug)} className={`w-full text-left text-[14px] ${sub === s.slug ? 'font-semibold' : 'text-gray-600 hover:text-gray-900'}`} style={sub === s.slug ? { color: BLUE } : undefined}>
                            {s.name} <span className="text-gray-400">{s.products.length}</span>
                          </button>
                        ) : (
                          <Link href={`/shop/category/${catSlug(c)}?sub=${s.slug}`} className="text-[14px] text-gray-600 hover:text-gray-900">{s.name} <span className="text-gray-400">{s.products.length}</span></Link>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>
      </section>

      <section>
        <p className="mb-2 text-[13px] font-semibold uppercase tracking-[0.08em] text-gray-500">Шошго</p>
        <div className="space-y-1.5">
          {TAGS.map(([k, l, c]) => (
            <label key={k} className={`flex cursor-pointer items-center gap-2.5 ${counts[k] ? '' : 'opacity-40'}`}>
              <input type="checkbox" checked={tags.includes(k)} disabled={!counts[k]} onChange={() => toggleTag(k)} className="h-4 w-4 accent-[#D9531F]" />
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: c }} />
              <span className="text-gray-800">{l}</span>
              <span className="ml-auto text-[12.5px] text-gray-400">{counts[k]}</span>
            </label>
          ))}
        </div>
      </section>

      {hi > lo && (
        <section>
          <p className="mb-3 text-[13px] font-semibold uppercase tracking-[0.08em] text-gray-500">Үнэ</p>
          <div className="relative h-5">
            <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded bg-gray-200" />
            <div className="absolute top-1/2 h-1 -translate-y-1/2 rounded" style={{ background: BLUE, left: `${((range[0] - lo) / (hi - lo)) * 100}%`, right: `${100 - ((range[1] - lo) / (hi - lo)) * 100}%` }} />
            {[0, 1].map((k) => (
              <input key={k} type="range" min={lo} max={hi} step={step} value={range[k]} aria-label={k ? 'Дээд үнэ' : 'Доод үнэ'}
                onChange={(e) => { const v = Number(e.target.value); setRange(k ? [range[0], Math.max(v, range[0])] : [Math.min(v, range[1]), range[1]]) }}
                className="pointer-events-none absolute inset-0 h-5 w-full appearance-none bg-transparent [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-gray-900 [&::-moz-range-thumb]:bg-white [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-gray-900 [&::-webkit-slider-thumb]:bg-white" />
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[13.5px] text-gray-700"><span>{money(range[0])}</span><span>{money(range[1])}</span></div>
        </section>
      )}

      <section>
        <p className="mb-2 text-[13px] font-semibold uppercase tracking-[0.08em] text-gray-500">Салбар, арга хэмжээ</p>
        <ul className="space-y-1">
          {USE_CASES.map((u) => (
            <li key={u.slug}>
              <Link href={`/shop/for/${u.slug}`} className={`text-[14px] ${u.slug === useCase?.slug ? 'font-semibold' : 'text-gray-600 hover:text-gray-900'}`} style={u.slug === useCase?.slug ? { color: BLUE } : undefined}>{u.name}</Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

export default function ShopCatalog({ active, useCase }: { active?: string; useCase?: UseCase }) {
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<Sort>('featured')
  const [view, setView] = useState<View>('grid')
  const [sub, setSub] = useState('')
  const [tags, setTags] = useState<Tag[]>([])
  const [range, setRange] = useState<[number, number] | null>(null)
  const [drawer, setDrawer] = useState(false)
  const all = useMemo<P[]>(() => (useCase ? productsOfUseCase(useCase) : active ? productsOfCat(active) : products), [active, useCase])
  const subs = active ? subsOfCat(active) : []
  const price = useMemo(() => new Map(all.map((t) => [t.slug, cardPrice(t).value])), [all])
  const lo = useMemo(() => Math.min(...[...price.values()].filter((v) => v > 0), Infinity), [price])
  const hi = useMemo(() => Math.max(...price.values(), 0), [price])
  const r: [number, number] = range || [Number.isFinite(lo) ? lo : 0, hi]

  // URL-аас (?sort=new&tag=hot,sale&sub=x&view=list) эсвэл mega цэсний #дэд-ангиллаас эхлүүлнэ
  useEffect(() => {
    const read = () => {
      const p = new URLSearchParams(window.location.search)
      const s = p.get('sort') as Sort | null
      if (s && SORTS.some(([k]) => k === s)) setSort(s)
      const v = p.get('view'); if (v === 'list' || v === 'grid') setView(v)
      const tg = (p.get('tag') || '').split(',').filter((x): x is Tag => x === 'new' || x === 'sale' || x === 'hot'); if (tg.length) setTags(tg)
      const h = decodeURIComponent(window.location.hash.slice(1))
      const sb = p.get('sub') || h
      if (sb && subs.some((x) => x.slug === sb)) setSub(sb)
    }
    read()
    window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active])
  useEffect(() => {
    const p = new URLSearchParams()
    if (sort !== 'featured') p.set('sort', sort)
    if (tags.length) p.set('tag', tags.join(','))
    if (sub) p.set('sub', sub)
    if (view === 'list') p.set('view', 'list')
    const qs = p.toString()
    history.replaceState(null, '', window.location.pathname + (qs ? `?${qs}` : ''))
  }, [sort, tags, sub, view])
  useEffect(() => { setRange(null) }, [active, useCase])

  const base = useMemo(() => (sub ? all.filter((t) => t.sub === sub) : all), [all, sub])
  const counts = useMemo(() => Object.fromEntries(TAGS.map(([k]) => [k, base.filter((t) => tagsOfP(t).includes(k)).length])) as Record<Tag, number>, [base])
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase()
    let list = base.filter((t) => {
      if (s && !`${t.name} ${t.subName || ''} ${t.cat} ${t.about || ''}`.toLowerCase().includes(s)) return false
      if (tags.length && !tags.some((k) => tagsOfP(t).includes(k))) return false
      const v = price.get(t.slug) || 0
      return !range || (v >= range[0] && v <= range[1])
    })
    const has = (k: Tag) => (t: P) => (tagsOfP(t).includes(k) ? 0 : 1)
    list = [...list]
    if (sort === 'new' || sort === 'hot' || sort === 'sale') { const f = has(sort); list.sort((a, b) => f(a) - f(b)) }
    if (sort === 'price-asc') list.sort((a, b) => (price.get(a.slug) || 0) - (price.get(b.slug) || 0))
    if (sort === 'price-desc') list.sort((a, b) => (price.get(b.slug) || 0) - (price.get(a.slug) || 0))
    if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'mn'))
    return list
  }, [base, q, tags, range, sort, price])

  const title = useCase?.name || active || 'Бүх бараа'
  const subName = subs.find((s) => s.slug === sub)?.name
  const toggleTag = (k: Tag) => setTags((x) => (x.includes(k) ? x.filter((y) => y !== k) : [...x, k]))
  const filtered = !!(sub || tags.length || range || q.trim())
  const reset = () => { setSub(''); setTags([]); setRange(null); setQ('') }
  const side = <Sidebar active={active} sub={sub} setSub={(s) => { setSub(s); setDrawer(false) }} useCase={useCase} tags={tags} toggleTag={toggleTag} lo={Number.isFinite(lo) ? lo : 0} hi={hi} range={r} setRange={setRange} counts={counts} />

  return (
    <div className="bg-white">
      <div className="mx-auto max-w-[1440px] px-4 pb-20 pt-5 sm:px-6">
        <Crumbs items={[['Нүүр', '/'], ['Дэлгүүр', '/shop'], ...(active || useCase ? [[title, subName ? (active ? `/shop/category/${catSlug(active)}` : undefined) : undefined] as [string, string?]] : []), ...(subName ? [[subName] as [string]] : [])]} />
        <div className="flex gap-8">
          <aside className="hidden w-[250px] shrink-0 lg:block">
            <div className="sticky top-24 max-h-[calc(100vh-120px)] overflow-y-auto pb-6 pr-1 [scrollbar-width:thin]">{side}</div>
          </aside>

          <main className="min-w-0 flex-1">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h1 data-keep-size className="text-[26px] font-semibold tracking-[-0.01em] text-gray-900 sm:text-[30px]">
                {subName || title} <span className="ml-1 align-middle text-[15px] font-normal text-gray-400">{shown.length} бүтээгдэхүүн</span>
              </h1>
              {!active && !useCase && (
                <div className="flex flex-wrap gap-2">
                  <Link href="/catalog-download" className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[14px] font-medium hover:bg-orange-50" style={{ color: BLUE, borderColor: BLUE }}><BookOpen size={15} /> Каталог (PDF)</Link>
                  <Link href="/zagvar" className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[14px] font-medium hover:bg-orange-50" style={{ color: BLUE, borderColor: BLUE }}>✏️ Загвараар бэлдэх</Link>
                </div>
              )}
            </div>
            {useCase?.about && <p className="mt-1.5 max-w-[760px] text-[15px] leading-[1.6] text-gray-600">{useCase.about}</p>}

            {/* Төрлийн chip (ангилалд) эсвэл ангиллын chip (бүх бараанд) */}
            <nav className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden" aria-label="Төрөл">
              {active && subs.length > 1 && subs.map((s) => (
                <button key={s.slug} type="button" onClick={() => setSub(sub === s.slug ? '' : s.slug)} aria-pressed={sub === s.slug}
                  className={`shrink-0 whitespace-nowrap rounded-lg border px-3 py-1.5 text-[13.5px] transition-colors ${sub === s.slug ? 'border-transparent text-white' : 'border-gray-200 text-gray-700 hover:border-gray-400'}`} style={sub === s.slug ? { background: BLUE } : undefined}>
                  {s.name}
                </button>
              ))}
              {!active && !useCase && catalog.categories.map((c) => (
                <Link key={c} href={`/shop/category/${catSlug(c)}`} className="shrink-0 whitespace-nowrap rounded-lg border border-gray-200 px-3 py-1.5 text-[13.5px] text-gray-700 hover:border-gray-400">{c}</Link>
              ))}
            </nav>

            <div className="mt-4 flex flex-wrap items-center gap-2 border-y border-gray-100 py-2.5">
              <button type="button" onClick={() => setDrawer(true)} className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-gray-200 px-3 text-[14px] text-gray-800 lg:hidden"><SlidersHorizontal size={15} /> Шүүлтүүр</button>
              <label className="relative order-first w-full sm:order-none sm:w-auto sm:min-w-[180px] sm:flex-1 sm:max-w-[320px]">
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`${subName || title}-аас хайх…`}
                  className="h-10 w-full rounded-lg border-0 bg-gray-100 pl-3 pr-9 text-[15px] text-gray-900 outline-none focus:ring-2 focus:ring-[#D9531F]/30" aria-label="Бараа хайх" />
                <Search size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500" />
              </label>
              <div className="hidden flex-wrap gap-1.5 md:flex">
                {TAGS.map(([k, l, c]) => counts[k] > 0 && (
                  <button key={k} type="button" onClick={() => toggleTag(k)} aria-pressed={tags.includes(k)}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13.5px] ${tags.includes(k) ? 'border-transparent text-white' : 'border-gray-200 text-gray-700 hover:border-gray-400'}`} style={tags.includes(k) ? { background: c } : undefined}>
                    {!tags.includes(k) && <span className="h-2 w-2 rounded-full" style={{ background: c }} />}{l}
                  </button>
                ))}
              </div>
              <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
                <div className="flex rounded-lg border border-gray-200 p-0.5">
                  {([['grid', LayoutGrid, 'Сүлжээ'], ['list', List, 'Жагсаалт']] as const).map(([v, Icon, l]) => (
                    <button key={v} type="button" onClick={() => setView(v)} aria-pressed={view === v} aria-label={l} className={`rounded-md p-1.5 ${view === v ? 'bg-gray-900 text-white' : 'text-gray-500 hover:text-gray-900'}`}><Icon size={16} /></button>
                  ))}
                </div>
                <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Эрэмбэлэх" className="h-10 w-[140px] cursor-pointer rounded-lg border border-gray-200 bg-white px-2 text-[14px] font-medium text-gray-900 outline-none sm:w-auto sm:px-2.5">
                  {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
            </div>
            {filtered && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-[13.5px]">
                {subName && <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-3 py-1">{subName}<button onClick={() => setSub('')} aria-label="Хасах"><X size={13} /></button></span>}
                {tags.map((k) => <span key={k} className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-3 py-1">{TAGS.find(([x]) => x === k)?.[1]}<button onClick={() => toggleTag(k)} aria-label="Хасах"><X size={13} /></button></span>)}
                {range && <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-3 py-1">{money(range[0])} – {money(range[1])}<button onClick={() => setRange(null)} aria-label="Хасах"><X size={13} /></button></span>}
                <button onClick={reset} className="font-medium hover:underline" style={{ color: BLUE }}>Бүгдийг арилгах</button>
              </div>
            )}

            <div className="mt-5">
              {shown.length ? <TypeGrid types={shown} view={view} dense /> : (
                <div className="py-16 text-center text-[16px] text-gray-500">Шүүлтэд тохирох бараа олдсонгүй. <button onClick={reset} className="font-medium hover:underline" style={{ color: BLUE }}>Шүүлтийг арилгах</button></div>
              )}
            </div>
            <p className="mt-10 text-center text-[13.5px] text-gray-500">Бүх үнэ НӨАТ орсон · {catalog.version}</p>
          </main>
        </div>
      </div>

      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Шүүлтүүр">
          <button className="absolute inset-0 bg-black/40" onClick={() => setDrawer(false)} aria-label="Хаах" />
          <div className="absolute inset-y-0 left-0 w-[86%] max-w-[340px] overflow-y-auto bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-[18px] font-semibold">Шүүлтүүр</span>
              <button onClick={() => setDrawer(false)} className="rounded-full bg-gray-100 p-2" aria-label="Хаах"><X size={16} /></button>
            </div>
            {side}
            <button onClick={() => setDrawer(false)} className="mt-6 h-11 w-full rounded-full text-[15px] font-medium text-white" style={{ background: BLUE }}>{shown.length} бараа харах</button>
          </div>
        </div>
      )}
    </div>
  )
}
