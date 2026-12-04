'use client'
import { useState, useEffect, useSyncExternalStore } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import ThemeToggle from '@/components/ThemeToggle'
import VerificationBanner from '@/components/VerificationBanner'
import { API_URL } from '@/lib/api'
import { clearAuthSession } from '@/lib/auth-session'
import { useNotifications } from '@/hooks/useNotifications'

interface NavItem { label: string; href: string; icon: string; badge?: string }
interface NavGroup { section: string; items: NavItem[] }

interface Props {
  children: React.ReactNode
  navGroups: NavGroup[]
  /** Optional: alternate nav groups when user switches to creator mode */
  creatorNavGroups?: NavGroup[]
  user?: { full_name?: string; email?: string; role?: string }
  onLogout?: () => void
}

interface StoredDashboardUser {
  is_creator?: boolean
  verification_status?: string
  verification_note?: string
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

const stringValue = (value: unknown): string | undefined =>
  typeof value === 'string' ? value : undefined

const parseStoredUser = (snapshot: string): StoredDashboardUser | null => {
  if (!snapshot) return null

  try {
    const parsed = JSON.parse(snapshot) as unknown
    if (!isRecord(parsed)) return null

    return {
      is_creator: parsed.is_creator === true,
      verification_status: stringValue(parsed.verification_status),
      verification_note: stringValue(parsed.verification_note),
    }
  } catch {
    return null
  }
}

const subscribeStorage = (onStoreChange: () => void) => {
  if (typeof window === 'undefined') return () => {}

  window.addEventListener('storage', onStoreChange)
  window.addEventListener('bizprint-storage', onStoreChange)

  return () => {
    window.removeEventListener('storage', onStoreChange)
    window.removeEventListener('bizprint-storage', onStoreChange)
  }
}

const getStoredUserSnapshot = () =>
  typeof window === 'undefined' ? '' : localStorage.getItem('user') || ''

const getRoleModeSnapshot = () =>
  typeof window === 'undefined' ? '' : localStorage.getItem('bizprint_role_mode') || ''

const getServerSnapshot = () => ''
const noopSubscribe = () => () => {}

const ROLE_LABEL: Record<string, string> = {
  vendor: 'Түнш үйлдвэр', factory: 'Үйлдвэр', designer: 'Дизайнер', creator: 'Бүтээгч',
  courier: 'Хүргэгч', supplier: 'Нийлүүлэгч', sales: 'Борлуулагч', customer: 'Үйлчлүүлэгч', admin: 'Админ', superadmin: 'Супер админ',
}

const Icon = ({ d, className = 'h-[18px] w-[18px]' }: { d: string; className?: string }) => (
  <svg className={`${className} shrink-0`} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden><path d={d} /></svg>
)

const emitStorageChange = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('bizprint-storage'))
  }
}

