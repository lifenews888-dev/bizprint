'use client'
/**
 * Prinity-ийн загварын хөдөлгүүрийг (lib/prinity) bizprint-ийн хялбар загварчлагчид холбох давхарга:
 * брэндийн мэдээлэл → загвар (хуудас, давхаргууд) → хэрэглэгчийн засвар → canvas / хэвлэлийн PDF (bleed-тэй).
 * Суурь нэгж: өргөн 1080; мм-ийн хэмжээ SIZES[key].mm-д.
 */
import { CATS, FONTPAIRS, PALS } from '../prinity/tpl/data.js'
import { buildTemplate, specsFor } from '../prinity/tpl/gen.js'
import { PRINT_SIZES } from '../prinity/tpl/print.js'
import { drawLayers, drawPageBg, preloadLayers } from '../prinity/layers.js'
import { applyShape } from '../prinity/shapes.js'
import { loadWebFonts } from '../prinity/webfonts.js'

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Layer = { id?: string; type: string; text?: string; src?: string; name?: string; x: number; y: number; w: number; h?: number; rot?: number; [k: string]: any }
export type Page = { bg: any; layers: Layer[]; name?: string }
export type Spec = { id: string; cat: string; layout: string; pal: string; font: string; ci: number; pi?: number; shape?: string }
export type Size = { w: number; h: number; label: string; mm?: [number, number] }
export type Cat = { id: string; g: string; name: string; size: string; sizes?: string[] }
export type Built = { id: string; name: string; pages: Page[]; shape?: string; size: Size; sizeKey: string }

export const SIZES: Record<string, Size> = { a4: { w: 1240, h: 1754, label: 'A4 (210×297)', mm: [210, 297] }, ...(PRINT_SIZES as unknown as Record<string, Size>) }
export const PALETTES = PALS as Record<string, { name?: string; bg: any; bg2?: string; ink: string; mute?: string; a1: string; a2: string; dark?: boolean }>
export const FONT_PAIRS = FONTPAIRS as { id: string; name: string }[]

/** Хэвлэлийн ангиллууд (нэрийн хуудас /business-cards студиор, тамга хэвлэлийн бус) */
export const printCats = (): Cat[] => (CATS as unknown as Cat[]).filter((c) => c.g === 'prt' && !['bcard', 'stamp'].includes(c.id))
export const catOf = (id: string) => printCats().find((c) => c.id === id)
export const specsOf = (cat: string): Spec[] => specsFor(cat) as Spec[]
export const specById = (cat: string, id: string) => specsOf(cat).find((s) => s.id === id)

/* ---------------- Брэнд ---------------- */
export type Brand = {
  name: string; slogan: string; phone: string; email: string; web: string; address: string; regNo: string
  logo: string; logoAR: number; photos: string[]
  color1: string; color2: string; useColors: boolean
}
export const EMPTY_BRAND: Brand = { name: '', slogan: '', phone: '', email: '', web: '', address: '', regNo: '', logo: '', logoAR: 0, photos: [], color1: '#D9531F', color2: '#1F2937', useColors: false }
const BRAND_KEY = 'bp-tpl-brand'
export function readBrand(): Brand {
  try { return { ...EMPTY_BRAND, ...JSON.parse(localStorage.getItem(BRAND_KEY) || '{}') } } catch { return EMPTY_BRAND }
}
export function saveBrand(b: Brand): boolean {
  try { localStorage.setItem(BRAND_KEY, JSON.stringify(b)); return true } catch { return false }
}
export const hasBrand = (b: Brand) => !!(b.name || b.phone || b.web || b.logo || b.useColors)

/** Prinity-ийн загварын ctx (брэндийн мэдээлэл, лого, зураг, өнгө) */
export function ctxOf(b: Brand) {
  return {
    brand: { id: 'bp', color1: b.color1, color2: b.color2 },
    brandColors: b.useColors,
    brandName: b.name, slogan: b.slogan, phone: b.phone, email: b.email, web: b.web, address: b.address, regNo: b.regNo,
    logo: b.logo, logoAR: b.logo ? b.logoAR || 3 : 0, logoLight: '', logoLightAR: 0,
    photos: b.photos, ph: 1,
  }
}

/* ---------------- Загвар үүсгэх, засвар ---------------- */
export const sizeKeyOf = (cat: Cat, want?: string) => (want && (cat.sizes || []).includes(want) && SIZES[want] ? want : cat.size)

export function build(spec: Spec, sizeKey: string, brand: Brand, over: { pal?: string; font?: string } = {}): Built {
  const size = SIZES[sizeKey]
  const s = { ...spec, ...(over.pal ? { pal: over.pal } : {}), ...(over.font ? { font: over.font } : {}) }
  const t = buildTemplate(s, size, ctxOf(brand)) as { id: string; name: string; layers: Layer[]; bg: any; pages?: Page[]; shape?: string }
  return { id: t.id, name: t.name, pages: t.pages || [{ layers: t.layers, bg: t.bg }], shape: t.shape, size, sizeKey }
}

/** Хэрэглэгчийн засвар: давхарга бүрийг «хуудас:дугаар:нэр» түлхүүрээр (загвар дахин үүсэхэд нэр нь таарвал л хэрэглэнэ) */
export type Edits = { text: Record<string, string>; img: Record<string, string>; hide: string[] }
export const EMPTY_EDITS: Edits = { text: {}, img: {}, hide: [] }
export const layerKey = (p: number, i: number, l: Layer) => `${p}:${i}:${l.name || l.type}`

