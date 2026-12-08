import { describe, expect, it } from 'vitest'
import * as tx from './taxonomy'
import { feedJson } from './feed'

describe('Prinity-ийн засвар → bizprint.mn, feed', () => {
  it('нэр, тайлбар, зураг солигдож, нуусан бараа жагсаалтаас хасагдана; засвар хасахад сэргэнэ', () => {
    const before = tx.findProduct('flagoutdoor-gadna-tug')!
    const origName = before.name
    const total = tx.products.length
    tx.applyOverrides([
      { sku: 'flagoutdoor-gadna-tug', name: 'Гадна туг (шинэ)', summary: 'Шинэ тайлбар', active: true, images: ['https://prinity.test/s/o/img/si_1'] },
      { sku: 'pen-uv-hevlel', active: false },
    ])
    const p = tx.findProduct('flagoutdoor-gadna-tug')!
    expect(p.name).toBe('Гадна туг (шинэ)')
    expect(p.about).toBe('Шинэ тайлбар')
    // Каталогийн зураг эхэнд, Prinity-д байршуулсан зураг араас нь нэмэгдэнэ
    expect(p.img).toEqual([...before.img.filter((u) => u.startsWith('/catalog-img/')), 'https://prinity.test/s/o/img/si_1'].filter((u, i, a) => a.indexOf(u) === i))
    expect(p.img).toContain('https://prinity.test/s/o/img/si_1')
    expect(tx.products.length).toBe(total - 1)
    expect(tx.productsOfCat('Промо бэлэг дурсгал').some((x) => x.slug === 'pen-uv-hevlel')).toBe(false)
    const f = feedJson().products.find((x) => x.id === 'flagoutdoor-gadna-tug')!
    expect(f.name).toBe('Гадна туг (шинэ)')
    expect(f.image).toBeTruthy()
    expect(feedJson().products.some((x) => x.id === 'pen-uv-hevlel')).toBe(false)
    tx.applyOverrides([])
    expect(tx.findProduct('flagoutdoor-gadna-tug')!.name).toBe(origName)
    expect(tx.products.length).toBe(total)
  })
})
