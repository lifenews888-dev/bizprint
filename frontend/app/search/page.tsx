'use client'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { ArrowRight, Search, X } from 'lucide-react'
import { fbPixel } from '@/components/FacebookPixel'
import { ProductCard } from '@/components/site/ShopCatalog'
import GiftSets from '@/components/site/GiftSets'
import { products, translit, type CatalogProduct } from '@/lib/pricing/taxonomy'
import { catSlug } from '@/lib/pricing'

const POPULAR = ['Нэрийн хуудас', 'Тараах хуудас', 'Баннер', 'Стикер', 'Туг', 'Ролл ап', 'Постер', 'Аяга', 'Цом, шагнал', 'Хаяг']

/** Хэрэглэгчийн хэлдэг үг → каталогийн нэр */
const SYN: Record<string, string> = {
  'флаер': 'тараах хуудас', 'flyer': 'тараах хуудас', 'роллап': 'стенд', 'ролл ап': 'стенд', 'rollup': 'стенд', 'roll-up': 'стенд', 'roll up': 'стенд',
  'визит': 'нэрийн хуудас', 'визитка': 'нэрийн хуудас', 'business card': 'нэрийн хуудас',
  'далбаа': 'туг', 'flag': 'туг', 'banner': 'баннер', 'sticker': 'стикер', 'наалт': 'стикер', 'poster': 'постер', 'зурагт хуудас': 'постер',
  'футболк': 'цамц', 't-shirt': 'цамц', 'mug': 'аяга', 'чашка': 'аяга', 'медал': 'медаль', 'реклам': 'хаяг',
}

const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim()

function hay(p: CatalogProduct) {
  const t = norm(`${p.name} ${p.subName || ''} ${p.family || ''} ${p.cat} ${p.about || ''}`)
  return { t, lat: translit(t).replace(/-/g, ' '), name: norm(`${p.name} ${p.subName || ''}`) }
}

function search(q: string, list: CatalogProduct[]) {
  let s = norm(q)
  if (!s) return []
  s = SYN[s] ?? s
  const words = s.split(' ').filter(Boolean).map((w) => SYN[w] ?? w)
  const lat = /^[a-z0-9 \-]+$/.test(s)
  return list
    .map((p) => {
      const h = hay(p)
      const src = lat ? h.lat : h.t
      if (!words.every((w) => src.includes(w))) return null
      let score = 0
      if (h.name.startsWith(s)) score += 30
      if (h.name.includes(s)) score += 20
      for (const w of words) if (h.name.includes(w)) score += 5
      return { p, score }
    })
    .filter((x): x is { p: CatalogProduct; score: number } => !!x)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.p)
}

