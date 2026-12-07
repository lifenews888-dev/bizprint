/**
 * ХАМТЫН НОМ — ойн ном, ураг удмын ном, хамтын бүтээл/сэтгүүл.
 *   Олон хүн холбоосоор бичвэр, зургаа (тайлбартай) стандартын дагуу оруулж, систем номыг өөрөө хуудаслана:
 *   нүүр → байгууллагын удиртгал → агуулга → (ургийн мод) → бүлэг бүр: нээлтийн нүүр → нийтлэл/намтар/цомог урсгал →
 *   нэрийн индекс → хавсралт → тэмдэглэл → ар нүүр.
 *   Бичвэр 2 баганаар хуудас дамжин урсана; зураг бүр тайлбартай.
 */
import {
  applyMasters, backPage, coverPage, Ctx, mix, notesPage, orgPage, PT, wrap,
  INK, MUTED, RULE, type CatalogPage, type Geo, type LayoutOptions, type LayoutResult,
} from './layout'
import { placePhotos } from './photoMatch'
import { pageDims, type BookStyle, type BookType, type CatalogData, type CatalogGroup, type CatalogProduct } from './types'

/* ───────────── Номын төрлүүд ───────────── */
type Kind = 'article' | 'person' | 'album'
export interface BookPreset {
  name: string; hint: string; icon: string
  chapters: { name: string; kind: Kind; about: string }[]
  words_min: number; words_max: number; min_images: number
  /** Оролцогчийн маягтын нэршил */
  entry: string
}
export const BOOK_TYPES: Record<BookType, BookPreset> = {
  catalog: { name: 'Бүтээгдэхүүний каталог', hint: 'Бараа, үйлчилгээ — үнэ, код, QR', icon: '🛍', chapters: [], words_min: 0, words_max: 300, min_images: 2, entry: 'бараа' },
  anniversary: {
    name: 'Ойн ном', icon: '🎓', entry: 'хэсэг',
    hint: 'Сургууль, байгууллага, ангийн ой: түүх, удирдлага, багш, төгсөгчид, дурсамж, фото',
    words_min: 80, words_max: 1500, min_images: 1,
    chapters: [
      { name: 'Мэндчилгээ', kind: 'article', about: 'Удирдлага, хүндэт зочдын мэндчилгээ' },
      { name: 'Түүхэн замнал', kind: 'article', about: 'Үүсэл, хөгжил, он дарааллын үйл явдлууд' },
      { name: 'Удирдлагууд', kind: 'person', about: 'Үе үеийн удирдлагууд' },
      { name: 'Багш, ажилтнууд', kind: 'person', about: 'Хамт олон, ахмад багш нар' },
      { name: 'Төгсөгчид', kind: 'article', about: 'Он оны төгсөгчид, анги бүрийн танилцуулга' },
      { name: 'Дурсамж', kind: 'article', about: 'Төгсөгч, багш нарын дурсамж' },
      { name: 'Фото цомог', kind: 'album', about: 'Түүхэн болон дурсгалын зургууд' },
    ],
  },
  genealogy: {
    name: 'Ураг удмын ном', icon: '🌳', entry: 'хүн / хэсэг',
    hint: 'Ургийн мод, өвөг дээдэс, үе үеийн намтар, дурсамж — гэр бүл бүр өөрийн салбараа оруулна',
    words_min: 60, words_max: 2000, min_images: 1,
    chapters: [
      { name: 'Ургийн тухай', kind: 'article', about: 'Овог, нутаг, гарал үүсэл' },
      { name: 'Өвөг дээдэс', kind: 'person', about: 'Эртний өвөг дээдсийн намтар' },
      { name: 'Үе үеийн намтар', kind: 'person', about: 'Гэр бүл, үр хүүхэд, ач зээ нар' },
      { name: 'Дурсамж', kind: 'article', about: 'Ах дүү, үр хүүхдийн дурсамж' },
      { name: 'Фото цомог', kind: 'album', about: 'Гэр бүлийн түүхэн зургууд' },
    ],
  },
  anthology: {
    name: 'Хамтын ном, сэтгүүл', icon: '📖', entry: 'нийтлэл',
    hint: 'Олон зохиогчийн нийтлэл, ярилцлага, тайлан — бүлэг бүрт хариуцагч',
    words_min: 150, words_max: 3000, min_images: 1,
    chapters: [
      { name: 'Нийтлэл', kind: 'article', about: '' },
      { name: 'Ярилцлага', kind: 'article', about: '' },
      { name: 'Хүмүүс', kind: 'person', about: 'Онцлох хүмүүсийн танилцуулга' },
      { name: 'Фото', kind: 'album', about: '' },
    ],
  },
}
export const bookGroups = (t: BookType): CatalogGroup[] => BOOK_TYPES[t].chapters.map((c, i) => ({ code: String(i + 1).padStart(2, '0'), name: c.name, about: c.about, kind: c.kind }))
export const isBook = (d: { settings: { book?: BookType } }) => !!d.settings.book && d.settings.book !== 'catalog'

/** Хэсгийн мета мэдээлэл: зохиогч · албан тушаал · анги/он */
export function entryMeta(p: CatalogProduct): string {
  const a = p.attrs || {}
  return [a.author, a.position, a.class_of && `${a.class_of} оны төгсөгч`, a.year].filter(Boolean).join(' · ')
}
export const lifeYears = (p: CatalogProduct) => {
  const a = p.attrs || {}
  return a.born ? `${a.born}${a.died ? `–${a.died}` : ''}` : ''
}
const imagesOf = (p: CatalogProduct) => [p.image, ...(p.images || [])].map((src, i) => ({ src, cap: p.captions?.[i] || '', kind: p.photo_meta?.[i]?.ai?.kind || '', people: p.photo_meta?.[i]?.people || [] })).filter((x) => x.src)
/** Бусад хэсгийн зургуудаас энэ хүнийг «👤 Нүүрээр холбох»-оор тэмдэглэсэн зургууд */
const taggedOf = (all: CatalogProduct[], p: CatalogProduct) => all.filter((o) => o.id !== p.id).flatMap(imagesOf).filter((im) => im.people.includes(p.name.trim()))
const up = (s: string) => (s || '').toLocaleUpperCase('mn-MN')
export const normName = (s: string) => (s || '').toLowerCase().replace(/[.\s·-]+/g, '')

