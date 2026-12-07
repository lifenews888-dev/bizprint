/**
 * Зургийн мета мэдээлэл — хөтөч дээр, AI-гүй:
 *   хэмжээ (px), EXIF огноо ба GPS, хар цагаан/шарласан (хуучин зураг) эсэх,
 *   давхар илрүүлэх 64 битийн dHash. Хэвлэлийн нягтрал (dpi) шалгалтад px хэрэгтэй.
 */
export interface PhotoMeta { w: number; h: number; date?: string; lat?: number; lng?: number; old?: boolean; hash?: string; ai?: { kind: string; people: number; era: string; text: string }; people?: string[] }

/* ───────── EXIF (JPEG APP1) — зөвхөн огноо, GPS ───────── */
export function readExif(buf: ArrayBuffer): { date?: string; lat?: number; lng?: number } {
  const v = new DataView(buf)
  if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return {}
  let off = 2
  while (off + 4 < v.byteLength) {
    const marker = v.getUint16(off), len = v.getUint16(off + 2)
    if (marker === 0xffe1 && v.getUint32(off + 4) === 0x45786966) return parseTiff(v, off + 10)
    if ((marker & 0xff00) !== 0xff00) break
    off += 2 + len
  }
  return {}
}
function parseTiff(v: DataView, t: number) {
  const le = v.getUint16(t) === 0x4949
  const u16 = (o: number) => v.getUint16(o, le), u32 = (o: number) => v.getUint32(o, le)
  const out: { date?: string; lat?: number; lng?: number } = {}
  const entries = (ifd: number) => {
    const n = u16(t + ifd), list: { tag: number; type: number; count: number; val: number }[] = []
    for (let i = 0; i < n && t + ifd + 2 + i * 12 + 12 <= v.byteLength; i++) {
      const e = t + ifd + 2 + i * 12
      list.push({ tag: u16(e), type: u16(e + 2), count: u32(e + 4), val: e + 8 })
    }
    return list
  }
  const str = (e: { count: number; val: number }) => { const p = e.count > 4 ? t + u32(e.val) : e.val; let s = ''; for (let i = 0; i < e.count - 1 && p + i < v.byteLength; i++) s += String.fromCharCode(v.getUint8(p + i)); return s }
  const rat3 = (e: { val: number }) => { const p = t + u32(e.val); const r = (i: number) => u32(p + i * 8) / (u32(p + i * 8 + 4) || 1); return r(0) + r(1) / 60 + r(2) / 3600 }
  try {
    const ifd0 = entries(u32(t + 4))
    const exifPtr = ifd0.find((e) => e.tag === 0x8769), gpsPtr = ifd0.find((e) => e.tag === 0x8825)
    const dt = (exifPtr ? entries(u32(exifPtr.val)) : []).find((e) => e.tag === 0x9003) || ifd0.find((e) => e.tag === 0x0132)
    if (dt) { const s = str(dt); const m = /^(\d{4}):(\d{2}):(\d{2})/.exec(s); if (m && m[1] !== '0000') out.date = `${m[1]}-${m[2]}-${m[3]}` }
    if (gpsPtr) {
      const g = entries(u32(gpsPtr.val))
      const lat = g.find((e) => e.tag === 2), latR = g.find((e) => e.tag === 1), lng = g.find((e) => e.tag === 4), lngR = g.find((e) => e.tag === 3)
      if (lat && lng) {
        const la = rat3(lat) * (latR && String.fromCharCode(v.getUint8(latR.val)) === 'S' ? -1 : 1)
        const lo = rat3(lng) * (lngR && String.fromCharCode(v.getUint8(lngR.val)) === 'W' ? -1 : 1)
        if (Number.isFinite(la) && Number.isFinite(lo) && (la || lo)) { out.lat = Math.round(la * 1e5) / 1e5; out.lng = Math.round(lo * 1e5) / 1e5 }
      }
    }
  } catch { /* эвдэрсэн EXIF */ }
  return out
}

/* ───────── пикселээр: хуучин зураг, dHash ───────── */
/** 9×8 саарал пикселээс 64 битийн dHash (16 тэмдэгт hex) */
export function dHash(gray: number[]): string {
  let bits = ''
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits += gray[y * 9 + x] > gray[y * 9 + x + 1] ? '1' : '0'
  let hex = ''
  for (let i = 0; i < 64; i += 4) hex += parseInt(bits.slice(i, i + 4), 2).toString(16)
  return hex
}
/** Хоёр hash-ийн ялгаатай битийн тоо (≤ 6 — бараг ижил зураг) */
export function hamming(a: string, b: string): number {
  if (!a || !b || a.length !== b.length) return 64
  let d = 0
  for (let i = 0; i < a.length; i++) { let x = parseInt(a[i], 16) ^ parseInt(b[i], 16); while (x) { d += x & 1; x >>= 1 } }
  return d
}
/** RGB пикселүүдээс: өнгө бага (хар цагаан) эсвэл шарласан (сепиа) бол хуучин зураг */
export function looksOld(rgb: Uint8ClampedArray): boolean {
  let sat = 0, warm = 0, n = 0
  for (let i = 0; i < rgb.length; i += 4) {
    const r = rgb[i], g = rgb[i + 1], b = rgb[i + 2]
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b)
    sat += mx ? (mx - mn) / mx : 0
    warm += r >= g && g >= b && mx - mn < 70 ? 1 : 0
    n++
  }
  return n > 0 && (sat / n < 0.08 || (warm / n > 0.85 && sat / n < 0.3))
}

/** Файлаас бүх мета (хөтөч дээр) */
export async function photoMeta(file: File): Promise<PhotoMeta> {
  const exif = /jpe?g$/i.test(file.type) || /\.jpe?g$/i.test(file.name) ? readExif(await file.slice(0, 256 * 1024).arrayBuffer()) : {}
  let w = 0, h = 0, old = false, hash = ''
  try {
    const bmp = await createImageBitmap(file)
    w = bmp.width; h = bmp.height
    const cv = document.createElement('canvas'); cv.width = 9; cv.height = 8
    const g = cv.getContext('2d', { willReadFrequently: true })!
    g.drawImage(bmp, 0, 0, 9, 8)
    const px = g.getImageData(0, 0, 9, 8).data
    const gray: number[] = []
    for (let i = 0; i < px.length; i += 4) gray.push(0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2])
    hash = dHash(gray)
    const c2 = document.createElement('canvas'); c2.width = 32; c2.height = 32
    const g2 = c2.getContext('2d', { willReadFrequently: true })!
    g2.drawImage(bmp, 0, 0, 32, 32)
    old = looksOld(g2.getImageData(0, 0, 32, 32).data)
    bmp.close()
  } catch { /* хөтөч задалж чадаагүй */ }
  return { w, h, ...exif, ...(old ? { old } : {}), ...(hash ? { hash } : {}) }
}

/** Хэвлэхэд бодит нягтрал: зургийн px / (хэвлэх хэмжээ мм / 25.4) */
export const effectiveDpi = (px: number, mm: number) => (mm > 0 ? Math.round(px / (mm / 25.4)) : 0)
