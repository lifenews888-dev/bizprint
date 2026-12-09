/** Цахим урилгын нийтийн хуудасны загварууд. fg — текстийн өнгө "r,g,b" (тунгалагшилтай хэрэглэнэ) */
export type InviteTheme = { id: string; name: string; bg: string; fg: string; accent: string; dark: boolean }

export const INVITE_THEMES: InviteTheme[] = [
  { id: 'dark', name: 'Шөнийн алт', bg: '#0a0a0a', fg: '255,255,255', accent: '#D4AF37', dark: true },
  { id: 'navy', name: 'Хөх тэнгэр', bg: '#0f172a', fg: '241,245,249', accent: '#e6c37a', dark: true },
  { id: 'forest', name: 'Ногоон ой', bg: '#10241c', fg: '236,242,236', accent: '#c9b47a', dark: true },
  { id: 'ivory', name: 'Зааны яс', bg: '#fbf7ef', fg: '43,33,24', accent: '#a8834a', dark: false },
  { id: 'blush', name: 'Ягаан цэцэг', bg: '#fdf2f4', fg: '74,32,48', accent: '#c25478', dark: false },
  { id: 'mongol', name: 'Монгол хээ', bg: '#fbf3e2', fg: '43,33,24', accent: '#7a1f1f', dark: false },
]

export const themeOf = (id?: string | null) => INVITE_THEMES.find((t) => t.id === id) || INVITE_THEMES[0]
