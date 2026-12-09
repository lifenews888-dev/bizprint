/**
 * Нэрийн хуудасны векторын чимэглэлийн сан — дэвсгэр дээр давхарлах дүрс, хээ, хүрээ, градиент.
 * Бүгд мм-ээр, тайралтын шугамын зүүн дээд булангаас; bleed (−3…93 × −3…58) хүртэл дүүргэнэ.
 * Вектор тул дэлгэц, 600 dpi хэвлэлийн PDF хоёуланд хурц. Аль ч брэнд, байгууллагын тэмдэггүй.
 */
import { TRIM } from './design'

export type Deco = {
  id: string
  shape: string
  /** үндсэн өнгө */
  c1: string
  /** хоёрдогч өнгө */
  c2: string
  /** тод-бүдэг 0.1…1 */
  op?: number
  /** 0 — хэвээр, 1 — хэвтээ эргүүлэх, 2 — босоо, 3 — хоёулаа */
  flip?: 0 | 1 | 2 | 3
}

type Ctx = CanvasRenderingContext2D
type Draw = (x: Ctx, c1: string, c2: string) => void
// Картын хэмжээ (TRIM) загвар бүрт өөр байж болно — зурах бүрт шинэчилнэ
let W = TRIM.w, H = TRIM.h, R = W + 3, B = H + 3
const L = -3, T = -3
const syncSize = () => { W = TRIM.w; H = TRIM.h; R = W + 3; B = H + 3 }

const poly = (x: Ctx, c: string, pts: number[][]) => {
  x.fillStyle = c
  x.beginPath()
  pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)))
  x.closePath()
  x.fill()
}
const circle = (x: Ctx, c: string, cx: number, cy: number, r: number, stroke = 0) => {
  x.beginPath()
  x.arc(cx, cy, r, 0, Math.PI * 2)
  if (stroke) { x.strokeStyle = c; x.lineWidth = stroke; x.stroke() } else { x.fillStyle = c; x.fill() }
}
const box = (x: Ctx, c: string, a: number, b: number, w: number, h: number) => { x.fillStyle = c; x.fillRect(a, b, w, h) }

/** Монгол хээ (өлзий маягийн тасралтгүй хээ) — y0 өндөрт h зузаан тууз */
function meander(x: Ctx, c: string, y0: number, h: number) {
  const u = h / 5
  x.strokeStyle = c
  x.lineWidth = u * 0.9
  x.lineCap = 'square'
  x.beginPath()
  for (let a = L; a < R; a += u * 6) {
    x.moveTo(a, y0 + h - u / 2)
    x.lineTo(a, y0 + u / 2)
    x.lineTo(a + u * 4, y0 + u / 2)
    x.lineTo(a + u * 4, y0 + h - u * 1.5)
    x.lineTo(a + u * 2, y0 + h - u * 1.5)
    x.lineTo(a + u * 2, y0 + u * 2.5)
    x.moveTo(a, y0 + h - u / 2)
    x.lineTo(a + u * 6, y0 + h - u / 2)
  }
  x.stroke()
}

