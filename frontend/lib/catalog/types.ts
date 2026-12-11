/** Каталог үүсгэгч — өгөгдлийн төрөл (backend/src/catalogs/catalogs.service.ts-тэй ижил) */
export type CatalogTemplate = 'classic' | 'modern' | 'list' | 'regions' | 'book'
/** Хамтын бүтээлийн төрөл */
export type BookType = 'catalog' | 'anniversary' | 'genealogy' | 'anthology'
export type BookStyle = 'classic' | 'modern' | 'heritage'
/** Номын хэвлэлийн хэмжээ (мм) — Монголын хэвлэх үйлдвэрүүдэд түгээмэл форматууд */
export const BOOK_SIZES = {
  a4: { w: 210, h: 297, label: 'A4', group: 'Том', hint: 'Ой, байгууллагын ном, сэтгүүл' },
  '220x290': { w: 220, h: 290, label: '220×290', group: 'Том', hint: 'Сэтгүүл, тайлан (60×90/8)' },
  b5: { w: 176, h: 250, label: 'B5', group: 'Стандарт ном', hint: 'Ном, гарын авлага' },
  '170x240': { w: 170, h: 240, label: '170×240', group: 'Стандарт ном', hint: 'Монголд хамгийн түгээмэл ном (70×100/16)' },
  '165x235': { w: 165, h: 235, label: '165×235', group: 'Стандарт ном', hint: 'Намтар, дурсамжийн ном' },
  a5: { w: 148, h: 210, label: 'A5', group: 'Жижиг', hint: 'Яруу найраг, гарын ном' },
  '130x200': { w: 130, h: 200, label: '130×200', group: 'Жижиг', hint: 'Уран зохиол (84×108/32)' },
  '115x170': { w: 115, h: 170, label: '115×170', group: 'Жижиг', hint: 'Халаасны ном' },
  sq210: { w: 210, h: 210, label: '210×210', group: 'Фото ном, альбом', hint: 'Дөрвөлжин фото ном' },
  sq240: { w: 240, h: 240, label: '240×240', group: 'Фото ном, альбом', hint: 'Том дөрвөлжин альбом' },
  sq300: { w: 300, h: 300, label: '300×300', group: 'Фото ном, альбом', hint: 'Ойн бэлгийн альбом' },
  a4l: { w: 297, h: 210, label: 'A4 хэвтээ', group: 'Фото ном, альбом', hint: 'Хэвтээ альбом, ангийн зураг' },
  '240x170': { w: 240, h: 170, label: '240×170', group: 'Фото ном, альбом', hint: 'Жижиг хэвтээ альбом' },
  custom: { w: 0, h: 0, label: 'Өөрийн хэмжээ', group: 'Бусад', hint: '90–420 мм' },
} as const
export type BookSize = keyof typeof BOOK_SIZES
export type CatalogSize = 'A4' | 'A5'
export type CatalogCover = 'split' | 'full' | 'frame' | 'bold' | 'side' | 'masthead' | 'stripes' | 'chronicle' | 'mosaic'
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
  /** Бараа, үйлчилгээ; номд — нийтлэл/дурсамж (article) эсвэл хүний намтар (person) */
  kind?: 'product' | 'service' | 'article' | 'person' | 'album'
  /** Номын бичвэр (нийтлэл, намтар, дурсамж) */
  body?: string
  /** Зураг бүрийн тайлбар — [image, ...images]-тэй ижил дараалал */
  captions?: string[]
  /** Зураг бүрийн мета (px, огноо, GPS, хуучин зураг, давхар илрүүлэх hash) — ижил дараалал */
  photo_meta?: { w: number; h: number; date?: string; lat?: number; lng?: number; old?: boolean; hash?: string; ai?: { kind: string; people: number; era: string; text: string }; people?: string[] }[]
  /** Салбарын код (settings.groups) */
  group?: string
  /** Стандарт маягтын нэмэлт мэдээлэл */
  attrs?: Partial<Record<AttrKey, string>>
}

