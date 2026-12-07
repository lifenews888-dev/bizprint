/**
 * Векторын чимэглэлтэй эхлэлийн загварууд — тус бүр гараар байрлуулсан (текст чимэглэлтэй давхцахгүй).
 * Брэнд, байгууллагын тэмдэггүй; өнгө, хээг хэрэглэгч «Чимэглэл» хэсгээс сольж болно.
 */
import { uid, type El, type FieldKey, type Starter, type Side, type TextEl } from './design'
import type { Deco } from './deco'

type TOpt = Partial<Pick<TextEl, 'weight' | 'color' | 'font' | 'align' | 'upper' | 'spacing' | 'icon' | 'lh'>>
const tx = (key: FieldKey, x: number, y: number, w: number, size: number, o: TOpt = {}): TextEl =>
  ({ id: uid(), kind: 'text', key, x, y, w, size, font: 'Montserrat', weight: 400, color: '#1f2937', align: 'left', ...o })
const logo = (x: number, y: number, w: number, h: number, align: 'left' | 'center' | 'right' = 'left'): El => ({ id: uid(), kind: 'logo', x, y, w, h, align })
const qr = (x: number, y: number, w: number): El => ({ id: uid(), kind: 'qr', x, y, w, color: '#000000', bg: '#ffffff' })
const line = (x: number, y: number, w: number, color: string, h = 0.45): El => ({ id: uid(), kind: 'line', x, y, w, h, color })
const dc = (shape: string, c1: string, c2: string, op = 1, flip: Deco['flip'] = 0): Deco => ({ id: uid('d'), shape, c1, c2, op, flip })
const side = (bgColor: string, els: El[], deco: Deco[] = []): Side => ({ bg: null, bgColor, els, deco })

/** Холбоо барих 4 мөр (дүрстэй) */
const contacts = (x: number, y: number, w: number, color: string, o: TOpt & { gap?: number; size?: number; keys?: FieldKey[] } = {}) =>
  (o.keys || (['phone', 'email', 'web', 'address'] as FieldKey[])).map((key, i) =>
    tx(key, x, y + i * (o.gap ?? 4), w, o.size ?? 6.6, { color, icon: key === 'phone' ? 'phone' : key === 'email' ? 'mail' : key === 'web' ? 'web' : key === 'address' ? 'pin' : null, ...o }))

/** Ар тал: голлуулсан лого, байгууллагын нэр, уриа */
const backCenter = (bg: string, ink: string, sub: string, font: string, deco: Deco[] = [], extra: El[] = []) =>
  side(bg, [logo(30, 11, 30, 13, 'center'), tx('company', 6, 28, 78, 10.5, { weight: 700, color: ink, font, align: 'center' }), tx('slogan', 10, 34.5, 70, 6.6, { color: sub, font, align: 'center' }), ...extra], deco)

const S = (code: string, name: string, category: string, industry: string, style: string, design: () => { front: Side; back: Side }): Starter => ({ code, name, category, industry, style, design })

