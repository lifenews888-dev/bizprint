import * as fs from 'fs'
import * as path from 'path'
import { catalogRows, normalizeCatalog } from './site-catalog.service'

const bundled = () => JSON.parse(fs.readFileSync(path.join(__dirname, '../../../frontend/lib/pricing/catalog.json'), 'utf8'))

describe('site catalog', () => {
  it('сайтын catalog.json-ыг өөрчлөлтгүй хүлээн авна', () => {
    const raw = bundled()
    const doc = normalizeCatalog(bundled())
    expect(doc.items.length).toBe(raw.items.length)
    expect(doc.types.length).toBe(raw.types.length)
    // албан үнэ хэвээр
    for (const it of raw.items) expect(doc.items.find((x) => x.code === it.code)!.inc).toBe(it.inc)
  })

  it('migration-тай ижил бүтээгдэхүүн үүсгэнэ', () => {
    const { products, categories } = catalogRows(normalizeCatalog(bundled()))
    expect(categories).toHaveLength(12)
    for (const c of categories) expect(c.name).toBe(c.name_mn)
    const sql = fs.readFileSync(path.join(__dirname, '../../migrations/2026-11-25-04-shop-catalog-v3.sql'), 'utf8')
    const fromSql = [...sql.matchAll(/bp_upsert\('products', \$bp\$(.*?)\$bp\$/g)].map((m) => JSON.parse(m[1]))
    // 2026-12: нэрийн хуудас ширхгийн (материалаар) үнэд шилжиж, хуучин 200/500/1000 багц «bizcard-pack» болсон
    expect(products).toHaveLength(fromSql.length + 3) // + bizcard-pack, trophy, plaque (бэлэн загвар)
    const oldCard = fromSql.find((p) => p.slug === 'bizcard')
    expect(products.find((x) => x.slug === 'bizcard-pack')!.price_formula.variants).toEqual(oldCard.price_formula.variants)
    expect(products.find((x) => x.slug === 'bizcard')!.base_price).toBe(450)
    for (const p of fromSql.filter((x) => x.slug !== 'bizcard')) {
      const mine = products.find((x) => x.slug === p.slug)!
      expect(mine.base_price).toBe(p.base_price)
      expect(mine.price_formula.variants).toEqual(p.price_formula.variants)
      expect(mine.order_flow).toBe(p.order_flow)
    }
  })

  it('м² үнэ өөрчлөхөд НӨАТ-гүй үнийг уялдуулна', () => {
    const doc = bundled()
    const m2 = doc.items.find((i: any) => i.unit === 'm2')
    m2.inc = 33000
    const out = normalizeCatalog(doc)
    expect(out.items.find((i) => i.code === m2.code)!.ex).toBe(30000)
  })

  it('буруу өгөгдлийг татгалзана', () => {
    const doc = bundled()
    doc.types[0].codes = ['NOPE-1']
    expect(() => normalizeCatalog(doc)).toThrow(/NOPE-1/)
    const d2 = bundled()
    d2.items[1].code = d2.items[0].code
    expect(() => normalizeCatalog(d2)).toThrow(/давхардсан/)
  })
})
