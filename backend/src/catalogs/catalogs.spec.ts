import { BadRequestException } from '@nestjs/common'
import { CatalogsService, mergeContributors, cleanBrand, cleanProducts, cleanSettings, sheetUrl, slugify } from './catalogs.service'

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
  it('sheetUrl: зөвхөн Google Sheets, CSV хаяг руу', () => {
    expect(sheetUrl('https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWx/edit#gid=123')).toBe('https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWx/export?format=csv&gid=123')
    expect(sheetUrl('https://docs.google.com/spreadsheets/d/e/2PACX-1vAbCdEfGhIjKlMnOpQrStUvWx/pubhtml')).toMatch(/\/pub\?output=csv$/)
    expect(sheetUrl('http://169.254.169.254/latest')).toBeNull()
    expect(sheetUrl('https://evil.com/docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWx')).toBeNull()
    expect(cleanSettings({ sheet_url: 'https://evil.com/x' }).sheet_url).toBe('')
    expect(cleanSettings({}).ordering).toBe(true)
    expect(cleanSettings({ cover: 'side' }).cover).toBe('side')
    expect(cleanSettings({ cover: 'x' }).cover).toBe('split')
    expect(cleanSettings({ image_ratio: '3:4', image_fit: 'cover' })).toMatchObject({ image_ratio: '3:4', image_fit: 'cover' })
    expect(cleanSettings({ image_ratio: '9:1' })).toMatchObject({ image_ratio: 'auto', image_fit: 'contain' })
  })
})

describe('publicInquiry', () => {
  const cat = { id: 'c1', user_id: 'u1', title: 'T', settings: {}, products: [{ id: 'a', name: 'Сүү', price: 3000, unit: 'ш' }, { id: 'b', name: 'Талх', price: 2000 }] }
  const make = (row: any = cat) => {
    const calls: any[] = []
    const ds = { query: jest.fn(async (sql: string, params: any[]) => { calls.push([sql, params]); return sql.startsWith('SELECT') ? (row ? [row] : []) : [{ id: 'q1', created_at: 'now' }] }) }
    const notify = { create: jest.fn(async () => ({})) }
    return { svc: new CatalogsService(ds as any, notify as any), calls, notify }
  }
  it('үнийг каталогоос авч, эзэнд мэдэгдэнэ', async () => {
    const { svc, calls, notify } = make()
    const r = await svc.publicInquiry('t', { name: 'Бат', phone: '9911-2233', items: [{ id: 'a', qty: 2, price: 1 }, { id: 'zzz', qty: 5 }, { id: 'b', qty: 1 }] })
    expect(r.total).toBe(8000)
    const items = JSON.parse(calls[1][1][6])
    expect(items.map((i: any) => [i.id, i.qty, i.price])).toEqual([['a', 2, 3000], ['b', 1, 2000]])
    expect(notify.create).toHaveBeenCalledWith(expect.objectContaining({ user_id: 'u1', type: 'order' }))
  })
  it('утасгүй, бараагүй, захиалга хаасан бол татгалзана', async () => {
    await expect(make().svc.publicInquiry('t', { name: 'Бат', phone: '12', items: [{ id: 'a' }] })).rejects.toBeInstanceOf(BadRequestException)
    await expect(make().svc.publicInquiry('t', { name: 'Бат', phone: '99112233', items: [{ id: 'x' }] })).rejects.toBeInstanceOf(BadRequestException)
    await expect(make({ ...cat, settings: { ordering: false } }).svc.publicInquiry('t', { name: 'Бат', phone: '99112233', items: [{ id: 'a' }] })).rejects.toBeInstanceOf(BadRequestException)
  })
})

describe('mergeContributors', () => {
  it('эзний бараа хэвээр, оролцогчийнх хэсэг болж нэмэгдэнэ, дахин нэгтгэхэд давхардахгүй', () => {
    const own = [{ id: 'a', name: 'Эзний бараа' }]
    const approved = [{ id: '11111111-aaaa', name: 'СХД', data: { profile: { name: 'Бат ХХК', phone: '9911', about: 'Оёдол' }, products: [{ id: 'p1', name: 'Цамц' }, { id: 'p2', name: 'Малгай' }] } }]
    const m1 = mergeContributors(own, approved)
    expect(m1.products.map((p) => [p.id, p.category])).toEqual([['a', undefined], ['k:11111111:p1', 'Бат ХХК'], ['k:11111111:p2', 'Бат ХХК']])
    expect(m1.sections[0]).toMatchObject({ title: 'Бат ХХК', phone: '9911', about: 'Оёдол' })
    const m2 = mergeContributors(m1.products, approved)
    expect(m2.products).toHaveLength(3)
    expect(mergeContributors(m1.products, []).products).toHaveLength(1)
  })
})

