import { priceCatalogLine, type CatalogFormula } from './catalog-pricing'
import { DEFAULT_CONSTANTS, calculate, printRound, sanitizePrintInput } from './print-engine'

const spec = {
  totalPages: 64, paperSize: 'A5', paperGsm: 80, colorMode: 'bw', folding: false, uvCoating: false, dieCutting: false, embossing: false,
  bindingType: 'Зөөлөн хавтас', hasCover: true, coverGsm: 250, coverColorMode: 'color',
}
const formula: CatalogFormula = { type: 'catalog', variants: [{ code: 'PX-01', unit: 'pcs', inc: 0 }], print: { engine: null } }

describe('Ном, сэтгүүлийн сагсны үнэ (серверт дахин бодно)', () => {
  it('сонгосон аргаар бодож, хөтөчтэй ижил бөөрөнхийлнө', () => {
    for (const method of ['digital', 'offset'] as const) {
      const r = priceCatalogLine(formula, { kind: 'print', code: 'PX-01', qty: 500, spec: { ...spec, method } })
      const want = printRound(calculate({ ...sanitizePrintInput({ ...(spec as any), quantity: 500 }, DEFAULT_CONSTANTS), method }, DEFAULT_CONSTANTS).total)
      expect(r).toEqual({ total: want, cartQty: 500 })
    }
  })

  it('админы тохиргоо (print.engine) хэрэглэгдэнэ', () => {
    const base = priceCatalogLine(formula, { kind: 'print', code: 'PX-01', qty: 500, spec: { ...spec, method: 'offset' } })!
    const more = priceCatalogLine({ ...formula, print: { engine: { marginPercent: 0.9 } } }, { kind: 'print', code: 'PX-01', qty: 500, spec: { ...spec, method: 'offset' } })!
    expect(more.total).toBeGreaterThan(base.total)
  })

  it('өөр барааны код эсвэл томьёогүй бол бодохгүй', () => {
    expect(priceCatalogLine(formula, { kind: 'print', code: 'NOPE', qty: 10, spec })).toBeNull()
    expect(priceCatalogLine({ ...formula, print: undefined }, { kind: 'print', code: 'PX-01', qty: 10, spec })).toBeNull()
  })
})