/* ───────────── Хэв маяг ───────────── */
export const BOOK_STYLES: Record<BookStyle, { name: string; hint: string; font: 'lora' | 'montserrat' | 'oswald' }> = {
  classic: { name: 'Сонгодог', hint: 'Цэвэр цагаан хуудас, сериф гарчиг, хагас нүүрний зураг', font: 'lora' },
  modern: { name: 'Орчин үеийн', hint: 'Бүтэн нүүрний зураг, том дугаар, зоримог гарчиг', font: 'montserrat' },
  heritage: { name: 'Дурсгалт', hint: 'Хуучны цаасан өнгө, жаазтай зураг, голлосон гарчиг — ой, ураг удамд', font: 'lora' },
}
export const PAPER = '#f6efdf'
const styleOf = (d: CatalogData): BookStyle => d.settings.book_style || 'classic'
/** Дурсгалт хэв маягт хуудас бүрт хуучны цаасан дэвсгэр */
function paper(c: Ctx, d: CatalogData, g: Geo) { if (styleOf(d) === 'heritage') c.rect(0, 0, g.W, g.H, PAPER, { bleed: true }) }
/** Голлосон чимэглэлийн зураас: ── ◆ ── */
function ornament(c: Ctx, cx: number, y: number, w: number, color: string) {
  c.line(cx - w / 2, y, cx - 3, y, color, 0.35); c.line(cx + 3, y, cx + w / 2, y, color, 0.35)
  c.rect(cx - 1.1, y - 1.1, 2.2, 2.2, color, { r: 0.3 })
}

/** Нурууны талын нэмэлт зай (мм) */
export const gutterOf = (g: Geo) => Math.round(Math.min(g.W, g.H) * 0.02 * 10) / 10 + 1
/** Хуудасны дугаар гадна буланд, номын нэр дотор талд; дурсгалт — голлосон «— 12 —» */
function folio(c: Ctx, data: CatalogData, g: Geo, n: number) {
  const { W, H, m, k } = g
  const y = H - m + 2.4
  const title = data.title || data.brand.name
  if (styleOf(data) === 'heritage') {
    c.text(m, y - 1.6, W - 2 * m, `— ${n} —`, 8 * k, { color: MUTED, align: 'center', max: 1 })
    return
  }
  const odd = n % 2 === 1
  c.line(m, y - 3.5, W - m, y - 3.5, RULE, 0.25)
  c.text(odd ? W - m - 20 : m, y - 1.6, 20, String(n), 8 * k, { bold: true, color: INK, align: odd ? 'right' : 'left', max: 1 })
  c.text(odd ? m : m + 22, y - 1.6, W - 2 * m - 44, title, 6.8 * k, { color: MUTED, align: odd ? 'left' : 'right', max: 1 })
}

/**
 * Мастер хуудасны толгой (хэв маяг бүрт өөр):
 *   сонгодог — гадна талд «02 · БҮЛЭГ», дотор талд номын нэр, нимгэн шугам;
 *   орчин үеийн — гадна ирмэгт бүлгийн өнгөт хавчуурга (дугаартай, тайралт хүртэл), том жижиг гарчиг;
 *   дурсгалт — голлосон бүлгийн нэр, чимэглэлтэй.
 */
function runningHead(c: Ctx, data: CatalogData, g: Geo, n: number, ci: number, head: string, L: number, w: number) {
  const { W, H, m, k } = g
  const odd = n % 2 === 1
  const accent = data.brand.primary || '#1f3a7a'
  const num = String(ci + 1).padStart(2, '0')
  const title = data.title || data.brand.name
  const st = styleOf(data)
  const y = m - 6.4
  if (st === 'heritage') {
    c.text(L, y, w, up(head), 6.6 * k, { color: mix(accent, '#000000', 0.1), align: 'center', max: 1 })
    ornament(c, L + w / 2, y + 4.4, 24 * k, mix(accent, PAPER, 0.3))
    return
  }
  if (st === 'modern') {
    // гадна ирмэгийн хавчуурга: бүлэг бүр өөр өндөрт — номын хажуугаас бүлгээ олно
    const th = Math.min(18, (H - 2 * m) / 9), ty = m + 8 + (ci % 8) * (th + 1.5), tw = 7
    c.rect(odd ? W - tw : 0, ty, tw, th, accent, { bleed: true })
    c.text(odd ? W - tw : 0, ty + th / 2 - 2.6 * k, tw, num, 7 * k, { bold: true, color: '#ffffff', align: 'center', max: 1 })
  }
  const outer = `${num} · ${up(head)}`
  // гадна тал (сондгойд баруун, тэгшид зүүн) — бүлэг; дотор тал — номын нэр
  c.text(L, y, w * 0.55, odd ? title : outer, 6.6 * k, { bold: !odd, color: odd ? MUTED : accent, max: 1 })
  c.text(L + w * 0.45, y, w * 0.55, odd ? outer : title, 6.6 * k, { bold: odd, color: odd ? accent : MUTED, align: 'right', max: 1 })
  c.line(L, m - 1.5, L + w, m - 1.5, st === 'modern' ? accent : RULE, st === 'modern' ? 0.5 : 0.25)
}

