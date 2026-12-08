import { expect, test } from 'vitest'
import { DEFAULT_CONSTANTS as C, printMinQty, sanitizePrintInput } from './print-engine'

test('нийцэхгүй сонголтыг засна', () => {
  const thin = sanitizePrintInput({ quantity: 500, totalPages: 2, paperSize: 'A5', paperGsm: 100, uvCoating: true, embossing: true, dieCutting: true }, C)
  expect([thin.uvCoating, thin.embossing, thin.dieCutting]).toEqual([false, false, false])
  const card = sanitizePrintInput({ quantity: 500, totalPages: 2, paperSize: 'A5', paperGsm: 300, uvCoating: true, embossing: true, dieCutting: true }, C)
  expect([card.uvCoating, card.embossing, card.dieCutting]).toEqual([true, true, true])
  const book = sanitizePrintInput({ quantity: 300, totalPages: 64, paperSize: 'A4', paperGsm: 300, hasCover: true, coverGsm: 150, bindingType: 'Зөөлөн хавтас' }, C)
  expect(book.paperGsm).toBeLessThanOrEqual(170)
  expect(book.coverGsm).toBeGreaterThanOrEqual(book.paperGsm)
  const cal = sanitizePrintInput({ quantity: 300, totalPages: 26, paperSize: 'A5', paperGsm: 250, hasCover: true, coverGsm: 300, bindingType: 'Спираль' }, C)
  expect(cal.paperGsm).toBe(250)
})

test('хамгийн бага захиалга', () => {
  expect(printMinQty({ bindingType: '', totalPages: 2 })).toBe(50)
  expect(printMinQty({ bindingType: 'Зөөлөн хавтас', totalPages: 64 })).toBe(20)
})
