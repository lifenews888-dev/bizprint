import { describe, expect, it } from 'vitest'
import { captionFromName, confident, placePhotos, rankEntries, tokens, yearsOf } from './photoMatch'
import { dHash, hamming, looksOld, readExif } from './photoMeta'
import type { CatalogProduct } from './types'

const E = (id: string, name: string, attrs: Record<string, string> = {}, sku = ''): CatalogProduct => ({ id, name, sku, attrs, price: null, old_price: null, unit: '', category: '', description: '', image: '' })
const list = [
  E('a', 'Дамдины Дорж', { born: '1938' }), E('b', 'Дамдины Сүрэн', { born: '1941' }),
  E('c', '1985 оны төгсөгчид — 10б анги', { class_of: '1985', author: '10б ангийн төгсөгчид' }),
  E('d', '1975 оны төгсөгчид — 10а анги', { class_of: '1975' }), E('e', 'Савхин бээлий', {}, '03-001'),
]
describe('photoMatch', () => {
  it('токен, он', () => {
    expect(tokens('Дорж_1975_Сайншанд.JPG')).toEqual(['дорж', '1975', 'сайншанд'])
    expect(yearsOf('1985 оны 10б, 2005')).toEqual(['1985', '2005'])
  })
  it('файлын нэрээр хэсэг таних', () => {
    expect(rankEntries('03-001_2.jpg', list)[0]).toEqual({ id: 'e', score: 1 })
    const d = rankEntries('Доржийн_хөрөг.jpg', list)
    expect(d[0].id).toBe('a'); expect(confident(d)).toBe(false) // нэр дангаараа — тодруулна
    const d2 = rankEntries('Дорж_1938_хөрөг.jpg', list)
    expect(d2[0].id).toBe('a'); expect(confident(d2)).toBe(true)
    const c = rankEntries('10б_1985_төгсөлт.jpg', list)
    expect(c[0].id).toBe('c'); expect(confident(c)).toBe(true)
    expect(rankEntries('IMG_2041.jpg', list)).toEqual([])
  })
  it('файлын нэрээс тайлбар', () => {
    expect(captionFromName('Дорж_1975_Сайншанд.jpg')).toBe('Дорж, 1975, Сайншанд')
    expect(captionFromName('IMG_20240512_1033.jpg', '2024-05-12')).toBe('2024 он')
  })
  it('зургийг догол мөрт байрлуулах', () => {
    const paras = ['Сургууль 1957 онд байгуулагдсан.', 'Шинэ байр 1985 онд ашиглалтад орсон. [зураг 3]', 'Спорт заал 2005 онд нээгдэв.']
    const r = placePhotos(paras, ['Гол', 'Спорт заал, 2005', 'Шинэ байр', 'Хамт олон'], 4)
    expect([...r.after.entries()]).toEqual([[1, [2]], [2, [1]]])
    expect(r.rest).toEqual([3])
    expect(r.clean[1]).toBe('Шинэ байр 1985 онд ашиглалтад орсон.')
  })
})
describe('photoMeta', () => {
  it('hash, хуучин зураг', () => {
    const g = Array.from({ length: 72 }, (_, i) => (i * 37) % 255)
    expect(dHash(g)).toMatch(/^[0-9a-f]{16}$/)
    expect(hamming(dHash(g), dHash(g))).toBe(0)
    const gray = new Uint8ClampedArray(400).map((_, i) => (i % 4 === 3 ? 255 : 120))
    expect(looksOld(gray)).toBe(true)
    const color = new Uint8ClampedArray(400).map((_, i) => [200, 30, 40, 255][i % 4])
    expect(looksOld(color)).toBe(false)
  })
  it('EXIF-гүй файл', () => { expect(readExif(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]).buffer)).toEqual({}) })
})
import { existsSync, readFileSync } from 'fs'
describe.skipIf(!existsSync('/tmp/exif_test.jpg'))('EXIF', () => {
  it('огноо, GPS', () => {
    const b = readFileSync('/tmp/exif_test.jpg')
    expect(readExif(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))).toEqual({ date: '1998-05-20', lat: 44.89167, lng: 110.13333 })
  })
})