/* ───────────── Урсгал: хуудас дамжин бичих ───────────── */
class Flow {
  pages: CatalogPage[] = []
  c!: Ctx
  y = 0
  head = ''
  /** Бүлгийн дугаар (0-ээс) — мастер хуудасны хавчуурга, толгойд */
  ci = 0
  /** Сүүлд эхэлсэн хэсгийн нүүр */
  at = 0
  constructor(public data: CatalogData, public g: Geo, public opt: LayoutOptions, public start: number) {}
  get top() { return this.g.m + 6 }
  get bottom() { return this.g.H - this.g.m - 4 }
  /** Түүш (гутер): номын нурууны талын нэмэлт зай — сондгой нүүрэнд зүүн, тэгшид баруун */
  get gut() { return gutterOf(this.g) }
  get w() { return this.g.W - 2 * this.g.m - this.gut }
  /** Одоогийн хуудасны зүүн зах */
  get L() { const n = this.pages.length ? this.pages[this.pages.length - 1].n : this.start; return this.g.m + (n % 2 ? this.gut : 0) }
  get n() { return this.start + this.pages.length }
  newPage(running = true) {
    const c = new Ctx(this.opt.measure, this.data.settings.font)
    this.pages.push({ n: this.n, kind: 'products', title: this.head, els: c.els })
    this.c = c
    paper(c, this.data, this.g)
    if (running && this.head) runningHead(c, this.data, this.g, this.pages[this.pages.length - 1].n, this.ci, this.head, this.L, this.w)
    folio(c, this.data, this.g, this.pages[this.pages.length - 1].n)
    this.y = this.top
  }
  room() { return this.bottom - this.y }
  ensure(h: number) { if (this.room() < h) this.newPage() }
  /** Бичвэрийг 2 (эсвэл 1) баганаар хуудас дамжин урсгана */
  body(text: string, size: number, cols: number) {
    const { k } = this.g
    const gap = 6 * k
    const cw = (this.w - gap * (cols - 1)) / cols
    const lines = wrap(text.trim(), cw, size, false, 100000, this.opt.measure)
    const lh = size * PT * 1.5
    let i = 0
    while (i < lines.length) {
      if (this.room() < lh * 3) this.newPage()
      const per = Math.max(1, Math.floor(this.room() / lh))
      // багана бүрийг дүүргэнэ; бичвэр бага бол баганыг тэнцүүлнэ
      const left = lines.length - i
      const take = left <= per * cols ? Math.ceil(left / cols) : per
      let used = 0
      for (let col = 0; col < cols && i < lines.length; col++) {
        const chunk = lines.slice(i, i + take)
        while (chunk.length && chunk[0] === '') { chunk.shift(); i++ }
        if (!chunk.length) break
        this.c.els.push({ t: 'text', x: this.L + col * (cw + gap), y: this.y, w: cw, lines: chunk, size, lh, bold: false, color: '#1f2937', align: 'left' })
        used = Math.max(used, (chunk.length - 1) * lh + size * PT * 1.05)
        i += chunk.length
      }
      this.y += used + 3
      if (i < lines.length) this.newPage()
    }
  }
  /** Зураг + тайлбар (contain, саарал дэвсгэртэй) — эзэлсэн өндрийг буцаана */
  photo(x: number, w: number, h: number, src: string, cap: string) {
    const c = this.c, k = this.g.k, st = styleOf(this.data)
    if (st === 'heritage') {
      // цагаан хүрээтэй хуучны гэрэл зураг
      c.rect(x, this.y, w, h, '#ffffff', { stroke: '#d9ccb0', sw: 0.3 })
      c.image(x + 2.2, this.y + 2.2, w - 4.4, h - 4.4, src, 'cover')
    } else if (st === 'modern') c.image(x, this.y, w, h, src, 'cover')
    else c.image(x, this.y, w, h, src, 'contain', { bg: '#f3f4f6' })
    let hh = h + 1.6
    if (cap) hh += c.text(x, this.y + h + 1.6, w, cap, 7 * k, { color: MUTED, max: 2, align: st === 'heritage' ? 'center' : 'left' }) + 1
    return hh
  }
  /** Зургуудыг 2 баганаар (тайлбартай) */
  gallery(imgs: { src: string; cap: string }[], h: number, cols = 2) {
    const { k } = this.g
    const gap = 5 * k
    const cw = (this.w - gap * (cols - 1)) / cols
    for (let i = 0; i < imgs.length; i += cols) {
      // хуудасны үлдсэн зайд багтвал зургийг бага зэрэг жижигрүүлж, хоосон хуудас үүсгэхгүй
      const fit = this.room() - 12
      const rh = fit >= h ? h : fit >= h * 0.55 ? fit : (this.newPage(), h)
      let used = 0
      imgs.slice(i, i + cols).forEach((im, j) => { used = Math.max(used, this.photo(this.L + j * (cw + gap), cw, rh, im.src, im.cap)) })
      this.y += used + 4
    }
  }
}