export default function DashboardLayout({ children, navGroups, creatorNavGroups, user, onLogout }: Props) {
  const router    = useRouter()
  const path      = usePathname()
  const [collapsed, setCollapsed] = useState(false)
  const [drawer, setDrawer] = useState(false)
  // Хэрэглэгч localStorage-аас уншигддаг тул серверийн HTML-тэй зөрөхгүйн тулд ачаалсны дараа л харуулна
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false)
  const [badges, setBadges] = useState<Record<string, number>>({})
  const [notifOpen, setNotifOpen] = useState(false)
  const storedUserSnapshot = useSyncExternalStore(subscribeStorage, getStoredUserSnapshot, getServerSnapshot)
  const roleModeSnapshot = useSyncExternalStore(subscribeStorage, getRoleModeSnapshot, getServerSnapshot)
  const storedUser = parseStoredUser(storedUserSnapshot)
  const isCreator = storedUser?.is_creator === true
  const creatorMode = isCreator && roleModeSnapshot === 'creator'
  const verificationStatus = storedUser?.verification_status
  const showVerificationBanner = !!verificationStatus && verificationStatus !== 'verified'
  const authToken = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null
  const { notifications, unreadCount, markAllRead } = useNotifications(authToken)

  // Fetch dynamic badge counts for nav items that declare a badge key
  useEffect(() => {
    const allItems = [...(navGroups || []), ...(creatorNavGroups || [])].flatMap(g => g.items)
    const needsPending = allItems.some(i => i.badge === 'vendor_pending')
    if (!needsPending) return
    const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : ''
    if (!token) return

    const fetchCount = () => {
      fetch(`${API_URL}/api/inquiries/vendor/pending-count`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then(r => r.json())
        .then(d => setBadges(b => ({ ...b, vendor_pending: Number(d?.count) || 0 })))
        .catch(() => {})
    }
    fetchCount()
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') fetchCount()
    }, 30000)
    return () => clearInterval(interval)
  }, [navGroups, creatorNavGroups])

  const handleModeSwitch = (toCreator: boolean) => {
    localStorage.setItem('bizprint_role_mode', toCreator ? 'creator' : 'customer')
    emitStorageChange()
    // Navigate to appropriate dashboard
    if (toCreator) {
      router.push('/creator')
    } else {
      router.push('/dashboard')
    }
  }

  const activeNavGroups = (creatorMode && creatorNavGroups) ? creatorNavGroups : navGroups

  // Утсан дээр цэс сонгомогц хаагдана
  useEffect(() => { setDrawer(false) }, [path])

  const roleLabel = creatorMode ? 'Бүтээгч' : (ROLE_LABEL[user?.role || ''] || user?.role || 'Самбар')
  const initial = user?.full_name?.charAt(0)?.toUpperCase() || user?.email?.charAt(0)?.toUpperCase() || 'U'
  // Хамгийн урт таарсан цэс идэвхтэй (/dashboard/vendor ба /dashboard/vendor/earnings зэрэг давхар тодрохгүй)
  const allHrefs = activeNavGroups.flatMap(g => g.items.map(i => i.href))
  const matches = (href: string) => path === href || (href !== '/dashboard' && path.startsWith(href + '/'))
  const best = allHrefs.filter(matches).sort((a, b) => b.length - a.length)[0]
  const isActive = (href: string) => href === best
  const activeLabel = activeNavGroups.flatMap(g => g.items).find(i => i.href === best)?.label || 'Самбар'
  // Утасны доод цэс: эхний 4 үндсэн хуудас
  const quick = activeNavGroups.flatMap(g => g.items).slice(0, 4)

  const logout = () => {
    clearAuthSession()
    if (onLogout) onLogout()
    else router.push('/')
  }

  const nav = (compact: boolean) => (
    <nav className="flex-1 overflow-y-auto px-2 py-2 [scrollbar-width:none]">
      {activeNavGroups.map(group => (
        <div key={group.section} className="mb-1">
          {!compact && <div className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--text3)]">{group.section}</div>}
          {group.items.map(item => {
            const active = isActive(item.href)
            const count = item.badge ? badges[item.badge] || 0 : 0
            return (
              <button key={item.href} onClick={() => router.push(item.href)} title={compact ? item.label : undefined}
                className={`relative mb-0.5 flex w-full items-center gap-3 rounded-xl text-sm transition ${compact ? 'justify-center py-2.5' : 'px-3 py-2.5'} ${active ? 'bg-[#D9531F]/10 font-semibold text-[#D9531F]' : 'text-[var(--text2)] hover:bg-[var(--surface2)] hover:text-[var(--text)]'}`}>
                <Icon d={item.icon} />
                {!compact && <span className="flex-1 truncate text-left">{item.label}</span>}
                {count > 0 && (
                  <span className={`flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white ${compact ? 'absolute right-1 top-1' : ''}`}>{count > 99 ? '99+' : count}</span>
                )}
              </button>
            )
          })}
        </div>
      ))}
    </nav>
  )

  const footer = (compact: boolean) => (
    <div className="border-t border-[var(--border)] p-2">
      {[
        { label: 'Сайт харах', d: 'M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14', on: () => router.push('/') },
        { label: 'Нууц үг солих', d: 'M7 11V7a5 5 0 0110 0v4M5 11h14v10H5z', on: () => router.push('/dashboard/password') },
      ].map(b => (
        <button key={b.label} onClick={b.on} title={compact ? b.label : undefined}
          className={`flex w-full items-center gap-3 rounded-xl py-2 text-sm text-[var(--text3)] hover:bg-[var(--surface2)] hover:text-[var(--text)] ${compact ? 'justify-center' : 'px-3'}`}>
          <Icon d={b.d} className="h-4 w-4" />{!compact && <span>{b.label}</span>}
        </button>
      ))}
      <button onClick={logout} title={compact ? 'Гарах' : undefined}
        className={`flex w-full items-center gap-3 rounded-xl py-2 text-sm text-[var(--text3)] hover:bg-red-500/10 hover:text-red-600 ${compact ? 'justify-center' : 'px-3'}`}>
        <Icon d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" className="h-4 w-4" />{!compact && <span>Гарах</span>}
      </button>
    </div>
  )

  const profile = (compact: boolean) => (
    <>
      {!compact && mounted && user && (
        <div className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#D9531F] text-sm font-semibold text-white">{initial}</div>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold">{user.full_name || user.email}</div>
            <div className="text-xs text-[var(--text3)]">{roleLabel}</div>
          </div>
        </div>
      )}
      {isCreator && !compact && (
        <div className="border-b border-[var(--border)] p-2">
          <div className="flex rounded-full bg-[var(--surface2)] p-1">
            {[{ label: 'Захиалагч', on: !creatorMode, to: false }, { label: 'Бүтээгч', on: creatorMode, to: true }].map(m => (
              <button key={m.label} onClick={() => handleModeSwitch(m.to)}
                className={`flex-1 rounded-full py-1.5 text-xs font-semibold transition ${m.on ? 'bg-[#D9531F] text-white' : 'text-[var(--text3)]'}`}>{m.label}</button>
            ))}
          </div>
        </div>
      )}
    </>
  )

  return (
    <div className="flex min-h-screen bg-[var(--bg)] text-[var(--text)]" style={{ fontFamily: '"DM Sans","Segoe UI",system-ui,sans-serif' }}>
      {/* ── Компьютер: хажуугийн цэс ── */}
      <aside className={`sticky top-0 z-20 hidden h-screen shrink-0 flex-col border-r border-[var(--border)] bg-[var(--surface)] transition-[width] md:flex ${collapsed ? 'w-16' : 'w-60'}`}>
        <div className={`flex h-14 shrink-0 items-center border-b border-[var(--border)] ${collapsed ? 'justify-center' : 'justify-between px-4'}`}>
          {!collapsed && (
            <button onClick={() => router.push('/')} className="flex items-center gap-2">
              <img src="/brand/bizprint-mark-256.png" alt="BizPrint" width={28} height={28} className="h-7 w-7 rounded-lg object-cover" />
              <span className="text-sm font-bold">BizPrint</span>
            </button>
          )}
          <button onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Цэс дэлгэх' : 'Цэс хураах'} className="rounded-lg p-1.5 text-[var(--text3)] hover:bg-[var(--surface2)]">
            <Icon d={collapsed ? 'M9 18l6-6-6-6' : 'M15 18l-6-6 6-6'} className="h-4 w-4" />
          </button>
        </div>
        {profile(collapsed)}
        {nav(collapsed)}
        {footer(collapsed)}
      </aside>

      {/* ── Утас: гулсдаг цэс ── */}
      {drawer && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDrawer(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-[82%] max-w-xs flex-col bg-[var(--surface)] shadow-2xl">
            <div className="flex h-14 items-center justify-between border-b border-[var(--border)] px-4">
              <span className="flex items-center gap-2 text-sm font-bold">
                <img src="/brand/bizprint-mark-256.png" alt="" width={28} height={28} className="h-7 w-7 rounded-lg" />BizPrint
              </span>
              <button onClick={() => setDrawer(false)} aria-label="Хаах" className="rounded-lg p-2 text-[var(--text3)] hover:bg-[var(--surface2)]">
                <Icon d="M6 18L18 6M6 6l12 12" />
              </button>
            </div>
            {profile(false)}
            {nav(false)}
            {footer(false)}
          </aside>
        </div>
      )}

      {/* ── Үндсэн хэсэг ── */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)]/95 px-3 backdrop-blur md:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <button onClick={() => setDrawer(true)} aria-label="Цэс" className="rounded-lg p-2 text-[var(--text2)] hover:bg-[var(--surface2)] md:hidden">
              <Icon d="M4 6h16M4 12h16M4 18h16" />
            </button>
            <h1 className="truncate text-base font-bold md:text-lg">{activeLabel}</h1>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <button onClick={() => { setNotifOpen(o => !o); if (!notifOpen) markAllRead() }} aria-label="Мэдэгдэл"
                className="relative rounded-full border border-[var(--border)] p-2 text-[var(--text2)] hover:bg-[var(--surface2)]">
                <Icon d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">{unreadCount > 9 ? '9+' : unreadCount}</span>
                )}
              </button>
              {notifOpen && (
                <div className="fixed inset-x-3 top-16 z-50 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-80">
                  <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
                    <span className="text-sm font-semibold">Мэдэгдэл</span>
                    <button onClick={() => setNotifOpen(false)} aria-label="Хаах" className="rounded p-1 text-[var(--text3)]"><Icon d="M6 18L18 6M6 6l12 12" className="h-4 w-4" /></button>
                  </div>
                  <div className="max-h-[60vh] overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="p-8 text-center text-sm text-[var(--text3)]">Мэдэгдэл алга</div>
                    ) : notifications.map(n => (
                      <div key={n.id} onClick={() => { if (n.inquiryId) router.push(`/inquiries/${n.inquiryId}`) }}
                        className={`border-b border-[var(--border)] px-4 py-3 ${n.inquiryId ? 'cursor-pointer hover:bg-[var(--surface2)]' : ''}`}>
                        <p className="text-sm font-medium">{n.title}</p>
                        <p className="mt-0.5 text-xs text-[var(--text3)]">{n.message}</p>
                        <p className="mt-1 text-[10px] text-[var(--text3)]">{new Date(n.timestamp).toLocaleTimeString('mn-MN')}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <ThemeToggle />
          </div>
        </header>

        <main className="flex-1 pb-20 md:pb-0">
          {showVerificationBanner && verificationStatus && (
            <div className="px-4 pt-4 md:px-6">
              <VerificationBanner status={verificationStatus} note={storedUser?.verification_note} />
            </div>
          )}
          {children}
        </main>

        {/* ── Утас: доод цэс ── */}
        <nav className="fixed inset-x-0 bottom-0 z-40 grid border-t border-[var(--border)] bg-[var(--surface)] pb-[env(safe-area-inset-bottom)] md:hidden" style={{ gridTemplateColumns: `repeat(${quick.length + 1}, minmax(0,1fr))` }}>
          {quick.map(item => {
            const active = isActive(item.href)
            return (
              <button key={item.href} onClick={() => router.push(item.href)}
                className={`flex flex-col items-center gap-0.5 py-2 text-[11px] ${active ? 'font-semibold text-[#D9531F]' : 'text-[var(--text3)]'}`}>
                <Icon d={item.icon} className="h-5 w-5" />
                <span className="max-w-full truncate px-1">{item.label}</span>
              </button>
            )
          })}
          <button onClick={() => setDrawer(true)} className="flex flex-col items-center gap-0.5 py-2 text-[11px] text-[var(--text3)]">
            <Icon d="M4 6h16M4 12h16M4 18h16" className="h-5 w-5" />
            <span>Цэс</span>
          </button>
        </nav>
      </div>
    </div>
  )
}
