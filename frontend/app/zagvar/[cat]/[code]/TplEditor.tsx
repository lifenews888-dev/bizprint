'use client'
/**
 * Хялбар загварчлагч: Prinity-ийн загварыг брэндийн мэдээллээр бөглөх, текст/зураг засах, өнгө, фонт, хэмжээ сонгох →
 * хэвлэлийн PDF (тал бүр 3 мм bleed) → барааны хуудсанд эх файлтайгаар шилжиж тоо ширхэгээ сонгон захиална.
 */
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Check, Download, Eye, EyeOff, ImagePlus, ListChecks, Loader2, Palette, Printer, RotateCcw, Store, Type } from 'lucide-react'
import BrandPanel from '@/components/tpl/BrandPanel'
import { getToken } from '@/lib/api'
import { uploadPrintFile } from '@/lib/print-upload'
import { CAT_META, PENDING_ARTWORK } from '@/lib/tpl/catalog'
import {
  EMPTY_BRAND, EMPTY_EDITS, FONT_PAIRS, PALETTES, SIZES, applyEdits, build, buildPdf, catOf, drawBuilt, fontsReady, hitLayer, layerKey, prepare,
  readBrand, saveBrand, sizeKeyOf, specById, type Brand, type Edits, type Layer,
} from '@/lib/tpl/engine'
import { readImage } from '@/lib/tpl/image'

const ACCENT = '#D9531F'
type Tab = 'info' | 'text' | 'style' | 'plan'
type Draft = { edits: Edits; pal?: string; font?: string }

