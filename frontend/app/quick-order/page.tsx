'use client'
/**
 * Хурдан захиалга — бүтээгдэхүүнээ сонгоод файлаа (эсвэл зүгээр утсаа) үлдээхэд менежер 30 минутад үнийн санал өгнө.
 * Үнэ албан каталогоос (lib/quick-order). Файлгүй бол бэлэн загвараас хийх холбоос харуулна.
 * Илгээлт бүтэлгүйтвэл амжилттай гэж хэлэхгүй — дахин оролдох, залгах сонголт өгнө.
 */
import { useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { API_URL } from '@/lib/api'
import { fbPixel } from '@/components/FacebookPixel'
import { quickTypes } from '@/lib/quick-order'
import { brand } from '@/components/site/content'
import { BLUE } from '@/components/site/blue'

type Step = 1 | 2 | 3 | 4
const MAX_MB = 50

export default function QuickOrderPage() {
  const router = useRouter()
  const fileRef = useRef<HTMLInputElement>(null)
  const types = useMemo(() => quickTypes(), [])
  const [step, setStep] = useState<Step>(1)
  const [selected, setSelected] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [fileErr, setFileErr] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const sel = types.find((t) => t.slug === selected)
  const phoneOk = phone.replace(/\D/g, '').length >= 8

  const pickFile = (f?: File | null) => {
    if (!f) return
    if (f.size > MAX_MB * 1024 * 1024) {
      setFileErr(`Файл ${MAX_MB}MB-аас их байна. Том файлыг Messenger, и-мэйлээр эсвэл утсаар тохиролцоно.`)
      return
    }
    setFileErr('')
    setFile(f)
  }

  const submit = async () => {
    if (!phoneOk || !sel) return
    setSubmitting(true)
    setError('')
    try {
      const fd = new FormData()
      fd.append('product_name', sel.name)
      fd.append('category', sel.slug)
      fd.append('customer_phone', phone.trim())
      if (name.trim()) fd.append('customer_name', name.trim())
      fd.append('preferred_contact', 'phone')
      fd.append('message', ['Хурдан захиалга', note.trim()].filter(Boolean).join(' — '))
      if (file) fd.append('files', file)
      const res = await fetch(`${API_URL}/api/inquiries`, { method: 'POST', body: fd })
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { message?: string | string[] } | null
        const msg = Array.isArray(body?.message) ? body!.message.join(', ') : body?.message
        throw new Error(msg || `Сервер хариу өгсөнгүй (${res.status})`)
      }
      fbPixel.lead({ contentName: `Quick Order — ${sel.name}` })
      setStep(4)
    } catch (e) {
      setError(e instanceof Error && e.message !== 'Failed to fetch' ? e.message : 'Интернэт холболт тасарсан байна')
    } finally {
      setSubmitting(false)
    }
  }

  const btn = 'flex h-12 flex-1 items-center justify-center rounded-full text-[15px] font-semibold transition disabled:opacity-50'
  const ghost = `${btn} border border-gray-200 bg-white text-gray-700 hover:bg-gray-50`
  const solid = `${btn} text-white`

  return (
    <main className="mx-auto w-full max-w-[560px] px-4 pb-20 pt-10">
      <div className="text-center">
        <h1 className="text-[30px] font-semibold text-gray-900">Хурдан захиалга</h1>
        <p className="mt-1 text-[15px] text-gray-500">Бүтээгдэхүүнээ сонгоод файлаа илгээ — 30 минутад үнийн санал өгнө</p>
        {step < 4 && (
          <div className="mt-4 flex items-center justify-center gap-1.5" aria-label={`${step}/3 алхам`}>
            {[1, 2, 3].map((s) => (
              <span key={s} className="h-2 rounded-full transition-all" style={{ width: step === s ? 28 : 8, background: step >= s ? BLUE : '#E5E7EB' }} />
            ))}
          </div>
        )}
      </div>

      <div className="mt-6 rounded-2xl border border-gray-200 bg-white p-5 shadow-[0_6px_24px_rgba(17,24,39,0.06)] sm:p-6">
        {step === 1 && (
          <>
            <p className="mb-4 text-[16px] font-semibold text-gray-900">Юу хэвлүүлэх вэ?</p>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {types.map((t) => (
                <button key={t.slug} type="button" onClick={() => { setSelected(t.slug); setStep(2) }}
                  className="rounded-xl border-2 p-3.5 text-left transition hover:border-gray-300"
                  style={{ borderColor: selected === t.slug ? BLUE : '#E5E7EB', background: selected === t.slug ? 'rgba(217,83,31,0.05)' : '#fff' }}>
                  <span className="block text-[24px]">{t.emoji}</span>
                  <span className="mt-1 block text-[14.5px] font-semibold leading-tight text-gray-900">{t.name}</span>
                  <span className="mt-1 block text-[12.5px]" style={{ color: BLUE }}>{t.from}</span>
                </button>
              ))}
            </div>
            <p className="mt-4 text-[13px] text-gray-500">Үнэ НӨАТ-тэй, тоо ширхэг, хэмжээнээс хамаарч өөрчлөгдөнө. Яг үнийг <Link href="/shop" className="underline">дэлгүүр</Link>-ээс өөрөө бодож болно.</p>
          </>
        )}

        {step === 2 && sel && (
          <>
            <p className="text-[16px] font-semibold text-gray-900">{sel.emoji} {sel.name} — эх файлаа оруулна уу</p>
            <p className="mb-4 mt-1 text-[13px] text-gray-500">PDF, AI, CDR, PSD, JPG, PNG — {MAX_MB}MB хүртэл</p>
            <button type="button" onClick={() => fileRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); pickFile(e.dataTransfer.files[0]) }}
              className="block w-full rounded-2xl border-2 border-dashed border-gray-200 px-5 py-8 text-center transition hover:border-gray-300">
              {file ? (
                <>
                  <span className="block text-[28px]">📎</span>
                  <span className="mt-1 block truncate text-[14px] font-semibold text-gray-900">{file.name}</span>
                  <span className="block text-[12px] text-gray-500">{(file.size / 1024 / 1024).toFixed(1)}MB · солих бол дахин дарна</span>
                </>
              ) : (
                <>
                  <span className="block text-[30px]">📁</span>
                  <span className="mt-1 block text-[14px] text-gray-500">Файлаа чирж тавих эсвэл дарж сонгох</span>
                </>
              )}
            </button>
            <input ref={fileRef} type="file" className="hidden" accept=".pdf,.ai,.cdr,.eps,.psd,.jpg,.jpeg,.png,.webp,.tif,.tiff,.zip" onChange={(e) => pickFile(e.target.files?.[0])} />
            {fileErr && <p className="mt-2 text-[13px] text-red-600">{fileErr}</p>}

            {!file && sel.template && (
              <div className="mt-4 rounded-xl bg-gray-50 p-4 text-[14px] text-gray-700">
                Файл байхгүй юу? <button type="button" onClick={() => router.push(sel.template!)} className="font-semibold underline" style={{ color: BLUE }}>Бэлэн загвараас өөрөө хийх →</button>
                <span className="mt-1 block text-[13px] text-gray-500">Эсвэл файлгүй үргэлжлүүлбэл манай дизайнер тантай холбогдож тохиролцоно.</span>
              </div>
            )}

            <div className="mt-5 flex gap-2.5">
              <button type="button" onClick={() => setStep(1)} className={ghost}>← Буцах</button>
              <button type="button" onClick={() => { fbPixel.initiateCheckout({ value: 0, productName: sel.name }); setStep(3) }} className={solid} style={{ background: BLUE }}>
                {file ? 'Дараах →' : 'Файлгүй үргэлжлэх →'}
              </button>
            </div>
          </>
        )}

        {step === 3 && sel && (
          <>
            <p className="mb-4 text-[16px] font-semibold text-gray-900">Тантай хэрхэн холбогдох вэ?</p>
            <label className="block text-[13px] text-gray-600">Утасны дугаар *
              <span className="mt-1 flex overflow-hidden rounded-xl border border-gray-200 focus-within:border-gray-400">
                <span className="border-r border-gray-200 bg-gray-50 px-3.5 py-3 text-[14px] text-gray-500">+976</span>
                <input type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="9900 0000" autoFocus className="min-w-0 flex-1 px-3.5 py-3 text-[15px] outline-none" />
              </span>
            </label>
            <label className="mt-3 block text-[13px] text-gray-600">Нэр, байгууллага (заавал биш)
              <input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 px-3.5 py-3 text-[15px] outline-none focus:border-gray-400" />
            </label>
            <label className="mt-3 block text-[13px] text-gray-600">Тоо ширхэг, хэмжээ, хугацаа (заавал биш)
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="ж: 500ш, A5, хоёр тал, баасан гаригт хэрэгтэй" className="mt-1 w-full resize-none rounded-xl border border-gray-200 px-3.5 py-2.5 text-[15px] outline-none focus:border-gray-400" />
            </label>

            <dl className="mt-4 space-y-1.5 rounded-xl bg-gray-50 p-4 text-[13.5px] text-gray-600">
              <div className="flex justify-between gap-3"><dt>Бүтээгдэхүүн</dt><dd className="font-semibold text-gray-900">{sel.name}</dd></div>
              <div className="flex justify-between gap-3"><dt>Файл</dt><dd className="truncate font-semibold text-gray-900">{file ? file.name : 'Байхгүй — дизайнер холбогдоно'}</dd></div>
              <div className="flex justify-between gap-3"><dt>Хариу</dt><dd className="font-semibold" style={{ color: BLUE }}>Ажлын цагаар 30 минутад</dd></div>
            </dl>

            {error && (
              <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-[14px] text-red-700">
                <p className="font-semibold">Илгээж чадсангүй: {error}</p>
                <p className="mt-1">Дахин оролдоно уу, эсвэл шууд залгаарай: <a href={brand.phoneHref} className="font-semibold underline">{brand.phone}</a></p>
              </div>
            )}

            <div className="mt-5 flex gap-2.5">
              <button type="button" onClick={() => setStep(2)} className={ghost}>← Буцах</button>
              <button type="button" onClick={submit} disabled={!phoneOk || submitting} className={solid} style={{ background: '#111827' }}>
                {submitting ? 'Илгээж байна…' : error ? 'Дахин илгээх' : 'Илгээх ✓'}
              </button>
            </div>
          </>
        )}

        {step === 4 && sel && (
          <div className="py-4 text-center">
            <div className="text-[44px]">✅</div>
            <h2 className="mt-2 text-[20px] font-semibold text-gray-900">Хүсэлт хүлээн авлаа</h2>
            <p className="mt-1 text-[14.5px] text-gray-500">{sel.name} — менежер ажлын цагаар 30 минутад {phone} дугаарт залгаж үнийн санал өгнө.</p>
            {process.env.NEXT_PUBLIC_FB_PAGE_ID && (
              <a href={`https://m.me/${process.env.NEXT_PUBLIC_FB_PAGE_ID}`} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#0084FF] px-4 py-2 text-[14px] font-semibold text-white">💬 Messenger-ээр холбогдох</a>
            )}
            <div className="mt-6 flex gap-2.5">
              <Link href="/design" className={ghost}>Загвар бүтээх</Link>
              <Link href="/" className={solid} style={{ background: BLUE }}>Нүүр хуудас</Link>
            </div>
          </div>
        )}
      </div>

      <p className="mt-4 text-center text-[13px] text-gray-500">Яаралтай бол шууд залгаарай: <a href={brand.phoneHref} className="font-medium text-gray-700 underline">{brand.phone}</a></p>
    </main>
  )
}
