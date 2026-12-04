'use client'
import { useEffect, useState, useSyncExternalStore } from 'react'

function getInitialDarkTheme() {
  if (typeof window === 'undefined') return true
  return localStorage.getItem('theme') !== 'light'
}

const noopSubscribe = () => () => {}

/** Өнгөний горим солих дугуй товч (мэдэгдлийн хонхтой ижил хэмжээ) */
export default function ThemeToggle() {
  const [dark, setDark] = useState(getInitialDarkTheme)
  // localStorage-аас уншдаг тул серверийн HTML-тэй зөрөхгүйн тулд ачаалсны дараа дүрсээ харуулна
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light')
  }, [dark])

  const toggle = () => {
    const next = !dark
    setDark(next)
    localStorage.setItem('theme', next ? 'dark' : 'light')
  }

  const label = !mounted ? 'Өнгөний горим' : dark ? 'Цайвар горим' : 'Бараан горим'
  return (
    <button onClick={toggle} aria-label={label} title={label}
      className="flex h-[34px] w-[34px] items-center justify-center rounded-full border border-[var(--border)] text-[var(--text2)] transition hover:bg-[var(--surface2)]">
      {mounted && (dark ? (
        <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24" aria-hidden>
          <circle cx="12" cy="12" r="5" />
          <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
        </svg>
      ) : (
        <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24" aria-hidden>
          <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
        </svg>
      ))}
    </button>
  )
}
