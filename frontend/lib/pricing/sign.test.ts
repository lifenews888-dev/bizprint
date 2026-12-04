import { describe, expect, it } from 'vitest'
import { countLetters } from './sign'
import { getItem, priceLine } from './index'
import raw from './catalog.json'
import { priceCatalogLine, type CatalogFormula } from '../../../backend/src/products/catalog-pricing'

describe('Хаягийн тооцоолуур', () => {
  it('үсэг тоолно — зай, цэг, зураас тооцохгүй', () => {
    expect(countLetters('НОМИН ТРЕЙД')).toBe(10)
    expect(countLetters('Хүнс-24 цаг.')).toBe(9)
    expect(countLetters('A&B')).toBe(3)
    expect(countLetters('   ')).toBe(0)
  })
  it('мөрийн үнэ сайт ба серверт ижил (нэмэлттэй)', () => {
    const c = raw as unknown as { items: unknown[]; books: unknown[] }
    const formula = { type: 'catalog', variants: c.items, books: c.books } as unknown as CatalogFormula
    const line = { id: 'x', kind: 'item' as const, code: 'BP-161', qty: 10, addons: { 'BP-183': 1, 'BP-185': 2 } }
    const site = priceLine(line)!
    const server = priceCatalogLine(formula, line)!
    expect(site.inc).toBe(server.total)
    expect(site.inc).toBe(getItem('BP-161')!.inc * 10 + getItem('BP-183')!.inc + getItem('BP-185')!.inc * 2)
  })
})
