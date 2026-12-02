import { clearAuthSession, storeAuthSession } from '@/lib/auth-session'

/**
 * BizPrint API Client — бүх API дуудалтын нэг эх сурвалж.
 *
 * Ашиглах:
 *   import { apiFetch } from '@/lib/api'
 *   const data = await apiFetch('/cart')
 *   const order = await apiFetch('/orders', { method: 'POST', body: JSON.stringify(data) })
 *
 * Онцлогууд:
 *   - API_URL нэг газраас удирдагдана
 *   - JWT token автоматаар нэмэгдэнэ
 *   - 401 → login руу redirect
 *   - auth: false → token илгээхгүй (public endpoint)
 */

function resolveApiUrl(): string {
  if (
    typeof window !== 'undefined' &&
    process.env.NODE_ENV !== 'production' &&
    ['localhost', '127.0.0.1'].includes(window.location.hostname)
  ) {
    return window.location.origin
  }
  const envUrl = process.env.NEXT_PUBLIC_API_URL
  if (envUrl) return envUrl
  // In production, log a clear warning at runtime — do NOT crash the build.
  if (typeof window !== 'undefined' && process.env.NODE_ENV === 'production') {
    console.error(
      '[BizPrint] NEXT_PUBLIC_API_URL is required in production. ' +
      'Falling back to current origin to avoid silent localhost calls.'
    )
    return window.location.origin
  }
  return 'http://localhost:4000'
}

export const API_URL = resolveApiUrl()

type ApiFetchOptions = Omit<RequestInit, 'body'> & {
  auth?: boolean
  body?: BodyInit | Record<string, unknown> | null
}

export function getToken(): string | null {
  if (typeof window === 'undefined') return null
  return (
    localStorage.getItem('access_token') ||
    localStorage.getItem('token') ||
    null
  )
}

/* ── Токен сунгах: access token 15 минут; refresh token-оор автоматаар шинэчилнэ ── */
let refreshing: Promise<boolean> | null = null

function tokenExpiresSoon(token: string | null): boolean {
  if (!token) return false
  try {
    const p = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return typeof p.exp === 'number' && p.exp * 1000 < Date.now() + 30_000
  } catch { return false }
}

/** Нэг зэрэг олон хүсэлт 401 авсан ч refresh-ийг ганц л удаа дуудна */
export function refreshSession(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false)
  const rt = localStorage.getItem('refresh_token')
  if (!rt) return Promise.resolve(false)
  if (!refreshing) {
    refreshing = fetch(`${API_URL}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: rt }),
    })
      .then(async (r) => {
        // Өөр таб аль хэдийн сунгасан бол (refresh token эргэлт) шинэ токеныг ашиглана
        if (!r.ok) return localStorage.getItem('refresh_token') !== rt && !!getToken()
        const data = await r.json()
        if (!data?.access_token) return false
        storeAuthSession(data)
        return true
      })
      .catch(() => false)
      .finally(() => { setTimeout(() => { refreshing = null }, 0) })
  }
  return refreshing
}

export async function apiFetch<T = unknown>(
  path: string,
  options: ApiFetchOptions = {},
  _retried = false,
): Promise<T> {
  const { auth = true, body, ...rest } = options
  // Хугацаа нь дуусах гэж буй токеныг хүсэлтээс өмнө сунгана
  if (auth && !_retried && typeof window !== 'undefined' && tokenExpiresSoon(getToken())) {
    await refreshSession()
  }
  const token = getToken()

  const headers: Record<string, string> = {}

  // Content-Type зөвхөн FormData биш үед нэмнэ
  if (!(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json'
  }

  if (auth && token) {
    headers['Authorization'] = `Bearer ${token}`
  }

  // Merge user headers
  if (rest.headers) {
    const h = rest.headers as Record<string, string>
    Object.keys(h).forEach((k) => { headers[k] = h[k] })
  }

  const fetchBody =
    body && !(body instanceof FormData) && typeof body === 'object'
      ? JSON.stringify(body)
      : (body as BodyInit | null | undefined)

  const res = await fetch(`${API_URL}/api${path}`, {
    ...rest,
    headers,
    body: fetchBody,
  })

  // Try to extract backend's readable error message from JSON body
  const parseErrorMessage = (text: string, fallback: string): string => {
    if (!text) return fallback
    try {
      const parsed = JSON.parse(text)
      return parsed.message || parsed.error || fallback
    } catch {
      return text.length < 200 ? text : fallback
    }
  }

  // 401 handling
  if (res.status === 401) {
    const errText = await res.text().catch(() => '')
    // auth: true (authenticated request) → token expired, logout + redirect
    if (auth && typeof window !== 'undefined') {
      // Эхлээд refresh token-оор сунгаад нэг удаа дахин оролдоно
      if (!_retried && await refreshSession()) {
        return apiFetch<T>(path, options, true)
      }
      clearAuthSession()
      window.location.href = `/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`
      throw new Error('Нэвтрэлт дууссан байна')
    }
    // auth: false (public/login call) → surface backend's real error
    throw new Error(parseErrorMessage(errText, 'Имэйл эсвэл нууц үг буруу байна'))
  }

  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(parseErrorMessage(text, `API алдаа: ${res.status}`))
  }

  // 204 No Content
  if (res.status === 204) return undefined as T

  return res.json()
}

/**
 * FormData upload хийхэд зориулсан helper.
 * Content-Type-ыг browser автоматаар тохируулна (multipart/form-data).
 */
export async function apiUpload<T = unknown>(
  path: string,
  formData: FormData,
  method: string = 'POST',
): Promise<T> {
  return apiFetch<T>(path, {
    method,
    body: formData,
  })
}


