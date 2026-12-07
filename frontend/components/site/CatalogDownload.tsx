'use client'

/**
 * Бүтээгдэхүүний каталог / үнийн санал татах — нэвтэрсэн хэрэглэгч ганц товчоор сайтын хамгийн сүүлийн
 * каталогоор брэндийн PDF каталог авна, эсвэл сонирхсон бараагаа (нэрийн хуудас, брошур, энгэрийн тэмдэг…) сонгож үнийн санал гаргана.
 */
import { useEffect, useMemo, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { BookOpen, Check, Download, FileText, Loader2, LogIn } from 'lucide-react'
import { getToken } from '@/lib/api'
import { siteTree, buildSiteCatalog } from '@/lib/catalog/siteCatalog'
import type { CatalogTemplate } from '@/lib/catalog/types'
import { BLUE } from './blue'

const TEMPLATES: { id: CatalogTemplate; name: string; hint: string }[] = [
  { id: 'classic', name: 'Каталог', hint: 'Зурагтай, ангилал бүрт нээлтийн хуудастай' },
  { id: 'modern', name: 'Том зурагтай', hint: 'Цөөн бараа, тансаг харагдана' },
  { id: 'list', name: 'Үнийн жагсаалт', hint: 'Нягт, хурдан харьцуулах' },
]

export default function CatalogDownload() {
  const tree = useMemo(() => siteTree(), [])
  const all = useMemo(() => tree.flatMap((g) => g.items.map((p) => p.slug)), [tree])
  const [authed, setAuthed] = useState<boolean | null>(null)
  const [who, setWho] = useState('')
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [open, setOpen] = useState<string | null>(null)
  const [template, setTemplate] = useState<CatalogTemplate>('classic')
  const [prices, setPrices] = useState(true)
  const [forName, setForName] = useState('')
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')

  useEffect(() => {
    setAuthed(!!getToken())
    try {
      const u = JSON.parse(localStorage.getItem('user') || '{}')
      const n = u.company_name || u.company || u.full_name || u.name || ''
      setWho(n)
      setForName(n)
    } catch { /* */ }
  }, [])

  const toggle = (slugs: string[], on: boolean) =>
    setPicked((s) => {
      const n = new Set(s)
      slugs.forEach((x) => (on ? n.add(x) : n.delete(x)))
      return n
    })

  async function make(full: boolean) {
    const slugs = full ? all : [...picked]
    if (!slugs.length) return setErr('Дор хаяж нэг бараа сонгоно уу.')
    setErr('')
    setBusy('Каталог бэлтгэж байна…')
    try {
      const data = buildSiteCatalog({ slugs, template: full ? 'classic' : template, prices: full ? true : prices, forName: forName.trim(), full })
      const { buildCatalogPdf } = await import('@/lib/catalog/pdf')
      const { blob, pages } = await buildCatalogPdf(data, {
        url: 'https://bizprint.mn/shop',
        onProgress: (d, t) => setBusy(`Хуудас ${d}/${t} зурж байна…`),
      })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      const day = new Date().toISOString().slice(0, 10)
      a.download = `${full ? 'BizPrint-katalog' : 'BizPrint-une-sanal'}-${day}.pdf`
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(a.href), 20000)
      setBusy(`Бэлэн боллоо — ${pages} хуудас татагдлаа.`)
      setTimeout(() => setBusy(''), 4000)
    } catch (e) {
      setBusy('')
      setErr((e as Error).message || 'Каталог үүсгэхэд алдаа гарлаа.')
    }
  }

  if (authed === false) {
    return (
      <div className="mx-auto max-w-[640px] px-4 py-16 text-center">
        <BookOpen className="mx-auto h-12 w-12" style={{ color: BLUE }} />
        <h1 className="mt-4 text-[30px] font-semibold text-gray-900">Бүтээгдэхүүний каталог, үнийн санал</h1>
        <p className="mt-3 text-[16px] leading-7 text-gray-600">
          {all.length} бараа бүхий хамгийн сүүлийн каталогийг эсвэл зөвхөн сонирхсон бараагаа сонгож үнийн саналаа PDF-ээр татаарай. Татахын тулд нэвтэрнэ үү — бүртгэл үнэгүй.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/login?next=/catalog-download" className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-[15px] font-medium text-white" style={{ background: BLUE }}><LogIn className="h-4 w-4" /> Нэвтрэх</Link>
          <Link href="/register?next=/catalog-download" className="inline-flex items-center gap-2 rounded-full border border-gray-300 px-6 py-3 text-[15px] font-medium text-gray-800">Бүртгүүлэх</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-[1100px] px-4 pb-20 pt-8 sm:px-6">
      <h1 className="text-[32px] font-semibold tracking-tight text-gray-900">Бүтээгдэхүүний каталог, үнийн санал</h1>
      <p className="mt-2 max-w-[760px] text-[16px] leading-7 text-gray-600">
        Сайтын хамгийн сүүлийн үнэ, зурагаар брэндийн PDF каталог бүтээнэ. Бүх бараагаар нэг товчоор эсвэл зөвхөн сонирхсон бараагаараа үнийн санал гаргаарай.
      </p>

      <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-gray-200 bg-gradient-to-br from-orange-50 to-white p-5 sm:flex-row sm:items-center">
        <div className="flex-1">
          <p className="text-[18px] font-semibold text-gray-900">Бүх бүтээгдэхүүний каталог</p>
          <p className="text-[14px] text-gray-600">{all.length} бараа · {tree.length} ангилал · үнэ НӨАТ орсон · A4 PDF</p>
        </div>
        <button onClick={() => make(true)} disabled={!!busy} className="inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-[15px] font-medium text-white disabled:opacity-60" style={{ background: BLUE }}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Каталог татах
        </button>
      </div>
      {(busy || err) && <p className={`mt-3 rounded-xl p-3 text-[14px] ${err ? 'bg-red-50 text-red-700' : 'bg-blue-50 text-blue-800'}`}>{err || busy}</p>}

      <h2 className="mt-10 text-[22px] font-semibold text-gray-900">Сонирхсон бараагаар үнийн санал</h2>
      <p className="mt-1 text-[14px] text-gray-600">Ангилал эсвэл бараагаа чагтална уу. Сонгосон: <b>{picked.size}</b></p>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {tree.map((g) => {
          const slugs = g.items.map((p) => p.slug)
          const n = slugs.filter((s) => picked.has(s)).length
          const allOn = n === slugs.length
          return (
            <div key={g.cat} className={`rounded-xl border ${n ? 'border-orange-300 bg-orange-50/40' : 'border-gray-200'} p-3`}>
              <div className="flex items-center gap-3">
                <input type="checkbox" className="h-4 w-4" checked={allOn} ref={(el) => { if (el) el.indeterminate = n > 0 && !allOn }} onChange={(e) => toggle(slugs, e.target.checked)} />
                <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-md bg-gray-100"><Image src={g.items[0].img[0]} alt="" fill sizes="40px" className="object-cover" /></span>
                <button type="button" onClick={() => setOpen(open === g.cat ? null : g.cat)} className="flex-1 text-left">
                  <span className="block text-[15px] font-medium text-gray-900">{g.cat}</span>
                  <span className="text-[12.5px] text-gray-500">{n ? `${n}/${slugs.length} сонгосон` : `${slugs.length} бараа`} · {open === g.cat ? 'хураах' : 'бараа харах'}</span>
                </button>
              </div>
              {open === g.cat && (
                <div className="mt-3 grid max-h-[340px] grid-cols-1 gap-1 overflow-y-auto sm:grid-cols-2">
                  {g.items.map((p) => (
                    <label key={p.slug} className="flex cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-white">
                      <input type="checkbox" checked={picked.has(p.slug)} onChange={(e) => toggle([p.slug], e.target.checked)} />
                      <span className="relative h-8 w-8 shrink-0 overflow-hidden rounded bg-gray-100"><Image src={p.img[0]} alt="" fill sizes="32px" className="object-cover" /></span>
                      <span className="line-clamp-2 text-[13px] text-gray-800">{p.name}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>

      <div className="mt-6 rounded-2xl border border-gray-200 p-5">
        <p className="text-[15px] font-semibold text-gray-900">Хэлбэр</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {TEMPLATES.map((t) => (
            <button key={t.id} type="button" onClick={() => setTemplate(t.id)} className={`rounded-xl border p-3 text-left ${template === t.id ? 'border-orange-500 bg-orange-50 ring-1 ring-orange-500' : 'border-gray-200 hover:border-gray-300'}`}>
              <span className="flex items-center gap-1.5 text-[14px] font-medium text-gray-900">{template === t.id && <Check className="h-4 w-4" style={{ color: BLUE }} />}{t.name}</span>
              <span className="text-[12px] text-gray-500">{t.hint}</span>
            </button>
          ))}
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-[13px] text-gray-700">
            Хэнд зориулж бэлтгэх (каталогийн доор харагдана)
            <input value={forName} onChange={(e) => setForName(e.target.value)} placeholder={who || 'Байгууллагын нэр'} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-[14px] outline-none focus:border-orange-500" />
          </label>
          <label className="flex items-center gap-2 self-end pb-2 text-[14px] text-gray-800">
            <input type="checkbox" checked={prices} onChange={(e) => setPrices(e.target.checked)} /> Үнэ, үнийн сонголтуудыг харуулах
          </label>
        </div>
        <button onClick={() => make(false)} disabled={!!busy || !picked.size} className="mt-4 inline-flex items-center gap-2 rounded-full px-6 py-3 text-[15px] font-medium text-white disabled:opacity-50" style={{ background: BLUE }}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />} Үнийн санал татах ({picked.size})
        </button>
      </div>
    </div>
  )
}
