import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'fs'
import { autoIntroTpl, autoProductTpl, extractLayout } from './orglayout'

const PDF = '/mnt/user-data/uploads/bf1cbf47-HHUEG_Katalog_A4_v4.pdf'
describe.skipIf(!existsSync(PDF))('orglayout v4', () => {
  it('талбаруудыг танина', async () => {
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
    const doc = await pdfjs.getDocument({ data: new Uint8Array(readFileSync(PDF)), useSystemFonts: false }).promise
    const L10 = await extractLayout(await doc.getPage(10), pdfjs.OPS)
    const L9 = await extractLayout(await doc.getPage(9), pdfjs.OPS)
    const p = autoProductTpl(L10)!, i = autoIntroTpl(L9)!
    expect(p.cards.length).toBe(4)
    expect(p.fields.map((f) => f.role).sort()).toEqual(['code', 'image', 'maker', 'name', 'page', 'phone', 'price', 'qr', 'region', 'specs'])
    expect(i.fields.map((f) => f.role).sort()).toEqual(['page', 'r_count', 'r_feat', 'r_head', 'r_img1', 'r_kicker', 'r_makers', 'r_office', 'r_title'])
    const f = (r: string) => i.fields.find((x) => x.role === r)!
    expect(f('r_title').w).toBeLessThan(0.45)
    expect(f('r_count').x).toBeLessThan(0.54)
    expect(f('r_count').h).toBeGreaterThan(0.03)
  })
})