describe('cleanProducts: зургийн цомог, шошго', () => {
  it('зөвхөн http(s) зургууд, 8 хүртэл; шошго жагсаалтаас', () => {
    const { cleanProducts } = require('./catalogs.service')
    const [p] = cleanProducts([{ name: 'A', images: ['https://x/1.jpg', 'javascript:alert(1)', ...Array(10).fill('https://x/2.jpg')], badge: 'hit' }, { name: 'B', badge: 'xxx' }])
    expect(p.images).toHaveLength(8)
    expect(p.images[0]).toBe('https://x/1.jpg')
    expect(p.badge).toBe('hit')
    expect(cleanProducts([{ name: 'B', badge: 'xxx' }])[0].badge).toBe('')
  })
})

describe('track', () => {
  it('зөвхөн зөвшөөрөгдсөн үйлдлүүд, 30 хүртэл, нэг INSERT-ээр', async () => {
    const calls: any[] = []
    const ds = { query: jest.fn(async (sql: string, p: any[]) => { calls.push([sql, p]); return sql.startsWith('SELECT') ? [{ id: 'c1' }] : [] }) }
    const svc = new CatalogsService(ds as any, {} as any)
    const r = await svc.track('x', { visitor: 'visitor-123456', events: [{ kind: 'view' }, { kind: 'hack' }, { kind: 'add', product_id: 'p1' }, ...Array(40).fill({ kind: 'product', product_id: 'p2' })] })
    expect(r.n).toBe(29)
    expect(calls).toHaveLength(2)
    expect(calls[1][1].slice(0, 8)).toEqual(['c1', 'view', '', 'visitor-123456', 'c1', 'add', 'p1', 'visitor-123456'])
    const bad = await svc.track('x', { visitor: "'; drop", events: [{ kind: 'view' }] })
    expect(bad.n).toBe(1)
    expect(calls[3][1][3]).toBe('')
  })
})

describe('mergeContributors — салбараар (ХХҮЕГ стандарт)', () => {
  it('groups by sector, numbers codes 01-001, lists makers', () => {
    const groups = cleanSettings({ groups: [{ code: '01', name: 'Арьс шир' }, { code: '02', name: 'Оёмол' }, { code: 'x y', name: '' }] }).groups
    expect(groups).toEqual([{ code: '01', name: 'Арьс шир', about: '', zone: '' }, { code: '02', name: 'Оёмол', about: '', zone: '' }])
    const approved = [
      { id: 'aaaaaaaa-1', name: 'Баянзүрх', data: { profile: { name: 'Б.Сараа', region: 'Баянзүрх', phone: '9911' }, products: [{ id: 'p1', name: 'Цүнх', group: '01' }, { id: 'p2', name: 'Дээл', group: '02' }] } },
      { id: 'bbbbbbbb-1', name: 'Дархан', data: { profile: { name: 'Д.Бат', region: 'Дархан-Уул' }, products: [{ id: 'p1', name: 'Бүс', group: '01' }, { id: 'p9', name: 'Юм' }] } },
    ]
    const m = mergeContributors([], approved, groups)
    expect(m.products.map((p) => `${p.sku}|${p.name}|${p.category}`)).toEqual(['01-001|Цүнх|Арьс шир', '01-002|Бүс|Арьс шир', '02-001|Дээл|Оёмол', '|Юм|Бусад'])
    expect(m.products[1].attrs).toMatchObject({ maker: 'Д.Бат', region: 'Дархан-Уул' })
    expect(m.sections[0].makers.map((x: any) => x.name)).toEqual(['Б.Сараа', 'Д.Бат'])
  })
  it('attrs keep only whitelisted keys', () => {
    const [p] = cleanProducts([{ name: 'a', attrs: { material: ' арьс ', hack: 'x', moq: 10 } }])
    expect(p.attrs).toEqual({ material: 'арьс', moq: '10' })
  })
})

