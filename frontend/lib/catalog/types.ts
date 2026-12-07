/** Каталог үүсгэгч — өгөгдлийн төрөл (backend/src/catalogs/catalogs.service.ts-тэй ижил) */
export type CatalogTemplate = 'classic' | 'modern' | 'list'
export type CatalogSize = 'A4' | 'A5'
export type CatalogCover = 'split' | 'full' | 'frame' | 'bold' | 'side'
export type CatalogFont = 'montserrat' | 'lora' | 'oswald' | 'comfortaa' | 'rubik'

export interface CatalogBrand {
  name: string
  tagline: string
  about: string
  logo: string
  cover: string
  primary: string
  secondary: string
  phone: string
  email: string
  website: string
  address: string
  facebook: string
}

export interface CatalogProduct {
  id: string
  sku: string
  name: string
  price: number | null
  old_price: number | null
  unit: string
  category: string
  description: string
  image: string
  /** Нэмэлт зургууд (хувилбар, өөр өнцөг) — вэб каталогт цомог */
  images?: string[]
  /** Шошго */
  badge?: CatalogBadge
}

export type CatalogBadge = '' | 'new' | 'hit' | 'sale' | 'limited'
export const BADGE_LABEL: Record<Exclude<CatalogBadge, ''>, string> = { new: 'ШИНЭ', hit: 'ЭРЭЛТТЭЙ', sale: 'ХЯМДРАЛ', limited: 'ЦӨӨН ҮЛДСЭН' }

export interface CatalogSettings {
  template: CatalogTemplate
  /** Нүүрний загвар */
  cover: CatalogCover
  size: CatalogSize
  show_prices: boolean
  currency: string
  footer: string
  /** Нийтийн каталог дээр сагс, захиалга/үнийн санал авах */
  ordering: boolean
  /** Google Sheet-ийн холбоос */
  sheet_url: string
  /** Олон газраас (оролцогчдоос) бүрдэх каталог */
  multi: boolean
  /** Загвар батлагдсан — оролцогчдод холбоос өгнө, загвар түгжигдэнэ */
  design_approved: boolean
  /** Оролцогч илгээхдээ бараа бүрт зураг заавал */
  require_images: boolean
  /** Хэсгийн (оролцогчийн) танилцуулга */
  sections: CatalogSection[]
  /** Зургийн стандарт харьцаа: auto — загварын анхдагч */
  image_ratio: 'auto' | '1:1' | '3:4' | '4:3'
  /** contain — бүтэн харуулна (тайрахгүй), cover — хүрээг дүүргэнэ (ирмэг тайрагдана) */
  image_fit: 'contain' | 'cover'
  /** Гарчгийн фонт (үндсэн текст Montserrat хэвээр) */
  font: CatalogFont
  /** Ангилал бүрийн өмнө том зурагтай нээлтийн хуудас */
  openers: boolean
}

export interface CatalogSection { title: string; name: string; about: string; phone: string; address: string; logo: string }
export interface ContributorProfile { name: string; about: string; phone: string; address: string; logo: string }
export interface CatalogContributor {
  id: string; token: string; name: string; contact: string
  status: 'invited' | 'submitted' | 'approved' | 'returned'
  review_note: string; sort: number; submitted_at: string | null; updated_at: string
  products_count: number; data: { profile?: ContributorProfile; products?: CatalogProduct[] }
}

export interface CatalogData {
  title: string
  brand: CatalogBrand
  products: CatalogProduct[]
  settings: CatalogSettings
}

export interface CatalogRecord extends CatalogData {
  id: string
  slug: string
  status: 'draft' | 'published'
  views: number
  products_count?: number
  updated_at?: string
  created_at?: string
}

export const EMPTY_BRAND: CatalogBrand = {
  name: '', tagline: '', about: '', logo: '', cover: '',
  primary: '#d9531f', secondary: '#1f2937',
  phone: '', email: '', website: '', address: '', facebook: '',
}

export const DEFAULT_SETTINGS: CatalogSettings = {
  template: 'classic', cover: 'split', size: 'A4', show_prices: true, currency: '₮', footer: '', ordering: true, sheet_url: '', multi: false, design_approved: false, require_images: true, sections: [], image_ratio: 'auto', image_fit: 'contain', font: 'montserrat', openers: false,
}

export const COVER_LABEL: Record<CatalogCover, string> = {
  split: 'Хуваасан', full: 'Бүтэн зураг', frame: 'Жаазтай', bold: 'Зоримог', side: 'Босоо гарчиг',
}

export const FONT_LABEL: Record<CatalogFont, { name: string; hint: string }> = {
  montserrat: { name: 'Montserrat', hint: 'Цэвэр, орчин үеийн' },
  lora: { name: 'Lora', hint: 'Сериф — тансаг, уламжлалт' },
  oswald: { name: 'Oswald', hint: 'Нарийн, зоримог — барилга, спорт' },
  comfortaa: { name: 'Comfortaa', hint: 'Дугуй — хүнс, хүүхэд' },
  rubik: { name: 'Rubik', hint: 'Найрсаг, бүдүүн' },
}

export const TEMPLATE_LABEL: Record<CatalogTemplate, { name: string; hint: string }> = {
  classic: { name: 'Сонгодог', hint: 'Нэг хуудсанд олон бүтээгдэхүүн, тор хэлбэр' },
  modern: { name: 'Орчин үеийн', hint: 'Том зураг, цөөн бүтээгдэхүүн — тансаг харагдана' },
  list: { name: 'Жагсаалт', hint: 'Олон нэр төрөлтэй, үнийн жагсаалт маягийн' },
}

/** Хоосон/дутуу утгыг бүрэн бүтэц болгоно */
export function normalizeCatalog(c: Partial<CatalogData> | null | undefined): CatalogData {
  const b = (c?.brand || {}) as Partial<CatalogBrand>
  const s = (c?.settings || {}) as Partial<CatalogSettings>
  return {
    title: c?.title || '',
    brand: { ...EMPTY_BRAND, ...Object.fromEntries(Object.entries(b).filter(([, v]) => v != null)) } as CatalogBrand,
    products: Array.isArray(c?.products) ? c!.products.map((p, i) => ({
      id: p.id || `p${i + 1}`, sku: p.sku || '', name: p.name || '', price: p.price ?? null, old_price: p.old_price ?? null,
      unit: p.unit || '', category: p.category || '', description: p.description || '', image: p.image || '',
      images: Array.isArray(p.images) ? p.images.filter(Boolean) : [], badge: p.badge || '',
    })) : [],
    settings: { ...DEFAULT_SETTINGS, ...Object.fromEntries(Object.entries(s).filter(([, v]) => v != null)) } as CatalogSettings,
  }
}

export interface CatalogInquiryItem { id: string; sku: string; name: string; qty: number; price: number | null; unit: string }
export interface CatalogInquiry {
  id: string; catalog_id: string; catalog_title: string; catalog_slug: string
  kind: 'order' | 'quote'; name: string; phone: string; email: string; note: string
  items: CatalogInquiryItem[]; total: number | string | null
  status: 'new' | 'contacted' | 'done' | 'cancelled'; created_at: string
}
