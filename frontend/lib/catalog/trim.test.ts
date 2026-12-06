import { describe, expect, it } from 'vitest'
import { contentBox } from './trim'

function img(w: number, h: number, bg: number[], rect?: { x: number; y: number; w: number; h: number; c: number[] }) {
  const px = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const inR = rect && x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h
    px.set(inR ? rect!.c : bg, (y * w + x) * 4)
  }
  return px
}

describe('contentBox', () => {
  it('цагаан дэвсгэртэй лонхны зураг — агуулга + 4% зай', () => {
    const b = contentBox(img(200, 200, [255, 255, 255, 255], { x: 80, y: 20, w: 40, h: 160, c: [120, 20, 30, 255] }), 200, 200)!
    expect(b).toEqual({ x: 74, y: 14, w: 52, h: 172 })
  })
  it('тунгалаг дэвсгэр', () => {
    const b = contentBox(img(100, 100, [0, 0, 0, 0], { x: 30, y: 30, w: 40, h: 20, c: [10, 200, 10, 255] }), 100, 100)!
    expect(b.w).toBeLessThan(50)
  })
  it('фото (булан бүр өөр өнгө) бол тайрахгүй', () => {
    const px = img(50, 50, [255, 255, 255, 255])
    px.set([0, 0, 0, 255], 0)
    expect(contentBox(px, 50, 50)).toBeNull()
  })
  it('хоосон зайгүй эсвэл хоосон зураг', () => {
    expect(contentBox(img(50, 50, [255, 255, 255, 255], { x: 0, y: 1, w: 50, h: 49, c: [0, 0, 0, 255] }), 50, 50)).toBeNull()
    expect(contentBox(img(50, 50, [255, 255, 255, 255]), 50, 50)).toBeNull()
  })
})