/* ───────────── Хэсэг бүрийн зураглал ───────────── */
function article(f: Flow, p: CatalogProduct, accent: string, cols: number) {
  const { k } = f.g
  const imgs = imagesOf(p)
  // гарчиг ганцаараа хуудасны доод талд үлдэхгүй: гарчиг + гол зураг (эсвэл бичвэрийн эхлэл) багтах зай
  f.ensure(imgs[0] ? Math.min(f.w * 0.56, 120 * k) + 45 * k : 60 * k)
  f.at = f.n - 1 // хэсэг эхэлсэн нүүр (агуулга, индекст)
  const c = f.c
  const st = styleOf(f.data)
  const meta = entryMeta(p)
  if (st === 'heritage') {
    f.y += 2
    f.y += c.text(f.L, f.y, f.w, p.name, 18 * k, { h: true, max: 3, lh: 1.18, align: 'center' }) + 3
    ornament(c, f.L + f.w / 2, f.y, 40 * k, accent); f.y += 4
    if (meta) f.y += c.text(f.L, f.y, f.w, meta, 8.5 * k, { color: MUTED, max: 2, align: 'center' }) + 5
  } else if (st === 'modern') {
    f.y += c.text(f.L, f.y, f.w, up(f.head), 7.5 * k, { bold: true, color: accent, max: 1 }) + 1.5
    f.y += c.text(f.L, f.y, f.w, p.name, 21 * k, { h: true, max: 3, lh: 1.1 }) + 2.5
    if (meta) { c.rect(f.L, f.y + 0.4, 1.2, 8.5 * k * PT, accent); f.y += c.text(f.L + 3, f.y, f.w - 3, meta, 8.5 * k, { bold: true, color: INK, max: 2 }) + 4 }
  } else {
    c.rect(f.L, f.y, 14 * k, 1.1, accent)
    f.y += 4
    f.y += c.text(f.L, f.y, f.w, p.name, 17 * k, { h: true, max: 3, lh: 1.18 }) + 2
    if (meta) f.y += c.text(f.L, f.y, f.w, meta, 8.5 * k, { bold: true, color: accent, max: 2 }) + 4
    else f.y += 2
  }
  if (imgs[0] && imgs[0].kind === 'portrait' && f.w > 90) {
    // хөрөг зураг бүтэн өргөнөөр сунаж томрохгүй — голд нь хагас өргөнтэй
    const pw = f.w * 0.42
    f.y += f.photo(f.L + (f.w - pw) / 2, pw, Math.min(pw * 1.25, f.room() - 30), imgs[0].src, imgs[0].cap) + 4
  } else if (imgs[0]) f.y += f.photo(f.L, f.w, Math.max(40 * k, Math.min(f.w * 0.56, f.room() - 30)), imgs[0].src, imgs[0].cap) + 4
  // зураг бүрийг бичвэрийн тохирох догол мөрийн дараа: [зураг 2] тэмдэг эсвэл тайлбарын он/нэрээр
  const paras = (p.body || '').trim().split(/\n\s*\n/).filter((x) => x.trim())
  const plan = placePhotos(paras, imgs.map((x) => x.cap), imgs.length)
  const gh = Math.min(62 * k, f.w * 0.36)
  const inline = (idx: number[]) => {
    const ims = idx.map((i) => imgs[i])
    if (ims.length === 1) f.gallery(ims, Math.min(f.w * 0.5, 95 * k), 1)
    else f.gallery(ims, gh, cols > 2 ? 3 : 2)
  }
  let i0 = 0
  if (cols > 1 && plan.clean.length > 1 && plan.clean[0].length < 700) {
    // эхний догол мөр — бүтэн өргөнөөр, томоор (lead)
    f.ensure(20)
    f.y += f.c.text(f.L, f.y, f.w, plan.clean[0], 10.6 * k, { color: '#374151', lh: 1.5, max: 12 }) + 4
    if (plan.after.has(0)) inline(plan.after.get(0)!)
    i0 = 1
  }
  let chunk: string[] = []
  for (let i = i0; i < plan.clean.length; i++) {
    chunk.push(plan.clean[i])
    if (plan.after.has(i)) { f.body(chunk.join('\n\n'), 9.4 * k, cols); chunk = []; inline(plan.after.get(i)!) }
  }
  if (chunk.length) f.body(chunk.join('\n\n'), 9.4 * k, cols)
  if (plan.rest.length) f.gallery(plan.rest.map((i) => imgs[i]), gh, cols > 2 ? 3 : 2)
  f.y += 8 * k
}

function person(f: Flow, p: CatalogProduct, accent: string, cols: number) {
  const { k } = f.g
  const a = p.attrs || {}
  const imgs = imagesOf(p)
  const pw = 36 * k, ph = 46 * k
  f.ensure(ph + 26)
  f.at = f.n - 1 // хэсэг эхэлсэн нүүр (агуулга, индекст)
  const c = f.c
  const x0 = f.L, tx = x0 + (imgs[0] ? pw + 6 * k : 0), tw = f.w - (tx - x0)
  const y0 = f.y
  if (imgs[0]) {
    if (styleOf(f.data) === 'heritage') { c.rect(x0 - 1.6, y0 - 1.6, pw + 3.2, ph + 3.2, '#ffffff', { stroke: '#d9ccb0', sw: 0.3 }); c.image(x0, y0, pw, ph, imgs[0].src, 'cover') }
    else c.image(x0, y0, pw, ph, imgs[0].src, 'cover', { bg: '#f3f4f6', r: styleOf(f.data) === 'modern' ? 0 : 1.5 })
    if (imgs[0].cap) c.text(x0, y0 + ph + 1.2, pw, imgs[0].cap, 6.3 * k, { color: MUTED, max: 2 })
  }
  let y = y0
  if (a.gen) y += c.text(tx, y, tw, `${a.gen}-р үе`, 7.5 * k, { bold: true, color: accent, max: 1 }) + 1.5
  y += c.text(tx, y, tw, p.name, 15 * k, { h: true, max: 2, lh: 1.15 }) + 1.5
  const yrs = lifeYears(p)
  if (yrs) y += c.text(tx, y, tw, yrs + (a.birthplace ? ` · ${a.birthplace}` : ''), 9 * k, { bold: true, color: MUTED, max: 1 }) + 3
  const rows: [string, string | undefined][] = [['Эцэг', a.father], ['Эх', a.mother], ['Гэр бүл', a.spouse], ['Мэргэжил, ажил', a.occupation || a.position]]
  for (const [l, v] of rows) {
    if (!v) continue
    c.text(tx, y, 26 * k, l, 8 * k, { color: MUTED, max: 1 })
    y += c.text(tx + 26 * k, y, tw - 26 * k, v, 8 * k, { bold: true, max: 2 }) + 1.4
  }
  f.y = Math.max(y, y0 + ph + (imgs[0]?.cap ? 7 : 0)) + 5
  if (p.body) f.body(p.body, 9.2 * k, cols)
  const more = [...imgs.slice(1), ...taggedOf(f.data.products, p).slice(0, 3)]
  if (more.length) f.gallery(more, Math.min(52 * k, f.w * 0.3), 3)
  c.line(f.L, f.y, f.L + f.w, f.y, RULE, 0.3)
  f.y += 7 * k
}

