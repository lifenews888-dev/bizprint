/**
 * Барааны зургийн ирмэгийн нэг өнгийн (цагаан, саарал, тунгалаг) хоосон зайг олно.
 * Бүх барааг ижил томруулгатай харагдуулах стандарт — DOM-гүй цэвэр функц (тест хийхэд).
 */
export type Box = { x: number; y: number; w: number; h: number }

/** RGBA пикселүүдээс агуулгын хүрээ; хоосон зай бага эсвэл дэвсгэр жигд биш бол null */
export function contentBox(px: Uint8ClampedArray | number[], w: number, h: number, tol = 30): Box | null {
  const at = (x: number, y: number) => { const i = (y * w + x) * 4; return [px[i], px[i + 1], px[i + 2], px[i + 3]] }
  const corners = [at(0, 0), at(w - 1, 0), at(0, h - 1), at(w - 1, h - 1)]
  const transparent = corners.every((c) => c[3] < 16)
  const bg = [0, 1, 2].map((k) => corners.reduce((s, c) => s + c[k], 0) / 4)
  // Булангууд хоорондоо ялгаатай бол (зураг дэвсгэртэй фото) тайрахгүй
  if (!transparent && corners.some((c) => Math.abs(c[0] - bg[0]) + Math.abs(c[1] - bg[1]) + Math.abs(c[2] - bg[2]) > tol * 1.5)) return null
  const isContent = (i: number) => (transparent ? px[i + 3] > 24 : px[i + 3] > 24 && Math.abs(px[i] - bg[0]) + Math.abs(px[i + 1] - bg[1]) + Math.abs(px[i + 2] - bg[2]) > tol)
  let x0 = w, y0 = h, x1 = -1, y1 = -1
  for (let y = 0; y < h; y++) {
    const row = y * w * 4
    for (let x = 0; x < w; x++) {
      if (isContent(row + x * 4)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
    }
  }
  if (x1 < 0) return null
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1
  if (bw * bh < w * h * 0.01) return null // хэт жижиг — алдаатай байж магадгүй
  if (bw * bh > w * h * 0.96) return null // хоосон зай бараг байхгүй
  // Ижил хэмжээний зай (урт талын 4%)
  const pad = Math.round(Math.max(bw, bh) * 0.04)
  const x = Math.max(0, x0 - pad), y = Math.max(0, y0 - pad)
  return { x, y, w: Math.min(w, x1 + 1 + pad) - x, h: Math.min(h, y1 + 1 + pad) - y }
}
