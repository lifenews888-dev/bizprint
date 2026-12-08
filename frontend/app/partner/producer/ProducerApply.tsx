'use client'

/**
 * Үйлдвэрлэгч болох хүсэлт — гэртээ хэвлэдэг хүнээс том үйлдвэр хүртэл.
 * 1) Хэн бэ  2) Каталогоос хийдэг бараагаа сонгох (өөрийн үнэ, хамгийн бага тоо) + шинэ ангилал санал болгох
 * 3) Хүчин чадал, тоног төхөөрөмж  4) Бүртгэл. Илгээхэд: /auth/register (role vendor) → /vendors/apply (pending).
 * Админ «Үйлдвэрлэгчийн хүсэлт» хэсэгт шалгаж зөвшөөрөөд шимтгэлийн хувиа тохирно.
 */
import { useMemo, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { Check, ChevronDown, Loader2 } from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { catalog, typesOf } from '@/lib/pricing'
import { BLUE } from '@/components/site/blue'
import { UB_DISTRICTS, getBrowserLocation } from '@/lib/ub-districts'

const KINDS = [
  { k: 'home', t: 'Гэртээ хэвлэдэг', d: 'Соронзон хэвлэл, зураг угаалт, урилга, стикер — цөөн тоогоор ч хийнэ' },
  { k: 'workshop', t: 'Жижиг цех', d: 'Дижитал машин, ламинат, зүсэгч, хэдэн ажилтантай' },
  { k: 'factory', t: 'Үйлдвэр', d: 'Офсет, том формат, олон машин, их тираж' },
] as const
const EQUIP = ['Дижитал хэвлэгч', 'Фото принтер', 'Офсет машин', 'Том форматын принтер', 'UV принтер', 'DTF / сублимаци', 'Плоттер (зүсэгч)', 'Лазер зүсэгч', 'Ламинатор', 'Тигель / эмбосс', 'Хавтаслах машин', 'Соронзон хэвлэлийн тоног']
const PERKS = [
  ['Нэгдсэн маркетинг', 'Facebook, сайт, борлуулагчдаар бид хамтдаа сурталчилна — та хэвлэлдээ төвлөрнө.'],
  ['Захиалга танд ирнэ', 'Таны хийдэг бараанд ирсэн захиалгыг хүчин чадал, байршлаар чинь хуваарилна.'],
  ['3 секундын үнийн санал', 'Систем үнийн саналыг PDF-ээр 3 секундэд гаргаж чат, имэйлээр илгээнэ.'],
  ['Дизайнер, AI дизайнер', 'Олон дизайнер, хиймэл оюунт дизайнер эх бэлтгэлийг хийнэ — эсвэл өөрөө гаргана.'],
  ['Олон борлуулагч', 'Борлуулагчдын сүлжээ таны барааг байгууллагуудад санал болгоно.'],
  ['Хувь тохиролцоно', 'Шимтгэлийн хувийг таны бараа, хүчин чадлаар тохирч гэрээ хийнэ.'],
]
const inp = 'w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-[15px] text-gray-900 outline-none focus:border-[#D9531F] focus:ring-2 focus:ring-[#D9531F]/20'

type Pick = { price?: number; min?: number }

export default function ProducerApply() {
  const [step, setStep] = useState(0)
  const [kind, setKind] = useState<string>('home')
  const [about, setAbout] = useState('')
  const [picks, setPicks] = useState<Record<string, Pick>>({})
  const [open, setOpen] = useState<string | null>(catalog.categories[0] || null)
  const [requested, setRequested] = useState('')
  const [cap, setCap] = useState(50)
  const [staff, setStaff] = useState(1)
  const [equip, setEquip] = useState<string[]>([])
  const [delivery, setDelivery] = useState(false)
  const [portfolio, setPortfolio] = useState('')
  const [f, setF] = useState({ company: '', name: '', phone: '', email: '', district: '', address: '', password: '', password2: '' })
  const [agree, setAgree] = useState(false)
  const [loc, setLoc] = useState<{ lat?: number; lng?: number; busy?: boolean; failed?: boolean }>({})
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [done, setDone] = useState(false)

  const chosen = Object.keys(picks)
  const typeName = useMemo(() => new Map(catalog.types.map((t) => [t.slug, t.name])), [])
  const toggle = (slug: string) => setPicks((p) => { const n = { ...p }; if (n[slug]) delete n[slug]; else n[slug] = {}; return n })
  const setPick = (slug: string, k: keyof Pick, v: string) => setPicks((p) => ({ ...p, [slug]: { ...p[slug], [k]: v ? Number(v) : undefined } }))

  const steps = ['Хэн бэ', 'Хийдэг бараа', 'Хүчин чадал', 'Бүртгэл']
  const can = [true, chosen.length > 0 || requested.trim().length > 3, cap > 0, true][step]

  async function submit() {
    setErr('')
    if (!f.name.trim() || !f.phone.trim() || !/^\S+@\S+\.\S+$/.test(f.email)) return setErr('Нэр, утас, имэйлээ зөв бичнэ үү')
    if (f.password.length < 8) return setErr('Нууц үг хамгийн багадаа 8 тэмдэгт')
    if (f.password !== f.password2) return setErr('Нууц үг таарахгүй байна')
    if (!agree) return setErr('Нөхцөлийг зөвшөөрнө үү')
    setBusy(true)
    try {
      const company = f.company.trim() || f.name.trim()
      try {
        await apiFetch('/auth/register', { method: 'POST', auth: false, body: { email: f.email.trim(), password: f.password, full_name: f.name.trim(), phone: f.phone.trim(), company_name: company, register_number: 'pending', office_address: f.address.trim() || undefined, professional_bio: about.trim() || undefined, role: 'vendor' } })
      } catch (e) {
        // Имэйл бүртгэлтэй бол хүсэлтээ шинэчилнэ (өмнө нь бүртгүүлсэн)
        if (!/бүртгэлтэй/.test((e as Error).message)) throw e
      }
      await apiFetch('/vendors/apply', {
        method: 'POST', auth: false,
        body: {
          email: f.email.trim(), company_name: company, contact_name: f.name.trim(), phone: f.phone.trim(), district: f.district.trim(), address: f.address.trim(),
          business_kind: kind, about, services: chosen, requested,
          prices: Object.fromEntries(chosen.map((s) => [s, picks[s].price]).filter(([, v]) => v)),
          min_qty: Object.fromEntries(chosen.map((s) => [s, picks[s].min]).filter(([, v]) => v)),
          capacity_per_day: cap, staff, equipment: equip, has_delivery: delivery, portfolio, lat: loc.lat, lng: loc.lng,
        },
      })
      setDone(true)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (e) {
      setErr((e as Error).message || 'Илгээж чадсангүй')
    } finally { setBusy(false) }
  }

  if (done) return (
    <div className="mx-auto max-w-[640px] px-5 py-20 text-center">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full text-white" style={{ background: BLUE }}><Check size={30} /></div>
      <h1 className="mt-6 text-[30px] font-semibold text-gray-900">Хүсэлт тань ирлээ</h1>
      <p className="mt-3 text-[17px] leading-[1.6] text-gray-600">Бид таны бараа, хүчин чадлыг шалгаад 1–3 ажлын өдөрт холбогдож, шимтгэлийн хувиа тохирно. Зөвшөөрөгдсөний дараа {f.email} имэйлээрээ нэвтэрч захиалгаа хүлээн авна.</p>
      <p className="mt-6 text-[15px] text-gray-500">Асуух зүйл байвал: 7200-0444 · info@bizprint.mn</p>
      <Link href="/" className="mt-8 inline-flex h-11 items-center rounded-full px-6 text-[15px] font-medium text-white" style={{ background: BLUE }}>Нүүр хуудас</Link>
    </div>
  )

  return (
    <div className="bg-white">
      <section className="mx-auto max-w-[1200px] px-5 pb-6 pt-10">
        <p className="text-[14px] font-medium uppercase tracking-[0.1em]" style={{ color: BLUE }}>Хамтран ажиллах</p>
        <h1 className="mt-2 max-w-[820px] text-[27px] font-semibold leading-tight text-gray-900 sm:text-[42px]">Гэртээ, цехдээ эсвэл үйлдвэртээ хэвлэдэг үү? BizPrint-д бараагаа өрөөд захиалга аваарай</h1>
        <p className="mt-3 max-w-[760px] text-[15.5px] leading-[1.6] text-gray-600 sm:text-[17px]">Соронзон хэвлэл, зураг угаалт, урилга, стикер — цөөн тоогоор ч хамаагүй. Манай ангиллаас хийдэг бараагаа сонгоод, байхгүй бол шинэ ангилал нэмүүлэх хүсэлт илгээгээрэй. Найдвартай гэж үзвэл бид зөвшөөрч, хувиа тохиролцоод маркетингийг нэгдсэн байдлаар хийнэ.</p>
        {/* Утсан дээр 2 баганаар нягт — маягт руу хурдан хүрнэ */}
        <div className="mt-6 grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-3">
          {PERKS.map(([t, d]) => (
            <div key={t} className="rounded-xl border border-gray-200 p-3 sm:p-4">
              <p className="flex items-start gap-1.5 text-[14px] font-semibold leading-snug text-gray-900 sm:items-center sm:gap-2 sm:text-[15.5px]"><Check size={16} className="mt-0.5 shrink-0 sm:mt-0" style={{ color: BLUE }} /> {t}</p>
              <p className="mt-1 text-[12.5px] leading-[1.5] text-gray-600 sm:text-[14px] sm:leading-[1.55]">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1200px] px-5 pb-20">
        <ol className="mb-6 flex flex-wrap gap-2">
          {steps.map((s, i) => (
            <li key={s}>
              <button type="button" onClick={() => i < step && setStep(i)} className={`rounded-full px-4 py-1.5 text-[14px] ${i === step ? 'text-white' : i < step ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-500'}`} style={i === step ? { background: BLUE } : undefined}>{i + 1}. {s}</button>
            </li>
          ))}
        </ol>

        <div className="rounded-2xl border border-gray-200 p-4 sm:p-7">
          {step === 0 && (
            <div className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-3">
                {KINDS.map((x) => (
                  <button key={x.k} type="button" onClick={() => setKind(x.k)} aria-pressed={kind === x.k}
                    className={`rounded-xl border p-4 text-left ${kind === x.k ? 'border-[#D9531F] bg-[#D9531F]/[0.06] ring-2 ring-[#D9531F]/20' : 'border-gray-200 hover:border-gray-400'}`}>
                    <span className="block text-[16px] font-semibold text-gray-900">{x.t}</span>
                    <span className="mt-1 block text-[13.5px] text-gray-600">{x.d}</span>
                  </button>
                ))}
              </div>
              <label className="block text-[15px] text-gray-800">Өөрийгөө товч танилцуулна уу
                <textarea rows={3} className={`${inp} mt-1.5`} value={about} onChange={(e) => setAbout(e.target.value)} placeholder="Жишээ: 5 жил гэртээ соронзон хэвлэл, урилга хийж байна. Сарын дунджаар 300 захиалга." />
              </label>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <p className="text-[15px] text-gray-700">Манай каталогоос хийдэг бараагаа сонгоно уу. Өөрийн нэгж үнэ, хамгийн бага тоо бичвэл тохиролцоход амар (заавал биш). <span className="font-medium text-gray-900">{chosen.length} сонгосон</span></p>
              <div className="divide-y divide-gray-100 rounded-xl border border-gray-200">
                {catalog.categories.map((c) => {
                  const ts = typesOf(c)
                  const n = ts.filter((t) => picks[t.slug]).length
                  return (
                    <div key={c}>
                      <button type="button" onClick={() => setOpen(open === c ? null : c)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                        {ts[0]?.img[0] && <span className="relative h-9 w-9 overflow-hidden rounded-md bg-gray-100"><Image src={ts[0].img[0]} alt="" fill sizes="36px" className="object-cover" /></span>}
                        <span className="flex-1 text-[15.5px] font-medium text-gray-900">{c}</span>
                        {n > 0 && <span className="rounded-full px-2 py-0.5 text-[12px] font-semibold text-white" style={{ background: BLUE }}>{n}</span>}
                        <ChevronDown size={16} className={`text-gray-500 transition-transform ${open === c ? 'rotate-180' : ''}`} />
                      </button>
                      {open === c && (
                        <div className="space-y-1.5 px-4 pb-4">
                          {ts.map((t) => {
                            const on = !!picks[t.slug]
                            return (
                              <div key={t.slug} className={`flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 ${on ? 'border-[#D9531F]/50 bg-[#D9531F]/[0.04]' : 'border-gray-100'}`}>
                                <label className="flex min-w-[220px] flex-1 cursor-pointer items-center gap-2.5 text-[15px] text-gray-800">
                                  <input type="checkbox" checked={on} onChange={() => toggle(t.slug)} className="h-4 w-4 accent-[#D9531F]" /> {t.name}
                                </label>
                                {on && <>
                                  <input type="number" min={0} className={`${inp} w-36 py-1.5 text-[14px]`} placeholder="Таны үнэ ₮/ш" value={picks[t.slug].price ?? ''} onChange={(e) => setPick(t.slug, 'price', e.target.value)} />
                                  <input type="number" min={1} className={`${inp} w-32 py-1.5 text-[14px]`} placeholder="Хамгийн бага тоо" value={picks[t.slug].min ?? ''} onChange={(e) => setPick(t.slug, 'min', e.target.value)} />
                                </>}
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
              <label className="block text-[15px] text-gray-800">Манай ангилалд байхгүй бараа хийдэг үү? Нэмүүлэх ангилал, бараагаа бичнэ үү
                <textarea rows={3} className={`${inp} mt-1.5`} value={requested} onChange={(e) => setRequested(e.target.value)} placeholder="Жишээ: Хадаастай соронзон зургийн жааз, модон хайрцаг дээр лазер сийлбэр…" />
              </label>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-3">
                <label className="text-[15px] text-gray-800">Өдөрт хийх боломжтой (ширхэг)
                  <input type="number" min={1} className={`${inp} mt-1.5`} value={cap} onChange={(e) => setCap(Number(e.target.value))} />
                </label>
                <label className="text-[15px] text-gray-800">Ажиллах хүн
                  <input type="number" min={1} className={`${inp} mt-1.5`} value={staff} onChange={(e) => setStaff(Number(e.target.value))} />
                </label>
                <label className="flex items-end gap-2.5 pb-3 text-[15px] text-gray-800">
                  <input type="checkbox" checked={delivery} onChange={(e) => setDelivery(e.target.checked)} className="h-4 w-4 accent-[#D9531F]" /> Өөрөө хүргэж чадна
                </label>
              </div>
              <div>
                <p className="mb-2 text-[15px] text-gray-800">Тоног төхөөрөмж</p>
                <div className="flex flex-wrap gap-2">
                  {EQUIP.map((x) => {
                    const on = equip.includes(x)
                    return <button key={x} type="button" onClick={() => setEquip((a) => (on ? a.filter((y) => y !== x) : [...a, x]))} aria-pressed={on}
                      className={`rounded-full border px-3.5 py-1.5 text-[14px] ${on ? 'border-transparent text-white' : 'border-gray-300 text-gray-700 hover:border-gray-500'}`} style={on ? { background: BLUE } : undefined}>{x}</button>
                  })}
                </div>
              </div>
              <label className="block text-[15px] text-gray-800">Хийсэн ажлын жишээ (Facebook хуудас, зургийн холбоос)
                <input className={`${inp} mt-1.5`} value={portfolio} onChange={(e) => setPortfolio(e.target.value)} placeholder="https://facebook.com/…" />
              </label>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-[15px] text-gray-800">Нэр *<input className={`${inp} mt-1.5`} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
                <label className="text-[15px] text-gray-800">Байгууллага, брэнд (байхгүй бол хоосон)<input className={`${inp} mt-1.5`} value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} /></label>
                <label className="text-[15px] text-gray-800">Утас *<input className={`${inp} mt-1.5`} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
                <label className="text-[15px] text-gray-800">Имэйл *<input type="email" className={`${inp} mt-1.5`} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
                <label className="text-[15px] text-gray-800">Дүүрэг, аймаг
                  <select className={`${inp} mt-1.5 cursor-pointer`} value={UB_DISTRICTS.some((d) => d.code === f.district) ? f.district : f.district ? 'other' : ''} onChange={(e) => setF({ ...f, district: e.target.value === 'other' ? 'Орон нутаг' : e.target.value })}>
                    <option value="">Сонгох</option>
                    {UB_DISTRICTS.map((d) => <option key={d.code} value={d.code}>{d.name}</option>)}
                    <option value="other">Орон нутаг</option>
                  </select>
                </label>
                <div className="text-[15px] text-gray-800">Хаяг
                  <div className="mt-1.5 flex gap-2">
                    <input className={inp} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} placeholder={f.district === 'Орон нутаг' ? 'Аймаг, сум, хаяг' : 'Хороо, байр'} />
                    <button type="button" onClick={async () => { setLoc({ busy: true }); const p = await getBrowserLocation(); setLoc({ ...(p || {}), failed: !p }) }} className={`shrink-0 rounded-lg border px-3 text-[13.5px] ${loc.lat ? 'border-emerald-300 text-emerald-700' : 'border-gray-300 text-gray-700'}`}>
                      {loc.busy ? '…' : loc.lat ? '✓ Байршил' : '📍 Байршил'}
                    </button>
                  </div>
                  <span className="mt-1 block text-[12.5px] text-gray-500">{loc.failed ? 'Байршил авч чадсангүй — дүүрэг хангалттай.' : 'Захиалагчид ойр байвал захиалга танд түрүүлж очно.'}</span>
                </div>
                <label className="text-[15px] text-gray-800">Нууц үг (8+ тэмдэгт) *<input type="password" className={`${inp} mt-1.5`} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></label>
                <label className="text-[15px] text-gray-800">Нууц үг давтах *<input type="password" className={`${inp} mt-1.5`} value={f.password2} onChange={(e) => setF({ ...f, password2: e.target.value })} /></label>
              </div>
              <div className="rounded-xl bg-gray-50 p-4 text-[14px] text-gray-700">
                <p className="font-medium text-gray-900">Таны хүсэлт</p>
                <p className="mt-1">{KINDS.find((x) => x.k === kind)?.t} · өдөрт {cap} ш · {staff} хүн{equip.length ? ` · ${equip.join(', ')}` : ''}</p>
                <p className="mt-1">{chosen.length ? chosen.map((s) => typeName.get(s)).join(', ') : 'Каталогоос сонгоогүй'}{requested.trim() ? ` · Шинэ: ${requested.trim()}` : ''}</p>
              </div>
              <label className="flex cursor-pointer items-start gap-2.5 text-[14.5px] text-gray-700">
                <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-1 h-4 w-4 accent-[#D9531F]" />
                Мэдээллээ үнэн зөв бичсэн. BizPrint шалгаж зөвшөөрсний дараа шимтгэлийн хувь, нөхцөлөө гэрээгээр тохирохыг зөвшөөрч байна.
              </label>
            </div>
          )}

          {err && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-[14px] text-red-700">{err}</p>}
          <div className="mt-6 flex items-center justify-between">
            <button type="button" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0} className="h-11 rounded-full border border-gray-300 px-5 text-[15px] text-gray-700 disabled:opacity-40">Буцах</button>
            {step < 3 ? (
              <button type="button" onClick={() => can && setStep(step + 1)} disabled={!can} className="h-11 rounded-full px-6 text-[15px] font-medium text-white disabled:opacity-40" style={{ background: BLUE }}>Үргэлжлүүлэх</button>
            ) : (
              <button type="button" onClick={submit} disabled={busy} className="inline-flex h-11 items-center gap-2 rounded-full px-6 text-[15px] font-medium text-white disabled:opacity-50" style={{ background: BLUE }}>{busy && <Loader2 size={16} className="animate-spin" />} Хүсэлт илгээх</button>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}
