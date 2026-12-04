'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { apiFetch, getToken } from '@/lib/api'
import { fbPixel } from '@/components/FacebookPixel'

/**
 * Байгууллагын данс нээх өргөдөл. Өргөдөл гаргагч байгууллагын эзэн болж бүртгэгдэнэ —
 * админ зээлийн хязгаар, нөхцөл, хөнгөлөлтийг тохируулж идэвхжүүлнэ.
 */

const BENEFITS = [
  { title: 'Урьдчилж төлөхгүй', desc: 'Сарын эцэст нэг нэхэмжлэх — 15, 30, 60 хоногийн нөхцөл', icon: 'M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z' },
  { title: 'Олон ажилтан, нэг данс', desc: 'Ажилтан бүр өөрөө захиална, та бүгдийг нэг дор харна', icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z' },
  { title: 'Төсөв, батлалт', desc: 'Ажилтны сарын төсөв, менежерийн батлалт тохируулна', icon: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z' },
  { title: 'Тусгай хөнгөлөлт', desc: 'Захиалгын хэмжээнээс хамаарч гэрээгээр', icon: 'M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z' },
  { title: 'И-баримт байгууллагаар', desc: 'Захиалга бүрийн баримт регистрээр автоматаар', icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z' },
  { title: 'Явцыг хянах', desc: 'Захиалга бүр аль шатанд байгааг онлайнаар', icon: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z' },
]
const TIERS = [
  { label: 'Жижиг', spend: '500 мянга₮/сар', disc: '5%' },
  { label: 'Дунд', spend: '1 сая₮/сар', disc: '10%' },
  { label: 'Том', spend: '3 сая₮/сар', disc: '15%' },
  { label: 'Корпорэйт', spend: '5 сая₮+/сар', disc: '25% хүртэл' },
]
const INDUSTRIES = ['Хэвлэл мэдээлэл', 'Ресторан, хоол', 'Жижиглэнгийн дэлгүүр', 'Үйлдвэрлэл', 'Барилга', 'Зочид буудал', 'Эрүүл мэнд', 'Боловсрол', 'Санхүү, банк', 'Технологи', 'Төрийн байгууллага', 'Бусад']
const inp = 'w-full rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3.5 py-2.5 text-sm text-[var(--text)] outline-none focus:border-[#D9531F]'
const lbl = 'mb-1 block text-xs font-medium text-[var(--text3)]'

export default function B2BPage() {
  const [step, setStep] = useState<'info' | 'form' | 'success'>('info')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [loggedIn, setLoggedIn] = useState(false)
  const [form, setForm] = useState({ name: '', registrationNo: '', phone: '', email: '', address: '', industry: '', contactName: '', contactPosition: '' })
  const set = (k: keyof typeof form, v: string) => setForm((p) => ({ ...p, [k]: v }))

  useEffect(() => { setLoggedIn(!!getToken()) }, [])

  const start = () => {
    if (!getToken()) { window.location.href = `/login?next=${encodeURIComponent('/b2b')}`; return }
    setStep('form')
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true); setError('')
    try {
      await apiFetch('/b2b/apply', { method: 'POST', body: form })
      fbPixel.lead({ contentName: 'B2B Application' })
      setStep('success')
    } catch (err: any) {
      setError(err?.message || 'Илгээж чадсангүй')
    } finally {
      setSubmitting(false)
    }
  }

  if (step === 'success') return (
    <div className="mx-auto max-w-md px-5 py-16 text-center">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50">
        <svg className="h-8 w-8 text-emerald-600" fill="none" stroke="currentColor" strokeWidth="2.6" viewBox="0 0 24 24"><path d="M5 13l4 4L19 7" /></svg>
      </div>
      <h2 className="mt-5 text-2xl font-bold text-[var(--text)]">Өргөдөл хүлээн авлаа</h2>
      <p className="mt-2 text-sm text-[var(--text2)]">Манай ажилтан 1–2 ажлын өдөрт холбогдож нөхцөлийг тохирно. Идэвхжсэний дараа ажилтнуудаа нэмж, дансаар захиалж эхэлнэ.</p>
      <Link href="/dashboard/customer/b2b" className="mt-6 inline-flex rounded-full bg-[#D9531F] px-6 py-3 text-sm font-semibold text-white hover:bg-[#B8431A]">Байгууллагын данс руу</Link>
    </div>
  )

  return (
    <div className="mx-auto max-w-5xl px-5 py-10 sm:py-14">
      {step === 'info' && (
        <>
          <div className="text-center">
            <span className="inline-block rounded-full bg-[#FFF2EC] px-3 py-1 text-xs font-semibold text-[#D9531F]">Байгууллагад</span>
            <h1 className="mx-auto mt-3 max-w-2xl text-3xl font-bold leading-tight text-[var(--text)] sm:text-4xl">Хэвлэлийн бүх захиалгаа нэг данснаас, сарын эцэст нэг нэхэмжлэхээр</h1>
            <p className="mx-auto mt-3 max-w-xl text-[15px] text-[var(--text2)]">Нэрийн хуудас, баннер, туг, стикер, каталог — ажилтнууд тань өөрсдөө захиална, та төсөв, батлалтаа удирдана.</p>
            <button onClick={start} className="mt-6 inline-flex rounded-full bg-[#D9531F] px-7 py-3.5 text-[15px] font-semibold text-white hover:bg-[#B8431A]">Байгууллагын данс нээх</button>
            <p className="mt-2 text-xs text-[var(--text3)]">{loggedIn ? 'Хариуг 1–2 ажлын өдөрт' : 'Эхлээд нэвтэрнэ — та байгууллагын эзэн болж бүртгэгдэнэ'}</p>
          </div>

          <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {BENEFITS.map((b) => (
              <div key={b.title} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF2EC] text-[#D9531F]">
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d={b.icon} /></svg>
                </span>
                <h3 className="mt-3 text-[15px] font-semibold text-[var(--text)]">{b.title}</h3>
                <p className="mt-1 text-sm text-[var(--text3)]">{b.desc}</p>
              </div>
            ))}
          </div>

          <div className="mt-8 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
            <h2 className="text-center text-base font-bold text-[var(--text)]">Жишиг хөнгөлөлт</h2>
            <p className="mt-1 text-center text-xs text-[var(--text3)]">Эцсийн хувийг сарын захиалгын хэмжээгээр гэрээнд тохирно</p>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {TIERS.map((t) => (
                <div key={t.label} className="rounded-xl bg-[var(--surface2)] p-4 text-center">
                  <div className="text-2xl font-bold text-[#D9531F]">{t.disc}</div>
                  <div className="mt-1 text-sm font-semibold text-[var(--text)]">{t.label}</div>
                  <div className="mt-0.5 text-xs text-[var(--text3)]">{t.spend}</div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {step === 'form' && (
        <div className="mx-auto max-w-xl">
          <button onClick={() => setStep('info')} className="mb-5 text-sm text-[var(--text3)] hover:text-[var(--text)]">← Буцах</button>
          <h2 className="text-2xl font-bold text-[var(--text)]">Байгууллагын данс нээх</h2>
          <p className="mt-1 text-sm text-[var(--text3)]">Та байгууллагын эзэн болж бүртгэгдэнэ. Дараа нь ажилтнуудаа нэмнэ.</p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            <fieldset className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <legend className="px-1 text-sm font-semibold text-[var(--text)]">Байгууллага</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2"><label className={lbl} htmlFor="b-name">Нэр *</label><input id="b-name" required value={form.name} onChange={(e) => set('name', e.target.value)} className={inp} /></div>
                <div><label className={lbl} htmlFor="b-reg">Регистрийн дугаар *</label><input id="b-reg" required inputMode="numeric" pattern="\d{7}" title="7 оронтой" value={form.registrationNo} onChange={(e) => set('registrationNo', e.target.value.replace(/\D/g, '').slice(0, 7))} placeholder="1234567" className={inp} /></div>
                <div><label className={lbl} htmlFor="b-ind">Салбар</label>
                  <select id="b-ind" value={form.industry} onChange={(e) => set('industry', e.target.value)} className={inp}>
                    <option value="">Сонгоно уу</option>{INDUSTRIES.map((i) => <option key={i}>{i}</option>)}
                  </select>
                </div>
                <div className="sm:col-span-2"><label className={lbl} htmlFor="b-addr">Хаяг</label><input id="b-addr" value={form.address} onChange={(e) => set('address', e.target.value)} className={inp} /></div>
              </div>
            </fieldset>
            <fieldset className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <legend className="px-1 text-sm font-semibold text-[var(--text)]">Холбоо барих</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <div><label className={lbl} htmlFor="b-cn">Нэр *</label><input id="b-cn" required value={form.contactName} onChange={(e) => set('contactName', e.target.value)} className={inp} /></div>
                <div><label className={lbl} htmlFor="b-pos">Албан тушаал</label><input id="b-pos" value={form.contactPosition} onChange={(e) => set('contactPosition', e.target.value)} className={inp} /></div>
                <div><label className={lbl} htmlFor="b-ph">Утас *</label><input id="b-ph" required type="tel" value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="9900 0000" className={inp} /></div>
                <div><label className={lbl} htmlFor="b-em">Имэйл *</label><input id="b-em" required type="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="name@company.mn" className={inp} /></div>
              </div>
            </fieldset>
            {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            <button type="submit" disabled={submitting} className="w-full rounded-full bg-[#D9531F] py-3.5 text-sm font-semibold text-white hover:bg-[#B8431A] disabled:opacity-50">
              {submitting ? 'Илгээж байна…' : 'Өргөдөл илгээх'}
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
