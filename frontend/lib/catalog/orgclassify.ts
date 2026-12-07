/**
 * Байгууллагын батлагдсан загварын PDF-ийн хуудас бүрийг бичвэр, чиглэлээр нь танин үүрэг санал болгоно.
 * Санал зөвхөн туслах — хэрэглэгч өөрчилж болно.
 */
import type { OrgDesign, OrgPage, OrgPageHint } from './types'
import { EMPTY_TPL } from './types'

export const HINT_LABEL: Record<OrgPageHint, string> = {
  plan: 'Лавлах / төлөвлөгөө',
  cover: 'Нүүр',
  front: 'Удиртгал',
  contents: 'Агуулга',
  about: 'Каталогийн тухай',
  intro: 'Аймаг/дүүргийн танилцуулга',
  product: 'Бүтээгдэхүүний нүүр',
  featured: 'Онцлох бүтээгдэхүүний нүүр',
  index: 'Индекс',
  back: 'Ар нүүр',
  other: 'Бусад',
}

/** Үгийн доторх зайг (У Л А А Н) арилгаж, жижиг үсгээр */
export function normText(s: string) {
  return s.replace(/(?<=^|\s)(\S)\s(?=\S(\s|$))/g, '$1').replace(/\s+/g, ' ').trim().toLowerCase()
}

export function classifyPage(raw: string, p: { w: number; h: number }, i: number, total: number): { hint: OrgPageHint; why: string } {
  const t = normText(raw)
  const head = t.slice(0, 260)
  const codes = (t.match(/\b\d{2}-\d{3}\b/g) || []).length
  if (p.w > p.h * 1.05) return { hint: 'plan', why: 'Хэвтээ хуудас — төлөвлөгөө, лавлах мэдээлэл' }
  if (/төлөвлөгөө|хуваарь|үндсэн үзүүлэлт|техникийн шаардлага/.test(head)) return { hint: 'plan', why: 'Төлөвлөгөө, үзүүлэлтийн хуудас' }
  if (/индекс/.test(head)) return { hint: 'index', why: '«Индекс» гарчигтай — систем бодит мэдээллээр гаргана' }
  if (/(^|\s)агуулга(\s|$)/.test(head)) return { hint: 'contents', why: '«Агуулга» — систем хуудасны дугаартай гаргана' }
  if (/мэндчилгээ|мэндийг дэвшүүл/.test(head)) return { hint: 'front', why: '«Мэндчилгээ» хуудас' }
  if (/каталогийн тухай/.test(head)) return { hint: 'about', why: '«Каталогийн тухай» — тоон мэдээллийг систем бодитоор гаргана' }
  if (/холбоо барих/.test(t) && i >= total - 2) return { hint: 'back', why: 'Сүүлийн хуудас, «Холбоо барих»' }
  if (codes >= 1 && /онцлох/.test(head)) return { hint: 'featured', why: 'Онцлох бүтээгдэхүүний хуудас' }
  if (codes >= 3 || (codes >= 2 && /₮|үнэ/.test(t))) return { hint: 'product', why: `${codes} бүтээгдэхүүний код, үнэ — бараа байрлах хуудас` }
  if (/(дүүрэг|аймаг)/.test(t) && /(ххүг|ххүх|үйлдвэрлэгч)/.test(t)) return { hint: 'intro', why: 'Аймаг/дүүргийн нэр, ХХҮГ, үйлдвэрлэгчийн тоо' }
  if (/каталог/.test(t) && t.length < 700 && i < total / 2) return { hint: 'cover', why: '«Каталог» гарчигтай, бичвэр цөөн' }
  if (i === total - 1) return { hint: 'back', why: 'Сүүлийн хуудас' }
  return { hint: 'other', why: '' }
}

/** Саналуудаар үүрэг оноох. Одоо оноосон үүргийг дарахгүй — зөвхөн хоосныг бөглөнө (force бол бүгдийг шинээр) */
export function applyHints(o: OrgDesign, force = false): OrgDesign {
  const pages = o.pages
  const n: OrgDesign = force
    ? { ...o, cover: -1, back: -1, front: [], end: [], master_odd: -1, master_even: -1, product_tpl: { ...EMPTY_TPL }, intro_tpl: { ...EMPTY_TPL } }
    : { ...o, front: [...o.front] }
  const used = new Set<number>([n.cover, n.back, n.master_odd, n.master_even, n.product_tpl.page, n.intro_tpl.page, ...n.front, ...n.end].filter((x) => x >= 0))
  const free = (i: number) => !used.has(i)
  const first = (h: OrgPageHint) => pages.findIndex((p, i) => p.hint === h && free(i))
  const take = (i: number) => { used.add(i); return i }
  if (n.cover < 0) { const i = first('cover'); if (i >= 0) n.cover = take(i) }
  if (n.back < 0) { const i = pages.map((p) => p.hint).lastIndexOf('back'); if (i >= 0 && free(i)) n.back = take(i) }
  if (n.product_tpl.page < 0) { const i = first('product'); if (i >= 0) n.product_tpl = { ...n.product_tpl, ...(pages[i].auto || {}), page: take(i) } }
  if (n.intro_tpl.page < 0) { const i = first('intro'); if (i >= 0) n.intro_tpl = { ...n.intro_tpl, ...(pages[i].auto || {}), page: take(i) } }
  pages.forEach((p, i) => { if (p.hint === 'front' && free(i)) n.front.push(take(i)) })
  n.front.sort((a, b) => a - b)
  return n
}

/** Үүргийн эсрэг анхааруулга: жишээ агуулгатай хуудсыг мастер, удиртгал болгосон гэх мэт */
export function roleWarning(p: OrgPage | undefined, role: string): string {
  const h = p?.hint
  if (!h) return ''
  if ((role === 'master_odd' || role === 'master_even') && h !== 'other')
    return `Энэ хуудсанд ${HINT_LABEL[h].toLowerCase()}ийн агуулга байна — мастер бол хоосон хүрээтэй хуудас байх ёстой, эс тэгвээс бараа давхарлана.`
  if ((role === 'front' || role === 'end') && (h === 'product' || h === 'featured' || h === 'intro'))
    return 'Жишээ бараа, аймгийн хуудсыг удиртгал болговол жишээ мэдээлэл яг байгаагаараа хэвлэгдэнэ. «Загвар» үүрэг сонгоно уу.'
  if ((role === 'front' || role === 'end') && (h === 'contents' || h === 'about' || h === 'index'))
    return 'Систем энэ хуудсыг бодит мэдээллээр өөрөө гаргадаг — хоёр давхар гарна.'
  if (role === 'cover' && h !== 'cover') return 'Нүүрний хуудас мөн эсэхийг шалгана уу.'
  return ''
}
