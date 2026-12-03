import { cleanDesign } from './bizcard-designs.service'

describe('bizcard designs', () => {
  const side = { bg: '/uploads/a.jpg', bgColor: '#fff', els: [{ kind: 'text', key: 'name', x: 6, y: 10, w: 50, size: 12 }] }

  it('зөв загварыг хүлээн авна', () => {
    const d = cleanDesign({ front: side, back: null })
    expect(d.front.els).toHaveLength(1)
    expect(d.back).toBeNull()
  })

  it('нүүр талгүй, буруу элемент, аюултай холбоосыг татгалзана', () => {
    expect(() => cleanDesign({ back: side })).toThrow(/Нүүр/)
    expect(() => cleanDesign({ front: { ...side, els: [{ kind: 'script', x: 1, y: 1, w: 1 }] } })).toThrow(/элемент/)
    expect(() => cleanDesign({ front: { ...side, bg: 'javascript:alert(1)' } })).toThrow(/холбоос/)
    expect(() => cleanDesign({ front: { ...side, els: [{ kind: 'text', x: 'a', y: 1, w: 1 }] } })).toThrow(/байрлал/)
  })
})
