'use client'
/**
 * Хуучин /shop/<id> хуудас (DB бүтээгдэхүүний тохируулагч) — 1000ш = 560₮ мэт буруу үнэ гаргадаг байсан тул хассан.
 * Бүх холбоос /product/<slug> (албан каталог + үнийн нэг эх сурвалж) руу шилжинэ. Query (?code=…) болон #artwork хадгалагдана.
 */
import { useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'

export default function ShopIdRedirect() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  useEffect(() => {
    if (!id) return
    const tail = typeof window !== 'undefined' ? window.location.search + window.location.hash : ''
    router.replace(`/product/${encodeURIComponent(decodeURIComponent(String(id)))}${tail}`)
  }, [id, router])
  return <div style={{ minHeight: '50vh' }} />
}
