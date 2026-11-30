import { describe, expect, it } from 'vitest'
import { catalog, getItem, priceLine } from './index'
import { USE_CASES, findProduct, products, productsOfCat, productsOfUseCase, subsOfCat, translit } from './taxonomy'
import { defaultLine } from './cart'

describe('Vistaprint маягийн каталог', () => {
  it('ангилал → дэд ангилал → бараа; бараа бүр албан жагсаалтын кодтой, давхардалгүй slug', () => {
    expect(products.length).toBeGreaterThan(80)
    expect(new Set(products.map((p) => p.slug)).size).toBe(products.length)
    for (const p of products) {
      expect(catalog.categories).toContain(p.cat)
      expect(p.codes.length).toBeGreaterThan(0)
      for (const c of p.codes) expect(getItem(c)).toBeTruthy()
      expect(/^[a-z0-9-]+$/.test(p.slug)).toBe(true)
    }
    for (const c of catalog.categories) expect(subsOfCat(c).length).toBeGreaterThan(0)
    expect(productsOfCat('Туг далбаа').length).toBeGreaterThan(6)
  })

  it('албан жагсаалтын бүх сонголт ядаж нэг бараанд орсон', () => {
    const covered = new Set(products.flatMap((p) => p.codes))
    for (const t of catalog.types) for (const c of t.codes) expect(covered.has(c)).toBe(true)
  })

  it('ерөнхий нэртэй family-г дэд ангиллын нэртэй хослуулна; хуучин slug ажилласаар', () => {
    expect(products.some((p) => p.name.startsWith('Үзэг ('))).toBe(true)
    expect(findProduct('bizcard')?.name).toBe('Нэрийн хуудас')
    expect(findProduct('flagoutdoor')?.codes.length).toBeGreaterThan(1)
    expect(translit('Өдөн туг 240×60см')).toBe('udun-tug-240-60sm')
  })

  it('бараа бүрийн хамгийн хямд сонголт үнэтэй (хэмжээ заавал бараанаас бусад)', () => {
    for (const p of products) {
      const d = defaultLine(p)
      if (d) expect(priceLine(d.line)!.inc).toBeGreaterThan(0)
    }
  })

  it('салбар, арга хэмжээ бүрт бараа байна', () => {
    for (const u of USE_CASES) expect(productsOfUseCase(u).length).toBeGreaterThan(5)
  })
})
