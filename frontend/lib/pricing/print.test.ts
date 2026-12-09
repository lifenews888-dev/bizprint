import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { applyCatalogPatch, catalog, priceLine, printConstants, typeFromPrice, type Line, type ProductType } from './index'
import { DEFAULT_CONSTANTS, calculate, mergeConstants, printRound, quoteBoth, sanitizePrintInput } from './print-engine'

const spec = {
  totalPages: 64, paperSize: 'A5', paperGsm: 80, colorMode: 'bw' as const, folding: false, uvCoating: false, dieCutting: false, embossing: false,
  bindingType: 'Зөөлөн хавтас', hasCover: true, coverGsm: 250, coverColorMode: 'color' as const,
}

describe('Ном, сэтгүүлийн томьёо (дижитал + офсет)', () => {
  it('сервер (backend) ба сайт нэг томьёотой — файл яг адилхан', () => {
    const norm = (p: string) => readFileSync(p, 'utf8').replace(/\r\n/g, '\n')
    expect(norm(join(__dirname, '../../../backend/src/products/print-engine.ts'))).toBe(norm(join(__dirname, 'print-engine.ts')))
  })

  it('хоёр аргыг зэрэг бодож, их тиражид офсет, бага тиражид дижитал хямд', () => {
    const C = DEFAULT_CONSTANTS
    const small = quoteBoth(sanitizePrintInput({ ...spec, quantity: 20 }, C), C)
    const big = quoteBoth(sanitizePrintInput({ ...spec, quantity: 3000 }, C), C)
    expect(small.digital.method).toBe('digital')
    expect(small.offset.method).toBe('offset')
    expect(small.recommended).toBe('digital')
    expect(small.offsetOk).toBe(false)
    expect(big.recommended).toBe('offset')
    expect(big.offset.unitPrice).toBeLessThan(small.offset.unitPrice)
  })

  it('офсетын машин: багц бүрийн тохируулга + хуудас, тоо өсөхөд нийт дүн өснө', () => {
    const C = DEFAULT_CONSTANTS
    const a = calculate({ ...spec, quantity: 500, method: 'offset' }, C)
    const b = calculate({ ...spec, quantity: 1000, method: 'offset' }, C)
    expect(a.lines.find((l) => l.key === 'press')!.detail).toContain(C.pressMakereadyBw.toLocaleString())
    expect(b.total).toBeGreaterThan(a.total)
  })

  it('хэрэглэгчийн оролтыг шахна (буруу хэмжээ, цаас, хавтаслалт, хэт их тоо)', () => {
    const C = DEFAULT_CONSTANTS
    const x = sanitizePrintInput({ ...spec, quantity: 1e9, paperSize: 'XX', paperGsm: 77, bindingType: 'алт' }, C)
    expect(x.quantity).toBe(100000)
    expect(x.paperSize).toBe('A4')
    expect(x.paperGsm).toBe(80)
    expect(x.bindingType).toBe('')
    const c = sanitizePrintInput({ ...spec, quantity: 10, paperSize: 'custom', customW: 9999, customH: 1 }, C)
    expect([c.customW, c.customH]).toEqual([1200, 50])
  })

  it('сагсны мөр: priceLine нь сонгосон аргын бөөрөнхийлсөн дүн', () => {
    const t = catalog.types[0]
    const line: Line = { id: 'x', kind: 'print', code: t.codes[0], qty: 500, spec: { ...spec, method: 'offset' } }
    const p = priceLine(line)!
    const C = printConstants()
    expect(p.inc).toBe(printRound(calculate({ ...sanitizePrintInput({ ...spec, quantity: 500 }, C), method: 'offset' }, C).total))
    expect(p.cartQty).toBe(500)
    expect(p.subtitle).toContain('офсет')
  })

  it('админы тохиргоо (printEngine) хэрэглэгдэнэ, дутуу талбар анхдагчаараа', () => {
    expect(mergeConstants({ platePrice: 9000 }).platePrice).toBe(9000)
    expect(mergeConstants({ platePrice: -1 }).platePrice).toBe(DEFAULT_CONSTANTS.platePrice)
    applyCatalogPatch({ printEngine: { marginPercent: 0.5 } })
    expect(printConstants().marginPercent).toBe(0.5)
    applyCatalogPatch(null)
    expect(printConstants().marginPercent).toBe(DEFAULT_CONSTANTS.marginPercent)
  })

  it('томьёогоор бодох барааны «-аас» үнэ тэгээс их', () => {
    const t = { ...catalog.types[0], print: { size: 'A5', pages: 64, paperGsm: 80, colorMode: 'bw', hasCover: true, coverGsm: 250, bindingType: 'Зөөлөн хавтас', qty: 300 } } as ProductType
    expect(typeFromPrice(t).inc).toBeGreaterThan(0)
  })
})

