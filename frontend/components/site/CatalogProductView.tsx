'use client'

import { useState, useSyncExternalStore } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import ItemBuilder from './ItemBuilder'
import { TypeGrid } from './ShopCatalog'
import { BLUE } from './blue'
import { apiFetch } from '@/lib/api'
import { useStore } from '@/lib/store'
import { catalog, familiesOfType, fmt, typeFromPrice, typesOf, type Line, type Priced, type ProductType } from '@/lib/pricing'
import { cartItemFor, notifyCartAdded } from '@/lib/pricing/cart'

export { TypeGrid }

/**
 * Албан үнийн жагсаалтаас үүссэн дэлгүүрийн барааны хуудас (pricing_mode = 'catalog') — umbverto-bizprint.odoo.com загвар:
 * breadcrumb, зураг зүүн талд, нэр/тайлбар/нөхцөл/үнэ/«Сонголт»/тоо/«Сагсанд нэмэх» баруун талд, доор «Үзүүлэлтүүд».
 * Үнэ, сонголт нь /quote тооцоолууртай нэг эх сурвалжаас (lib/pricing) бодогдоно.
 */
export default function CatalogProductView({ type, productId }: { type: ProductType; productId?: string }) {
  const [img, setImg] = useState(0)
  // ?code=BP-005 — тухайн сонголтыг урьдчилан сонгоно (Facebook каталог, тооцоолуураас ирэх холбоос)
  const code = useSyncExternalStore(
    () => () => {},
    () => new URLSearchParams(window.location.search).get('code') || '',
    () => '',
  )
  const { addToCart } = useStore()
  const fp = typeFromPrice(type)
  const related = typesOf(type.cat).filter((t) => t.slug !== type.slug)
  const families = familiesOfType(type)

  const add = async (line: Line, p: Priced) => {
    const c = cartItemFor(type, line, p, productId)
    addToCart(c.item, c.qty)
    notifyCartAdded(c.added)
    try {
      const u = JSON.parse(localStorage.getItem('user') || '{}')
      if (u?.id && productId) {
        await apiFetch<void>('/cart/items', { method: 'POST', body: { product_id: productId, quantity: p.cartQty, unit_price: c.item.price, specs: c.item.specs } })
      }
    } catch {}
  }

  const specs: Array<[string, string]> = [
    ['Ангилал', type.cat],
    ...families
      .map((f) => [f.name, [...new Set(f.items.map((i) => [i.option, i.pack ? `${i.pack.toLocaleString('en-US')} ш` : ''].filter(Boolean).join(' · ')).filter(Boolean))].join(', ')] as [string, string])
      .filter(([, v]) => v),
    ['Хугацаа', catalog.delivery.time],
    ['Хүргэлт', `Улаанбаатар хотод, эсвэл ${catalog.delivery.pickup}`],
    ['Үнэ', `НӨАТ орсон · ${catalog.version}`],
  ]

  return (
    <div className="bg-white">
      <div className="mx-auto max-w-[1240px] px-4 pb-12 pt-6 sm:px-6">
        <nav className="mb-5 flex flex-wrap items-center gap-2 text-[16px]" aria-label="Байршил">
          <Link href="/shop" className="hover:underline" style={{ color: BLUE }}>Бүх бараа</Link>
          <span className="text-gray-400">/</span>
          <Link href={`/shop/category/${type.catSlug}`} className="hover:underline" style={{ color: BLUE }}>{type.cat}</Link>
          <span className="text-gray-400">/</span>
          <span className="text-gray-700">{type.name}</span>
        </nav>

        <div className="grid items-start gap-8 md:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] md:gap-12">
          {/* Зураг */}
          <div className="md:sticky md:top-24">
            <div className="relative aspect-square overflow-hidden rounded-md bg-gray-100">
              <Image src={type.img[img]} alt={type.name} fill priority sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
              {type.img.length > 1 && (
                <>
                  <button type="button" aria-label="Өмнөх" onClick={() => setImg((i) => (i + type.img.length - 1) % type.img.length)}
                    className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow hover:bg-white">
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button type="button" aria-label="Дараах" onClick={() => setImg((i) => (i + 1) % type.img.length)}
                    className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow hover:bg-white">
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>
            {type.img.length > 1 && (
              <div className="mt-3 flex gap-2">
                {type.img.map((src, i) => (
                  <button key={src} type="button" onClick={() => setImg(i)} aria-label={`Зураг ${i + 1}`}
                    className={`relative h-16 w-16 overflow-hidden rounded-md border-2 ${i === img ? 'border-[#0B57D0]' : 'border-transparent'}`}>
                    <Image src={src} alt="" fill sizes="64px" className="object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Мэдээлэл ба захиалга */}
          <div>
            <h1 data-keep-size className="text-[34px] font-normal leading-tight tracking-[-0.01em] text-gray-900">{type.name}</h1>
            {type.about && <p className="mt-2 text-[16px] leading-[1.6] text-gray-600">{type.about}</p>}
            <p className="mt-3 text-[16px] text-gray-600">
              <span className="font-bold text-gray-900">{fmt(fp.inc)}/{fp.per}-аас</span> · НӨАТ орсон. Сонголтоо хийхэд үнэ автоматаар шинэчлэгдэнэ.
            </p>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-[16px] leading-[1.55] text-gray-700">
              <li>Төлбөрийн дараа хэвлэх файл эсвэл лого, мэдээллээ илгээнэ (info@bizprint.mn).</li>
              <li>Файлгүй бол эх бэлтгэлийг бид хийж, загварыг батлуулсны дараа хэвлэнэ.</li>
              <li>Хүргэлт Улаанбаатар хотод, эсвэл Логос Төвөөс очиж авна.</li>
            </ul>

            {type.slug === 'bizcard' && (
              <Link href="/business-cards" className="mt-4 flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left transition-colors hover:bg-[#0B57D0]/5" style={{ borderColor: BLUE }}>
                <span>
                  <span className="block text-[16px] font-medium text-gray-900">Файлгүй юу? 389 бэлэн загвараас сонгоорой</span>
                  <span className="block text-[14px] text-gray-600">Мэдээлэл, логогоо өгөхөд эх бэлтгэлийг бид хийнэ</span>
                </span>
                <ChevronRight className="h-5 w-5 shrink-0" style={{ color: BLUE }} />
              </Link>
            )}

            <div className="mt-5">
              <ItemBuilder key={code} types={[type]} initialCode={code || undefined} actionLabel="Сагсанд нэмэх" onAction={add} layout="product" />
            </div>
            <p className="mt-4 text-[13.5px] text-gray-500">
              Олон бараа хамт бодох бол <Link href={`/quote?cat=${type.catSlug}`} className="underline">үнийн тооцоолуур</Link>.
            </p>
          </div>
        </div>
      </div>

      <section className="border-t border-gray-200">
        <div className="mx-auto max-w-[1240px] px-4 py-10 sm:px-6">
          <h2 className="text-[30px] font-normal text-gray-900">Үзүүлэлтүүд</h2>
          <dl className="mt-5 max-w-[620px] divide-y divide-gray-200 border-b border-gray-200">
            {specs.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[140px_1fr] gap-4 py-3 text-[16px]">
                <dt className="text-gray-900">{k}</dt>
                <dd className="text-right text-gray-600">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {related.length > 0 && (
        <section className="mx-auto max-w-[1240px] px-4 pb-16 sm:px-6">
          <h2 className="mb-5 text-[26px] font-normal text-gray-900">{type.cat}: бусад</h2>
          <TypeGrid types={related} />
        </section>
      )}
    </div>
  )
}
