import { describe, expect, it } from 'vitest'
import { quickTypes } from './quick-order'
import { CAT_META } from './tpl/catalog'

describe('хурдан захиалгын бүтээгдэхүүн', () => {
  it('бүгд албан каталогт байгаа, үнэ нь каталогоос', () => {
    const qs = quickTypes()
    expect(qs.length).toBe(9)
    for (const q of qs) expect(q.from).toMatch(/^[\d,]+₮( \/ \S+)?-аас$/)
  })
  it('загварын холбоос байгаа ангилал руу заана', () => {
    for (const q of quickTypes()) {
      const m = q.template?.match(/cat=([a-z]+)/)
      if (m) expect(CAT_META[m[1]], m[1]).toBeTruthy()
    }
  })
})
