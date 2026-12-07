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