/** Стандарт дэлгэрэнгүй маягтын талбарууд (backend ATTR_KEYS-тэй ижил; maker, region, phone — нэгтгэхэд автоматаар) */
export const ATTR_FIELDS = [
  { k: 'material', label: 'Материал / түүхий эд', ph: 'ж: үхрийн жинхэнэ арьс' },
  { k: 'size', label: 'Хэмжээ, жин, эзэлхүүн', ph: 'ж: 30×20×8 см, 450 г' },
  { k: 'color', label: 'Өнгө, загварын сонголт', ph: 'ж: хар, бор; 3 загвар' },
  { k: 'packaging', label: 'Савлагаа, нэг хайрцаг дахь тоо', ph: 'ж: цаасан хайрцаг, 12 ш' },
  { k: 'ingredients', label: 'Орц найрлага (хүнс бол)', ph: '' },
  { k: 'shelf_life', label: 'Хадгалах хугацаа, нөхцөл (хүнс)', ph: 'ж: 6 сар, +4°C' },
  { k: 'allergens', label: 'Харшил үүсгэгч (хүнс)', ph: '' },
  { k: 'wholesale', label: 'Бөөний үнэ', ph: 'ж: 45,000₮ (10-аас дээш)' },
  { k: 'moq', label: 'Хамгийн бага захиалга', ph: 'ж: 5 ш' },
  { k: 'capacity', label: 'Сарын үйлдвэрлэх хүчин чадал', ph: 'ж: 200 ш' },
  { k: 'lead_time', label: 'Нийлүүлэх хугацаа', ph: 'ж: 7 хоног' },
  { k: 'certs', label: 'Гэрчилгээ, шагнал', ph: 'MNS стандарт, тохирлын гэрчилгээ, эрүүл ахуйн дүгнэлт…' },
] as const
/** Үйлчилгээний стандарт талбарууд — юу багтах, хугацаа, үнийн нөхцөл, хаана, хэзээ, туршлага, захиалах арга */
export const SERVICE_FIELDS = [
  { k: 'includes', label: 'Үйлчилгээнд багтах зүйл', ph: 'ж: хэмжээ авах, оёх, индүүдэх; материал багтсан/багтаагүй' },
  { k: 'price_model', label: 'Үнийн нөхцөл', ph: 'ж: удаагаар / цагаар / м²-ээр / -аас эхэлнэ / тохиролцоно' },
  { k: 'duration', label: 'Гүйцэтгэх хугацаа', ph: 'ж: 1–3 хоног, 2 цаг' },
  { k: 'service_area', label: 'Үйлчлэх бүс', ph: 'ж: Баянгол дүүрэг, гэрт очиж үйлчилнэ' },
  { k: 'schedule', label: 'Ажлын цаг', ph: 'ж: Да–Ба 09–18, Бя 10–15' },
  { k: 'experience', label: 'Туршлага, гүйцэтгэсэн ажил', ph: 'ж: 8 жил, 300 гаруй захиалга, байгууллагын гэрээт' },
  { k: 'booking', label: 'Захиалах арга', ph: 'ж: утсаар, Facebook-ээр урьдчилан цаг авна' },
  { k: 'payment', label: 'Төлбөрийн хэлбэр', ph: 'ж: бэлэн, QPay, данс; урьдчилгаа 30%' },
] as const
export type AttrKey = (typeof ATTR_FIELDS)[number]['k'] | (typeof SERVICE_FIELDS)[number]['k'] | 'maker' | 'region' | 'phone' | 'sector'
  | 'author' | 'year' | 'class_of' | 'position' | 'born' | 'died' | 'birthplace' | 'father' | 'mother' | 'spouse' | 'occupation' | 'gen'

/** kind — номын бүлэгт ямар төрлийн хэсэг орох: нийтлэл/дурсамж, хүний намтар, фото цомог */
export interface CatalogGroup { code: string; name: string; about?: string; zone?: string; kind?: 'article' | 'person' | 'album' }

/** Салбарын жишиг ангилал (11) */
export const HHUEG_GROUPS: CatalogGroup[] = [
  'Арьс ширний үйлдвэрлэл', 'Оёмол бүтээгдэхүүн, хувцас', 'Хүнс, ногооны үйлдвэрлэл', 'Хүнс, хөдөө аж ахуй', 'Сүү, сүүн бүтээгдэхүүн',
  'Ноос, ноолуурын боловсруулалт', 'Мал аж ахуйн дайвар бүтээгдэхүүн', 'Модон эдлэл', 'Үйлчилгээ', 'Автомашины дагалдах хэрэгсэл', 'Соёлын бүтээлч үйлдвэрлэл',
].map((name, i) => ({ code: String(i + 1).padStart(2, '0'), name }))

