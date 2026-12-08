'use client'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useMemo, useState } from 'react'
import { ArrowRight, Check, ChevronDown, MessageSquareText, MousePointerClick, PenLine, Printer, Search, Sparkles } from 'lucide-react'
import TplThumb from '@/components/tpl/TplThumb'
import BrandPanel from '@/components/tpl/BrandPanel'
import { CAT_META, TPL_GROUPS } from '@/lib/tpl/catalog'
import { EMPTY_BRAND, PALETTES, SIZES, catOf, hasBrand, printCats, readBrand, saveBrand, sizeKeyOf, specsOf, type Brand } from '@/lib/tpl/engine'

const PAGE = 24
const ACCENT = '#D9531F'

export default function TplGallery() {
  const sp = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const cats = useMemo(() => printCats(), [])
  const cat = catOf(sp.get('cat') || '') ? sp.get('cat')! : 'flyer'
  const C = catOf(cat)!
  const sizeKey = sizeKeyOf(C, sp.get('size') || undefined)
  const [pal, setPal] = useState('')
  const [q, setQ] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const [brand, setBrand] = useState<Brand>(() => (typeof window === 'undefined' ? EMPTY_BRAND : readBrand()))
  const [brandOpen, setBrandOpen] = useState(false)
  const [saveErr, setSaveErr] = useState(false)

  const changeBrand = (b: Brand) => { setBrand(b); setSaveErr(!saveBrand(b)) }

  const go = (c: string, size?: string) => {
    const p = new URLSearchParams()
    p.set('cat', c)
    if (size) p.set('size', size)
    setLimit(PAGE)
    setPal('')
    router.replace(`${pathname}?${p.toString()}`, { scroll: false })
  }

  const specs = specsOf(cat)
  const pals = [...new Set(specs.map((s) => s.pal))].filter((p) => PALETTES[p])
  const shown = specs.filter((s) => !pal || s.pal === pal)
  const M = CAT_META[cat]
  const group = TPL_GROUPS.find((g) => g.cats.includes(cat)) || TPL_GROUPS[0]
  const branded = hasBrand(brand)
  const size = SIZES[sizeKey]
  const wide = size.w / size.h > 1.5
  const total = useMemo(() => cats.reduce((s, c) => s + specsOf(c.id).length, 0), [cats])
  const found = q.trim() ? cats.filter((c) => c.name.toLowerCase().includes(q.trim().toLowerCase())) : []

  return (
    <main className="min-h-screen bg-[#F7F7F5] text-gray-900">
      <section className="mx-auto max-w-7xl px-5 pb-6 pt-8">
        <h1 className="text-[28px] font-extrabold leading-tight md:text-[38px]">Тараах материал, бланкаа өөрөө хялбархан бэлд</h1>
        <p className="mt-2 max-w-3xl text-[16px] text-gray-600">
          Флаер, брошур, албан бланк, урилга, шошго, баннер — {total.toLocaleString('mn-MN')} бэлэн загвар. Мэдээллээ нэг удаа бичихэд бүх загварт орж, хэвлэлд бэлэн файл автоматаар гарна.
        </p>
        <ol className="mt-5 grid gap-3 sm:grid-cols-3">
          {[
            { i: MousePointerClick, t: '1. Загвар сонго', d: 'Төрөл, хэмжээ, өнгөө сонгоно' },
            { i: PenLine, t: '2. Мэдээллээ бич', d: 'Нэр, утас, лого, зургаа оруулна' },
            { i: Printer, t: '3. Хэвлүүл', d: 'Тоо ширхэгээ сонгоод захиална' },
          ].map((s) => (
            <li key={s.t} className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm">
              <s.i className="h-6 w-6 shrink-0" style={{ color: ACCENT }} />
              <div><div className="font-bold">{s.t}</div><div className="text-[14px] text-gray-500">{s.d}</div></div>
            </li>
          ))}
        </ol>
        <Link href="/brief" className="mt-4 inline-flex items-center gap-2 text-[15px] font-semibold text-gray-700 underline decoration-dotted underline-offset-4 hover:text-gray-900">
          <MessageSquareText className="h-4 w-4" /> Цаг байхгүй юу? Юу хэлэхээ бичээд өгөхөд манай дизайнер хийнэ
        </Link>
      </section>

      {/* Миний мэдээлэл */}
      <section className="mx-auto max-w-7xl px-5">
        <div className="rounded-2xl border border-gray-200 bg-white">
          <button onClick={() => setBrandOpen((v) => !v)} className="flex w-full items-center justify-between gap-3 p-4 text-left">
            <span className="flex items-center gap-2 font-bold">
              <Sparkles className="h-5 w-5" style={{ color: ACCENT }} />
              {branded ? 'Миний мэдээлэл бүх загварт орсон' : 'Мэдээлэл, логогоо нэг удаа оруулаад бүх загварт хар'}
              {branded && <Check className="h-4 w-4 text-green-600" />}
            </span>
            <ChevronDown className={`h-5 w-5 transition ${brandOpen ? 'rotate-180' : ''}`} />
          </button>
          {brandOpen && (
            <div className="border-t border-gray-100 p-4">
              <BrandPanel brand={brand} onChange={changeBrand} />
              {saveErr && <p className="mt-2 text-[13px] text-amber-700">Зураг хэт том тул энэ хөтөчид хадгалагдсангүй — жижиг зураг оруулна уу.</p>}
            </div>
          )}
        </div>
      </section>

      {/* Ангилал */}
      <section className="mx-auto max-w-7xl px-5 pt-6">
        <div className="flex flex-wrap items-center gap-2">
          {TPL_GROUPS.map((g) => (
            <button key={g.id} onClick={() => go(g.cats[0])}
              className={`shrink-0 rounded-full px-4 py-2 text-[15px] font-semibold ${g.id === group.id ? 'text-white' : 'bg-white text-gray-700 ring-1 ring-gray-200'}`}
              style={g.id === group.id ? { background: ACCENT } : undefined}>
              {g.name}
            </button>
          ))}
          <label className="relative ml-auto w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Хайх: дугтуй, хуанли…" className="w-full rounded-full border border-gray-200 bg-white py-2 pl-9 pr-3 text-[14px] outline-none focus:border-gray-400" />
            {found.length > 0 && (
              <div className="absolute z-10 mt-1 w-full overflow-hidden rounded-xl bg-white shadow-lg ring-1 ring-gray-200">
                {found.slice(0, 8).map((c) => <button key={c.id} onClick={() => { setQ(''); go(c.id) }} className="block w-full px-3 py-2 text-left text-[14px] hover:bg-gray-50">{CAT_META[c.id]?.emoji} {c.name}</button>)}
              </div>
            )}
          </label>
        </div>
        <p className="mt-2 text-[14px] text-gray-500">{group.hint}</p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
          {group.cats.filter((id) => catOf(id)).map((id) => {
            const c = catOf(id)!
            const on = id === cat
            const s = SIZES[c.size]
            return (
              <button key={id} onClick={() => go(id)}
                className="rounded-xl bg-white p-3 text-left ring-1 ring-gray-200 transition hover:ring-gray-300"
                style={on ? { boxShadow: `0 0 0 2px ${ACCENT}` } : undefined}>
                <div className="text-[22px]">{CAT_META[id]?.emoji || '🖨️'}</div>
                <div className="mt-1 text-[14px] font-bold leading-tight">{c.name}</div>
                {s?.mm && <div className="text-[12px] text-gray-500">{s.mm[0]}×{s.mm[1]} мм</div>}
              </button>
            )
          })}
        </div>
      </section>

      {/* Төлөвлөх жагсаалт, хэмжээ, өнгө */}
      <section className="mx-auto max-w-7xl px-5 pt-6">
        {M && (
          <div className="rounded-2xl bg-white p-4 ring-1 ring-gray-200">
            <div className="text-[15px] font-bold">{C.name}: юу юу оруулах вэ?</div>
            <ul className="mt-2 grid gap-1 text-[14px] text-gray-700 sm:grid-cols-2">
              {M.plan.map((p) => <li key={p} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />{p}</li>)}
            </ul>
          </div>
        )}
        {(C.sizes || []).length > 1 && (
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="self-center text-[13px] font-semibold text-gray-500">Хэмжээ:</span>
            {(C.sizes || []).filter((k) => SIZES[k]).map((k) => (
              <button key={k} onClick={() => go(cat, k)} className={`rounded-full px-3 py-1.5 text-[13px] ring-1 ${k === sizeKey ? 'bg-gray-900 text-white ring-gray-900' : 'bg-white ring-gray-200'}`}>{SIZES[k].label}</button>
            ))}
          </div>
        )}
        {!brand.useColors && pals.length > 1 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button onClick={() => setPal('')} className={`rounded-full px-3 py-1.5 text-[13px] font-semibold ring-1 ${!pal ? 'bg-gray-900 text-white ring-gray-900' : 'bg-white ring-gray-200'}`}>Бүх өнгө</button>
            {pals.map((p) => {
              const P = PALETTES[p]
              return (
                <button key={p} onClick={() => setPal(p === pal ? '' : p)} title={P.name || p} className={`flex items-center gap-1 rounded-full bg-white px-2.5 py-1.5 ring-1 ${pal === p ? 'ring-2 ring-gray-900' : 'ring-gray-200'}`}>
                  <span className="h-3.5 w-3.5 rounded-full" style={{ background: P.a1 }} />
                  <span className="h-3.5 w-3.5 rounded-full" style={{ background: P.a2 }} />
                </button>
              )
            })}
          </div>
        )}
      </section>

      {/* Загварууд */}
      <section className="mx-auto max-w-7xl px-5 pb-16 pt-4">
        <p className="mb-3 text-[14px] text-gray-500">{shown.length} загвар</p>
        <div className={`grid gap-4 ${wide ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'}`}>
          {shown.slice(0, limit).map((s) => (
            <Link key={s.id} href={`/zagvar/${cat}/${encodeURIComponent(s.id)}?size=${sizeKey}`} className="group rounded-2xl bg-white p-3 ring-1 ring-gray-200 transition hover:-translate-y-0.5 hover:shadow-lg">
              <div className="flex items-center justify-center rounded-xl bg-gray-100 p-3">
                <div className="w-full shadow-sm" style={{ maxWidth: size.h > size.w * 1.6 ? '55%' : '100%' }}>
                  <TplThumb spec={s} sizeKey={sizeKey} brand={brand} />
                </div>
              </div>
              <div className="mt-2 flex items-center gap-1 text-[13px] font-semibold opacity-70 transition group-hover:opacity-100" style={{ color: ACCENT }}>Засах <ArrowRight className="h-3.5 w-3.5" /></div>
            </Link>
          ))}
        </div>
        {shown.length > limit && (
          <div className="mt-6 text-center">
            <button onClick={() => setLimit((n) => n + PAGE * 2)} className="rounded-full bg-white px-6 py-3 text-[15px] font-semibold ring-1 ring-gray-300 hover:ring-gray-400">
              Цааш үзэх ({shown.length - limit})
            </button>
          </div>
        )}
      </section>
    </main>
  )
}
