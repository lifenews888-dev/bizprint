'use client'
import Link from 'next/link'
import { normalizePath, useSitePath } from '@/lib/use-site-path'
import { useSyncExternalStore } from 'react'
import { trackEvent } from '@/lib/analytics'

/**
 * Mobile-only sticky bottom CTA bar.
 * Hides automatically on dashboard/admin/auth routes where it would be intrusive.
 */
const HIDE_ON = [
  '/admin', '/dashboard', '/login', '/register', '/forgot-password',
  '/reset-password', '/checkout', '/cart', '/design/editor', '/creator', '/designer',
  '/courier', '/supplier', '/sales', '/factory', '/mobile', '/print', '/brief',
  // Үйлчлүүлэгчийн нийтэлсэн каталог — өөр брэндийн хуудас
  '/c', '/catalog-submit',
  // Хэрэглэгчийн дижитал нэрийн хуудас — өөр хүний хуудас
  '/u',
]
/** Яг энэ замд л нуух (дэд замууд биш) */
const HIDE_EXACT = ['/']

/** Утасны доод «Залгах · Чатаар · Үнэ авах» самбар энэ замд харагдах эсэх (чатын бөмбөлөг давхардахгүйн тулд) */
export function stickyCtaVisible(raw: string) {
  const pathname = normalizePath(raw)
  return !(HIDE_EXACT.includes(pathname) || HIDE_ON.some(p => pathname === p || pathname.startsWith(p + '/')))
}

const noop = () => () => {}

export default function MobileStickyCTA() {
  const pathname = useSitePath()
  // Сервер (ISR) дээр pathname нь хөтчийнхөөс зөрж (жишээ нь «/» дээр самбар гарч) hydration алдаа (React #418)
  // өгдөг байсан — зөвхөн хөтчид, hydration-ий дараа зурна
  const mounted = useSyncExternalStore(noop, () => true, () => false)
  if (!mounted || !stickyCtaVisible(pathname)) return null

  const onCallClick = () => trackEvent('cta_call_click', { location: 'mobile_sticky', pathname })
  const onChatClick = (e: React.MouseEvent) => {
    trackEvent('cta_chat_click', { location: 'mobile_sticky', pathname })
    // Yria чатбот идэвхтэй бол /quick-order руу шилжихгүй, чатын цонхыг нээнэ
    if ((window as unknown as { __bizprintChat?: boolean }).__bizprintChat) {
      e.preventDefault()
      window.dispatchEvent(new Event('bizprint:open-chat'))
    }
  }
  const onQuoteClick = () => trackEvent('cta_quote_click', { location: 'mobile_sticky', pathname })
  // Барааны хуудсанд: «Захиалах» нь сонголт, «Сагсанд нэмэх» хэсэг рүү шууд гүйлгэнэ (утсанд 3 дэлгэц доор байдаг)
  const isProduct = pathname.startsWith('/product/')
  const toOrder = (e: React.MouseEvent) => {
    const el = document.getElementById('order') || document.getElementById('artwork')
    if (!el) return
    e.preventDefault()
    trackEvent('cta_order_click', { location: 'mobile_sticky', pathname })
    el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div
      aria-label="Хурдан холбоо барих"
      className="md:hidden fixed left-0 right-0 bottom-0 z-[60]"
      style={{
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        background: 'rgba(10,10,10,0.92)',
        backdropFilter: 'blur(16px)',
        borderTop: '1px solid rgba(255,255,255,0.08)',
      }}
    >
      <div className="grid grid-cols-3 gap-1 p-2">
        <a
          href="tel:72000444"
          onClick={onCallClick}
          aria-label="72000444 руу залгах"
          className={`flex flex-col items-center justify-center gap-0.5 py-2.5 rounded-lg text-white text-[11px] no-underline active:scale-95 transition-transform ${isProduct ? 'bg-white/10 border border-white/10 font-semibold' : 'bg-[#D9531F] font-bold'}`}
        >
          <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72 12.84 12.84 0 00.7 2.81 2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45 12.84 12.84 0 002.81.7A2 2 0 0122 16.92z" />
          </svg>
          <span>Залгах</span>
        </a>
        <Link
          href="/quick-order"
          onClick={onChatClick}
          aria-label="Чатаар захиалга өгөх"
          className="flex flex-col items-center justify-center gap-0.5 py-2.5 rounded-lg bg-white/10 border border-white/10 text-white text-[11px] font-semibold no-underline active:scale-95 transition-transform"
        >
          <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
          </svg>
          <span>Чатаар</span>
        </Link>
        {isProduct ? (
          <a href="#order" onClick={toOrder} aria-label="Сонголт хийж захиалах"
            className="flex flex-col items-center justify-center gap-0.5 py-2.5 rounded-lg bg-[#D9531F] text-white text-[11px] font-bold no-underline active:scale-95 transition-transform">
            <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6h15l-1.5 9h-12zM6 6L5 3H2M9 20a1 1 0 100-2 1 1 0 000 2zm9 0a1 1 0 100-2 1 1 0 000 2z" />
            </svg>
            <span>Захиалах</span>
          </a>
        ) : (
        <Link
          href="/quote"
          onClick={onQuoteClick}
          aria-label="Үнийн санал авах"
          className="flex flex-col items-center justify-center gap-0.5 py-2.5 rounded-lg bg-white/10 border border-white/10 text-white text-[11px] font-semibold no-underline active:scale-95 transition-transform"
        >
          <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 11l3 3L22 4M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" />
          </svg>
          <span>Үнэ авах</span>
        </Link>
        )}
      </div>
    </div>
  )
}
