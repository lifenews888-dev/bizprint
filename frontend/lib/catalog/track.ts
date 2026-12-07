'use client'
/**
 * Нийтийн каталогийн үйлдлийг бүртгэнэ (статистик). Хувийн мэдээлэл хадгалахгүй —
 * хөтөчид санамсаргүй таних тэмдэг үүсгэж, үйлдлүүдийг 2 секундэд нэг удаа багцалж илгээнэ.
 */
import { API_URL } from '@/lib/api'

export type TrackKind = 'view' | 'product' | 'add' | 'share' | 'pdf' | 'call'
const queue: { kind: TrackKind; product_id?: string }[] = []
let timer: ReturnType<typeof setTimeout> | null = null
let slugNow = ''

function visitor() {
  try {
    let v = localStorage.getItem('bp-cat-visitor')
    if (!v) { v = 'v-' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36); localStorage.setItem('bp-cat-visitor', v) }
    return v
  } catch { return '' }
}

function flush() {
  timer = null
  if (!queue.length || !slugNow) return
  const body = JSON.stringify({ visitor: visitor(), events: queue.splice(0, 30) })
  const url = `${API_URL}/api/catalogs/public/${encodeURIComponent(slugNow)}/events`
  // keepalive — хуудсыг хаахад ч хүсэлт явна (sendBeacon JSON-д CORS асуудалтай)
  fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {})
}

export function track(slug: string, kind: TrackKind, productId?: string) {
  if (typeof window === 'undefined') return
  slugNow = slug
  // Нэг сессэд каталог нэг л удаа «үзэлт» болно
  if (kind === 'view') {
    try { const k = `bp-cat-viewed:${slug}`; if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, '1') } catch { /* */ }
  }
  queue.push(productId ? { kind, product_id: productId } : { kind })
  if (!timer) timer = setTimeout(flush, 2000)
  if (queue.length >= 30) flush()
}

if (typeof window !== 'undefined') window.addEventListener('pagehide', () => { if (queue.length) flush() })
