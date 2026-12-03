'use client'
/**
 * Нэрийн хуудас бүтээх (Vistaprint/MOO маягийн энгийн урсгал):
 *   загвар сонгох эсвэл өөрийн дэвсгэр/бэлэн дизайнаа оруулах → мэдээллээ бөглөх → шалгах → цаас, тоо → сагс.
 * Харагдаж буй зураг яг хэвлэгдэнэ: хэвлэлийн PDF (96×61 мм, 3 мм bleed, 600 dpi) хөтөч дээр үүсч захиалгад хавсарна.
 */
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { AlertTriangle, ArrowLeft, Check, FileUp, ImagePlus, Layers, Loader2, Plus, QrCode, RotateCcw, ShoppingCart, Trash2, Upload } from 'lucide-react'
import CardCanvas from '@/components/bizcard/CardCanvas'
import ElementPanel from '@/components/bizcard/ElementPanel'
import {
  FIELDS, FONTS, PRESETS, TRIM, applyPreset, checkDesign, clone, fromPreset, isDark, restyle, uid,
  type CardData, type Design, type El, type FieldKey, type Side, type TextEl,
} from '@/lib/bizcard/design'
import { imageSize, loadImage, measureText } from '@/lib/bizcard/render'
import { getDesign, uploadFile } from '@/lib/bizcard/api'
import { apiFetch, getToken } from '@/lib/api'
import { fmt, getType, priceLine, type Line } from '@/lib/pricing'
import { cartItemFor, notifyCartAdded } from '@/lib/pricing/cart'
import { useStore } from '@/lib/store'

const DRAFT = 'bp_bizcard_draft_v2'
const MAX_FILE = 10 * 1024 * 1024

const PAPERS = [
  { id: 'standard', name: 'Энгийн', note: '300гр, өнгөлгөөгүй', codes: ['BP-076', 'BP-077', 'BP-078'] },
  { id: 'laminated', name: 'Бүрэлттэй', note: 'Ламинат, удаан эдэлгээтэй', codes: ['BP-079', 'BP-080', 'BP-081'] },
  { id: 'lacquer', name: 'Лактай', note: 'Гялгар лак', codes: ['BP-082', 'BP-083', 'BP-084'] },
] as const
const QTYS = [200, 500, 1000, 2000, 3000, 5000]

function lineFor(paper: (typeof PAPERS)[number], qty: number, id: string): Line {
  const [c200, c500, c1000] = paper.codes
  if (qty <= 200) return { id, kind: 'item', code: c200, qty: 1 }
  if (qty <= 500) return { id, kind: 'item', code: c500, qty: 1 }
  return { id, kind: 'item', code: c1000, qty: Math.ceil(qty / 1000) }
}

const input = 'w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-[14px] text-gray-900 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100'
const chip = 'rounded-full border px-3 py-1.5 text-[12.5px] transition'
const usedKeys = (d: Design) => new Set([d.front, d.back].flatMap((s) => s?.els ?? []).filter((e): e is TextEl => e.kind === 'text').map((e) => e.key))
const readAsDataUrl = (f: Blob) => new Promise<string>((r) => { const fr = new FileReader(); fr.onload = () => r(String(fr.result)); fr.readAsDataURL(f) })

type Mode = 'template' | 'own' | 'full'
type Draft = { code: string; mode: Mode; design: Design; data: CardData; paper: string; qty: number }

