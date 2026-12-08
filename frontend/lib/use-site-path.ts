'use client'

import { usePathname } from 'next/navigation'

/**
 * usePathname, гэхдээ серверийн ISR дүрслэлд нүүр хуудас «/index» гэж ирдгийг «/» болгоно.
 * Үүнгүйгээр сервер «/»-д өөр бүтэц (цэс, footer, доод самбар) зурж, хөтөч өөрөөр зурснаас
 * hydration алдаа (React #418) гардаг байсан.
 */
export function normalizePath(p: string | null | undefined): string {
  const s = p || '/'
  if (s === '/index') return '/'
  return s.endsWith('/index') ? s.slice(0, -6) || '/' : s
}

export function useSitePath(): string {
  return normalizePath(usePathname())
}
