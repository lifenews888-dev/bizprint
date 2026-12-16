'use client'
/**
 * BizPrint SaaS багц — дижитал нэрийн хуудас (QR), цахим урилга, QR код.
 * Багц, үнийг админ → «Багцын удирдлага»-аас засна. Төлбөр Bonum (QPay, карт) — төлсний дараа эрх автоматаар идэвхжинэ.
 * Хэвлэлийн захиалга, дизайн editor, үнэ тооцоолох нь бүгд үнэгүй.
 */
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Check, Minus } from 'lucide-react'
import { apiFetch, getToken } from '@/lib/api'

type Feature = { name: string; included: boolean }
type Plan = {
  id: string; slug: string; name: string; tier?: string; description?: string
  price_monthly?: number | string; price_yearly?: number | string
  features_list?: Feature[] | string[] | string | null; is_popular?: boolean; sort_order?: number
}
type My = { plan?: Plan | null; status?: string; is_free?: boolean; expires_at?: string; days_left?: number; billing_cycle?: string }

const fmt = (n: number) => `${Math.round(n).toLocaleString('en-US')}₮`

function features(p: Plan): Feature[] {
  let f: unknown = p.features_list
  if (typeof f === 'string') { try { f = JSON.parse(f) } catch { f = [] } }
  if (!Array.isArray(f)) return []
  return f.map((x) => (typeof x === 'string' ? { name: x, included: true } : (x as Feature))).filter((x) => x && x.name)
}

const FAQ: [string, string][] = [
  ['Хэвлэлийн захиалгад багц хэрэгтэй юу?', 'Үгүй. Хэвлэлийн захиалга, үнэ тооцоолох, дизайн editor, нэрийн хуудасны загвар бүгд үнэгүй. Багц нь зөвхөн дижитал нэрийн хуудас (QR), цахим урилга, QR код зэрэг онлайн үйлчилгээнд.'],
  ['Төлбөрөө яаж төлөх вэ?', 'QPay болон банкны картаар (Bonum) онлайнаар. Төлбөр орсон даруйд эрх идэвхжинэ.'],
  ['Хугацаа дуусвал яах вэ?', 'Эрх автоматаар сунгагдахгүй. Хугацаа дуусахаас өмнө «Сунгах» дарж төлбөрөө хийнэ. Таны мэдээлэл устахгүй.'],
  ['Байгууллагын багц?', 'Олон ажилтны дижитал карт, урилга, брэндгүй хувилбар хэрэгтэй бол 7200-0444 утсаар тохиролцоно.'],
]

