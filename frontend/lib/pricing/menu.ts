/**
 * Сайтын цэс — НЭГ эх сурвалж: админы каталогийн `menu` (admin/mega-menu хуудаснаас засна).
 * Mega цэсний ангилал, дэд ангилал нь каталогийн ангилал, барааноос автоматаар гарна (admin/site-catalog).
 * Админ хадгалаагүй бол DEFAULT_MENU.
 */
import { catalog } from './index'

export type MenuLink = { label: string; href: string; hidden?: boolean }
/** mega: бүтээгдэхүүний том цэс; tools: «Загвар бүтээх» доош цэс (lib/design-tools) */
export type NavLink = MenuLink & { mega?: boolean; tools?: boolean }
export type SiteMenu = {
  /** Толгойн цэс (desktop). mega: true бол дээр нь хулганаа аваачихад бүтээгдэхүүний том цэс нээгдэнэ */
  nav: NavLink[]
  /** Гар утасны цэсэнд нэмэлтээр харагдах холбоос */
  extra: MenuLink[]
  /** Том цэсний доод мөрний баруун талын холбоос */
  links: MenuLink[]
  /** «Салбараар» мөр (Ресторан, кафе …) харуулах эсэх */
  useCases: boolean
  /** Нэг ангилалд үүнээс олон дэд ангилал байвал эхний 5-ыг харуулж «Бүгдийг үзэх» гэнэ */
  maxSubs: number
}

export const DEFAULT_MENU: SiteMenu = {
  nav: [
    { label: 'Нүүр хуудас', href: '/' },
    { label: 'Бүтээгдэхүүн', href: '/shop', mega: true },
    { label: 'Загвар бүтээх', href: '/design', tools: true },
    { label: 'Хүргэлт, төлбөр', href: '/delivery' },
    { label: 'Холбоо барих', href: '/contact' },
  ],
  extra: [
    { label: 'Үнэ тооцоолох', href: '/quote' },
    { label: 'Каталог, ном бүтээх', href: '/catalog-maker' },
    { label: 'Галерей', href: '/gallery' },
    { label: 'Байгууллагад', href: '/campaign/request' },
    { label: 'Блог', href: '/posts' },
  ],
  links: [
    { label: '✏️ Флаер, бланкаа өөрөө бэлдэх', href: '/zagvar' },
    { label: '📘 Каталог, үнийн санал (PDF)', href: '/catalog-download' },
    { label: 'Бүх бараа →', href: '/shop' },
  ],
  useCases: true,
  maxSubs: 10,
}

const str = (v: unknown, max = 80) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const okHref = (h: string) => /^\/[^\s]*$/.test(h) || /^https?:\/\/\S+$/.test(h)
function links<T extends MenuLink>(v: unknown, fallback: T[], extra?: (x: Record<string, unknown>) => Partial<T>): T[] {
  if (!Array.isArray(v)) return fallback
  return v
    .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
    .map((x) => ({ label: str(x.label), href: str(x.href, 300), ...(x.hidden === true ? { hidden: true } : {}), ...(extra ? extra(x) : {}) }) as T)
    .filter((x) => x.label && okHref(x.href))
}

/** Админы оруулсныг шалгаж жигдэлнэ (сервер дээр ижил дүрэм: backend site-catalog.service normalizeMenu) */
export function normalizeMenu(m: unknown): SiteMenu {
  if (!m || typeof m !== 'object') return DEFAULT_MENU
  const o = m as Record<string, unknown>
  const nav = links<NavLink>(o.nav, DEFAULT_MENU.nav, (x) => ({ ...(x.mega === true ? { mega: true } : {}), ...(x.tools === true ? { tools: true } : {}) }))
  const n = Number(o.maxSubs)
  return {
    nav: nav.length ? nav : DEFAULT_MENU.nav,
    extra: links(o.extra, DEFAULT_MENU.extra),
    links: links(o.links, DEFAULT_MENU.links),
    useCases: o.useCases !== false,
    maxSubs: Number.isFinite(n) && n >= 3 && n <= 40 ? Math.round(n) : DEFAULT_MENU.maxSubs,
  }
}

/** Одоо сайтад үйлчилж буй цэс */
export const siteMenu = (): SiteMenu => normalizeMenu((catalog as { menu?: unknown }).menu)