export function applyEdits(b: Built, e: Edits): Built {
  return {
    ...b,
    pages: b.pages.map((pg, p) => ({
      ...pg,
      layers: pg.layers.flatMap((l, i) => {
        const k = layerKey(p, i, l)
        if (e.hide.includes(k)) return []
        if (l.type === 'text' && k in e.text) return [{ ...l, text: e.text[k], _h: undefined }]
        if (l.type === 'image' && k in e.img) return [{ ...l, src: e.img[k] }]
        return [l]
      }),
    })),
  }
}

export async function prepare(b: Built) {
  await loadWebFonts()
  await Promise.all(b.pages.map((p) => preloadLayers(p.layers, typeof p.bg === 'object' && p.bg?.src ? [p.bg.src] : [])))
}
export const fontsReady = () => loadWebFonts()

/* ---------------- Зурах ---------------- */
const unitH = (b: Built) => (1080 * b.size.h) / b.size.w
const mmW = (b: Built) => b.size.mm?.[0] || 0

/** Захын давхаргуудыг bleed руу сунгана (дэвсгэр, зураг, туузнууд тайрахад цагаан зураас үлдээхгүй) */
function bleedLayers(layers: Layer[], W: number, H: number, pad: number): Layer[] {
  const e = 1.5
  return layers.map((l) => {
    if (l.type === 'text' || l.rot || l.h == null) return l
    let { x, y, w, h } = l as Required<Pick<Layer, 'x' | 'y' | 'w' | 'h'>>
    const l0 = x <= e, t0 = y <= e, r0 = x + w >= W - e, b0 = y + h >= H - e
    if (!(l0 || t0 || r0 || b0)) return l
    if (l0) { x -= pad; w += pad }
    if (r0) w += pad
    if (t0) { y -= pad; h += pad }
    if (b0) h += pad
    return { ...l, x, y, w, h }
  })
}

type DrawOpts = { widthPx: number; bleedMm?: number; final?: boolean }

/** Хуудсыг canvas дээр зурна. bleedMm > 0 бол тал бүрт илүүдэлтэй (хэвлэлд), хэлбэрийн маск тавихгүй — хайчлах шугамыг үйлдвэр тавина */
export function drawBuilt(c: HTMLCanvasElement, b: Built, page: number, o: DrawOpts) {
  const pg = b.pages[page] || b.pages[0]
  const W = 1080
  const H = unitH(b)
  const pad = o.bleedMm && mmW(b) ? (o.bleedMm * W) / mmW(b) : 0
  const k = o.widthPx / (W + 2 * pad)
  c.width = Math.max(1, Math.round((W + 2 * pad) * k))
  c.height = Math.max(1, Math.round((H + 2 * pad) * k))
  const ctx = c.getContext('2d')!
  ctx.save()
  ctx.scale(k, k)
  drawPageBg(ctx, W + 2 * pad, H + 2 * pad, pg.bg)
  ctx.translate(pad, pad)
  drawLayers(ctx, pad ? bleedLayers(pg.layers, W, H, pad) : pg.layers, { final: !!o.final })
  if (!pad) applyShape(ctx, b.shape, W, H)
  ctx.restore()
}

/** Canvas дээрх цэг (0–1) → тухайн цэг дээрх хамгийн дээд текст/зургийн давхаргын индекс */
export function hitLayer(b: Built, page: number, fx: number, fy: number): number {
  const pg = b.pages[page]
  const x = fx * 1080
  const y = fy * unitH(b)
  for (let i = pg.layers.length - 1; i >= 0; i--) {
    const l = pg.layers[i]
    if (l.type !== 'text' && l.type !== 'image') continue
    const h = l.h ?? l._h ?? (l.size || 40) * 1.3
    if (x >= l.x && x <= l.x + l.w && y >= l.y && y <= l.y + h) return i
  }
  return -1
}

/** Хэвлэлийн PDF: тайрах хэмжээ + тал бүр bleed, 300 dpi (урт тал 8000 px хүртэл) */
export async function buildPdf(b: Built, title: string, bleedMm = 3): Promise<Blob> {
  const { jsPDF } = await import('jspdf')
  await prepare(b)
  const [w, h] = b.size.mm || [(b.size.w * 25.4) / 300, (b.size.h * 25.4) / 300]
  const W = w + 2 * bleedMm
  const H = h + 2 * bleedMm
  const orient = W > H ? 'landscape' : 'portrait'
  const pdf = new jsPDF({ unit: 'mm', format: [W, H], orientation: orient, compress: true })
  pdf.setProperties({ title, creator: 'bizprint.mn', subject: `${w}×${h} мм, bleed ${bleedMm} мм · ${b.id}` })
  const px = Math.min(W * (300 / 25.4), (8000 * W) / Math.max(W, H))
  b.pages.forEach((_, i) => {
    if (i > 0) pdf.addPage([W, H], orient)
    const c = document.createElement('canvas')
    drawBuilt(c, b, i, { widthPx: px, bleedMm, final: true })
    pdf.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, W, H, undefined, 'FAST')
  })
  return pdf.output('blob')
}
