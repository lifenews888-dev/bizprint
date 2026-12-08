'use client'

/**
 * Үйлдвэрлэгчийн хүсэлт — /partner/producer-оос ирсэн (гэртээ, жижиг цех, үйлдвэр).
 * Каталогийн аль барааг хийдэг, тэдний үнэ манай үнэтэй харьцуулахад, хүчин чадал, тоног төхөөрөмж, нэмүүлэх ангилал.
 * Зөвшөөрөхөд: vendor идэвхтэй + шимтгэлийн хувь, хэрэглэгчийн бүртгэл баталгаажна (нэвтэрч захиалга авна).
 */
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Check, Loader2, Mail, Phone, X } from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { catalog, fmt, typeFromPrice, getType } from '@/lib/pricing'

type App = {
  id: string; company_name: string; contact_name?: string; contact_email: string; phone?: string; address?: string; district?: string
  user_id?: string | null; status: string; verified: boolean; services: string[]; floor_prices?: Record<string, number> | null
  machine_types: string[]; capacity_per_day: number; has_delivery: boolean; description?: string; commission_rate: number; created_at: string
}
const unwrap = <T,>(r: unknown): T => (r && typeof r === 'object' && 'success' in (r as object) && 'data' in (r as object) ? (r as { data: T }).data : (r as T))
const STATUS: Record<string, [string, string]> = { pending: ['Хүлээгдэж буй', 'bg-amber-50 text-amber-700'], active: ['Зөвшөөрсөн', 'bg-emerald-50 text-emerald-700'], suspended: ['Татгалзсан', 'bg-red-50 text-red-700'], paused: ['Түр зогссон', 'bg-gray-100 text-gray-600'] }

