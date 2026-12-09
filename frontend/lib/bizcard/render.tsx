'use client'
/**
 * Нэрийн хуудсыг canvas дээр зурна — дэлгэцийн урьдчилсан харагдац болон хэвлэлийн PDF ижил функцээр
 * (харагдаж буй нь яг хэвлэгдэнэ). Фонт, зураг, QR-ийг урьдчилж ачаалсны дараа синхроноор зурна.
 */
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { QRCodeSVG } from 'qrcode.react'
import { drawDeco } from './deco'
import { BLEED, FIELDS, FONT_CSS, PT, SOCIALS, TRIM, valueOf, type CardData, type Design, type El, type IconName, type Side, type TextEl } from './design'

/* ---------------- Ачаалал (кэштэй) ---------------- */
const imgCache = new Map<string, Promise<HTMLImageElement | null>>()
const imgReady = new Map<string, HTMLImageElement>()

export function loadImage(url: string): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null)
  let p = imgCache.get(url)
  if (!p) {
    p = new Promise((res) => {
      const im = new Image()
      if (/^https?:/.test(url) && !url.startsWith(window.location.origin)) im.crossOrigin = 'anonymous'
      im.onload = () => { imgReady.set(url, im); res(im) }
      im.onerror = () => res(null)
      im.src = url
    })
    imgCache.set(url, p)
  }
  return p
}
export const imageNow = (url: string | null | undefined) => (url ? imgReady.get(url) || null : null)
export const imageSize = (url: string) => {
  const im = imgReady.get(url)
  return im ? { w: im.naturalWidth, h: im.naturalHeight } : null
}

const qrKey = (v: string, fg: string, bg: string) => `qr|${fg}|${bg}|${v}`
/** QR кодыг SVG-ээр (вектор, ямар ч томруулалтад хурц) зураг болгож кэшлэнэ */
export function loadQr(value: string, fg = '#000000', bg = '#ffffff') {
  const key = qrKey(value, fg, bg)
  if (!imgCache.has(key)) {
    // React-ийн рендерээс гадуур (дараагийн tick-т) SVG үүсгэнэ — effect дотроос дуудагдахад аюулгүй
    const p = new Promise<string>((res) => setTimeout(() => {
      const div = document.createElement('div')
      const root = createRoot(div)
      flushSync(() => root.render(<QRCodeSVG value={value} size={1024} level={value.length > 120 ? 'L' : 'M'} fgColor={fg} bgColor={bg} marginSize={0} />))
      // HTML DOM-оос авсан SVG-д xmlns байдаггүй — үгүй бол зураг болж ачаалагдахгүй
      let svg = div.innerHTML
      if (!/xmlns=/.test(svg)) svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"')
      setTimeout(() => root.unmount(), 0)
      res(svg)
    }, 0))
    imgCache.set(key, p.then((svg) => loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg))).then((im) => { if (im) imgReady.set(key, im); return im }))
  }
  return imgCache.get(key)!
}

let fontLink: HTMLLinkElement | null = null
const fontCache = new Map<string, Promise<unknown>>()
/** Google фонтын CSS-ийг нэг удаа холбоод, тухайн фонт/жинг (Ө, Ү-тэй) бүрэн ачаална */
export function loadFont(font: string, weight: number) {
  if (typeof document === 'undefined') return Promise.resolve()
  if (!fontLink) {
    fontLink = document.querySelector<HTMLLinkElement>('link[data-bizcard-fonts]')
    if (!fontLink) {
      fontLink = document.createElement('link')
      fontLink.rel = 'stylesheet'
      fontLink.href = FONT_CSS
      fontLink.dataset.bizcardFonts = '1'
      document.head.appendChild(fontLink)
    }
  }
  const key = `${weight} ${font}`
  if (!fontCache.has(key)) {
    const css = fontLink.sheet ? Promise.resolve() : new Promise((r) => { fontLink!.addEventListener('load', r, { once: true }); setTimeout(r, 1500) })
    fontCache.set(key, css.then(() => document.fonts.load(`${weight} 20px "${font}"`, 'АӨҮаөүAa0')).catch(() => null))
  }
  return fontCache.get(key)!
}

