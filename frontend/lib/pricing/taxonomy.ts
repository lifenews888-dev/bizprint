/**
 * Vistaprint маягийн каталогийн бүтэц — албан үнийн жагсаалтаас (catalog.json) автоматаар:
 *   Ангилал (12) → Дэд ангилал (catalog.types, 45) → Бараа (үнийн жагсаалтын family, ~100)
 * Нэг дэд ангилалд хэд хэдэн үндсэн family байвал тус бүр нь тусдаа бараа болно (өөрийн хуудас, үнэ, сонголттой).
 * Дагалдах хэрэгсэл (тугны суурь, стендний хөл) нь тухайн дэд ангиллын бараа бүрийн сонголтод орохоос гадна тусдаа бараа.
 * Мөн салбар, арга хэмжээгээр (ресторан, сургууль, сонгууль …) барааг бүлэглэнэ.
 */
import { catalog, familiesOfType, getItem, getType, typeFromPrice, typesOf, type ProductType } from './index'

export type CatalogProduct = ProductType & {
  /** Дэд ангилал (catalog.types-ийн slug, нэр) */
  sub: string
  subName: string
  /** Үнийн жагсаалтын family (дэд ангиллын бүх сонголт бол хоосон) */
  family: string
  /** Админы каталогт өөрийн бодит зурагтай бол Prinity-ийн байршуулсан зургийг нэмэхгүй (буруу ойлгогдох зургаас сэргийлнэ) */
  ownImg?: boolean
}

/** Дэд ангиллын бараа бүрийн сонголтод нэмэгдэх дагалдах хэрэгсэл */
const ACCESSORY = new Set(['Тугны суурь, иш', 'Стендний хөл'])
/** Хэвлэлгүй бараа материал (хөл, суурь, иш, бэхэлгээ) — төрөл бүр нэг бараа; дагалдах хэрэгслийг давхар гаргахгүй */
export const MATERIALS_CAT = 'Бараа материал'

const TR: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', ө: 'u',
  п: 'p', р: 'r', с: 's', т: 't', у: 'u', ү: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
}
export const translit = (s: string) =>
  s.toLowerCase().split('').map((ch) => TR[ch] ?? ch).join('').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

/** Олон дэд ангилалд давтагддаг ерөнхий family нэр («UV Хэвлэл», «Хавтан хэвлэл») — дэд ангиллын нэртэй хослуулна */
const familyTypes = new Map<string, Set<string>>()
const lc = (s: string) => (/^\p{Lu}\p{Ll}/u.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s)

function build(): CatalogProduct[] {
  familyTypes.clear()
  for (const t of catalog.types) for (const f of familiesOfType(t)) familyTypes.set(f.name, (familyTypes.get(f.name) ?? new Set()).add(t.slug))
  const out: CatalogProduct[] = []
  const used = new Set<string>()
  const slugOf = (base: string) => {
    let s = base
    for (let i = 2; used.has(s); i++) s = `${base}-${i}`
    used.add(s)
    return s
  }
  const accessories = new Map<string, { cat: string; codes: Set<string>; sub: ProductType }>()
  for (const t of catalog.types) used.add(t.slug)
  const materialCodes = new Set(typesOf(MATERIALS_CAT).flatMap((t) => t.codes))
  for (const cat of catalog.categories) {
    for (const t of typesOf(cat)) {
      if (cat === MATERIALS_CAT) {
        // Бараа материал: зүйл бүр (хөл, суурь, иш, тогтоогч…) дангаараа тусдаа бараа — төрөл нь дэд ангилал
        for (const code of t.codes) {
          const it = getItem(code)
          if (!it) continue
          const name = it.name || it.option || it.family
          out.push({
            ...t,
            sub: t.slug,
            subName: t.name,
            family: it.family,
            name,
            slug: slugOf(it.slug || translit(name)),
            img: it.img?.length ? it.img : t.img,
            ownImg: !!it.img?.length,
            codes: [code],
            about: it.about || t.about,
            addons: undefined,
          })
        }
        continue
      }
      const fams = familiesOfType(t)
      const acc = fams.filter((f) => ACCESSORY.has(f.name))
      // «Бараа материал»-д тусдаа бараа болсон бүлгийг (үнэмлэхний гэр, дарсны тавиур…) энд давхар гаргахгүй
      const main = fams.filter((f) => !ACCESSORY.has(f.name) && !f.items.every((i) => materialCodes.has(i.code)))
      for (const a of acc) {
        const e = accessories.get(a.name) ?? { cat, codes: new Set<string>(), sub: t }
        a.items.forEach((i) => e.codes.add(i.code))
        accessories.set(a.name, e)
      }
      const base = { sub: t.slug, subName: t.name }
      if (main.length <= 1 || t.books || t.external) {
        out.push({ ...t, ...base, family: '' })
        continue
      }
      const accCodes = acc.flatMap((a) => a.items.map((i) => i.code))
      for (const f of main) {
        const generic = (familyTypes.get(f.name)?.size ?? 0) > 1
        const name = generic ? `${t.name} (${lc(f.name)})` : f.name
        out.push({
          ...t,
          ...base,
          family: f.name,
          name,
          slug: slugOf(f.items[0]?.slug || `${t.slug}-${translit(f.name)}`),
          img: f.items[0]?.img?.length ? f.items[0].img : t.img,
          ownImg: !!f.items[0]?.img?.length,
          codes: [...f.items.map((i) => i.code), ...accCodes],
          about: f.items[0]?.about || t.about,
          addons: t.addons,
        })
      }
    }
  }
  for (const [name, a] of accessories) {
    if ([...a.codes].every((c) => materialCodes.has(c))) continue // «Бараа материал» ангилалд тусдаа бараа болсон
    out.push({ ...a.sub, sub: a.sub.slug, subName: a.sub.name, family: name, name, cat: a.cat, catSlug: catalog.categorySlugs[a.cat], slug: slugOf(translit(name)), codes: [...a.codes], about: catalog.items.find((i) => i.family === name)?.about || '' })
  }
  return out
}