/** 21 аймаг, 9 дүүрэг — код, бүс (бүс дотроо цагаан толгойн дарааллаар) */
export const HHUEG_REGIONS: CatalogGroup[] = ([
  ['Улаанбаатар хот', ['Багануур', 'Багахангай', 'Баянгол', 'Баянзүрх', 'Налайх', 'Сонгинохайрхан', 'Сүхбаатар дүүрэг', 'Хан-Уул', 'Чингэлтэй']],
  ['Төвийн бүс', ['Говьсүмбэр', 'Дархан-Уул', 'Дорноговь', 'Дундговь', 'Өмнөговь', 'Сэлэнгэ', 'Төв']],
  ['Хангайн бүс', ['Архангай', 'Баянхонгор', 'Булган', 'Орхон', 'Өвөрхангай', 'Хөвсгөл']],
  ['Зүүн бүс', ['Дорнод', 'Сүхбаатар', 'Хэнтий']],
  ['Баруун бүс', ['Баян-Өлгий', 'Говь-Алтай', 'Завхан', 'Увс', 'Ховд']],
] as const).flatMap(([zone, names]) => names.map((name) => ({ name, zone }))).map((g, i) => ({ ...g, code: String(i + 1).padStart(2, '0') }))

/** Оролцогчийн аймаг/дүүрэг → бүлгийн код (backend contribGroup-тэй ижил) */
export function contribGroup(name: string, region: string | undefined, groups: CatalogGroup[]): string {
  const reg = String(region || '').trim().toLowerCase()
  const hit = groups.find((g) => g.name.toLowerCase() === reg)
  if (hit) return hit.code
  const norm = (x: string) => x.toLowerCase().replace(/дүүрг\S*/g, 'дүүрэг').replace(/аймг\S*/g, 'аймаг')
  const nm = norm(name || '')
  return [...groups].sort((a, b) => b.name.length - a.name.length).find((g) => nm.includes(norm(g.name)))?.code || ''
}

/** 21 аймаг, нийслэлийн 9 дүүрэг */
export const REGIONS = [
  'Архангай', 'Баян-Өлгий', 'Баянхонгор', 'Булган', 'Говь-Алтай', 'Говьсүмбэр', 'Дархан-Уул', 'Дорноговь', 'Дорнод', 'Дундговь', 'Завхан',
  'Орхон', 'Өвөрхангай', 'Өмнөговь', 'Сүхбаатар', 'Сэлэнгэ', 'Төв', 'Увс', 'Ховд', 'Хөвсгөл', 'Хэнтий',
  'Багануур', 'Багахангай', 'Баянгол', 'Баянзүрх', 'Налайх', 'Сонгинохайрхан', 'Сүхбаатар дүүрэг', 'Хан-Уул', 'Чингэлтэй',
]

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
  /** Стандарт дэлгэрэнгүй маягт (материал, хэмжээ, бөөний үнэ, гэрчилгээ, баталгаажуулалт) */
  detailed: boolean
  /** Салбарууд — бараа салбараар бүлэглэгдэж 01-001 код авна */
  groups: CatalogGroup[]
  /** product — бараа бүр бүлгээ (салбар) сонгоно; region — оролцогчийн аймаг/дүүрэг нь бүлэг */
  group_by: 'product' | 'region'
  /** Бүлэг бүрт каталогт орох барааны дээд тоо (0 — хязгааргүй) */
  quota: number
  /** Бүсчилсэн загвар: нэг нүүрэнд хэдэн бараа (4 — том, онцлохтой; 6; 9 — нягт) */
  per_page: 4 | 6 | 9
  /** Удиртгалын нэмэлт хуудсууд (мэндчилгээ, хөтөлбөр, захиалах заавар…) */
  pages: CatalogExtraPage[]
  /** Зургийн стандарт: урт тал хамгийн бага px; бараа бүрт хамгийн бага зургийн тоо */
  min_px: number
  min_images: number
  /** Тайлбарын урт (тэмдэгт) */
  desc_min: number
  desc_max: number
  /** Байгууллагын батлагдсан загвар, стандарт (PDF-ээс) */
  org: OrgDesign
  /** Хамтын бүтээлийн төрөл: каталог, ойн ном, ураг удмын ном, хамтын ном/сэтгүүл */
  book: BookType
  /** Бичвэрийн урт (үгээр) ба зургийн тайлбар заавал эсэх — номын горимд */
  words_min: number
  words_max: number
  caption_required: boolean
  /** Номын дизайны хэв маяг */
  book_style: BookStyle
  /** Номын хэмжээ; custom бол book_w × book_h (мм) */
  book_size: BookSize
  book_w: number
  book_h: number
  /** Зургийг AI-аар таних (зардалтай — эзэн асаана) */
  ai_photos: boolean
}
/** PDF-ийн нэг хуудас — зураг (≈300 dpi), хэмжээ мм */
export type OrgPageHint = 'plan' | 'cover' | 'front' | 'contents' | 'about' | 'intro' | 'product' | 'featured' | 'index' | 'back' | 'other'
/** hint, why — PDF-ийн бичвэрээр танисан үүргийн санал */
export interface OrgPage { url: string; w: number; h: number; hint?: OrgPageHint; why?: string; auto?: Omit<OrgTemplate, 'page'> }
/**
 * Байгууллагын батлагдсан загвар: PDF хуудсуудаас нүүр, ар нүүр, удиртгал, төгсгөлийн хуудсыг яг байгаагаар нь,
 * мастер дэвсгэрийг бүтээгдэхүүний хуудасны ард ашиглана. Стандарт — оролцогчдод харуулах албан баримт.
 */
