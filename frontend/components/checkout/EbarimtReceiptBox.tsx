'use client'
import { useEffect, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { apiFetch } from '@/lib/api'

type R = { status: string; type: string; ddtd: string | null; lottery: string | null; qr_data: string | null; total_amount: number; total_vat: number }

/** «Миний захиалга» → дэлгэрэнгүй: захиалгын и-баримт (сугалаа, QR) */
export default function EbarimtReceiptBox({ orderId }: { orderId: string }) {
  const [r, setR] = useState<R | null | undefined>(undefined)
  useEffect(() => { apiFetch<R | null>(`/ebarimt/orders/${orderId}`).then(setR).catch(() => setR(null)) }, [orderId])
  if (r === undefined || r === null) return null
  if (r.status !== 'sent') {
    return (
      <div className="rounded-xl bg-[var(--surface2)] px-3 py-2 text-xs text-[var(--text2)]">
        И-баримт: {r.status === 'returned' ? 'буцаагдсан' : 'бэлтгэгдэж байна — гармагц энд харагдана'}{r.type === 'company' ? ' (байгууллага)' : ''}
      </div>
    )
  }
  return (
    <div className="flex items-center gap-3 rounded-xl border border-[var(--border)] p-3">
      {r.qr_data && <div className="shrink-0 rounded-lg bg-white p-1.5"><QRCodeSVG value={r.qr_data} size={84} /></div>}
      <div className="min-w-0 text-xs">
        <div className="text-sm font-semibold">И-баримт</div>
        {r.lottery && <div className="mt-0.5">Сугалаа: <span className="font-mono font-semibold">{r.lottery}</span></div>}
        <div className="mt-0.5 truncate text-[var(--text3)]">ДДТД: {r.ddtd}</div>
        <div className="text-[var(--text3)]">НӨАТ: {Math.round(r.total_vat).toLocaleString('en-US')}₮</div>
      </div>
    </div>
  )
}