function album(f: Flow, p: CatalogProduct, accent: string) {
  const { k } = f.g
  const imgs = imagesOf(p)
  f.ensure(80 * k)
  f.at = f.n - 1 // хэсэг эхэлсэн нүүр (агуулга, индекст)
  f.y += f.c.text(f.L, f.y, f.w, p.name, 14 * k, { h: true, max: 2 }) + 1.5
  const meta = entryMeta(p)
  if (meta) f.y += f.c.text(f.L, f.y, f.w, meta, 8 * k, { bold: true, color: accent, max: 1 }) + 2
  if (p.body) f.y += f.c.text(f.L, f.y, f.w, p.body, 9 * k, { color: '#374151', max: 6, lh: 1.45 }) + 4
  if (imgs[0]) { f.ensure(f.w * 0.6 + 10); f.y += f.photo(f.L, f.w, f.w * 0.6, imgs[0].src, imgs[0].cap) + 4 }
  if (imgs.length > 1) { const rest = imgs.slice(1), cols = rest.length % 3 === 0 ? 3 : 2; f.gallery(rest, f.w * (cols === 3 ? 0.24 : 0.34), cols) }
  f.y += 6 * k
}

/* ───────────── Ургийн мод ───────────── */
interface TNode { p: CatalogProduct; kids: TNode[]; x: number; d: number; w: number }
export function familyForest(persons: CatalogProduct[]) {
  const byName = new Map(persons.map((p) => [normName(p.name), p]))
  const parentOf = (p: CatalogProduct) => {
    const a = p.attrs || {}
    return byName.get(normName(a.father || '')) || byName.get(normName(a.mother || ''))
  }
  const nodes = new Map<string, TNode>(persons.map((p) => [p.id, { p, kids: [], x: 0, d: 0, w: 1 }]))
  const roots: TNode[] = []
  for (const p of persons) {
    const par = parentOf(p)
    const n = nodes.get(p.id)!
    if (par && par.id !== p.id) nodes.get(par.id)!.kids.push(n)
    else roots.push(n)
  }
  // эхнэр/нөхөр нь тусдаа бичигдсэн ч эцэг эхгүй бол модонд хос болгож нэгтгэнэ
  const spouseOnly = new Set(roots.filter((r) => !r.kids.length && persons.some((q) => normName(q.attrs?.spouse || '') === normName(r.p.name) && parentOf(q))).map((r) => r.p.id))
  const forest = roots.filter((r) => !spouseOnly.has(r.p.id))
  const born = (n: TNode) => parseInt(n.p.attrs?.born || '9999', 10) || 9999
  const sort = (n: TNode, d: number) => { n.d = d; n.kids.sort((a, b) => born(a) - born(b)); n.kids.forEach((k) => sort(k, d + 1)); n.w = n.kids.length ? n.kids.reduce((s, k) => s + k.w, 0) : 1 }
  forest.sort((a, b) => born(a) - born(b)).forEach((r) => sort(r, 0))
  return forest.filter((r) => r.kids.length || forest.length === 1)
}

function treePages(data: CatalogData, g: Geo, opt: LayoutOptions, persons: CatalogProduct[], start: number, accent: string): CatalogPage[] {
  const forest = familyForest(persons)
  if (!forest.length) return []
  const pages: CatalogPage[] = []
  const { W, H, m, k } = g
  // том модыг тусдаа нүүрэнд; жижгүүдийг нийлүүлж нэг нүүрэнд багтаана
  const groups: TNode[][] = []
  let cur: TNode[] = [], cw = 0
  for (const r of forest) {
    if (cur.length && cw + r.w > 14) { groups.push(cur); cur = []; cw = 0 }
    cur.push(r); cw += r.w
  }
  if (cur.length) groups.push(cur)
  for (const grp of groups) {
    const c = new Ctx(opt.measure, data.settings.font)
    paper(c, data, g)
    const n = start + pages.length
    let y = m
    y += c.text(m, y, W - 2 * m, 'Ургийн мод', 20 * k, { h: true, max: 1 }) + 2
    c.rect(m, y, 16 * k, 1.1, accent); y += 6
    const leaves = grp.reduce((s, r) => s + r.w, 0)
    const depth = Math.max(...grp.map(function dep(n: TNode): number { return 1 + Math.max(0, ...n.kids.map(dep)) }))
    const aw = W - 2 * m, ah = H - m - 14 - y
    const slot = aw / leaves
    const bw = Math.min(40 * k, slot - 2.5), bh = Math.min(17 * k, ah / depth - 7)
    const vy = Math.min(bh + 14, ah / depth)
    const fs = Math.max(4.6, Math.min(8.5 * k, bw * 0.22))
    let lx = m
    const place = (nd: TNode) => {
      if (!nd.kids.length) { nd.x = lx + slot / 2; lx += slot }
      else { nd.kids.forEach(place); nd.x = (nd.kids[0].x + nd.kids[nd.kids.length - 1].x) / 2 }
    }
    grp.forEach(place)
    const draw = (nd: TNode) => {
      const bx = nd.x - bw / 2, by = y + nd.d * vy
      const col = mix(accent, '#ffffff', Math.min(0.85, nd.d * 0.22))
      c.rect(bx, by, bw, bh, '#ffffff', { r: 1.6, stroke: col, sw: 0.5 })
      c.rect(bx, by, bw, 1.3, nd.d === 0 ? accent : col)
      let ty = by + 2.4
      ty += c.text(bx + 1.2, ty, bw - 2.4, nd.p.name, fs, { bold: true, align: 'center', max: 2, lh: 1.1 }) + 0.5
      const yrs = lifeYears(nd.p)
      if (yrs) ty += c.text(bx + 1.2, ty, bw - 2.4, yrs, fs * 0.82, { color: MUTED, align: 'center', max: 1 })
      if (nd.p.attrs?.spouse && ty + fs * 0.82 * PT < by + bh) c.text(bx + 1.2, ty + 0.3, bw - 2.4, '♥ ' + nd.p.attrs.spouse, fs * 0.78, { color: accent, align: 'center', max: 1 })
      if (nd.kids.length) {
        const my = by + bh + (vy - bh) / 2
        c.line(nd.x, by + bh, nd.x, my, MUTED, 0.3)
        c.line(nd.kids[0].x, my, nd.kids[nd.kids.length - 1].x, my, MUTED, 0.3)
        for (const kd of nd.kids) { c.line(kd.x, my, kd.x, y + kd.d * vy, MUTED, 0.3); draw(kd) }
      }
    }
    grp.forEach(draw)
    folio(c, data, g, n)
    pages.push({ n, kind: 'intro', title: 'Ургийн мод', els: c.els })
  }
  return pages
}