function Editor() {
  const sp = useSearchParams()
  const router = useRouter()
  const { addToCart } = useStore()
  const code = sp.get('t') || (sp.get('own') ? 'OWN' : sp.get('full') ? 'FULL' : 'ST-01')
  const mode: Mode = code === 'OWN' ? 'own' : code === 'FULL' ? 'full' : 'template'

  const [design, setDesign] = useState<Design | null>(null)
  const [name, setName] = useState('')
  const [data, setData] = useState<CardData>({})
  const [sideKey, setSideKey] = useState<'front' | 'back'>('front')
  const [selected, setSelected] = useState<string | null>(null)
  const [guides, setGuides] = useState(true)
  const [paperId, setPaperId] = useState<string>('standard')
  const [qty, setQty] = useState(500)
  const [agree, setAgree] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notFound, setNotFound] = useState(false)
  const [, force] = useState(0)
  const files = useRef<{ logo?: File; front?: File; back?: File; fullFront?: File; fullBack?: File }>({})
  const [fullNames, setFullNames] = useState<{ front?: string; back?: string }>({})

  /* ---------- Эхлүүлэх: ноорог → загвар ---------- */
  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const raw = localStorage.getItem(DRAFT)
        const d: Draft | null = raw ? JSON.parse(raw) : null
        if (d && d.code === code && d.design) {
          setDesign(d.design); setData(d.data || {}); setPaperId(d.paper || 'standard'); setQty(d.qty || 500)
          setName(code === 'OWN' ? 'Өөрийн дэвсгэр' : code === 'FULL' ? 'Бэлэн дизайн' : '')
          if (code !== 'OWN' && code !== 'FULL') getDesign(code).then((r) => alive && r && setName(r.name))
          return
        }
      } catch { /* ноорог эвдэрсэн */ }
      if (mode === 'own') { setDesign(fromPreset('left')); setName('Өөрийн дэвсгэр'); return }
      if (mode === 'full') { setDesign({ front: { bg: null, bgColor: '#ffffff', els: [] }, back: { bg: null, bgColor: '#ffffff', els: [] } }); setName('Бэлэн дизайн'); return }
      const r = await getDesign(code)
      if (!alive) return
      if (!r) { setNotFound(true); return }
      setDesign(clone(r.design)); setName(r.name)
    })()
    return () => { alive = false }
  }, [code, mode])

  // ноорог хадгалах (нэвтрэх рүү шилжсэн ч алдахгүй)
  useEffect(() => {
    if (!design) return
    const t = setTimeout(() => {
      try {
        const safe = { ...data, logo: data.logo?.startsWith('blob:') ? undefined : data.logo }
        const des = JSON.parse(JSON.stringify(design, (_k, v) => (typeof v === 'string' && v.startsWith('blob:') ? null : v)))
        localStorage.setItem(DRAFT, JSON.stringify({ code, mode, design: des, data: safe, paper: paperId, qty } satisfies Draft))
      } catch { /* хэт том (лого) — алгасна */ }
    }, 400)
    return () => clearTimeout(t)
  }, [design, data, paperId, qty, code, mode])

  const side: Side | null = design ? (sideKey === 'back' ? design.back : design.front) : null
  const setSide = useCallback((fn: (s: Side) => Side) => {
    setDesign((d) => {
      if (!d) return d
      const cur = sideKey === 'back' ? d.back : d.front
      if (!cur) return d
      return sideKey === 'back' ? { ...d, back: fn(cur) } : { ...d, front: fn(cur) }
    })
  }, [sideKey])
  const changeEl = (el: El) => setSide((s) => ({ ...s, els: s.els.map((e) => (e.id === el.id ? el : e)) }))
  const deleteEl = (id: string) => { setSide((s) => ({ ...s, els: s.els.filter((e) => e.id !== id) })); setSelected(null) }
  const selectedEl = side?.els.find((e) => e.id === selected) || null

  // зургийн хэмжээ мэдэгдмэгц шалгалтыг шинэчилнэ
  useEffect(() => {
    const urls = [design?.front.bg, design?.back?.bg, data.logo].filter(Boolean) as string[]
    Promise.all(urls.map(loadImage)).then(() => force((n) => n + 1))
  }, [design?.front.bg, design?.back?.bg, data.logo])

  const issues = useMemo(() => {
    if (!design || mode === 'full') return []
    try { return checkDesign(design, data, imageSize, (el, v) => measureText(el, v)) } catch { return [] }
  }, [design, data, mode])
  const errors = issues.filter((i) => i.level === 'error')

  const paper = PAPERS.find((p) => p.id === paperId) || PAPERS[0]
  const line = lineFor(paper, qty, 'bizcard')
  const priced = priceLine(line)
  const pieces = qty <= 200 ? 200 : qty <= 500 ? 500 : Math.ceil(qty / 1000) * 1000

  /* ---------- Мэдээлэл ---------- */
  const keys = design ? usedKeys(design) : new Set<string>()
  const missing = FIELDS.filter((f) => !keys.has(f.key))
  const addField = (k: FieldKey) => {
    if (!design) return
    const s = design.front
    const texts = s.els.filter((e): e is TextEl => e.kind === 'text')
    const last = texts.reduce<TextEl | null>((a, e) => (!a || e.y > a.y ? e : a), null)
    const base = texts.find((e) => e.key === 'phone') || last
    const y = Math.min(TRIM.h - 8, (last?.y ?? 10) + 4.2)
    const el: TextEl = {
      id: uid(), kind: 'text', key: k, x: base?.x ?? 6, y, w: base?.w ?? 50, size: base?.size ?? 7.5,
      font: base?.font || 'Montserrat', weight: 400, color: base?.color || '#1f2937', align: base?.align || 'left',
      icon: FIELDS.find((f) => f.key === k)?.icon || null,
    }
    setDesign({ ...design, front: { ...s, els: [...s.els, el] } })
    setSideKey('front')
    setSelected(el.id)
  }
  const ensureQr = (v: string) => {
    setData((d) => ({ ...d, qr: v }))
    if (!design || !v) return
    const has = [design.front, design.back].some((s) => s?.els.some((e) => e.kind === 'qr'))
    if (!has) {
      const target = design.back && design.back.els.length < 3 ? 'back' : 'front'
      const el: El = target === 'back' ? { id: uid(), kind: 'qr', x: 36, y: 12, w: 18, color: '#000000', bg: '#ffffff' } : { id: uid(), kind: 'qr', x: 68, y: 33, w: 16, color: '#000000', bg: '#ffffff' }
      setDesign((d) => d && (target === 'back' ? { ...d, back: { ...d.back!, els: [...d.back!.els, el] } } : { ...d, front: { ...d.front, els: [...d.front.els, el] } }))
    }
  }

  const onLogo = async (f?: File) => {
    setError('')
    if (!f) return
    if (!/^image\/(png|jpe?g|webp)$/.test(f.type)) return setError('Лого PNG, JPG эсвэл WEBP байх ёстой. AI, PDF, SVG файлаа захиалгын тэмдэглэлд дурдаж илгээж болно.')
    if (f.size > MAX_FILE) return setError('Файл 10MB-аас ихгүй байх ёстой.')
    files.current.logo = f
    const url = f.size < 1.5e6 ? await readAsDataUrl(f) : URL.createObjectURL(f)
    setData((d) => ({ ...d, logo: url }))
    if (design && ![design.front, design.back].some((s) => s?.els.some((e) => e.kind === 'logo'))) {
      setDesign({ ...design, front: { ...design.front, els: [...design.front.els, { id: uid(), kind: 'logo', x: 6, y: 5, w: 22, h: 9, align: 'left' }] } })
    }
  }

  const onBg = async (which: 'front' | 'back', f?: File) => {
    setError('')
    if (!f || !design) return
    if (!/^image\/(png|jpe?g|webp)$/.test(f.type)) return setError('Дэвсгэр PNG, JPG эсвэл WEBP зураг байх ёстой (PDF бол «Бэлэн дизайн оруулах»-ыг ашиглана уу).')
    if (f.size > MAX_FILE) return setError('Файл 10MB-аас ихгүй байх ёстой.')
    files.current[which] = f
    const url = URL.createObjectURL(f)
    const im = await loadImage(url)
    const dark = im ? await averageDark(im) : false
    let next: Design = which === 'back' ? { ...design, back: { ...(design.back || { bgColor: '#ffffff', els: [] }), bg: url } } : { ...design, front: { ...design.front, bg: url } }
    if (mode === 'own' && which === 'front') next = restyle(next, dark ? { ink: '#ffffff', accent: '#facc15' } : { ink: '#1f2937', accent: '#0b5cff' })
    setDesign(next)
    setSideKey(which)
  }

  const onFull = async (which: 'front' | 'back', f?: File) => {
    setError('')
    if (!f || !design) return
    if (!/^(image\/(png|jpe?g|webp)|application\/pdf)$/.test(f.type)) return setError('PDF, PNG, JPG эсвэл WEBP файл оруулна уу.')
    if (f.size > MAX_FILE) return setError('Файл 10MB-аас ихгүй байх ёстой. Илүү том бол үнийн санал хэсгээр илгээнэ үү.')
    files.current[which === 'front' ? 'fullFront' : 'fullBack'] = f
    setFullNames((n) => ({ ...n, [which]: f.name }))
    if (f.type !== 'application/pdf') {
      const url = URL.createObjectURL(f)
      await loadImage(url)
      setDesign((d) => d && (which === 'back' ? { ...d, back: { bg: url, bgColor: '#ffffff', els: [] } } : { ...d, front: { bg: url, bgColor: '#ffffff', els: [] } }))
    }
    setSideKey(which)
  }

  /* ---------- Захиалах ---------- */
  const order = async () => {
    if (!design || !priced) return
    setError('')
    if (!getToken()) {
      router.push(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`)
      return
    }
    if (mode === 'full' && !files.current.fullFront && !design.front.bg) return setError('Нүүр талын файлаа оруулна уу.')
    try {
      const tag = Date.now().toString(36)
      const ext = (f: File) => (f.name.split('.').pop() || 'jpg').toLowerCase()
      let printUrl = ''
      let backUrl = ''
      let thumbUrl = ''
      const done: Design = clone(design)
      // өөрийн дэвсгэр, лого — эх файлыг хадгална (дахин засах, үйлдвэрт)
      setBusy('Файл хуулж байна…')
      for (const w of ['front', 'back'] as const) {
        const f = files.current[w]
        const s = done[w]
        if (f && s?.bg?.startsWith('blob:')) s.bg = await uploadFile(f, `bizcard-bg-${tag}-${w}.${ext(f)}`)
      }
      const logoUrl = files.current.logo ? await uploadFile(files.current.logo, `bizcard-logo-${tag}.${ext(files.current.logo)}`) : data.logo && !data.logo.startsWith('data:') && !data.logo.startsWith('blob:') ? data.logo : ''

      const { buildPdf, buildThumb } = await import('@/lib/bizcard/pdf')
      const pdfFront = mode === 'full' && files.current.fullFront?.type === 'application/pdf'
      if (pdfFront) {
        printUrl = await uploadFile(files.current.fullFront!, `business-card-${tag}-front.pdf`)
        if (files.current.fullBack) backUrl = await uploadFile(files.current.fullBack, `business-card-${tag}-back.${ext(files.current.fullBack)}`)
      } else {
        setBusy('Хэвлэлийн PDF бэлтгэж байна…')
        const pdfDesign = mode === 'full' && !files.current.fullBack && !design.back?.bg ? { ...design, back: null } : design
        const pdf = await buildPdf(pdfDesign, data)
        setBusy('Хэвлэлийн файл хуулж байна…')
        printUrl = await uploadFile(pdf, `business-card-${tag}.pdf`)
      }
      const thumb = await buildThumb(design, data).catch(() => null)
      if (thumb) thumbUrl = await uploadFile(thumb, `bizcard-thumb-${tag}.jpg`).catch(() => '')

      setBusy('Сагсанд нэмж байна…')
      const type = getType('bizcard')
      const l = lineFor(paper, qty, `bizcard-${tag}`)
      const p = priceLine(l)
      if (!type || !p) throw new Error('Үнийн мэдээлэл олдсонгүй.')
      const product = await apiFetch<{ id?: string; data?: { id: string } }>('/products/bizcard', { auth: false }).catch(() => null)
      const productId = product?.id || product?.data?.id
      const c = cartItemFor(type, l, p, productId)
      const cleanData = { ...data, logo: logoUrl || undefined }
      const specs = {
        ...c.item.specs,
        business_card: {
          source: 'designer-v2', template: code, template_name: name, mode, paper: paper.name, pieces,
          data: cleanData, design: { ...done, front: { ...done.front }, back: done.back },
          print_file_url: printUrl, back_file_url: backUrl || null, thumb_url: thumbUrl || null, logo_url: logoUrl || null,
          size: `${TRIM.w}×${TRIM.h} мм, bleed 3 мм`,
        },
      }
      const label = `Нэрийн хуудас (${name || 'өөрийн загвар'}) — ${paper.name}, ${pieces.toLocaleString('en-US')}ш`
      const item = { ...c.item, id: `${c.item.id}:${tag}`, name: label, image: thumbUrl || c.item.image, specs }
      addToCart(item, c.qty)
      notifyCartAdded({ ...c.added, name: label, image: thumbUrl || c.added.image })
      if (productId) await apiFetch('/cart/items', { method: 'POST', body: { product_id: productId, quantity: c.qty, unit_price: c.item.price, specs } }).catch(() => null)
      try { localStorage.removeItem(DRAFT) } catch { /* */ }
      router.push('/checkout?source=cart')
    } catch (e) {
      setError((e as Error).message || 'Алдаа гарлаа. Дахин оролдоно уу.')
    } finally {
      setBusy('')
    }
  }

  if (notFound) {
    return (
      <main className="mx-auto max-w-xl px-5 py-20 text-center">
        <p className="text-[15px] text-gray-700">Загвар олдсонгүй эсвэл идэвхгүй болсон байна.</p>
        <Link href="/business-cards" className="mt-4 inline-block rounded-full bg-blue-700 px-5 py-2.5 text-[14px] font-medium text-white">Загварууд руу буцах</Link>
      </main>
    )
  }
  if (!design || !side) return <div className="flex min-h-[60vh] items-center justify-center gap-2 text-gray-500"><Loader2 className="h-5 w-5 animate-spin" /> Ачаалж байна…</div>

  const dataKeys = FIELDS.filter((f) => keys.has(f.key))
  const textColor = (design.front.els.find((e): e is TextEl => e.kind === 'text' && e.key === 'name') || design.front.els.find((e): e is TextEl => e.kind === 'text'))?.color || '#1f2937'
  const accent = design.front.els.find((e): e is TextEl => e.kind === 'text' && e.key === 'title')?.color || '#0b5cff'
  const font = design.front.els.find((e): e is TextEl => e.kind === 'text')?.font || 'Montserrat'

  return (
    <main className="min-h-screen bg-[#F4F6FA] pb-16">
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link href="/business-cards" className="inline-flex items-center gap-1 text-[13px] text-gray-500 hover:text-gray-900"><ArrowLeft className="h-4 w-4" /> Бүх загвар</Link>
            <h1 className="mt-1 text-[22px] font-semibold tracking-[-0.01em] text-gray-900 sm:text-[26px]">Нэрийн хуудас бүтээх</h1>
            <p className="text-[13px] text-gray-500">{name} · {TRIM.w}×{TRIM.h} мм · харагдаж буй нь яг хэвлэгдэнэ</p>
          </div>
          <ol className="hidden items-center gap-2 text-[12.5px] text-gray-500 md:flex">
            {['Мэдээлэл', 'Шалгах', 'Захиалах'].map((s, i) => (
              <li key={s} className="flex items-center gap-2"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-white font-semibold text-blue-700 shadow-sm">{i + 1}</span>{s}{i < 2 && <span className="text-gray-300">—</span>}</li>
            ))}
          </ol>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[380px_1fr]">
          {/* ---------- Зүүн: мэдээлэл ---------- */}
          <aside className="space-y-4">
            {mode === 'full' ? (
              <section className="rounded-2xl bg-white p-5 shadow-sm">
                <h2 className="text-[15px] font-semibold text-gray-900">Бэлэн дизайнаа оруулах</h2>
                <p className="mt-1 text-[12.5px] leading-5 text-gray-500">96×61 мм (тал бүр 3 мм нэмэлт дэвсгэртэй), CMYK, 300 dpi. Текст, логоо ирмэгээс 4 мм дотор байрлуулаарай. PDF, PNG, JPG — 10MB хүртэл.</p>
                {(['front', 'back'] as const).map((w) => (
                  <label key={w} className="mt-3 flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-gray-300 p-3 hover:border-blue-500">
                    <FileUp className="h-5 w-5 text-blue-700" />
                    <span className="min-w-0 flex-1 text-[13px]">
                      <b className="block text-gray-900">{w === 'front' ? 'Нүүр тал' : 'Ар тал (заавал биш)'}</b>
                      <span className="block truncate text-gray-500">{fullNames[w] || 'Файл сонгох'}</span>
                    </span>
                    <input type="file" accept="application/pdf,image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => onFull(w, e.target.files?.[0])} />
                  </label>
                ))}
              </section>
            ) : (
              <>
                <section className="rounded-2xl bg-white p-5 shadow-sm">
                  <h2 className="text-[15px] font-semibold text-gray-900">1. Таны мэдээлэл</h2>
                  <div className="mt-3 space-y-2.5">
                    {dataKeys.map((f) => (
                      <label key={f.key} className="block">
                        <span className="mb-1 block text-[12.5px] text-gray-600">{f.label}{f.req && <span className="text-red-500"> *</span>}</span>
                        {f.key === 'address'
                          ? <textarea rows={2} className={input} placeholder={f.ph} value={data[f.key] || ''} onChange={(e) => setData((d) => ({ ...d, [f.key]: e.target.value }))} />
                          : <input className={input} type={f.type || 'text'} placeholder={f.ph} value={data[f.key] || ''} onChange={(e) => setData((d) => ({ ...d, [f.key]: e.target.value }))} />}
                      </label>
                    ))}
                  </div>
                  {missing.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {missing.map((f) => (
                        <button key={f.key} onClick={() => addField(f.key)} className={`${chip} border-dashed border-gray-300 text-gray-600 hover:border-blue-500 hover:text-blue-700`}><Plus className="mr-0.5 inline h-3 w-3" />{f.label}</button>
                      ))}
                    </div>
                  )}
                </section>

                <section className="rounded-2xl bg-white p-5 shadow-sm">
                  <h2 className="text-[15px] font-semibold text-gray-900">2. Лого, QR код</h2>
                  <div className="mt-3 flex items-center gap-3">
                    <label className="flex flex-1 cursor-pointer items-center gap-3 rounded-xl border border-dashed border-gray-300 p-3 hover:border-blue-500">
                      {data.logo
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={data.logo} alt="" className="h-10 w-14 object-contain" />
                        : <ImagePlus className="h-5 w-5 text-blue-700" />}
                      <span className="text-[13px] text-gray-700">{data.logo ? 'Лого солих' : 'Лого оруулах'}<span className="block text-[11.5px] text-gray-500">Тунгалаг дэвсгэртэй PNG хамгийн сайн</span></span>
                      <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => onLogo(e.target.files?.[0])} />
                    </label>
                    {data.logo && <button className="rounded-lg p-2 text-gray-400 hover:bg-red-50 hover:text-red-600" title="Лого хасах" onClick={() => { files.current.logo = undefined; setData((d) => ({ ...d, logo: undefined })) }}><Trash2 className="h-4 w-4" /></button>}
                  </div>
                  <label className="mt-3 block">
                    <span className="mb-1 flex items-center gap-1 text-[12.5px] text-gray-600"><QrCode className="h-3.5 w-3.5" /> QR кодонд орох холбоос</span>
                    <input className={input} placeholder="https://facebook.com/… эсвэл вэб сайт" value={data.qr || ''} onChange={(e) => ensureQr(e.target.value)} />
                  </label>
                </section>

                <section className="rounded-2xl bg-white p-5 shadow-sm">
                  <h2 className="flex items-center gap-1.5 text-[15px] font-semibold text-gray-900"><Layers className="h-4 w-4" /> 3. Загвар, өнгө</h2>
                  <p className="mt-3 text-[12.5px] text-gray-600">Байрлал</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {PRESETS.map((p) => (
                      <button key={p.id} onClick={() => { setDesign(applyPreset(design, p.id)); setSelected(null) }} className={`${chip} border-gray-200 text-gray-700 hover:border-blue-500`}>{p.name}</button>
                    ))}
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <label className="text-[12.5px] text-gray-600">Текстийн өнгө
                      <div className="mt-1 flex gap-1.5">
                        {['#111827', '#ffffff', '#1e3a8a', '#7c2d12'].map((c) => (
                          <button key={c} onClick={() => setDesign(restyle(design, { ink: c }))} className={`h-7 w-7 rounded-full border ${textColor === c ? 'ring-2 ring-blue-600 ring-offset-1' : 'border-gray-300'}`} style={{ background: c }} />
                        ))}
                        <input type="color" className="h-7 w-7 cursor-pointer rounded-full" value={textColor} onChange={(e) => setDesign(restyle(design, { ink: e.target.value }))} />
                      </div>
                    </label>
                    <label className="text-[12.5px] text-gray-600">Онцлох өнгө
                      <div className="mt-1 flex gap-1.5">
                        {['#0b5cff', '#dc2626', '#059669', '#d4af37'].map((c) => (
                          <button key={c} onClick={() => setDesign(restyle(design, { accent: c }))} className={`h-7 w-7 rounded-full border ${accent === c ? 'ring-2 ring-blue-600 ring-offset-1' : 'border-gray-300'}`} style={{ background: c }} />
                        ))}
                        <input type="color" className="h-7 w-7 cursor-pointer rounded-full" value={accent} onChange={(e) => setDesign(restyle(design, { accent: e.target.value }))} />
                      </div>
                    </label>
                  </div>
                  <label className="mt-3 block text-[12.5px] text-gray-600">Фонт
                    <select className={`${input} mt-1`} value={font} onChange={(e) => setDesign(restyle(design, { font: e.target.value }))}>
                      {FONTS.map((f) => <option key={f.name} value={f.name}>{f.name}</option>)}
                    </select>
                  </label>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    {(['front', 'back'] as const).map((w) => (
                      <label key={w} className={`flex cursor-pointer items-center gap-2 rounded-xl border p-2.5 text-[12.5px] hover:border-blue-500 ${mode === 'own' && w === 'front' && !design.front.bg ? 'border-blue-500 bg-blue-50 text-blue-800' : 'border-gray-200 text-gray-700'}`}>
                        <Upload className="h-4 w-4 shrink-0" />
                        {w === 'front' ? 'Нүүр дэвсгэр' : 'Ар дэвсгэр'}
                        <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => onBg(w, e.target.files?.[0])} />
                      </label>
                    ))}
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-[12.5px] text-gray-600">
                    Дэвсгэр өнгө ({sideKey === 'front' ? 'нүүр' : 'ар'})
                    <input type="color" value={side.bgColor} onChange={(e) => setSide((s) => ({ ...s, bgColor: e.target.value }))} />
                    {side.bg && <button className="text-red-600 underline" onClick={() => setSide((s) => ({ ...s, bg: null }))}>зургийг хасах</button>}
                  </div>
                  <p className="mt-2 text-[11.5px] leading-5 text-gray-500">Өөрийн дэвсгэр: 1150×720 px-ээс том, текстгүй зураг. Ирмэгийн 3 мм тайрагдана.</p>
                </section>
              </>
            )}
          </aside>

          {/* ---------- Баруун: харагдац, шалгалт, захиалга ---------- */}
          <section className="space-y-4">
            <div className="rounded-2xl bg-white p-4 shadow-sm sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex rounded-full bg-gray-100 p-1 text-[13px]">
                  {(['front', 'back'] as const).map((w) => (
                    <button key={w} onClick={() => { setSideKey(w); setSelected(null) }} className={`rounded-full px-4 py-1.5 ${sideKey === w ? 'bg-white font-medium text-gray-900 shadow-sm' : 'text-gray-500'}`}>
                      {w === 'front' ? 'Нүүр' : 'Ар'}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-3 text-[12.5px] text-gray-600">
                  {sideKey === 'back' && mode !== 'full' && (
                    design.back
                      ? <button className="text-gray-500 underline" onClick={() => { setDesign({ ...design, back: null }); setSideKey('front') }}>Ар талыг хоосон үлдээх</button>
                      : null
                  )}
                  <label className="flex items-center gap-1.5"><input type="checkbox" checked={guides} onChange={(e) => setGuides(e.target.checked)} /> Тайралтын шугам</label>
                </div>
              </div>
              {sideKey === 'back' && !design.back ? (
                <div className="flex aspect-[96/61] w-full flex-col items-center justify-center gap-3 rounded-md border border-dashed border-gray-300 bg-gray-50 text-[13px] text-gray-500">
                  Ар тал хоосон (зөвхөн нүүр хэвлэнэ)
                  <button className="inline-flex items-center gap-1 rounded-full bg-blue-700 px-4 py-2 text-white" onClick={() => setDesign({ ...design, back: fromPreset('left', { tone: isDark(design.front.bgColor) ? 'dark' : 'light', bgColor: design.front.bgColor }).back })}><Plus className="h-4 w-4" /> Ар тал нэмэх</button>
                </div>
              ) : mode === 'full' && !side.bg ? (
                <div className="flex aspect-[96/61] w-full items-center justify-center rounded-md border border-dashed border-gray-300 bg-gray-50 px-6 text-center text-[13px] text-gray-500">
                  {fullNames[sideKey] ? `${fullNames[sideKey]} — PDF файлыг манай эх бэлтгэлийн ажилтан шалгаж, асуудал байвал холбогдоно.` : 'Зүүн талаас файлаа оруулна уу.'}
                </div>
              ) : (
                <div className="mx-auto max-w-[760px]">
                  <CardCanvas
                    side={side}
                    data={data}
                    selected={selected}
                    onSelect={mode === 'full' ? undefined : setSelected}
                    onChange={changeEl}
                    movable={(e) => e.kind === 'text' || e.kind === 'logo' || e.kind === 'qr'}
                    guides={guides}
                  />
                  {guides && (
                    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-gray-500">
                      <span><span className="mr-1 inline-block h-2 w-3 border border-red-500 align-middle" />Тайралт</span>
                      <span><span className="mr-1 inline-block h-2 w-3 border border-dashed border-sky-500 align-middle" />Текст, лого энэ дотор</span>
                      <span>Цайвар хүрээ тайрагдаж хаягдана</span>
                    </p>
                  )}
                </div>
              )}
              {selectedEl && (selectedEl.kind === 'text' || selectedEl.kind === 'logo' || selectedEl.kind === 'qr') && (
                <div className="mx-auto mt-4 max-w-[760px]">
                  <ElementPanel el={selectedEl} onChange={changeEl} onDelete={() => deleteEl(selectedEl.id)} />
                </div>
              )}
            </div>

            {/* Шалгалт */}
            <div className="rounded-2xl bg-white p-5 shadow-sm">
              <h2 className="text-[15px] font-semibold text-gray-900">Хэвлэхээс өмнө шалгах</h2>
              {issues.length === 0 ? (
                <p className="mt-2 flex items-center gap-2 text-[13px] text-green-700"><Check className="h-4 w-4" /> Асуудал илрээгүй.</p>
              ) : (
                <ul className="mt-2 space-y-1.5">
                  {issues.map((i, n) => (
                    <li key={n} className={`flex gap-2 text-[13px] ${i.level === 'error' ? 'text-red-700' : 'text-amber-700'}`}>
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{i.text}
                    </li>
                  ))}
                </ul>
              )}
              <ul className="mt-3 list-disc space-y-1 pl-5 text-[12.5px] text-gray-500">
                <li>Нэр, утас, имэйлийн үсгийн алдааг дахин нягтлаарай — хэвлэсний дараа засах боломжгүй.</li>
                <li>Дэлгэцийн өнгө хэвлэлээс бага зэрэг ялгаатай байж болно.</li>
              </ul>
            </div>

            {/* Захиалга */}
            <div className="rounded-2xl bg-white p-5 shadow-sm">
              <h2 className="text-[15px] font-semibold text-gray-900">Цаас, тоо ширхэг</h2>
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                {PAPERS.map((p) => (
                  <button key={p.id} onClick={() => setPaperId(p.id)} className={`rounded-xl border p-3 text-left ${paperId === p.id ? 'border-blue-600 bg-blue-50 ring-1 ring-blue-600' : 'border-gray-200 hover:border-gray-300'}`}>
                    <span className="block text-[14px] font-medium text-gray-900">{p.name}</span>
                    <span className="block text-[12px] text-gray-500">{p.note}</span>
                  </button>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {QTYS.map((q) => {
                  const pr = priceLine(lineFor(paper, q, 'x'))
                  return (
                    <button key={q} onClick={() => setQty(q)} className={`rounded-xl border px-3 py-2 text-left ${qty === q ? 'border-blue-600 bg-blue-50 ring-1 ring-blue-600' : 'border-gray-200 hover:border-gray-300'}`}>
                      <span className="block text-[13.5px] font-medium text-gray-900">{q.toLocaleString('en-US')}ш</span>
                      {pr && <span className="block text-[11.5px] text-gray-500">{fmt(pr.inc)}</span>}
                    </button>
                  )
                })}
              </div>
              <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-gray-100 pt-4">
                <div>
                  <p className="text-[12.5px] text-gray-500">{paper.name} · {pieces.toLocaleString('en-US')} ширхэг · 2 тал өнгөт</p>
                  <p className="text-[26px] font-semibold tracking-tight text-gray-900">{priced ? fmt(priced.inc) : '—'}</p>
                  <p className="text-[11.5px] text-gray-500">НӨАТ орсон · хүргэлтийг дараагийн алхамд сонгоно</p>
                </div>
                <div className="w-full max-w-sm space-y-2">
                  <label className="flex items-start gap-2 text-[12.5px] text-gray-700">
                    <input type="checkbox" className="mt-0.5" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                    Би нүүр, ар талыг шалгасан. Мэдээлэл зөв бөгөөд харагдаж буйгаар хэвлүүлэхийг зөвшөөрч байна.
                  </label>
                  <button
                    onClick={order}
                    disabled={!!busy || !agree || errors.length > 0 || !priced}
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-blue-700 px-5 py-3 text-[15px] font-medium text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> {busy}</> : <><ShoppingCart className="h-4 w-4" /> Сагсанд нэмэх</>}
                  </button>
                  {errors.length > 0 && <p className="text-[12px] text-red-600">Дээрх улаан анхааруулгыг засна уу.</p>}
                </div>
              </div>
              {error && <p className="mt-3 rounded-xl bg-red-50 p-3 text-[13px] text-red-700">{error}</p>}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-gray-500">
              <span>Өөрөө хийхэд хэцүү байна уу? <Link href="/brief?product=bizcard" className="font-medium text-blue-700 underline">Манай дизайнераар хийлгэх</Link></span>
              <button className="inline-flex items-center gap-1 underline" onClick={() => { try { localStorage.removeItem(DRAFT) } catch { /* */ } window.location.reload() }}><RotateCcw className="h-3.5 w-3.5" /> Эхнээс нь эхлэх</button>
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}

/** Дэвсгэр бараан эсэх (текстийн өнгийг автоматаар сонгох) */
async function averageDark(im: HTMLImageElement) {
  try {
    const c = document.createElement('canvas')
    c.width = 24; c.height = 16
    const x = c.getContext('2d')!
    x.drawImage(im, 0, 0, 24, 16)
    const d = x.getImageData(0, 0, 24, 16).data
    let sum = 0
    for (let i = 0; i < d.length; i += 4) sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]
    return sum / (d.length / 4) < 120
  } catch { return false }
}

export default function BizcardDesignPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-gray-500">Ачаалж байна…</div>}>
      <Editor />
    </Suspense>
  )
}
