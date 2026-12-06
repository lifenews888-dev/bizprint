import { cleanBrand, cleanProducts, cleanSettings, slugify } from './catalogs.service'

describe('catalogs cleaners', () => {
  it('slugify transliterates Mongolian', () => {
    expect(slugify('Хүнсний Дэлгүүр')).toBe('hunsnii-delguur')
    expect(slugify('Өндөр Үйлдвэр ХХК')).toBe('undur-uildver-hhk')
    expect(slugify('!!!')).toBe('katalog')
  })
  it('brand keeps only safe urls and hex colors', () => {
    const b = cleanBrand({ name: ' Nomin ', logo: 'javascript:alert(1)', cover: '/uploads/print-files/a.png', primary: 'red', secondary: '#ABCDEF' })
    expect(b.name).toBe('Nomin')
    expect(b.logo).toBe('')
    expect(b.cover).toBe('/uploads/print-files/a.png')
    expect(b.primary).toBe('#d9531f')
    expect(b.secondary).toBe('#abcdef')
  })
  it('products: drops nameless, parses prices', () => {
    const p = cleanProducts([{ name: 'Сүү', price: '3,500₮', image: 'https://x.mn/a.jpg' }, { name: '' }, { name: 'Талх', price: 'abc' }])
    expect(p).toHaveLength(2)
    expect(p[0].price).toBe(3500)
    expect(p[1].price).toBeNull()
    expect(p[0].id).toBe('p1')
  })
  it('settings defaults', () => {
    expect(cleanSettings({ template: 'x', size: 'B9' })).toMatchObject({ template: 'classic', size: 'A4', show_prices: true })
    expect(cleanSettings({ template: 'list', size: 'A5', show_prices: false })).toMatchObject({ template: 'list', size: 'A5', show_prices: false })
  })
})
