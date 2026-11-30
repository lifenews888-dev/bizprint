'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { Check, ChevronLeft, ImagePlus, ThumbsDown, ThumbsUp, X } from 'lucide-react'
import { chip, input, label } from '@/components/site/ItemBuilder'
import { categories } from '@/lib/pricing'
import { apiFetch, getToken } from '@/lib/api'
import { brand } from '@/components/site/content'
import { PALETTES, SLIDERS, STYLE_CARDS, type StyleCard } from './styles'

const MESSENGER = 'https://m.me/bizprintpro'
const STEPS = ['Юу хийлгэх', 'Стиль, өнгө', 'Агуулга', 'Холбоо барих']
const MAX_REFS = 6
const MAX_MB = 10

type Vote = 'like' | 'dislike'
type Done = { code: string; files_failed: number }

/* ───────────── Стилийн жижиг постер (зураггүй, CSS-ээр) ───────────── */
function Deco({ s }: { s: StyleCard }) {
  const a = s.accent
  switch (s.deco) {
    case 'line':
      return <div className="absolute bottom-[22%] left-[14%] h-px w-[30%]" style={{ background: a }} />
    case 'frame':
      return <div className="absolute inset-[8%] border" style={{ borderColor: a, opacity: 0.7 }} />
    case 'blob':
      return (<>
        <div className="absolute -right-[10%] -top-[12%] h-[55%] w-[55%] rounded-full" style={{ background: a }} />
        <div className="absolute bottom-[8%] left-[8%] h-[18%] w-[18%] rounded-full" style={{ background: '#3DD6D0' }} />
      </>)
    case 'grid':
      return <div className="absolute inset-0 opacity-20" style={{ backgroundImage: `linear-gradient(${a} 1px,transparent 1px),linear-gradient(90deg,${a} 1px,transparent 1px)`, backgroundSize: '18px 18px' }} />
    case 'ornament':
      return (<>
        <div className="absolute inset-x-0 top-0 h-[14%]" style={{ backgroundImage: `repeating-linear-gradient(45deg,${a} 0 6px,transparent 6px 12px),repeating-linear-gradient(-45deg,${a} 0 6px,transparent 6px 12px)`, opacity: 0.85 }} />
        <div className="absolute inset-x-0 bottom-0 h-[14%]" style={{ backgroundImage: `repeating-linear-gradient(45deg,${a} 0 6px,transparent 6px 12px),repeating-linear-gradient(-45deg,${a} 0 6px,transparent 6px 12px)`, opacity: 0.85 }} />
      </>)
    case 'stripes':
      return <div className="absolute inset-x-0 bottom-0 h-[26%]" style={{ backgroundImage: `repeating-linear-gradient(0deg,${s.fg} 0 5px,${s.bg} 5px 10px,${a} 10px 15px,${s.bg} 15px 20px)` }} />
    case 'leaf':
      return <div className="absolute -bottom-[10%] -right-[6%] h-[55%] w-[40%] rotate-[30deg] rounded-[0_100%_0_100%]" style={{ background: a, opacity: 0.6 }} />
    case 'glow':
      return <div className="absolute left-1/2 top-1/2 h-[70%] w-[70%] -translate-x-1/2 -translate-y-1/2 rounded-full blur-2xl" style={{ background: a, opacity: 0.25 }} />
    default:
      return null
  }
}

function StylePoster({ s }: { s: StyleCard }) {
  return (
    <div className="relative aspect-[4/5] w-full overflow-hidden" style={{ background: s.bg, color: s.fg, fontFamily: s.font }}>
      <Deco s={s} />
      <div className="absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
        <div className="text-[20px] leading-tight sm:text-[22px]" style={{ fontWeight: s.weight, letterSpacing: s.tracking }}>{s.headline}</div>
        <div className="mt-2 text-[10px] opacity-80" style={{ letterSpacing: '0.08em', color: s.id === 'tech' ? s.accent : undefined }}>{s.sub}</div>
      </div>
    </div>
  )
}

