import { describe, expect, it } from 'vitest'
import { layoutCatalog, type El, type Measure } from './layout'
import { priceText, regionTitle, specsOf } from './regions'
import { normalizeCatalog } from './types'

const measure: Measure = (s, pt, bold) => s.length * pt * 0.3528 * (bold ? 0.6 : 0.55)

function data(regions: [string, string, number][], extraPages = 0) {
  let k = 0
  const products = regions.flatMap(([name, , n], gi) => Array.from({ length: n }, (_, i) => ({
    id: `p${k++}`, sku: `${String(gi + 1).padStart(2, '0')}-${String(i + 1).padStart(3, '0')}`, name: `Бараа ${i + 1}`, price: 50000, old_price: null, unit: 'ш',
    category: name, description: '', image: 'https://x/y.jpg',
    attrs: { maker: `Үйлдвэрлэгч ${i % 5}`, region: name, material: 'Арьс', size: '30 см', phone: '9911', sector: i % 2 ? 'Арьс шир' : 'Оёмол' },
  })))
  return normalizeCatalog({
    title: 'ХХҮЕГ каталог', brand: { name: 'ХХҮЕГ', primary: '#d7262e', secondary: '#1f3a7a', about: 'Тухай' } as never,
    products,
    settings: {
      template: 'regions', size: 'A4', show_prices: true, currency: '₮',
      sections: regions.map(([name, zone], i) => ({ title: name, code: String(i + 1).padStart(2, '0'), zone, name: `${name} ХХҮХ`, about: '', phone: '7011', address: '', logo: '', makers: [] })),
      pages: Array.from({ length: extraPages }, (_, i) => ({ title: `Хуудас ${i}`, body: 'Текст', image: '', caption: '' })),
    } as never,
  })
}

