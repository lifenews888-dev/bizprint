/**
 * Барааны шошго: Шинэ, Хямдралтай, Эрэлттэй. Админ «Каталог, үнэ» хэсэгт төрөл бүрт сонгоно (type.tags).
 * Сонгоогүй бол анхдагч: 2026-12-д нэмсэн бараа = Шинэ, хамгийн их захиалгатай бараа = Эрэлттэй.
 * «Хямдралтай»-г зөвхөн бодит урамшуулалтай үед админ тэмдэглэнэ (хуурамч хямдрал харуулахгүй).
 */
import type { ProductType } from './index'

export type Tag = 'new' | 'sale' | 'hot'
export const TAGS: Array<[Tag, string, string]> = [
  ['new', 'Шинэ', '#F59E0B'],
  ['sale', 'Хямдралтай', '#2563EB'],
  ['hot', 'Эрэлттэй', '#DC2626'],
]
const NEW = ['invitation', 'greeting-card', 'notepad', 'planner', 'workbook', 'textbook', 'school-notebook', 'postcard', 'rack-card', 'door-hanger', 'table-tent', 'ticket', 'placemat', 'die-cut-stickers', 'fridge-magnet', 'car-magnet', 'cutout', 'bighead', 'album']
const HOT = ['bizcard', 'banner', 'flagoutdoor', 'brochure', 'sticker', 'pen', 'lflag', 'letters', 'flyer', 'xstand', 'photo']
export const DEFAULT_TAGS: Record<string, Tag[]> = {}
for (const s of NEW) DEFAULT_TAGS[s] = ['new']
for (const s of HOT) DEFAULT_TAGS[s] = [...(DEFAULT_TAGS[s] || []), 'hot']

const isTag = (x: unknown): x is Tag => x === 'new' || x === 'sale' || x === 'hot'
/** Төрлийн шошго (type.tags байвал түүгээр, эс бөгөөс анхдагч) */
export function tagsOf(t: Pick<ProductType, 'slug'> & { tags?: unknown }, typeSlug = t.slug): Tag[] {
  return Array.isArray(t.tags) ? t.tags.filter(isTag) : DEFAULT_TAGS[typeSlug] || []
}
