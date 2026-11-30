'use client'

/**
 * Дэлгүүр (umbverto-bizprint.odoo.com загвар): «Бүх бараа» гарчиг, ангиллын зурагтай chip-үүд,
 * хайлт + эрэмбэлэх, карт бүрт үнэ ба «Сагсанд нэмэх». Ангиллын хуудсанд breadcrumb + тухайн ангиллын бараа.
 * Бараа, үнэ нь албан үнийн жагсаалтаас (lib/pricing).
 */
import { useMemo, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { Heart, Search, ShoppingCart } from 'lucide-react'
import { useStore } from '@/lib/store'
import { catalog, catSlug, typeFromPrice, typesOf, type ProductType } from '@/lib/pricing'
import { cartItemFor, defaultLine, money, notifyCartAdded } from '@/lib/pricing/cart'
import { BLUE } from './blue'

type Sort = 'featured' | 'price-asc' | 'price-desc' | 'name'
const SORTS: Array<[Sort, string]> = [['featured', 'Онцолсон'], ['price-asc', 'Үнэ: багаас их'], ['price-desc', 'Үнэ: ихээс бага'], ['name', 'Нэрээр']]

/** Картанд харуулах үнэ: шууд нэмэх анхдагч сонголтын үнэ, байхгүй бол «-аас» үнэ */
export function cardPrice(t: ProductType) {
  const d = defaultLine(t)
  return d ? { value: d.priced.inc, from: false } : { value: typeFromPrice(t).inc, from: true }
}

export function ProductCard({ t }: { t: ProductType }) {
  const { addToCart, toggleWishlist, isWished } = useStore()
  const price = cardPrice(t)
  const quick = defaultLine(t)
  const wished = isWished(`type:${t.slug}`)
  const add = () => {
    if (!quick) return
    const c = cartItemFor(t, quick.line, quick.priced)
    addToCart(c.item, c.qty)
    notifyCartAdded(c.added)
  }
  return (
    <div className="group flex flex-col rounded-xl border border-gray-200 bg-white p-2.5 transition-shadow duration-300 hover:shadow-[0_8px_24px_rgba(17,24,39,0.08)]">
      <Link href={`/product/${t.slug}`} className="relative block aspect-square overflow-hidden rounded-lg bg-gray-100">
        <Image src={t.img[0]} alt={t.name} fill sizes="(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 50vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
      </Link>
      <Link href={`/product/${t.slug}`} className="mt-2.5 line-clamp-2 text-[17px] leading-snug text-gray-900 hover:underline">{t.name}</Link>
      <p className="mt-1 text-[16px] font-bold text-gray-900">{money(price.value)}{price.from && <span className="font-normal text-gray-500">-аас</span>}</p>
      <div className="mt-auto flex items-center gap-1.5 pt-3">
        {quick ? (
          <button type="button" onClick={add} className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-[14px] font-medium text-white transition-colors hover:bg-[#0842A0]" style={{ background: BLUE }}>
            <ShoppingCart size={14} /> Сагсанд нэмэх
          </button>
        ) : (
          <Link href={`/product/${t.slug}`} className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-[14px] font-medium text-white hover:bg-[#0842A0]" style={{ background: BLUE }}>
            Хэмжээ сонгох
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

export default function ShopCatalog({ active }: { active?: string }) {
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<Sort>('featured')
  const all = useMemo(() => (active ? typesOf(active) : catalog.categories.flatMap((c) => typesOf(c))), [active])
  const types = useMemo(() => {
    const s = q.trim().toLowerCase()
    const list = s ? all.filter((t) => `${t.name} ${t.cat}`.toLowerCase().includes(s)) : [...all]
    if (sort === 'price-asc') list.sort((a, b) => cardPrice(a).value - cardPrice(b).value)
    if (sort === 'price-desc') list.sort((a, b) => cardPrice(b).value - cardPrice(a).value)
    if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'mn'))
    return list
  }, [all, q, sort])

  return (
    <div className="bg-white">
      <div className="mx-auto max-w-[1240px] px-4 pb-20 pt-6 sm:px-6">
        {active && (
          <nav className="mb-4 flex flex-wrap items-center gap-2 text-[16px]" aria-label="Байршил">
            <Link href="/shop" className="hover:underline" style={{ color: BLUE }}>Бараа</Link>
            <span className="text-gray-400">/</span>
            <span className="text-gray-900">{active}</span>
          </nav>
        )}
        <h1 data-keep-size className="text-center text-[30px] font-normal tracking-[-0.01em] text-gray-900">{active || 'Бүх бараа'}</h1>

        {!active && (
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

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <label className="relative w-full max-w-[300px]">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={active ? `${active}-д хайх` : 'Хайх…'}
              className="h-10 w-full rounded-lg border-0 bg-gray-100 pl-3 pr-9 text-[16px] text-gray-900 outline-none focus:ring-2 focus:ring-[#0B57D0]/30" aria-label="Бараа хайх" />
            <Search size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500" />
          </label>
          <label className="flex items-center gap-1.5 text-[15px] text-gray-500">
            Эрэмбэлэх:
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="cursor-pointer border-0 bg-transparent text-[16px] font-medium text-gray-900 outline-none">
              {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
        </div>

        <div className="mt-4">
          {types.length ? <TypeGrid types={types} /> : <p className="py-16 text-center text-[16px] text-gray-500">«{q}» олдсонгүй.</p>}
        </div>
        <p className="mt-6 text-center text-[13.5px] text-gray-500">Бүх үнэ НӨАТ орсон · {catalog.version}</p>
      </div>
    </div>
  )
}
