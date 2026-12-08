/**
 * Загвар бүтээгчид — хэрэглэгч өөрөө загвараа хийдэг бүх хэрэгсэл нэг жагсаалтад.
 * Толгойн цэсний «Загвар бүтээх» доош цэс, /design төв хуудас, гар утасны цэс бүгд эндээс уншина.
 * (Vistaprint-ийн «Design / Templates» хэсгийн жишгээр: бүтээгдэхүүнээр нь, шууд загвар руу.)
 */
export type DesignTool = {
  href: string
  title: string
  /** нэг өгүүлбэр — юу хийх вэ */
  text: string
  /** жижиг тэмдэглэгээ: «400+ загвар» г.м. */
  badge?: string
  emoji: string
  /** цэсэнд онцолж томоор харуулах */
  featured?: boolean
}

export const DESIGN_TOOLS: DesignTool[] = [
  { href: '/business-cards', title: 'Нэрийн хуудас', text: 'Загвар сонгоод нэр, утсаа бичнэ — студид шууд засна', badge: '400+ загвар', emoji: '🪪', featured: true },
  { href: '/zagvar?cat=flyer', title: 'Флаер, брошур, постер', text: 'Тараах материалаа бэлэн загвараар хийнэ', badge: '1,000+ загвар', emoji: '📄', featured: true },
  { href: '/zagvar?cat=letterhead', title: 'Албан бланк, дугтуй, маягт', text: 'Лого, хаяг, огноо, дугаарын мөртэй стандарт бланк', emoji: '📃', featured: true },
  { href: '/catalog-maker', title: 'Каталог, ном, сэтгүүл', text: 'Бүтээгдэхүүний каталог, ойн ном, ураг удмын ном — хуудаслалт автомат', emoji: '📘', featured: true },
  { href: '/zagvar?cat=invite', title: 'Урилга, мэндчилгээ', text: 'Хурим, ой, нээлт, баярын урилга', emoji: '💌' },
  { href: '/zagvar?cat=menu', title: 'Меню, үнийн жагсаалт', text: 'Ресторан, кафе, салоны меню', emoji: '🍽️' },
  { href: '/zagvar?cat=label', title: 'Шошго, наалт', text: 'Барааны шошго, лого наалт, зүүлт', emoji: '🏷️' },
  { href: '/zagvar?cat=rollup', title: 'Ролл-ап, баннер', text: 'Үзэсгэлэн, хаалганы том хэвлэл', emoji: '🧍' },
  { href: '/zagvar?cat=cert', title: 'Батламж, өргөмжлөл', text: 'Сургалт, шагнал, хүндэтгэлийн батламж', emoji: '🏅' },
  { href: '/catalog-download', title: 'Бэлэн каталог, үнийн санал', text: 'Манай бүх бараа, үнийг PDF-ээр татна', emoji: '📥' },
]

/** Загвар хийх цаг алга бол */
export const DESIGN_HELP = { href: '/brief', title: 'Дизайнерт хийлгэх', text: 'Юу хүсэж байгаагаа бичээд өгөхөд манай дизайнер хийнэ', emoji: '🎨' }