function SearchResults() {
  const params = useSearchParams()
  const router = useRouter()
  const q = params.get('q') || ''
  const [query, setQuery] = useState(q)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => { setQuery(q) }, [q])
  useEffect(() => { if (q.trim().length >= 2) fbPixel.search(q) }, [q])

  const results = useMemo(() => search(q, products), [q])
  const cats = useMemo(() => {
    const m = new Map<string, number>()
    for (const p of results) m.set(p.cat, (m.get(p.cat) || 0) + 1)
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)
  }, [results])
  const allCats = useMemo(() => [...new Set(products.map((p) => p.cat))], [])

  const go = (s: string) => { const v = s.trim(); if (v) router.push(`/search?q=${encodeURIComponent(v)}`) }

  return (
    <div className="bg-white">
      <div className="mx-auto max-w-[1440px] px-4 pb-20 pt-8 sm:px-6">
        <div className="mx-auto max-w-[760px]">
          <h1 className="text-[26px] font-bold tracking-tight text-gray-900 sm:text-[30px]">{q ? 'Хайлтын үр дүн' : 'Бүтээгдэхүүн хайх'}</h1>
          <form onSubmit={(e) => { e.preventDefault(); go(query) }} className="mt-4" role="search">
            <div className="flex h-14 items-center rounded-full border border-gray-300 bg-white pl-5 pr-1.5 shadow-sm transition focus-within:border-gray-900 focus-within:shadow-md">
              <Search size={20} className="shrink-0 text-gray-400" aria-hidden />
              <input ref={input} value={query} onChange={(e) => setQuery(e.target.value)} autoFocus={!q} type="search" enterKeyHint="search"
                placeholder="Юу хэвлүүлэх вэ? Жишээ нь: нэрийн хуудас, туг, аяга" aria-label="Бүтээгдэхүүн хайх"
                className="h-full min-w-0 flex-1 bg-transparent px-3 text-[16px] text-gray-900 placeholder:text-gray-400 focus:outline-none [&::-webkit-search-cancel-button]:hidden" />
              {query && (
                <button type="button" onClick={() => { setQuery(''); input.current?.focus() }} aria-label="Арилгах"
                  className="mr-1 flex h-8 w-8 items-center justify-center rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-700"><X size={16} /></button>
              )}
              <button type="submit" className="h-11 shrink-0 rounded-full bg-[#D9531F] px-6 text-[15px] font-semibold text-white transition-colors hover:bg-[#B8431A]">Хайх</button>
            </div>
          </form>

          {!q && (
            <div className="mt-6">
              <p className="text-[13px] font-medium uppercase tracking-wide text-gray-500">Түгээмэл хайлт</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {POPULAR.map((s) => (
                  <button key={s} type="button" onClick={() => go(s)}
                    className="rounded-full border border-gray-200 bg-white px-4 py-2 text-[14px] text-gray-700 transition-colors hover:border-gray-900 hover:text-gray-900">{s}</button>
                ))}
              </div>
              <p className="mt-8 text-[13px] font-medium uppercase tracking-wide text-gray-500">Ангиллаар үзэх</p>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {allCats.map((c) => (
                  <Link key={c} href={`/shop/category/${catSlug(c)}`}
                    className="flex items-center justify-between rounded-xl border border-gray-200 px-4 py-3 text-[14.5px] text-gray-800 transition-colors hover:border-gray-900">
                    {c}<ArrowRight size={15} className="text-gray-400" />
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        {q && (
          <div className="mt-8">
            <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-gray-200 pb-3">
              <p className="text-[15px] text-gray-600"><span className="font-semibold text-gray-900">&ldquo;{q}&rdquo;</span> — {results.length} бараа</p>
              {cats.length > 1 && (
                <div className="flex flex-wrap gap-2">
                  {cats.map(([c, n]) => (
                    <Link key={c} href={`/shop/category/${catSlug(c)}`} className="rounded-full bg-gray-100 px-3 py-1 text-[13px] text-gray-700 hover:bg-gray-200">{c} <span className="text-gray-400">{n}</span></Link>
                  ))}
                </div>
              )}
            </div>
            {results.length > 0 ? (
              <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                {results.map((p) => <ProductCard key={p.slug} t={p} />)}
              </div>
            ) : null}
            <GiftSets query={q} compact />
            {results.length > 0 ? null : (
              <div className="mx-auto max-w-[520px] py-16 text-center">
                <p className="text-[18px] font-semibold text-gray-900">Тохирох бараа олдсонгүй</p>
                <p className="mt-2 text-[14.5px] text-gray-500">Өөр үгээр хайж үзнэ үү. Жагсаалтад байхгүй бүтээгдэхүүнийг ч бид хийж өгнө — 7200-0444 утсаар эсвэл чатаар холбогдоорой.</p>
                <div className="mt-6 flex flex-wrap justify-center gap-2">
                  {POPULAR.slice(0, 6).map((s) => (
                    <button key={s} type="button" onClick={() => go(s)} className="rounded-full border border-gray-200 px-4 py-2 text-[14px] text-gray-700 hover:border-gray-900">{s}</button>
                  ))}
                </div>
                <Link href="/shop" className="mt-6 inline-flex items-center gap-1.5 text-[14.5px] font-medium text-gray-900 hover:underline">Бүх бараа үзэх <ArrowRight size={15} /></Link>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default function SearchPage() {
  return <Suspense fallback={<div className="min-h-[50vh]" />}><SearchResults /></Suspense>
}
