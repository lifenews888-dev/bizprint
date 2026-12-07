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
    expect(big.recommended).toBe('offset')
    expect(big.offset.unitPrice).toBeLessThan(small.offset.unitPrice)
  })

  it('бага тиражийн офсет хамгийн үнэтэй машины шатлалаар бодогдоно', () => {
    const C = DEFAULT_CONSTANTS
    const r = calculate({ ...spec, quantity: 100, method: 'offset' }, C)
    const press = r.lines.find((l) => l.key === 'press')!
    expect(press.detail).toContain(C.pressFeeBw[0].price.toLocaleString())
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