export default function ProducersPage() {
  const [list, setList] = useState<App[] | null>(null)
  const [rate, setRate] = useState<Record<string, number>>({})
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')

  async function load() {
    try { setList(unwrap<App[]>(await apiFetch('/vendors/applications'))) } catch (e) { setMsg('Татаж чадсангүй: ' + (e as Error).message); setList([]) }
  }
  useEffect(() => { load() }, [])

  async function decide(a: App, ok: boolean) {
    setBusy(a.id); setMsg('')
    try {
      await apiFetch(`/vendors/${a.id}`, { method: 'PATCH', body: ok ? { status: 'active', verified: true, accepts_orders: true, commission_rate: rate[a.id] ?? a.commission_rate ?? 15 } : { status: 'suspended', verified: false, accepts_orders: false } })
      if (a.user_id) await apiFetch(`/admin/users/${a.user_id}/verify`, { method: 'PATCH', body: { status: ok ? 'verified' : 'rejected', note: ok ? `Үйлдвэрлэгч, шимтгэл ${rate[a.id] ?? a.commission_rate}%` : 'Үйлдвэрлэгчийн хүсэлт татгалзсан' } })
      setMsg(ok ? `${a.company_name} — зөвшөөрлөө. Нэвтэрч захиалга авах боломжтой.` : `${a.company_name} — татгалзлаа.`)
      await load()
    } catch (e) { setMsg('Алдаа: ' + (e as Error).message) } finally { setBusy('') }
  }

  const ours = (slug: string) => { const t = getType(slug); return t ? typeFromPrice(t) : null }

  return (
    <div className="mx-auto max-w-[1200px] space-y-5 p-6">
      <div>
        <h1 className="text-[22px] font-bold text-gray-900">Үйлдвэрлэгчийн хүсэлт</h1>
        <p className="mt-1 max-w-[780px] text-[13.5px] text-gray-500">
          Гэртээ, жижиг цехдээ, үйлдвэртээ хэвлэдэг хүмүүс <Link href="/partner/producer" target="_blank" className="font-medium text-orange-600 hover:underline">bizprint.mn/partner/producer</Link>-оос бүртгүүлж, манай каталогоос хийдэг бараагаа сонгоно. Шалгаад зөвшөөрөхдөө шимтгэлийн хувиа тохирно.
          Нэмүүлэх ангиллыг <Link href="/admin/site-catalog" className="font-medium text-orange-600 hover:underline">Каталог, үнэ</Link> хэсгээс нэмнэ. Зөвшөөрсөн үйлдвэрлэгчид <Link href="/admin/vendors" className="font-medium text-orange-600 hover:underline">Үйлдвэрлэгчид</Link> хэсэгт.
        </p>
      </div>
      {msg && <div className="rounded-xl bg-gray-900 px-4 py-2.5 text-[13.5px] text-white">{msg}</div>}
      {!list ? <div className="flex items-center gap-2 text-gray-500"><Loader2 className="h-4 w-4 animate-spin" /> Ачаалж байна…</div> : !list.length ? (
        <p className="rounded-xl border border-dashed border-gray-300 p-8 text-center text-[14px] text-gray-500">Одоогоор хүсэлт алга.</p>
      ) : list.map((a) => {
        const [sl, sc] = STATUS[a.status] || [a.status, 'bg-gray-100 text-gray-600']
        return (
          <div key={a.id} className="rounded-2xl border border-gray-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[16px] font-semibold text-gray-900">{a.company_name} <span className={`ml-2 rounded-full px-2 py-0.5 text-[11.5px] font-medium ${sc}`}>{sl}</span></p>
                <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-gray-600">
                  {a.contact_name && <span>{a.contact_name}</span>}
                  {a.phone && <a href={`tel:${a.phone}`} className="inline-flex items-center gap-1 hover:underline"><Phone className="h-3.5 w-3.5" />{a.phone}</a>}
                  <a href={`mailto:${a.contact_email}`} className="inline-flex items-center gap-1 hover:underline"><Mail className="h-3.5 w-3.5" />{a.contact_email}</a>
                  {(a.district || a.address) && <span>{[a.district, a.address].filter(Boolean).join(', ')}</span>}
                  <span>{new Date(a.created_at).toLocaleDateString('mn-MN')}</span>
                </p>
              </div>
              {a.status === 'pending' && (
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-1.5 text-[13px] text-gray-600">Шимтгэл
                    <input type="number" min={0} max={90} className="w-16 rounded-lg border border-gray-200 px-2 py-1.5 text-[13px]" value={rate[a.id] ?? a.commission_rate ?? 15} onChange={(e) => setRate((r) => ({ ...r, [a.id]: Number(e.target.value) }))} /> %
                  </label>
                  <button disabled={busy === a.id} onClick={() => decide(a, true)} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-[13px] font-medium text-white hover:bg-emerald-700 disabled:opacity-50"><Check className="h-4 w-4" /> Зөвшөөрөх</button>
                  <button disabled={busy === a.id} onClick={() => decide(a, false)} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-[13px] text-gray-700 hover:bg-gray-50 disabled:opacity-50"><X className="h-4 w-4" /> Татгалзах</button>
                </div>
              )}
            </div>
            <div className="mt-4 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
              <div>
                <p className="mb-1.5 text-[12px] font-semibold uppercase tracking-wide text-gray-500">Хийдэг бараа ({a.services.length})</p>
                <div className="overflow-hidden rounded-lg border border-gray-100">
                  <table className="w-full text-[13px]">
                    <thead className="bg-gray-50 text-left text-gray-500"><tr><th className="px-3 py-1.5 font-medium">Бараа</th><th className="px-3 py-1.5 text-right font-medium">Тэдний үнэ</th><th className="px-3 py-1.5 text-right font-medium">Манай үнэ</th></tr></thead>
                    <tbody>
                      {a.services.map((s) => {
                        const t = getType(s); const o = ours(s); const p = a.floor_prices?.[s]
                        return (
                          <tr key={s} className="border-t border-gray-100">
                            <td className="px-3 py-1.5 text-gray-900">{t ? <Link href={`/product/${s}`} target="_blank" className="hover:underline">{t.name}</Link> : s}<span className="ml-1.5 text-gray-400">{t?.cat}</span></td>
                            <td className="px-3 py-1.5 text-right">{p ? fmt(p) : '—'}</td>
                            <td className="px-3 py-1.5 text-right text-gray-600">{o ? `${fmt(o.inc)}${o.per ? '/' + o.per : ''}-аас` : '—'}</td>
                          </tr>
                        )
                      })}
                      {!a.services.length && <tr><td colSpan={3} className="px-3 py-2 text-gray-400">Каталогоос сонгоогүй</td></tr>}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="space-y-2 text-[13px] text-gray-700">
                <p><span className="text-gray-500">Хүчин чадал:</span> өдөрт {a.capacity_per_day} ш{a.has_delivery ? ' · өөрөө хүргэнэ' : ''}</p>
                {!!a.machine_types?.length && <p><span className="text-gray-500">Тоног төхөөрөмж:</span> {a.machine_types.join(', ')}</p>}
                {a.description && <p className="whitespace-pre-line rounded-lg bg-gray-50 p-3 leading-[1.55]">{a.description}</p>}
              </div>
            </div>
          </div>
        )
      })}
      <p className="text-[12px] text-gray-400">Каталогт {catalog.types.length} бүтээгдэхүүн, {catalog.categories.length} ангилал.</p>
    </div>
  )
}