export const DECOS: { id: string; name: string; group: string; draw: Draw }[] = [
  /* ── Тууз, хэсэглэл ── */
  { id: 'band-bottom', name: 'Доод тууз', group: 'Тууз', draw: (x, a, b) => { box(x, a, L, 51, R - L, B - 51); box(x, b, L, 49.8, R - L, 0.6) } },
  { id: 'band-top', name: 'Дээд тууз', group: 'Тууз', draw: (x, a, b) => { box(x, a, L, T, R - L, 6); box(x, b, L, 3.6, R - L, 0.6) } },
  { id: 'band-left', name: 'Хажуу тууз', group: 'Тууз', draw: (x, a, b) => { box(x, a, L, T, 20, B - T); box(x, b, 17, T, 1.2, B - T) } },
  { id: 'edge-left', name: 'Ирмэгийн зурвас', group: 'Тууз', draw: (x, a, b) => { box(x, a, L, T, 9, B - T); box(x, b, 8.2, T, 0.45, B - T) } },
  { id: 'split', name: 'Хоёр хуваасан', group: 'Тууз', draw: (x, a) => box(x, a, L, T, 29, B - T) },
  { id: 'thin-lines', name: 'Нарийн зураас', group: 'Тууз', draw: (x, a, b) => { box(x, a, L, 50, R - L, 0.8); box(x, b, L, 52, R - L, 0.5); box(x, a, L, 53.6, R - L, 0.3) } },
  /* ── Налуу ── */
  { id: 'diag-corner', name: 'Налуу булан', group: 'Налуу', draw: (x, a, b) => { poly(x, a, [[52, T], [R, T], [R, 34]]); poly(x, b, [[70, T], [R, T], [R, 16]]) } },
  { id: 'diag-split', name: 'Налуу хуваалт', group: 'Налуу', draw: (x, a, b) => { poly(x, a, [[L, T], [42, T], [26, B], [L, B]]); poly(x, b, [[42, T], [45, T], [29, B], [26, B]]) } },
  { id: 'chevron', name: 'Сум', group: 'Налуу', draw: (x, a, b) => { poly(x, a, [[64, T], [R, T], [R, B], [64, B], [78, H / 2]]); poly(x, b, [[58, T], [62, T], [76, H / 2], [62, B], [58, B], [72, H / 2]]) } },
  { id: 'ribbon', name: 'Туузан туяа', group: 'Налуу', draw: (x, a, b) => { poly(x, a, [[L, 40], [R, 22], [R, 30], [L, 48]]); poly(x, b, [[L, 49], [R, 31], [R, 33], [L, 51]]) } },
  { id: 'triangles', name: 'Гурвалжин мозайк', group: 'Налуу', draw: (x, a, b) => {
    const s = 7
    for (let i = 0; i < 6; i++) for (let j = 0; j <= i; j++) {
      const px = R - (i - j + 1) * s, py = B - (j + 1) * s
      poly(x, (i + j) % 2 ? a : b, [[px, py + s], [px + s, py + s], [px + s, py]])
    }
  } },
  /* ── Муруй ── */
  { id: 'wave-bottom', name: 'Доод долгион', group: 'Муруй', draw: (x, a, b) => {
    x.fillStyle = b; x.beginPath(); x.moveTo(L, 47); x.bezierCurveTo(25, 41, 55, 55, R, 45); x.lineTo(R, B); x.lineTo(L, B); x.fill()
    x.fillStyle = a; x.beginPath(); x.moveTo(L, 51); x.bezierCurveTo(30, 45, 60, 58, R, 50); x.lineTo(R, B); x.lineTo(L, B); x.fill()
  } },
  { id: 'wave-top', name: 'Дээд долгион', group: 'Муруй', draw: (x, a, b) => {
    x.fillStyle = b; x.beginPath(); x.moveTo(L, T); x.lineTo(R, T); x.lineTo(R, 14); x.bezierCurveTo(60, 2, 35, 20, L, 10); x.fill()
    x.fillStyle = a; x.beginPath(); x.moveTo(L, T); x.lineTo(R, T); x.lineTo(R, 9); x.bezierCurveTo(62, -2, 30, 14, L, 5); x.fill()
  } },
  { id: 'arc-corner', name: 'Тойргийн булан', group: 'Муруй', draw: (x, a, b) => { circle(x, a, R, B, 30); circle(x, b, R, B, 21) } },
  { id: 'circles', name: 'Бөмбөлгүүд', group: 'Муруй', draw: (x, a, b) => { circle(x, a, 84, 2, 18); circle(x, b, 4, 54, 9); circle(x, b, 70, 18, 3) } },
  { id: 'rings', name: 'Цагираг', group: 'Муруй', draw: (x, a, b) => { for (let r = 6; r <= 34; r += 5) circle(x, r % 2 ? a : b, R - 4, T + 4, r, 0.45) } },
  { id: 'blob', name: 'Зөөлөн толбо', group: 'Муруй', draw: (x, a, b) => {
    x.fillStyle = a; x.beginPath(); x.moveTo(72, B); x.bezierCurveTo(72, 50, 78, 44, 86, 43); x.bezierCurveTo(90, 42, R, 42, R, 38); x.lineTo(R, B); x.fill()
    x.fillStyle = b; x.beginPath(); x.moveTo(L, T); x.lineTo(18, T); x.bezierCurveTo(16, 6, 6, 12, L, 12); x.fill()
  } },
  /* ── Хүрээ ── */
  { id: 'frame', name: 'Хүрээ', group: 'Хүрээ', draw: (x, a) => { x.strokeStyle = a; x.lineWidth = 0.5; x.strokeRect(3, 3, W - 6, H - 6) } },
  { id: 'frame-double', name: 'Давхар хүрээ', group: 'Хүрээ', draw: (x, a, b) => { x.strokeStyle = a; x.lineWidth = 0.7; x.strokeRect(2.5, 2.5, W - 5, H - 5); x.strokeStyle = b; x.lineWidth = 0.25; x.strokeRect(3.8, 3.8, W - 7.6, H - 7.6) } },
  { id: 'brackets', name: 'Булангийн өнцөг', group: 'Хүрээ', draw: (x, a) => {
    x.strokeStyle = a; x.lineWidth = 0.7; const k = 8, m = 3
    x.beginPath()
    x.moveTo(m, m + k); x.lineTo(m, m); x.lineTo(m + k, m)
    x.moveTo(W - m - k, m); x.lineTo(W - m, m); x.lineTo(W - m, m + k)
    x.moveTo(W - m, H - m - k); x.lineTo(W - m, H - m); x.lineTo(W - m - k, H - m)
    x.moveTo(m + k, H - m); x.lineTo(m, H - m); x.lineTo(m, H - m - k)
    x.stroke()
  } },
  { id: 'border-fill', name: 'Өнгөт хүрээ', group: 'Хүрээ', draw: (x, a) => { x.fillStyle = a; x.beginPath(); x.rect(L, T, R - L, B - T); x.rect(W - 4, 4, -(W - 8), H - 8); x.fill('evenodd') } },
  /* ── Хээ ── */
  { id: 'meander-bottom', name: 'Монгол хээ — доор', group: 'Хээ', draw: (x, a, b) => { box(x, b, L, 48, R - L, B - 48); meander(x, a, 49.3, 5) } },
  { id: 'meander-top', name: 'Монгол хээ — дээр', group: 'Хээ', draw: (x, a, b) => { box(x, b, L, T, R - L, 10); meander(x, a, 0.6, 5) } },
  { id: 'dots', name: 'Цэгэн хээ', group: 'Хээ', draw: (x, a) => { for (let i = 0; i < 9; i++) for (let j = 0; j < 13; j++) if (i + j > 7) circle(x, a, 60 + i * 3.6, 2 + j * 4.2, 0.55) } },
  { id: 'stripes', name: 'Ташуу судал', group: 'Хээ', draw: (x, a) => {
    x.save(); x.beginPath(); x.rect(L, T, 24, B - T); x.clip()
    x.strokeStyle = a; x.lineWidth = 1.1
    x.beginPath(); for (let k = -70; k < 40; k += 3.2) { x.moveTo(k, B); x.lineTo(k + 64, T) } x.stroke(); x.restore()
  } },
  { id: 'hex', name: 'Зургаан өнцөгт', group: 'Хээ', draw: (x, a, b) => {
    const r = 4.2
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      if (i + j > 4) continue
      const cx = R - 4 - i * r * 1.75 - (j % 2) * r * 0.87, cy = T + 4 + j * r * 1.5
      x.beginPath()
      for (let k = 0; k < 6; k++) { const t = Math.PI / 6 + (k * Math.PI) / 3; const px = cx + r * Math.cos(t), py = cy + r * Math.sin(t); if (k) x.lineTo(px, py); else x.moveTo(px, py) }
      x.closePath(); x.strokeStyle = (i + j) % 2 ? a : b; x.lineWidth = 0.4; x.stroke()
    }
  } },
  { id: 'mountains', name: 'Уул нуруу', group: 'Хээ', draw: (x, a, b) => {
    poly(x, b, [[L, B], [L, 48], [12, 42], [24, 47], [40, 38], [56, 47], [72, 40], [R, 47], [R, B]])
    poly(x, a, [[L, B], [L, 52], [16, 46], [30, 52], [48, 44], [66, 53], [82, 48], [R, 52], [R, B]])
  } },
  { id: 'rays', name: 'Нарны туяа', group: 'Хээ', draw: (x, a) => {
    x.fillStyle = a
    for (let k = 0; k < 12; k++) { const t0 = (k * Math.PI) / 24 + Math.PI, t1 = t0 + Math.PI / 48; x.beginPath(); x.moveTo(R, B); x.lineTo(R + 120 * Math.cos(t0), B + 120 * Math.sin(t0)); x.lineTo(R + 120 * Math.cos(t1), B + 120 * Math.sin(t1)); x.fill() }
  } },
  /* ── Градиент ── */
  { id: 'grad-diag', name: 'Налуу градиент', group: 'Градиент', draw: (x, a, b) => { const g = x.createLinearGradient(L, T, R, B); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(L, T, R - L, B - T) } },
  { id: 'grad-glow', name: 'Гэрэлтэлт', group: 'Градиент', draw: (x, a, b) => { const g = x.createRadialGradient(R, T, 2, R, T, 80); g.addColorStop(0, a); g.addColorStop(1, b + '00'); x.fillStyle = g; x.fillRect(L, T, R - L, B - T) } },
]

