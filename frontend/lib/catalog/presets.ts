/**
 * Каталог үүсгэгчийн 30 бэлэн загвар (preset).
 * Хэвлэлийн газрын бодит эх бэлтгэлүүдээс (бүтээгдэхүүний каталог, улс төр/форумын сэтгүүл,
 * түүхэн ном, үл хөдлөхийн брошур, хүүхдийн ном) санаа авсан өнгө · фонт · нүүр · бүтцийн хослолууд.
 * Нэг товчоор хэрэглэгчийн каталогт тохиргоо, өнгийг нь хэрэглэнэ — бараа, брэндийн мэдээлэл хэвээр.
 */
import type { CatalogCover, CatalogData, CatalogFont, CatalogSettings, CatalogTemplate } from './types'

export type PresetCategory = 'product' | 'price' | 'magazine' | 'brochure' | 'history' | 'food' | 'kids'

export const PRESET_CATEGORY: Record<PresetCategory, string> = {
  product: 'Бүтээгдэхүүний каталог',
  price: 'Үнийн жагсаалт',
  magazine: 'Сэтгүүл',
  brochure: 'Брошур, танилцуулга',
  history: 'Түүх, ойн ном',
  food: 'Хоол, меню',
  kids: 'Хүүхэд, боловсрол',
}

export interface CatalogPreset {
  id: string
  name: string
  category: PresetCategory
  hint: string
  template: CatalogTemplate
  cover: CatalogCover
  font: CatalogFont
  primary: string
  secondary: string
  size?: 'A4' | 'A5'
  openers?: boolean
  show_prices?: boolean
  image_ratio?: CatalogSettings['image_ratio']
  image_fit?: CatalogSettings['image_fit']
}

const P = (id: string, name: string, category: PresetCategory, hint: string, template: CatalogTemplate, cover: CatalogCover, font: CatalogFont, primary: string, secondary: string, extra: Partial<CatalogPreset> = {}): CatalogPreset =>
  ({ id, name, category, hint, template, cover, font, primary, secondary, ...extra })

