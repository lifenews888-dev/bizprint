'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Menu, Phone, Search, ShoppingCart, X } from 'lucide-react'
import { useStore } from '@/lib/store'
import { brand, mainNav, siteNav } from './content'
import { CART_ADDED_EVENT, money, type CartAdded } from '@/lib/pricing/cart'
import { BLUE, BlueButton } from './blue'

type NavUser = { full_name?: string; name?: string; email?: string }

const noopSubscribe = () => () => {}

/** localStorage-аас хэрэглэгчийг SSR-д аюулгүйгээр уншина */
function useNavUser(): NavUser | null {
  const raw = useSyncExternalStore(
    noopSubscribe,
    () => localStorage.getItem('user') || '',
    () => '',
  )
  try {
    return raw ? (JSON.parse(raw) as NavUser) : null
  } catch {
    return null
  }
}

/** Цэнхэр загварын цэс: хөвөгч цагаан pill — лого, үндсэн холбоос, сагс, хайлт, утас, нэвтрэх, «Бидэнтэй холбогдох» */
export default function SiteNav() {
  const pathname = usePathname()
  const user = useNavUser()
  const cartCount = useStore((s) => s.cart.reduce((n, c) => n + c.qty, 0))
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false)
  const [open, setOpen] = useState(false)
  const [added, setAdded] = useState<CartAdded | null>(null)

  // Сагсанд нэмэгдэхэд сагсны доор жижиг цонх (Odoo загвар) — 6 секундын дараа хаагдана
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined
    const on = (e: Event) => {
      setAdded((e as CustomEvent<CartAdded>).detail)
      clearTimeout(t)
      t = setTimeout(() => setAdded(null), 6000)
    }
    window.addEventListener(CART_ADDED_EVENT, on)
    return () => {
      window.removeEventListener(CART_ADDED_EVENT, on)
      clearTimeout(t)
    }
  }, [])

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [open])

  const accountHref = user ? '/dashboard/customer' : '/login'
  const accountLabel = user ? user.full_name || user.name || 'Миний бүртгэл' : 'Нэвтрэх'
  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(href + '/'))
  const iconBtn = 'flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 text-gray-700 transition-colors duration-300 hover:bg-gray-200'
  // Гар утасны цэсэнд үндсэн + нэмэлт холбоосууд (давхардалгүй)
  const sheetLinks = [...mainNav, ...siteNav.filter((n) => !mainNav.some((m) => m.href === n.href))]

  return (
    <>
      <header className="relative z-20 mx-auto w-full max-w-[1000px] px-3 pt-3">
        <nav className="flex items-center justify-between gap-3 rounded-2xl border border-gray-200/80 bg-white/95 py-1.5 pl-2 pr-1.5 shadow-[0_6px_24px_rgba(17,24,39,0.08)] backdrop-blur" aria-label="Үндсэн цэс">
          <div className="flex min-w-0 items-center gap-5">
            <Link href="/" className="block h-9 w-9 shrink-0 overflow-hidden rounded-[10px]" aria-label={brand.name}>
              <img src="/brand/bizprint-mark-256.png" alt={brand.name} width={36} height={36} className="h-full w-full object-cover" />
            </Link>
            <ul className="hidden items-center gap-5 lg:flex">
              {mainNav.map((n) => (
                <li key={n.href}>
                  <Link href={n.href} className={`whitespace-nowrap text-[14px] transition-colors duration-300 ${isActive(n.href) ? 'font-semibold text-gray-900' : 'text-gray-600 hover:text-gray-900'}`} aria-current={isActive(n.href) ? 'page' : undefined}>
                    {n.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Link href="/cart" className={`${iconBtn} relative`} aria-label="Сагс">
              <ShoppingCart size={15} />
              {mounted && cartCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-[16px] min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold text-white" style={{ background: BLUE }}>
                  {cartCount}
                </span>
              )}
            </Link>
            <Link href="/search" className={iconBtn} aria-label="Хайх">
              <Search size={15} />
            </Link>
            <a href={brand.phoneHref} className="hidden items-center gap-1.5 whitespace-nowrap px-1 text-[13px] text-gray-700 hover:text-gray-900 md:flex">
              <Phone size={13} /> {brand.phone}
            </a>
            <Link href={accountHref} className="hidden max-w-[140px] truncate whitespace-nowrap px-1 text-[13px] text-gray-700 hover:text-gray-900 md:block" title={accountLabel}>
              {accountLabel}
            </Link>
            <span className="hidden sm:block">
              <BlueButton href="/contact" size="sm" className="whitespace-nowrap">Бидэнтэй холбогдох</BlueButton>
            </span>
            <button onClick={() => setOpen(true)} className="flex items-center gap-1.5 rounded-full bg-gray-900 px-3.5 py-2 text-[13px] font-medium text-white lg:hidden" aria-expanded={open}>
              <Menu size={15} /> Цэс
            </button>
          </div>
        </nav>
        {added && (
          <div role="status" className="absolute right-3 top-[calc(100%+6px)] z-30 w-[300px] rounded-xl border border-gray-200 bg-white p-3 shadow-[0_12px_32px_rgba(17,24,39,0.16)] sm:right-[120px]">
            <div className="flex gap-3">
              <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-md bg-gray-100">
                {added.image && <img src={added.image} alt="" className="h-full w-full object-cover" />}
                <span className="absolute -right-0 -top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-gray-200 px-1 text-[10px] font-semibold text-gray-800">{added.qty}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-start justify-between gap-2 text-[13px]">
                  <span className="font-medium text-gray-900">{added.name}</span>
                  <span className="shrink-0 text-gray-900">{money(added.price)}</span>
                </span>
                <span className="mt-0.5 line-clamp-2 block text-[11.5px] text-gray-500">{added.detail}</span>
              </span>
            </div>
            <Link href="/cart" onClick={() => setAdded(null)} className="mt-3 flex h-10 items-center justify-center rounded-full text-[14px] font-medium text-white hover:bg-[#0842A0]" style={{ background: BLUE }}>
              Сагс харах
            </Link>
          </div>
        )}
      </header>

      <div className={`fixed inset-0 z-[2100] lg:hidden ${open ? '' : 'pointer-events-none'}`} aria-hidden={!open}>
        <div onClick={() => setOpen(false)} className={`absolute inset-0 bg-black/50 transition-opacity duration-500 ${open ? 'opacity-100' : 'opacity-0'}`} />
        <div className={`absolute inset-x-0 bottom-0 mx-3 mb-3 rounded-2xl bg-white p-5 transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${open ? 'translate-y-0' : 'translate-y-[110%]'}`}>
          <div className="mb-5 flex items-center justify-between">
            <a href={brand.phoneHref} className="flex items-center gap-1.5 rounded-full bg-gray-100 px-3 py-1.5 text-[13px] text-gray-700">
              <Phone size={13} /> {brand.phone}
            </a>
            <button onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-full bg-gray-900 px-4 py-2.5 text-[13px] font-medium text-white">
              <X size={15} /> Хаах
            </button>
          </div>
          <ul className="mb-6 space-y-1">
            {sheetLinks.map((n) => (
              <li key={n.href}>
                <Link href={n.href} onClick={() => setOpen(false)} className={`block py-1 text-[24px] font-medium leading-tight ${isActive(n.href) ? '' : 'text-gray-900'}`} style={isActive(n.href) ? { color: BLUE } : undefined}>
                  {n.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href={accountHref} onClick={() => setOpen(false)} className="block py-1 text-[24px] font-medium leading-tight text-gray-900">
                {accountLabel}
              </Link>
            </li>
          </ul>
          <BlueButton href="/contact" className="w-full">Бидэнтэй холбогдох</BlueButton>
        </div>
      </div>
    </>
  )
}