export const DECO_STARTERS: Starter[] = [
  S('ST-09', 'Монгол хээ', 'Үндэсний', 'public', 'mongol', () => {
    const red = '#7a1f1f', ink = '#2b2118', font = 'Lora'
    return {
      front: side('#fbf7ef', [
        logo(64, 7, 20, 10, 'right'),
        tx('name', 7, 9, 52, 13, { weight: 700, color: ink, font }),
        tx('title', 7, 16, 52, 7.2, { color: red, font }),
        line(7, 21, 10, red, 0.5),
        ...contacts(7, 24.5, 70, '#3f3427', { font, size: 6.6, gap: 3.9 }),
      ], [dc('meander-bottom', red, '#efe3c8')]),
      back: backCenter(red, '#fbf3e2', '#e7c98e', font, [dc('meander-top', '#d9b26f', red), dc('meander-bottom', '#d9b26f', red)]),
    }
  }),
  S('ST-10', 'Хөх долгион', 'Орчин үеийн', 'it', 'modern', () => {
    const blue = '#1d4ed8'
    return {
      front: side('#ffffff', [
        logo(6, 6, 22, 9),
        tx('name', 6, 18, 60, 12.5, { weight: 700, color: '#0f172a' }),
        tx('title', 6, 24.5, 60, 7, { color: blue, weight: 500 }),
        ...contacts(6, 30.5, 38, '#334155', { keys: ['phone', 'email'], size: 6.3, gap: 4 }),
        ...contacts(46, 30.5, 38, '#334155', { keys: ['web', 'address'], size: 6.3, gap: 4 }),
      ], [dc('wave-bottom', blue, '#bfdbfe')]),
      back: side(blue, [qr(37, 9, 16), tx('company', 6, 30, 78, 10, { weight: 700, color: '#ffffff', align: 'center' }), tx('web', 6, 36, 78, 6.5, { color: '#dbeafe', align: 'center' })], [dc('wave-bottom', '#1e3a8a', '#3b82f6')]),
    }
  }),
  S('ST-11', 'Налуу улбар шар', 'Бизнес', 'construction', 'bold', () => {
    const or = '#ea580c'
    return {
      front: side('#ffffff', [
        logo(7, 6, 24, 9),
        tx('name', 7, 19.5, 55, 12.5, { weight: 700, color: '#111827', upper: true, spacing: 0.03 }),
        tx('title', 7, 26, 55, 7, { color: or, weight: 600 }),
        line(7, 30.5, 12, or, 0.6),
        ...contacts(7, 33.5, 56, '#374151', { size: 6.3, gap: 3.8 }),
        qr(69, 34, 14),
      ], [dc('diag-corner', or, '#fdba74')]),
      back: backCenter(or, '#ffffff', '#ffedd5', 'Montserrat', [dc('diag-corner', '#c2410c', '#fb923c', 1, 3)]),
    }
  }),
  S('ST-12', 'Ногоон тойрог', 'Эрүүл мэнд', 'health', 'modern', () => {
    const g = '#166534', font = 'Inter'
    return {
      front: side('#f6fbf7', [
        logo(62, 6, 22, 9, 'right'),
        tx('name', 30, 19, 54, 12.5, { weight: 700, color: '#14532d', align: 'right', font }),
        tx('title', 30, 25.5, 54, 7, { color: '#16a34a', align: 'right', font, weight: 500 }),
        ...contacts(26, 31.5, 58, '#30463a', { align: 'right', font, size: 6.3, gap: 3.9 }),
      ], [dc('arc-corner', g, '#86efac', 1, 3)]),
      back: backCenter(g, '#ffffff', '#bbf7d0', font, [dc('arc-corner', '#15803d', '#22c55e')]),
    }
  }),
  S('ST-13', 'Бараан, алтан зурвас', 'Тансаг', 'finance', 'elegant', () => {
    const gold = '#d4af37', font = 'Playfair Display'
    return {
      front: side('#0f172a', [
        logo(64, 6, 20, 9, 'right'),
        tx('name', 15, 17, 60, 13, { weight: 700, color: '#f8fafc', font }),
        tx('title', 15, 24, 60, 7, { color: gold, font }),
        ...contacts(15, 31, 66, '#cbd5e1', { size: 6.3, gap: 3.9 }),
      ], [dc('edge-left', gold, '#0f172a')]),
      back: backCenter('#0f172a', gold, '#cbd5e1', font, [dc('frame-double', gold, gold, 0.8)]),
    }
  }),
  S('ST-14', 'Хоёр өнгийн хуваалт', 'Гоо сайхан', 'beauty', 'modern', () => {
    const rose = '#9d4b6b', font = 'Montserrat'
    return {
      front: side('#ffffff', [
        logo(1, 20, 23, 12, 'center'),
        tx('name', 32, 10, 52, 12, { weight: 700, color: '#1f2937', font }),
        tx('title', 32, 16.5, 52, 7, { color: rose, font, weight: 500 }),
        line(32, 21.5, 10, rose, 0.5),
        ...contacts(32, 25, 52, '#4b5563', { size: 6.2, gap: 3.9 }),
      ], [dc('split', '#f3dde6', rose)]),
      back: backCenter(rose, '#ffffff', '#f9dbe6', font),
    }
  }),
  S('ST-15', 'Цагираг', 'Минимал', 'professional', 'minimal', () => {
    const navy = '#1e3a8a', font = 'Inter'
    return {
      front: side('#ffffff', [
        logo(6, 6, 22, 9),
        tx('name', 6, 19, 52, 12.5, { weight: 600, color: '#111827', font }),
        tx('title', 6, 25.5, 52, 7, { color: navy, font }),
        ...contacts(6, 32, 54, '#475569', { font, size: 6.3, gap: 3.9 }),
      ], [dc('rings', navy, '#93c5fd', 0.85)]),
      back: side(navy, [
        tx('company', 7, 18, 60, 11, { weight: 700, color: '#ffffff', font }),
        tx('slogan', 7, 25, 55, 6.6, { color: '#bfdbfe', font }),
        tx('web', 7, 41, 50, 6.5, { color: '#dbeafe', font, icon: 'web' }),
        qr(67, 31, 15),
      ], [dc('rings', '#3b5bcc', '#60a5fa', 0.6)]),
    }
  }),
  S('ST-16', 'Ногоон, алтан хүрээ', 'Тансаг', 'arts', 'elegant', () => {
    const gold = '#c9a54a', font = 'Playfair Display'
    return {
      front: side('#123d2b', [
        logo(35, 8, 20, 8, 'center'),
        tx('name', 8, 19, 74, 13, { weight: 700, color: '#f5efe0', font, align: 'center' }),
        tx('title', 8, 25.5, 74, 7, { color: gold, font, align: 'center' }),
        line(40, 30.5, 10, gold, 0.4),
        ...contacts(8, 33.5, 74, '#e5e7eb', { align: 'center', size: 6.2, gap: 3.8, keys: ['phone', 'email', 'web'] }),
      ], [dc('frame-double', gold, gold)]),
      back: backCenter('#123d2b', gold, '#e5e7eb', font, [dc('frame', gold, gold, 0.9)]),
    }
  }),
  S('ST-17', 'Цэгэн хээ', 'Минимал', 'it', 'pattern', () => {
    const font = 'Roboto'
    return {
      front: side('#ffffff', [
        tx('name', 6, 7, 56, 13, { weight: 700, color: '#111827', font }),
        tx('title', 6, 13.5, 56, 7, { color: '#6b7280', font }),
        logo(6, 20, 20, 8),
        ...contacts(6, 32, 54, '#374151', { font, size: 6.3, gap: 3.9 }),
      ], [dc('dots', '#111827', '#111827', 0.22)]),
      back: side('#111827', [tx('company', 6, 23, 78, 11, { weight: 700, color: '#ffffff', font, align: 'center' }), tx('web', 6, 30, 78, 6.6, { color: '#9ca3af', font, align: 'center' })], [dc('dots', '#ffffff', '#ffffff', 0.18, 1)]),
    }
  }),
  S('ST-18', 'Шөнийн градиент', 'Орчин үеийн', 'entertainment', 'bold', () => {
    const deco = [dc('grad-diag', '#1e1b4b', '#4c1d95'), dc('grad-glow', '#a855f7', '#1e1b4b', 0.55)]
    return {
      front: side('#1e1b4b', [
        logo(35, 7, 20, 9, 'center'),
        tx('name', 6, 20, 78, 13, { weight: 700, color: '#ffffff', align: 'center', spacing: 0.02 }),
        tx('title', 6, 26.5, 78, 7, { color: '#c4b5fd', align: 'center' }),
        ...contacts(6, 33, 78, '#e0e7ff', { align: 'center', size: 6.2, gap: 3.8, keys: ['phone', 'email', 'web'] }),
      ], deco),
      back: side('#1e1b4b', [qr(37, 10, 16), tx('company', 6, 31, 78, 9.5, { weight: 700, color: '#ffffff', align: 'center' }), tx('web', 6, 37, 78, 6.4, { color: '#c4b5fd', align: 'center' })], [dc('grad-diag', '#4c1d95', '#1e1b4b'), dc('grad-glow', '#a855f7', '#1e1b4b', 0.4, 3)]),
    }
  }),
  S('ST-19', 'Гурвалжин мозайк', 'Хээтэй', 'retail', 'pattern', () => {
    const teal = '#0f766e'
    return {
      front: side('#ffffff', [
        logo(6, 6, 22, 9),
        tx('name', 6, 19, 52, 12.5, { weight: 700, color: '#0f172a' }),
        tx('title', 6, 25.5, 52, 7, { color: teal, weight: 500 }),
        ...contacts(6, 32, 56, '#334155', { size: 6.3, gap: 3.9 }),
      ], [dc('triangles', teal, '#5eead4', 1, 2)]),
      back: backCenter(teal, '#ffffff', '#ccfbf1', 'Montserrat', [dc('triangles', '#115e59', '#14b8a6', 0.9)]),
    }
  }),
  S('ST-20', 'Улаан сум', 'Бизнес', 'auto', 'bold', () => {
    const red = '#b91c1c', font = 'Oswald'
    return {
      front: side('#ffffff', [
        logo(6, 6, 22, 9),
        tx('name', 6, 19, 54, 14, { weight: 600, color: '#111827', font, upper: true, spacing: 0.03 }),
        tx('title', 6, 26.5, 54, 7.5, { color: red, font }),
        ...contacts(6, 33, 54, '#374151', { size: 6.3, gap: 3.9 }),
      ], [dc('chevron', red, '#fca5a5')]),
      back: backCenter(red, '#ffffff', '#fee2e2', font, [dc('chevron', '#991b1b', '#ef4444', 1, 1)]),
    }
  }),
  S('ST-21', 'Уул нуруу', 'Байгаль', 'travel', 'nature', () => {
    const navy = '#1e3a8a', font = 'Montserrat'
    return {
      front: side('#f8fafc', [
        logo(62, 6, 22, 9, 'right'),
        tx('name', 6, 8, 54, 12.5, { weight: 700, color: '#0f172a', font }),
        tx('title', 6, 14.5, 54, 7, { color: navy, font, weight: 500 }),
        ...contacts(6, 21, 70, '#334155', { size: 6.3, gap: 3.8 }),
      ], [dc('mountains', navy, '#93c5fd')]),
      back: backCenter(navy, '#ffffff', '#bfdbfe', font, [dc('mountains', '#172554', '#3b5bcc', 0.9)]),
    }
  }),
  S('ST-22', 'Хүрэн хүрээ', 'Тансаг', 'food', 'elegant', () => {
    const br = '#7c2d12', font = 'Lora'
    return {
      front: side('#f7f0e6', [
        logo(35, 8, 20, 8, 'center'),
        tx('name', 8, 19, 74, 12.5, { weight: 700, color: '#3b1d0e', font, align: 'center' }),
        tx('title', 8, 25.5, 74, 7, { color: br, font, align: 'center' }),
        ...contacts(8, 32, 74, '#57412f', { align: 'center', font, size: 6.2, gap: 3.8, keys: ['phone', 'email', 'address'] }),
      ], [dc('border-fill', br, br)]),
      back: backCenter(br, '#f7f0e6', '#e8cfae', font, [dc('frame', '#e8cfae', '#e8cfae', 0.8)]),
    }
  }),
  S('ST-23', 'Зөөлөн ягаан', 'Хөгжилтэй', 'pets', 'fun', () => {
    const pink = '#db2777', font = 'Comfortaa'
    return {
      front: side('#fdf2f8', [
        logo(62, 6, 22, 9, 'right'),
        tx('name', 7, 17, 60, 12.5, { weight: 700, color: '#500724', font }),
        tx('title', 7, 23.5, 60, 7, { color: pink, font }),
        ...contacts(7, 30, 60, '#6b2145', { font, size: 6.2, gap: 3.9 }),
      ], [dc('blob', '#f9a8d4', '#fbcfe8')]),
      back: backCenter('#f9a8d4', '#500724', '#831843', font, [dc('blob', '#f472b6', '#fbcfe8', 1, 3)]),
    }
  }),
]
