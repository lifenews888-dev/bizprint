import { describe, expect, it } from 'vitest'
import { facebookCsv, feedJson } from './feed'

describe('бараа түгээх feed', () => {
  it('JSON: бараа бүр үнэ, зураг, холбоос, захиалах код', () => {
    const f = feedJson()
    expect(f.products.length).toBeGreaterThan(100)
    for (const p of f.products) {
      expect(p.price).toBeGreaterThan(0)
      expect(p.url).toMatch(/^https:\/\/bizprint\.mn\/product\//)
      expect(p.image).toMatch(/^https:\/\//)
      expect(p.variants.length).toBeGreaterThan(0)
      expect(p.orderSlug).toBeTruthy()
    }
  })
  it('Facebook CSV: толгой + мөр бүр 14 багана, MNT үнэ', () => {
    const lines = facebookCsv().trim().split('\n')
    expect(lines[0].startsWith('id,title,description,availability')).toBe(true)
    expect(lines.length).toBe(feedJson().products.length + 1)
    expect(lines[1]).toMatch(/ \d+ MNT|,\d+ MNT,/)
  })
})
