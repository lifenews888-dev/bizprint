import { describe, expect, it } from 'vitest'
import { badgeOf, COVER_STYLES, coverTexts, fmtPrice, gridOf, layoutCatalog, layoutCover, onColor, wrap, type Measure } from './layout'
import { normalizeCatalog, type CatalogData } from './types'

const measure: Measure = (s, pt, bold) => s.length * pt * 0.3528 * (bold ? 0.6 : 0.55)

function data(n: number, over: Partial<CatalogData['settings']> = {}, cats = ['Цай', 'Кофе']): CatalogData {
  return normalizeCatalog({
    title: 'Тест каталог',
    brand: { name: 'Хүнсний дэлгүүр', primary: '#d9531f', about: 'Бид 2010 оноос хойш...', phone: '99112233', website: 'https://shop.mn' } as CatalogData['brand'],
    products: Array.from({ length: n }, (_, i) => ({
      id: `p${i}`, sku: `SKU${i}`, name: `Бүтээгдэхүүн ${i + 1}`, price: 1000 * (i + 1), old_price: null, unit: 'ш',
      category: cats[i % cats.length] ?? '', description: 'Тайлбар '.repeat(20), image: '',
    })),
    settings: { template: 'classic', size: 'A4', show_prices: true, currency: '₮', footer: '', ...over },
  })
}

describe('wrap', () => {
  it('үгээр таслана', () => {
    const lines = wrap('нэг хоёр гурав дөрөв тав зургаа', 20, 10, false, 9, measure)
    expect(lines.length).toBeGreaterThan(1)
    for (const l of lines) expect(measure(l, 10, false)).toBeLessThanOrEqual(20.01)
  })
  it('мөрийн хязгаар хэтэрвэл «…» тавина', () => {
    const lines = wrap('a '.repeat(200), 20, 10, false, 2, measure)
    expect(lines).toHaveLength(2)
    expect(lines[1].endsWith('…')).toBe(true)
    expect(measure(lines[1], 10, false)).toBeLessThanOrEqual(20.01)
  })
  it('урт үгийг тэмдэгтээр хуваана', () => {
    const lines = wrap('ааааааааааааааааааааааааааааааааааааааааа', 10, 10, false, 20, measure)
    expect(lines.length).toBeGreaterThan(1)
    expect(lines.join('')).toBe('ааааааааааааааааааааааааааааааааааааааааа')
  })
  it('хоосон текст', () => expect(wrap('  ', 50, 10, false, 3, measure)).toEqual([]))
})