export interface OrgDesign {
  pdf: string; name: string; pages: OrgPage[]
  /** хуудасны индекс (−1 — ашиглахгүй) */
  cover: number; back: number; front: number[]; end: number[]; master_odd: number; master_even: number
  standard_pdf: string; standard_name: string; standard_pages: OrgPage[]
  /** Батлагдсан загварын жишээ нүүр дээр тэмдэглэсэн талбарууд — систем яг тэр байрлалд мэдээллийг бөглөнө */
  product_tpl: OrgTemplate
  intro_tpl: OrgTemplate
}
/** Талбар — хуудасны өргөн/өндрийн хувиар (0–1) */
export interface TplRect { x: number; y: number; w: number; h: number }
export interface TplField extends TplRect { role: string }
/**
 * page — загвар болгох нүүр (org.pages индекс), whiteout — талбарын доорх жишээ агуулгыг цагаанаар дарах,
 * cards — бараа бүрийн хайрцаг (бүтээгдэхүүний нүүрэнд), fields — 1-р барааны (эсвэл нүүрийн) талбарууд
 */
export interface OrgTemplate { page: number; whiteout: boolean; cards: TplRect[]; fields: TplField[] }
export const EMPTY_TPL: OrgTemplate = { page: -1, whiteout: true, cards: [], fields: [] }
export const PRODUCT_ROLES: [string, string][] = [
  ['card', 'Барааны хайрцаг (бараа бүрт нэг)'], ['image', 'Зураг'], ['name', 'Нэр'], ['code', 'Код'], ['maker', 'Үйлдвэрлэгч · байршил'],
  ['specs', 'Үзүүлэлт (материал, хэмжээ / үйлчилгээ)'], ['desc', 'Тайлбар'], ['price', 'Үнэ'], ['phone', 'Утас'], ['qr', 'QR'],
  ['region', 'Аймаг/дүүргийн нэр (нүүрт нэг)'], ['page', 'Хуудасны дугаар (нүүрт нэг)'],
]
export const INTRO_ROLES: [string, string][] = [
  ['r_kicker', 'Бүс · код'], ['r_title', 'Аймаг/дүүргийн нэр'], ['r_office', 'ХХҮГ: нэр, утас, хаяг'], ['r_count', 'Үйлдвэрлэгчийн тоо'],
  ['r_img1', 'Онцлох зураг 1'], ['r_img2', 'Онцлох зураг 2'], ['r_feat', 'Онцлох бараа: нэр, үйлдвэрлэгч, үнэ'], ['r_head', '«Энэ дүүргийн/аймгийн үйлдвэрлэгчид» гарчиг'], ['r_makers', 'Үйлдвэрлэгчдийн жагсаалт'],
  ['r_about', 'Танилцуулга'], ['page', 'Хуудасны дугаар'],
]
export const EMPTY_ORG: OrgDesign = { pdf: '', name: '', pages: [], cover: -1, back: -1, front: [], end: [], master_odd: -1, master_even: -1, standard_pdf: '', standard_name: '', standard_pages: [], product_tpl: EMPTY_TPL, intro_tpl: EMPTY_TPL }
export interface CatalogExtraPage { title: string; body: string; image: string; caption: string }

