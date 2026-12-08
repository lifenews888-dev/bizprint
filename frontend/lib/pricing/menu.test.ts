import { expect, test } from 'vitest'
import { DEFAULT_MENU, normalizeMenu, siteMenu } from './menu'
import { applyCatalogPatch } from './index'

test('хоосон бол анхдагч цэс', () => {
  expect(normalizeMenu(null)).toEqual(DEFAULT_MENU)
  expect(siteMenu().nav.some((n) => n.mega)).toBe(true)
})
test('буруу холбоос хасагдана, каталогийн patch-аар цэс солигдоно', () => {
  const m = normalizeMenu({ nav: [{ label: 'A', href: '/a' }, { label: 'B', href: 'javascript:x' }, { label: '', href: '/c' }], maxSubs: 1000, useCases: false })
  expect(m.nav).toEqual([{ label: 'A', href: '/a' }])
  expect(m.maxSubs).toBe(10)
  expect(m.useCases).toBe(false)
  applyCatalogPatch({ menu: { nav: [{ label: 'Бараа', href: '/shop', mega: true }] } })
  expect(siteMenu().nav).toEqual([{ label: 'Бараа', href: '/shop', mega: true }])
  applyCatalogPatch(null)
  expect(siteMenu()).toEqual(DEFAULT_MENU)
})