describe('layoutCatalog', () => {
  it('нүүр, танилцуулга, бүтээгдэхүүн, ар нүүр', () => {
    const r = layoutCatalog(data(5), { measure })
    // 2 жижиг ангилал нэг хуудсанд багтана
    expect(r.pages.map((p) => p.kind)).toEqual(['cover', 'intro', 'products', 'back'])
    expect(r.pages.map((p) => p.n)).toEqual([1, 2, 3, 4])
    expect(r.toc).toEqual([{ title: 'Цай', page: 3 }, { title: 'Кофе', page: 3 }])
    expect(r.pages[2].items).toHaveLength(5)
  })
  it('хэвлэлд 4-ийн үржвэр болтол тэмдэглэлийн хуудас нэмнэ', () => {
    const r = layoutCatalog(data(30), { measure, pad4: true })
    expect(r.pages.length % 4).toBe(0)
    expect(r.pages[r.pages.length - 1].kind).toBe('back')
    const plain = layoutCatalog(data(30), { measure })
    expect(r.pages.filter((p) => p.kind === 'notes')).toHaveLength(r.pages.length - plain.pages.length)
    expect(layoutCatalog(data(5), { measure, pad4: true }).pages).toHaveLength(4)
  })
  it('тор нь загвар, хэмжээнээс хамаарна', () => {
    expect(gridOf('classic', 'A4')).toEqual({ cols: 3, rows: 3 })
    expect(gridOf('classic', 'A5')).toEqual({ cols: 2, rows: 3 })
    expect(gridOf('modern', 'A4')).toEqual({ cols: 2, rows: 2 })
    expect(gridOf('list', 'A4')).toEqual({ cols: 1, rows: 8 })
  })
  it('ангилал хуудсанд багтахгүй бол үргэлжилнэ', () => {
    const r = layoutCatalog(data(20, {}, ['Нэг']), { measure })
    const prod = r.pages.filter((p) => p.kind === 'products')
    expect(prod).toHaveLength(3) // 9+9+2
    expect(r.toc).toEqual([{ title: 'Нэг', page: 3 }])
  })
  it('бүх бүтээгдэхүүн яг нэг удаа байрлана', () => {
    for (const template of ['classic', 'modern', 'list'] as const) {
      const d = data(47, { template }, ['А', 'Б', 'В', 'Г'])
      const ids = layoutCatalog(d, { measure }).pages.flatMap((p) => p.items || [])
      expect(ids.sort()).toEqual(d.products.map((p) => p.id).sort())
    }
  })
  it('хэсгийн танилцуулга гарчгийн доор', () => {
    const d = data(4, {}, ['Бат ХХК'])
    d.settings.sections = [{ title: 'Бат ХХК', name: 'Бат ХХК', phone: '9911-2233', address: 'СХД 5-р хороо', about: 'Оёдлын үйлдвэр', logo: '' }]
    const r = layoutCatalog(d, { measure })
    const texts = r.pages[2].els.filter((e) => e.t === 'text').flatMap((e) => (e as { lines: string[] }).lines)
    expect(texts).toContain('9911-2233 · СХД 5-р хороо')
    expect(texts).toContain('Оёдлын үйлдвэр')
  })
  it('зургийн стандарт харьцаа бүх картанд ижил', () => {
    for (const template of ['classic', 'modern'] as const) for (const ratio of ['1:1', '3:4', '4:3'] as const) {
      const d = data(9, { template, image_ratio: ratio, image_fit: 'cover' })
      d.products.forEach((p) => { p.image = 'https://x/i.jpg' })
      const imgs = layoutCatalog(d, { measure }).pages.flatMap((p) => p.els).filter((e) => e.t === 'image' && e.src === 'https://x/i.jpg') as { w: number; h: number }[]
      expect(imgs.length).toBe(9)
      for (const im of imgs) expect(im.w / im.h, `${template} ${ratio}`).toBeCloseTo({ '1:1': 1, '3:4': 0.75, '4:3': 4 / 3 }[ratio], 2)
    }
  })
  it('нээлтийн хуудас ангилал бүрт, агуулга түүнийг заана', () => {
    const d = data(6, { openers: true }, ['Цай', 'Кофе'])
    const r = layoutCatalog(d, { measure })
    const kinds = r.pages.map((p) => p.title)
    expect(r.toc).toEqual([{ title: 'Цай', page: 3 }, { title: 'Кофе', page: 5 }])
    expect(kinds.slice(2, 6)).toEqual(['Цай', 'Цай', 'Кофе', 'Кофе'])
    expect(r.pages[2].items).toEqual([])
    expect(r.pages.flatMap((p) => p.items || [])).toHaveLength(6)
  })
  it('гарчгийн фонт тэмдэглэгдэнэ', () => {
    const r = layoutCatalog(data(3, { font: 'oswald' }), { measure })
    const fonts = r.pages.flatMap((p) => p.els).filter((e) => e.t === 'text' && (e as { font?: string }).font === 'oswald')
    expect(fonts.length).toBeGreaterThan(3)
    expect(layoutCatalog(data(3), { measure }).pages.flatMap((p) => p.els).some((e) => e.t === 'text' && (e as { font?: string }).font)).toBe(false)
  })
  it('ангилалгүй бол «Бүтээгдэхүүн» гэсэн нэг бүлэг', () => {
    const r = layoutCatalog(data(3, {}, ['']), { measure })
    expect(r.toc).toEqual([{ title: 'Бүтээгдэхүүн', page: 3 }])
  })
  it('бүх дүрс хуудсан дотор (bleed-ээс бусад)', () => {
    for (const template of ['classic', 'modern', 'list'] as const) for (const size of ['A4', 'A5'] as const) {
      const r = layoutCatalog(data(30, { template, size }), { measure, url: 'https://bizprint.mn/c/x' })
      for (const pg of r.pages) for (const e of pg.els) {
        if (e.t === 'rect' || e.t === 'image') {
          if (e.bleed) continue
          expect(e.x, `${template}/${size} p${pg.n}`).toBeGreaterThanOrEqual(-0.01)
          expect(e.y + e.h, `${template}/${size} p${pg.n} ${e.t}`).toBeLessThanOrEqual(r.h + 0.01)
          expect(e.x + e.w).toBeLessThanOrEqual(r.w + 0.01)
        }
        if (e.t === 'text' && !e.rot) {
          expect(e.x + e.w).toBeLessThanOrEqual(r.w + 0.01)
          expect(e.y + (e.lines.length - 1) * e.lh, `${template}/${size} p${pg.n} "${e.lines[0]}"`).toBeLessThanOrEqual(r.h)
          for (const l of e.lines) expect(measure(l, e.size, e.bold)).toBeLessThanOrEqual(e.w + 0.02)
        }
      }
    }
  })
  it('үнэ нуух тохиргоо', () => {
    const r = layoutCatalog(data(3, { show_prices: false }), { measure })
    const texts = r.pages.flatMap((p) => p.els).filter((e) => e.t === 'text').flatMap((e) => (e as { lines: string[] }).lines)
    expect(texts.some((t) => t.includes('₮'))).toBe(false)
  })
  it('ар нүүрэнд QR', () => {
    const r = layoutCatalog(data(2), { measure, url: 'https://bizprint.mn/c/abc' })
    expect(r.pages.at(-1)!.els.some((e) => e.t === 'qr')).toBe(true)
  })
})

