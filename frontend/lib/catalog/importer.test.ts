import { describe, expect, it } from 'vitest'
import { mapHeaders, parseCsv, parseNum, rowsToProducts } from './importer'

describe('importer', () => {
  it('толгойг монгол/англиар таньна', () => {
    expect(mapHeaders(['Нэр', 'Код', 'Үнэ', 'Ангилал'])).toEqual({ name: 0, sku: 1, price: 2, category: 3 })
    expect(mapHeaders(['Product Name', 'SKU', 'Price', 'Old price', 'Image URL'])).toMatchObject({ name: 0, sku: 1, price: 2, old_price: 3, image: 4 })
  })
  it('CSV — хашилт, таслал', () => {
    expect(parseCsv('Нэр,Үнэ\n"Цай, ногоон",12500\n\n')).toEqual([['Нэр', 'Үнэ'], ['Цай, ногоон', '12500']])
    expect(parseCsv('﻿Нэр;Үнэ\r\nКофе;"1 200"')).toEqual([['Нэр', 'Үнэ'], ['Кофе', '1 200']])
  })
  it('тоо', () => {
    expect(parseNum('12,500₮')).toBe(12500)
    expect(parseNum('1 200 төгрөг')).toBe(1200)
    expect(parseNum('abc')).toBe(null)
    expect(parseNum(99)).toBe(99)
  })
  it('мөрүүдийг бүтээгдэхүүн болгоно, гарчгийн дээрх мөрийг алгасна', () => {
    const r = rowsToProducts([['Манай үнийн жагсаалт'], ['Нэр', 'Үнэ', 'Зураг'], ['Цай', '1000', 'https://x.mn/a.jpg'], ['', '5'], ['Кофе', '', 'not-url']])
    expect(r.products.map((p) => [p.name, p.price, p.image])).toEqual([['Цай', 1000, 'https://x.mn/a.jpg'], ['Кофе', null, '']])
  })
  it('нэрийн багана байхгүй', () => expect(rowsToProducts([['a', 'b'], ['1', '2']]).missingName).toBe(true))
})
