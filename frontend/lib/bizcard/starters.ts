/**
 * Векторын чимэглэлтэй эхлэлийн загварууд — тус бүр гараар байрлуулсан (текст чимэглэлтэй давхцахгүй).
 * Брэнд, байгууллагын тэмдэггүй; өнгө, хээг хэрэглэгч «Чимэглэл» хэсгээс сольж болно.
 */
import { uid, type El, type FieldKey, type Starter, type Side, type TextEl } from './design'
import type { Deco } from './deco'

type TOpt = Partial<Pick<TextEl, 'weight' | 'color' | 'font' | 'align' | 'upper' | 'spacing' | 'icon' | 'lh'>>
const tx = (key: FieldKey | 'custom', x: number, y: number, w: number, size: number, o: TOpt = {}): TextEl =>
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

/* ───────────── Бусад төрлийн карт (./kinds) ───────────── */
const ct = (text: string, x: number, y: number, w: number, size: number, o: TOpt = {}): TextEl => ({ ...tx('custom', x, y, w, size, o), text })
const stamps = (x: number, y: number, w: number, h: number, count: number, color: string): El => ({ id: uid(), kind: 'stamps', x, y, w, h, count, color })
const K = (kind: string, code: string, name: string, category: string, industry: string, style: string, design: () => { front: Side; back: Side }): Starter => ({ ...S(code, name, category, industry, style, design), kind })

