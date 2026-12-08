'use client'

import { useRouter, usePathname } from 'next/navigation'
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { cn } from '@/lib/utils'
import { ADMIN_NAV, SUPERADMIN_NAV, ExternalLink, LogOut, KeyRound, activeHref, navForRole } from '@/config/admin-nav'
import type { AdminNavGroup } from '@/config/admin-nav'
import { clearAuthSession } from '@/lib/auth-session'
import { ChevronDown, ChevronLeft, ChevronRight, Search } from 'lucide-react'

interface Props {
  user: { role?: string; email?: string; full_name?: string } | null
  collapsed: boolean
  setCollapsed: (v: boolean) => void
  mobileOpen: boolean
  setMobileOpen: (v: boolean) => void
}

const OPEN_KEY = 'bp_admin_nav_open'

/** Админы хажуу цэс — брэндийн улбар загвар, бүлэг нээгддэг/хаагддаг, хайлттай */
export function AdminSidebar({ user, collapsed, setCollapsed, mobileOpen, setMobileOpen }: Props) {
  const router = useRouter()
  const path = usePathname() || '/admin'
  const isSuperAdmin = user?.role === 'superadmin'
  const fullNav: AdminNavGroup[] = useMemo(() => navForRole(isSuperAdmin ? [...ADMIN_NAV, ...SUPERADMIN_NAV] : ADMIN_NAV, user?.role), [isSuperAdmin, user?.role])
  const current = activeHref(path, fullNav)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<Record<string, boolean>>({})

  // Нээлттэй бүлгүүдийг санана; идэвхтэй хуудасны бүлэг үргэлж нээлттэй
  useEffect(() => {
    let saved: Record<string, boolean> = {}
    try { saved = JSON.parse(localStorage.getItem(OPEN_KEY) || '{}') } catch {}
    const g = fullNav.find((x) => x.items.some((i) => i.href === current))
    setOpen({ ...saved, ...(g ? { [g.section]: true } : {}) })
  }, [current, fullNav])

  const toggle = (section: string) => setOpen((o) => {
    const n = { ...o, [section]: !o[section] }
    try { localStorage.setItem(OPEN_KEY, JSON.stringify(n)) } catch {}
    return n
  })

  const term = q.trim().toLowerCase()
  const groups = term
    ? fullNav
        .map((g) => ({ ...g, items: g.items.filter((i) => `${i.label} ${i.hint || ''} ${g.section}`.toLowerCase().includes(term)) }))
        .filter((g) => g.items.length)
    : fullNav

  const navigate = (href: string) => {
    router.push(href)
    setMobileOpen(false)
    setQ('')
  }

  const logout = () => {
    clearAuthSession()
    router.push('/')
  }

  const footBtn = 'mb-0.5 flex w-full items-center gap-2.5 rounded-xl border-none bg-transparent px-3 py-2 text-[13px] text-muted-foreground transition-colors hover:bg-[#FFF2EC] hover:text-[#D9531F] cursor-pointer'

  return (
    <>
      {mobileOpen && <div className="fixed inset-0 z-40 bg-black/40 md:hidden" onClick={() => setMobileOpen(false)} />}

      <aside
        className={cn(
          'sticky top-0 z-50 flex h-screen flex-col overflow-hidden border-r border-sidebar-border bg-sidebar transition-all duration-200',
          collapsed ? 'w-16 min-w-16' : 'w-[248px] min-w-[248px]',
          'max-md:fixed max-md:h-screen max-md:transition-transform',
          mobileOpen ? 'max-md:translate-x-0' : 'max-md:-translate-x-full',
        )}
      >
        {/* Лого */}
        <div className="flex h-[60px] shrink-0 items-center gap-2 border-b border-sidebar-border px-3">
          {!collapsed && (
            <Link href="/admin" className="flex flex-1 items-center gap-2.5 no-underline">
              <img src="/brand/bizprint-mark-256.png" alt="BizPrint" width={32} height={32} className="h-8 w-8 shrink-0 rounded-[10px] object-cover" />
              <div>
                <div className="text-[15px] font-semibold leading-none text-sidebar-foreground">BizPrint</div>
                <div className="mt-1 text-[11px] font-medium text-[#D9531F]">{isSuperAdmin ? 'Супер админ' : 'Удирдлага'}</div>
              </div>
            </Link>
          )}
          <button
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? 'Цэс дэлгэх' : 'Цэс хураах'}
            className={cn('shrink-0 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-[#FFF2EC] hover:text-[#D9531F]', collapsed && 'mx-auto')}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        {/* Хайлт */}
        {!collapsed && (
          <div className="shrink-0 px-3 pt-3">
            <label className="flex items-center gap-2 rounded-xl border border-sidebar-border bg-background px-3 py-2 text-[13px] focus-within:border-[#D9531F]">
              <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Цэснээс хайх…"
                className="w-full bg-transparent text-sidebar-foreground outline-none placeholder:text-muted-foreground"
              />
            </label>
          </div>
        )}

        {/* Цэс */}
        <nav className="flex-1 overflow-y-auto px-2 py-2 scrollbar-none">
          {groups.map((group) => {
            const isOpen = collapsed || !!term || group.items.length === 1 || !!open[group.section]
            const hasActive = group.items.some((i) => i.href === current)
            return (
              <div key={group.section} className="mb-1">
                {!collapsed && group.items.length > 1 && (
                  <button
                    onClick={() => toggle(group.section)}
                    className={cn(
                      'flex w-full items-center justify-between rounded-lg px-3 pb-1.5 pt-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] transition-colors',
                      hasActive ? 'text-[#D9531F]' : 'text-muted-foreground/70 hover:text-sidebar-foreground',
                    )}
                  >
                    {group.section}
                    <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', !isOpen && '-rotate-90')} />
                  </button>
                )}
                {isOpen && group.items.map((item) => {
                  const active = item.href === current
                  const Icon = item.icon
                  return (
                    <button
                      key={item.href}
                      onClick={() => navigate(item.href)}
                      title={collapsed ? item.label : item.hint}
                      className={cn(
                        'mb-px flex w-full cursor-pointer items-center gap-2.5 rounded-xl border-none px-3 py-2 text-left text-[13.5px] transition-colors',
                        collapsed && 'justify-center px-0',
                        active
                          ? 'bg-[#D9531F] font-medium text-white shadow-[0_4px_12px_rgba(217,83,31,0.25)]'
                          : 'bg-transparent text-sidebar-foreground/80 hover:bg-[#FFF2EC] hover:text-[#D9531F]',
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" strokeWidth={1.8} />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </button>
                  )
                })}
              </div>
            )
          })}
          {term && !groups.length && <p className="px-3 py-4 text-[13px] text-muted-foreground">«{q}» олдсонгүй</p>}
        </nav>

        {/* Хэрэглэгч, доод товчлуурууд */}
        <div className="shrink-0 border-t border-sidebar-border p-2">
          {!collapsed && (
            <div className="mb-1 flex items-center gap-2.5 rounded-xl px-3 py-2">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#F08156] to-[#D9531F] text-[12px] font-bold text-white">
                {(user?.full_name || user?.email || 'A').slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="truncate text-[13px] font-medium text-sidebar-foreground">{user?.full_name || (isSuperAdmin ? 'Супер админ' : user?.role === 'manager' ? 'Борлуулалтын менежер' : 'Админ')}</div>
                <div className="truncate text-[11px] text-muted-foreground">{user?.email || ''}</div>
              </div>
            </div>
          )}
          <button onClick={() => navigate('/')} title={collapsed ? 'Сайт харах' : undefined} className={cn(footBtn, collapsed && 'justify-center px-0')}>
            <ExternalLink className="h-4 w-4 shrink-0" strokeWidth={1.8} />
            {!collapsed && <span>Сайт харах</span>}
          </button>
          <button onClick={() => navigate('/admin/account/password')} title={collapsed ? 'Нууц үг солих' : undefined} className={cn(footBtn, collapsed && 'justify-center px-0')}>
            <KeyRound className="h-4 w-4 shrink-0" strokeWidth={1.8} />
            {!collapsed && <span>Нууц үг солих</span>}
          </button>
          <button
            onClick={logout}
            title={collapsed ? 'Гарах' : undefined}
            className={cn('flex w-full cursor-pointer items-center gap-2.5 rounded-xl border-none bg-transparent px-3 py-2 text-[13px] text-muted-foreground transition-colors hover:bg-red-50 hover:text-red-600', collapsed && 'justify-center px-0')}
          >
            <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.8} />
            {!collapsed && <span>Гарах</span>}
          </button>
        </div>
      </aside>
    </>
  )
}
