/*
 * Эх бэлтгэлийн захиалгын асуултууд. Хэвлэлийн мэдлэггүй хүн ойлгохоор:
 * нэг дэлгэцэнд нэг асуулт, мэргэжлийн үг хэрэглэхгүй, сонголт бүр жишээтэй,
 * «Мэдэхгүй — та нар шийд» үргэлж байна.
 */

export type Opt = { v: string; label: string; emoji?: string; hint?: string }
export type Question = {
  key: string
  q: string
  hint?: string
  kind: 'choice' | 'multi' | 'text' | 'long' | 'people'
  options?: Opt[]
  placeholder?: string
}
export type Product = { id: string; name: string; emoji: string; hint: string; match: RegExp; questions: Question[] }

export const DONT_KNOW = 'dont_know'

const message: Question = {
  key: 'message', kind: 'long', q: 'Хамгийн гол хэлэх үг юу вэ?',
  hint: 'Хүн харахад эхлээд юуг анзаарах ёстой вэ? Нэг өгүүлбэр хангалттай.',
  placeholder: 'ж: Шинэ салбар нээгдлээ — бүх бараа 20% хямдралтай',
}
const lang: Question = {
  key: 'lang', kind: 'choice', q: 'Ямар хэлээр бичих вэ?',
  options: [{ v: 'mn', label: 'Монгол', emoji: '🇲🇳' }, { v: 'en', label: 'Англи', emoji: '🇬🇧' }, { v: 'mn_en', label: 'Хоёулаа', emoji: '🌐' }],
}

