import { describe, expect, it } from 'vitest'
import { findProduct } from '../pricing/taxonomy'
import { getItem } from '../pricing'
import { CAT_META, TPL_GROUPS } from './catalog'
import { EMPTY_EDITS, SIZES, applyEdits, layerKey, printCats, specsOf, type Built } from './engine'

describe('Хялбар загварчлагч — Prinity-ийн загварын сан', () => {
  const cats = printCats()

  it('хэвлэлийн ангилал бүр бүлэгт орсон, захиалах бараа нь сайтад байна', () => {
    expect(cats.length).toBeGreaterThan(30)
    const grouped = TPL_GROUPS.flatMap((g) => g.cats)
    for (const c of cats) {
      expect(grouped, c.id).toContain(c.id)
      const m = CAT_META[c.id]
      expect(m, c.id).toBeTruthy()
      expect(findProduct(m.product), `${c.id} → /shop/${m.product}`).toBeTruthy()
      if (m.code) expect(getItem(m.code), m.code).toBeTruthy()
      expect(SIZES[c.size]?.mm, `${c.id} хэмжээ мм-тэй`).toBeTruthy()
      expect(specsOf(c.id).length, c.id).toBeGreaterThan(0)
    }
    for (const id of grouped) expect(cats.map((c) => c.id), id).toContain(id)
  })

  it('засвар давхаргын нэрээр хэрэглэгдэж, нуусан давхарга хасагдана (загвар үүсгэх нь хөтөчийн canvas шаарддаг)', () => {
    const b: Built = { id: 'x', name: 'x', sizeKey: 'a4', size: SIZES.a4, pages: [{ bg: '#fff', layers: [{ type: 'rect', x: 0, y: 0, w: 10, h: 10 }, { type: 'text', name: 'Гарчиг', text: 'А', x: 0, y: 0, w: 100 }] }] }
    const k = layerKey(0, 1, b.pages[0].layers[1])
    expect(k).toBe('0:1:Гарчиг')
    expect(applyEdits(b, { ...EMPTY_EDITS, text: { [k]: 'Шинэ' } }).pages[0].layers[1].text).toBe('Шинэ')
    expect(applyEdits(b, { ...EMPTY_EDITS, hide: [k] }).pages[0].layers).toHaveLength(1)
    // загвар өөрчлөгдөж давхаргын нэр зөрвөл хуучин засвар хэрэглэгдэхгүй
    expect(applyEdits(b, { ...EMPTY_EDITS, text: { '0:1:Утас': 'x' } }).pages[0].layers[1].text).toBe('А')
  })
})
