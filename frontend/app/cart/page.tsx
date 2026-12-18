'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronLeft, ChevronRight, Minus, Plus, ShoppingCart } from 'lucide-react'
import { toast } from 'sonner'
import { useStore } from '@/lib/store'
import { getCartPricingAuditSummaryMessage, summarizeCartPricingAudit } from '@/lib/cart-pricing-audit'
import { catalog, vatPart } from '@/lib/pricing'
import { money } from '@/lib/pricing/cart'
import { BLUE } from '@/components/site/blue'
import CheckoutSteps from '@/components/site/CheckoutSteps'
import { useEffect, useState } from 'react'

/** Тоо ширхгийг гараар бичих — бичиж дуусаад (Enter / гадна дарах) хадгална; хоосон, 0 бол хуучин тоо хэвээр */
function QtyInput({ value, onCommit }: { value: number; onCommit: (q: number) => void }) {
  const [draft, setDraft] = useState(String(value))
  useEffect(() => { setDraft(String(value)) }, [value])
  const commit = () => {
    const q = Math.min(1000000, Math.floor(Number(draft.replace(/[^0-9]/g, ''))))
    if (q > 0 && q !== value) onCommit(q)
    else setDraft(String(value))
  }
  return (
    <input
      type="text" inputMode="numeric" pattern="[0-9]*" aria-label="Тоо ширхэг"
      value={draft}
      onChange={(e) => setDraft(e.target.value.replace(/[^0-9]/g, '').slice(0, 7))}
      onFocus={(e) => e.target.select()}
      onBlur={commit}
      onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }}
      className="w-14 bg-transparent text-center text-[16px] outline-none focus:bg-gray-50"
    />
  )
}

export default function CartPage() {
  const router = useRouter()
  const { cart, removeFromCart, updateQty, cartTotal, toggleWishlist } = useStore()
  const total = cartTotal()
  const deliveryFrom = Math.min(...Object.values(catalog.delivery.base))
  const audit = summarizeCartPricingAudit(cart)
  const { message: auditMessage, tone: auditTone } = getCartPricingAuditSummaryMessage(audit, cart.length)

  const later = (item: (typeof cart)[number]) => {
    toggleWishlist(item.id)
    removeFromCart(item.id)
    toast('Дараа авахаар хадгаллаа')
  }

  if (cart.length === 0) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-[1240px] flex-col items-center justify-center px-4 py-16 text-center">
        <ShoppingCart className="h-12 w-12 text-gray-300" strokeWidth={1.2} />
        <h1 data-keep-size className="mt-4 text-[28px] font-normal text-gray-900">Таны сагс хоосон байна</h1>
        <p className="mt-2 text-[16px] text-gray-500">Дэлгүүрээс бараагаа сонгоод сагсандаа нэмээрэй.</p>
        <Link href="/shop" className="mt-6 inline-flex h-11 items-center rounded-full px-6 text-[16px] font-medium text-white" style={{ background: BLUE }}>Дэлгүүр үзэх</Link>
      </div>
    )
  }

  return (
    <div className="bg-white">
      <div className="mx-auto max-w-[1240px] px-4 pb-16 pt-6 sm:px-6">
        <CheckoutSteps current={0} />
        <div className="mt-5 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-14">
          <div>
            <h1 data-keep-size className="text-[26px] font-normal text-gray-900">Захиалгын хураангуй</h1>
            <ul className="mt-4 divide-y divide-gray-100">
              {cart.map((item) => {
                const [title, ...rest] = item.name.split(' — ')
                const desc = String((item.specs as { description?: string } | undefined)?.description || '')
                const href = `/product/${item.productId || item.id.split(':')[0]}`
                return (
                  <li key={item.id} className="flex gap-3 py-4">
                    <Link href={href} className="h-14 w-14 shrink-0 overflow-hidden rounded-md bg-gray-100">
                      {item.image && <img src={item.image} alt="" className="h-full w-full object-cover" />}
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link href={href} className="text-[16px] text-gray-900 hover:underline">
                        {title}{rest.length > 0 && <> – <span className="font-semibold">{rest.join(' — ')}</span></>}
                      </Link>
                      {desc && <p className="mt-0.5 line-clamp-2 text-[14px] text-gray-500">{desc}</p>}
                      <div className="mt-2 flex gap-4 text-[15px]">
                        <button type="button" onClick={() => { removeFromCart(item.id); toast('Сагснаас хасагдлаа') }} className="hover:underline" style={{ color: BLUE }}>Хасах</button>
                        <button type="button" onClick={() => later(item)} className="hover:underline" style={{ color: BLUE }}>Дараа авахаар хадгалах</button>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-2 sm:flex-row-reverse sm:items-start sm:gap-6">
                      <span className="text-[16px] font-bold text-gray-900">{money(item.price * item.qty)}</span>
                      <div className="flex h-9 items-center rounded-lg border border-gray-200">
                        <button type="button" aria-label="Хасах" onClick={() => updateQty(item.id, item.qty - 1)} className="flex h-9 w-9 items-center justify-center" style={{ color: BLUE }}><Minus size={14} /></button>
                        <QtyInput value={item.qty} onCommit={(q) => updateQty(item.id, q)} />
                        <button type="button" aria-label="Нэмэх" onClick={() => updateQty(item.id, item.qty + 1)} className="flex h-9 w-9 items-center justify-center" style={{ color: BLUE }}><Plus size={14} /></button>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>

          <aside className="rounded-xl border border-gray-200 p-5 lg:sticky lg:top-24">
            <dl className="space-y-3 text-[16px]">
              <div className="flex justify-between border-b border-gray-100 pb-3">
                <dt className="text-gray-600">Хүргэлт</dt>
                <dd className="text-right text-gray-600">{deliveryFrom.toLocaleString('en-US')} ₮-өөс · тусад нь</dd>
              </div>
              <div className="flex justify-between">
                <dt className="font-semibold text-gray-900">Нийт</dt>
                <dd className="font-bold text-gray-900">{money(total)}</dd>
              </div>
            </dl>
            <p className="mt-1 text-[13.5px] text-gray-500">Багтсан {money(vatPart(total))} НӨАТ</p>
            {auditMessage && auditTone === 'warning' && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-[13.5px] text-amber-800">{auditMessage}</p>}
            <button type="button" onClick={() => router.push('/checkout')} className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full text-[16px] font-medium text-white transition-colors hover:bg-[#B8431A]" style={{ background: BLUE }}>
              Захиалах <ChevronRight size={16} />
            </button>
            <div className="my-4 flex items-center gap-3 text-[13.5px] text-gray-400"><span className="h-px flex-1 bg-gray-200" />эсвэл<span className="h-px flex-1 bg-gray-200" /></div>
            <Link href="/shop" className="flex items-center justify-center gap-1 text-[16px] hover:underline" style={{ color: BLUE }}>
              <ChevronLeft size={15} /> Худалдан авалтаа үргэлжлүүлэх
            </Link>
            <p className="mt-4 text-[13.5px] leading-[1.5] text-gray-500">Хүргэлт ачааны хэмжээ, бүсээс хамаарч {deliveryFrom.toLocaleString('en-US')}–{catalog.delivery.max.toLocaleString('en-US')} ₮. {catalog.delivery.pickup}.</p>
          </aside>
        </div>
      </div>
    </div>
  )
}