describe('нүүр', () => {
  it('гарчиг давхардахгүй', () => {
    const d = data(1)
    expect(coverTexts({ ...d, title: 'Каталог', brand: { ...d.brand, name: '' } })).toEqual({ headline: 'Каталог', kicker: 'Бүтээгдэхүүний каталог' })
    expect(coverTexts({ ...d, title: 'Хүнсний дэлгүүр — каталог', brand: { ...d.brand, name: 'Хүнсний дэлгүүр' } })).toEqual({ headline: 'Хүнсний дэлгүүр', kicker: 'Бүтээгдэхүүний каталог' })
    expect(coverTexts({ ...d, title: 'Өвлийн цуглуулга 2026', brand: { ...d.brand, name: 'MODU' } })).toEqual({ headline: 'Өвлийн цуглуулга 2026', kicker: 'MODU' })
  })
  it('5 загвар бүгд зурагтай/зураггүй, хуудсанд багтана', () => {
    for (const cover of COVER_STYLES) for (const img of ['', 'https://x/c.jpg']) for (const size of ['A4', 'A5'] as const) {
      const d = data(2, { cover, size })
      d.brand.cover = img; d.brand.logo = img; d.brand.tagline = 'Урт уриа үг '.repeat(8)
      const r = layoutCover(d, { measure })
      expect(r.page.els.length).toBeGreaterThan(3)
      for (const e of r.page.els) {
        if (e.t === 'text' && !e.rot) expect(e.y + (e.lines.length - 1) * e.lh, `${cover} ${size} ${e.lines[0]}`).toBeLessThanOrEqual(r.h)
        if (e.t === 'text' && e.rot) {
          // эргүүлсний дараа: хэвтээ байрлал (баруун зах) нь туузанд, босоо нь хуудсанд
          const right = e.rot.cx + (e.y + (e.lines.length - 1) * e.lh + e.size * 0.3528 - e.rot.cy)
          expect(right, cover).toBeLessThanOrEqual(r.w * 0.3 + 0.5)
          expect(e.rot.cy - e.w, cover).toBeGreaterThanOrEqual(0)
        }
      }
    }
  })
})

describe('шошго', () => {
  it('хуучин үнэтэй бол хувьтай хямдрал, тохируулсан шошго давамгай', () => {
    const base = { id: 'a', sku: '', name: 'A', unit: '', category: '', description: '', image: '' }
    expect(badgeOf({ ...base, price: 7500, old_price: 10000 })).toEqual({ text: '−25%', color: '#dc2626' })
    expect(badgeOf({ ...base, price: 7500, old_price: 10000, badge: 'new' })!.text).toBe('ШИНЭ')
    expect(badgeOf({ ...base, price: 100, old_price: null })).toBeNull()
  })
})

describe('туслах', () => {
  it('үнийн формат', () => {
    expect(fmtPrice(1250000)).toBe('1,250,000₮')
    expect(fmtPrice(12.5, '$')).toBe('12.50$')
    expect(fmtPrice(null)).toBe('')
  })
  it('өнгөн дээрх текст', () => {
    expect(onColor('#ffffff')).toBe('#111827')
    expect(onColor('#1f2937')).toBe('#ffffff')
  })
})