let ALL: CatalogProduct[] = build()
/** Багцалсан catalog.json-ийн анхны нэрс — Prinity-д импортоор ирсэн өөрчлөгдөөгүй нэр админы шинэ нэршлийг дарахгүй */
const BASE_NAMES = new Set(ALL.map((p) => p.name))
const BASE_ABOUT = new Map(ALL.map((p) => [p.slug, (p.about || '').trim()]))
/** Харагдах бараа (Prinity дээр нуусныг хасна) — live binding, applyOverrides шинэчилнэ */
export let products: CatalogProduct[] = ALL
let bySlug = new Map(ALL.map((p) => [p.slug, p]))

/* ---------- Prinity дээр засварласан агуулга (нэр, тайлбар, зураг, харагдах эсэх) ---------- */
export type ProductOverride = { sku: string; name?: string | null; summary?: string | null; description?: string | null; active?: boolean; images?: string[] }
type Orig = { name: string; about: string; img: string[] }
const orig = new Map<string, Orig>()
let lastKey = ''

/** Админы каталог (applyCatalogPatch) өөрчлөгдсөний дараа барааг дахин бүтээнэ. Prinity-ийн засварыг дахин хэрэглэх хэрэгтэй. */
export function rebuildTaxonomy() {
  ALL = build()
  bySlug = new Map(ALL.map((p) => [p.slug, p]))
  products = ALL
  orig.clear()
  lastKey = '\u0000'
}
/**
 * Prinity-ийн /hooks/bizprint/products-оос ирсэн засварыг бараанд хэрэглэнэ (sku = барааны slug).
 * Сервер болон хөтөч хоёуланд нэг өгөгдлөөр дуудна — давтан дуудахад аюулгүй, хасагдсан засвар анхны утгаа сэргээнэ.
 */
export function applyOverrides(list: ProductOverride[] | null | undefined) {
  const key = JSON.stringify(list || [])
  if (key === lastKey) return
  lastKey = key
  const by = new Map((list || []).filter((o) => o && o.sku).map((o) => [o.sku, o]))
  const hidden = new Set<string>()
  for (const p of ALL) {
    if (!orig.has(p.slug)) orig.set(p.slug, { name: p.name, about: p.about || '', img: p.img })
    const o0 = orig.get(p.slug)!
    const o = by.get(p.slug)
    const on = (o?.name || '').trim()
    p.name = on && !(BASE_NAMES.has(on) && on !== o0.name) ? on : o0.name
    // импортын үед нэмэгдсэн « · Ангилал: …» дагаврыг хасна
    const oa = (o?.summary || o?.description || '').replace(/\s*·\s*Ангилал:[\s\S]*$/, '').trim()
    p.about = oa && !(oa === BASE_ABOUT.get(p.slug) && oa !== (o0.about || '').trim()) ? oa : o0.about || ''
    const oi = o?.images?.length ? JSON.stringify(o.images) : ''
    // Каталогийн (нэрийн дагуу зурсан) зураг эхэндээ; Prinity-д байршуулсан жинхэнэ зураг байвал араас нь нэмэгдэнэ
    const uploaded = (o?.images || []).filter((u) => !u.startsWith('/catalog-img/'))
    p.img = oi && uploaded.length && !p.ownImg ? [...o0.img, ...uploaded.filter((u) => !o0.img.includes(u))] : o0.img
    if (o && o.active === false) hidden.add(p.slug)
  }
  products = ALL.filter((p) => !hidden.has(p.slug))
}

/** Барааны хуудас: шинэ бараа эсвэл хуучин дэд ангиллын slug (бүх сонголттойгоор) */
export function findProduct(slug: string): CatalogProduct | undefined {
  const p = bySlug.get(slug)
  if (p) return p
  // Томьёогоор бодох болсон бүтээгдэхүүний хуучин сонголтын холбоос (brochure-broshur-a5-…) → тухайн бүтээгдэхүүн
  const pt = catalog.types.find((x) => x.print && slug.startsWith(`${x.slug}-`))
  if (pt) return bySlug.get(pt.slug) || { ...pt, sub: pt.slug, subName: pt.name, family: '' }
  const t = getType(slug)
  return t ? { ...t, sub: t.slug, subName: t.name, family: '' } : undefined
}
export const productsOfCat = (cat: string) => products.filter((p) => p.cat === cat)
export const productsOfSub = (sub: string) => products.filter((p) => p.sub === sub)
/** Ангиллын дэд ангиллууд (бараатай нь) */
export const subsOfCat = (cat: string) =>
  typesOf(cat).map((t) => ({ slug: t.slug, name: t.name, img: t.img[0], products: productsOfSub(t.slug) })).filter((s) => s.products.length)
