import {
  Home, BarChart3, Megaphone, ClipboardList, Pencil, Calculator,
  RefreshCw, Cog, Package, LayoutGrid, Users, UserSearch,
  LifeBuoy, Building2, Wallet, CreditCard, Image, FileText,
  Settings, Edit3, Mail, Ticket, Archive, BarChart2,
  MessageCircle, Server, Link, DollarSign, BookOpen, ExternalLink, LogOut,
  PanelTop, GalleryHorizontalEnd, Bot, Newspaper, KeyRound, Inbox, Timer,
  Gauge, Layers, FileSpreadsheet, Palette, Star, Briefcase, Sparkles, Target,
  Receipt, SlidersHorizontal, IdCard, Handshake,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export interface AdminNavItem {
  label: string
  href: string
  icon: LucideIcon
  /** Товч тайлбар (хайлт, tooltip) */
  hint?: string
}

export interface AdminNavGroup {
  section: string
  items: AdminNavItem[]
}

/*
 * Админы цэс — ажлын урсгалаар: захиалга ирэх → үнэ, эх бэлтгэл → үйлдвэрлэл → санхүү.
 * Нэг хуудас нэг л газар байна. Бүх нэр монголоор.
 */
export const ADMIN_NAV: AdminNavGroup[] = [
  {
    section: 'Самбар',
    items: [
      { label: 'Нүүр самбар', href: '/admin', icon: Home, hint: 'Өнөөдрийн байдал' },
    ],
  },
  {
    section: 'Захиалга',
    items: [
      { label: 'Захиалгууд', href: '/admin/orders', icon: ClipboardList },
      { label: 'Үнийн санал хүсэлт', href: '/admin/inquiries', icon: Inbox, hint: 'Сайтаас ирсэн хүсэлт' },
      { label: 'Эх бэлтгэлийн захиалга', href: '/admin/design-briefs', icon: Edit3 },
      { label: 'Дизайны хүсэлт', href: '/admin/design-requests', icon: Pencil },
      { label: 'Ажлын урсгал', href: '/admin/workflow', icon: RefreshCw },
    ],
  },
  {
    section: 'Үйлдвэрлэл',
    items: [
      { label: 'Үйлдвэр, түнш', href: '/admin/vendors', icon: Building2 },
      { label: 'Үйлдвэрлэгчийн хүсэлт', href: '/admin/producers', icon: Building2 },
      { label: 'Үйлдвэрийн хуваарилалт', href: '/admin/vendor-routing', icon: Link },
      { label: 'Нийлүүлэгч, түрээс', href: '/admin/supply', icon: Package, hint: 'Цаас, материал, тоног төхөөрөмж' },
      { label: 'Импортын бараа материал', href: '/admin/sourcing', icon: Package, hint: 'Таобао нийлүүлэгч, захиалгаар нийлүүлэх' },
      { label: 'Хамтрагч хайх, албан бичиг', href: '/admin/partners', icon: Handshake, hint: 'Хэвлэх үйлдвэр, дараах ажил, цаас' },
    ],
  },
  {
    section: 'Бүтээгдэхүүн, үнэ',
    items: [
      { label: 'Бүтээгдэхүүн, үнэ, ангилал', href: '/admin/site-catalog', icon: BookOpen, hint: 'Сайт, сагс, feed энэ үнээр' },
      { label: 'Нэрийн хуудасны загвар', href: '/admin/business-cards', icon: IdCard },
      { label: 'Загвар сан', href: '/admin/templates', icon: Palette },
      { label: 'Excel-ээр оруулах', href: '/admin/import', icon: FileSpreadsheet },
    ],
  },
  {
    section: 'Харилцагч, маркетинг',
    items: [
      { label: 'Хэрэглэгчид', href: '/admin/users', icon: Users },
      { label: 'Харилцагчийн удирдлага', href: '/admin/customers', icon: UserSearch, hint: 'CRM' },
      { label: 'Байгууллага (B2B)', href: '/admin/b2b', icon: Briefcase },
      { label: 'Сэтгэгдэл', href: '/admin/reviews', icon: Star },
      { label: 'Тусламжийн хүсэлт', href: '/admin/support', icon: LifeBuoy },
      { label: 'Маркетинг', href: '/admin/marketing', icon: Megaphone },
    ],
  },
  {
    section: 'Санхүү',
    items: [
      { label: 'Ашиг', href: '/admin/profit', icon: DollarSign },
      { label: 'Тайлан', href: '/admin/reports', icon: BarChart3 },
      { label: 'Шимтгэл', href: '/admin/commission', icon: Wallet },
      { label: 'Шимтгэлийн тооцоо', href: '/admin/commission/payouts', icon: Receipt },
      { label: 'Хэтэвчний хүсэлт', href: '/admin/wallet-requests', icon: CreditCard },
      { label: 'И-баримт', href: '/admin/ebarimt', icon: Receipt },
    ],
  },
  {
    section: 'Сайтын контент',
    items: [
      { label: 'Нүүрний слайд', href: '/admin/hero-slides', icon: Image },
      { label: 'Баннер', href: '/admin/banners', icon: Image },
      { label: 'Хуудсууд', href: '/admin/pages', icon: FileText },
      { label: 'Мэдээ, нийтлэл', href: '/admin/posts', icon: Newspaper },
      { label: 'Цэс', href: '/admin/cms', icon: Edit3 },
    ],
  },
  {
    section: 'Харилцаа',
    items: [
      { label: 'Чат', href: '/admin/chat', icon: MessageCircle },
      { label: 'Чатбот холболт', href: '/admin/chatbot', icon: Bot },
      { label: 'SMS мэдэгдэл', href: '/admin/sms', icon: MessageCircle },
    ],
  },
  {
    // Үндсэн урсгалд (захиалга → төлбөр → дизайн → үйлдвэр → хүргэлт) оролцдоггүй модулиуд.
    // Хуудас, API нь ажилласаар — цэсийг цэгцлэхийн тулд энд бөөгнүүлсэн. Хэрэг болвол буцааж зөөнө.
    section: 'Бусад модуль',
    items: [
      { label: 'Хариу өгөх хугацаа', href: '/admin/inquiries/sla', icon: Timer, hint: 'SLA' },
      { label: 'Тоног төхөөрөмж', href: '/admin/machines', icon: Cog },
      { label: 'Хүчин чадал', href: '/admin/capacity', icon: Gauge },
      { label: 'Материал', href: '/admin/materials', icon: Layers },
      { label: 'Цаасны төрөл', href: '/admin/paper-types', icon: FileText },
      { label: 'Бүтээгчид', href: '/admin/creators', icon: Sparkles },
      { label: 'Имэйл маркетинг', href: '/admin/email-marketing', icon: Mail },
      { label: 'Кампанит ажил', href: '/admin/campaigns', icon: Target },
      { label: 'Урилга', href: '/admin/invitations', icon: Mail },
      { label: 'Каталог, ном', href: '/admin/catalogs', icon: BookOpen },
      { label: 'Эрх, багц', href: '/admin/subscriptions', icon: Ticket },
      { label: 'Багцын төрөл', href: '/admin/subscription-plans', icon: Archive },
      { label: 'Аналитик', href: '/admin/analytics', icon: BarChart2 },
      { label: 'Сайтын цэс (том цэс)', href: '/admin/mega-menu', icon: PanelTop },
      { label: 'Галерей', href: '/admin/gallery', icon: GalleryHorizontalEnd },
    ],
  },
  {
    // Сайтын дэлгүүр, үнэд нөлөөлөхгүй хуучин/тусгай хэрэгслүүд — төөрөгдөхгүйн тулд тусад нь
    section: 'Хуучин, тусгай тооцоолуур',
    items: [
      { label: 'Бараа (өгөгдлийн сан)', href: '/admin/products', icon: Package, hint: 'Каталогоос автоматаар шинэчлэгдэнэ' },
      { label: 'Ангилал (өгөгдлийн сан)', href: '/admin/categories', icon: LayoutGrid },
      { label: 'Үсэг, материал, машины үнэ', href: '/admin/pricing-catalog', icon: Calculator, hint: 'Хаяг реклам тооцоолуур' },
      { label: 'Дижитал үйлчилгээний үнэ', href: '/admin/product-pricing', icon: DollarSign },
      { label: 'Үнийн дүрэм', href: '/admin/pricing-rules', icon: Calculator },
      { label: 'Тооцоолуурын тохиргоо', href: '/admin/quote-config', icon: SlidersHorizontal },
    ],
  },
  {
    section: 'Тохиргоо',
    items: [
      { label: 'Ерөнхий тохиргоо', href: '/admin/settings', icon: Settings },
    ],
  },
]

/** Зөвхөн супер админд: систем, интеграц */
export const SUPERADMIN_NAV: AdminNavGroup[] = [
  {
    section: 'Систем',
    items: [
      { label: 'Системийн хяналт', href: '/admin/system', icon: Server },
      { label: 'Интеграц, webhook', href: '/admin/webhooks', icon: Link },
    ],
  },
]

/** Хамгийн урт таарсан холбоос идэвхтэй (ж: /admin/commission/payouts нь «Шимтгэл»-ийг идэвхжүүлэхгүй) */
export function activeHref(path: string, groups: AdminNavGroup[]): string | null {
  let best: string | null = null
  for (const g of groups) for (const it of g.items) {
    const hit = it.href === '/admin' ? path === '/admin' : path === it.href || path.startsWith(it.href + '/')
    if (hit && (!best || it.href.length > best.length)) best = it.href
  }
  return best
}

export { ExternalLink, LogOut, KeyRound }

/**
 * Борлуулалтын менежер (`manager`): админы самбарт зөвхөн захиалга хянах хэсгүүдэд орно.
 * Backend-д эдгээрийн API нь OpsGuard-тай (backend/src/auth/ops-roles.ts) — бусад хэсэг админ эрх шаардана.
 */
export const MANAGER_PATHS = ['/admin/orders', '/admin/inquiries']
export const isManagerPath = (path: string) => MANAGER_PATHS.some((p) => path === p || path.startsWith(`${p}/`))
export function navForRole(groups: AdminNavGroup[], role?: string): AdminNavGroup[] {
  if (role !== 'manager') return groups
  return groups.map((g) => ({ ...g, items: g.items.filter((i) => MANAGER_PATHS.includes(i.href)) })).filter((g) => g.items.length)
}
