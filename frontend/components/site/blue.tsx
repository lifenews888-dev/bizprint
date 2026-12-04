'use client'

/**
 * BizPrint-ийн цэнхэр загвар (umbverto-bizprint.odoo.com-той ижил хэв маяг):
 * цагаан фон, цэнхэр өргөлт, хөвөгч цагаан цэс, CTA footer. Нүүр хуудас болон
 * бусад нийтийн хуудсууд энэ хэсгүүдийг ашиглана.
 */
import Link from 'next/link'
import type { ReactNode } from 'react'
import { ArrowRight } from 'lucide-react'
import { brand, footerLinks, contact } from './content'
import { SocialLive } from './SocialLive'

export const BLUE = '#D9531F'
export const BLUE_DARK = '#B8431A'
export const INK = '#111827'

/** Цэнхэр үндсэн товч */
export function BlueButton({ href, children, size = 'md', className = '' }: { href: string; children: ReactNode; size?: 'sm' | 'md'; className?: string }) {
  const pad = size === 'sm' ? 'px-4 py-2 text-[15px]' : 'px-6 py-3 text-[17px]'
  return (
    <Link href={href} className={`inline-flex items-center justify-center gap-2 rounded-full font-medium text-white shadow-[0_6px_18px_rgba(217,83,31,0.28)] transition-colors duration-300 hover:bg-[#B8431A] ${pad} ${className}`} style={{ background: BLUE }}>
      {children}
    </Link>
  )
}

/** Хүрээтэй (outline) товч */
export function OutlineButton({ href, children, size = 'md', tone = 'gold' }: { href: string; children: ReactNode; size?: 'sm' | 'md'; tone?: 'gold' | 'ink' }) {
  const pad = size === 'sm' ? 'px-4 py-1.5 text-[15px]' : 'px-6 py-3 text-[17px]'
  const color = tone === 'gold' ? 'border-[#C9A36B] text-[#8A6A3A] hover:bg-[#C9A36B]/10' : 'border-gray-300 text-gray-900 hover:bg-gray-50'
  return (
    <Link href={href} className={`inline-flex items-center justify-center gap-2 rounded-full border bg-white font-medium transition-colors duration-300 ${pad} ${color}`}>
      {children}
    </Link>
  )
}

/** Чимэглэлийн цэнхэр дүрсүүд (цэг, гурвалжин, зигзаг, долгион) — фонд, дэлгэцийн захад */
export function Doodles({ side = 'both' }: { side?: 'left' | 'right' | 'both' }) {
  const c = BLUE
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 hidden overflow-hidden md:block">
      {side !== 'right' && (
        <svg className="absolute left-[2%] top-[14%] h-[70%] w-[120px]" viewBox="0 0 120 360" fill="none">
          <circle cx="30" cy="20" r="5" fill={c} />
          <path d="M14 90 L4 100 L14 110" stroke={c} strokeWidth="3" strokeLinejoin="round" />
          <path d="M24 70 l14 -10 l0 20 z" stroke={c} strokeWidth="3" strokeLinejoin="round" />
          <rect x="60" y="180" width="10" height="10" stroke={c} strokeWidth="3" />
          <path d="M70 250 q8 -10 16 0 t16 0 t16 0" stroke={c} strokeWidth="3" strokeLinecap="round" />
          <circle cx="46" cy="150" r="6" stroke={c} strokeWidth="3" />
        </svg>
      )}
      {side !== 'left' && (
        <svg className="absolute right-[2%] top-[6%] h-[80%] w-[120px]" viewBox="0 0 120 380" fill="none">
          <path d="M20 30 l24 10 l-10 6 l20 12" stroke={c} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M70 70 a12 12 0 1 1 -14 -12" stroke={c} strokeWidth="3" strokeLinecap="round" />
          <path d="M30 160 h10 v-10 h10 v-10 h10 v-10 h10" stroke={c} strokeWidth="3" strokeLinejoin="round" />
          <rect x="88" y="10" width="9" height="9" fill={c} />
          <circle cx="90" cy="230" r="5" fill={c} />
          <path d="M40 300 l14 -10 l0 20 z" fill={c} />
        </svg>
      )}
    </div>
  )
}

/** Бүх нийтийн хуудасны төгсгөл: CTA + хаяг + холбоосууд */
export function BlueFooter() {
  return (<>
    <SocialLive />
    <footer id="contact" className="rounded-t-[32px] bg-[#EEF0F4] text-gray-900">
      <div className="mx-auto max-w-[1240px] px-5 pb-8 pt-14 sm:px-8 sm:pt-16">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="max-w-2xl text-[clamp(1.4rem,2.8vw,1.9rem)] font-semibold leading-[1.2] tracking-[-0.02em]">
            Нэрийн хуудаснаас фасадны туг хүртэл — бизнесийн хэвлэлийг нэг дороос.
          </h2>
          <BlueButton href="/shop" className="shrink-0 px-8">Захиалах</BlueButton>
        </div>
        <div className="mt-8 flex flex-col gap-3 text-[16px] text-gray-700 sm:flex-row sm:items-center sm:justify-between">
          <span>{brand.address} · Улаанбаатар</span>
          <span className="flex flex-wrap gap-x-5 gap-y-1">
            <a href={brand.phoneHref} className="font-medium hover:underline" style={{ color: BLUE }}>{brand.phone}</a>
            <a href={`mailto:${brand.email}`} className="font-medium hover:underline" style={{ color: BLUE }}>{brand.email}</a>
          </span>
        </div>
        <nav aria-label="Хуудасны холбоосууд" className="mt-8 border-t border-gray-300/70 pt-6">
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-[15px] text-gray-600">
            {footerLinks.map((l) => (
              <li key={l.href}><a href={l.href} className="hover:text-gray-900">{l.label}</a></li>
            ))}
            {contact.socials.map((s) => (
              <li key={s.href}><a href={s.href} target="_blank" rel="noopener noreferrer" className="hover:text-gray-900">{s.label}</a></li>
            ))}
          </ul>
        </nav>
        <div className="mt-6 flex flex-col gap-2 text-[13.5px] text-gray-500 sm:flex-row sm:items-center sm:justify-between">
          <span>Copyright © {new Date().getFullYear()} {brand.company} ({brand.name})</span>
          <Link href="/shop" className="inline-flex items-center gap-1 hover:text-gray-900">Дэлгүүр үзэх <ArrowRight size={12} /></Link>
        </div>
      </div>
    </footer>
  </>)
}
