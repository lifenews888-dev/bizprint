'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ChevronRight, Menu, Search } from 'lucide-react'
import ThemeToggle from '@/components/ThemeToggle'
import { ADMIN_NAV, SUPERADMIN_NAV, activeHref } from '@/config/admin-nav'

interface Props {
  onMobileOpen: () => void
}

/** Админы дээд мөр: байршил (бүлэг › хуудас), хайлт, горим */
export function AdminTopbar({ onMobileOpen }: Props) {
  const path = usePathname() || '/admin'
  const groups = [...ADMIN_NAV, ...SUPERADMIN_NAV]
  const href = activeHref(path, groups)
  const group = groups.find((g) => g.items.some((i) => i.href === href))
  const item = group?.items.find((i) => i.href === href)

  return (
    <header className="sticky top-0 z-10 flex h-[60px] shrink-0 items-center justify-between gap-3 border-b border-border bg-card/90 px-4 backdrop-blur sm:px-6">
      <div className="flex min-w-0 items-center gap-2">
        <button
          onClick={onMobileOpen}
          aria-label="Цэс нээх"
          className="hidden cursor-pointer rounded-lg border-none bg-transparent p-1.5 text-foreground hover:bg-[#FFF2EC] max-md:block"
        >
          <Menu className="h-5 w-5" />
        </button>
        <nav aria-label="Байршил" className="flex min-w-0 items-center gap-1.5 text-[14px]">
          <Link href="/admin" className="shrink-0 text-muted-foreground hover:text-[#D9531F]">Удирдлага</Link>
          {group && group.section !== 'Самбар' && (
            <>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60" />
              <span className="shrink-0 text-muted-foreground">{group.section}</span>
            </>
          )}
          {item && (
            <>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60" />
              <span className="truncate font-medium text-foreground">{item.label}</span>
            </>
          )}
        </nav>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <button
          onClick={() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true }))}
          className="hidden cursor-pointer items-center gap-2 rounded-xl border border-border bg-background px-3 py-1.5 text-[13px] text-muted-foreground transition-colors hover:border-[#D9531F] hover:text-[#D9531F] sm:flex"
        >
          <Search className="h-3.5 w-3.5" />
          <span>Хайх</span>
          <kbd className="ml-1 rounded-md border border-border bg-card px-1.5 py-0.5 font-mono text-[10px]">Ctrl K</kbd>
        </button>
        <ThemeToggle />
      </div>
    </header>
  )
}