describe('Үнийн логик (2026-12 тохируулга)', () => {
  const C = DEFAULT_CONSTANTS
  const sheet = { folding: true, uvCoating: false, dieCutting: false, embossing: false, bindingType: '', hasCover: false, coverGsm: 250, coverColorMode: 'color' as const, paperSize: 'A4', paperGsm: 120, colorMode: 'color' as const, totalPages: 2 }
  const q = (n: number, x: Record<string, unknown> = {}) => quoteBoth(sanitizePrintInput({ ...sheet, ...x, quantity: n }, C), C)

  it('A4 хоёр талт брошур 500 ш офсет албан үнийн түвшинд (220,000₮-өөс дээш)', () => {
    expect(printRound(q(500).offset.total)).toBeGreaterThanOrEqual(220000)
  })

  it('тоо ихсэх тусам нэгж үнэ буурна — офсет, дижитал хоёулаа', () => {
    for (const m of ['offset', 'digital'] as const) {
      const unit = [100, 500, 1000, 5000].map((n) => q(n)[m].total / n)
      for (let i = 1; i < unit.length; i++) expect(unit[i]).toBeLessThanOrEqual(unit[i - 1])
    }
    expect(q(5000).digital.total / 5000).toBeLessThan(q(100).digital.total / 100)
  })

  it('нэг талт хэвлэл хоёр талтаас хямд, нүүрний хуваагдлын анхааруулгагүй', () => {
    const one = q(500, { totalPages: 1 })
    expect(one.offset.total).toBeLessThan(q(500).offset.total)
    expect(one.offset.warnings.some((w) => w.includes('хуваагдахгүй'))).toBe(false)
  })

  it('дижитал нүүрний үнэ хэмжээгээр: A5 нь A4-ийн хагас', () => {
    const a4 = calculate({ ...sheet, quantity: 10, method: 'digital', paperSize: 'A4' }, C).lines.find((l) => l.key === 'print')!.amount
    const a5 = calculate({ ...sheet, quantity: 10, method: 'digital', paperSize: 'A5' }, C).lines.find((l) => l.key === 'print')!.amount
    expect(a5).toBe(a4 / 2)
  })
})

describe('Ашгийн бүтэц: түнш үйлдвэр + бидний ашиг', () => {
  const C = DEFAULT_CONSTANTS
  const sheet = { folding: true, uvCoating: false, dieCutting: false, embossing: false, bindingType: '', hasCover: false, coverGsm: 250, coverColorMode: 'color' as const, paperSize: 'A4', paperGsm: 120, colorMode: 'color' as const, totalPages: 2 }
  it('бидний ашиг хэзээ ч 20%-аас доош орохгүй, их тиражид буурна', () => {
    for (const n of [10, 300, 1000, 3000, 50000]) {
      for (const m of ['offset', 'digital'] as const) {
        const r = calculate({ ...sheet, quantity: n, method: m }, C)
        expect(r.total / r.factoryPrice - 1).toBeGreaterThanOrEqual(0.2 - 1e-6)
      }
    }
    const small = calculate({ ...sheet, quantity: 100, method: 'offset' }, C)
    const big = calculate({ ...sheet, quantity: 5000, method: 'offset' }, C)
    expect(small.total / small.factoryPrice).toBeGreaterThan(big.total / big.factoryPrice)
  })
  it('ашгийн тооцоонд түншээс авах 10% орно', () => {
    const r = calculate({ ...sheet, quantity: 500, method: 'offset' }, C)
    expect(r.profit).toBe(r.total - Math.round(r.factoryPrice * 0.9))
  })
})

