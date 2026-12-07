import { describe, expect, it } from 'vitest'
import { STARTERS, fromPreset } from './design'
import { DECO_STARTERS } from './starters'
import { EMPTY_FILTERS, applyFilters, autoName, classify, designColors, facetCounts, type Row } from './taxonomy'

// анхны 8 эхлэлийн загвар дээр (чимэглэлтэй загварууд тусдаа доор)
const rows: Row[] = STARTERS.map((s, i) => ({ id: s.code, code: s.code, name: s.name, category: s.category, industry: s.industry, style: s.style, colors: [], tags: [], design: s.design(), thumb_url: null, legacy_code: null, is_active: true, sort_order: i }))

describe('загварын ангилал', () => {
  it('өнгө таних', () => {
    expect(classify('#0b5cff')).toBe('blue')
    expect(classify('#111827')).toBe('black')
    expect(classify('#1f2937')).toBe('black')
    expect(classify('#0a1f44')).toBe('blue')
    expect(classify('#ffffff')).toBe('white')
    expect(classify('#d4af37')).toBe('gold')
    expect(classify('#f5efe6')).toBe('cream')
    expect(classify('#dc2626')).toBe('red')
    expect(classify('#059669')).toBe('green')
  })
  it('загвараас гол өнгө', () => {
    expect(designColors(rows.find((r) => r.code === 'ST-02')!.design)[0]).toBe('black')
    expect(designColors(rows.find((r) => r.code === 'ST-03')!.design)).toContain('blue')
    expect(designColors(fromPreset('left'))[0]).toBe('white')
    expect(designColors(rows.find((r) => r.code === 'ST-05')!.design)).not.toContain('blue')
  })
  it('шүүлт, тоо', () => {
    expect(applyFilters(rows, { ...EMPTY_FILTERS, colors: ['black'] }).map((r) => r.code)).toEqual(expect.arrayContaining(['ST-02', 'ST-07']))
    expect(applyFilters(rows, { ...EMPTY_FILTERS, industry: 'beauty' }).map((r) => r.code)).toEqual(['ST-08'])
    expect(applyFilters(rows, { ...EMPTY_FILTERS, q: 'тансаг алтлаг' }).map((r) => r.code)).toEqual(['ST-02'])
    expect(applyFilters(rows, { ...EMPTY_FILTERS, features: ['qr'] }).length).toBeGreaterThan(0)
    const c = facetCounts(rows, EMPTY_FILTERS)
    expect(c.industry.professional).toBe(2)
  })
  it('чимэглэлтэй загварууд: өнгө нь чимэглэлээс тооцогдоно', () => {
    const st = DECO_STARTERS.find((s) => s.code === 'ST-09')!.design()
    expect(st.front.deco?.length).toBe(1)
    expect(designColors(st)).toContain('red')
  })
  it('Vistaprint маягийн нэр', () => {
    expect(autoName(['blue', 'white'], 'construction', 'modern')).toBe('Цэнхэр, цагаан — Барилга, үл хөдлөх')
    expect(autoName(['black'], null, 'elegant')).toBe('Хар — Тансаг')
  })
})
