import { describe, expect, it } from 'vitest'
import { mapHeaders, matchImages, mergeProducts, variantKey, parseCsv, parseNum, rowsToProducts } from './importer'
import type { CatalogProduct } from './types'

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
  it('Sheet-ийн өгөгдлийг SKU-ээр нэгтгэнэ, зургийг хадгална', () => {
    const P = (o: Partial<CatalogProduct>): CatalogProduct => ({ id: 'x', sku: '', name: '', price: null, old_price: null, unit: '', category: '', description: '', image: '', ...o })
    const cur = [P({ id: '1', sku: 'A', name: 'Цай', price: 100, image: 'img-a' }), P({ id: '2', sku: 'B', name: 'Кофе', price: 200 }), P({ id: '3', name: 'Талх', price: 50 })]
    const r = mergeProducts(cur, [P({ sku: 'a', name: 'Цай', price: 120 }), P({ name: 'талх', price: 50 }), P({ id: 'n', sku: 'C', name: 'Сүү', price: 300 })])
    expect(r.products.map((p) => [p.id, p.price, p.image])).toEqual([['1', 120, 'img-a'], ['2', 200, ''], ['3', 50, ''], ['n', 300, '']])
    expect([r.updated, r.added, r.untouched]).toEqual([2, 1, 1])
  })
  it('зургийг код/нэрээр тааруулж, хувилбаруудыг бүлэглэнэ', () => {
    expect(variantKey('p01_v2.png')).toBe('p01')
    expect(variantKey('Цай (3).jpg')).toBe('цай')
    expect(variantKey('SKU-001.jpg')).toBe('sku-001')
    const files = ['p01_v2.png', 'p01_v1.png', 'p02_v1.png', 'SKU-001.jpg', 'Ногоон цай.jpg', 'x.jpg'].map((name) => ({ name }))
    const r = matchImages(files, [{ id: 'a', sku: 'p01', name: 'Цамц' }, { id: 'b', sku: 'SKU-001', name: 'Б' }, { id: 'c', sku: '', name: 'Ногоон цай' }])
    expect(r.matched.filter((m) => m.primary).map((m) => [m.id, m.file.name]).sort()).toEqual([['a', 'p01_v1.png'], ['b', 'SKU-001.jpg'], ['c', 'Ногоон цай.jpg']])
    expect(r.matched.filter((m) => !m.primary).map((m) => [m.id, m.file.name])).toEqual([['a', 'p01_v2.png']])
    expect(r.orphans.map((o) => [o.label, o.files.length])).toEqual([['p02', 1], ['x', 1]])
  })
})

import { matchImages as mi, resolveGroup, rowsToProducts as r2p } from './importer'
import { HHUEG_GROUPS } from './types'
import { descOf } from './layout'
describe('ХХҮЕГ стандарт', () => {
  it('01-001_1.jpg / 1_2.jpg suffix matches product code', () => {
    const r = mi([{ name: '01-001_1.jpg' }, { name: '01-001_2.jpg' }, { name: '2_1.png' }], [{ id: 'a', sku: '01-001', name: 'Цүнх' }, { id: 'b', sku: '2', name: 'Бүс' }])
    expect(r.matched.map((m) => `${m.id}${m.primary ? '*' : ''}`)).toEqual(['a*', 'a', 'b*'])
    expect(r.orphans).toEqual([])
  })
  it('resolves sector by code or name; reads attr columns', () => {
    expect(resolveGroup('01 Арьс ширний үйлдвэрлэл', HHUEG_GROUPS)).toBe('01')
    expect(resolveGroup('3', HHUEG_GROUPS)).toBe('03')
    expect(resolveGroup('Модон эдлэл', HHUEG_GROUPS)).toBe('08')
    expect(resolveGroup('юу ч биш', HHUEG_GROUPS)).toBe('')
    const { products } = r2p([['Нэр', 'Салбар', 'Материал', 'Бөөний үнэ'], ['Цүнх', '01', 'Арьс', '75000']])
    expect(products[0].group).toBe('01')
    expect(products[0].attrs).toEqual({ material: 'Арьс', wholesale: '75000' })
  })
  it('print description includes maker, region and key specs', () => {
    expect(descOf({ id: 'x', sku: '', name: 'a', price: null, old_price: null, unit: '', category: '', image: '', description: 'Гар хийц', attrs: { maker: 'Б.Сараа', region: 'Баянзүрх', material: 'Арьс' } }))
      .toBe('Б.Сараа, Баянзүрх · Гар хийц · Материал: Арьс')
  })
})

import { contribGroup, HHUEG_REGIONS } from './types'
describe('v4 аймаг, дүүрэг', () => {
  it('30 codes in zone order; contributor region resolves', () => {
    expect(HHUEG_REGIONS).toHaveLength(30)
    expect(HHUEG_REGIONS[2]).toEqual({ name: 'Баянгол', zone: 'Улаанбаатар хот', code: '03' })
    expect(HHUEG_REGIONS[23]).toMatchObject({ name: 'Сүхбаатар', code: '24', zone: 'Зүүн бүс' })
    expect(HHUEG_REGIONS[29]).toMatchObject({ name: 'Ховд', code: '30' })
    expect(contribGroup('Баянгол дүүргийн ХХҮХ', '', HHUEG_REGIONS)).toBe('03')
    expect(contribGroup('Сүхбаатар дүүргийн ХХҮХ', '', HHUEG_REGIONS)).toBe('07')
    expect(contribGroup('Сүхбаатар аймгийн ХХҮГ', '', HHUEG_REGIONS)).toBe('24')
    expect(contribGroup('ХХҮГ', 'Ховд', HHUEG_REGIONS)).toBe('30')
  })
})

import { productIssues as pi } from './types'
describe('productIssues (frontend = backend)', () => {
  it('lists missing fields', () => {
    const set = { detailed: true, group_by: 'region' as const, min_images: 2, desc_min: 20, desc_max: 50, require_images: true }
    expect(pi({ id: 'a', sku: '', name: 'Гутал', image: '/u/a.jpg', description: 'богино', price: null, old_price: null, unit: '', category: '' }, set))
      .toEqual(['зураг (1/2)', 'тайлбар (6/20 тэмдэгт)', 'үнэ', 'материал', 'хэмжээ', 'үйлдвэрлэгч', 'салбар', 'утас'])
  })
})