export interface CatalogSection { title: string; name: string; about: string; phone: string; address: string; logo: string; code?: string; zone?: string; email?: string; makers?: { name: string; region: string; phone: string }[] }
export interface ContributorProfile {
  name: string; about: string; phone: string; address: string; logo: string
  region?: string; email?: string; social?: string; confirmed_by?: string; confirmed_at?: string
}
export interface CatalogContributor {
  id: string; token: string; name: string; contact: string
  status: 'invited' | 'submitted' | 'approved' | 'returned'
  review_note: string; sort: number; submitted_at: string | null; updated_at: string
  products_count: number; data: { profile?: ContributorProfile; products?: CatalogProduct[]; picks?: string[]; codes?: string[]; requests?: CodeRequest[]; approved?: unknown }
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
  /** Жилийн дугаар: нэг цувралын дугаарууд series_id-ээр холбогдоно */
  series_id?: string | null
  edition_year?: number | null
  finalized_at?: string | null
  final_pdf?: string
}

export type DesignChangeKind = 'cover' | 'refresh' | 'full'
export interface DesignChange { id: string; catalog_id: string; kind: DesignChangeKind; note: string; price: number | string; status: 'open' | 'invoiced' | 'paid' | 'cancelled'; created_at: string; edition_year: number | null }
export interface EditionsInfo {
  editions: { id: string; slug: string; title: string; status: string; edition_year: number | null; finalized_at: string | null; final_pdf: string; updated_at: string }[]
  changes: DesignChange[]
  prices: Record<DesignChangeKind, { label: string; price: number }>
}

export const EMPTY_BRAND: CatalogBrand = {
  name: '', tagline: '', about: '', logo: '', cover: '',
  primary: '#d9531f', secondary: '#1f2937',
  phone: '', email: '', website: '', address: '', facebook: '',
}

export const DEFAULT_SETTINGS: CatalogSettings = {
  template: 'classic', cover: 'split', size: 'A4', show_prices: true, currency: '₮', footer: '', ordering: true, sheet_url: '', multi: false, design_approved: false, require_images: true, sections: [], image_ratio: 'auto', image_fit: 'contain', font: 'montserrat', openers: false, detailed: false, groups: [], group_by: 'product', quota: 0, per_page: 4, pages: [], min_px: 1000, min_images: 2, desc_min: 150, desc_max: 300, org: EMPTY_ORG,
  book: 'catalog', words_min: 80, words_max: 1500, caption_required: true, book_style: 'classic', book_size: 'a4', book_w: 170, book_h: 240, ai_photos: false,
}

export const COVER_LABEL: Record<CatalogCover, string> = {
  split: 'Хуваасан', full: 'Бүтэн зураг', frame: 'Жаазтай', bold: 'Зоримог', side: 'Босоо гарчиг',
  masthead: 'Сэтгүүл', stripes: 'Брэнд тууз', chronicle: 'Түүхэн ном', mosaic: 'Коллаж',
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
  regions: { name: 'Бүсчилсэн', hint: 'Бүлэг бүр: танилцуулга → 2×2 → онцлох+3 → 2×2; бүсийн хавчуурга, индекс' },
  book: { name: 'Ном', hint: 'Бүлэг, нийтлэл, дурсамж, намтар, ургийн мод, нэрийн индекс' },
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
      images: Array.isArray(p.images) ? p.images.filter(Boolean) : [], badge: p.badge || '', group: p.group || '', attrs: p.attrs || {},
      kind: p.kind === 'service' || p.kind === 'article' || p.kind === 'person' || p.kind === 'album' ? p.kind : 'product', body: p.body || '', captions: Array.isArray(p.captions) ? p.captions : [], ...(Array.isArray(p.photo_meta) ? { photo_meta: p.photo_meta } : {}),
    })) : [],
    settings: (() => { const st = { ...DEFAULT_SETTINGS, ...Object.fromEntries(Object.entries(s).filter(([, v]) => v != null)) } as CatalogSettings; st.org = { ...EMPTY_ORG, ...(st.org || {}) }; return st })(),
  }
}

export interface CatalogInquiryItem { id: string; sku: string; name: string; qty: number; price: number | null; unit: string }
export interface CatalogInquiry {
  id: string; catalog_id: string; catalog_title: string; catalog_slug: string
  kind: 'order' | 'quote'; name: string; phone: string; email: string; note: string
  items: CatalogInquiryItem[]; total: number | string | null
  status: 'new' | 'contacted' | 'done' | 'cancelled'; created_at: string
}

/** Код нэмүүлэх (дутах) / хасуулах (илүүдэх) хүсэлт */
export interface CodeRequest { id: string; type: 'add' | 'remove'; count?: number; code?: string; reason: string; status: 'pending' | 'done' | 'rejected'; at: string; note?: string }

/**
 * Стандарт мэдээллийн шалгалт (backend productIssues-тэй ижил): бараа бүрт дутуу зүйлс.
 * Хоосон жагсаалт — бүрэн.
 */
