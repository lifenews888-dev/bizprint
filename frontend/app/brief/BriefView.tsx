'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { Check, ChevronLeft, ImagePlus, Plus, Trash2, X } from 'lucide-react'
import { input } from '@/components/site/ItemBuilder'
import { apiFetch, getToken } from '@/lib/api'
import { brand } from '@/components/site/content'
import { STYLE_CARDS } from './styles'
import { StylePoster } from './posters'
import {
  DONT_KNOW, FIELDS, LOOKS, PRODUCTS, QTY, WHEN, emptyPerson, isQuote, productById, productFromParam,
  type Opt, type Person, type Question,
} from './flow'

const MESSENGER = 'https://m.me/bizprintpro'
const MAX_FILES = 6
const MAX_MB = 10

type Done = { code: string; scope: 'free' | 'quote'; files_failed: number }
type Biz = { company: string; field: string; about: string; phones: string; address: string; web: string; email: string; slogan: string }

/* ───────────── Жижиг UI ───────────── */
function Big({ on, onClick, emoji, label, hint }: { on: boolean; onClick: () => void; emoji?: string; label: string; hint?: string }) {
  return (
    <button type="button" onClick={onClick}
      className={`flex min-h-[64px] w-full items-center gap-3 rounded-[18px] border-2 px-4 py-3 text-left transition ${on ? 'border-[#D9531F] bg-[#FFF2EC]' : 'border-gray-200 bg-white hover:border-gray-400'}`}>
      {emoji && <span className="text-[26px] leading-none">{emoji}</span>}
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] font-medium text-gray-900">{label}</span>
        {hint && <span className="block text-[13px] text-gray-500">{hint}</span>}
      </span>
      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${on ? 'border-[#D9531F] bg-[#D9531F] text-white' : 'border-gray-300'}`}>{on && <Check className="h-4 w-4" />}</span>
    </button>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[16px] font-medium text-gray-900">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[13px] text-gray-500">{hint}</span>}
    </label>
  )
}

function DontKnow({ on, onClick, text = 'Мэдэхгүй — та нар шийдээрэй' }: { on: boolean; onClick: () => void; text?: string }) {
  return (
    <button type="button" onClick={onClick}
      className={`mt-3 w-full rounded-[18px] border-2 border-dashed px-4 py-3 text-[15px] ${on ? 'border-[#D9531F] bg-[#FFF2EC] text-[#D9531F]' : 'border-gray-200 text-gray-600 hover:border-gray-400'}`}>
      🤷 {text}
    </button>
  )
}

function Files({ files, setFiles, label, hint, onError }: { files: File[]; setFiles: (f: File[]) => void; label: string; hint: string; onError: (e: string) => void }) {
  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files])
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews])
  const pick = (list: FileList | null) => {
    if (!list) return
    const ok = Array.from(list).filter((f) => f.type.startsWith('image/') && f.size <= MAX_MB * 1024 * 1024)
    onError(ok.length < list.length ? `Зөвхөн ${MAX_MB}MB хүртэлх зураг (утсаар авсан зураг болно).` : '')
    setFiles([...files, ...ok].slice(0, MAX_FILES))
  }
  return (
    <div>
      <span className="mb-1.5 block text-[16px] font-medium text-gray-900">{label}</span>
      <span className="mb-3 block text-[13px] text-gray-500">{hint}</span>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {previews.map((u, i) => (
          <div key={u} className="relative aspect-square overflow-hidden rounded-[14px] bg-gray-100">
            <img src={u} alt="" className="h-full w-full object-cover" />
            <button type="button" aria-label="Устгах" onClick={() => setFiles(files.filter((_, j) => j !== i))} className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white"><X className="h-3.5 w-3.5" /></button>
          </div>
        ))}
        {files.length < MAX_FILES && (
          <label className="flex aspect-square cursor-pointer flex-col items-center justify-center rounded-[14px] border-2 border-dashed border-gray-300 bg-gray-50 text-center text-[13px] text-gray-600 hover:border-[#D9531F]">
            <ImagePlus className="mb-1 h-6 w-6" />Зураг нэмэх
            <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => { pick(e.target.files); e.target.value = '' }} />
          </label>
        )}
      </div>
    </div>
  )
}

const optLabel = (opts: Opt[] | undefined, v: unknown) =>
  v === DONT_KNOW ? 'Мэдэхгүй' : (Array.isArray(v) ? v : [v]).map((x) => opts?.find((o) => o.v === x)?.label || String(x)).join(', ')

/* ───────────── Үндсэн хуудас ───────────── */
export default function BriefView() {
  const sp = useSearchParams()
  const [productId, setProductId] = useState(() => productFromParam(sp.get('product')))
  const [answers, setAnswers] = useState<Record<string, any>>({})
  const [people, setPeople] = useState<Person[]>([emptyPerson()])
  const [biz, setBiz] = useState<Biz>({ company: sp.get('company') || '', field: '', about: '', phones: '', address: '', web: '', email: '', slogan: '' })
  const [hasLogo, setHasLogo] = useState<'' | 'yes' | 'no'>('')
  const [logo, setLogo] = useState<File[]>([])
  const [photos, setPhotos] = useState<File[]>([])
  const [refs, setRefs] = useState<File[]>([])
  const [look, setLook] = useState<string[]>([])
  const [qty, setQty] = useState('')
  const [when, setWhen] = useState('')
  const [contact, setContact] = useState({ name: sp.get('name') || '', phone: sp.get('phone') || '', email: '', notes: '' })
  const [step, setStep] = useState(0)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState<Done | null>(null)

  const product = productById(productId)
  const steps = useMemo(() => ['product', ...(product?.questions.map((q) => `q:${q.key}`) || []), 'have', 'biz', 'bizcontact', 'look', 'qty', 'contact'], [product])
  const cur = steps[Math.min(step, steps.length - 1)]
  const question: Question | undefined = cur.startsWith('q:') ? product?.questions.find((q) => `q:${q.key}` === cur) : undefined
  const quote = productId ? isQuote(productId, answers) : false
  const setA = (k: string, v: any) => setAnswers((o) => ({ ...o, [k]: v }))
  const toggleA = (k: string, v: string) => setAnswers((o) => {
    const arr: string[] = Array.isArray(o[k]) ? o[k] : []
    return { ...o, [k]: arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v] }
  })
  const setB = (k: keyof Biz, v: string) => setBiz((o) => ({ ...o, [k]: v }))

  const validate = (): string => {
    if (cur === 'product' && !productId) return 'Юу хийлгэхээ нэгийг сонгоно уу.'
    if (question?.kind === 'choice' && !answers[question.key]) return 'Нэгийг сонгоно уу. Мэдэхгүй бол «Мэдэхгүй» товчийг дараарай.'
    if (question?.kind === 'multi' && !(answers[question.key]?.length)) return 'Дор хаяж нэгийг сонгоно уу.'
    if (cur === 'have' && productId !== 'logo' && !hasLogo) return 'Лого байгаа эсэхийг сонгоно уу.'
    if (cur === 'contact') {
      if (!contact.name.trim()) return 'Нэрээ бичнэ үү.'
      if (contact.phone.replace(/\D/g, '').length < 8) return 'Утасны дугаараа бичнэ үү (8 орон). Бид энэ дугаараар холбогдоно.'
    }
    return ''
  }
  const go = (d: number) => {
    if (d > 0) { const e = validate(); if (e) return setError(e) }
    setError('')
    setStep((s) => Math.max(0, Math.min(steps.length - 1, s + d)))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  /** Дизайнерт уншихад хялбар текст. */
  const composeText = () => {
    const lines: string[] = []
    const ppl = people.filter((p) => p.name.trim() || p.phone.trim())
    if (productId === 'card' && ppl.length) ppl.forEach((p, i) => lines.push(`${i + 1}. ${[p.name, p.title, p.phone, p.email].filter(Boolean).join(' · ')}`))
    product?.questions.forEach((q) => {
      const v = answers[q.key]
      if (q.kind === 'people' || v == null || v === '' || (Array.isArray(v) && !v.length)) return
      lines.push(`${q.q} → ${q.options ? optLabel(q.options, v) : v}`)
    })
    const b = [biz.company, biz.slogan && `«${biz.slogan}»`, biz.phones && `Утас: ${biz.phones}`, biz.address && `Хаяг: ${biz.address}`, biz.web && `Вэб/сошиал: ${biz.web}`, biz.email && `Имэйл: ${biz.email}`].filter(Boolean)
    if (b.length) lines.push('', 'Дизайн дээр гарах мэдээлэл:', ...b)
    return lines.join('\n')
  }

  const submit = async () => {
    const e = validate()
    if (e) return setError(e)
    setSending(true); setError('')
    try {
      const fd = new FormData()
      const field = FIELDS.find((x) => x.v === biz.field)?.label
      const audience = [field, biz.about].filter(Boolean).join(' — ')
      const n = Number(qty)
      const fields: Record<string, string> = {
        name: contact.name, phone: contact.phone, email: contact.email || biz.email, company: biz.company,
        product: product?.name || productId, audience, text_content: composeText(), notes: contact.notes,
        quantity: Number.isFinite(n) && n > 0 ? String(n) : '',
      }
      Object.entries(fields).forEach(([k, v]) => v && v.trim() && fd.append(k, v.trim()))
      fd.append('liked_styles', JSON.stringify(look.filter((x) => x !== DONT_KNOW)))
      fd.append('details', JSON.stringify({
        product_id: productId,
        answers: { ...answers, ...(productId === 'card' ? { people: people.filter((p) => p.name.trim() || p.phone.trim()) } : {}) },
        business: { ...biz, field: field || '' },
        have_logo: productId === 'logo' ? '' : hasLogo,
        look: look.includes(DONT_KNOW) ? 'Дизайнер шийднэ' : look.map((id) => STYLE_CARDS.find((s) => s.id === id)?.name || id).join(', '),
        qty: qty === DONT_KNOW ? 'Мэдэхгүй' : qty,
        when: WHEN.find((w) => w.v === when)?.label || '',
      }))
      if (hasLogo === 'yes' && logo[0]) fd.append('logo', logo[0])
      refs.forEach((r) => fd.append('refs', r))
      photos.forEach((p) => fd.append('photos', p))
      const res = await apiFetch<Done>('/design-briefs', { method: 'POST', body: fd, auth: !!getToken() })
      setDone(res)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      setError((err as Error)?.message || 'Илгээж чадсангүй. Дахин оролдоно уу.')
    } finally {
      setSending(false)
    }
  }

  /* ───── Амжилттай ───── */
  if (done) {
    return (
      <div className="bg-white">
        <section className="mx-auto max-w-[620px] px-5 py-16 text-center sm:py-24">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-[#D9531F] text-white"><Check className="h-8 w-8" /></div>
          <p className="text-[13px] font-medium uppercase tracking-[0.12em] text-gray-500">Захиалгын дугаар · {done.code}</p>
          <h1 className="mt-3 text-[30px] font-semibold leading-tight text-gray-900">Хүлээн авлаа, баярлалаа!</h1>
          <p className="mx-auto mt-4 max-w-md text-[17px] leading-[1.6] text-gray-600">
            Манай дизайнер ажлын 24 цагийн дотор <b>{contact.phone}</b> дугаарт залгаж, эхний хувилбарыг танд харуулна.
          </p>
          <p className={`mx-auto mt-4 max-w-md rounded-[14px] px-4 py-3 text-[15px] ${done.scope === 'quote' ? 'bg-amber-50 text-amber-900' : 'bg-green-50 text-green-800'}`}>
            {done.scope === 'quote' ? 'Энэ ажил олон цаг шаардах тул эх бэлтгэлийн үнийг тантай урьдчилан тохиролцоно.' : 'Эх бэлтгэл үнэгүй. Та зөвхөн хэвлэлийн төлбөрөө төлнө.'}
          </p>
          {done.files_failed > 0 && <p className="mx-auto mt-3 max-w-md rounded-[14px] bg-red-50 px-4 py-3 text-[14px] text-red-700">{done.files_failed} зураг хуулагдсангүй. Messenger-ээр явуулаарай.</p>}
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a href={MESSENGER} target="_blank" rel="noreferrer" className="rounded-full bg-gray-900 px-6 py-3 text-[15px] font-medium text-white">Messenger-ээр бичих</a>
            <a href={brand.phoneHref} className="rounded-full border border-gray-300 px-6 py-3 text-[15px] font-medium text-gray-900">{brand.phone}</a>
            <Link href="/shop" className="rounded-full border border-gray-300 px-6 py-3 text-[15px] font-medium text-gray-900">Дэлгүүр үзэх</Link>
          </div>
        </section>
      </div>
    )
  }

  const H = ({ q, hint }: { q: string; hint?: string }) => (
    <div className="mb-5">
      <h2 className="text-[24px] font-semibold leading-tight text-gray-900 sm:text-[28px]">{q}</h2>
      {hint && <p className="mt-2 text-[15px] leading-[1.55] text-gray-600">{hint}</p>}
    </div>
  )

  return (
    <div className="bg-white">
      <section className="mx-auto max-w-[640px] px-5 pb-32 pt-6 sm:pt-10">
        <p className="text-[13px] font-medium uppercase tracking-[0.12em] text-[#D9531F]">Эх бэлтгэл үнэгүй · 3 минут</p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-100">
          <div className="h-full rounded-full bg-[#D9531F] transition-all" style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
        </div>
        <p className="mt-1.5 text-[13px] text-gray-500">{step + 1} / {steps.length}</p>

        <div className="mt-6">
          {cur === 'product' && (<>
            <H q="Юу хэвлүүлэх вэ?" hint="Нэгийг нь сонгоно уу. Бид эх бэлтгэлийг (хэвлэхэд бэлэн загварыг) нь үнэгүй хийж өгнө." />
            <div className="grid gap-2.5 sm:grid-cols-2">
              {PRODUCTS.map((p) => <Big key={p.id} on={productId === p.id} onClick={() => { setProductId(p.id); setAnswers({}) }} emoji={p.emoji} label={p.name} hint={p.hint} />)}
            </div>
          </>)}

          {question && (<>
            <H q={question.q} hint={question.hint} />
            {question.kind === 'choice' && (<>
              <div className="grid gap-2.5">{question.options!.map((o) => <Big key={o.v} on={answers[question.key] === o.v} onClick={() => setA(question.key, o.v)} {...o} />)}</div>
              <DontKnow on={answers[question.key] === DONT_KNOW} onClick={() => setA(question.key, DONT_KNOW)} />
            </>)}
            {question.kind === 'multi' && (<>
              <p className="-mt-3 mb-3 text-[14px] text-gray-500">Хэд хэдийг сонгож болно.</p>
              <div className="grid gap-2.5 sm:grid-cols-2">{question.options!.map((o) => <Big key={o.v} on={(answers[question.key] || []).includes(o.v)} onClick={() => toggleA(question.key, o.v)} {...o} />)}</div>
            </>)}
            {question.kind === 'text' && <input className={input} placeholder={question.placeholder} value={answers[question.key] || ''} onChange={(e) => setA(question.key, e.target.value)} />}
            {question.kind === 'long' && <textarea className={`${input} min-h-[160px]`} placeholder={question.placeholder} value={answers[question.key] || ''} onChange={(e) => setA(question.key, e.target.value)} />}
            {(question.kind === 'text' || question.kind === 'long') && <p className="mt-2 text-[13px] text-gray-500">Мэдэхгүй бол хоосон орхиод «Үргэлжлүүлэх» дарна уу.</p>}
            {question.kind === 'people' && (
              <div className="space-y-3">
                {people.map((p, i) => (
                  <div key={i} className="rounded-[18px] border border-gray-200 p-4">
                    <div className="mb-2 flex items-center justify-between text-[14px] font-medium text-gray-500">
                      <span>{i + 1}-р хүн</span>
                      {people.length > 1 && <button type="button" aria-label="Устгах" onClick={() => setPeople(people.filter((_, j) => j !== i))} className="text-gray-400 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>}
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {([['name', 'Овог нэр', 'ж: Д. Бат-Эрдэнэ'], ['title', 'Албан тушаал', 'ж: Борлуулалтын менежер'], ['phone', 'Утас', 'ж: 9911-2233'], ['email', 'Имэйл', 'ж: bat@company.mn']] as const).map(([k, l, ph]) => (
                        <label key={k} className="block">
                          <span className="mb-1 block text-[14px] font-medium text-gray-700">{l}</span>
                          <input className={input} placeholder={ph} value={p[k]} inputMode={k === 'phone' ? 'tel' : k === 'email' ? 'email' : undefined}
                            onChange={(e) => setPeople(people.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)))} />
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
                {people.length < 30 && <button type="button" onClick={() => setPeople([...people, emptyPerson()])} className="flex w-full items-center justify-center gap-2 rounded-[18px] border-2 border-dashed border-gray-300 py-3 text-[15px] text-gray-700 hover:border-[#D9531F]"><Plus className="h-4 w-4" />Хүн нэмэх</button>}
                <p className="text-[13px] text-gray-500">Олон хүнийх бол Excel-ээ дараагийн алхамд зургаар, эсвэл Messenger-ээр явуулж болно.</p>
              </div>
            )}
          </>)}

          {cur === 'have' && (<>
            <H q={productId === 'logo' ? 'Одоо байгаа зүйлсээ харуулаарай' : 'Лого тань байгаа юу?'} hint={productId === 'logo' ? undefined : 'Байгаа бол зургийг нь хавсаргаарай. Утсаар авсан зураг ч болно.'} />
            {productId !== 'logo' && (<>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <Big on={hasLogo === 'yes'} onClick={() => setHasLogo('yes')} emoji="✅" label="Тийм, лого бий" />
                <Big on={hasLogo === 'no'} onClick={() => setHasLogo('no')} emoji="🚫" label="Лого байхгүй" hint="Нэрээр нь гоё бичиж өгнө" />
              </div>
              {hasLogo === 'yes' && <div className="mt-4"><Files files={logo} setFiles={(f) => setLogo(f.slice(-1))} label="Логоны зураг" hint="Хамгийн тод зургийг нь оруулаарай. AI, PDF файл байвал Messenger-ээр явуулна уу." onError={setError} /></div>}
            </>)}
            <div className="mt-6 rounded-[18px] bg-gray-50 p-4">
              <Files files={photos} setFiles={setPhotos} label="Хуучин материалын зураг (заавал биш)" hint="Хуучин нэрийн хуудас, самбар, Facebook хуудас, Excel-ийн дэлгэцийн зураг гэх мэт. Бид текстийг нь эндээс авна — та бичих шаардлагагүй." onError={setError} />
            </div>
          </>)}

          {cur === 'biz' && (<>
            <H q="Таны байгууллага" hint="Дизайнер таны бизнесийг ойлгож, тохирох загвар хийхэд хэрэгтэй." />
            <div className="space-y-5">
              <Field label="Байгууллага, дэлгүүрийн нэр" hint="Яг дизайн дээр гарах байдлаар бичнэ."><input className={input} placeholder="ж: Наран ХХК, Наран дэлгүүр" value={biz.company} onChange={(e) => setB('company', e.target.value)} /></Field>
              <div>
                <span className="mb-2 block text-[16px] font-medium text-gray-900">Юу хийдэг вэ?</span>
                <div className="flex flex-wrap gap-2">
                  {FIELDS.map((f) => (
                    <button key={f.v} type="button" onClick={() => setB('field', biz.field === f.v ? '' : f.v)}
                      className={`rounded-full border-2 px-4 py-2 text-[15px] ${biz.field === f.v ? 'border-[#D9531F] bg-[#FFF2EC] text-[#D9531F]' : 'border-gray-200 text-gray-800'}`}>{f.emoji} {f.label}</button>
                  ))}
                </div>
              </div>
              <Field label="Товч тайлбар (заавал биш)"><input className={input} placeholder="ж: Хүүхдийн хувцасны дэлгүүр, 3 салбартай" value={biz.about} onChange={(e) => setB('about', e.target.value)} /></Field>
              <Field label="Уриа үг (байвал)"><input className={input} placeholder="ж: Чанар бол бидний нэр" value={biz.slogan} onChange={(e) => setB('slogan', e.target.value)} /></Field>
            </div>
          </>)}

          {cur === 'bizcontact' && (<>
            <H q="Дизайн дээр гарах холбоо барих мэдээлэл" hint="Хэрэглэгч тань харж холбогдох мэдээлэл. Хэрэггүйг нь хоосон орхино." />
            <div className="space-y-5">
              <Field label="Утас" hint="Хэд хэдэн дугаар бол таслалаар."><input className={input} inputMode="tel" placeholder="ж: 7700-1234, 9911-2233" value={biz.phones} onChange={(e) => setB('phones', e.target.value)} /></Field>
              <Field label="Хаяг" hint="Хүн олж очихоор: дүүрэг, гудамж, байр, тоот, тэмдэг газар."><textarea className={`${input} min-h-[84px]`} placeholder="ж: БЗД, 26-р хороо, Нарны зам, Хүннү моллын 2 давхар 205 тоот" value={biz.address} onChange={(e) => setB('address', e.target.value)} /></Field>
              <Field label="Facebook, Instagram, вэб" hint="QR код хийж өгөх боломжтой."><input className={input} placeholder="ж: facebook.com/narandelguur" value={biz.web} onChange={(e) => setB('web', e.target.value)} /></Field>
              <Field label="Имэйл"><input className={input} inputMode="email" placeholder="ж: info@naran.mn" value={biz.email} onChange={(e) => setB('email', e.target.value)} /></Field>
            </div>
          </>)}

          {cur === 'look' && (<>
            <H q="Ямар харагдвал таалагдах вэ?" hint="Зургуудаас таалагдсаныг нь дараарай. Хэд хэдийг сонгож болно." />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {LOOKS.map((id) => {
                const s = STYLE_CARDS.find((x) => x.id === id)!
                const on = look.includes(id)
                return (
                  <button key={id} type="button" onClick={() => setLook((o) => (on ? o.filter((x) => x !== id) : [...o.filter((x) => x !== DONT_KNOW), id]))}
                    className={`relative overflow-hidden rounded-[18px] border-[3px] text-left transition ${on ? 'border-[#D9531F]' : 'border-transparent'}`}>
                    <StylePoster s={s} />
                    <div className="bg-gray-50 px-3 py-2"><div className="text-[15px] font-medium text-gray-900">{s.name}</div></div>
                    {on && <span className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-[#D9531F] text-white"><Check className="h-4 w-4" /></span>}
                  </button>
                )
              })}
            </div>
            <DontKnow on={look.includes(DONT_KNOW)} onClick={() => setLook([DONT_KNOW])} text="Мэдэхгүй — дизайнер шийдээрэй" />
            <div className="mt-6 rounded-[18px] bg-gray-50 p-4">
              <Files files={refs} setFiles={setRefs} label="Таалагддаг жишээ зураг (заавал биш)" hint="Бусдын хийсэн таалагдсан зураг, Facebook пост, Pinterest — юу ч болно." onError={setError} />
            </div>
          </>)}

          {cur === 'qty' && (<>
            <H q="Хэдэн ширхэг, хэзээ хэрэгтэй вэ?" hint="Ойролцоогоор хангалттай." />
            <span className="mb-2 block text-[16px] font-medium text-gray-900">Тоо ширхэг</span>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">{QTY.map((o) => <Big key={o.v} on={qty === o.v} onClick={() => setQty(o.v)} label={o.label} />)}</div>
            <span className="mb-2 mt-6 block text-[16px] font-medium text-gray-900">Хэзээ хэрэгтэй вэ?</span>
            <div className="grid gap-2.5">{WHEN.map((o) => <Big key={o.v} on={when === o.v} onClick={() => setWhen(o.v)} {...o} />)}</div>
          </>)}

          {cur === 'contact' && (<>
            <H q="Тантай хэрхэн холбогдох вэ?" hint="Загвар бэлэн болмогц энэ дугаараар холбогдож, харуулна." />
            <div className="space-y-5">
              <Field label="Таны нэр *"><input className={input} autoComplete="name" placeholder="ж: Бат" value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} /></Field>
              <Field label="Утас *"><input className={input} type="tel" inputMode="tel" autoComplete="tel" placeholder="ж: 9911-2233" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} /></Field>
              <Field label="Нэмж хэлэх зүйл (заавал биш)"><textarea className={`${input} min-h-[84px]`} placeholder="ж: Улаан өнгө битгий ашиглаарай." value={contact.notes} onChange={(e) => setContact({ ...contact, notes: e.target.value })} /></Field>
            </div>
            <div className={`mt-6 rounded-[18px] p-4 text-[15px] leading-[1.6] ${quote ? 'bg-amber-50 text-amber-900' : 'bg-green-50 text-green-900'}`}>
              {quote ? (<><b>Үнэ тохиролцоно.</b> {productId === 'logo' ? 'Лого шинээр бүтээх' : 'Олон хуудастай'} ажил олон цаг шаарддаг тул эх бэлтгэлийн үнийг эхлүүлэхээс өмнө тантай ярьж тохирно.</>)
                : (<><b>Эх бэлтгэл үнэгүй.</b> Та зөвхөн хэвлэлийн төлбөрөө төлнө. 2 удаа үнэгүй засуулж болно.</>)}
            </div>
            <div className="mt-4 rounded-[18px] bg-gray-50 p-4 text-[14px] leading-[1.7] text-gray-700">
              <div><b>{product?.emoji} {product?.name}</b>{biz.company && ` · ${biz.company}`}</div>
              <div>Зураг: {logo.length + photos.length + refs.length} · Тоо: {QTY.find((q) => q.v === qty)?.label || '—'} · {WHEN.find((w) => w.v === when)?.label || 'Хугацаа —'}</div>
            </div>
          </>)}

          {error && <p className="mt-5 rounded-[14px] bg-red-50 px-4 py-3 text-[15px] text-red-700">{error}</p>}
        </div>
      </section>

      {/* Доод товчлуурууд */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-gray-100 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[640px] items-center gap-3 py-3 pl-5 pr-[84px] sm:pr-5">
          {step > 0 && <button type="button" onClick={() => go(-1)} className="flex items-center gap-1 rounded-full border border-gray-200 px-5 py-3.5 text-[15px] text-gray-800"><ChevronLeft className="h-4 w-4" />Буцах</button>}
          <div className="flex-1" />
          {cur !== 'contact' ? (
            <button type="button" onClick={() => go(1)} className="rounded-full bg-[#D9531F] px-8 py-3.5 text-[16px] font-medium text-white">Үргэлжлүүлэх</button>
          ) : (
            <button type="button" onClick={submit} disabled={sending} className="rounded-full bg-[#D9531F] px-8 py-3.5 text-[16px] font-medium text-white disabled:opacity-60">{sending ? 'Илгээж байна…' : 'Илгээх'}</button>
          )}
        </div>
      </div>
    </div>
  )
}