export const fromPrice = (p: ProductType) => typeFromPrice(p)

/* ---------- Салбар, арга хэмжээгээр (Vistaprint-ийн «Shop by industry / occasion») ---------- */

export type UseCase = { slug: string; name: string; kind: 'industry' | 'occasion'; about: string; subs: string[] }
export const USE_CASES: UseCase[] = [
  { slug: 'restaurant', name: 'Ресторан, кафе', kind: 'industry', about: 'Меню, хаяг, ширээний бүтээлэг, ажилчдын цамц, хоолны уут — нэг дороос.', subs: ['menu', 'bizcard', 'lightbox', 'letters', 'window', 'sticker', 'tablecloth', 'tshirt', 'cap', 'paperbag', 'mug', 'banner', 'table-tent', 'placemat', 'fridge-magnet', 'die-cut-stickers'] },
  { slug: 'shop', name: 'Дэлгүүр, худалдаа', kind: 'industry', about: 'Гэрэлтдэг хаяг, цонхны хуулга, үнийн самбар, сурталчилгааны баннер.', subs: ['lightbox', 'letters', 'window', 'sticker', 'banner', 'xstand', 'pvcboard', 'paperbag', 'bizcard', 'brochure', 'featherflag', 'cutout', 'postcard', 'rack-card', 'die-cut-stickers', 'ticket', 'car-magnet'] },
  { slug: 'office', name: 'Оффис, байгууллага', kind: 'industry', about: 'Нэрийн хуудас, албан бланк, хавтас, хаалганы хаяг, байгууллагын туг.', subs: ['bizcard', 'letterhead', 'folder', 'calendar', 'flagindoor', 'tableflag', 'doorsign', 'idcard', 'acrylic', 'letters', 'lightbox', 'notebook', 'pen', 'notepad', 'planner'] },
  { slug: 'school', name: 'Сургууль, цэцэрлэг', kind: 'industry', about: 'Сургуулийн туг, медаль, үнэмлэх, тэмдэг, дэвтэр, хамтлагийн цамц.', subs: ['flagindoor', 'flagoutdoor', 'medal', 'badge', 'idcard', 'notebook', 'pen', 'tshirt', 'banner', 'backdrop', 'book', 'calendar', 'school-notebook', 'workbook', 'textbook'] },
  { slug: 'construction', name: 'Барилга, үйлдвэр', kind: 'industry', about: 'Төслийн самбар, ХАБЭА самбар, гадна туг, хашааны баннер, малгайн лого.', subs: ['banner', 'pvcboard', 'metal', 'flagoutdoor', 'sticker', 'doorsign', 'cap', 'tshirt', 'idcard'] },
  { slug: 'election', name: 'Сонгууль, кампанит ажил', kind: 'occasion', about: 'Туг, баннер, тараах хуудас, постер, цамц, малгай, энгэрийн тэмдэг.', subs: ['flagoutdoor', 'featherflag', 'banner', 'xstand', 'brochure', 'poster', 'tshirt', 'cap', 'badge', 'sticker', 'backdrop', 'pen', 'cutout', 'bighead', 'door-hanger', 'car-magnet', 'die-cut-stickers'] },
  { slug: 'event', name: 'Хурал, үзэсгэлэн, арга хэмжээ', kind: 'occasion', about: 'Фон, стенд, мандат, ширээний туг, бэлгийн багц.', subs: ['backdrop', 'xstand', 'banner', 'idcard', 'featherflag', 'tableflag', 'tablecloth', 'notebook', 'pen', 'paperbag', 'vipset', 'folder', 'invitation', 'cutout', 'bighead', 'ticket', 'table-tent'] },
  { slug: 'anniversary', name: 'Ой, баяр, шагнал', kind: 'occasion', about: 'Медаль, тууз, канвас зураг, альбум, дурсгалын аяга, тэмдэг.', subs: ['medal', 'badge', 'canvas', 'album', 'photo', 'mug', 'backdrop', 'vipset', 'book', 'wallflag', 'invitation', 'greeting-card', 'cutout'] },
  { slug: 'gifts', name: 'Бэлэг, дурсгал', kind: 'occasion', about: 'Лого хэвлэлттэй аяга, термос, үзэг, дэвтэр, цүнх, технологийн бэлэг.', subs: ['mug', 'thermos', 'tech', 'vipset', 'pen', 'notebook', 'keychain', 'tote', 'canvas', 'paperbag', 'greeting-card', 'planner', 'fridge-magnet', 'postcard'] },
]
export const useCase = (slug: string) => USE_CASES.find((u) => u.slug === slug)
export const productsOfUseCase = (u: UseCase) => u.subs.flatMap((s) => productsOfSub(s))