export function productIssues(p: CatalogProduct, set: Partial<CatalogSettings>, profile: { phone?: string } = {}): string[] {
  if (p.kind === 'article' || p.kind === 'person' || p.kind === 'album') return entryIssues(p, set)
  const out: string[] = []
  const a = p.attrs || {}
  if ((p.name || '').trim().length < 2) out.push('нэр')
  const imgs = (p.image ? 1 : 0) + (p.images?.length || 0)
  const need = set.detailed ? set.min_images || 1 : 1
  if (set.require_images !== false && imgs < need) out.push(set.detailed && need > 1 ? `зураг (${imgs}/${need})` : 'зураг')
  if (!set.detailed) return out
  const d = (p.description || '').trim().length
  if (d < (set.desc_min || 0)) out.push(`тайлбар (${d}/${set.desc_min} тэмдэгт)`)
  else if (set.desc_max && d > set.desc_max) out.push(`тайлбар хэт урт (${d}/${set.desc_max})`)
  if (p.kind === 'service') {
    if (p.price == null && !/тохиролц/i.test(a.price_model || '')) out.push('үнэ (эсвэл «тохиролцоно»)')
    if (!a.includes) out.push('багтах зүйл')
    if (!a.duration) out.push('гүйцэтгэх хугацаа')
    if (!a.service_area) out.push('үйлчлэх бүс')
  } else {
    if (p.price == null) out.push('үнэ')
    if (!a.material) out.push('материал')
    if (!a.size) out.push('хэмжээ')
  }
  if (set.group_by === 'region') { if (!a.maker) out.push('үйлдвэрлэгч'); if (!a.sector) out.push('салбар') }
  if (!a.phone && !profile.phone) out.push('утас')
  return out
}

export const wordCount = (s: string | undefined) => (String(s || '').match(/[\p{L}\p{N}]+/gu) || []).length
/** Номын нэг хэсгийн (нийтлэл, намтар) стандарт шалгалт — backend entryIssues-тэй ижил */
export function entryIssues(p: CatalogProduct, set: Partial<CatalogSettings>): string[] {
  const out: string[] = []
  const a = p.attrs || {}
  if ((p.name || '').trim().length < 2) out.push(p.kind === 'person' ? 'овог нэр' : 'гарчиг')
  const w = wordCount(p.body)
  const min = set.words_min ?? 80, max = set.words_max ?? 1500
  if (p.kind === 'person') {
    if (!a.born) out.push('төрсөн он')
    if (set.book === 'genealogy' && !a.father && !a.mother && !a.spouse && !a.gen) out.push('гэр бүлийн холбоо (эцэг, эх эсвэл үе)')
    if (w < Math.min(min, 40)) out.push(`намтар (${w}/${Math.min(min, 40)} үг)`)
  } else if (p.kind !== 'album') {
    if (!a.author) out.push('зохиогч')
    if (w < min) out.push(`бичвэр (${w}/${min} үг)`)
  }
  if (w > max) out.push(`бичвэр хэт урт (${w}/${max} үг)`)
  const imgs = [p.image, ...(p.images || [])].filter(Boolean)
  const need = set.require_images === false ? 0 : p.kind === 'album' ? 2 : Math.max(1, Math.min(set.min_images ?? 1, 4))
  if (imgs.length < need) out.push(`зураг (${imgs.length}/${need})`)
  if (set.caption_required !== false) {
    const miss = imgs.filter((_, i) => !(p.captions?.[i] || '').trim()).length
    if (miss) out.push(`зургийн тайлбар (${miss} зураг)`)
  }
  return out
}

/** Хуудасны хэмжээ (мм): ном бол book_size, каталог бол A4/A5 */
export function pageDims(s: Pick<CatalogSettings, 'size' | 'book' | 'book_size' | 'book_w' | 'book_h' | 'template'>): { w: number; h: number; label: string } {
  if (s.book && s.book !== 'catalog') {
    const k = s.book_size && s.book_size in BOOK_SIZES ? s.book_size : 'a4'
    if (k === 'custom') {
      const w = Math.max(90, Math.min(420, Math.round(s.book_w || 170))), h = Math.max(90, Math.min(420, Math.round(s.book_h || 240)))
      return { w, h, label: `${w}×${h}` }
    }
    const z = BOOK_SIZES[k]
    return { w: z.w, h: z.h, label: z.label }
  }
  return s.size === 'A5' ? { w: 148, h: 210, label: 'A5' } : { w: 210, h: 297, label: 'A4' }
}