export const DECO_GROUPS = [...new Set(DECOS.map((d) => d.group))]

/** Нэг чимэглэлийг зурна. s — мм тутмын пиксел; ctx-ийн эх нь тайралтын шугамын булан */
export function drawDeco(ctx: Ctx, d: Deco, s: number) {
  const def = DECOS.find((x) => x.id === d.shape)
  if (!def) return
  syncSize()
  ctx.save()
  ctx.scale(s, s)
  const f = d.flip || 0
  if (f) { ctx.translate(W / 2, H / 2); ctx.scale(f & 1 ? -1 : 1, f & 2 ? -1 : 1); ctx.translate(-W / 2, -H / 2) }
  ctx.globalAlpha = Math.max(0.05, Math.min(1, d.op ?? 1))
  def.draw(ctx, d.c1, d.c2)
  ctx.restore()
}

/** Өнгөний хослол: дэвсгэр, үндсэн, хоёрдогч. Олон төрлийн загвараас ялгаж авсан (брэндгүй) */
export const PALETTES: [string, string, string][] = [
  ['#ffffff', '#0b5cff', '#93c5fd'], ['#ffffff', '#2881bc', '#cdcfd0'], ['#ffffff', '#305099', '#c8bab1'], ['#ffffff', '#678da8', '#c2cfd9'],
  ['#ffffff', '#dc2626', '#fecaca'], ['#ffffff', '#059669', '#a7f3d0'], ['#ffffff', '#f2bebd', '#1f2937'], ['#ffffff', '#111827', '#d1d5db'],
  ['#eedaa5', '#d17f68', '#1f2937'], ['#f5efe6', '#92400e', '#d6b98c'], ['#cdddf2', '#939bb5', '#1f2937'], ['#f38aa9', '#375463', '#ffe4ec'],
  ['#b15a75', '#b3bfd6', '#ffffff'], ['#7e1419', '#c9a227', '#f3e6c4'], ['#212228', '#4f6375', '#dee0e2'], ['#111827', '#d4af37', '#3f3f46'],
  ['#0f172a', '#38bdf8', '#1e293b'], ['#14532d', '#a3e635', '#1a3d24'], ['#1e3a8a', '#fbbf24', '#3b5bcc'], ['#3b0764', '#f0abfc', '#5b21b6'],
  ['#f8fafc', '#0f766e', '#99f6e4'], ['#fff7ed', '#ea580c', '#fed7aa'], ['#fdf2f8', '#be185d', '#fbcfe8'], ['#f0fdf4', '#15803d', '#bbf7d0'],
]

