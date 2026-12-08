/**
 * Хялбар загварчлагчийн (/zagvar) ангиллууд — Prinity-ийн загварын сангийн (lib/prinity) хэвлэлийн ангиллуудыг
 * бизнес эрхлэгчид ойлгомжтой бүлэгт хувааж, bizprint-ийн захиалах бараатай (pricing type slug) холбоно.
 * «Юу юу оруулах вэ» жагсаалт нь хэвлэлийн мэдлэггүй хүнд агуулгаа төлөвлөхөд тусална.
 */

export type TplGroup = { id: string; name: string; hint: string; cats: string[] }

export const TPL_GROUPS: TplGroup[] = [
  { id: 'marketing', name: 'Тараах материал', hint: 'Флаер, брошур, постер, меню — үйлчлүүлэгчдээ тараана', cats: ['flyer', 'brochure', 'rackcard', 'poster', 'menu', 'menusvc', 'guide', 'pricetag'] },
  { id: 'office', name: 'Албан хэрэг', hint: 'Албан бланк, дугтуй, маягт, батламж, хуанли', cats: ['letterhead', 'envelope', 'form', 'receipt', 'notepad', 'cert', 'idcard', 'nameplate', 'calendar'] },
  { id: 'cards', name: 'Карт, урилга', hint: 'Урилга, мэндчилгээ, бэлгийн эрх, тасалбар', cats: ['invite', 'wedding', 'greeting', 'postcard', 'voucher', 'loyalty', 'ticket', 'raffle', 'bookmark', 'tabletent', 'hanger'] },
  { id: 'labels', name: 'Шошго, наалт', hint: 'Барааны шошго, наалт, зүүлт', cats: ['sticker', 'label', 'hangtag', 'coaster'] },
  { id: 'large', name: 'Том хэмжээ, хавтас', hint: 'Ролл-ап, баннер, ном сэтгүүлийн нүүр, хувцас', cats: ['rollup', 'banner', 'magcover', 'bookcover', 'bookwrap', 'apparel'] },
]

export type CatMeta = {
  emoji: string
  /** захиалах барааны slug (/shop/<slug>) */
  product: string
  /** анхны сонголт (?code=) */
  code?: string
  /** юу юу оруулах вэ — төлөвлөх жагсаалт */
  plan: string[]
}

