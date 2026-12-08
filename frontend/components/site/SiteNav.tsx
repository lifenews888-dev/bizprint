'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { useSitePath as usePathname } from '@/lib/use-site-path'
import { ChevronDown, Menu, Phone, Search, ShoppingCart, X } from 'lucide-react'
import { useStore } from '@/lib/store'
import { roleHome } from '@/lib/auth-session'
import { brand } from './content'
import { CART_ADDED_EVENT, money, type CartAdded } from '@/lib/pricing/cart'
import { BLUE, BlueButton } from './blue'
import DesignMenu from './DesignMenu'
import { DESIGN_TOOLS } from '@/lib/design-tools'
import { catalog, catSlug } from '@/lib/pricing'
import { USE_CASES, subsOfCat } from '@/lib/pricing/taxonomy'
import { siteMenu, type SiteMenu } from '@/lib/pricing/menu'

/** Vistaprint маягийн mega цэс: 12 ангилал → дэд ангилал, доор салбар/арга хэмжээ (CSS hover/focus — JS-гүй ажиллана) */
/** Ангиллын хэсэг рүү шууд гүйлгэнэ (ижил хуудсан дээр Next Link hash-аар гүйлгэдэггүй) */
export function scrollToHash(hash: string, smooth = true) {
  const el = hash && document.getElementById(decodeURIComponent(hash))
  if (!el) return false
  el.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' })
  return true
}

/** Нэг ангилалд олон дэд ангилал (menu.maxSubs-ээс их) байвал эхний хэдийг харуулна */
const MEGA_SHOW_WHEN_LONG = 5

