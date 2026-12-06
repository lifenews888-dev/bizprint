import { describe, expect, it } from 'vitest'
import { bindingFor, catalogPrintCartItem, printEstimate } from './print'

describe('каталог хэвлэлийн урьдчилсан үнэ', () => {
  it('нүүр, хэмжээ, тоогоор өсөж буурна', () => {
    const a = printEstimate(16, 'A4', 50)!
    const b = printEstimate(32, 'A4', 50)!
    const c = printEstimate(16, 'A5', 50)!
    expect(b.perCopy).toBeGreaterThan(a.perCopy)
    expect(c.perCopy).toBeLessThan(a.perCopy)
    expect(printEstimate(16, 'A4', 1000)!.perCopy).toBeLessThanOrEqual(a.perCopy)
    expect(printEstimate(16, 'A4', 3)!.qty).toBe(10)
  })
  it('хавтаслалт', () => {
    expect(bindingFor(64)).toMatch(/Үдээс/)
    expect(bindingFor(68)).toMatch(/Наалт/)
  })
  it('сагсны мөр PDF, тэмдэглэлтэй', () => {
    const r = catalogPrintCartItem({ title: 'Миний каталог', pages: 12, size: 'A4', qty: 100, pdf: { url: 'https://api/x.pdf', name: 'x.pdf', size: 1 }, catalogId: 'abc' })!
    expect(r.qty).toBe(100)
    const specs = r.item.specs as { artwork: { files: unknown[]; note: string }; pricing: { total_price: number } }
    expect(specs.artwork.files).toHaveLength(1)
    expect(specs.artwork.note).toMatch(/12 нүүр/)
    expect(specs.pricing.total_price).toBe(r.estimate.total)
  })
})