describe('mergeContributors — аймаг/дүүргээр (v4), квот', () => {
  const groups = cleanSettings({ groups: [{ code: '03', name: 'Баянгол', zone: 'Улаанбаатар хот' }, { code: '07', name: 'Сүхбаатар дүүрэг', zone: 'Улаанбаатар хот' }, { code: '24', name: 'Сүхбаатар', zone: 'Зүүн бүс' }] }).groups
  it('region from profile or contributor name; codes per region; quota with picks', () => {
    const approved = [
      { id: 'aaaaaaaa-1', name: 'Баянгол дүүргийн ХХҮХ', data: { profile: { name: 'Баянгол ХХҮХ', phone: '7011' }, picks: ['p3', 'p1'], products: [1, 2, 3].map((i) => ({ id: `p${i}`, name: `Б${i}`, attrs: { maker: `М${i}`, region: '5-р хороо' } })) } },
      { id: 'bbbbbbbb-1', name: 'ХХҮГ', data: { profile: { region: 'Сүхбаатар' }, products: [{ id: 'x', name: 'Ширээ', attrs: { maker: 'Д.Бат' } }] } },
      { id: 'cccccccc-1', name: 'Сүхбаатар дүүргийн хэлтэс', data: { profile: {}, products: [{ id: 'y', name: 'Цүнх', attrs: { maker: 'С.Сараа' } }] } },
    ]
    const m = mergeContributors([], approved, { groups, group_by: 'region', quota: 2 })
    expect(m.products.map((p) => `${p.sku}|${p.name}|${p.attrs.maker}|${p.attrs.region}`)).toEqual([
      '03-001|Б3|М3|Баянгол, 5-р хороо', '03-002|Б1|М1|Баянгол, 5-р хороо', '07-001|Цүнх|С.Сараа|Сүхбаатар дүүрэг', '24-001|Ширээ|Д.Бат|Сүхбаатар'])
    expect(m.sections.map((x: any) => `${x.code}|${x.zone}|${x.phone}`)).toEqual(['03|Улаанбаатар хот|7011', '07|Улаанбаатар хот|', '24|Зүүн бүс|'])
    expect(cleanSettings({ group_by: 'region', quota: '12' })).toMatchObject({ group_by: 'region', quota: 12 })
  })
})

import { parseCodes, productIssues } from './catalogs.service'
import { imageSize } from './catalogs.controller'
import * as zlib from 'zlib'
import * as osmod from 'os'
import * as fsmod from 'fs'
describe('кодын слот, стандарт шалгалт', () => {
  it('parseCodes', () => {
    expect(parseCodes('03-001..03-003')).toEqual(['03-001', '03-002', '03-003'])
    expect(parseCodes('03-001 - 03-002, 03-010')).toEqual(['03-001', '03-002', '03-010'])
    expect(parseCodes('03-005–007')).toEqual(['03-005', '03-006', '03-007'])
    expect(parseCodes('12')).toEqual([])
  })
  it('productIssues — дутуу талбарууд', () => {
    const set = { detailed: true, group_by: 'region', min_images: 2, desc_min: 20, desc_max: 50, require_images: true }
    expect(productIssues({ name: 'Гутал', image: '/uploads/a.jpg', description: 'богино' }, set)).toEqual(['зураг (1/2)', 'тайлбар (6/20 тэмдэгт)', 'үнэ', 'материал', 'хэмжээ', 'үйлдвэрлэгч', 'салбар', 'утас'])
    expect(productIssues({ name: 'Гутал', image: '/u/a.jpg', images: ['/u/b.jpg'], description: 'Гар хийцийн бат бөх гутал байна', price: 1, attrs: { material: 'a', size: 'b', maker: 'c', sector: 'd' } }, set, { phone: '99' })).toEqual([])
    expect(productIssues({ name: 'a', image: '' }, { detailed: false })).toEqual(['нэр', 'зураг'])
  })
  it('merge keeps assigned slot codes', () => {
    const groups = [{ code: '03', name: 'Баянгол' }]
    const m = mergeContributors([], [{ id: 'aaaaaaaa-1', name: 'x', data: { codes: ['03-004', '03-007'], products: [{ id: 'a', name: 'A', sku: '03-007', attrs: { maker: 'М' } }, { id: 'b', name: 'B', sku: '03-004', attrs: { maker: 'М' } }, { id: 'c', name: 'C', sku: '' }] } }], { groups, group_by: 'region' })
    expect(m.products.map((p) => `${p.sku}|${p.name}`)).toEqual(['03-004|B', '03-007|A', '03-001|C'])
  })
  it('imageSize png', () => {
    const f = osmod.tmpdir() + '/t.png'
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(1200, 0); ihdr.writeUInt32BE(800, 4)
    fsmod.writeFileSync(f, Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]), Buffer.from('IHDR'), ihdr, zlib.deflateSync(Buffer.alloc(1))]))
    expect(imageSize(f)).toEqual({ w: 1200, h: 800 })
  })
})

import { nextTitle } from './catalogs.service'
describe('жилийн дугаар', () => {
  it('nextTitle', () => {
    expect(nextTitle('Бүтээгдэхүүний нэгдсэн каталог 2024–2026', 2027)).toBe('Бүтээгдэхүүний нэгдсэн каталог 2024–2027')
    expect(nextTitle('Каталог 2026', 2027)).toBe('Каталог 2027')
    expect(nextTitle('Каталог', 2027)).toBe('Каталог 2027')
  })
})

