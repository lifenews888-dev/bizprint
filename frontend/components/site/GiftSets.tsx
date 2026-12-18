'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { apiFetch } from '@/lib/api'
import { money } from '@/lib/pricing/cart'

type GiftSet = { id: string; slug: string; name?: string; name_mn?: string; base_price?: string | number; thumbnail_url?: string; images?: string[]; description?: string }

const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-яөү0-9]+/gi, ' ').trim()
const code = (s: string) => Number((s.match(/BP-(\d+)/i) || [])[1] || 99)

/** Админд бүртгэлтэй «Бэлгийн сет» (category=gift-set) бараанууд — статик каталогт ороогүй тул API-аас шууд уншина */
export default function GiftSets({ query, compact }: { query?: string; compact?: boolean }) {
  const [items, setItems] = useState<GiftSet[]>([])
  useEffect(() => {
    apiFetch<GiftSet[]>('/products?category=gift-set&limit=100', { auth: false })
      .then((l) => { if (Array.isArray(l)) setItems(l.filter((p) => p.slug).sort((a, b) => code(a.slug) - code(b.slug))) })
      .catch(() => {})
  }, [])
  const name = (p: GiftSet) => p.name_mn || p.name || p.slug
  let list = items
  if (query) {
    const words = norm(query).split(' ').filter((w) => w.length > 1)
    const hay = (p: GiftSet) => norm(`${name(p)} ${p.slug} бэлгийн сет багц бэлэг vip gift set ${p.description || ''}`)
    list = words.length ? items.filter((p) => words.every((w) => hay(p).includes(w.slice(0, Math.max(3, w.length - 2))))) : []
  }
  if (!list.length) return null
  return (
    <section id="vipset" className={compact ? 'mt-6' : 'mx-auto mt-8 max-w-[1400px] px-4 sm:px-6'}>
      <div className="flex items-baseline justify-between border-b border-gray-200 pb-3">
        <h2 className="text-[20px] font-bold text-gray-900">🎁 Бэлгийн сет <span className="text-[15px] font-normal text-gray-500">{list.length}</span></h2>
        <p className="text-[13.5px] text-gray-500">Лого хэвлэлт үнэд багтсан · НӨАТ орсон · 10 ширхгээс</p>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
        {list.map((p) => {
          const img = p.thumbnail_url || p.images?.[0]
          return (
            <Link key={p.id} href={`/product/${p.slug}`} className="group flex flex-col rounded-xl border border-gray-200 bg-white p-2.5 transition-shadow hover:shadow-[0_8px_24px_rgba(17,24,39,0.08)]">
              <div className="relative aspect-square overflow-hidden rounded-lg bg-gray-100">
                {img && <img src={img} alt={name(p)} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />}
              </div>
              <span className="mt-2.5 line-clamp-2 text-[15.5px] leading-snug text-gray-900 group-hover:underline">{name(p)}</span>
              {Number(p.base_price) > 0 && <span className="mt-1 text-[16px] font-bold text-gray-900">{money(Number(p.base_price))}<span className="font-normal text-gray-500"> / ш</span></span>}
              <span className="mt-auto pt-3"><span className="inline-flex h-10 w-full items-center justify-center rounded-full bg-[#D9531F] group-hover:bg-[#B8431A] px-3 text-[14px] font-medium text-white">Захиалах</span></span>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