export const PRODUCTS: Product[] = [
  {
    id: 'card', name: 'Нэрийн хуудас', emoji: '🪪', hint: 'Визит карт', match: /нэрийн|визит|bizcard|business-card/i,
    questions: [
      { key: 'people', kind: 'people', q: 'Хэний нэрийн хуудас вэ?', hint: 'Хүн бүрийн нэр, албан тушаал, утсыг бичнэ. Олон хүнийх бол «Хүн нэмэх» дарна.' },
      { key: 'sides', kind: 'choice', q: 'Хэдэн талдаа хэвлэх вэ?', options: [
        { v: '1', label: 'Нэг талдаа', emoji: '▭', hint: 'Ар тал нь цагаан' },
        { v: '2', label: 'Хоёр талдаа', emoji: '⧉', hint: 'Ар талд лого эсвэл англи текст' },
      ] },
      lang,
    ],
  },
  {
    id: 'flyer', name: 'Флаер, брошур', emoji: '📄', hint: 'Сурталчилгааны хуудас', match: /флаер|брошур|танилцуулга|flyer|brochure|маркетинг/i,
    questions: [
      message,
      { key: 'content', kind: 'long', q: 'Юу юу бичих вэ?', hint: 'Үйлчилгээ, бараа, үнэ, урамшуулал — жагсаагаад бичихэд л болно. Бид цэгцэлнэ.', placeholder: 'ж:\n• Үсчин — 15,000₮\n• Будаг — 40,000₮\n• Нээлтийн өдөр 2 дахь үйлчилгээ үнэгүй' },
      { key: 'fold', kind: 'choice', q: 'Ямар хэлбэртэй вэ?', options: [
        { v: 'single', label: 'Нэг хуудас', emoji: '📄' },
        { v: 'fold2', label: 'Хоёр нугалаа', emoji: '📖' },
        { v: 'fold3', label: 'Гурван нугалаа', emoji: '🗂️' },
      ] },
    ],
  },
  {
    id: 'banner', name: 'Баннер, стенд', emoji: '🖼️', hint: 'Хулдаас, roll-up', match: /баннер|стенд|хулдаас|banner|roll/i,
    questions: [
      { key: 'size', kind: 'choice', q: 'Ямар хэмжээтэй вэ?', options: [
        { v: 'rollup', label: 'Босоо стенд', emoji: '🧍', hint: '85×200 см' },
        { v: '3x1', label: 'Хөндлөн баннер', emoji: '▬', hint: '3×1 м' },
        { v: '2x1', label: 'Жижиг баннер', emoji: '▭', hint: '2×1 м' },
        { v: 'custom', label: 'Өөр хэмжээ', emoji: '📏', hint: 'Нэмэлт тэмдэглэлд бичнэ' },
      ] },
      { key: 'place', kind: 'choice', q: 'Хаана байрлуулах вэ?', options: [
        { v: 'indoor', label: 'Дотор', emoji: '🏢', hint: 'Үзэсгэлэн, лангуу' },
        { v: 'outdoor', label: 'Гадаа', emoji: '🌤️', hint: 'Хана, хашаа, зам' },
      ] },
      message,
    ],
  },
  {
    id: 'sign', name: 'Хаяг реклам', emoji: '🏪', hint: 'Фасад, гэрэлтэй хаяг', match: /хаяг|фасад|самбар|хавтан|sign/i,
    questions: [
      { key: 'text', kind: 'text', q: 'Хаяг дээр юу гэж бичих вэ?', placeholder: 'ж: НАРАН ДЭЛГҮҮР · 24 цаг' },
      { key: 'size', kind: 'text', q: 'Ойролцоогоор хэдэн метр вэ?', hint: 'Мэдэхгүй бол барилгынхаа зургийг дараагийн алхамд хавсаргаарай.', placeholder: 'ж: 4 м урт, 1 м өндөр' },
      { key: 'light', kind: 'choice', q: 'Шөнө гэрэлтэх үү?', options: [
        { v: 'yes', label: 'Тийм, гэрэлтэй', emoji: '💡' }, { v: 'no', label: 'Үгүй', emoji: '🌙' },
      ] },
    ],
  },
  {
    id: 'sticker', name: 'Наалт, стикер', emoji: '🏷️', hint: 'Шошго, лого наалт', match: /стикер|наалт|шошго|sticker|label/i,
    questions: [
      { key: 'shape', kind: 'choice', q: 'Ямар хэлбэртэй вэ?', options: [
        { v: 'round', label: 'Дугуй', emoji: '⚪' }, { v: 'square', label: 'Дөрвөлжин', emoji: '⬜' },
        { v: 'shape', label: 'Зургийнхаа хэлбэрээр', emoji: '✂️' },
      ] },
      { key: 'size', kind: 'text', q: 'Ойролцоогоор ямар хэмжээтэй вэ?', hint: 'Гарын алга шиг, зоос шиг гэж бичсэн ч болно.', placeholder: 'ж: 5 см' },
      { key: 'use', kind: 'text', q: 'Юун дээр наах вэ?', placeholder: 'ж: Хоолны савны таг, цонх, машин' },
    ],
  },
  {
    id: 'flag', name: 'Туг далбаа', emoji: '🚩', hint: 'Ширээний, гадна туг', match: /туг|далбаа|flag/i,
    questions: [
      { key: 'type', kind: 'choice', q: 'Ямар туг вэ?', options: [
        { v: 'table', label: 'Ширээний туг', emoji: '🏁' }, { v: 'pole', label: 'Шонгийн туг', emoji: '🚩' },
        { v: 'feather', label: 'Далбаа (өд хэлбэр)', emoji: '🪶' },
      ] },
      { key: 'sides', kind: 'choice', q: 'Хоёр талаас нь харагдах уу?', options: [
        { v: '1', label: 'Нэг тал', emoji: '▭' }, { v: '2', label: 'Хоёр тал', emoji: '⧉' },
      ] },
    ],
  },
  {
    id: 'apparel', name: 'Хувцас, малгай', emoji: '👕', hint: 'Футболк, цүнх', match: /хувцас|даавуу|футболк|малгай|apparel|tshirt/i,
    questions: [
      { key: 'item', kind: 'multi', q: 'Юун дээр хэвлэх вэ?', options: [
        { v: 'tshirt', label: 'Футболк', emoji: '👕' }, { v: 'hoodie', label: 'Цамц', emoji: '🧥' },
        { v: 'cap', label: 'Малгай', emoji: '🧢' }, { v: 'bag', label: 'Цүнх', emoji: '👜' }, { v: 'apron', label: 'Хормогч', emoji: '🥼' },
      ] },
      { key: 'position', kind: 'multi', q: 'Хаана нь хэвлэх вэ?', options: [
        { v: 'chest', label: 'Цээжин дээр жижиг', emoji: '◽' }, { v: 'front', label: 'Урд талд том', emoji: '⬛' },
        { v: 'back', label: 'Ар талд', emoji: '🔙' }, { v: 'sleeve', label: 'Ханцуйнд', emoji: '💪' },
      ] },
      { key: 'sizes', kind: 'text', q: 'Хэмжээ, тоо', hint: 'Мэдэхгүй бол дараа нь хэлж болно.', placeholder: 'ж: M — 10, L — 15, XL — 5' },
    ],
  },
  {
    id: 'menu', name: 'Меню', emoji: '🍽️', hint: 'Хоолны цэс', match: /меню|menu/i,
    questions: [
      { key: 'content', kind: 'long', q: 'Хоол, үнийн жагсаалт', hint: 'Бичих, эсвэл хуучин менюгийнхээ зургийг дараагийн алхамд хавсаргахад болно.', placeholder: 'ж:\nЦуйван — 14,000₮\nБууз (5ш) — 9,000₮' },
      { key: 'pages', kind: 'choice', q: 'Хэдэн хуудас вэ?', options: [
        { v: '1', label: '1 хуудас', emoji: '📄' }, { v: '2-4', label: '2–4 хуудас', emoji: '📖' }, { v: '1-8', label: '5–8 хуудас', emoji: '📚' },
        { v: '9-16', label: '9-өөс дээш', emoji: '🗃️', hint: 'Үнэ тохиролцоно' },
      ] },
      { key: 'food_photos', kind: 'choice', q: 'Хоолны зураг оруулах уу?', options: [
        { v: 'have', label: 'Зураг маань бий', emoji: '📸' }, { v: 'no', label: 'Зураггүй', emoji: '📝' },
      ] },
    ],
  },
  {
    id: 'catalog', name: 'Каталог, ном', emoji: '📚', hint: 'Олон хуудастай', match: /каталог|ном|сэтгүүл|catalog|book|календар/i,
    questions: [
      { key: 'pages', kind: 'choice', q: 'Ойролцоогоор хэдэн хуудас вэ?', options: [
        { v: '1-8', label: '8 хүртэл', emoji: '📄' }, { v: '9-16', label: '9–16', emoji: '📖', hint: 'Үнэ тохиролцоно' },
        { v: '17-40', label: '17–40', emoji: '📚', hint: 'Үнэ тохиролцоно' }, { v: '40+', label: '40-өөс дээш', emoji: '🗃️', hint: 'Үнэ тохиролцоно' },
      ] },
      { key: 'ready', kind: 'choice', q: 'Текст, зураг нь бэлэн үү?', options: [
        { v: 'ready', label: 'Бэлэн байгаа', emoji: '✅' }, { v: 'partly', label: 'Хагас бэлэн', emoji: '🕐' }, { v: 'none', label: 'Байхгүй', emoji: '❌' },
      ] },
    ],
  },
  {
    id: 'logo', name: 'Лого бүтээх', emoji: '✏️', hint: 'Шинэ лого — үнэ тохиролцоно', match: /^лого$|logo/i,
    questions: [
      { key: 'name', kind: 'text', q: 'Логон дээр ямар нэр бичих вэ?', placeholder: 'ж: Наран' },
      { key: 'feel', kind: 'multi', q: 'Хүмүүс таныг харахад юу мэдрэх ёстой вэ?', options: [
        { v: 'trust', label: 'Итгэлтэй', emoji: '🤝' }, { v: 'warm', label: 'Дулаан', emoji: '☀️' }, { v: 'luxury', label: 'Тансаг', emoji: '💎' },
        { v: 'fun', label: 'Хөгжилтэй', emoji: '🎈' }, { v: 'modern', label: 'Орчин үеийн', emoji: '⚡' }, { v: 'tradition', label: 'Үндэсний', emoji: '🏵️' },
      ] },
    ],
  },
  {
    id: 'other', name: 'Бусад', emoji: '✨', hint: 'Өөр зүйл', match: /./,
    questions: [
      { key: 'what', kind: 'long', q: 'Юу хийлгэхээ товч бичээрэй', placeholder: 'ж: Ойн баярт зориулсан урилга, 200 ширхэг' },
    ],
  },
]

