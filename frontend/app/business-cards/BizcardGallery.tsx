'use client'

/**
 * Нэрийн хуудас — эхлэх 4 зам + засагддаг загваруудын каталог.
 * Шүүлтүүр нь Vistaprint-ийн бүтцээр (салбар, хэв маяг, өнгө, онцлог), өнгийг загвараас автоматаар таньна.
 * Давуу тал: «Таны мэдээллээр харах» — нэр, утас, логогоо нэг удаа оруулахад бүх загвар таны мэдээллээр харагдана.
 */
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { ArrowRight, Check, FileUp, ImagePlus, LayoutTemplate, Search, SlidersHorizontal, UserRound, X } from 'lucide-react'
import CardThumb from '@/components/bizcard/CardThumb'
import { listDesigns, starterRows } from '@/lib/bizcard/api'
import { SAMPLE, type CardData } from '@/lib/bizcard/design'
import { COLORS, EMPTY_FILTERS, FEATURES, INDUSTRIES, STYLES, applyFilters, colorName, facetCounts, industryName, rowColors, styleName, type Filters, type Row } from '@/lib/bizcard/taxonomy'
import { BIZCARD_COUNT, bizcardCodes, bizcardImg } from '@/lib/bizcard-templates'
import { CARD_KINDS, kindOf } from '@/lib/bizcard/kinds'
import { fmt, getType, typeFromPrice } from '@/lib/pricing'

const PAGE = 48
const MINE = 'bp_bizcard_preview_v1'

function readFilters(sp: URLSearchParams): Filters {
  return {
    q: sp.get('q') || '',
    industry: sp.get('industry') || '',
    style: sp.get('style') || '',
    colors: (sp.get('color') || '').split(',').filter(Boolean),
    features: (sp.get('feature') || '').split(',').filter(Boolean),
    sort: sp.get('sort') === 'new' ? 'new' : 'popular',
  }
}

