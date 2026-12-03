'use client'

/**
 * Нэрийн хуудас — эхлэх 4 зам (Vistaprint/MOO-гийн бүтэц):
 *   1) засагддаг загвараас сонгож өөрөө бөглөх  2) өөрийн дэвсгэр зураг оруулах
 *   3) бэлэн дизайн (PDF/зураг) оруулах          4) 389 загвараас сонгоод дизайнераар хийлгэх
 */
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, FileUp, ImagePlus, LayoutTemplate, Search, UserRound } from 'lucide-react'
import CardThumb from '@/components/bizcard/CardThumb'
import { listDesigns, starterRows } from '@/lib/bizcard/api'
import type { DesignRow } from '@/lib/bizcard/design'
import { BIZCARD_COUNT, bizcardCodes, bizcardImg } from '@/lib/bizcard-templates'
import { fmt, getType, typeFromPrice } from '@/lib/pricing'

const PAGE = 48

export default function BizcardGallery() {
  const type = getType('bizcard')
  const from = type ? typeFromPrice(type) : null
  const [rows, setRows] = useState<DesignRow[]>(() => starterRows())
  const [cat, setCat] = useState('')

  useEffect(() => {
    listDesigns().then((r) => setRows([...r, ...starterRows()]))
  }, [])
  const cats = useMemo(() => [...new Set(rows.map((r) => r.category))], [rows])
  const shownRows = rows.filter((r) => !cat || r.category === cat)

  const paths = [
    { href: '#templates', icon: LayoutTemplate, t: 'Загвараас эхлэх', d: 'Мэдээллээ бөглөөд шууд захиална' },
    { href: '/business-cards/design?own=1', icon: ImagePlus, t: 'Өөрийн дэвсгэрээр', d: 'Зургаа оруулаад текстээ нэмнэ' },
    { href: '/business-cards/design?full=1', icon: FileUp, t: 'Бэлэн дизайн оруулах', d: 'PDF, JPG файлаа шууд хэвлүүлнэ' },
    { href: '#designer', icon: UserRound, t: 'Дизайнераар хийлгэх', d: `${BIZCARD_COUNT} загвараас сонгоно` },
  ]

  return (
    <main className="min-h-screen bg-[#F4F6FA]">
      <section className="mx-auto max-w-6xl px-5 pb-6 pt-10 md:pt-14">
        <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-blue-700">Нэрийн хуудас · 90×55 мм</p>
        <h1 className="mt-2 max-w-3xl text-[30px] font-semibold leading-[1.1] tracking-[-0.02em] text-gray-900 md:text-[44px]">Нэрийн хуудсаа хэдхэн минутад бүтээ</h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-[1.6] text-gray-600">
          Загвараа сонгоод нэр, утас, логогоо оруулахад хэвлэлд бэлэн файл автоматаар гарна. Дэлгэц дээр харагдаж буй нь яг хэвлэгдэнэ.
          {from && <> Үнэ {fmt(from.inc)}-с (НӨАТ орсон).</>}
        </p>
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

      <section id="templates" className="mx-auto max-w-6xl scroll-mt-20 px-5 pb-12">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-[22px] font-semibold tracking-[-0.01em] text-gray-900">Өөрөө засах загварууд</h2>
            <p className="text-[13px] text-gray-500">Текст, өнгө, фонт, байрлалыг нь сольж болно</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {['', ...cats].map((c) => (
              <button key={c || 'all'} onClick={() => setCat(c)} className={`rounded-full border px-3 py-1.5 text-[12.5px] ${cat === c ? 'border-blue-700 bg-blue-700 text-white' : 'border-gray-200 bg-white text-gray-700 hover:border-gray-400'}`}>{c || 'Бүгд'}</button>
            ))}
          </div>
        </div>
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {shownRows.map((r) => (
            <li key={r.code}>
              <Link href={`/business-cards/design?t=${encodeURIComponent(r.code)}`} className="group block rounded-2xl bg-white p-3 transition hover:shadow-lg">
                {r.thumb_url
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={r.thumb_url} alt={r.name} loading="lazy" className="block aspect-[90/55] w-full rounded-[6px] object-cover shadow-[0_6px_18px_-8px_rgba(15,23,42,.35)]" />
                  : <CardThumb side={r.design.front} />}
                <span className="mt-3 flex items-center justify-between gap-2">
                  <span className="min-w-0">
                    <span className="block truncate text-[13.5px] font-medium text-gray-900">{r.name}</span>
                    <span className="block text-[11.5px] text-gray-500">{r.category}</span>
                  </span>
                  <span className="shrink-0 text-[12px] font-medium text-blue-700 opacity-80 group-hover:opacity-100">Засах →</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <LegacyGallery />
    </main>
  )
}

/** Дизайнер бэлтгэдэг 389 загвар (текст нь зурган дотроо — онлайнаар засах боломжгүй) */
function LegacyGallery() {
  const [q, setQ] = useState('')
  const [shown, setShown] = useState(PAGE)
  const digits = q.replace(/\D/g, '')
  const list = digits ? bizcardCodes.filter((c) => c.slice(6).includes(digits) || Number(c.slice(6)) === Number(digits)) : bizcardCodes
  return (
    <section id="designer" className="mx-auto max-w-6xl scroll-mt-20 px-5 pb-16">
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
