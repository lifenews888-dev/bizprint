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

  it('сонголтын өөрийн зураг, тогтмол slug-ийг ашиглана', async () => {
    const { applyCatalogPatch } = await import('./index')
    const { rebuildTaxonomy, findProduct: find } = await import('./taxonomy')
    const t = catalog.types.find((x) => x.slug === 'tech')!
    const base = { code: 'ZZ-01', cat: t.cat, type: t.name, option: '', unit: 'pcs' as const, inc: 1000, delivery: 'S' as const, about: '', needs: '' }
    const items = [
      { ...base, family: 'Туршилтын бэлэг А', img: ['https://res.cloudinary.com/x/a.jpg'], slug: 'gift-set-zz-01' },
      { ...base, code: 'ZZ-02', family: 'Туршилтын бэлэг Б' },
    ]
    applyCatalogPatch({ items, types: catalog.types.map((x) => (x.slug === 'tech' ? { ...x, codes: [...x.codes, 'ZZ-01', 'ZZ-02'] } : x)) })
    rebuildTaxonomy()
    expect(find('gift-set-zz-01')?.img).toEqual(['https://res.cloudinary.com/x/a.jpg'])
    expect(find('tech-turshiltyn-beleg-b')?.img).toEqual(t.img)
    applyCatalogPatch(null)
    rebuildTaxonomy()
  })

  it('Prinity-ийн импортын хуучин нэр админы шинэ нэршлийг дарахгүй, бодит засвар дарна', async () => {
    const { applyCatalogPatch } = await import('./index')
    const { rebuildTaxonomy, applyOverrides, findProduct: find } = await import('./taxonomy')
    const p0 = products.find((p) => p.family && p.sub !== 'tech')!
    const it0 = getItem(p0.codes[0])!
    applyCatalogPatch({ items: [{ ...it0, family: 'Шинэ нэр', slug: p0.slug }] })
    rebuildTaxonomy()
    applyOverrides([{ sku: p0.slug, name: p0.name }])
    expect(find(p0.slug)?.name).toBe('Шинэ нэр')
    applyOverrides([{ sku: p0.slug, name: 'Prinity дээр зассан нэр' }])
    expect(find(p0.slug)?.name).toBe('Prinity дээр зассан нэр')
    applyCatalogPatch(null)
    rebuildTaxonomy()
    applyOverrides([])
  })

  it('салбар, арга хэмжээ бүрт бараа байна', () => {
    for (const u of USE_CASES) expect(productsOfUseCase(u).length).toBeGreaterThan(5)
  })

  it('«Бараа материал»-ын зүйл бүр тусдаа бараа, дагалдах хэрэгслийг давхар гаргахгүй', async () => {
    const { applyCatalogPatch } = await import('./index')
    const { rebuildTaxonomy, products: live } = await import('./taxonomy')
    const legCodes = catalog.items.filter((i) => i.family === 'Стендний хөл').map((i) => i.code)
    expect(legCodes.length).toBeGreaterThan(0)
    const t0 = catalog.types.find((x) => x.codes.includes(legCodes[0]))!
    const cat = 'Бараа материал'
    applyCatalogPatch({
      categories: [...catalog.categories, cat],
      categorySlugs: { ...catalog.categorySlugs, [cat]: 'materials' },
      types: [...catalog.types, { ...t0, name: 'Стенд, баннерын хөл', slug: 'stand-hardware', cat, catSlug: 'materials', codes: legCodes }],
    })
    rebuildTaxonomy()
    const { products: after } = await import('./taxonomy')
    const legs = after.filter((p) => p.cat === cat)
    expect(legs).toHaveLength(legCodes.length) // зүйл бүр дангаараа
    expect(legs.every((p) => p.codes.length === 1 && p.sub === 'stand-hardware')).toBe(true)
    expect(new Set(legs.map((p) => p.slug)).size).toBe(legs.length)
    expect(after.some((p) => p.family === 'Стендний хөл' && p.cat === t0.cat)).toBe(false)
    applyCatalogPatch(null)
    rebuildTaxonomy()
    void live
  })
})

describe('Картын үнэ — дагалдах суурь, иш тооцохгүй', () => {
  it('өдөн тугны карт суурийн үнэ биш тугны үнийг харуулна', async () => {
    const { products } = await import('./taxonomy')
    const { typeFromPrice } = await import('./index')
    const { defaultLine } = await import('./cart')
    const ff = products.filter((p) => p.sub === 'featherflag' && p.family.startsWith('Өдөн туг'))
    expect(ff.length).toBeGreaterThan(0)
    for (const p of ff) {
      const d = defaultLine(p)!
      expect(d.line.code).not.toMatch(/^BP-04[56]$/)
      expect(typeFromPrice(p).inc).toBe(d.priced.inc)
    }
  })
  it('defaultCode заасан бол картын анхдагч сонголт тэр байна', async () => {
    const { getType } = await import('./index')
    const { defaultLine } = await import('./cart')
    const t = getType('tableflag')!
    expect(defaultLine({ ...t, defaultCode: 'BP-051' })!.line.code).toBe('BP-051')
    expect(defaultLine({ ...t, defaultCode: 'XX-999' })!.line.code).not.toBe('XX-999')
  })
})