/** Загварт хэрэгтэй бүх фонт, зураг, QR-ийг ачаална */
export async function prepare(d: Design, data: CardData) {
  const jobs: Promise<unknown>[] = []
  for (const s of [d.front, d.back]) {
    if (!s) continue
    if (s.bg) jobs.push(loadImage(s.bg))
    for (const e of s.els) {
      if (e.kind === 'text') jobs.push(loadFont(e.font, e.weight))
      if (e.kind === 'image') jobs.push(loadImage(e.src))
      if (e.kind === 'qr' && data.qr) jobs.push(loadQr(data.qr, e.color || '#000000', e.bg || '#ffffff'))
    }
  }
  if (data.logo) jobs.push(loadImage(data.logo))
  await Promise.all(jobs)
}

/* ---------------- Текст ---------------- */
const ICONS: Partial<Record<IconName, string[]>> = {
  phone: ['M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z'],
  mail: ['M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z', 'm22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7'],
  web: ['M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20z', 'M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20', 'M2 12h20'],
  pin: ['M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0', 'M12 7a3 3 0 1 0 0 6a3 3 0 1 0 0-6z'],
}

function drawIcon(ctx: CanvasRenderingContext2D, name: IconName, x: number, y: number, size: number, color: string) {
  const social = SOCIALS.find((x) => x.key === name)
  if (social) {
    // сошиал: текстийн өнгөөр дугуй тэмдэг, дотор нь товчлол (брэндийн лого биш — хэвлэлд цэвэр)
    ctx.save()
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = contrast(color)
    ctx.font = `700 ${size * (social.abbr.length > 1 ? 0.42 : 0.62)}px Arial, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    try { (ctx as unknown as { letterSpacing: string }).letterSpacing = '0px' } catch { /* */ }
    ctx.fillText(social.abbr, x + size / 2, y + size / 2 + size * 0.04)
    ctx.restore()
    return
  }
  const paths = ICONS[name]
  if (!paths) return
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size / 24, size / 24)
  ctx.strokeStyle = color
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const d of paths) ctx.stroke(new Path2D(d))
  ctx.restore()
}
const contrast = (hex: string) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex)
  if (!m) return '#ffffff'
  const n = parseInt(m[1], 16)
  return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 160 ? '#111827' : '#ffffff'
}

const setFont = (ctx: CanvasRenderingContext2D, el: TextEl, px: number) => {
  ctx.font = `${el.weight} ${px}px "${el.font}", "Montserrat", sans-serif`
  try { (ctx as unknown as { letterSpacing: string }).letterSpacing = `${(el.spacing || 0) * px}px` } catch { /* хуучин хөтөч */ }
}

export type TextLayout = { lines: string[]; px: number; lineH: number; icon: number; gap: number; widths: number[] }

/** s — мм тутмын пиксел */
export function layoutText(ctx: CanvasRenderingContext2D, el: TextEl, value: string, s: number): TextLayout {
  const px = el.size * PT * s
  setFont(ctx, el, px)
  const icon = el.icon ? px * 0.95 : 0
  const gap = el.icon ? px * 0.5 : 0
  const avail = Math.max(1, el.w * s - icon - gap)
  const lines: string[] = []
  for (const para of value.split('\n')) {
    let cur = ''
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = cur ? `${cur} ${word}` : word
      if (cur && ctx.measureText(next).width > avail) { lines.push(cur); cur = word } else cur = next
    }
    lines.push(cur)
  }
  const widths = lines.map((l) => ctx.measureText(l).width)
  return { lines, px, lineH: px * (el.lh || 1.25), icon, gap, widths }
}

function drawText(ctx: CanvasRenderingContext2D, el: TextEl, value: string, s: number) {
  const L = layoutText(ctx, el, value, s)
  ctx.fillStyle = el.color
  ctx.textBaseline = 'top'
  const x0 = el.x * s
  const boxW = el.w * s
  const blockW = Math.max(...L.widths) + L.icon + L.gap
  const indent = L.icon + L.gap
  // Дүрс эхний мөрийн өмнө; зүүн тэгшлэлд дараагийн мөрүүд текстийнхээ баганаар үргэлжилнэ
  const lineX = (i: number) => {
    const w = L.widths[i]
    if (el.align === 'center') return i === 0 ? x0 + (boxW - (w + indent)) / 2 + indent : x0 + (boxW - w) / 2
    if (el.align === 'right') return x0 + boxW - w
    return x0 + indent
  }
  L.lines.forEach((line, i) => {
    const y = el.y * s + i * L.lineH + (L.lineH - L.px) / 2
    ctx.fillText(line, lineX(i), y)
  })
  if (el.icon) {
    const ix = lineX(0) - indent
    const iy = el.y * s + (L.lineH - L.icon) / 2
    drawIcon(ctx, el.icon, ix, iy, L.icon, el.color)
  }
  return { w: blockW / s, h: (L.lines.length * L.lineH) / s }
}

let measureCtx: CanvasRenderingContext2D | null = null
/** Текстийн бодит хэмжээ (мм) — шалгалт, засварлагчийн хүрээнд */
export function measureText(el: TextEl, value: string) {
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d')
  const s = 10
  const L = layoutText(measureCtx!, el, value, s)
  return { h: (L.lines.length * L.lineH) / s, wMax: (Math.max(0, ...L.widths) + L.icon + L.gap) / s, lines: L.lines.length }
}

/* ---------------- Зурах ---------------- */
function cover(ctx: CanvasRenderingContext2D, im: HTMLImageElement, W: number, H: number) {
  const r = Math.max(W / im.naturalWidth, H / im.naturalHeight)
  const w = im.naturalWidth * r
  const h = im.naturalHeight * r
  ctx.drawImage(im, (W - w) / 2, (H - h) / 2, w, h)
}
function contain(ctx: CanvasRenderingContext2D, im: HTMLImageElement, x: number, y: number, W: number, H: number, align: string = 'center') {
  const r = Math.min(W / im.naturalWidth, H / im.naturalHeight)
  const w = im.naturalWidth * r
  const h = im.naturalHeight * r
  const dx = align === 'left' ? 0 : align === 'right' ? W - w : (W - w) / 2
  ctx.drawImage(im, x + dx, y + (H - h) / 2, w, h)
}

/** mask=true — цэгэн лакны маск: цагаан дэвсгэр дээр зөвхөн spot элементүүд хараар */
export type DrawOpts = { s: number; withBleed?: boolean; data: CardData; placeholders?: boolean; mask?: boolean }

/**
 * Нэг талыг зурна. withBleed=true бол canvas нь (90+6)×(55+6) мм, үгүй бол 90×55 мм.
 * placeholders=true — засварлагчид хоосон лого/QR-ийн байрыг тасархай хүрээгээр үзүүлнэ (хэвлэлд үгүй).
 */
export function drawSide(ctx: CanvasRenderingContext2D, side: Side, o: DrawOpts) {
  const { s } = o
  const off = o.withBleed ? BLEED * s : 0
  const W = (TRIM.w + (o.withBleed ? 2 * BLEED : 0)) * s
  const H = (TRIM.h + (o.withBleed ? 2 * BLEED : 0)) * s
  ctx.save()
  ctx.fillStyle = o.mask ? '#ffffff' : side.bgColor || '#ffffff'
  ctx.fillRect(0, 0, W, H)
  if (side.bg && !o.mask) {
    const im = imageNow(side.bg)
    if (im) {
      if (o.withBleed) cover(ctx, im, W, H)
      else {
        // дэвсгэр нь bleed-тэйгээ хамт бүтээгдсэн гэж үзээд тайралтын хэсгийг харуулна
        ctx.save()
        ctx.translate(-BLEED * s, -BLEED * s)
        cover(ctx, im, W + 2 * BLEED * s, H + 2 * BLEED * s)
        ctx.restore()
      }
    }
  }
  ctx.translate(off, off)
  if (!o.mask) for (const d of side.deco || []) drawDeco(ctx, d, s)
  for (const e of side.els) if (!o.mask || e.spot) drawEl(ctx, o.mask ? blacken(e) : e, o)
  ctx.restore()
}

const blacken = (e: El): El => ('color' in e ? ({ ...e, color: '#000000' } as El) : e)

/** Логоны дүрсийг (тунгалаг хэсгийг тооцож) хар болгоно — лакны маскт */
function silhouette(im: HTMLImageElement) {
  const c = document.createElement('canvas')
  c.width = im.naturalWidth
  c.height = im.naturalHeight
  const x = c.getContext('2d')!
  x.drawImage(im, 0, 0)
  x.globalCompositeOperation = 'source-in'
  x.fillStyle = '#000000'
  x.fillRect(0, 0, c.width, c.height)
  return c
}

function drawEl(ctx: CanvasRenderingContext2D, e: El, o: DrawOpts) {
  const { s } = o
  switch (e.kind) {
    case 'rect': {
      ctx.fillStyle = e.color
      if (e.radius) {
        ctx.beginPath()
        ctx.roundRect(e.x * s, e.y * s, e.w * s, e.h * s, e.radius * s)
        ctx.fill()
      } else ctx.fillRect(e.x * s, e.y * s, e.w * s, e.h * s)
      return
    }
    case 'line':
      ctx.fillStyle = e.color
      ctx.fillRect(e.x * s, e.y * s, e.w * s, Math.max(e.h, 0.15) * s)
      return
    case 'image': {
      const im = imageNow(e.src)
      if (im) contain(ctx, im, e.x * s, e.y * s, e.w * s, e.h * s)
      return
    }
    case 'logo': {
      const im = imageNow(o.data.logo)
      if (im && o.mask) contain(ctx, silhouette(im) as unknown as HTMLImageElement, e.x * s, e.y * s, e.w * s, e.h * s, e.align || 'center')
      else if (im) contain(ctx, im, e.x * s, e.y * s, e.w * s, e.h * s, e.align || 'center')
      else if (o.placeholders) placeholder(ctx, e.x * s, e.y * s, e.w * s, e.h * s, 'ЛОГО', s)
      return
    }
    case 'qr': {
      const im = o.data.qr ? imageNow(qrKey(o.data.qr, e.color || '#000000', e.bg || '#ffffff')) : null
      if (im && o.mask) { ctx.fillStyle = '#000000'; ctx.fillRect(e.x * s, e.y * s, e.w * s, e.w * s); return }
      if (im) {
        const pad = e.bg && e.bg !== 'transparent' ? 1.2 * s : 0
        if (pad) {
          ctx.fillStyle = e.bg!
          ctx.beginPath()
          ctx.roundRect(e.x * s - pad, e.y * s - pad, e.w * s + 2 * pad, e.w * s + 2 * pad, 1 * s)
          ctx.fill()
        }
        ctx.drawImage(im, e.x * s, e.y * s, e.w * s, e.w * s)
      } else if (o.placeholders) placeholder(ctx, e.x * s, e.y * s, e.w * s, e.w * s, 'QR', s)
      return
    }
    case 'stamps': {
      // N дугуй, 1–2 эгнээ; дугуйн доторх дугаар бүдэг
      const rows = e.count > 6 ? 2 : 1
      const cols = Math.ceil(e.count / rows)
      const d = Math.min((e.w / cols) * 0.82, (e.h / rows) * 0.82)
      const gx = (e.w - cols * d) / Math.max(1, cols - 1)
      const gy = rows > 1 ? (e.h - rows * d) / (rows - 1) : 0
      ctx.save()
      ctx.strokeStyle = e.color
      ctx.lineWidth = Math.max(1, 0.3 * s)
      ctx.fillStyle = e.color
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = `600 ${d * 0.38 * s}px Montserrat, sans-serif`
      for (let i = 0; i < e.count; i++) {
        const r = Math.floor(i / cols)
        const c = i % cols
        const cx = (e.x + c * (d + gx) + d / 2) * s
        const cy = (e.y + r * (d + gy) + d / 2) * s
        ctx.beginPath()
        ctx.arc(cx, cy, (d / 2) * s, 0, Math.PI * 2)
        ctx.stroke()
        ctx.globalAlpha = i === e.count - 1 ? 1 : 0.35
        ctx.fillText(i === e.count - 1 ? '★' : String(i + 1), cx, cy)
        ctx.globalAlpha = 1
      }
      ctx.restore()
      return
    }
        case 'text': {
      const v = valueOf(e, o.data)
      if (v) drawText(ctx, e, v, s)
      else if (o.placeholders && e.key !== 'custom') {
        // засварлагчид хоосон талбарын жишээг бүдгээр харуулна (хэвлэлд гарахгүй)
        const ph = FIELDS.find((f) => f.key === e.key)?.ph || ''
        ctx.save()
        ctx.globalAlpha = 0.3
        drawText(ctx, e, e.upper ? ph.toLocaleUpperCase('mn') : ph, s)
        ctx.restore()
      }
      return
    }
  }
}

function placeholder(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, label: string, s: number) {
  ctx.save()
  ctx.strokeStyle = 'rgba(100,116,139,.8)'
  ctx.setLineDash([1.2 * s, 0.8 * s])
  ctx.lineWidth = Math.max(1, 0.25 * s)
  ctx.strokeRect(x, y, w, h)
  ctx.fillStyle = 'rgba(100,116,139,.9)'
  ctx.font = `600 ${2.6 * s}px sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(label, x + w / 2, y + h / 2)
  ctx.restore()
}

/** BizPrint усан тэмдэг — дэлгэцийн харагдац, захиалгын жижиг зурагт (хэвлэлийн PDF-д биш) */
export function stampCanvas(ctx: CanvasRenderingContext2D, W: number, H: number, opacity = 0.14) {
  ctx.save()
  ctx.globalAlpha = opacity
  ctx.fillStyle = '#000000'
  const fs = Math.max(10, Math.round(W / 14))
  ctx.font = `700 ${fs}px Arial, sans-serif`
  ctx.translate(W / 2, H / 2)
  ctx.rotate(-0.35)
  const step = fs * 7, row = fs * 2.6
  for (let y = -H; y <= H; y += row) for (let x = -W - ((y / row) % 2) * step / 2; x <= W; x += step) ctx.fillText('bizprint.mn', x, y)
  ctx.restore()
}

/** Тухайн талыг шинэ canvas-д зурна (PDF, жижиг зураг) */
export function renderCanvas(side: Side, data: CardData, pxPerMm: number, withBleed: boolean, mask = false) {
  const c = document.createElement('canvas')
  c.width = Math.round((TRIM.w + (withBleed ? 2 * BLEED : 0)) * pxPerMm)
  c.height = Math.round((TRIM.h + (withBleed ? 2 * BLEED : 0)) * pxPerMm)
  drawSide(c.getContext('2d')!, side, { s: pxPerMm, withBleed, data, mask })
  return c
}

/** Дэвсгэр зургийн өнгөнүүд (өнгө таних) — 32×20 болгож пиксел бүрийг жинтэйгээр */
export function imagePalette(url: string | null | undefined): { hex: string; w: number }[] | null {
  const im = imageNow(url)
  if (!im) return null
  try {
    const c = document.createElement('canvas')
    c.width = 32; c.height = 20
    const x = c.getContext('2d')!
    x.drawImage(im, 0, 0, 32, 20)
    const d = x.getImageData(0, 0, 32, 20).data
    const out: { hex: string; w: number }[] = []
    const n = d.length / 4
    for (let i = 0; i < d.length; i += 4) out.push({ hex: '#' + [d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join(''), w: 1 / n })
    return out
  } catch { return null }
}
