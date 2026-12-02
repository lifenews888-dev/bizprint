import { afterEach, describe, expect, it } from 'vitest'
import { bundledCatalog, catalog, categories, getItem, makeCatalogPatch, priceLine, type CatalogDoc } from './index'
import { applySiteData } from './live'
import * as tx from './taxonomy'
import { popular } from './popular'

const doc = () => JSON.parse(JSON.stringify(bundledCatalog)) as CatalogDoc

describe('админы каталог → сайт', () => {
  afterEach(() => applySiteData(null))

  it('өөрчлөлтгүй бол patch хоосон', () => {
    expect(makeCatalogPatch(doc())).toBeNull()
  })

  it('үнэ, нэр, нуух, ангиллын нэр сайтад хүрнэ', () => {
    const d = doc()
    const it0 = d.items.find((i) => i.code === 'BP-077')!
    it0.inc = 99990
    d.types[0].name = 'Шинэ нэр'
    const hide = d.types[1].slug
    d.types[1].hidden = true
    const oldCat = d.categories[0]
    d.categories[0] = 'Нэрийн карт'
    d.categorySlugs['Нэрийн карт'] = d.categorySlugs[oldCat]
    delete d.categorySlugs[oldCat]
    for (const t of d.types) if (t.cat === oldCat) t.cat = 'Нэрийн карт'
    const patch = makeCatalogPatch(d)
    expect(patch?.items).toHaveLength(1)
    applySiteData({ patch, overrides: [] })

    expect(getItem('BP-077')!.inc).toBe(99990)
    expect(priceLine({ id: 'x', kind: 'item', code: 'BP-077', qty: 1 })?.inc).toBe(99990)
    expect(catalog.types.some((t) => t.slug === hide)).toBe(false)
    expect(categories[0]).toBe('Нэрийн карт')
    expect(tx.products.some((p) => p.sub === hide)).toBe(false)
    expect(tx.products.find((p) => p.sub === d.types[0].slug)?.subName).toBe('Шинэ нэр')
    expect(popular.items.find((p) => p.code === 'BP-077')?.inc).toBe(99990)

    applySiteData(null)
    expect(getItem('BP-077')!.inc).toBe(bundledCatalog.items.find((i) => i.code === 'BP-077')!.inc)
    expect(categories[0]).toBe(oldCat)
  })

  it('Prinity-ийн засвар каталогийн дээр давхарлана', () => {
    const d = doc()
    d.items.find((i) => i.code === 'BP-077')!.inc = 12340
    const slug = tx.products[0].slug
    applySiteData({ patch: makeCatalogPatch(d), overrides: [{ sku: slug, name: 'Prinity нэр' }] })
    expect(tx.findProduct(slug)?.name).toBe('Prinity нэр')
    expect(getItem('BP-077')!.inc).toBe(12340)
  })
})