/** Том цэс — ангилал, дэд ангилал каталогоос, доод мөр сайтын цэсний тохиргооноос (admin/mega-menu). Админы урьдчилан харахад preview=true */
export function MegaMenu({ open, onPick, menu = siteMenu(), preview = false, categories }: { open: boolean; onPick: () => void; menu?: SiteMenu; preview?: boolean; categories?: string[] }) {
  const pathname = usePathname()
  const pick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    onPick()
    ;(document.activeElement as HTMLElement | null)?.blur()
    const [path, hash] = href.split('#')
    if (hash && path === pathname) {
      e.preventDefault()
      history.replaceState(null, '', href)
      // Дэлгүүрийн хуудас дэд ангиллаар шүүнэ (ShopCatalog hashchange-ийг сонсдог)
      window.dispatchEvent(new HashChangeEvent('hashchange'))
      scrollToHash(hash)
    }
  }
  return (
    <div onClickCapture={(e) => { const a = (e.target as HTMLElement).closest('a'); if (a) pick(e as unknown as React.MouseEvent<HTMLAnchorElement>, a.getAttribute('href') || '') }}
      className={`${preview ? 'relative' : 'absolute inset-x-3 top-full z-40'} pt-2 transition-[opacity,visibility] duration-200 ${open ? 'visible opacity-100' : 'invisible opacity-0'}`}>
      <div className="max-h-[calc(100vh-110px)] overflow-y-auto rounded-2xl border border-gray-200 bg-white p-6 shadow-[0_18px_48px_rgba(17,24,39,0.16)]">
        <div className="grid grid-cols-4 gap-x-8 gap-y-6">
          {(categories || catalog.categories).map((c) => (
            <div key={c}>
              <Link href={`/shop/category/${catSlug(c)}`} className="text-[16px] font-semibold text-gray-900 hover:underline">{c}</Link>
              <ul className="mt-2 space-y-1.5">
                {(() => {
                  // Нэг ангилалд олон бараа (жишээ нь 24 бэлгийн сет) бол цэсийг сунгахгүй — эхний хэдийг үзүүлээд ангилал руу холбоно
                  const subs = subsOfCat(c)
                  const shown = subs.length > menu.maxSubs ? subs.slice(0, MEGA_SHOW_WHEN_LONG) : subs
                  return (
                    <>
                      {shown.map((s) => (
                        <li key={s.slug}>
                          <Link href={s.products.length === 1 ? `/product/${s.products[0].slug}` : `/shop/category/${catSlug(c)}#${s.slug}`} className="text-[15px] text-gray-600 hover:text-gray-900 hover:underline">
                            {s.name}
                          </Link>
                        </li>
                      ))}
                      {shown.length < subs.length && (
                        <li>
                          <Link href={`/shop/category/${catSlug(c)}`} className="text-[15px] font-medium hover:underline" style={{ color: BLUE }}>
                            Бүгдийг үзэх ({subs.length}) →
                          </Link>
                        </li>
                      )}
                    </>
                  )
                })()}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-gray-200 pt-5">
          {menu.useCases && <span className="mr-2 text-[13.5px] font-medium uppercase tracking-[0.08em] text-gray-500">Салбараар</span>}
          {menu.useCases && USE_CASES.map((u) => (
            <Link key={u.slug} href={`/shop/for/${u.slug}`} className="rounded-full border border-gray-300 px-3.5 py-1.5 text-[14.5px] text-gray-800 hover:border-gray-500">{u.name}</Link>
          ))}
          {menu.links.filter((l) => !l.hidden).map((l, i) => (
            <Link key={l.href + i} href={l.href} onClick={onPick} className={`${i === 0 ? 'ml-auto ' : ''}text-[15px] font-medium hover:underline`} style={{ color: BLUE }}>{l.label}</Link>
          ))}
        </div>
      </div>
    </div>
  )
}

type NavUser = { full_name?: string; name?: string; email?: string; role?: string }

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
  const [mega, setMega] = useState(false)
  const [tools, setTools] = useState(false)
  // Хуудас, hash солигдоход эсвэл Esc дарахад mega / загварын цэс хаагдана
  const [navPath, setNavPath] = useState(pathname)
  if (navPath !== pathname) {
    setNavPath(pathname)
    setMega(false)
    setTools(false)
  }
  useEffect(() => {
    const close = () => { setMega(false); setTools(false) }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('hashchange', close)
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('hashchange', close)
      window.removeEventListener('keydown', esc)
    }
  }, [])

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

  const accountHref = user ? roleHome(user.role) : '/login'
  const accountLabel = user ? user.full_name || user.name || 'Миний бүртгэл' : 'Нэвтрэх'
  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(href + '/'))
  const iconBtn = 'flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 text-gray-700 transition-colors duration-300 hover:bg-gray-200'
  // Цэс нэг эх сурвалжаас (admin/mega-menu → каталогийн menu). Гар утсанд үндсэн + нэмэлт (давхардалгүй)
  const menu = siteMenu()
  const nav = menu.nav.filter((n) => !n.hidden)
  const sheetLinks = [...nav, ...menu.extra.filter((n) => !n.hidden && !nav.some((m) => m.href === n.href))]

  return (
    <>
      <header className="relative z-20 mx-auto w-full max-w-[1200px] px-3 pt-3">
        <nav className="flex items-center justify-between gap-3 rounded-2xl border border-gray-200/80 bg-white/95 py-1.5 pl-2 pr-1.5 shadow-[0_6px_24px_rgba(17,24,39,0.08)] backdrop-blur" aria-label="Үндсэн цэс">
          <div className="flex min-w-0 items-center gap-5">
            <Link href="/" className="block h-9 w-9 shrink-0 overflow-hidden rounded-[10px]" aria-label={brand.name}>
              <img src="/brand/bizprint-mark-256.png" alt={brand.name} width={36} height={36} className="h-full w-full object-cover" />
            </Link>
            <ul className="hidden items-center gap-5 lg:flex">
              {nav.map((n) => n.mega ? (
                <li key={n.href} className="group/mega" onMouseEnter={() => setMega(true)} onMouseLeave={() => setMega(false)}>
                  <Link href={n.href} className={`flex items-center gap-1 whitespace-nowrap py-2 text-[16px] transition-colors duration-300 ${isActive(n.href) || pathname.startsWith('/product') ? 'font-semibold text-gray-900' : 'text-gray-600 hover:text-gray-900'}`} aria-haspopup="true" aria-expanded={mega}
                    onClick={(e) => { if (!mega) { e.preventDefault(); setMega(true) } else setMega(false) }}>
                    {n.label} <ChevronDown size={14} className={`transition-transform ${mega ? 'rotate-180' : ''}`} />
                  </Link>
                  <MegaMenu open={mega} onPick={() => setMega(false)} menu={menu} />
                </li>
              ) : n.tools ? (
                <li key={n.href} onMouseEnter={() => setTools(true)} onMouseLeave={() => setTools(false)}>
                  <Link href={n.href} className={`flex items-center gap-1 whitespace-nowrap py-2 text-[16px] transition-colors duration-300 ${isActive(n.href) || pathname.startsWith('/zagvar') ? 'font-semibold text-gray-900' : 'text-gray-600 hover:text-gray-900'}`} aria-haspopup="true" aria-expanded={tools}
                    onClick={(e) => { if (!tools) { e.preventDefault(); setTools(true) } else setTools(false) }}>
                    {n.label} <ChevronDown size={14} className={`transition-transform ${tools ? 'rotate-180' : ''}`} />
                  </Link>
                  <DesignMenu open={tools} onPick={() => setTools(false)} />
                </li>
              ) : (
                <li key={n.href}>
                  <Link href={n.href} className={`whitespace-nowrap text-[16px] transition-colors duration-300 ${isActive(n.href) ? 'font-semibold text-gray-900' : 'text-gray-600 hover:text-gray-900'}`} aria-current={isActive(n.href) ? 'page' : undefined}>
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
                <span className="absolute -right-1 -top-1 flex h-[16px] min-w-[16px] items-center justify-center rounded-full px-1 text-[11px] font-bold text-white" style={{ background: BLUE }}>
                  {cartCount}
                </span>
              )}
            </Link>
            <Link href="/search" className={iconBtn} aria-label="Хайх">
              <Search size={15} />
            </Link>
            <a href={brand.phoneHref} className="hidden items-center gap-1.5 whitespace-nowrap px-1 text-[15px] text-gray-700 hover:text-gray-900 md:flex">
              <Phone size={13} /> {brand.phone}
            </a>
            <Link href={accountHref} className="hidden max-w-[140px] truncate whitespace-nowrap px-1 text-[15px] text-gray-700 hover:text-gray-900 md:block" title={accountLabel}>
              {accountLabel}
            </Link>
            <span className="hidden sm:block">
              <BlueButton href="/contact" size="sm" className="whitespace-nowrap">Бидэнтэй холбогдох</BlueButton>
            </span>
            <button onClick={() => setOpen(true)} className="flex items-center gap-1.5 rounded-full bg-gray-900 px-3.5 py-2 text-[15px] font-medium text-white lg:hidden" aria-expanded={open}>
              <Menu size={15} /> Цэс
            </button>
          </div>
        </nav>
        {added && (
          <div role="status" className="absolute right-3 top-[calc(100%+6px)] z-30 w-[300px] rounded-xl border border-gray-200 bg-white p-3 shadow-[0_12px_32px_rgba(17,24,39,0.16)] sm:right-[120px]">
            <div className="flex gap-3">
              <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-md bg-gray-100">
                {added.image && <img src={added.image} alt="" className="h-full w-full object-cover" />}
                <span className="absolute -right-0 -top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-gray-200 px-1 text-[11px] font-semibold text-gray-800">{added.qty}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-start justify-between gap-2 text-[15px]">
                  <span className="font-medium text-gray-900">{added.name}</span>
                  <span className="shrink-0 text-gray-900">{money(added.price)}</span>
                </span>
                <span className="mt-0.5 line-clamp-2 block text-[13px] text-gray-500">{added.detail}</span>
              </span>
            </div>
            <Link href="/cart" onClick={() => setAdded(null)} className="mt-3 flex h-10 items-center justify-center rounded-full text-[16px] font-medium text-white hover:bg-[#B8431A]" style={{ background: BLUE }}>
              Сагс харах
            </Link>
          </div>
        )}
      </header>

      <div className={`fixed inset-0 z-[2100] lg:hidden ${open ? '' : 'pointer-events-none'}`} aria-hidden={!open}>
        <div onClick={() => setOpen(false)} className={`absolute inset-0 bg-black/50 transition-opacity duration-500 ${open ? 'opacity-100' : 'opacity-0'}`} />
        <div className={`absolute inset-x-0 bottom-0 mx-3 mb-3 max-h-[88vh] overflow-y-auto rounded-2xl bg-white p-5 transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${open ? 'translate-y-0' : 'translate-y-[110%]'}`}>
          <div className="mb-5 flex items-center justify-between">
            <a href={brand.phoneHref} className="flex items-center gap-1.5 rounded-full bg-gray-100 px-3 py-1.5 text-[15px] text-gray-700">
              <Phone size={13} /> {brand.phone}
            </a>
            <button onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-full bg-gray-900 px-4 py-2.5 text-[15px] font-medium text-white">
              <X size={15} /> Хаах
            </button>
          </div>
          <ul className="mb-6 space-y-1">
            {sheetLinks.map((n) => (
              <li key={n.href}>
                <Link href={n.href} onClick={() => setOpen(false)} className={`block py-1 text-[28px] font-medium leading-tight ${isActive(n.href) ? '' : 'text-gray-900'}`} style={isActive(n.href) ? { color: BLUE } : undefined}>
                  {n.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href={accountHref} onClick={() => setOpen(false)} className="block py-1 text-[28px] font-medium leading-tight text-gray-900">
                {accountLabel}
              </Link>
            </li>
          </ul>
          <p className="mb-2 text-[13.5px] font-medium uppercase tracking-[0.08em] text-gray-500">Загвар бүтээх</p>
          <ul className="mb-6 grid grid-cols-2 gap-2">
            {DESIGN_TOOLS.map((t) => (
              <li key={t.href}>
                <Link href={t.href} onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-2.5 text-[15px] font-medium text-gray-900">
                  <span className="text-[18px]">{t.emoji}</span> <span className="leading-tight">{t.title}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mb-2 text-[13.5px] font-medium uppercase tracking-[0.08em] text-gray-500">Ангилал</p>
          <ul className="mb-6 grid grid-cols-2 gap-x-4 gap-y-2">
            {catalog.categories.map((c) => (
              <li key={c}>
                <Link href={`/shop/category/${catSlug(c)}`} onClick={() => setOpen(false)} className="text-[16px] text-gray-800">{c}</Link>
              </li>
            ))}
          </ul>
          <BlueButton href="/contact" className="w-full">Бидэнтэй холбогдох</BlueButton>
        </div>
      </div>
    </>
  )
}