describe('үйлчилгээ', () => {
  it('service fields and validation', () => {
    const [p] = cleanProducts([{ name: 'Оёдлын засвар', kind: 'service', attrs: { includes: 'Хэмжээ тааруулах', duration: '1–3 хоног', service_area: 'Баянгол', price_model: 'удаагаар', material: 'x' } }])
    expect(p.kind).toBe('service')
    expect(p.attrs).toMatchObject({ includes: 'Хэмжээ тааруулах', duration: '1–3 хоног', service_area: 'Баянгол', price_model: 'удаагаар' })
    const set = { detailed: true, group_by: 'region', min_images: 1, desc_min: 5, desc_max: 300 }
    expect(productIssues({ ...p, image: '/u/a.jpg', description: 'Хувцас засна', price: 5000, attrs: { ...p.attrs, maker: 'М', sector: 'Үйлчилгээ' } }, set, { phone: '99' })).toEqual([])
    expect(productIssues({ name: 'Засвар', kind: 'service', image: '/u/a.jpg', description: 'Хувцас засна', attrs: { price_model: 'Тохиролцоно', maker: 'М', sector: 'Ү' } }, set, { phone: '9' })).toEqual(['багтах зүйл', 'гүйцэтгэх хугацаа', 'үйлчлэх бүс'])
    expect(cleanProducts([{ name: 'a' }])[0].kind).toBe('product')
  })
})

import { cleanOrg } from './catalogs.service'
describe('байгууллагын загварын талбар', () => {
  it('cleanTpl keeps valid fractions and roles', () => {
    const o = cleanOrg({ pages: [{ url: '/uploads/a.jpg' }], product_tpl: { page: 0, cards: [{ x: 0.1, y: 0.1, w: 0.4, h: 0.4 }, { x: 2, y: -1, w: 0.4, h: 0.4 }], fields: [{ role: 'name', x: 0.1, y: 0.4, w: 0.3, h: 0.03 }, { role: 'hack', x: 0, y: 0, w: 1, h: 1 }] }, intro_tpl: { page: 5 } })
    expect(o.product_tpl.page).toBe(0)
    expect(o.product_tpl.cards[1]).toEqual({ x: 1, y: 0, w: 0.4, h: 0.4 })
    expect(o.product_tpl.fields).toEqual([{ role: 'name', x: 0.1, y: 0.4, w: 0.3, h: 0.03 }])
    expect(o.intro_tpl.page).toBe(-1)
  })
})

describe('Хамтын ном', () => {
  const { entryIssues, cleanProducts, cleanSettings, wordCount } = require('./catalogs.service')
  it('бичвэр, зураг, тайлбар, хүний мэдээллийг шалгана', () => {
    const set = cleanSettings({ book: 'anniversary', words_min: 5, words_max: 50, min_images: 1 })
    expect(set.book).toBe('anniversary')
    expect(wordCount('Сургуулийн 70 жилийн ой, дурсамж')).toBe(5)
    expect(entryIssues({ kind: 'article', name: 'Дурсамж', body: 'богино', image: '/u/a.jpg' }, set)).toEqual(['зохиогч', 'бичвэр (1/5 үг)', 'зургийн тайлбар (1 зураг)'])
    expect(entryIssues({ kind: 'article', name: 'Дурсамж', body: 'нэг хоёр гурав дөрөв тав', image: '/u/a.jpg', captions: ['1985 он'], attrs: { author: 'Б.Бат' } }, set)).toEqual([])
    expect(entryIssues({ kind: 'person', name: 'Д.Дорж', body: 'а б в г д', image: '/u/a.jpg', captions: ['x'] }, set)).toEqual(['төрсөн он'])
    expect(entryIssues({ kind: 'person', name: 'Д.Дорж', body: 'а б в г д', image: '/u/a.jpg', captions: ['x'], attrs: { born: '1950' } }, { ...set, book: 'genealogy' })).toEqual(['гэр бүлийн холбоо (эцэг, эх эсвэл үе)'])
    const [p] = cleanProducts([{ name: 'X', kind: 'person', body: 'намтар', captions: ['a'], attrs: { born: '1950', father: 'Y', gen: '2' } }])
    expect([p.kind, p.body, p.captions[0], p.attrs.born, p.attrs.gen]).toEqual(['person', 'намтар', 'a', '1950', '2'])
  })
})

describe('Зураг таних (AI) хариу', () => {
  const { parseVision } = require('./catalog-vision')
  it('JSON-ыг цэвэрлэнэ, зохиомол id-г хасна', () => {
    const r = parseVision('Хариу: {"kind":"group","people":"34","era":"1970s","text":"1975 он 10а","caption":"Төгсөгчид","entry":"x9","confidence":0.8} ', ['a1'])
    expect(r).toEqual({ kind: 'group', people: 34, era: '1970s', text: '1975 он 10а', caption: 'Төгсөгчид', entry: '', confidence: 0.8 })
    expect(parseVision('алдаа', []).kind).toBe('other')
    expect(parseVision('{"kind":"robot","era":"197x"}', []).era).toBe('')
  })
})
