'use client'

import { useSearchParams } from 'next/navigation'

export default function DesignEditorGate({ children }: { children: React.ReactNode }) {
  const params = useSearchParams()
  const type = String(params.get('type') || '').toLowerCase()
  const isBusinessCard = type === '' || type === 'business-card' || type === 'business-cards'

  // Дизайн editor бүх төрөлд үнэгүй (SaaS багц нь зөвхөн дижитал карт, урилга, QR)
  void isBusinessCard
  return <>{children}</>
}