/* ───────────── Үндсэн хуудаслалт ───────────── */
export function layoutBook(data: CatalogData, g: Geo, opt: LayoutOptions): LayoutResult {
  const { W, H, m, k } = g
  const size = pageDims(data.settings).label
  const accent = data.brand.primary || '#1f3a7a'
  // баганын өргөн ≈ 60–90 мм байхаар: жижиг номд 1, A4/B5-д 2, хэвтээ альбомд 3
  const inner = W - 2 * m - gutterOf(g)
  const cols = inner >= 230 ? 3 : inner >= 118 ? 2 : 1
  const st = data.settings
  const org = st.org
  const orgFront = (org?.front || []).filter((i) => org.pages[i])
  const orgEnd = (org?.end || []).filter((i) => org.pages[i])
  // бүлгүүд: тохиргооны дарааллаар; бүлэггүй хэсгүүд «Бусад»
  const groups = (st.groups?.length ? st.groups : bookGroups(st.book === 'catalog' ? 'anthology' : st.book))
  const chapters = groups.map((gr) => ({ gr, items: data.products.filter((p) => p.group === gr.code || (!p.group && p.category === gr.name)) }))
  const rest = data.products.filter((p) => !chapters.some((ch) => ch.items.includes(p)))
  if (rest.length) chapters.push({ gr: { code: 'zz', name: 'Бусад' }, items: rest })
  const used = chapters.filter((ch) => ch.items.length)
  const persons = data.products.filter((p) => p.kind === 'person')

  const build = (tocPages: number) => {
    const pages: CatalogPage[] = [coverPage(data, g, opt)]
    orgFront.forEach((i) => pages.push(orgPage(data, g, i, pages.length + 1, 'intro', 'Удиртгал')))
    const tocAt = pages.length
    for (let i = 0; i < tocPages; i++) pages.push({ n: pages.length + 1, kind: 'intro', title: 'Агуулга', els: [] })
    // ургийн мод зөвхөн ураг удмын номд
    const tree = st.book === 'genealogy' ? treePages(data, g, opt, persons, pages.length + 1, accent) : []
    pages.push(...tree)
    const toc: { title: string; page: number; sub?: boolean }[] = []
    const pageOf = new Map<string, number>()
    if (tree.length) toc.push({ title: 'Ургийн мод', page: tree[0].n })
    used.forEach((ch, ci) => {
      const n = pages.length + 1
      pages.push(opener(data, g, opt, n, ch.gr, ci, ch.items, accent))
      toc.push({ title: ch.gr.name, page: n })
      const f = new Flow(data, g, opt, pages.length + 1)
      f.head = ch.gr.name
      f.ci = ci
      f.newPage()
      for (const p of ch.items) {
        if (p.kind === 'person') person(f, p, accent, cols)
        else if (p.kind === 'album') album(f, p, accent)
        else article(f, p, accent, cols)
        const at = f.at
        toc.push({ title: p.name + (p.kind === 'person' && lifeYears(p) ? ` (${lifeYears(p)})` : ''), page: at, sub: true })
        pageOf.set(p.id, at)
        // вэб үзүүлэгчид хайлт: хэсэг аль нүүрүүдэд байгааг
        for (const pg of f.pages) if (pg.n >= at && pg.n <= f.n - 1) (pg.items ||= []).push(p.id)
      }
      pages.push(...f.pages)
    })
    // нэрийн индекс
    const names = new Map<string, Set<number>>()
    const addName = (nm: string | undefined, pg: number) => { const s = (nm || '').trim(); if (s.length > 1) { if (!names.has(s)) names.set(s, new Set()); names.get(s)!.add(pg) } }
    for (const ch of used) for (const p of ch.items) {
      const pg = pageOf.get(p.id) || 0
      if (p.kind === 'person') addName(p.name, pg)
      addName(p.attrs?.author, pg)
    }
    if (names.size) {
      const idx = indexPages(data, g, opt, pages.length + 1, [...names.entries()].sort((a, b) => a[0].localeCompare(b[0], 'mn')), accent)
      toc.push({ title: 'Нэрийн индекс', page: idx[0].n })
      pages.push(...idx)
    }
    orgEnd.forEach((i) => pages.push(orgPage(data, g, i, pages.length + 1, 'notes', 'Хавсралт')))
    const pad = opt.pad4 !== false ? (4 - ((pages.length + 1) % 4)) % 4 : 0
    for (let i = 0; i < pad; i++) pages.push(notesPage(data, g, opt, pages.length + 1))
    pages.push(backPage(data, g, opt, pages.length + 1))
    return { pages, toc, tocAt }
  }
  const rowsPer = Math.floor((H - 2 * m - 30) / (6.2 * k))
  let r = build(1)
  const need = Math.max(1, Math.ceil(r.toc.length / rowsPer))
  if (need !== 1) r = build(need)
  const tocPgs = contentsPages(data, g, opt, r.tocAt + 1, r.toc, rowsPer, accent)
  r.pages.splice(r.tocAt, tocPgs.length, ...tocPgs)
  return { size, w: W, h: H, pages: applyMasters(data, g, r.pages), toc: r.toc.filter((t) => !t.sub).map(({ title, page }) => ({ title, page })) }
}

