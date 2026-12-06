'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import DashboardLayout from '@/components/layouts/DashboardLayout'

/**
 * Үйлчлүүлэгчийн бүртгэл — ажилтны самбартай ижил бүтэц (DESIGN.md).
 * Гол нь «Миний захиалга»: захиалга бүр одоо аль шатанд, надаас юу хүлээж байгааг харуулна.
 * Бусад модулийн хуудсууд хаягаараа хэвээр нээгдэнэ, цэсэнд зөвхөн хэрэгтэй нь үлдсэн.
 */
const ICON = {
  orders: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2',
  design: 'M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z',
  invoice: 'M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z',
  chat: 'M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z',
  shop: 'M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z',
  quote: 'M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z',
  company: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4',
  catalog: 'M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253',
  card: 'M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0',
}

const CUSTOMER_NAV = [
  { section: 'Миний', items: [
    { label: 'Миний захиалга', href: '/dashboard/customer/orders', icon: ICON.orders },
    { label: 'Загвар батлах', href: '/dashboard/customer/designs', icon: ICON.design },
    { label: 'Нэхэмжлэх', href: '/dashboard/customer/invoices', icon: ICON.invoice },
    { label: 'Байгууллагын данс', href: '/dashboard/customer/b2b', icon: ICON.company },
    { label: 'Чат', href: '/dashboard/customer/chat', icon: ICON.chat },
  ]},
  { section: 'Захиалах', items: [
    { label: 'Бүтээгдэхүүн', href: '/shop', icon: ICON.shop },
    { label: 'Үнийн санал', href: '/dashboard/customer/quotes', icon: ICON.quote },
    { label: 'Каталог үүсгэгч', href: '/dashboard/customer/catalogs', icon: ICON.catalog },
    { label: 'Дижитал нэрийн хуудас', href: '/dashboard/customer/digital-card', icon: ICON.card },
  ]},
]

export default function CustomerLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const [user, setUser] = useState<{ full_name?: string; email?: string; role?: string } | undefined>(undefined)

  useEffect(() => {
    const token = localStorage.getItem('access_token') || localStorage.getItem('token')
    if (!token) { router.push('/login?next=' + encodeURIComponent(window.location.pathname)); return }
    try { const u = JSON.parse(localStorage.getItem('user') || 'null'); if (u) setUser(u) } catch {}
  }, [router])

  return <DashboardLayout navGroups={CUSTOMER_NAV} user={user}>{children}</DashboardLayout>
}