export const CATALOG_PRESETS: CatalogPreset[] = [
  // ── Бүтээгдэхүүний каталог
  P('bizprint-gradient', 'Хэвлэлийн каталог', 'product', 'Цагаан дэвсгэр, брэнд тууз, үнийн карт — хэвлэлийн үйлчилгээ', 'classic', 'stripes', 'montserrat', '#1d4ed8', '#e11d48'),
  P('tech-dark', 'Технологи', 'product', 'Хар хөх, бүтэн зураг — электрон бараа', 'modern', 'full', 'rubik', '#2563eb', '#0f172a', { openers: true }),
  P('furniture-oak', 'Тавилга', 'product', 'Модон өнгө, жаазтай нүүр, том зураг', 'modern', 'frame', 'lora', '#92400e', '#292524', { image_fit: 'cover', image_ratio: '4:3' }),
  P('fashion-side', 'Хувцас, моод', 'product', 'Босоо гарчиг, том зураг, 3:4 зураг', 'modern', 'side', 'oswald', '#111827', '#be185d', { image_ratio: '3:4', image_fit: 'cover', openers: true }),
  P('cosmetics-blush', 'Гоо сайхан', 'product', 'Ягаан, зөөлөн — гоо сайхны бүтээгдэхүүн', 'classic', 'frame', 'lora', '#db2777', '#831843', { image_ratio: '1:1' }),
  P('industrial', 'Үйлдвэр, тоног төхөөрөмж', 'product', 'Шар хар, зоримог гарчиг', 'classic', 'bold', 'oswald', '#ca8a04', '#18181b'),
  P('building', 'Барилгын материал', 'product', 'Улбар шар, сэтгүүлийн толгой', 'classic', 'masthead', 'oswald', '#ea580c', '#1f2937', { openers: true }),
  P('organic', 'Органик хүнс', 'product', 'Ногоон, хуваасан нүүр', 'classic', 'split', 'comfortaa', '#15803d', '#14532d'),
  P('gift-merch', 'Бэлэг, промо бараа', 'product', 'Улаан ягаан, коллаж нүүр', 'classic', 'mosaic', 'rubik', '#dc2626', '#7c3aed'),
  // ── Үнийн жагсаалт
  P('price-classic', 'Үнийн жагсаалт', 'price', 'Цэвэр жагсаалт, хөх', 'list', 'split', 'montserrat', '#1e40af', '#1e3a8a', { size: 'A4' }),
  P('wholesale', 'Бөөний үнэ', 'price', 'Олон нэр төрөл, ногоон тууз', 'list', 'stripes', 'rubik', '#047857', '#0f172a'),
  P('pharmacy', 'Эм, эмнэлгийн хэрэгсэл', 'price', 'Цэнхэр, цэвэрхэн жагсаалт', 'list', 'frame', 'montserrat', '#0891b2', '#164e63'),
  P('auto-parts', 'Авто сэлбэг', 'price', 'Хар улаан, зоримог', 'list', 'bold', 'oswald', '#b91c1c', '#111827'),
  // ── Сэтгүүл
  P('politics-red', 'Улс төрийн сэтгүүл', 'magazine', 'Улаан толгой, том хөрөг зураг', 'modern', 'masthead', 'oswald', '#c8102e', '#111827', { openers: true, show_prices: false }),
  P('forum-black', 'Форум, чуулган', 'magazine', 'Хар улаан, бүтэн зураг, ишлэл', 'modern', 'full', 'oswald', '#dc2626', '#0a0a0a', { openers: true, show_prices: false }),
  P('business-navy', 'Бизнес сэтгүүл', 'magazine', 'Хар хөх, сонгодог сериф', 'modern', 'masthead', 'lora', '#1e3a8a', '#0f172a', { openers: true, show_prices: false }),
  P('lifestyle', 'Амьдралын хэв маяг', 'magazine', 'Улбар шар, бүтэн зураг', 'modern', 'full', 'lora', '#f97316', '#1c1917', { openers: true, show_prices: false, image_fit: 'cover' }),
  P('a5-booklet', 'Жижиг сэтгүүл A5', 'magazine', 'A5 товхимол, ягаан хөх', 'modern', 'masthead', 'rubik', '#7c3aed', '#1e1b4b', { size: 'A5', show_prices: false }),
  // ── Брошур, танилцуулга
  P('realestate-green', 'Үл хөдлөх хөрөнгө', 'brochure', 'Ногоон, коллаж, дугаарласан блок', 'modern', 'mosaic', 'montserrat', '#16a34a', '#14532d', { show_prices: false, image_fit: 'cover', image_ratio: '4:3' }),
  P('company-profile', 'Компанийн танилцуулга', 'brochure', 'Хөх, брэнд тууз — компанийн профайл', 'modern', 'stripes', 'montserrat', '#0369a1', '#0c4a6e', { show_prices: false, openers: true }),
  P('hotel-travel', 'Зочид буудал, аялал', 'brochure', 'Далайн ногоон, бүтэн зураг', 'modern', 'full', 'lora', '#0d9488', '#134e4a', { show_prices: false, image_fit: 'cover' }),
  P('services', 'Үйлчилгээний танилцуулга', 'brochure', 'Нил ягаан, зоримог нүүр', 'classic', 'bold', 'rubik', '#6d28d9', '#1e1b4b'),
  P('ngo-report', 'Байгууллагын тайлан', 'brochure', 'Хөх ногоон, түүхэн номын нүүр', 'modern', 'chronicle', 'montserrat', '#0e7490', '#164e63', { show_prices: false }),
  // ── Түүх, ойн ном
  P('history-blue', 'Түүхэн ном', 'history', 'Цагаан нүүр, хөх гарчиг, налуу тууз', 'modern', 'chronicle', 'lora', '#1d4ed8', '#1e3a8a', { show_prices: false, openers: true }),
  P('anniversary-gold', 'Ойн номын нүүр', 'history', 'Алтлаг хүрэн, жаазтай', 'modern', 'frame', 'lora', '#a16207', '#422006', { show_prices: false }),
  P('mongol-heritage', 'Монгол уламжлал', 'history', 'Улаан хөх, түүхэн ном', 'modern', 'chronicle', 'oswald', '#b91c1c', '#1e3a8a', { show_prices: false }),
  // ── Хоол, меню
  P('restaurant', 'Ресторан меню', 'food', 'Бараан дэвсгэр, тансаг', 'list', 'full', 'lora', '#b45309', '#1c1917'),
  P('cafe', 'Кофе шоп', 'food', 'Хүрэн, дугуй фонт', 'classic', 'split', 'comfortaa', '#78350f', '#451a03', { image_ratio: '1:1' }),
  // ── Хүүхэд, боловсрол
  P('kids-book', 'Хүүхдийн ном, тоглоом', 'kids', 'Тод өнгө, дугуй фонт', 'classic', 'bold', 'comfortaa', '#0ea5e9', '#f59e0b', { image_ratio: '1:1' }),
  P('school', 'Сургалт, сургууль', 'kids', 'Ногоон хөх, коллаж', 'modern', 'mosaic', 'rubik', '#059669', '#1d4ed8', { show_prices: false }),
]

/** Preset-ийг каталогт хэрэглэнэ: зөвхөн өнгө ба дизайны тохиргоо (бараа, текст хэвээр) */
export function applyPreset(data: CatalogData, p: CatalogPreset): CatalogData {
  const s: Partial<CatalogSettings> = { template: p.template, cover: p.cover, font: p.font }
  if (p.size) s.size = p.size
  if (p.openers !== undefined) s.openers = p.openers
  if (p.show_prices !== undefined) s.show_prices = p.show_prices
  if (p.image_ratio) s.image_ratio = p.image_ratio
  if (p.image_fit) s.image_fit = p.image_fit
  return { ...data, brand: { ...data.brand, primary: p.primary, secondary: p.secondary }, settings: { ...data.settings, ...s } }
}

export const presetById = (id: string | null | undefined) => CATALOG_PRESETS.find((p) => p.id === id)