export const CARD_STARTERS: Starter[] = [
  /* — Бэлгийн карт — */
  K('gift', 'GF-01', 'Алтан бэлэг', 'Тансаг', 'beauty', 'elegant', () => {
    const gold = '#d4af37', font = 'Playfair Display'
    return {
      front: side('#111827', [
        ct('БЭЛГИЙН КАРТ', 8, 8, 74, 6.5, { color: gold, align: 'center', spacing: 0.35, weight: 600 }),
        tx('amount', 8, 15, 74, 26, { color: '#f8f5ee', font, weight: 700, align: 'center' }),
        tx('company', 8, 29, 74, 8.5, { color: gold, font, align: 'center' }),
        tx('serial', 8, 44, 36, 6, { color: '#94a3b8' }),
        tx('valid', 46, 44, 36, 6, { color: '#94a3b8', align: 'right' }),
      ], [dc('frame-double', gold, gold, 0.9)]),
      back: side('#f8f5ee', [
        logo(30, 7, 30, 11, 'center'),
        tx('terms', 10, 21, 70, 6.4, { color: '#4b5563', align: 'center', lh: 1.35 }),
        line(40, 29, 10, gold, 0.4),
        ...contacts(8, 33, 74, '#374151', { align: 'center', size: 6.2, gap: 3.8, keys: ['phone', 'web', 'address'] }),
      ], [dc('frame', gold, gold, 0.7)]),
    }
  }),
  K('gift', 'GF-02', 'Ягаан бэлэг', 'Хөгжилтэй', 'beauty', 'fun', () => {
    const pink = '#db2777', font = 'Comfortaa'
    return {
      front: side('#fdf2f8', [
        logo(62, 7, 22, 10, 'right'),
        ct('Бэлгийн карт', 8, 9, 50, 8, { color: pink, font, weight: 700 }),
        tx('amount', 8, 16, 60, 24, { color: '#500724', font, weight: 700 }),
        tx('company', 8, 30, 60, 8, { color: '#831843', font, weight: 600 }),
        tx('serial', 8, 42, 40, 6, { color: '#9d174d', font }),
        tx('valid', 8, 45.8, 40, 6, { color: '#9d174d', font }),
      ], [dc('blob', '#f9a8d4', '#fbcfe8')]),
      back: side(pink, [
        tx('company', 6, 12, 78, 10, { color: '#ffffff', font, weight: 700, align: 'center' }),
        tx('terms', 12, 19, 66, 6.3, { color: '#fce7f3', font, align: 'center', lh: 1.35 }),
        ...contacts(8, 31, 74, '#ffffff', { align: 'center', size: 6.2, gap: 3.8, keys: ['phone', 'web', 'address'] }),
      ], [dc('blob', '#be185d', '#f472b6', 1, 3)]),
    }
  }),
  K('gift', 'GF-03', 'Ногоон тууз бэлэг', 'Минимал', 'retail', 'minimal', () => {
    const g = '#0f766e'
    return {
      front: side('#ffffff', [
        logo(16, 7, 24, 10),
        ct('БЭЛГИЙН КАРТ', 16, 22, 60, 6.5, { color: g, spacing: 0.3, weight: 600 }),
        tx('amount', 16, 26.5, 66, 22, { color: '#0f172a', weight: 700 }),
        tx('serial', 16, 44, 32, 6, { color: '#64748b' }),
        tx('valid', 48, 44, 36, 6, { color: '#64748b', align: 'right' }),
      ], [dc('edge-left', g, '#99f6e4')]),
      back: side(g, [
        tx('company', 8, 12, 74, 10, { color: '#ffffff', weight: 700 }),
        tx('terms', 8, 19, 60, 6.3, { color: '#ccfbf1', lh: 1.35 }),
        ...contacts(8, 31, 54, '#ecfeff', { size: 6.2, gap: 3.8, keys: ['phone', 'web', 'address'] }),
        qr(67, 31, 15),
      ]),
    }
  }),
  K('gift', 'GF-04', 'Баярын градиент', 'Орчин үеийн', 'entertainment', 'bold', () => ({
    front: side('#312e81', [
      ct('БЭЛГИЙН КАРТ', 8, 9, 74, 6.5, { color: '#c4b5fd', align: 'center', spacing: 0.35, weight: 600 }),
      tx('amount', 8, 16, 74, 26, { color: '#ffffff', weight: 700, align: 'center' }),
      tx('company', 8, 30.5, 74, 8, { color: '#e0e7ff', align: 'center', weight: 500 }),
      tx('valid', 8, 44, 74, 6, { color: '#c7d2fe', align: 'center' }),
    ], [dc('grad-diag', '#312e81', '#be185d'), dc('grad-glow', '#f472b6', '#312e81', 0.5)]),
    back: side('#ffffff', [
      logo(30, 7, 30, 11, 'center'),
      tx('serial', 8, 21, 74, 7, { color: '#312e81', align: 'center', weight: 600 }),
      tx('terms', 12, 27, 66, 6.2, { color: '#4b5563', align: 'center', lh: 1.35 }),
      ...contacts(8, 37, 74, '#374151', { align: 'center', size: 6.2, gap: 3.8, keys: ['phone', 'web'] }),
    ], [dc('band-bottom', '#be185d', '#312e81')]),
  })),

  /* — Урамшууллын (тамганы) карт — */
  K('loyalty', 'LY-01', 'Кофе тамга', 'Хоол, кафе', 'food', 'elegant', () => {
    const coffee = '#3b2416', cream = '#f5efe6', font = 'Lora'
    return {
      front: side(coffee, [
        logo(30, 8, 30, 12, 'center'),
        tx('company', 6, 23, 78, 13, { color: cream, font, weight: 700, align: 'center' }),
        tx('slogan', 6, 30.5, 78, 7, { color: '#d6b98c', font, align: 'center' }),
        ...contacts(6, 39, 78, '#e7dccb', { align: 'center', size: 6.2, gap: 3.8, keys: ['hours', 'phone'] }),
      ], [dc('frame', '#d6b98c', '#d6b98c', 0.6)]),
      back: side(cream, [
        ct('Урамшууллын карт', 7, 6, 60, 10, { color: coffee, font, weight: 700 }),
        tx('offer', 7, 12.5, 60, 7, { color: '#92400e', font }),
        stamps(7, 20, 76, 25, 10, coffee),
        ct('Худалдан авалт бүрт нэг тамга', 7, 47, 76, 5.8, { color: '#78716c', font }),
      ]),
    }
  }),
  K('loyalty', 'LY-02', 'Ногоон тамга', 'Орчин үеийн', 'food', 'modern', () => {
    const g = '#15803d'
    return {
      front: side('#ffffff', [
        logo(6, 7, 24, 10),
        tx('company', 6, 22, 60, 13, { color: '#14532d', weight: 700 }),
        tx('slogan', 6, 29.5, 60, 7, { color: g }),
        ...contacts(6, 37, 60, '#374151', { size: 6.2, gap: 3.8, keys: ['phone', 'address'] }),
      ], [dc('arc-corner', g, '#86efac')]),
      back: side('#f0fdf4', [
        ct('Тамга цуглуулаад', 7, 6, 60, 7, { color: '#166534' }),
        tx('offer', 7, 11, 76, 10, { color: '#14532d', weight: 700 }),
        stamps(7, 21, 58, 24, 8, g),
        qr(69, 25, 14),
        ct('QR уншуулж онлайнаар', 66, 41, 20, 5.2, { color: '#166534', align: 'center' }),
      ]),
    }
  }),
  K('loyalty', 'LY-03', 'Хар цагаан тамга', 'Минимал', 'beauty', 'minimal', () => ({
    front: side('#111827', [
      tx('company', 6, 20, 78, 14, { color: '#ffffff', weight: 700, align: 'center', upper: true, spacing: 0.08 }),
      tx('slogan', 6, 28.5, 78, 7, { color: '#9ca3af', align: 'center' }),
      tx('phone', 6, 41, 78, 6.5, { color: '#d1d5db', align: 'center', icon: 'phone' }),
    ], [dc('dots', '#ffffff', '#ffffff', 0.15)]),
    back: side('#ffffff', [
      tx('offer', 7, 7, 76, 9, { color: '#111827', weight: 700, align: 'center' }),
      stamps(7, 17, 76, 26, 10, '#111827'),
      ct('Нэр: ____________________', 7, 46, 76, 6.2, { color: '#6b7280' }),
    ]),
  })),

  /* — Хөнгөлөлтийн, гишүүнчлэлийн карт — */
  K('discount', 'DC-01', 'VIP хар алт', 'Тансаг', 'beauty', 'elegant', () => {
    const gold = '#d4af37'
    return {
      front: side('#0b0b0f', [
        logo(6, 6, 24, 10),
        ct('VIP', 62, 6, 22, 9, { color: gold, weight: 700, align: 'right', spacing: 0.2 }),
        tx('offer', 6, 20, 50, 30, { color: gold, weight: 700 }),
        ct('ХӨНГӨЛӨЛТ', 6, 33.5, 50, 7, { color: '#e5e7eb', spacing: 0.3 }),
        tx('serial', 6, 45, 40, 6.5, { color: '#9ca3af', spacing: 0.1 }),
        tx('valid', 46, 45, 38, 6, { color: '#9ca3af', align: 'right' }),
      ], [dc('ribbon', gold, '#8a6d1f', 0.35)]),
      back: side('#ffffff', [
        tx('company', 7, 8, 76, 10, { color: '#0b0b0f', weight: 700 }),
        tx('terms', 7, 15, 60, 6.3, { color: '#4b5563', lh: 1.35 }),
        ...contacts(7, 31, 56, '#374151', { size: 6.2, gap: 3.8, keys: ['phone', 'web'] }),
        ct('Эзэмшигч: ____________', 7, 44, 56, 6.2, { color: '#6b7280' }),
        qr(68, 30, 15),
      ], [dc('band-top', gold, '#0b0b0f')]),
    }
  }),
  K('discount', 'DC-02', 'Цэнхэр гишүүнчлэл', 'Бизнес', 'health', 'modern', () => {
    const b = '#1d4ed8'
    return {
      front: side(b, [
        logo(6, 6, 24, 10),
        ct('ГИШҮҮНЧЛЭЛИЙН КАРТ', 6, 20, 78, 7, { color: '#bfdbfe', spacing: 0.25, weight: 600 }),
        tx('company', 6, 25.5, 78, 12, { color: '#ffffff', weight: 700 }),
        tx('serial', 6, 42, 50, 7.5, { color: '#ffffff', spacing: 0.12, weight: 500 }),
        tx('valid', 46, 46, 38, 6, { color: '#bfdbfe', align: 'right' }),
      ], [dc('circles', '#3b82f6', '#1e40af', 0.8)]),
      back: side('#ffffff', [
        tx('offer', 7, 8, 40, 20, { color: b, weight: 700 }),
        ct('хөнгөлөлт бүх үйлчилгээнд', 7, 18.5, 50, 6.5, { color: '#334155' }),
        ...contacts(7, 30, 56, '#334155', { size: 6.2, gap: 3.8, keys: ['phone', 'web'] }),
        qr(68, 30, 15),
      ], [dc('wave-bottom', b, '#bfdbfe')]),
    }
  }),
  K('discount', 'DC-03', 'Улбар шар хөнгөлөлт', 'Тод', 'retail', 'bold', () => {
    const o = '#ea580c'
    return {
      front: side('#ffffff', [
        tx('offer', 6, 10, 45, 34, { color: o, weight: 800 }),
        ct('ХӨНГӨЛӨЛТ', 6, 27, 45, 8, { color: '#111827', weight: 700, spacing: 0.15 }),
        tx('company', 6, 37, 50, 8, { color: '#374151', weight: 600 }),
        tx('valid', 6, 44, 50, 6, { color: '#6b7280' }),
      ], [dc('diag-split', o, '#fdba74', 1, 1)]),
      back: side(o, [
        logo(30, 8, 30, 11, 'center'),
        tx('terms', 10, 22, 70, 6.3, { color: '#fff7ed', align: 'center', lh: 1.35 }),
        ...contacts(8, 33, 74, '#ffffff', { align: 'center', size: 6.2, gap: 3.8, keys: ['phone', 'web', 'address'] }),
      ]),
    }
  }),

  /* — Цаг товлох карт — */
  K('appointment', 'AP-01', 'Цэвэр цаг товлолт', 'Эрүүл мэнд', 'health', 'modern', () => {
    const t = '#0e7490'
    return {
      front: side('#ffffff', [
        logo(6, 6, 24, 10),
        tx('company', 6, 18, 78, 10.5, { color: '#0f172a', weight: 700 }),
        ...contacts(6, 26, 70, '#334155', { size: 6.2, gap: 3.8, keys: ['phone', 'hours', 'address'] }),
      ], [dc('wave-bottom', t, '#a5f3fc')]),
      back: side('#f0fdff', [
        ct('Таны дараагийн цаг', 7, 6, 76, 10, { color: t, weight: 700 }),
        ct('Огноо', 7, 17, 20, 6.5, { color: '#334155' }), line(25, 21, 58, '#94a3b8', 0.25),
        ct('Гараг', 7, 24, 20, 6.5, { color: '#334155' }), line(25, 28, 58, '#94a3b8', 0.25),
        ct('Цаг', 7, 31, 20, 6.5, { color: '#334155' }), line(25, 35, 58, '#94a3b8', 0.25),
        ct('Эмч', 7, 38, 20, 6.5, { color: '#334155' }), line(25, 42, 58, '#94a3b8', 0.25),
        tx('message', 7, 46, 76, 5.6, { color: '#64748b' }),
      ]),
    }
  }),
  K('appointment', 'AP-02', 'Гоо сайхны цаг', 'Гоо сайхан', 'beauty', 'elegant', () => {
    const r = '#9d4b6b', font = 'Lora'
    return {
      front: side('#fbf5f7', [
        logo(35, 7, 20, 9, 'center'),
        tx('company', 6, 19, 78, 12, { color: '#3f1d2b', font, weight: 700, align: 'center' }),
        tx('hours', 6, 26.5, 78, 6.6, { color: r, font, align: 'center' }),
        ...contacts(6, 34, 78, '#57374a', { align: 'center', font, size: 6.2, gap: 3.8, keys: ['phone', 'address'] }),
      ], [dc('frame', r, r, 0.6)]),
      back: side('#ffffff', [
        ct('Уулзалтын цаг', 6, 6, 78, 10, { color: r, font, weight: 700, align: 'center' }),
        ct('Огноо ______________   Цаг ________', 6, 18, 78, 7, { color: '#3f1d2b', font, align: 'center' }),
        ct('Огноо ______________   Цаг ________', 6, 26, 78, 7, { color: '#3f1d2b', font, align: 'center' }),
        ct('Огноо ______________   Цаг ________', 6, 34, 78, 7, { color: '#3f1d2b', font, align: 'center' }),
        tx('message', 8, 44, 74, 5.6, { color: '#8a6a79', font, align: 'center' }),
      ], [dc('frame', r, r, 0.4)]),
    }
  }),

  /* — Танилцуулга, тараах карт — */
  K('promo', 'PR-01', 'Шинэ нээлт', 'Тод', 'beauty', 'bold', () => {
    const p = '#be185d'
    return {
      front: side('#ffffff', [
        tx('slogan', 6, 7, 56, 7, { color: p, weight: 700, upper: true, spacing: 0.15 }),
        tx('company', 6, 12.5, 56, 14, { color: '#111827', weight: 800 }),
        tx('offer', 6, 22, 56, 9, { color: p, weight: 700 }),
        tx('services', 6, 30, 52, 6.4, { color: '#374151', lh: 1.4 }),
        tx('hours', 6, 44, 52, 6.2, { color: '#6b7280' }),
      ], [dc('chevron', p, '#fbcfe8')]),
      back: side(p, [
        logo(6, 8, 24, 10),
        ...contacts(6, 24, 54, '#ffffff', { size: 6.4, gap: 4.2, keys: ['phone', 'web', 'address'] }),
        qr(67, 28, 16),
        ct('Цаг захиалах', 64, 46, 22, 5.6, { color: '#fce7f3', align: 'center' }),
      ]),
    }
  }),
  K('promo', 'PR-02', 'Үйлчилгээний жагсаалт', 'Бизнес', 'auto', 'modern', () => {
    const n = '#0f172a', y = '#facc15'
    return {
      front: side(n, [
        logo(6, 6, 24, 10),
        tx('company', 6, 19, 78, 12, { color: '#ffffff', weight: 700 }),
        tx('services', 6, 26, 70, 6.6, { color: '#cbd5e1', lh: 1.45 }),
        tx('offer', 6, 40, 70, 8, { color: y, weight: 700 }),
      ], [dc('band-bottom', y, '#334155')]),
      back: side('#ffffff', [
        tx('slogan', 6, 7, 60, 9, { color: n, weight: 700 }),
        ...contacts(6, 17, 56, '#334155', { size: 6.4, gap: 4.2, keys: ['phone', 'web', 'hours', 'address'] }),
        qr(68, 18, 16),
      ], [dc('band-bottom', y, n)]),
    }
  }),
  K('promo', 'PR-03', 'Ногоон санал', 'Байгаль', 'agriculture', 'nature', () => {
    const g = '#166534', font = 'Montserrat'
    return {
      front: side('#f7fbf4', [
        logo(62, 6, 22, 10, 'right'),
        tx('company', 6, 8, 54, 12, { color: '#14532d', font, weight: 700 }),
        tx('slogan', 6, 15, 54, 7, { color: g, font }),
        tx('services', 6, 22, 56, 6.4, { color: '#365314', lh: 1.4 }),
      ], [dc('mountains', g, '#86efac')]),
      back: side(g, [
        tx('offer', 6, 9, 78, 13, { color: '#ffffff', weight: 800, align: 'center' }),
        ...contacts(8, 24, 74, '#dcfce7', { align: 'center', size: 6.3, gap: 4, keys: ['hours', 'phone', 'address'] }),
      ], [dc('mountains', '#14532d', '#22c55e', 0.7)]),
    }
  }),

  /* — Талархлын карт — */
  K('thanks', 'TY-01', 'Баярлалаа — зөөлөн', 'Хөгжилтэй', 'arts', 'fun', () => {
    const font = 'Playfair Display', r = '#9d4b6b'
    return {
      front: side('#fbf5ef', [
        ct('Баярлалаа', 6, 14, 78, 24, { color: '#3f1d2b', font, weight: 700, align: 'center' }),
        tx('message', 10, 29, 70, 7, { color: r, font, align: 'center' }),
        tx('company', 6, 43, 78, 7, { color: '#57374a', align: 'center', weight: 600 }),
      ], [dc('blob', '#f3d5c0', '#f9e3d3'), dc('frame', r, r, 0.35)]),
      back: side('#ffffff', [
        logo(30, 8, 30, 11, 'center'),
        tx('offer', 10, 23, 70, 7.5, { color: r, weight: 700, align: 'center' }),
        ...contacts(8, 34, 74, '#4b5563', { align: 'center', size: 6.2, gap: 3.8, keys: ['web', 'phone'] }),
      ]),
    }
  }),
  K('thanks', 'TY-02', 'Баярлалаа — хар', 'Минимал', 'retail', 'minimal', () => ({
    front: side('#111827', [
      ct('THANK YOU', 6, 13, 78, 8, { color: '#d4af37', align: 'center', spacing: 0.4, weight: 600 }),
      ct('Баярлалаа', 6, 19, 78, 22, { color: '#ffffff', align: 'center', weight: 700, font: 'Playfair Display' }),
      tx('message', 8, 33, 74, 6.8, { color: '#cbd5e1', align: 'center' }),
      tx('company', 6, 44, 78, 6.5, { color: '#9ca3af', align: 'center', spacing: 0.1 }),
    ], [dc('brackets', '#d4af37', '#d4af37', 0.8)]),
    back: side('#ffffff', [
      tx('offer', 8, 14, 74, 8, { color: '#111827', align: 'center', weight: 700 }),
      qr(38, 23, 14),
      tx('web', 6, 41, 78, 6.3, { color: '#4b5563', align: 'center', icon: 'web' }),
    ]),
  })),
]