function opener(data: CatalogData, g: Geo, opt: LayoutOptions, n: number, gr: CatalogGroup, ci: number, items: CatalogProduct[], accent: string): CatalogPage {
  const st = styleOf(data)
  if (st === 'modern') return openerModern(data, g, opt, n, gr, ci, items, accent)
  if (st === 'heritage') return openerHeritage(data, g, opt, n, gr, ci, items, accent)
  const c = new Ctx(opt.measure, data.settings.font)
  const { W, H, m, k } = g
  const imgs = items.flatMap(imagesOf).slice(0, 3)
  const band = H * 0.46
  if (imgs[0]) {
    c.image(0, 0, W, band, imgs[0].src, 'cover', { bleed: true })
    c.rect(0, band - 3, W, 3, accent, { bleed: true })
  } else c.rect(0, 0, W, band, mix(accent, '#ffffff', 0.9), { bleed: true })
  let y = band + 16 * k
  c.text(m, y, 40 * k, String(ci + 1).padStart(2, '0'), 44 * k, { h: true, color: accent, max: 1 })
  y += 44 * k * PT * 1.1
  y += c.text(m, y, W - 2 * m, gr.name, 26 * k, { h: true, max: 2, lh: 1.12 }) + 4
  c.rect(m, y, 18 * k, 1.2, accent); y += 6
  if (gr.about) y += c.text(m, y, W * 0.7, gr.about, 11 * k, { color: MUTED, max: 4, lh: 1.4 }) + 5
  const cnt = items.length
  const kind = items[0]?.kind
  c.text(m, y, W - 2 * m, `${cnt} ${kind === 'person' ? 'хүний намтар' : kind === 'album' ? 'цомог' : 'нийтлэл, дурсамж'}`, 9 * k, { bold: true, color: accent, max: 1 })
  if (imgs[1]) {
    const s = 34 * k
    imgs.slice(1, 3).forEach((im, i) => c.image(W - m - s - i * (s + 4), H - m - 14 - s, s, s, im.src, 'cover', { r: 1.5 }))
  }
  folio(c, data, g, n)
  return { n, kind: 'intro', title: gr.name, els: c.els }
}

/** Нээлтийн зураг: хөрөг биш (нийтлэл, цомгийн) зургийг түрүүлж */
const WIDE = ['building', 'landscape', 'group', 'event']
const openerImg = (items: CatalogProduct[]) => {
  const all = [...items.filter((p) => p.kind !== 'person'), ...items.filter((p) => p.kind === 'person')].flatMap(imagesOf)
  // бүлгийн нээлтэд: AI-аар барилга/байгаль/бүлэг/арга хэмжээ гэж танигдсан зургийг илүүд үзнэ (хөрөг, баримт бичгээс)
  return all.find((im) => WIDE.includes(im.kind)) || all.find((im) => im.kind !== 'portrait' && im.kind !== 'document') || all[0]
}
const countText = (items: CatalogProduct[]) => { const kd = items[0]?.kind; return `${items.length} ${kd === 'person' ? 'хүний намтар' : kd === 'album' ? 'цомог' : 'нийтлэл, дурсамж'}` }

/** Орчин үеийн: бүтэн нүүрний зураг, доороо бараан, том цагаан дугаар */
function openerModern(data: CatalogData, g: Geo, opt: LayoutOptions, n: number, gr: CatalogGroup, ci: number, items: CatalogProduct[], accent: string): CatalogPage {
  const c = new Ctx(opt.measure, data.settings.font)
  const { W, H, m, k } = g
  const img = openerImg(items)
  if (img) c.image(0, 0, W, H, img.src, 'cover', { bleed: true })
  else c.rect(0, 0, W, H, accent, { bleed: true })
  // доороос дээш бараан болох давхарга
  const steps = 36, y0 = H * 0.38
  for (let i = 0; i < steps; i++) c.rect(0, y0 + (i * (H - y0)) / steps, W, H - (y0 + (i * (H - y0)) / steps), '#000000', { opacity: 0.045, bleed: true })
  let y = H * 0.58
  c.text(m, y, W - 2 * m, String(ci + 1).padStart(2, '0'), 88 * k, { h: true, color: '#ffffff', max: 1 })
  y += 88 * k * PT * 1.0
  c.rect(m, y, 22 * k, 1.6, accent); y += 6
  y += c.text(m, y, W - 2 * m, up(gr.name), 30 * k, { h: true, color: '#ffffff', max: 2, lh: 1.08 }) + 4
  if (gr.about) y += c.text(m, y, W * 0.72, gr.about, 11 * k, { color: '#e5e7eb', max: 3, lh: 1.4 }) + 4
  c.text(m, y, W - 2 * m, countText(items), 9 * k, { bold: true, color: '#ffffff', max: 1 })
  c.text(W - m - 20, H - m + 0.4, 20, String(n), 7.5 * k, { color: '#ffffff', align: 'right', bold: true, max: 1 })
  return { n, kind: 'intro', title: gr.name, els: c.els }
}