export default function TplEditor({ cat, code }: { cat: string; code: string }) {
  const router = useRouter()
  const sp = useSearchParams()
  const C = catOf(cat)
  const spec = useMemo(() => (C ? specById(cat, decodeURIComponent(code)) : undefined), [C, cat, code])
  const M = CAT_META[cat]
  const draftKey = `bp-tpl-draft:${cat}:${code}`

  const [sizeKey, setSizeKey] = useState(() => (C ? sizeKeyOf(C, sp.get('size') || undefined) : 'a4'))
  const [brand, setBrand] = useState<Brand>(() => (typeof window === 'undefined' ? EMPTY_BRAND : readBrand()))
  const [draft, setDraft] = useState<Draft>(() => {
    if (typeof window === 'undefined') return { edits: EMPTY_EDITS }
    try { return JSON.parse(localStorage.getItem(draftKey) || 'null') || { edits: EMPTY_EDITS } } catch { return { edits: EMPTY_EDITS } }
  })
  const [fonts, setFonts] = useState(false)
  const [page, setPage] = useState(0)
  const [tab, setTab] = useState<Tab>('info')
  const [sel, setSel] = useState(-1)
  const [busy, setBusy] = useState<'' | 'pdf' | 'order'>('')
  const [msg, setMsg] = useState('')
  const canvas = useRef<HTMLCanvasElement>(null)
  const wrap = useRef<HTMLDivElement>(null)

  useEffect(() => { void fontsReady().then(() => setFonts(true)) }, [])
  useEffect(() => { saveBrand(brand) }, [brand])
  useEffect(() => { try { localStorage.setItem(draftKey, JSON.stringify(draft)) } catch { setMsg('Ноорог хадгалах зай дүүрсэн — зургаа жижиг хэмжээтэй оруулна уу.') } }, [draft, draftKey])

  // Загвар: фонт ачаалсны дараа үүсгэнэ (текстийн хэмжилт зөв гарна)
  const base = useMemo(() => (spec && fonts ? build(spec, sizeKey, brand, { pal: draft.pal, font: draft.font }) : null), [spec, fonts, sizeKey, brand, draft.pal, draft.font])
  const built = useMemo(() => (base ? applyEdits(base, draft.edits) : null), [base, draft.edits])

  useEffect(() => {
    if (!built || !canvas.current || !wrap.current) return
    let live = true
    const draw = () => {
      if (!live || !canvas.current || !wrap.current) return
      const cs = getComputedStyle(wrap.current)
      const inner = wrap.current.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
      const ar = built.size.h / built.size.w
      const w = Math.min(inner, (window.innerHeight * 0.72) / ar)
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      drawBuilt(canvas.current, built, page, { widthPx: w * dpr })
      canvas.current.style.width = `${w}px`
      canvas.current.style.height = `${w * ar}px`
    }
    draw()
    void prepare(built).then(draw)
    window.addEventListener('resize', draw)
    return () => { live = false; window.removeEventListener('resize', draw) }
  }, [built, page])

  if (!C || !spec) return (
    <main className="mx-auto max-w-xl px-5 py-20 text-center">
      <p className="text-[18px] font-bold">Загвар олдсонгүй</p>
      <Link href="/zagvar" className="mt-4 inline-block font-semibold underline">Бүх загвар руу буцах</Link>
    </main>
  )
  if (!built || !base) return <main className="flex min-h-[60vh] items-center justify-center gap-2 text-gray-500"><Loader2 className="h-5 w-5 animate-spin" /> Загварыг бэлдэж байна…</main>

  const setEdits = (f: (e: Edits) => Edits) => setDraft((d) => ({ ...d, edits: f(d.edits) }))
  const pg = base.pages[page] || base.pages[0]
  const editable = pg.layers.map((l, i) => ({ l, i, k: layerKey(page, i, l) })).filter(({ l }) => l.type === 'text' || l.type === 'image')

  const pick = (ev: React.MouseEvent<HTMLCanvasElement>) => {
    const r = ev.currentTarget.getBoundingClientRect()
    const i = hitLayer(built, page, (ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.height)
    if (i < 0) { setSel(-1); return }
    // засварласан хуудасны индексийг суурь загварынх руу (нуусан давхаргуудыг алгасахгүйгээр) буцаана
    const l = built.pages[page].layers[i]
    const bi = pg.layers.findIndex((x) => x.id === l.id)
    setSel(bi)
    setTab('text')
    setTimeout(() => document.getElementById(`f-${bi}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 50)
  }

  const onImg = async (k: string, f?: File) => {
    if (!f) return
    try { const { url } = await readImage(f); setEdits((e) => ({ ...e, img: { ...e.img, [k]: url } })) } catch (e) { setMsg(e instanceof Error ? e.message : 'Зураг оруулахад алдаа гарлаа') }
  }
  const toggleHide = (k: string) => setEdits((e) => ({ ...e, hide: e.hide.includes(k) ? e.hide.filter((x) => x !== k) : [...e.hide, k] }))

  const title = `${C.name} — ${built.name}`
  const download = async () => {
    setBusy('pdf'); setMsg('')
    try {
      const blob = await buildPdf(built, title)
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `BizPrint-${cat}-${Date.now()}.pdf`
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 4000)
    } catch { setMsg('PDF үүсгэхэд алдаа гарлаа.') } finally { setBusy('') }
  }
  const order = async () => {
    if (!getToken()) { router.push(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`); return }
    setBusy('order'); setMsg('')
    try {
      const blob = await buildPdf(built, title)
      const up = await uploadPrintFile(new File([blob], `${cat}-${Date.now()}.pdf`, { type: 'application/pdf' }))
      const mm = built.size.mm
      const note = `Бэлэн загвар: ${C.name}, ${mm ? `${mm[0]}×${mm[1]} мм` : built.size.label}${built.pages.length > 1 ? `, ${built.pages.length} тал` : ''} · ${spec.id}`
      sessionStorage.setItem(PENDING_ARTWORK, JSON.stringify({ product: M?.product || 'brochure', files: [up], note, template: spec.id, at: Date.now() }))
      router.push(`/product/${M?.product || 'brochure'}${M?.code ? `?code=${M.code}` : ''}#artwork`)
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Захиалгад шилжихэд алдаа гарлаа.'); setBusy('') }
  }
  const reset = () => { if (confirm('Текст, зургийн бүх засварыг арилгаж загварыг анхны байдалд нь буцаах уу?')) { setDraft({ edits: EMPTY_EDITS }); setSel(-1) } }

  const TABS: { id: Tab; label: string; icon: typeof Type }[] = [
    { id: 'info', label: 'Мэдээлэл', icon: Store },
    { id: 'text', label: 'Текст, зураг', icon: Type },
    { id: 'style', label: 'Өнгө, хэмжээ', icon: Palette },
    { id: 'plan', label: 'Юу оруулах', icon: ListChecks },
  ]
  const pals = [...new Set([spec.pal, ...Object.keys(PALETTES)])].filter((p) => PALETTES[p]).slice(0, 24)

  return (
    <main className="min-h-screen bg-[#F3F3F1] text-gray-900">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-5 py-4">
        <Link href={`/zagvar?cat=${cat}&size=${sizeKey}`} className="inline-flex items-center gap-1 text-[15px] font-semibold text-gray-600 hover:text-gray-900"><ArrowLeft className="h-4 w-4" /> Загварууд</Link>
        <div className="min-w-0">
          <h1 className="truncate text-[18px] font-extrabold">{M?.emoji} {C.name}</h1>
          <p className="text-[13px] text-gray-500">{built.size.label}{built.pages.length > 1 ? ` · ${built.pages.length} тал` : ''} · хэвлэлийн файлд тал бүр 3 мм илүүдэл (bleed) нэмэгдэнэ</p>
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          <button onClick={reset} className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-[14px] font-semibold ring-1 ring-gray-200"><RotateCcw className="h-4 w-4" /> Анхны байдал</button>
          <button onClick={download} disabled={!!busy} className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-[14px] font-semibold ring-1 ring-gray-200 disabled:opacity-50">
            {busy === 'pdf' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} PDF татах
          </button>
          <button onClick={order} disabled={!!busy} className="inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-[15px] font-bold text-white disabled:opacity-60" style={{ background: ACCENT }}>
            {busy === 'order' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />} Хэвлүүлэх
          </button>
        </div>
      </div>
      {msg && <p className="mx-auto mb-3 max-w-7xl px-5"><span className="block rounded-xl bg-amber-50 p-3 text-[14px] text-amber-800">{msg}</span></p>}

      <div className="mx-auto grid max-w-7xl gap-5 px-5 pb-16 lg:grid-cols-[1fr_420px]">
        <section className="min-w-0">
          {built.pages.length > 1 && (
            <div className="mb-3 flex flex-wrap gap-2">
              {built.pages.map((p, i) => (
                <button key={i} onClick={() => { setPage(i); setSel(-1) }} className={`rounded-full px-4 py-1.5 text-[14px] font-semibold ${page === i ? 'bg-gray-900 text-white' : 'bg-white ring-1 ring-gray-200'}`}>
                  {i === 0 ? 'Нүүр тал' : i === 1 && built.pages.length === 2 ? 'Ар тал' : `${i + 1}-р тал`}
                </button>
              ))}
            </div>
          )}
          <div ref={wrap} className="flex justify-center rounded-2xl bg-[#E6E6E2] p-4 md:p-8">
            <canvas ref={canvas} onClick={pick} className="cursor-pointer bg-white shadow-xl" />
          </div>
          <p className="mt-2 text-[13px] text-gray-500">Текст, зураг дээр дарахад баруун талд засах талбар нь нээгдэнэ.</p>
        </section>

        <aside className="min-w-0 rounded-2xl bg-white ring-1 ring-gray-200 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
          <div className="sticky top-0 z-10 grid grid-cols-4 border-b border-gray-100 bg-white">
            {TABS.map((t) => (
              <button key={t.id} onClick={() => setTab(t.id)} className={`flex flex-col items-center gap-1 px-1 py-3 text-[12px] font-semibold ${tab === t.id ? 'text-gray-900' : 'text-gray-400'}`} style={tab === t.id ? { boxShadow: `inset 0 -2px 0 ${ACCENT}` } : undefined}>
                <t.icon className="h-5 w-5" />{t.label}
              </button>
            ))}
          </div>

          <div className="p-4">
            {tab === 'info' && (
              <>
                <p className="mb-3 text-[14px] text-gray-600">Нэг удаа бөглөхөд загвар өөрөө байрлуулна — бусад загварт ч автоматаар орно.</p>
                <BrandPanel brand={brand} onChange={setBrand} compact />
              </>
            )}

            {tab === 'text' && (
              <div className="space-y-3">
                {editable.map(({ l, i, k }) => (
                  <Field key={k} id={`f-${i}`} l={l} k={k} active={sel === i} hidden={draft.edits.hide.includes(k)}
                    value={l.type === 'text' ? draft.edits.text[k] ?? l.text ?? '' : draft.edits.img[k] ?? l.src ?? ''}
                    onFocus={() => setSel(i)}
                    onText={(v) => setEdits((e) => ({ ...e, text: { ...e.text, [k]: v } }))}
                    onImg={(f) => onImg(k, f)}
                    onHide={() => toggleHide(k)} />
                ))}
                <p className="text-[13px] text-gray-500">Нэр, утас, лого зэргийг «Мэдээлэл» хэсэгт өөрчилбөл бүх загварт орно. Энд зөвхөн энэ загварыг засна.</p>
              </div>
            )}

            {tab === 'style' && (
              <div className="space-y-5">
                {(C.sizes || []).length > 1 && (
                  <div>
                    <div className="mb-2 text-[14px] font-bold">Хэмжээ</div>
                    <div className="flex flex-wrap gap-2">
                      {(C.sizes || []).filter((k) => SIZES[k]).map((k) => (
                        <button key={k} onClick={() => setSizeKey(k)} className={`rounded-full px-3 py-1.5 text-[13px] ring-1 ${k === sizeKey ? 'bg-gray-900 text-white ring-gray-900' : 'ring-gray-200'}`}>{SIZES[k].label}</button>
                      ))}
                    </div>
                  </div>
                )}
                <div>
                  <div className="mb-2 flex items-center justify-between text-[14px] font-bold">Өнгө {brand.useColors && <span className="text-[12px] font-normal text-gray-500">брэндийн өнгө идэвхтэй — «Мэдээлэл»-ээс унтраана</span>}</div>
                  <div className="grid grid-cols-6 gap-2">
                    {pals.map((p) => {
                      const P = PALETTES[p]
                      const on = (draft.pal || spec.pal) === p
                      return (
                        <button key={p} title={P.name || p} onClick={() => setDraft((d) => ({ ...d, pal: p === spec.pal ? undefined : p }))} disabled={brand.useColors}
                          className={`flex h-10 overflow-hidden rounded-lg ring-1 disabled:opacity-40 ${on ? 'ring-2 ring-gray-900' : 'ring-gray-200'}`}>
                          <span className="flex-1" style={{ background: P.a1 }} /><span className="flex-1" style={{ background: P.a2 }} /><span className="flex-1" style={{ background: P.ink }} />
                        </button>
                      )
                    })}
                  </div>
                </div>
                <div>
                  <div className="mb-2 text-[14px] font-bold">Фонт</div>
                  <div className="grid grid-cols-2 gap-2">
                    {FONT_PAIRS.map((f) => (
                      <button key={f.id} onClick={() => setDraft((d) => ({ ...d, font: f.id === spec.font ? undefined : f.id }))} className={`rounded-xl p-2 text-left text-[14px] ring-1 ${(draft.font || spec.font) === f.id ? 'ring-2 ring-gray-900' : 'ring-gray-200'}`}>
                        {f.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === 'plan' && M && (
              <div>
                <p className="text-[14px] text-gray-600">Захиалахаасаа өмнө эдгээрийг шалгаарай:</p>
                <ul className="mt-3 space-y-2 text-[14px]">
                  {M.plan.map((p) => <li key={p} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />{p}</li>)}
                </ul>
                <div className="mt-4 rounded-xl bg-gray-50 p-3 text-[13px] text-gray-600">
                  <b>Санаа:</b> хүн 3 секундэд гарчгийг, 10 секундэд утсыг тань олж харах ёстой. Текстээ цөөн, том байлга — дэлгэрэнгүйг вэб, QR-т үлдээ.
                </div>
                <Link href="/brief" className="mt-4 inline-flex items-center gap-1 text-[14px] font-semibold underline">Өөрөө хийх цаг алга? Дизайнерт даатгах</Link>
              </div>
            )}
          </div>
        </aside>
      </div>
    </main>
  )
}

function Field({ id, l, active, hidden, value, onFocus, onText, onImg, onHide }: {
  id: string; l: Layer; k: string; active: boolean; hidden: boolean; value: string
  onFocus: () => void; onText: (v: string) => void; onImg: (f?: File) => void; onHide: () => void
}) {
  return (
    <div id={id} className={`rounded-xl border p-3 ${active ? 'border-blue-500' : 'border-gray-200'} ${hidden ? 'opacity-60' : ''}`} onClick={onFocus}>
      <div className="mb-1.5 flex items-center justify-between text-[13px] font-semibold text-gray-600">
        {l.name || (l.type === 'image' ? 'Зураг' : 'Текст')}
        <button onClick={(e) => { e.stopPropagation(); onHide() }} className="flex items-center gap-1 font-normal text-gray-500 hover:text-gray-800">
          {hidden ? <><Eye className="h-3.5 w-3.5" /> Харуулах</> : <><EyeOff className="h-3.5 w-3.5" /> Нуух</>}
        </button>
      </div>
      {l.type === 'text' ? (
        <textarea value={value} disabled={hidden} rows={Math.min(5, Math.max(1, value.split('\n').length))} onChange={(e) => onText(e.target.value)} onFocus={onFocus}
          className="w-full resize-y rounded-lg border border-gray-200 px-3 py-2 text-[15px] outline-none focus:border-blue-500" />
      ) : (
        <div className="flex items-center gap-3">
          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-gray-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {value && <img src={value} alt="" className="h-full w-full object-cover" />}
          </div>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold text-white" style={{ background: ACCENT }}>
            <ImagePlus className="h-4 w-4" /> {value ? 'Солих' : 'Зураг оруулах'}
            <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { onImg(e.target.files?.[0]); e.target.value = '' }} />
          </label>
        </div>
      )}
    </div>
  )
}
