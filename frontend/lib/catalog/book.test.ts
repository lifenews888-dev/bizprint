import { describe, expect, it } from 'vitest'
import { layoutCatalog, type Measure } from './layout'
import { bookGroups, familyForest } from './book'
import { entryIssues, normalizeCatalog, type CatalogProduct } from './types'

const measure: Measure = (s, pt, bold) => s.length * pt * 0.3528 * (bold ? 0.6 : 0.55)
const P = (o: Partial<CatalogProduct>): CatalogProduct => ({ id: o.name!, sku: '', price: null, old_price: null, unit: '', category: '', description: '', image: '/u/a.jpg', ...o } as CatalogProduct)
const bio = 'Малчин айлд төрж, багаасаа хөдөлмөрч, ах дүүстээ хайртай нэгэн байлаа. '.repeat(30)

describe('Хамтын ном', () => {
  const persons = [
    P({ name: 'Дорж', kind: 'person', group: '02', body: bio, attrs: { born: '1920', died: '1988', gen: '1', spouse: 'Цэцэг' } }),
    P({ name: 'Батаа', kind: 'person', group: '03', body: bio, attrs: { born: '1950', father: 'Дорж', gen: '2' } }),
    P({ name: 'Сараа', kind: 'person', group: '03', body: bio, attrs: { born: '1948', father: 'Дорж', gen: '2' } }),
    P({ name: 'Тэмүүлэн', kind: 'person', group: '03', body: bio, attrs: { born: '1980', father: 'Батаа', gen: '3' } }),
  ]
  it('ургийн мод: үе, дараалал', () => {
    const f = familyForest(persons)
    expect(f.length).toBe(1)
    expect(f[0].p.name).toBe('Дорж')
    expect(f[0].kids.map((k) => k.p.name)).toEqual(['Сараа', 'Батаа'])
    expect(f[0].w).toBe(2)
  })
  it('ном хуудаслана: агуулга, мод, бүлэг, индекс, 4-т хуваагдана', () => {
    const d = normalizeCatalog({
      title: 'Боржигон овгийн ураг удмын бичиг', brand: { name: 'Боржигон', primary: '#7c2d12' } as never,
      products: [...persons, P({ name: 'Ургийн гарал', kind: 'article', group: '01', body: bio + '\n\n' + bio, attrs: { author: 'Д.Батаа' }, captions: ['Нутаг'] }),
        P({ name: 'Гэр бүлийн зургууд', kind: 'album', group: '05', images: ['/u/b.jpg', '/u/c.jpg'], captions: ['1960', '1975', '1990'] })],
      settings: { book: 'genealogy', template: 'book', groups: bookGroups('genealogy') } as never,
    })
    const r = layoutCatalog(d, { measure, pad4: true })
    const titles = r.pages.map((p) => p.title)
    expect(titles[1]).toBe('Агуулга')
    expect(titles).toContain('Ургийн мод')
    expect(titles).toContain('Нэрийн индекс')
    expect(r.pages.length % 4).toBe(0)
    r.pages.forEach((p, i) => expect(p.n).toBe(i + 1))
    expect(r.toc.map((t) => t.title)).toEqual(['Ургийн мод', 'Ургийн тухай', 'Өвөг дээдэс', 'Үе үеийн намтар', 'Фото цомог', 'Нэрийн индекс'])
    const agu = r.pages[1].els.filter((e) => e.t === 'text').flatMap((e) => (e as { lines: string[] }).lines)
    expect(agu.some((l) => l.includes('Батаа (1950)'))).toBe(true)
  })
  it('стандарт шалгалт', () => {
    expect(entryIssues(P({ name: 'Цомог', kind: 'album', captions: ['a'] }), {})).toEqual(['зураг (1/2)'])
  })
})

describe('Номын хэмжээ', () => {
  it('хэмжээ бүрт хуудас, захын зай, багана', async () => {
    const { bookGeo } = await import('./layout')
    const { BOOK_SIZES } = await import('./types')
    const { sampleEntries } = await import('./bookSamples')
    for (const k of Object.keys(BOOK_SIZES) as (keyof typeof BOOK_SIZES)[]) {
      const d = normalizeCatalog({ title: 'Ном', brand: { name: 'Б', primary: '#7c2d12' } as never, products: sampleEntries('anniversary'),
        settings: { book: 'anniversary', template: 'book', groups: bookGroups('anniversary'), book_size: k, book_w: 200, book_h: 260 } as never })
      const g = bookGeo(d.settings)
      const r = layoutCatalog(d, { measure, pad4: true })
      expect(r.w).toBe(g.W)
      expect(r.pages.length % 4).toBe(0)
      // текст хуудаснаас гарахгүй
      for (const p of r.pages) for (const e of p.els) if (e.t === 'text') expect(e.x + e.w).toBeLessThanOrEqual(g.W + 0.5)
    }
  })
})

