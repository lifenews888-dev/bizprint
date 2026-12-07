/** Жишээ каталог — нүүр хуудасны үзүүлэн, шинэ хэрэглэгчид санаа өгөх */
import { EMPTY_ORG, normalizeCatalog, type CatalogData } from './types'

/** Энгийн өнгөт дүрстэй SVG зураг (data URI) — гадны зураг шаардахгүй */
function art(bg: string, fg: string, shape: 'cup' | 'bag' | 'bottle' | 'box' | 'jar') {
  const shapes: Record<string, string> = {
    cup: `<rect x="70" y="80" width="90" height="100" rx="14" fill="${fg}"/><path d="M160 105h18a22 22 0 010 44h-18" fill="none" stroke="${fg}" stroke-width="12"/><path d="M95 60c0-14 14-14 14-28M125 60c0-14 14-14 14-28" stroke="${fg}" stroke-width="7" fill="none" stroke-linecap="round" opacity=".6"/>`,
    bag: `<path d="M65 85h130l-12 105H77z" fill="${fg}"/><path d="M100 85V70a30 30 0 0160 0v15" fill="none" stroke="${fg}" stroke-width="10"/>`,
    bottle: `<rect x="105" y="30" width="50" height="30" rx="6" fill="${fg}" opacity=".7"/><rect x="85" y="58" width="90" height="135" rx="22" fill="${fg}"/><rect x="95" y="105" width="70" height="40" rx="6" fill="${bg}" opacity=".85"/>`,
    box: `<path d="M130 45l70 35v80l-70 35-70-35V80z" fill="${fg}"/><path d="M60 80l70 35 70-35M130 115v80" stroke="${bg}" stroke-width="6" fill="none" opacity=".7"/>`,
    jar: `<rect x="80" y="45" width="100" height="26" rx="8" fill="${fg}" opacity=".75"/><rect x="70" y="68" width="120" height="125" rx="20" fill="${fg}"/><circle cx="130" cy="130" r="26" fill="${bg}" opacity=".85"/>`,
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 220"><rect width="260" height="220" fill="${bg}"/>${shapes[shape]}</svg>`
  return 'data:image/svg+xml;base64,' + (typeof btoa === 'function' ? btoa(svg) : Buffer.from(svg).toString('base64'))
}

export function sampleCatalog(): CatalogData {
  const P = (name: string, category: string, price: number, old: number | null, sku: string, desc: string, img: string) =>
    ({ id: sku, sku, name, category, price, old_price: old, unit: 'ш', description: desc, image: img })
  return normalizeCatalog({
    title: 'Бүтээгдэхүүний каталог 2026',
    brand: {
      name: 'Говь Органик', tagline: 'Байгалийн цэвэр бүтээгдэхүүн — Монгол орноос',
      about: 'Говь Органик нь 2012 оноос хойш Монголын малчдын байгалийн цэвэр сүү, тараг, ногоо, жимсээр бүтээгдэхүүн үйлдвэрлэж байна. Хими бодисгүй, олон улсын стандартын дагуу савлаж, 120 гаруй дэлгүүрт нийлүүлдэг.',
      logo: '', cover: '', primary: '#0f766e', secondary: '#134e4a',
      phone: '7700-1122', email: 'info@gobi-organic.mn', website: 'gobi-organic.mn', address: 'Улаанбаатар, Хан-Уул дүүрэг, 15-р хороо', facebook: 'facebook.com/gobiorganic',
    },
    products: [
      P('Чацарганы шүүс 1л', 'Ундаа', 12500, 14900, 'GO-101', 'Говийн чацарганаас шахсан, элсэн чихэргүй, С витаминаар баялаг шүүс.', art('#fef3c7', '#d97706', 'bottle')),
      P('Үхрийн нүдний шүүс 0.5л', 'Ундаа', 8900, null, 'GO-102', 'Байгалийн үхрийн нүдний шүүс, хүүхдэд тохиромжтой.', art('#fce7f3', '#be185d', 'bottle')),
      P('Ногоон цай 100г', 'Ундаа', 9500, null, 'GO-103', 'Монгол ургамлын холимогтой ногоон цай.', art('#dcfce7', '#15803d', 'cup')),
      P('Зөгийн бал 500г', 'Хүнс', 24000, 27000, 'GO-201', 'Сэлэнгийн ойн цэцгийн цэвэр зөгийн бал.', art('#fef9c3', '#ca8a04', 'jar')),
      P('Хатаасан аарц 300г', 'Хүнс', 7800, null, 'GO-202', 'Уламжлалт аргаар хатаасан аарц.', art('#f5f5f4', '#78716c', 'bag')),
      P('Чацарганы тос 100мл', 'Хүнс', 18900, null, 'GO-203', 'Хүйтнээр шахсан чацарганы тос.', art('#ffedd5', '#ea580c', 'bottle')),
      P('Овъёосны жигнэмэг', 'Хүнс', 5500, null, 'GO-204', 'Элсэн чихэр багатай, эслэгээр баялаг.', art('#fef3c7', '#a16207', 'box')),
      P('Бэлгийн багц «Говь»', 'Бэлэг', 69000, 79000, 'GO-301', 'Зөгийн бал, шүүс, цайтай бэлгийн хайрцаг.', art('#ccfbf1', '#0f766e', 'box')),
      P('Бэлгийн багц «Тал»', 'Бэлэг', 49000, null, 'GO-302', 'Аарц, жигнэмэг, цайтай бэлгийн уут.', art('#e0f2fe', '#0369a1', 'bag')),
    ],
    settings: { template: 'classic', cover: 'split', size: 'A4', show_prices: true, currency: '₮', footer: 'Үнэ 2026 оны байдлаар', ordering: true, sheet_url: '', multi: false, design_approved: false, require_images: true, sections: [], image_ratio: 'auto', image_fit: 'contain', font: 'montserrat', openers: false, detailed: false, groups: [], group_by: 'product', quota: 0, per_page: 4, pages: [], min_px: 1000, min_images: 2, desc_min: 150, desc_max: 300, org: EMPTY_ORG, book: 'catalog', words_min: 80, words_max: 1500, caption_required: true, book_style: 'classic', book_size: 'a4', book_w: 170, book_h: 240, ai_photos: false },
  })
}