describe('бүсчилсэн загвар (ХХҮЕГ v4)', () => {
  it('бүлэг бүр 4 нүүр, сондгой нүүрнээс; 4-ийн үржвэр; бүх дүрс хуудсанд', () => {
    const d = data([['Баянгол', 'Улаанбаатар хот', 12], ['Хан-Уул', 'Улаанбаатар хот', 12], ['Архангай', 'Хангайн бүс', 7]], 1)
    const r = layoutCatalog(d, { measure, pad4: true, url: 'https://bizprint.mn/c/x' })
    expect(r.pages.length % 4).toBe(0)
    expect(r.toc.map((t) => t.title)).toEqual(['Баянгол дүүрэг', 'Хан-Уул дүүрэг', 'Архангай аймаг'])
    for (const t of r.toc) expect(t.page % 2).toBe(1)
    expect(r.toc[1].page - r.toc[0].page).toBe(4)
    r.pages.forEach((p, i) => expect(p.n).toBe(i + 1))
    // Баянгол: танилцуулга + 3 бараан нүүр, 12 бараа бүгд
    const bay = r.pages.slice(r.toc[0].page, r.toc[0].page + 3)
    expect(bay.flatMap((p) => p.items || [])).toHaveLength(12)
    // QR бүх картад, бараан нүүрэнд хотын код
    expect(bay[0].els.filter((e) => e.t === 'qr')).toHaveLength(4)
    expect((bay[0].els.find((e) => e.t === 'qr') as Extract<El, { t: 'qr' }>).value).toBe('https://bizprint.mn/c/x?p=01-001')
    for (const p of r.pages) for (const e of p.els) {
      if (e.t === 'rect' || e.t === 'image') { expect(e.x).toBeGreaterThanOrEqual(-0.01); expect(e.y + e.h).toBeLessThanOrEqual(297.01); expect(e.x + e.w).toBeLessThanOrEqual(210.01) }
      if (e.t === 'text' && !e.rot) expect(e.y).toBeLessThan(297)
    }
    const titles = r.pages.map((p) => p.title)
    expect(titles).toContain('Агуулга')
    expect(titles).toContain('Каталогийн тухай')
    expect(titles.some((t) => t.startsWith('Бүтээгдэхүүн, үйлдвэрлэгчийн индекс'))).toBe(true)
    expect(titles.some((t) => t.startsWith('Салбарын индекс'))).toBe(true)
    expect(titles.some((t) => t.startsWith('Холбоо барих'))).toBe(true)
  })
  it('байгууллагын загвар: нүүр, удиртгал, хавсралт, мастер', () => {
    const d = data([['Баянгол', 'Улаанбаатар хот', 12]])
    const pg = (i: number) => ({ url: `https://x/p${i}.jpg`, w: 210, h: 297 })
    d.settings.org = { ...d.settings.org, pages: [0, 1, 2, 3, 4, 5].map(pg), cover: 0, back: 5, front: [1, 2], end: [3], master_odd: 4, master_even: -1 }
    const r = layoutCatalog(d, { measure, pad4: true })
    expect(r.pages.length % 4).toBe(0)
    expect(r.pages[0].org).toBe(true)
    expect((r.pages[0].els[0] as Extract<El, { t: 'image' }>).src).toBe('https://x/p0.jpg')
    expect(r.pages.slice(1, 3).map((p) => (p.els[0] as Extract<El, { t: 'image' }>).src)).toEqual(['https://x/p1.jpg', 'https://x/p2.jpg'])
    expect((r.pages[r.pages.length - 1].els[0] as Extract<El, { t: 'image' }>).src).toBe('https://x/p5.jpg')
    expect(r.pages.some((p) => p.org && (p.els[0] as Extract<El, { t: 'image' }>).src === 'https://x/p3.jpg')).toBe(true)
    for (const t of r.toc) expect(t.page % 2).toBe(1)
    const prod = r.pages.find((p) => p.kind === 'products')!
    expect((prod.els[0] as Extract<El, { t: 'image' }>).src).toBe('https://x/p4.jpg')
  })
  it('үйлчилгээ: үнэ «-аас», үзүүлэлт, шошго', () => {
    const svc = { id: 's', sku: '01-001', name: 'Оёдол', price: 5000, old_price: null, unit: 'удаа', category: '', description: '', image: '', kind: 'service' as const,
      attrs: { includes: 'Засвар', duration: '1 хоног', service_area: 'Баянгол', price_model: '-аас эхэлнэ' } }
    expect(priceText(svc, '₮')).toBe('Үнэ 5,000₮-аас / удаа')
    expect(priceText({ ...svc, price: null, attrs: { price_model: 'Тохиролцоно' } }, '₮')).toBe('Үнэ: Тохиролцоно')
    expect(specsOf(svc).map((x) => x[0])).toEqual(['Багтах', 'Хугацаа', 'Бүс'])
    const d = data([['Баянгол', 'Улаанбаатар хот', 4]])
    d.products[0] = { ...d.products[0], kind: 'service', attrs: { ...d.products[0].attrs, includes: 'Засвар', duration: '1 хоног' } }
    const r = layoutCatalog(d, { measure })
    const pg = r.pages.find((p) => p.kind === 'products')!
    expect(pg.els.some((e) => e.t === 'text' && e.lines[0] === 'ҮЙЛЧИЛГЭЭ')).toBe(true)
    expect(pg.els.some((e) => e.t === 'text' && e.lines[0] === 'Багтах:')).toBe(true)
  })
  it('нягт байршил: 9/нүүр → цөөн нүүр, бүх бараа орно', () => {
    const d = data([['Баянгол', 'Улаанбаатар хот', 40]])
    const r4 = layoutCatalog(d, { measure })
    d.settings.per_page = 9
    const r9 = layoutCatalog(d, { measure })
    const items = (r: typeof r4) => r.pages.filter((p) => p.kind === 'products').flatMap((p) => p.items || [])
    expect(items(r9)).toHaveLength(40)
    expect(r9.pages.filter((p) => p.kind === 'products').length).toBe(5)
    expect(r4.pages.filter((p) => p.kind === 'products').length).toBe(10)
    for (const p of r9.pages) for (const e of p.els) if (e.t === 'rect' || e.t === 'image') expect(e.y + e.h).toBeLessThanOrEqual(297.01)
  })
  it('байгууллагын загварын нүүр дээр талбараар бөглөнө', () => {
    const d = data([['Баянгол', 'Улаанбаатар хот', 5]])
    d.settings.org = { ...d.settings.org, pages: [{ url: 'https://x/tpl.jpg', w: 210, h: 297 }, { url: 'https://x/intro.jpg', w: 210, h: 297 }],
      product_tpl: { page: 0, whiteout: true, cards: [{ x: 0.05, y: 0.1, w: 0.42, h: 0.4 }, { x: 0.53, y: 0.1, w: 0.42, h: 0.4 }],
        fields: [{ role: 'image', x: 0.05, y: 0.1, w: 0.42, h: 0.28 }, { role: 'name', x: 0.05, y: 0.39, w: 0.3, h: 0.02 }, { role: 'price', x: 0.05, y: 0.45, w: 0.3, h: 0.02 }, { role: 'qr', x: 0.38, y: 0.42, w: 0.08, h: 0.06 }, { role: 'page', x: 0.05, y: 0.95, w: 0.1, h: 0.02 }] },
      intro_tpl: { page: 1, whiteout: true, cards: [], fields: [{ role: 'r_title', x: 0.1, y: 0.1, w: 0.6, h: 0.05 }, { role: 'r_makers', x: 0.1, y: 0.7, w: 0.8, h: 0.2 }] } }
    const r = layoutCatalog(d, { measure, url: 'https://b/c/x' })
    const prod = r.pages.filter((p) => p.kind === 'products')
    expect(prod).toHaveLength(3) // 5 бараа, нүүрэнд 2 хайрцаг
    expect((prod[0].els[0] as Extract<El, { t: 'image' }>).src).toBe('https://x/tpl.jpg')
    expect(prod[0].els.filter((e) => e.t === 'qr')).toHaveLength(2)
    const second = prod[0].els.filter((e) => e.t === 'image' && e.src === 'https://x/y.jpg') as Extract<El, { t: 'image' }>[]
    expect(second).toHaveLength(2)
    expect(Math.round(second[1].x)).toBe(Math.round(0.53 * 210))
    const intro = r.pages.find((p) => p.title === 'Баянгол дүүрэг' && p.kind === 'intro')!
    expect((intro.els[0] as Extract<El, { t: 'image' }>).src).toBe('https://x/intro.jpg')
    expect(intro.els.some((e) => e.t === 'text' && e.lines.join(' ').includes('БАЯНГОЛ'))).toBe(true)
  })
  it('regionTitle', () => {
    expect(regionTitle('Баянгол', 'Улаанбаатар хот')).toBe('Баянгол дүүрэг')
    expect(regionTitle('Сүхбаатар дүүрэг', 'Улаанбаатар хот')).toBe('Сүхбаатар дүүрэг')
    expect(regionTitle('Ховд', 'Баруун бүс')).toBe('Ховд аймаг')
    expect(regionTitle('Цай', '')).toBe('Цай')
  })
})