const CONTACT = 'Утас, хаяг, вэб эсвэл Facebook'
export const CAT_META: Record<string, CatMeta> = {
  flyer: { emoji: '📄', product: 'brochure', plan: ['Гол санал — нэг өгүүлбэр (ж: «Нээлтийн 20% хямдрал»)', 'Үйлчилгээ, бараа 3–5 мөр, үнэтэй бол үнийг нь', CONTACT, 'Лого, нэг сайн зураг', 'Урамшуулал хэзээ хүртэл'] },
  brochure: { emoji: '🗂️', product: 'brochure', code: 'BP-097', plan: ['Нүүр: лого, байгууллагын нэр, уриа', 'Бидний тухай — 2–3 өгүүлбэр', 'Үйлчилгээ, бүтээгдэхүүн — гарчигтай жагсаалт', 'Яагаад биднийг сонгох — 3 давуу тал', 'Ар тал: хаяг, утас, вэб, QR'] },
  rackcard: { emoji: '🪧', product: 'brochure', plan: ['Гарчиг, нэг том зураг', '3–5 үйлчилгээ', CONTACT, 'QR код'] },
  poster: { emoji: '🖼️', product: 'poster', plan: ['Том гарчиг — 3–6 үг', 'Огноо, цаг, байршил', 'Нэг гол зураг', 'Бүртгүүлэх, холбогдох арга'] },
  menu: { emoji: '🍽️', product: 'menu', plan: ['Ангилал: үндсэн хоол, ундаа…', 'Хоолны нэр, үнэ', 'Онцлох, шинэ хоол', 'Цагийн хуваарь, утас'] },
  menusvc: { emoji: '💇', product: 'menu', plan: ['Үйлчилгээний ангилал', 'Нэр — үнэ мөрөөр', 'Цаг захиалах утас', 'Хаяг, цагийн хуваарь'] },
  guide: { emoji: '📘', product: 'book', plan: ['Нүүр: гарчиг, зураг', 'Бүлэг бүрийн гарчиг', 'Холбоо барих — ар тал'] },
  pricetag: { emoji: '🏷️', product: 'sticker', plan: ['Барааны нэр', 'Үнэ — том', 'Хуучин үнэ / хямдрал', 'Код, хэмжээ'] },
  letterhead: { emoji: '📃', product: 'letterhead', code: 'BP-119', plan: ['Лого, байгууллагын бүтэн нэр', 'Хаяг, утас, и-мэйл, вэб', 'Регистрийн дугаар, дансны мэдээлэл (хүсвэл)', 'Бичгийн огноо, дугаарын мөр'] },
  envelope: { emoji: '✉️', product: 'letterhead', plan: ['Лого, байгууллагын нэр', 'Илгээгчийн хаяг', 'Хүлээн авагчийн хэсэг'] },
  form: { emoji: '🧾', product: 'letterhead', plan: ['Лого, байгууллагын мэдээлэл', 'Регистр, дансны дугаар', 'Хүснэгтийн багана: нэр, тоо, үнэ, дүн', 'Гарын үсэг, тамганы зай'] },
  receipt: { emoji: '🧾', product: 'letterhead', plan: ['Байгууллагын нэр, утас', 'Дугаар, огноо', 'Бараа, тоо, үнэ', 'Хүлээлгэн өгсөн, хүлээн авсан'] },
  notepad: { emoji: '📝', product: 'notebook', plan: ['Лого', 'Вэб, утас — доор жижгээр', 'Бичих шугам'] },
  cert: { emoji: '🏅', product: 'plaque', plan: ['Гарчиг (БАТЛАМЖ, ӨРГӨМЖЛӨЛ)', 'Хүлээн авагчийн нэр', 'Шалтгаан — 1 өгүүлбэр', 'Огноо, гарын үсэг, тамганы зай'] },
  idcard: { emoji: '🪪', product: 'idcard', plan: ['Зураг', 'Овог нэр, албан тушаал', 'Байгууллага, лого', 'Дугаар, хүчинтэй хугацаа'] },
  nameplate: { emoji: '🔖', product: 'brochure', plan: ['Нэр', 'Албан тушаал', 'Лого'] },
  calendar: { emoji: '📅', product: 'calendar', plan: ['Лого, байгууллагын нэр', '12 сар, баярын өдрүүд', 'Сар бүрийн зураг', CONTACT] },
  invite: { emoji: '💌', product: 'brochure', plan: ['Хэнийг урьж байна', 'Арга хэмжээний нэр', 'Огноо, цаг, байршил', 'Хувцаслалт, хариу өгөх утас'] },
  wedding: { emoji: '💍', product: 'brochure', plan: ['Хосын нэр', 'Огноо, цаг', 'Хүлээн авалтын газар', 'Хариу өгөх утас'] },
  greeting: { emoji: '🎉', product: 'brochure', plan: ['Мэндчилгээний гарчиг', 'Ерөөл — 2–4 мөр', 'Байгууллага, лого'] },
  postcard: { emoji: '📮', product: 'brochure', plan: ['Нүүр: зураг + богино мессеж', 'Ар: дэлгэрэнгүй текст, холбоо барих'] },
  voucher: { emoji: '🎁', product: 'brochure', plan: ['Дүн эсвэл хувь', 'Хүчинтэй хугацаа', 'Нөхцөл — богино', 'Дугаар, холбоо барих'] },
  loyalty: { emoji: '☕', product: 'bizcard', plan: ['Шагнал (ж: 10 дахь кофе үнэгүй)', 'Тамганы нүднүүд', 'Хаяг, утас'] },
  ticket: { emoji: '🎟️', product: 'brochure', plan: ['Арга хэмжээ, огноо, цаг', 'Суудал, дугаар', 'Үнэ', 'Тасдах хэсэг'] },
  raffle: { emoji: '🎫', product: 'brochure', plan: ['Сугалааны нэр', 'Дугаар', 'Шагнал, тохирох огноо'] },
  bookmark: { emoji: '🔖', product: 'brochure', plan: ['Зураг эсвэл ишлэл', 'Лого, вэб'] },
  tabletent: { emoji: '🪧', product: 'brochure', plan: ['Гол мессеж', 'QR эсвэл вэб', 'Урамшуулал'] },
  hanger: { emoji: '🚪', product: 'brochure', plan: ['Мессеж (ж: «Битгий саад бол»)', 'Лого', 'Үйлчилгээ, утас'] },
  sticker: { emoji: '⭕', product: 'sticker', plan: ['Лого', 'Брэндийн нэр', 'Вэб эсвэл утас'] },
  label: { emoji: '🏷️', product: 'sticker', plan: ['Барааны нэр, жин/хэмжээ', 'Орц, найрлага', 'Хадгалах нөхцөл, хугацаа', 'Үйлдвэрлэгч, утас'] },
  hangtag: { emoji: '🧷', product: 'sticker', plan: ['Брэнд, лого', 'Барааны нэр, хэмжээ', 'Үнэ', 'Арчилгааны заавар'] },
  coaster: { emoji: '☕', product: 'brochure', plan: ['Лого', 'Уриа эсвэл урамшуулал', 'Вэб, сошиал'] },
  rollup: { emoji: '🧍', product: 'xstand', plan: ['Лого — дээд хэсэгт', 'Гол мессеж — нүдний түвшинд', '3–5 үйлчилгээ', 'Холбоо барих — доор (доод 15 см хөлд орно)'] },
  banner: { emoji: '▬', product: 'banner', plan: ['Богино, том гарчиг', 'Утас — алсаас харагдахаар том', 'Лого'] },
  magcover: { emoji: '📰', product: 'book', plan: ['Сэтгүүлийн нэр', 'Дугаар, огноо', 'Нүүрний зураг', 'Гол сэдвүүд'] },
  bookcover: { emoji: '📗', product: 'book', plan: ['Номын нэр', 'Зохиогч', 'Нүүрний зураг', 'Хэвлэлийн газар'] },
  bookwrap: { emoji: '📚', product: 'book', plan: ['Нүүр, нуруу, ар — номын нэр', 'Зохиогч', 'Ар талын тайлбар, ISBN'] },
  apparel: { emoji: '👕', product: 'tshirt', plan: ['Лого эсвэл уриа', 'Хэвлэх байрлал', 'Өнгө'] },
}

/** Тухайн бараанд (pricing type slug) тохирох загварын ангиллууд */
export const tplCatsFor = (product: string) => Object.entries(CAT_META).filter(([, m]) => m.product === product).map(([id]) => id)

/** Загварчлагчаас барааны хуудас руу дамжуулах эх файл (sessionStorage) */
export const PENDING_ARTWORK = 'bp-pending-artwork'
export type PendingArtwork = { product: string; files: { url: string; name: string; size: number }[]; note: string; template: string; at: number }
