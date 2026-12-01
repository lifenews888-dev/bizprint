import { describe, expect, it } from 'vitest'
import { PRODUCTS, isQuote, productFromParam } from './flow'
import { STYLE_CARDS } from './styles'
import { LOOKS } from './flow'

describe('эх бэлтгэлийн асуулт', () => {
  it('?product= нэр, id хоёуланг танина', () => {
    expect(productFromParam('card')).toBe('card')
    expect(productFromParam('Нэрийн хуудас')).toBe('card')
    expect(productFromParam('Баннер, стенд')).toBe('banner')
    expect(productFromParam('Туг далбаа')).toBe('flag')
    expect(productFromParam('Лого')).toBe('logo')
    expect(productFromParam(null)).toBe('')
  })
  it('лого, олон хуудас → үнэ тохиролцоно', () => {
    expect(isQuote('card', {})).toBe(false)
    expect(isQuote('logo', {})).toBe(true)
    expect(isQuote('catalog', { pages: '1-8' })).toBe(false)
    expect(isQuote('menu', { pages: '9-16' })).toBe(true)
  })
  it('асуулт бүр давтагдашгүй түлхүүртэй, сонголттой асуулт сонголттой', () => {
    for (const p of PRODUCTS) {
      const keys = p.questions.map((q) => q.key)
      expect(new Set(keys).size).toBe(keys.length)
      for (const q of p.questions) if (q.kind === 'choice' || q.kind === 'multi') expect(q.options?.length).toBeGreaterThan(1)
    }
    for (const id of LOOKS) expect(STYLE_CARDS.some((s) => s.id === id)).toBe(true)
  })
})