export const productById = (id: string) => PRODUCTS.find((p) => p.id === id)
/** ?product= параметрт id эсвэл нэр (ж: «Нэрийн хуудас») ирж болно. */
export const productFromParam = (v: string | null) => {
  if (!v) return ''
  if (productById(v)) return v
  return PRODUCTS.find((p) => p.id !== 'other' && p.match.test(v))?.id || ''
}

export const FIELDS: Opt[] = [
  { v: 'food', label: 'Хоол, кафе', emoji: '🍜' }, { v: 'shop', label: 'Дэлгүүр', emoji: '🛍️' },
  { v: 'beauty', label: 'Гоо сайхан', emoji: '💇' }, { v: 'health', label: 'Эмнэлэг, эм', emoji: '🩺' },
  { v: 'edu', label: 'Сургалт', emoji: '🎓' }, { v: 'build', label: 'Барилга', emoji: '🏗️' },
  { v: 'auto', label: 'Авто', emoji: '🚗' }, { v: 'service', label: 'Үйлчилгээ', emoji: '🧰' },
  { v: 'office', label: 'Албан байгууллага', emoji: '🏛️' }, { v: 'event', label: 'Арга хэмжээ', emoji: '🎉' },
  { v: 'other', label: 'Бусад', emoji: '✨' },
]

/** Харагдах байдал — styles.ts-ийн стилийн картын id. */
export const LOOKS = ['minimal', 'corporate', 'luxury', 'playful', 'bold', 'mongol'] as const

export const WHEN: Opt[] = [
  { v: 'urgent', label: 'Маш яаралтай', emoji: '🔥', hint: '1–2 өдөрт' },
  { v: 'week', label: 'Энэ 7 хоногт', emoji: '📅' },
  { v: 'later', label: 'Яарахгүй', emoji: '🙂' },
]

export const QTY: Opt[] = [
  { v: '50', label: '50 хүртэл' }, { v: '100', label: '100 орчим' }, { v: '500', label: '500 орчим' },
  { v: '1000', label: '1000-аас дээш' }, { v: DONT_KNOW, label: 'Мэдэхгүй' },
]

/** Үнэгүй эсвэл үнэ тохиролцох (backend-ийн briefScope-той ижил дүрэм). */
export function isQuote(productId: string, answers: Record<string, any>) {
  if (productId === 'logo') return true
  if (['9-16', '17-40', '40+'].includes(String(answers.pages || ''))) return true
  return Array.isArray(answers.extra) && answers.extra.includes('illustration')
}

export type Person = { name: string; title: string; phone: string; email: string }
export const emptyPerson = (): Person => ({ name: '', title: '', phone: '', email: '' })