/* ---------------- Урилга (A6 босоо, 105×148 мм) ----------------
 * Нүүр: зочны нэр, арга хэмжээ, урьж буй хүн, үг, огноо, цаг, газар.
 * Ар: QR — цахим урилга (байршил, хөтөлбөр, ирэх эсэхээ мэдэгдэх). Хувийн урилгад QR зочин бүрт өөр.
 */
const A6 = { w: 105, h: 148 }
const inviteFront = (o: { ink: string; accent: string; muted: string; head: string; body: string }) => [
  tx('guest', 10, 17, 85, 8.6, { color: o.muted, font: o.body, align: 'center' }),
  tx('event', 10, 27, 85, 8.6, { color: o.accent, font: 'Montserrat', weight: 600, align: 'center', upper: true, spacing: 0.22 }),
  tx('host', 7, 36, 91, 21, { color: o.ink, font: o.head, weight: 700, align: 'center', lh: 1.15 }),
  line(42.5, 62, 20, o.accent, 0.5),
  tx('message', 13, 68, 79, 8.8, { color: o.muted, font: o.body, align: 'center', lh: 1.45 }),
  tx('date', 8, 94, 89, 11, { color: o.ink, font: o.head, weight: 700, align: 'center' }),
  tx('time', 8, 102, 89, 8.8, { color: o.muted, font: o.body, align: 'center' }),
  tx('venue', 12, 109, 81, 8.8, { color: o.muted, font: o.body, align: 'center', lh: 1.35 }),
]
const inviteBack = (o: { ink: string; accent: string; muted: string; head: string; body: string }) => [
  tx('host', 8, 20, 89, 13, { color: o.ink, font: o.head, weight: 700, align: 'center' }),
  tx('event', 10, 31, 85, 7.6, { color: o.accent, font: 'Montserrat', weight: 600, align: 'center', upper: true, spacing: 0.22 }),
  qr(36.5, 48, 32),
  tx('rsvp', 12, 86, 81, 8.4, { color: o.muted, font: o.body, align: 'center', lh: 1.4 }),
]
const IV = (code: string, name: string, style: string, bg: string, backBg: string, o: Parameters<typeof inviteFront>[0], ob: Parameters<typeof inviteFront>[0], deco: Deco[], backDeco: Deco[]): Starter =>
  ({ code, name, category: 'Урилга', industry: 'event', style, kind: 'invitation', design: () => ({ size: { ...A6 }, front: side(bg, inviteFront(o), deco), back: side(backBg, inviteBack(ob), backDeco) }) })

