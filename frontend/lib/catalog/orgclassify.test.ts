import { describe, expect, it } from 'vitest'
import { readFileSync, existsSync } from 'fs'
import { applyHints, classifyPage, normText, roleWarning } from './orgclassify'
import { EMPTY_ORG } from './types'

const P = { w: 210, h: 297 }, L = { w: 297, h: 210 }
describe('orgclassify', () => {
  it('normText нийлүүлнэ', () => { expect(normText('У Л А А Н Б А А ТА Р · 03')).toContain('улаанбаа') })
  it('ангилна', () => {
    expect(classifyPage('ХУУДАСНЫ ТӨЛӨВЛӨГӨӨ', L, 0, 13).hint).toBe('plan')
    expect(classifyPage('БҮТЭЭГДЭХҮҮНИЙ НЭГДСЭН КАТАЛОГ 2024–2026 ХАЯГ', P, 4, 13).hint).toBe('cover')
    expect(classifyPage('БҮТЭЭГДЭХҮҮНИЙ НЭГДСЭН КАТАЛОГ МЭНДЧИЛГЭЭ Эрхэм уншигч', P, 5, 13).hint).toBe('front')
    expect(classifyPage('БҮТЭЭГДЭХҮҮНИЙ НЭГДСЭН КАТАЛОГ Агуулга Мэндчилгээ 02', P, 6, 13).hint).toBe('contents')
    expect(classifyPage('БҮТЭЭГДЭХҮҮНИЙ НЭГДСЭН КАТАЛОГ КАТАЛОГИЙН ТУХАЙ', P, 7, 13).hint).toBe('about')
    expect(classifyPage('Дүүргийн ХХҮГ: 7014 БАЯНГОЛ ДҮҮРЭГ 10 үйлдвэрлэгч', P, 8, 13).hint).toBe('intro')
    expect(classifyPage('01-001 01-002 01-003 01-004 Үнэ 85,000 ₮', P, 9, 13).hint).toBe('product')
    expect(classifyPage('01-005 · ОНЦЛОХ БҮТЭЭГДЭХҮҮН Үнэ 450,000 ₮', P, 10, 13).hint).toBe('featured')
    expect(classifyPage('ҮЙЛДВЭРЛЭГЧДИЙН ИНДЕКС (үргэлжлэл)', P, 11, 13).hint).toBe('index')
    expect(classifyPage('Халамжаас хөдөлмөрт ХОЛБОО БАРИХ', P, 12, 13).hint).toBe('back')
  })
  it('саналаар оноож, анхааруулна', () => {
    const hints = ['plan', 'plan', 'cover', 'front', 'front', 'intro', 'product', 'featured', 'index', 'back'] as const
    const o = applyHints({ ...EMPTY_ORG, pages: hints.map((h) => ({ url: 'u', w: 210, h: 297, hint: h })) }, true)
    expect([o.cover, o.back, o.front, o.product_tpl.page, o.intro_tpl.page, o.master_odd]).toEqual([2, 9, [3, 4], 6, 5, -1])
    expect(roleWarning({ url: '', w: 1, h: 1, hint: 'product' }, 'master_odd')).toMatch(/мастер/)
    expect(roleWarning({ url: '', w: 1, h: 1, hint: 'other' }, 'master_odd')).toBe('')
  })
  it('v4 PDF-ийн бичвэрээр', () => {
    if (!existsSync('/tmp/pt/1.txt')) return
    const dims = [L, L, L, L, P, P, P, P, P, P, P, P, P]
    const got = dims.map((d, i) => classifyPage(readFileSync(`/tmp/pt/${i + 1}.txt`, 'utf8'), d, i, 13).hint)
    expect(got).toEqual(['plan', 'plan', 'plan', 'plan', 'cover', 'front', 'contents', 'about', 'intro', 'product', 'featured', 'index', 'back'])
  })
})