export default function BizcardGallery() {
  const type = getType('bizcard')
  const from = type ? typeFromPrice(type) : null
  const sp = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const [rows, setRows] = useState<Row[]>(() => starterRows())
  const [f, setF] = useState<Filters>(() => readFilters(new URLSearchParams(sp.toString())))
  const [panel, setPanel] = useState(false)
  const [kind, setKind] = useState(() => kindOf(null, sp.get('kind')).id)
  const [mine, setMine] = useState<{ name: string; title: string; phone: string; logo?: string }>({ name: '', title: '', phone: '' })

  useEffect(() => {
    listDesigns().then((r) => setRows([...(r as Row[]), ...starterRows()]))
    try { const m = JSON.parse(localStorage.getItem(MINE) || 'null'); if (m) setMine((x) => ({ ...x, ...m, logo: undefined })) } catch { /* */ }
  }, [])

  // шүүлтүүрийг URL-д (хуваалцах, буцах товч, SEO)
  useEffect(() => {
    const q = new URLSearchParams()
    if (f.q) q.set('q', f.q)
    if (f.industry) q.set('industry', f.industry)
    if (f.style) q.set('style', f.style)
    if (f.colors.length) q.set('color', f.colors.join(','))
    if (f.features.length) q.set('feature', f.features.join(','))
    if (f.sort !== 'popular') q.set('sort', f.sort)
    if (kind !== 'business') q.set('kind', kind)
    const next = q.toString()
    if (next !== sp.toString()) router.replace(`${pathname}${next ? `?${next}` : ''}${typeof window !== 'undefined' ? window.location.hash : ''}`, { scroll: false })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f, kind])

  useEffect(() => {
    try { localStorage.setItem(MINE, JSON.stringify({ name: mine.name, title: mine.title, phone: mine.phone })) } catch { /* */ }
  }, [mine.name, mine.title, mine.phone])

  const K = kindOf(null, kind)
  const kindRows = useMemo(() => rows.filter((r) => (r.kind || 'business') === kind), [rows, kind])
  const kindCount = useMemo(() => Object.fromEntries(CARD_KINDS.map((k) => [k.id, rows.filter((r) => (r.kind || 'business') === k.id).length])), [rows])
  const shown = useMemo(() => applyFilters(kindRows, f), [kindRows, f])
  const counts = useMemo(() => facetCounts(kindRows, f), [kindRows, f])
  const preview: CardData = useMemo(() => {
    const base = { ...SAMPLE, ...kindOf(null, kind).sample }
    if (!mine.name && !mine.phone && !mine.title && !mine.logo) return base
    return { ...base, name: mine.name || base.name, title: mine.title || base.title, phone: mine.phone || base.phone, logo: mine.logo }
  }, [mine, kind])
  const active = !!(f.q || f.industry || f.style || f.colors.length || f.features.length)
  const toggle = (k: 'colors' | 'features', v: string) => setF((x) => ({ ...x, [k]: x[k].includes(v) ? x[k].filter((y) => y !== v) : [...x[k], v] }))

  const allPaths = [
    { href: '#templates', icon: LayoutTemplate, t: 'Загвараас эхлэх', d: 'Мэдээллээ бөглөөд шууд захиална' },
    { href: `/business-cards/design?own=1${kind !== 'business' ? `&kind=${kind}` : ''}`, icon: ImagePlus, t: 'Өөрийн дэвсгэрээр', d: 'Зургаа оруулаад текстээ нэмнэ' },
    { href: `/business-cards/design?full=1${kind !== 'business' ? `&kind=${kind}` : ''}`, icon: FileUp, t: 'Бэлэн дизайн оруулах', d: 'PDF, JPG файлаа шууд хэвлүүлнэ' },
    { href: '#designer', icon: UserRound, t: 'Дизайнераар хийлгэх', d: `${BIZCARD_COUNT} загвараас сонгоно` },
  ]
  const paths = kind === 'business' ? allPaths : [...allPaths.slice(0, 3), { href: '/dashboard/customer/catalogs?new=prepress&kind=card', icon: UserRound, t: 'Дизайнерт даатгах', d: 'Бичвэр, логогоо өгөөд хийлгэнэ' }]

  const filterPanel = (
    <div className="space-y-5 text-[13px]">
      <label className="relative block">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} placeholder="Хайх: барилга, хар, тансаг…" className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-9 pr-3 outline-none focus:border-blue-600" />
      </label>
      <Facet title="Салбар">
        <Opt on={!f.industry} label="Бүгд" onClick={() => setF({ ...f, industry: '' })} />
        {INDUSTRIES.filter((x) => counts.industry[x.id] || f.industry === x.id).map((x) => (
          <Opt key={x.id} on={f.industry === x.id} label={x.name} n={counts.industry[x.id]} onClick={() => setF({ ...f, industry: f.industry === x.id ? '' : x.id })} />
        ))}
      </Facet>
      <Facet title="Хэв маяг">
        <Opt on={!f.style} label="Бүгд" onClick={() => setF({ ...f, style: '' })} />
        {STYLES.filter((x) => counts.style[x.id] || f.style === x.id).map((x) => (
          <Opt key={x.id} on={f.style === x.id} label={x.name} n={counts.style[x.id]} onClick={() => setF({ ...f, style: f.style === x.id ? '' : x.id })} />
        ))}
      </Facet>
      <Facet title="Өнгө">
        <div className="flex flex-wrap gap-2">
          {COLORS.filter((x) => counts.colors[x.id] || f.colors.includes(x.id)).map((x) => (
            <button key={x.id} title={`${x.name} (${counts.colors[x.id]})`} onClick={() => toggle('colors', x.id)}
              className={`relative h-8 w-8 rounded-full border ${f.colors.includes(x.id) ? 'ring-2 ring-blue-600 ring-offset-2' : 'border-gray-300'}`} style={{ background: x.hex }}>
              {f.colors.includes(x.id) && <Check className={`absolute inset-0 m-auto h-4 w-4 ${['white', 'cream', 'yellow'].includes(x.id) ? 'text-gray-900' : 'text-white'}`} />}
            </button>
          ))}
        </div>
      </Facet>
      <Facet title="Онцлог">
        {FEATURES.map((x) => (
          <label key={x.id} className="flex cursor-pointer items-center justify-between gap-2 py-1 text-gray-700">
            <span className="flex items-center gap-2"><input type="checkbox" checked={f.features.includes(x.id)} onChange={() => toggle('features', x.id)} />{x.name}</span>
            <span className="text-[11.5px] text-gray-400">{counts.features[x.id]}</span>
          </label>
        ))}
      </Facet>
      {active && <button onClick={() => setF({ ...EMPTY_FILTERS, sort: f.sort })} className="text-[12.5px] text-blue-700 underline">Шүүлтүүрийг арилгах</button>}
    </div>
  )

  return (
    <main className="min-h-screen bg-[#F4F6FA]">
      <section className="mx-auto max-w-7xl px-5 pb-6 pt-10 md:pt-14">
        <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-blue-700">Нэрийн хуудас ба бүх төрлийн карт · 90×55 мм</p>
        <h1 className="mt-2 max-w-3xl text-[30px] font-semibold leading-[1.1] tracking-[-0.02em] text-gray-900 md:text-[44px]">Нэрийн хуудас, бэлгийн карт, урамшууллын карт — хэдхэн минутад</h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-[1.6] text-gray-600">
          Нэг дор {CARD_KINDS.length} төрлийн карт: нэрийн хуудас, бэлгийн карт, тамганы карт, хөнгөлөлт, гишүүнчлэл, цаг товлох, танилцуулга тараах, талархлын карт, мөн QR-тэй урилга.
          Загвараа сонгоод мэдээллээ оруулахад хэвлэлд бэлэн файл автоматаар гарна. Дэлгэц дээр харагдаж буй нь яг хэвлэгдэнэ.
          {from && <> Үнэ {fmt(from.inc)}-с (НӨАТ орсон).</>}
        </p>

        {/* Картын төрөл */}
        <div className="mt-6 flex gap-2.5 overflow-x-auto pb-1 md:grid md:grid-cols-8 md:overflow-visible">
          {CARD_KINDS.map((k) => (
            <button key={k.id} onClick={() => { setKind(k.id); setF({ ...EMPTY_FILTERS, sort: f.sort }) }}
              className={`flex min-w-[140px] flex-col items-start gap-1 rounded-2xl border p-3 text-left transition md:min-w-0 ${kind === k.id ? 'border-blue-600 bg-white shadow-md ring-1 ring-blue-600' : 'border-transparent bg-white/70 hover:bg-white hover:shadow'}`}>
              <span className="text-[22px] leading-none">{k.emoji}</span>
              <span className="text-[13px] font-semibold leading-tight text-gray-900">{k.name}</span>
              <span className="text-[11.5px] leading-4 text-gray-500">{k.hint}</span>
              <span className="mt-auto text-[11px] font-medium text-blue-700">{kindCount[k.id] || 0} загвар</span>
            </button>
          ))}
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          {paths.map((p) => (
            <Link key={p.t} href={p.href} className="group flex flex-col gap-3 rounded-2xl bg-white p-4 transition hover:shadow-md">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-blue-700"><p.icon className="h-5 w-5" /></span>
              <span>
                <span className="block text-[14.5px] font-medium text-gray-900">{p.t}</span>
                <span className="block text-[12.5px] leading-5 text-gray-500">{p.d}</span>
              </span>
              <ArrowRight className="mt-auto h-4 w-4 text-blue-700 transition group-hover:translate-x-0.5" />
            </Link>
          ))}
        </div>
      </section>

      <section id="templates" className="mx-auto max-w-7xl scroll-mt-20 px-5 pb-12">
        {/* Таны мэдээллээр харах */}
        {kind === 'business' && <div className="mb-5 rounded-2xl bg-white p-4">
          <p className="text-[14px] font-medium text-gray-900">Бүх загварыг өөрийн мэдээллээр харах <span className="font-normal text-gray-500">— нэр, утас, логогоо нэг удаа оруулна</span></p>
          <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
            <input className="rounded-xl border border-gray-200 px-3 py-2 text-[14px] outline-none focus:border-blue-600" placeholder="Овог нэр" value={mine.name} onChange={(e) => setMine({ ...mine, name: e.target.value })} />
            <input className="rounded-xl border border-gray-200 px-3 py-2 text-[14px] outline-none focus:border-blue-600" placeholder="Албан тушаал" value={mine.title} onChange={(e) => setMine({ ...mine, title: e.target.value })} />
            <input className="rounded-xl border border-gray-200 px-3 py-2 text-[14px] outline-none focus:border-blue-600" placeholder="Утас" value={mine.phone} onChange={(e) => setMine({ ...mine, phone: e.target.value })} />
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-gray-300 px-3 py-2 text-[13px] text-gray-700 hover:border-blue-500">
              {mine.logo
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={mine.logo} alt="" className="h-6 w-10 object-contain" />
                : <ImagePlus className="h-4 w-4" />}
              {mine.logo ? 'Лого солих' : 'Лого'}
              <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { const x = e.target.files?.[0]; if (x) setMine({ ...mine, logo: URL.createObjectURL(x) }) }} />
            </label>
          </div>
        </div>}

        <div className="grid gap-6 lg:grid-cols-[250px_1fr]">
          <aside className="hidden lg:block">
            <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto rounded-2xl bg-white p-4">{filterPanel}</div>
          </aside>

          <div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[22px] font-semibold tracking-[-0.01em] text-gray-900">{K.emoji} {K.name}</h2>
                <p className="text-[13px] text-gray-500">{shown.length} загвар · {K.uses} · текст, өнгө, чимэглэлийг нь сольж болно · хулганаа барихад ар тал харагдана</p>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => setPanel(true)} className="flex items-center gap-1.5 rounded-full border border-gray-300 bg-white px-3.5 py-2 text-[13px] lg:hidden"><SlidersHorizontal className="h-4 w-4" /> Шүүлтүүр</button>
                <select value={f.sort} onChange={(e) => setF({ ...f, sort: e.target.value as Filters['sort'] })} className="rounded-full border border-gray-300 bg-white px-3 py-2 text-[13px]">
                  <option value="popular">Санал болгох</option>
                  <option value="new">Шинэ</option>
                </select>
              </div>
            </div>

            {active && (
              <div className="mb-4 flex flex-wrap gap-1.5">
                {f.q && <Chip label={`«${f.q}»`} onX={() => setF({ ...f, q: '' })} />}
                {f.industry && <Chip label={industryName(f.industry)} onX={() => setF({ ...f, industry: '' })} />}
                {f.style && <Chip label={styleName(f.style)} onX={() => setF({ ...f, style: '' })} />}
                {f.colors.map((c) => <Chip key={c} label={colorName(c)} onX={() => toggle('colors', c)} />)}
                {f.features.map((c) => <Chip key={c} label={FEATURES.find((x) => x.id === c)?.name || c} onX={() => toggle('features', c)} />)}
              </div>
            )}

            {shown.length === 0 ? (
              <div className="rounded-2xl bg-white p-10 text-center text-[14px] text-gray-500">
                Ийм загвар одоогоор алга. <button className="text-blue-700 underline" onClick={() => setF(EMPTY_FILTERS)}>Бүх загварыг харах</button> эсвэл <Link className="text-blue-700 underline" href="/business-cards/design?own=1">өөрийн дэвсгэрээр</Link> эхлээрэй.
              </div>
            ) : (
              <ul className="grid grid-cols-2 gap-4 md:grid-cols-3">
                {shown.map((r) => (
                  <li key={r.code}>
                    <Link href={`/business-cards/design?t=${encodeURIComponent(r.code)}${kind !== 'business' ? `&kind=${kind}` : ''}`} className="group block rounded-2xl bg-white p-3 transition hover:shadow-lg">
                      <span className="relative block">
                        <CardThumb side={r.design.front} data={preview} size={r.design.size} />
                        {r.design.back && r.design.back.els.length > 0 && (
                          <span className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                            <CardThumb side={r.design.back} data={preview} size={r.design.size} />
                          </span>
                        )}
                      </span>
                      <span className="mt-3 flex items-start justify-between gap-2">
                        <span className="min-w-0">
                          <span className="block truncate text-[13.5px] font-medium text-gray-900">{r.name}</span>
                          <span className="block truncate text-[11.5px] text-gray-500">{[industryName(r.industry), styleName(r.style)].filter(Boolean).join(' · ') || r.category}</span>
                        </span>
                        <span className="flex shrink-0 gap-0.5 pt-1">
                          {rowColors(r).map((c) => <span key={c} title={colorName(c)} className="h-3 w-3 rounded-full border border-gray-300" style={{ background: COLORS.find((x) => x.id === c)?.hex }} />)}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {panel && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog">
          <button className="absolute inset-0 bg-black/40" aria-label="Хаах" onClick={() => setPanel(false)} />
          <div className="absolute inset-y-0 right-0 w-[86%] max-w-sm overflow-y-auto bg-white p-5">
            <div className="mb-4 flex items-center justify-between">
              <p className="text-[16px] font-semibold">Шүүлтүүр</p>
              <button onClick={() => setPanel(false)} aria-label="Хаах"><X className="h-5 w-5" /></button>
            </div>
            {filterPanel}
            <button onClick={() => setPanel(false)} className="mt-6 w-full rounded-full bg-blue-700 py-3 text-[14px] font-medium text-white">{shown.length} загвар харах</button>
          </div>
        </div>
      )}

      {kind === 'business' && <LegacyGallery />}
    </main>
  )
}

function Facet({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-[11.5px] font-semibold uppercase tracking-wide text-gray-500">{title}</p>
      <div className="space-y-0.5">{children}</div>
    </div>
  )
}
function Opt({ on, label, n, onClick }: { on: boolean; label: string; n?: number; onClick: () => void }) {
  return (
    <button onClick={onClick} className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left ${on ? 'bg-blue-50 font-medium text-blue-800' : 'text-gray-700 hover:bg-gray-50'}`}>
      <span>{label}</span>{n != null && <span className="text-[11.5px] text-gray-400">{n}</span>}
    </button>
  )
}
function Chip({ label, onX }: { label: string; onX: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1 text-[12.5px] text-blue-800">
      {label}<button onClick={onX} aria-label="Хасах"><X className="h-3.5 w-3.5" /></button>
    </span>
  )
}

/** Дизайнер бэлтгэдэг 389 загвар (текст нь зурган дотроо — онлайнаар засах боломжгүй) */
function LegacyGallery() {
  const [q, setQ] = useState('')
  const [shown, setShown] = useState(PAGE)
  const digits = q.replace(/\D/g, '')
  const list = digits ? bizcardCodes.filter((c) => c.slice(6).includes(digits) || Number(c.slice(6)) === Number(digits)) : bizcardCodes
  return (
    <section id="designer" className="mx-auto max-w-7xl scroll-mt-20 px-5 pb-16">
      <div className="rounded-3xl bg-white p-5 md:p-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-[22px] font-semibold tracking-[-0.01em] text-gray-900">Дизайнераар хийлгэх — {BIZCARD_COUNT} загвар</h2>
            <p className="mt-1 max-w-2xl text-[13px] text-gray-500">Загвараа сонгоод мэдээлэл, логогоо өгнө. Эх бэлтгэлийг манай дизайнер хийж, танд батлуулсны дараа хэвлэнэ.</p>
          </div>
          <label className="relative min-w-[220px]">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input value={q} onChange={(e) => { setQ(e.target.value); setShown(PAGE) }} inputMode="numeric" placeholder="Код: 125"
              className="w-full rounded-full border border-gray-200 py-2.5 pl-10 pr-4 text-[14px] outline-none focus:border-gray-900" />
          </label>
        </div>
        {list.length === 0 ? (
          <p className="mt-6 text-center text-[14px] text-gray-500">«{q}» кодтой загвар олдсонгүй. 001–{BIZCARD_COUNT} хооронд код оруулна уу.</p>
        ) : (
          <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4">
            {list.slice(0, shown).map((code) => (
              <li key={code}>
                <Link href={`/business-cards/${code}`} className="group block overflow-hidden rounded-2xl bg-gray-50 transition-shadow hover:shadow-lg">
                  <span className="block aspect-square overflow-hidden bg-gray-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={bizcardImg(code)} alt={`Нэрийн хуудасны загвар ${code}`} loading="lazy" decoding="async" width={720} height={720}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                  </span>
                  <span className="flex items-center justify-between gap-2 px-3 py-2.5">
                    <span className="text-[13px] font-medium tracking-[0.02em] text-gray-900">{code}</span>
                    <span className="flex items-center gap-1 text-[12px] text-blue-700">Сонгох <ArrowRight className="h-3.5 w-3.5" /></span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {shown < list.length && (
          <div className="mt-8 text-center">
            <button type="button" onClick={() => setShown((n) => n + PAGE)} className="rounded-full border border-gray-300 bg-white px-7 py-3 text-[14px] font-medium text-gray-900 hover:border-gray-900">
              Цааш үзэх ({list.length - shown} үлдсэн)
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