describe('Хэвлэх аргын дүрэм ба үнийн дараалал (2026-12-09)', () => {
  const C = DEFAULT_CONSTANTS
  const flyer = { totalPages: 2, paperGsm: 120, colorMode: 'color' as const, folding: false, uvCoating: false, dieCutting: false, embossing: false, bindingType: '', hasCover: false, coverGsm: 250, coverColorMode: 'color' as const }
  const best = (size: string, n: number) => { const q = quoteBoth(sanitizePrintInput({ ...flyer, paperSize: size, quantity: n }, C), C); return q[q.recommended] }

  it('100 ширхэг хүртэл зөвхөн дижитал', () => {
    for (const s of ['A6', 'A5', 'A4']) {
      const q = quoteBoth(sanitizePrintInput({ ...flyer, paperSize: s, quantity: 100 }, C), C)
      expect(q.offsetOk).toBe(false)
      expect(q.recommended).toBe('digital')
    }
  })

  it('хэт жижиг ажилд (машинаар цөөн хуудас) офсет хийхгүй, сагснаас ирсэн офсетыг дижитал болгоно', () => {
    const x = sanitizePrintInput({ ...flyer, paperSize: 'A6', quantity: 250, method: 'offset' }, C)
    expect(x.method).toBe('digital')
    expect(quoteBoth(x, C).offsetOk).toBe(false)
  })

  it('их тоо бага тооноос хэзээ ч хямд гарахгүй (флаер, брошур, ном)', () => {
    const cases: [string, number, number, Record<string, unknown>][] = [
      ['A6', 120, 2, {}], ['DL', 120, 2, {}], ['A5', 120, 2, {}], ['A4', 120, 2, { folding: true }], ['A3', 150, 1, {}],
      ['A5', 80, 160, { colorMode: 'bw', hasCover: true, bindingType: 'Зөөлөн хавтас' }],
    ]
    for (const [size, gsm, pages, x] of cases) {
      let prev = 0
      for (let n = 20; n <= 5000; n += n < 1000 ? 10 : 50) {
        const q = quoteBoth(sanitizePrintInput({ ...flyer, ...x, paperSize: size, paperGsm: gsm, totalPages: pages, quantity: n }, C), C)
        const t = q[q.recommended].total
        expect(t, `${size} ${n}`).toBeGreaterThanOrEqual(prev - 1)
        prev = t
      }
    }
  })

  it('флаер A6: 500 ширхэг 1000-аас хямд, ширхгийн үнэ буурна', () => {
    expect(best('A6', 500).total).toBeLessThan(best('A6', 1000).total)
    expect(best('A6', 1000).unitPrice).toBeLessThan(best('A6', 500).unitPrice)
  })
})

describe('Нугалаа (2026-12-09)', () => {
  const C = DEFAULT_CONSTANTS
  const base = { totalPages: 2, paperGsm: 120, colorMode: 'color' as const, uvCoating: false, dieCutting: false, embossing: false, bindingType: '', hasCover: false, coverGsm: 250, coverColorMode: 'color' as const }
  it('ширхгээр бодогдоно, багадаа foldingMin — офсет, дижитал хоёуланд', () => {
    for (const method of ['offset', 'digital'] as const) {
      const small = calculate({ ...base, paperSize: 'A6', quantity: 50, folding: true, method }, C).lines.find((l) => l.key === 'folding')!
      expect(small.amount).toBe(C.foldingMin)
      const big = calculate({ ...base, paperSize: 'A4', quantity: 5000, folding: true, method }, C).lines.find((l) => l.key === 'folding')!
      expect(big.amount).toBe(5000 * C.foldingPrices.A4)
    }
  })
})

