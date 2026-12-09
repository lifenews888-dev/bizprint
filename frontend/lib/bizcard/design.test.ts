import { describe, expect, it } from 'vitest'
import { SAFE, TRIM, PRESETS, STARTERS, SAMPLE, applyPreset, checkDesign, fromPreset, restyle, valueOf, type El, type TextEl } from './design'

const inside = (e: El) => {
  if (e.kind === 'rect' || e.kind === 'line') return true // чимэглэл bleed хүртэл гарч болно
  const h = e.kind === 'text' ? e.size * 0.3528 * 1.25 : e.kind === 'qr' ? e.w : e.h
  return e.x >= SAFE - 0.3 && e.y >= SAFE - 0.3 && e.x + e.w <= TRIM.w - SAFE + 0.3 && e.y + h <= TRIM.h - SAFE + 0.3
}

describe('нэрийн хуудасны загвар', () => {
  it('бүх бэлдэц, эхлэлийн загвар аюулгүй бүсэд багтана', () => {
    for (const p of PRESETS) {
      const d = fromPreset(p.id)
      for (const e of [...d.front.els, ...(d.back?.els || [])]) expect(inside(e), `${p.id} ${e.kind} ${(e as TextEl).key || ''}`).toBe(true)
    }
    for (const s of STARTERS) expect(s.design().front.els.length).toBeGreaterThan(2)
  })

  it('нэр, утас хоосон бол алдаа; бүрэн бол алдаагүй', () => {
    const d = fromPreset('left')
    expect(checkDesign(d, {}, () => null).filter((i) => i.level === 'error')).toHaveLength(2)
    expect(checkDesign(d, SAMPLE, () => null)).toHaveLength(0)
  })

  it('чанар муу дэвсгэр, жижиг QR-ийг анхааруулна', () => {
    const d = fromPreset('left', { frontBg: 'bg.jpg' })
    const qr = d.front.els.find((e) => e.kind === 'qr')!
    qr.w = 10
    const issues = checkDesign(d, SAMPLE, (u) => (u === 'bg.jpg' ? { w: 400, h: 250 } : null))
    expect(issues.some((i) => /чанар бага/.test(i.text))).toBe(true)
    expect(issues.some((i) => /QR код жижиг/.test(i.text))).toBe(true)
  })

  it('бэлдэц солиход дэвсгэр, өнгө хэвээр; restyle өнгө, фонт солино', () => {
    const d = fromPreset('left', { frontBg: 'x.jpg', bgColor: '#000000', tone: 'dark' })
    const n = applyPreset(d, 'center')
    expect(n.front.bg).toBe('x.jpg')
    expect(n.front.bgColor).toBe('#000000')
    const r = restyle(n, { ink: '#123456', font: 'Lora' })
    const name = r.front.els.find((e): e is TextEl => e.kind === 'text' && e.key === 'name')!
    expect(name.color).toBe('#123456')
    expect(name.font).toBe('Lora')
  })

  it('том үсэг, тогтмол текст', () => {
    const el: TextEl = { id: 'a', kind: 'text', key: 'name', x: 0, y: 0, w: 10, size: 10, font: 'Inter', weight: 400, color: '#000', align: 'left', upper: true }
    expect(valueOf(el, { name: 'Өлзий үүрээ' })).toBe('ӨЛЗИЙ ҮҮРЭЭ')
    expect(valueOf({ ...el, key: 'custom', text: 'Сайн', upper: false }, {})).toBe('Сайн')
  })
})

describe('давхцал', () => {
  it('давхцсан текстийг анхааруулна', () => {
    const d = fromPreset('left')
    const name = d.front.els.find((e): e is TextEl => e.kind === 'text' && e.key === 'name')!
    const title = d.front.els.find((e): e is TextEl => e.kind === 'text' && e.key === 'title')!
    title.y = name.y
    expect(checkDesign(d, SAMPLE, () => null).some((i) => /давхцаж/.test(i.text))).toBe(true)
  })
})

import { stampBack, vcard } from './design'
describe('хуучин засварлагчаас авсан боломжууд', () => {
  it('vCard: нэр, утас, сошиал', () => {
    const v = vcard({ name: 'Б. Өлзийбаяр', phone: '9911-2233', email: 'a@b.mn', facebook: 'bizprintpro', instagram: '@bizprint' })
    expect(v).toContain('N:Б.;Өлзийбаяр;;;')
    expect(v).toContain('TEL;TYPE=CELL:99112233')
    expect(v).toContain('URL;TYPE=facebook:https://facebook.com/bizprintpro')
    expect(v).toContain('URL;TYPE=instagram:https://instagram.com/bizprint')
  })
  it('тамганы карт аюулгүй бүсэд, шалгалтад алдаагүй', () => {
    const back = stampBack(null, { count: 10, title: 'Кофе карт', reward: '10 дахь үнэгүй', color: '#0b5cff', ink: '#111', font: 'Inter' })
    const d = { ...fromPreset('left'), back }
    expect(back.els.some((e) => e.kind === 'stamps')).toBe(true)
    expect(checkDesign(d, { ...SAMPLE }, () => null).filter((i) => i.side === 'back')).toHaveLength(0)
  })
})

describe('Хэмжээ, хоёр хэл (2026-12-09)', () => {
  it('resizeDesign: босоо болгоход элементүүд картын дотор, хэмжээ хадгалагдана', async () => {
    const { resizeDesign, DEFAULT_TRIM } = await import('./design')
    const d = { front: { bg: null, bgColor: '#fff', els: [{ id: 'a', kind: 'text', key: 'name', x: 6, y: 10, w: 70, size: 14, font: 'Montserrat', weight: 700, color: '#000', align: 'left' }, { id: 'q', kind: 'qr', x: 68, y: 33, w: 16 }] }, back: null } as any
    const r = resizeDesign(d, { w: DEFAULT_TRIM.h, h: DEFAULT_TRIM.w })
    expect(r.size).toEqual({ w: 55, h: 90 })
    for (const e of r.front.els) expect(e.x + e.w).toBeLessThanOrEqual(55 + 0.01)
  })
  it('хоёр хэл: ар тал англи утгаа data.en-ээс авна, утас ижил', async () => {
    const { bilingualBack, valueOf, translit, suggestEn } = await import('./design')
    const front = { bg: null, bgColor: '#fff', els: [{ id: 'a', kind: 'text', key: 'name', x: 6, y: 10, w: 70, size: 14, font: 'Montserrat', weight: 700, color: '#000', align: 'left' }, { id: 'b', kind: 'text', key: 'phone', x: 6, y: 30, w: 50, size: 8, font: 'Montserrat', weight: 400, color: '#000', align: 'left' }] } as any
    const back = bilingualBack(front)
    const data = { name: 'Б. Мөнхбат', phone: '80801677', en: { name: 'B. Munkhbat' } }
    expect(valueOf(back.els[0], data)).toBe('B. Munkhbat')
    expect(valueOf(back.els[1], data)).toBe('80801677')
    expect(translit('Б. Мөнхбат')).toBe('B. Munkhbat')
    expect(suggestEn({ title: 'Гүйцэтгэх захирал' }).title).toBe('Chief Executive Officer')
  })
})
