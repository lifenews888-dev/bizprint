/* Брифийн сонголтууд. Админы хуудас ч эндээс нэрийг нь уншина. */

export type StyleCard = {
  id: string
  name: string
  hint: string
  bg: string
  fg: string
  accent: string
  font: string
  headline: string
  sub: string
  /** нэмэлт чимэглэл */
  deco?: 'line' | 'dots' | 'frame' | 'ornament' | 'stripes' | 'grid' | 'leaf' | 'glow' | 'blob'
  upper?: boolean
  weight?: number
  tracking?: string
}

const serif = 'Georgia, "Times New Roman", serif'
const sans = '"DM Sans", "Segoe UI", system-ui, sans-serif'
const mono = 'ui-monospace, "Cascadia Code", Consolas, monospace'

export const STYLE_CARDS: StyleCard[] = [
  { id: 'minimal', name: 'Минимал', hint: 'Цэвэр, их зайтай, цөөн өнгө', bg: '#FFFFFF', fg: '#111111', accent: '#111111', font: sans, headline: 'Таны брэнд', sub: 'энгийн · цэвэрхэн', deco: 'line', weight: 300 },
  { id: 'luxury', name: 'Тансаг', hint: 'Хар, алтлаг, serif үсэг', bg: '#0E0E0E', fg: '#D4B373', accent: '#D4B373', font: serif, headline: 'ТАНЫ БРЭНД', sub: 'premium collection', deco: 'frame', upper: true, tracking: '0.2em', weight: 400 },
  { id: 'playful', name: 'Хөгжилтэй', hint: 'Тод өнгө, бөөрөнхий хэлбэр', bg: '#FFD84D', fg: '#1A1A1A', accent: '#FF5A8A', font: sans, headline: 'Таны брэнд!', sub: 'хөгжилтэй · эрч хүчтэй', deco: 'blob', weight: 800 },
  { id: 'corporate', name: 'Албан ёсны', hint: 'Найдвартай, цэгцтэй, цэнхэр', bg: '#0B2A5B', fg: '#FFFFFF', accent: '#3FA9F5', font: sans, headline: 'Таны брэнд', sub: 'итгэлцэл · мэргэжил', deco: 'grid', weight: 600 },
  { id: 'mongol', name: 'Монгол хээ', hint: 'Үндэсний хээ, улаан, алт', bg: '#8E1B1B', fg: '#F6E7C1', accent: '#E8B64C', font: serif, headline: 'Таны брэнд', sub: 'уламжлал · бахархал', deco: 'ornament', weight: 700 },
  { id: 'bold', name: 'Тод, хүчтэй', hint: 'Том үсэг, градиент', bg: 'linear-gradient(135deg,#D9531F,#8B5CF6)', fg: '#FFFFFF', accent: '#FFFFFF', font: sans, headline: 'ТАНЫ БРЭНД', sub: 'анхаарал татна', upper: true, weight: 900, tracking: '-0.02em' },
  { id: 'natural', name: 'Байгалийн', hint: 'Зөөлөн, ногоон, шаргал', bg: '#F1EADB', fg: '#2F4A2C', accent: '#7FA36B', font: serif, headline: 'Таны брэнд', sub: 'органик · дулаахан', deco: 'leaf', weight: 500 },
  { id: 'retro', name: 'Ретро', hint: 'Хуучны мэдрэмж, судал', bg: '#F5E6C8', fg: '#C0392B', accent: '#1B8A8A', font: serif, headline: 'Таны брэнд', sub: 'since 1990', deco: 'stripes', weight: 800 },
  { id: 'tech', name: 'Технологи', hint: 'Бараан, неон, орчин үе', bg: '#0A0F1C', fg: '#E6F7FF', accent: '#22D3EE', font: mono, headline: 'таны_брэнд', sub: '> future ready', deco: 'glow', weight: 600 },
]

export const PALETTES: { id: string; name: string; colors: string[] }[] = [
  { id: 'warm', name: 'Дулаан', colors: ['#D9531F', '#FFB347', '#C0392B', '#FFF4E6'] },
  { id: 'cool', name: 'Сэрүүн', colors: ['#0B2A5B', '#3FA9F5', '#A7D8FF', '#F2F8FF'] },
  { id: 'earth', name: 'Шороон', colors: ['#6B4F3A', '#A98467', '#7FA36B', '#F1EADB'] },
  { id: 'pastel', name: 'Пастел', colors: ['#F7B2C4', '#B8E0D2', '#D6C6F5', '#FFF1B8'] },
  { id: 'mono', name: 'Хар цагаан', colors: ['#111111', '#555555', '#BBBBBB', '#FFFFFF'] },
  { id: 'vivid', name: 'Тод', colors: ['#FF2E63', '#FFD84D', '#08D9D6', '#252A34'] },
  { id: 'gold', name: 'Алтлаг', colors: ['#0E0E0E', '#D4B373', '#8C6D3F', '#F7F1E3'] },
  { id: 'national', name: 'Үндэсний', colors: ['#8E1B1B', '#1E4FA3', '#E8B64C', '#F6E7C1'] },
]

export const SLIDERS: { key: string; left: string; right: string }[] = [
  { key: 'classic_modern', left: 'Классик', right: 'Орчин үеийн' },
  { key: 'simple_rich', left: 'Энгийн', right: 'Баялаг, дэлгэрэнгүй' },
  { key: 'calm_bold', left: 'Тайван', right: 'Тод, хашгирсан' },
]

export const styleName = (id: string) => STYLE_CARDS.find((s) => s.id === id)?.name || id
export const paletteName = (id: string) => PALETTES.find((p) => p.id === id)?.name || id