export const INVITE_STARTERS: Starter[] = [
  (() => { const o = { ink: '#2b2118', accent: '#a8834a', muted: '#5b4d3c', head: 'Playfair Display', body: 'Lora' }
    return IV('IV-01', 'Сонгодог алтан хүрээ', 'classic', '#fbf7ef', '#fbf7ef', o, o, [dc('frame-double', '#b8955a', '#fbf7ef')], [dc('frame-double', '#b8955a', '#fbf7ef')]) })(),
  (() => { const o = { ink: '#2b2118', accent: '#7a1f1f', muted: '#4a3a2c', head: 'Lora', body: 'Lora' }
    return IV('IV-02', 'Монгол хээ', 'mongol', '#fbf3e2', '#fbf3e2', o, o, [dc('meander-top', '#7a1f1f', '#fbf3e2'), dc('meander-bottom', '#7a1f1f', '#fbf3e2')], [dc('meander-top', '#7a1f1f', '#fbf3e2'), dc('meander-bottom', '#7a1f1f', '#fbf3e2')]) })(),
  (() => { const o = { ink: '#ffffff', accent: '#e6c37a', muted: '#cbd5e1', head: 'Playfair Display', body: 'Montserrat' }
    return IV('IV-03', 'Шөнийн алт', 'modern', '#0f172a', '#0f172a', o, o, [dc('rings', '#e6c37a', '#0f172a', 0.35)], [dc('brackets', '#e6c37a', '#0f172a')]) })(),
  (() => { const o = { ink: '#1f2937', accent: '#d9531f', muted: '#4b5563', head: 'Montserrat', body: 'Montserrat' }
    return IV('IV-04', 'Баярын (төрсөн өдөр, нээлт)', 'fun', '#ffffff', '#fff7ed', o, o, [dc('circles', '#fdba74', '#fde68a', 0.6)], [dc('wave-bottom', '#fdba74', '#fff7ed')]) })(),
]