/** Дурсгалт: хуучны цаас, голлосон гарчиг, чимэглэл, жаазтай зураг */
function openerHeritage(data: CatalogData, g: Geo, opt: LayoutOptions, n: number, gr: CatalogGroup, ci: number, items: CatalogProduct[], accent: string): CatalogPage {
  const c = new Ctx(opt.measure, data.settings.font)
  const { W, H, m, k } = g
  paper(c, data, g)
  // давхар хүрээ
  c.rect(m - 6, m - 6, W - 2 * m + 12, H - 2 * m + 12, PAPER, { stroke: mix(accent, PAPER, 0.35), sw: 0.6 })
  c.rect(m - 4, m - 4, W - 2 * m + 8, H - 2 * m + 8, PAPER, { stroke: mix(accent, PAPER, 0.6), sw: 0.25 })
  const cx = W / 2
  let y = H * 0.14
  c.text(m, y, W - 2 * m, `БҮЛЭГ ${String(ci + 1).padStart(2, '0')}`, 9 * k, { bold: true, color: accent, align: 'center', max: 1 })
  y += 9
  ornament(c, cx, y, 60 * k, accent); y += 8
  y += c.text(m + 8, y, W - 2 * m - 16, gr.name, 30 * k, { h: true, align: 'center', max: 2, lh: 1.12 }) + 4
  if (gr.about) y += c.text(m + 16, y, W - 2 * m - 32, gr.about, 11 * k, { color: MUTED, align: 'center', max: 3, lh: 1.45 }) + 6
  const img = openerImg(items)
  if (img) {
    const pw = (W - 2 * m) * 0.72, ph = Math.min(pw * 0.72, H - m - 30 - y)
    const px = cx - pw / 2
    c.rect(px - 3, y + 2, pw + 6, ph + 6, '#ffffff', { stroke: '#d9ccb0', sw: 0.35 })
    c.image(px, y + 5, pw, ph, img.src, 'cover')
    y += ph + 12
    if (img.cap) y += c.text(m, y, W - 2 * m, img.cap, 8 * k, { color: MUTED, align: 'center', max: 1 }) + 4
  }
  ornament(c, cx, H - m - 14, 30 * k, accent)
  c.text(m, H - m - 10, W - 2 * m, countText(items), 8.5 * k, { color: accent, bold: true, align: 'center', max: 1 })
  return { n, kind: 'intro', title: gr.name, els: c.els }
}

function contentsPages(data: CatalogData, g: Geo, opt: LayoutOptions, start: number, toc: { title: string; page: number; sub?: boolean }[], rowsPer: number, accent: string): CatalogPage[] {
  const out: CatalogPage[] = []
  const { W, m, k } = g
  for (let p = 0; p * rowsPer < toc.length || p === 0; p++) {
    const c = new Ctx(opt.measure, data.settings.font)
    paper(c, data, g)
    let y = m
    if (p === 0) { y += c.text(m, y, W - 2 * m, 'Агуулга', 22 * k, { h: true, max: 1 }) + 2; c.rect(m, y, 16 * k, 1.1, accent); y += 8 }
    for (const t of toc.slice(p * rowsPer, (p + 1) * rowsPer)) {
      const x = t.sub ? m + 7 * k : m
      const sz = (t.sub ? 8.6 : 10.5) * k
      if (!t.sub) y += 2
      c.text(x, y, W - m - x - 14, t.title, sz, { bold: !t.sub, color: t.sub ? '#374151' : INK, max: 1 })
      c.text(W - m - 14, y, 14, String(t.page), sz, { bold: !t.sub, color: t.sub ? MUTED : accent, align: 'right', max: 1 })
      y += 6.2 * k * (t.sub ? 0.85 : 1)
    }
    const n = start + out.length
    folio(c, data, g, n)
    out.push({ n, kind: 'intro', title: 'Агуулга', els: c.els })
  }
  return out
}

function indexPages(data: CatalogData, g: Geo, opt: LayoutOptions, start: number, rows: [string, Set<number>][], accent: string): CatalogPage[] {
  const out: CatalogPage[] = []
  const { W, H, m, k } = g
  const lh = 5.2 * k, gap = 8
  const cw = (W - 2 * m - gap) / 2
  let i = 0
  while (i < rows.length || !out.length) {
    const c = new Ctx(opt.measure, data.settings.font)
    paper(c, data, g)
    let y0 = m
    if (!out.length) { y0 += c.text(m, y0, W - 2 * m, 'Нэрийн индекс', 20 * k, { h: true, max: 1 }) + 2; c.rect(m, y0, 16 * k, 1.1, accent); y0 += 7 }
    const per = Math.floor((H - m - 12 - y0) / lh)
    let last = ''
    for (let col = 0; col < 2; col++) {
      let y = y0
      for (let r = 0; r < per && i < rows.length; r++, i++) {
        const [nm, pgs] = rows[i]
        const L = nm[0]?.toLocaleUpperCase('mn-MN') || ''
        if (L !== last) { last = L; c.text(m + col * (cw + gap), y, cw, L, 9 * k, { bold: true, color: accent, max: 1 }); y += lh; r++ }
        c.text(m + col * (cw + gap), y, cw - 18, nm, 8 * k, { max: 1 })
        c.text(m + col * (cw + gap) + cw - 18, y, 18, [...pgs].sort((a, b) => a - b).join(', '), 8 * k, { color: MUTED, align: 'right', max: 1 })
        y += lh
      }
    }
    const n = start + out.length
    folio(c, data, g, n)
    out.push({ n, kind: 'notes', title: 'Нэрийн индекс', els: c.els })
    if (!rows.length) break
  }
  return out
}