/* ───────────── Үндсэн хуудас ───────────── */
export default function BriefView() {
  const sp = useSearchParams()
  const [step, setStep] = useState(0)
  const [f, setF] = useState({
    product: sp.get('product') || '', size: '', quantity: '', deadline: '',
    audience: '', text_content: '', reference_links: '', notes: '',
    name: '', phone: '', email: '', company: '',
  })
  const [votes, setVotes] = useState<Record<string, Vote>>({})
  const [sliders, setSliders] = useState<Record<string, number>>(() => Object.fromEntries(SLIDERS.map((s) => [s.key, 50])))
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const [palettes, setPalettes] = useState<string[]>([])
  const [brandColors, setBrandColors] = useState<string[]>([])
  const [logo, setLogo] = useState<File | null>(null)
  const [refs, setRefs] = useState<File[]>([])
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState<Done | null>(null)

  const set = (k: keyof typeof f, v: string) => setF((o) => ({ ...o, [k]: v }))
  const liked = STYLE_CARDS.filter((s) => votes[s.id] === 'like').map((s) => s.id)
  const disliked = STYLE_CARDS.filter((s) => votes[s.id] === 'dislike').map((s) => s.id)
  const refPreviews = useMemo(() => refs.map((r) => URL.createObjectURL(r)), [refs])
  const logoPreview = useMemo(() => (logo ? URL.createObjectURL(logo) : ''), [logo])
  useEffect(() => () => refPreviews.forEach((u) => URL.revokeObjectURL(u)), [refPreviews])
  useEffect(() => () => { if (logoPreview) URL.revokeObjectURL(logoPreview) }, [logoPreview])

  const vote = (id: string, v: Vote) => setVotes((o) => {
    const n = { ...o }
    if (n[id] === v) delete n[id]
    else n[id] = v
    return n
  })

  const pickFiles = (list: FileList | null, kind: 'logo' | 'refs') => {
    if (!list) return
    const ok = Array.from(list).filter((file) => file.type.startsWith('image/') && file.size <= MAX_MB * 1024 * 1024)
    if (ok.length < list.length) setError(`Зөвхөн ${MAX_MB}MB хүртэлх зураг хавсаргана уу.`)
    else setError('')
    if (kind === 'logo') setLogo(ok[0] || null)
    else setRefs((r) => [...r, ...ok].slice(0, MAX_REFS))
  }

  const validate = (s: number): string => {
    if (s === 0 && !f.product.trim()) return 'Юу хийлгэхээ сонгоно уу.'
    if (s === 1 && !liked.length) return 'Таалагдсан дор хаяж нэг стилийг 👍 дарж сонгоно уу.'
    if (s === 3) {
      if (!f.name.trim()) return 'Нэрээ оруулна уу.'
      if (f.phone.replace(/\D/g, '').length < 8) return 'Утасны дугаараа оруулна уу. Бид утсаар холбогдоно.'
    }
    return ''
  }

  const next = () => {
    const e = validate(step)
    if (e) return setError(e)
    setError('')
    setStep((s) => Math.min(STEPS.length - 1, s + 1))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const back = () => { setError(''); setStep((s) => Math.max(0, s - 1)) }

  const submit = async () => {
    const e = validate(3)
    if (e) return setError(e)
    setSending(true); setError('')
    try {
      const fd = new FormData()
      Object.entries(f).forEach(([k, v]) => v.trim() && fd.append(k, v.trim()))
      fd.append('liked_styles', JSON.stringify(liked))
      fd.append('disliked_styles', JSON.stringify(disliked))
      fd.append('sliders', JSON.stringify(Object.fromEntries(Object.entries(sliders).filter(([k]) => touched[k]))))
      fd.append('colors', JSON.stringify([...palettes, ...brandColors]))
      if (logo) fd.append('logo', logo)
      refs.forEach((r) => fd.append('refs', r))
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
        <section className="mx-auto max-w-[680px] px-5 py-16 text-center sm:py-24">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-[#FF6B00] to-[#8B5CF6] text-white"><Check className="h-8 w-8" /></div>
          <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-gray-500">Брифийн дугаар · {done.code}</p>
          <h1 className="mt-3 text-[32px] font-semibold leading-tight text-gray-900">Санааг тань хүлээн авлаа!</h1>
          <p className="mx-auto mt-4 max-w-md text-[16px] leading-[1.6] text-gray-600">
            Манай дизайнер ажлын 24 цагийн дотор холбогдож, 2–3 чиглэлийн ноорог санал болгоно.
          </p>
          {done.files_failed > 0 && (
            <p className="mx-auto mt-4 max-w-md rounded-[14px] bg-amber-50 px-4 py-3 text-[14px] text-amber-800">
              {done.files_failed} зураг хуулагдсангүй. Тэдгээрийг Messenger-ээр илгээнэ үү.
            </p>
          )}
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a href={MESSENGER} target="_blank" rel="noreferrer" className="rounded-full bg-gray-900 px-6 py-3 text-[14px] font-medium text-white">Messenger-ээр бичих</a>
            <a href={brand.phoneHref} className="rounded-full border border-gray-300 px-6 py-3 text-[14px] font-medium text-gray-900">{brand.phone}</a>
            <Link href="/shop" className="rounded-full border border-gray-300 px-6 py-3 text-[14px] font-medium text-gray-900">Дэлгүүр үзэх</Link>
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className="bg-white">
      <section className="mx-auto max-w-[860px] px-5 pb-28 pt-8 sm:px-8 sm:pt-12">
        {/* Толгой */}
        <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-[#FF6B00]">Дизайны бриф · 2 минут</p>
        <h1 className="mt-2 text-[28px] font-semibold leading-tight text-gray-900 sm:text-[36px]">Санаагаа бидэнд хэлээрэй</h1>
        <p className="mt-2 max-w-xl text-[15px] leading-[1.6] text-gray-600">Тайлбарлах шаардлагагүй. Таалагдсан зүйлээ сонгоод, жишээ зургаа хавсаргахад хангалттай.</p>

        {/* Явц */}
        <div className="mt-6 flex gap-2">
          {STEPS.map((s, i) => (
            <button key={s} type="button" onClick={() => i < step && setStep(i)} className="flex-1 text-left" disabled={i > step}>
              <div className={`h-1.5 rounded-full ${i <= step ? 'bg-[#FF6B00]' : 'bg-gray-200'}`} />
              <div className={`mt-1.5 hidden text-[12px] sm:block ${i === step ? 'font-medium text-gray-900' : 'text-gray-400'}`}>{i + 1}. {s}</div>
            </button>
          ))}
        </div>

        <div className="mt-8 space-y-8">
          {/* 1. Юу хийлгэх */}
          {step === 0 && (<>
            <div>
              <span className={label}>Юу хийлгэх вэ?</span>
              <div className="flex flex-wrap gap-2">
                {[...categories, 'Лого', 'Бусад'].map((c) => (
                  <button key={c} type="button" className={chip(f.product === c)} onClick={() => set('product', c)}>{c}</button>
                ))}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block"><span className={label}>Хэмжээ</span><input className={input} placeholder="ж: 90×50мм, 3×1м" value={f.size} onChange={(e) => set('size', e.target.value)} /></label>
              <label className="block"><span className={label}>Тоо ширхэг</span><input className={input} inputMode="numeric" placeholder="ж: 500" value={f.quantity} onChange={(e) => set('quantity', e.target.value.replace(/\D/g, ''))} /></label>
              <label className="block"><span className={label}>Хэзээ хэрэгтэй</span><input className={input} type="date" value={f.deadline} onChange={(e) => set('deadline', e.target.value)} /></label>
            </div>
            <label className="block">
              <span className={label}>Хэнд зориулсан бэ?</span>
              <textarea className={`${input} min-h-[88px]`} placeholder="ж: Залуучуудад зориулсан кофе шоп. Нээлтийн урамшууллыг зарлах." value={f.audience} onChange={(e) => set('audience', e.target.value)} />
            </label>
          </>)}

          {/* 2. Стиль, өнгө */}
          {step === 1 && (<>
            <div>
              <span className={label}>Аль нь таалагдаж байна вэ?</span>
              <p className="-mt-1 mb-3 text-[14px] text-gray-500">Таалагдсанд 👍, огт таалагдахгүйд 👎 дарна. Хэд хэдийг сонгож болно.</p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {STYLE_CARDS.map((s) => {
                  const v = votes[s.id]
                  return (
                    <div key={s.id} className={`overflow-hidden rounded-[18px] border-2 transition ${v === 'like' ? 'border-[#FF6B00]' : v === 'dislike' ? 'border-gray-300 opacity-50' : 'border-transparent'}`}>
                      <button type="button" onClick={() => vote(s.id, 'like')} className="block w-full" aria-label={`${s.name} таалагдсан`}>
                        <StylePoster s={s} />
                      </button>
                      <div className="flex flex-col gap-2 bg-gray-50 px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <div className="truncate text-[14px] font-medium text-gray-900">{s.name}</div>
                          <div className="truncate text-[11px] text-gray-500">{s.hint}</div>
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <button type="button" onClick={() => vote(s.id, 'like')} aria-label="Таалагдсан" className={`flex h-8 w-8 items-center justify-center rounded-full ${v === 'like' ? 'bg-[#FF6B00] text-white' : 'bg-white text-gray-500'}`}><ThumbsUp className="h-4 w-4" /></button>
                          <button type="button" onClick={() => vote(s.id, 'dislike')} aria-label="Таалагдаагүй" className={`flex h-8 w-8 items-center justify-center rounded-full ${v === 'dislike' ? 'bg-gray-900 text-white' : 'bg-white text-gray-500'}`}><ThumbsDown className="h-4 w-4" /></button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            <div>
              <span className={label}>Мэдрэмж</span>
              <div className="space-y-5 rounded-[18px] bg-gray-50 p-4 sm:p-5">
                {SLIDERS.map((s) => (
                  <div key={s.key}>
                    <div className="mb-1 flex justify-between text-[13px] text-gray-600"><span>{s.left}</span><span>{s.right}</span></div>
                    <div className="relative h-6">
                      <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-gray-200" />
                      <div className={`absolute left-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full ${touched[s.key] ? 'bg-[#FF6B00]' : 'bg-gray-300'}`} style={{ width: `${sliders[s.key]}%` }} />
                      <input type="range" min={0} max={100} step={5} value={sliders[s.key]} aria-label={`${s.left} – ${s.right}`}
                        className="absolute inset-0 h-6 w-full cursor-pointer appearance-none bg-transparent accent-[#FF6B00]"
                        onChange={(e) => { setSliders((o) => ({ ...o, [s.key]: Number(e.target.value) })); setTouched((t) => ({ ...t, [s.key]: true })) }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <span className={label}>Өнгө</span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {PALETTES.map((p) => {
                  const on = palettes.includes(p.id)
                  return (
                    <button key={p.id} type="button" onClick={() => setPalettes((o) => (on ? o.filter((x) => x !== p.id) : [...o, p.id]))}
                      className={`rounded-[14px] border-2 p-2 text-left ${on ? 'border-[#FF6B00]' : 'border-gray-100'}`}>
                      <div className="flex h-8 overflow-hidden rounded-[8px]">{p.colors.map((c) => <div key={c} className="flex-1" style={{ background: c }} />)}</div>
                      <div className="mt-1.5 text-[13px] text-gray-800">{p.name}</div>
                    </button>
                  )
                })}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="text-[14px] text-gray-600">Брэндийн өнгө байгаа бол:</span>
                {brandColors.map((c, i) => (
                  <span key={i} className="flex items-center gap-1 rounded-full border border-gray-200 py-1 pl-1 pr-2 text-[12px]">
                    <input type="color" value={c} onChange={(e) => setBrandColors((o) => o.map((x, j) => (j === i ? e.target.value : x)))} className="h-6 w-6 cursor-pointer rounded-full border-0 bg-transparent p-0" />
                    {c.toUpperCase()}
                    <button type="button" aria-label="Устгах" onClick={() => setBrandColors((o) => o.filter((_, j) => j !== i))}><X className="h-3 w-3" /></button>
                  </span>
                ))}
                {brandColors.length < 3 && <button type="button" className={chip(false)} onClick={() => setBrandColors((o) => [...o, '#FF6B00'])}>+ Өнгө нэмэх</button>}
              </div>
            </div>
          </>)}

          {/* 3. Агуулга */}
          {step === 2 && (<>
            <label className="block">
              <span className={label}>Дизайнд орох текст</span>
              <textarea className={`${input} min-h-[140px]`} value={f.text_content} onChange={(e) => set('text_content', e.target.value)}
                placeholder={'ж:\nБат-Эрдэнэ Дорж\nБорлуулалтын менежер\n9911-2233 · bat@company.mn'} />
              <span className="mt-1 block text-[12px] text-gray-500">Эцсийн текстээ өгвөл засвар хамаагүй цөөн гарна.</span>
            </label>

            <div className="grid gap-4 sm:grid-cols-[200px_1fr]">
              <div>
                <span className={label}>Лого</span>
                <label className="flex h-32 w-32 cursor-pointer flex-col items-center justify-center rounded-[18px] sm:aspect-square sm:h-auto sm:w-auto border-2 border-dashed border-gray-200 bg-gray-50 text-center text-[13px] text-gray-500 hover:border-gray-400">
                  {logoPreview ? <img src={logoPreview} alt="Лого" className="h-full w-full object-contain p-3" /> : (<><ImagePlus className="mb-2 h-6 w-6" />Лого хавсаргах</>)}
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => pickFiles(e.target.files, 'logo')} />
                </label>
                {logo && <button type="button" className="mt-1 text-[12px] text-gray-500 underline" onClick={() => setLogo(null)}>Арилгах</button>}
              </div>
              <div>
                <span className={label}>Таалагддаг жишээ зураг ({refs.length}/{MAX_REFS})</span>
                <div className="grid grid-cols-3 gap-2">
                  {refPreviews.map((u, i) => (
                    <div key={u} className="relative aspect-square overflow-hidden rounded-[14px] bg-gray-100">
                      <img src={u} alt="" className="h-full w-full object-cover" />
                      <button type="button" aria-label="Устгах" onClick={() => setRefs((r) => r.filter((_, j) => j !== i))} className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white"><X className="h-3 w-3" /></button>
                    </div>
                  ))}
                  {refs.length < MAX_REFS && (
                    <label className="flex aspect-square cursor-pointer flex-col items-center justify-center rounded-[14px] border-2 border-dashed border-gray-200 bg-gray-50 text-center text-[12px] text-gray-500 hover:border-gray-400">
                      <ImagePlus className="mb-1 h-5 w-5" />Зураг нэмэх
                      <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => pickFiles(e.target.files, 'refs')} />
                    </label>
                  )}
                </div>
                <span className="mt-1 block text-[12px] text-gray-500">FB пост, Pinterest, бусад брэндийн скриншот. Юу ч болно.</span>
              </div>
            </div>

            <label className="block">
              <span className={label}>Холбоос (заавал биш)</span>
              <input className={input} placeholder="Pinterest, Facebook, вэб хуудасны холбоос" value={f.reference_links} onChange={(e) => set('reference_links', e.target.value)} />
            </label>
          </>)}

          {/* 4. Холбоо барих */}
          {step === 3 && (<>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block"><span className={label}>Нэр *</span><input className={input} autoComplete="name" value={f.name} onChange={(e) => set('name', e.target.value)} /></label>
              <label className="block"><span className={label}>Утас *</span><input className={input} type="tel" inputMode="tel" autoComplete="tel" placeholder="9911-2233" value={f.phone} onChange={(e) => set('phone', e.target.value)} /></label>
              <label className="block"><span className={label}>Имэйл</span><input className={input} type="email" autoComplete="email" value={f.email} onChange={(e) => set('email', e.target.value)} /></label>
              <label className="block"><span className={label}>Байгууллага</span><input className={input} autoComplete="organization" value={f.company} onChange={(e) => set('company', e.target.value)} /></label>
            </div>
            <label className="block">
              <span className={label}>Нэмж хэлэх зүйл</span>
              <textarea className={`${input} min-h-[88px]`} placeholder="ж: Улаан өнгө битгий ашиглаарай. Хоёр талдаа хэвлэнэ." value={f.notes} onChange={(e) => set('notes', e.target.value)} />
            </label>

            {/* Товч дүгнэлт */}
            <div className="rounded-[18px] bg-gray-50 p-4 text-[14px] leading-[1.7] text-gray-700">
              <div><b>{f.product}</b>{f.size && ` · ${f.size}`}{f.quantity && ` · ${f.quantity}ш`}{f.deadline && ` · ${f.deadline}`}</div>
              <div>👍 {liked.map((id) => STYLE_CARDS.find((s) => s.id === id)?.name).join(', ') || '—'}{disliked.length > 0 && <> · 👎 {disliked.map((id) => STYLE_CARDS.find((s) => s.id === id)?.name).join(', ')}</>}</div>
              <div>Өнгө: {[...palettes.map((p) => PALETTES.find((x) => x.id === p)?.name), ...brandColors.map((c) => c.toUpperCase())].join(', ') || '—'} · Зураг: {refs.length + (logo ? 1 : 0)}</div>
            </div>
          </>)}

          {error && <p className="rounded-[14px] bg-red-50 px-4 py-3 text-[14px] text-red-700">{error}</p>}
        </div>
      </section>

      {/* Доод товчлуурууд (утсан дээр наалттай) */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-gray-100 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[860px] items-center gap-3 py-3 pl-5 pr-[84px] sm:pl-8 lg:pr-8">
          {step > 0 && (
            <button type="button" onClick={back} className="flex items-center gap-1 rounded-full border border-gray-200 px-4 py-3 text-[14px] text-gray-800"><ChevronLeft className="h-4 w-4" />Буцах</button>
          )}
          <div className="flex-1 text-[12px] text-gray-500">{step + 1}/{STEPS.length}</div>
          {step < STEPS.length - 1 ? (
            <button type="button" onClick={next} className="rounded-full bg-gray-900 px-7 py-3 text-[14px] font-medium text-white">Үргэлжлүүлэх</button>
          ) : (
            <button type="button" onClick={submit} disabled={sending} className="rounded-full bg-[#FF6B00] px-7 py-3 text-[14px] font-medium text-white disabled:opacity-60">{sending ? 'Илгээж байна…' : 'Санаагаа илгээх'}</button>
          )}
        </div>
      </div>
    </div>
  )
}
