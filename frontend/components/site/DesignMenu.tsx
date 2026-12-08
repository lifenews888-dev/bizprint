'use client'
/** Толгойн цэсний «Загвар бүтээх» доош цэс — нэрийн хуудас, флаер, бланк, каталог … бүтээгчид нэг товшилтод */
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { DESIGN_HELP, DESIGN_TOOLS } from '@/lib/design-tools'
import { BLUE } from './blue'

export default function DesignMenu({ open, onPick }: { open: boolean; onPick: () => void }) {
  const featured = DESIGN_TOOLS.filter((t) => t.featured)
  const rest = DESIGN_TOOLS.filter((t) => !t.featured)
  return (
    <div className={`absolute inset-x-3 top-full z-40 pt-2 transition-[opacity,visibility] duration-200 ${open ? 'visible opacity-100' : 'invisible opacity-0'}`}>
      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-[0_18px_48px_rgba(17,24,39,0.16)]">
        <div className="grid grid-cols-4 gap-3">
          {featured.map((t) => (
            <Link key={t.href} href={t.href} onClick={onPick} className="group rounded-xl border border-gray-200 p-4 transition hover:border-gray-300 hover:shadow-md">
              <div className="flex items-center justify-between">
                <span className="text-[26px]">{t.emoji}</span>
                {t.badge && <span className="rounded-full bg-orange-50 px-2 py-0.5 text-[12px] font-semibold" style={{ color: BLUE }}>{t.badge}</span>}
              </div>
              <div className="mt-2 text-[16px] font-semibold text-gray-900">{t.title}</div>
              <div className="mt-1 text-[13.5px] leading-snug text-gray-500">{t.text}</div>
              <div className="mt-2 flex items-center gap-1 text-[13.5px] font-semibold opacity-0 transition group-hover:opacity-100" style={{ color: BLUE }}>Эхлэх <ArrowRight size={13} /></div>
            </Link>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-gray-100 pt-4">
          {rest.map((t) => (
            <Link key={t.href} href={t.href} onClick={onPick} className="text-[15px] text-gray-700 hover:text-gray-900 hover:underline">{t.emoji} {t.title}</Link>
          ))}
          <span className="ml-auto flex items-center gap-4">
            <Link href={DESIGN_HELP.href} onClick={onPick} className="text-[15px] font-medium text-gray-900 hover:underline">{DESIGN_HELP.emoji} {DESIGN_HELP.title}</Link>
            <Link href="/design" onClick={onPick} className="text-[15px] font-semibold hover:underline" style={{ color: BLUE }}>Бүх загвар бүтээгч →</Link>
          </span>
        </div>
      </div>
    </div>
  )
}
