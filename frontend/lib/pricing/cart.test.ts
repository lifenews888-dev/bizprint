import { describe, expect, it } from 'vitest'
import { catalog, typesOf } from './index'
import { cartItemFor, defaultLine, money } from './cart'

const all = catalog.categories.flatMap((c) => typesOf(c))

describe('дэлгүүрийн картаас шууд сагсанд нэмэх', () => {
  it('анхдагч сонголт үнэтэй; хэмжээ заавал сонгох бараанд null', () => {
    const quick = all.filter((t) => defaultLine(t))
    expect(quick.length).toBeGreaterThan(all.length / 2)
    for (const t of quick) expect(defaultLine(t)!.priced.inc).toBeGreaterThan(0)
    for (const t of all.filter((x) => x.external)) expect(defaultLine(t)).toBeNull()
  })

  it('нэрийн хуудас: албан үнийн жагсаалтын анхдагч багц, сагсны мөр тогтвортой id-тай', () => {
    const t = all.find((x) => x.slug === 'bizcard')!
    const d = defaultLine(t)!
    const a = cartItemFor(t, d.line, d.priced)
    const b = cartItemFor(t, d.line, d.priced)
    expect(a.item.id).toBe(b.item.id)
    expect(a.item.price * a.qty).toBe(d.priced.inc)
    expect(a.added).toMatchObject({ name: t.name, price: d.priced.inc })
    expect(a.item.name.startsWith(`${t.name} — `)).toBe(true)
  })

  it('мөнгөн дүнгийн хэлбэр', () => {
    expect(money(931700)).toBe('931,700 ₮')
  })
})