describe('Эх бэлтгэлийн шалгалт', () => {
  it('dpi, бүрэн байдал, 4-т хуваагдах', async () => {
    const { preflight, placedDpi } = await import('./preflight')
    expect(placedDpi({ w: 1200, h: 800 }, { w: 101.6, h: 101.6 }, 'cover')).toBe(200)
    expect(placedDpi({ w: 1200, h: 800 }, { w: 101.6, h: 101.6 }, 'contain')).toBe(300)
    const d = normalizeCatalog({ title: 'Н', brand: { name: 'Б' } as never,
      products: [P({ name: 'Жижиг зурагтай', kind: 'article', group: '01', body: bio, image: '/u/x.jpg', captions: [''], photo_meta: [{ w: 400, h: 300 }], attrs: { author: 'А' } })],
      settings: { book: 'anniversary', template: 'book', groups: bookGroups('anniversary'), words_min: 5 } as never })
    const r = layoutCatalog(d, { measure, pad4: true })
    const c = preflight(d, r)
    expect(c.find((x) => x.level === 'error' && /бүдэг/.test(x.text))?.pages?.length).toBeGreaterThan(0)
    expect(c.some((x) => /тайлбаргүй/.test(x.text))).toBe(true)
    expect(c.some((x) => x.level === 'ok' && /4-т хуваагдана/.test(x.text))).toBe(true)
  })
  it('[зураг N] ба тайлбараар зураг бичвэрийн дунд орно', () => {
    const body = 'Анхны мөр.\n\nШинэ байр 1985 онд ашиглалтад орсон. [зураг 2]\n\nТөгсгөл.'
    const d = normalizeCatalog({ title: 'Н', brand: { name: 'Б' } as never,
      products: [P({ name: 'Түүх', kind: 'article', group: '01', body, image: '/u/a.jpg', images: ['/u/b.jpg'], captions: ['гол', 'шинэ байр'], attrs: { author: 'А' } })],
      settings: { book: 'anniversary', template: 'book', groups: bookGroups('anniversary') } as never })
    const r = layoutCatalog(d, { measure })
    const pg = r.pages.find((p) => p.title === 'Мэндчилгээ' && p.kind === 'products' && p.els.some((e) => e.t === 'image' && e.src === '/u/b.jpg'))!
    expect(r.pages[1].els.some((e) => e.t === 'text' && (e as { lines: string[] }).lines[0] === String(pg.n))).toBe(true)
    const img = pg.els.find((e) => e.t === 'image' && e.src === '/u/b.jpg') as { y: number }
    const last = pg.els.find((e) => e.t === 'text' && (e as { lines: string[] }).lines.includes('Төгсгөл.')) as { y: number }
    expect(last.y).toBeGreaterThan(img.y)
    expect(pg.els.some((e) => e.t === 'text' && (e as { lines: string[] }).lines.some((l) => l.includes('[зураг')))).toBe(false)
  })
  it('нүүрээр холбосон зураг тухайн хүний намтарт орно', () => {
    const d = normalizeCatalog({
      title: 'Ном', brand: { name: 'X', primary: '#7c2d12' } as never,
      products: [P({ name: 'Дорж', kind: 'person', group: '02', body: 'Намтар.', attrs: { born: '1920' } }),
        P({ name: 'Цомог', kind: 'album', group: '05', image: '/u/z1.jpg', images: ['/u/tag.jpg'], captions: ['', ''], photo_meta: [{ w: 1, h: 1 }, { w: 1, h: 1, people: ['Дорж'] }] })],
      settings: { book: 'genealogy', template: 'book', groups: bookGroups('genealogy') } as never,
    })
    const r = layoutCatalog(d, { measure })
    const pg = r.pages.find((p) => p.items?.includes('Дорж'))!
    expect(pg.els.some((e) => e.t === 'image' && (e as { src: string }).src === '/u/tag.jpg')).toBe(true)
  })
})