export default function SaasPage() {
  const router = useRouter()
  const [plans, setPlans] = useState<Plan[]>([])
  const [my, setMy] = useState<My | null>(null)
  const [cycle, setCycle] = useState<'monthly' | 'yearly'>('monthly')
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const [loggedIn, setLoggedIn] = useState(false)

  useEffect(() => {
    apiFetch<Plan[] | { data?: Plan[] }>('/subscription/plans', { auth: false })
      .then((d) => setPlans((Array.isArray(d) ? d : d?.data || []).sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))))
      .catch(() => setPlans([]))
    const tok = getToken()
    setLoggedIn(!!tok)
    if (tok) apiFetch<My>('/subscription/my').then(setMy).catch(() => {})
  }, [])

  const price = (p: Plan) => Number((cycle === 'yearly' ? p.price_yearly : p.price_monthly) || 0)
  const isContact = (p: Plan) => (p.tier === 'business' || p.tier === 'enterprise') && !(price(p) > 0)
  const isFree = (p: Plan) => p.tier === 'free'
  const current = my && !my.is_free ? my.plan?.id : undefined

  const choose = async (p: Plan) => {
    setErr('')
    if (isContact(p)) { router.push('/contact'); return }
    if (!loggedIn) { router.push(`/login?next=${encodeURIComponent('/saas')}`); return }
    setBusy(p.id)
    try {
      const r = await apiFetch<{ pay_url?: string; activated?: boolean; message?: string }>('/subscription/subscribe', {
        method: 'POST', body: JSON.stringify({ plan_id: p.id, billing_cycle: cycle }),
      })
      if (r?.pay_url) { router.push(r.pay_url); return }
      if (r?.activated) { setMy(await apiFetch<My>('/subscription/my').catch(() => null)); return }
      setErr(r?.message || 'Алдаа гарлаа. 7200-0444 утсаар холбогдоно уу.')
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Алдаа гарлаа. 7200-0444 утсаар холбогдоно уу.')
    } finally { setBusy('') }
  }

  const hasYearly = plans.some((p) => Number(p.price_yearly || 0) > 0)

  return (
    <div className="bg-white">
      <div className="mx-auto max-w-[1180px] px-4 pb-20 pt-10 sm:px-6">
        <div className="mx-auto max-w-[680px] text-center">
          <p className="text-[13px] font-semibold uppercase tracking-wide text-[#D9531F]">BizPrint бизнес багц</p>
          <h1 className="mt-2 text-[30px] font-bold tracking-tight text-gray-900 sm:text-[38px]">Дижитал нэрийн хуудас, цахим урилга, QR</h1>
          <p className="mt-3 text-[16px] leading-relaxed text-gray-600">Хэвлэлийн захиалга, дизайн editor, үнэ тооцоолох нь үнэгүй. Багц нь онлайн үйлчилгээнд — QPay, картаар төлөөд шууд идэвхжүүлнэ.</p>
        </div>

        {my && !my.is_free && my.plan && (
          <div className="mx-auto mt-6 flex max-w-[680px] flex-wrap items-center justify-between gap-3 rounded-2xl border border-green-200 bg-green-50 px-5 py-4 text-[15px] text-green-900">
            <span>Таны багц: <b>{my.plan.name}</b>{typeof my.days_left === 'number' ? ` · ${my.days_left} хоног үлдсэн` : ''}</span>
            <Link href="/dashboard/customer/digital-card" className="font-medium underline">Дижитал карт руу</Link>
          </div>
        )}

        {hasYearly && (
          <div className="mx-auto mt-8 flex w-fit rounded-full bg-gray-100 p-1">
            {(['monthly', 'yearly'] as const).map((c) => (
              <button key={c} type="button" onClick={() => setCycle(c)}
                className={`rounded-full px-5 py-2 text-[14px] font-medium transition-colors ${cycle === c ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'}`}>
                {c === 'monthly' ? 'Сараар' : 'Жилээр'}
              </button>
            ))}
          </div>
        )}

        {err && <p className="mx-auto mt-6 max-w-[680px] rounded-xl bg-red-50 px-4 py-3 text-center text-[14px] text-red-700">{err}</p>}

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {plans.length === 0 && <p className="col-span-full py-10 text-center text-gray-500">Багцын мэдээллийг ачааллаж байна…</p>}
          {plans.map((p) => {
            const pr = price(p)
            const mine = current === p.id
            return (
              <div key={p.id} className={`relative flex flex-col rounded-2xl border p-6 ${p.is_popular ? 'border-[#D9531F] shadow-[0_12px_32px_rgba(217,83,31,0.12)]' : 'border-gray-200'}`}>
                {p.is_popular && <span className="absolute -top-3 left-6 rounded-full bg-[#D9531F] px-3 py-1 text-[12px] font-semibold text-white">Түгээмэл</span>}
                <h2 className="text-[18px] font-semibold text-gray-900">{p.name}</h2>
                {p.description && <p className="mt-1 min-h-[40px] text-[14px] text-gray-500">{p.description}</p>}
                <p className="mt-4 text-[28px] font-bold text-gray-900">
                  {isContact(p) ? 'Тохиролцоогоор' : pr > 0 ? fmt(pr) : '0₮'}
                  {pr > 0 && <span className="text-[14px] font-normal text-gray-500"> / {cycle === 'yearly' ? 'жил' : 'сар'}</span>}
                </p>
                <ul className="mt-5 flex-1 space-y-2.5">
                  {features(p).map((f) => (
                    <li key={f.name} className={`flex items-start gap-2 text-[14.5px] ${f.included ? 'text-gray-800' : 'text-gray-400'}`}>
                      {f.included ? <Check size={16} className="mt-0.5 shrink-0 text-green-600" /> : <Minus size={16} className="mt-0.5 shrink-0" />}
                      {f.name}
                    </li>
                  ))}
                </ul>
                {isFree(p) ? (
                  <Link href="/shop" className="mt-6 inline-flex h-11 items-center justify-center rounded-full border border-gray-300 text-[15px] font-medium text-gray-800 hover:border-gray-900">Захиалга өгөх</Link>
                ) : (
                  <button type="button" disabled={!!busy || mine} onClick={() => void choose(p)}
                    className={`mt-6 h-11 rounded-full text-[15px] font-medium transition-colors disabled:opacity-60 ${p.is_popular ? 'bg-[#D9531F] text-white hover:bg-[#B8431A]' : 'border border-gray-900 text-gray-900 hover:bg-gray-900 hover:text-white'}`}>
                    {mine ? 'Идэвхтэй багц' : busy === p.id ? 'Түр хүлээнэ үү…' : isContact(p) ? 'Холбогдох' : `${p.name} авах`}
                  </button>
                )}
              </div>
            )
          })}
        </div>
        <p className="mt-4 text-center text-[13px] text-gray-500">Үнэ НӨАТ орсон. Төлбөр QPay, банкны картаар (Bonum).</p>

        <div className="mx-auto mt-14 max-w-[760px]">
          <h2 className="text-[22px] font-semibold text-gray-900">Түгээмэл асуулт</h2>
          <div className="mt-4 divide-y divide-gray-200 border-y border-gray-200">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group py-4">
                <summary className="cursor-pointer list-none text-[15.5px] font-medium text-gray-900">{q}</summary>
                <p className="mt-2 text-[14.5px] leading-relaxed text-gray-600">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