/** Нэмэлт хослолууд — олон нэрийн хуудасны загвараас өнгийг нь автоматаар ялгасан */
export const PALETTES_MORE: [string, string, string][] = [["#ffffff", "#2881bc", "#cdcfd0"], ["#ffffff", "#f2bebd", "#1f2937"], ["#eedaa5", "#d17f68", "#1f2937"], ["#ffffff", "#678da8", "#c2cfd9"], ["#f38aa9", "#375463", "#1f2937"], ["#ffffff", "#305099", "#c8bab1"], ["#cdddf2", "#939bb5", "#1f2937"], ["#212228", "#4f6375", "#dee0e2"], ["#7e1419", "#996969", "#ffffff"], ["#b15a75", "#b3bfd6", "#1f2937"], ["#f05354", "#e28383", "#1f2937"], ["#ffffff", "#c3a289", "#203036"], ["#ffffff", "#ed1c24", "#591014"], ["#f2dbc2", "#6787af", "#1f2937"], ["#f69220", "#e5c9a8", "#fef3e4"], ["#4463ae", "#3bb3e3", "#273357"], ["#9d8dc3", "#645ea2", "#d7cae2"], ["#ffffff", "#ab2c2b", "#cea185"], ["#ffffff", "#6ea561", "#b2d1a0"], ["#ffffff", "#c78949", "#e5c19e"], ["#2f2829", "#a76634", "#cabbaf"], ["#ffffff", "#0c2b41", "#9ba1a6"], ["#1f2124", "#bcb08c", "#f5f4f2"], ["#e95686", "#dfa0b5", "#855666"], ["#348aa2", "#9ec2cf", "#ffffff"], ["#ffffff", "#4fc19a", "#356e60"], ["#ffffff", "#96b4c5", "#1f2937"], ["#8e529d", "#5f2a78", "#ffffff"], ["#221e1f", "#847962", "#ffffff"], ["#633f85", "#9f8fae", "#e6e2eb"], ["#ffffff", "#d04e6d", "#df849d"], ["#ffffff", "#5fb3de", "#4b75a7"], ["#0c3e54", "#84a9b0", "#badae1"], ["#1e69ae", "#f6e6a8", "#6a8da0"], ["#000000", "#8bc8e8", "#6598bc"], ["#ffffff", "#fdd14b", "#ead9a3"], ["#0f1640", "#83c87d", "#516a63"], ["#984d99", "#5958a5", "#ffffff"], ["#fbe990", "#dbbe6d", "#4a5c53"], ["#112341", "#e6a047", "#b26639"], ["#91a14f", "#ffc90b", "#fef7e0"], ["#0f5f52", "#608b85", "#141c21"], ["#27429b", "#96a3ba", "#232a3b"], ["#ffffff", "#8851a1", "#a99daf"], ["#000000", "#fdd00a", "#504b34"], ["#f2f6eb", "#bcda7c", "#859f62"], ["#ed1c24", "#815d65", "#2a1e22"], ["#ffffff", "#845457", "#d0c8c8"], ["#ffffff", "#6e0e10", "#a05154"], ["#000000", "#a64c4d", "#331f23"], ["#353942", "#3a86c1", "#ffffff"], ["#353942", "#a7e1f6", "#487784"], ["#353942", "#50bee7", "#436579"], ["#ffffff", "#11526a", "#74a9bc"], ["#353942", "#409446", "#ffffff"], ["#ffffff", "#2c7740", "#bed8be"], ["#080809", "#30573e", "#ffffff"], ["#6d7e47", "#bdc7a2", "#333824"], ["#31722f", "#97a27f", "#ffffff"], ["#0671b8", "#61a0cf", "#d2e0f4"], ["#353942", "#ddb1bc", "#6d636b"], ["#fdefb3", "#083d37", "#b4b28c"], ["#844837", "#d4bab4", "#ffffff"], ["#353942", "#fbdc97", "#6a6358"], ["#353942", "#902a2d", "#f7f6ed"]]

/** Дэвсгэр дээр уншигдах текстийн өнгө */
export function contrastInk(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex)
  if (!m) return '#1f2937'
  const n = parseInt(m[1], 16)
  return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) < 140 ? '#ffffff' : '#1f2937'
}
