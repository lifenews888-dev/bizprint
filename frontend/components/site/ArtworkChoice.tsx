'use client'
/**
 * Хэвлэлийн эх файл — захиалах бүрт заавал сонгоно:
 *   1) Файл бэлэн → одоо хуулна (500MB хүртэл) эсвэл захиалгын дараа илгээнэ
 *   2) Файл бэлэн биш → манай ажилтан чатаар/утсаар холбогдож зөвлөнө
 *   3) Загвар гаргуулах → бэлэн загвараас эсвэл дизайнер шинээр (энгийн эх бэлтгэл үнэгүй)
 * Сонголт сагсны мөрийн specs.artwork-д хадгалагдаж, захиалгад файл болж бүртгэгдэнэ.
 */
import Link from 'next/link'
import { useRef, useState } from 'react'
import { Check, ChevronDown, FileCheck2, FileUp, Loader2, MessageCircle, Palette, Phone, Trash2, Upload } from 'lucide-react'
import { getToken } from '@/lib/api'
import { PRINT_ACCEPT, checkPrintFile, uploadPrintFile } from '@/lib/print-upload'
import { brand } from './content'

export type ArtworkMode = 'ready' | 'later' | 'chat' | 'design'
export type ArtworkFile = { url: string; name: string; size: number }
export type Artwork = { mode: ArtworkMode | ''; files: ArtworkFile[]; note: string; template?: string }
export const EMPTY_ARTWORK: Artwork = { mode: '', files: [], note: '' }

const ACCEPT = PRINT_ACCEPT
const size = (n: number) => (n > 1e6 ? `${(n / 1e6).toFixed(1)}MB` : `${Math.max(1, Math.round(n / 1e3))}KB`)

/** Сагсанд нэмэхийн өмнөх шалгалт — алдааны текст эсвэл null */
export function artworkError(a: Artwork, uploading: boolean): string | null {
  if (!a.mode) return 'Хэвлэлийн эх файлаа хэрхэн өгөхөө сонгоно уу.'
  if (uploading) return 'Файл хуулагдаж дуусаагүй байна.'
  if (a.mode === 'ready' && !a.files.length) return 'Файлаа оруулна уу, эсвэл «Захиалгын дараа илгээнэ»-г сонгоно уу.'
  if ((a.mode === 'chat' || a.mode === 'design') && a.note.trim().length < 3) return 'Юу хэвлүүлэх, ямар мэдээлэл орохыг товч бичнэ үү.'
  return null
}

/** Сагсны мөрийн нэрэнд нэмэх товч шошго */
export const artworkLabel = (a: Artwork) =>
  a.mode === 'ready' ? `файл: ${a.files.length}` : a.mode === 'later' ? 'файлаа дараа илгээнэ' : a.mode === 'chat' ? 'зөвлөгөө авна' : a.mode === 'design' ? 'загвар гаргуулна' : ''

export default function ArtworkChoice({ value, onChange, onUploading, templatesHref, productName }: {
  value: Artwork
  onChange: (a: Artwork) => void
  onUploading?: (busy: boolean) => void
  templatesHref?: string
  productName?: string
}) {
  const [busy, setBusy] = useState<{ name: string; pct: number } | null>(null)
  const [err, setErr] = useState('')
  const [specs, setSpecs] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const logged = typeof window !== 'undefined' && !!getToken()
  const set = (p: Partial<Artwork>) => onChange({ ...value, ...p })
  const pick = (mode: ArtworkMode) => onChange({ ...value, mode })

  const upload = (file: File) => uploadPrintFile(file, (pct) => setBusy({ name: file.name, pct }))

  async function onFiles(list: FileList | null) {
    if (!list?.length) return
    setErr('')
    const files = [...list]
    for (const f of files) {
      const bad = checkPrintFile(f)
      if (bad) return setErr(bad)
    }
    onUploading?.(true)
    const done: ArtworkFile[] = []
    try {
      for (const f of files) done.push(await upload(f))
      onChange({ ...value, mode: 'ready', files: [...value.files, ...done] })
    } catch (e) {
      if (done.length) onChange({ ...value, mode: 'ready', files: [...value.files, ...done] })
      setErr((e as Error).message)
    } finally {
      setBusy(null)
      onUploading?.(false)
      if (input.current) input.current.value = ''
    }
  }

  const opt = (mode: ArtworkMode | ArtworkMode[], icon: React.ReactNode, title: string, sub: string) => {
    const modes = Array.isArray(mode) ? mode : [mode]
    const on = modes.includes(value.mode as ArtworkMode)
    return (
      <button type="button" onClick={() => pick(modes[0])} aria-pressed={on}
        className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition ${on ? 'border-blue-600 bg-blue-50/60 ring-1 ring-blue-600' : 'border-gray-200 hover:border-gray-400'}`}>
        <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${on ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600'}`}>{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium text-gray-900">{title}</span>
          <span className="block text-[13px] leading-5 text-gray-500">{sub}</span>
        </span>
        <span className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${on ? 'border-blue-600 bg-blue-600' : 'border-gray-300'}`}>{on && <Check className="h-3.5 w-3.5 text-white" />}</span>
      </button>
    )
  }

  return (
    <section className="rounded-2xl border border-gray-200 p-4" aria-label="Хэвлэлийн эх файл">
      <p className="text-[16px] font-medium text-gray-900">Хэвлэлийн эх файл</p>
      <p className="mb-3 text-[13px] text-gray-500">Таны файл бэлэн үү?</p>
      <div className="space-y-2">
        {opt(['ready', 'later'], <FileUp className="h-[18px] w-[18px]" />, 'Тийм, файл бэлэн', 'PDF, AI, CDR, PSD, TIFF, JPG — хэвлэхийн өмнө манай эх бэлтгэлийн ажилтан шалгана')}
        {(value.mode === 'ready' || value.mode === 'later') && (
          <div className="ml-1 space-y-2 border-l-2 border-blue-100 pl-4">
            {logged ? (
              <>
                <label
                  className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-gray-300 bg-gray-50 px-4 py-5 text-center hover:border-blue-500"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => { e.preventDefault(); onFiles(e.dataTransfer.files) }}
                >
                  {busy ? <Loader2 className="h-6 w-6 animate-spin text-blue-600" /> : <Upload className="h-6 w-6 text-blue-600" />}
                  <span className="text-[14px] font-medium text-gray-900">{busy ? `${busy.name} — ${busy.pct}%` : 'Файлаа энд чирж оруулах эсвэл сонгох'}</span>
                  <span className="text-[12px] text-gray-500">Нүүр, ар тал тусдаа байж болно · 500MB хүртэл</span>
                  <input ref={input} type="file" multiple accept={ACCEPT} className="hidden" disabled={!!busy} onChange={(e) => onFiles(e.target.files)} />
                </label>
                {busy && <div className="h-1.5 overflow-hidden rounded-full bg-gray-100"><div className="h-full bg-blue-600 transition-all" style={{ width: `${busy.pct}%` }} /></div>}
                {value.files.length > 0 && (
                  <ul className="space-y-1">
                    {value.files.map((f, i) => (
                      <li key={f.url} className="flex items-center gap-2 rounded-lg bg-green-50 px-3 py-2 text-[13px] text-green-900">
                        <FileCheck2 className="h-4 w-4 shrink-0" />
                        <span className="min-w-0 flex-1 truncate">{f.name}</span>
                        <span className="text-green-700">{size(f.size)}</span>
                        <button type="button" aria-label="Хасах" className="text-green-700 hover:text-red-600" onClick={() => { const files = value.files.filter((_, j) => j !== i); onChange({ ...value, files, mode: files.length ? 'ready' : value.mode }) }}><Trash2 className="h-4 w-4" /></button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : (
              <p className="rounded-xl bg-gray-50 p-3 text-[13px] text-gray-700">
                Файл оруулахын тулд <Link href={`/login?next=${encodeURIComponent(typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/')}`} className="font-medium text-blue-700 underline">нэвтэрнэ үү</Link>.
                Эсвэл доорхыг сонгоод захиалгын дараа илгээж болно.
              </p>
            )}
            <label className="flex items-center gap-2 text-[13.5px] text-gray-700">
              <input type="checkbox" checked={value.mode === 'later'} disabled={value.files.length > 0} onChange={(e) => pick(e.target.checked ? 'later' : 'ready')} />
              Захиалгын дараа илгээнэ (миний захиалгууд хэсгээс эсвэл {brand.email || 'имэйлээр'})
            </label>
            <button type="button" className="flex items-center gap-1 text-[13px] text-blue-700" onClick={() => setSpecs((s) => !s)}>
              Файлын шаардлага <ChevronDown className={`h-4 w-4 transition ${specs ? 'rotate-180' : ''}`} />
            </button>
            {specs && (
              <ul className="list-disc space-y-1 rounded-xl bg-gray-50 p-3 pl-7 text-[12.5px] leading-5 text-gray-600">
                <li>Хэмжээ: бэлэн хэмжээ + тал бүр 3 мм нэмэлт дэвсгэр (bleed). Жишээ нь нэрийн хуудас 96×61 мм.</li>
                <li>Өнгө: CMYK. Хар текст 100% K. Зураг 300 dpi (баннер 100–150 dpi).</li>
                <li>Текст, лого тайралтын шугамаас 4 мм дотор. Фонтыг curve/outline болгох эсвэл PDF-д шингээх.</li>
                <li>Хамгийн тохиромжтой нь PDF (PDF/X-1a). AI, CDR бол хувилбараа тэмдэглэлд бичээрэй.</li>
              </ul>
            )}
            <textarea rows={2} className="w-full rounded-xl border border-gray-200 px-3 py-2 text-[13.5px] outline-none focus:border-blue-600" placeholder="Тэмдэглэл (заавал биш): нүүр/ар тал, өнгө, анхаарах зүйл, Drive холбоос…" value={value.note} onChange={(e) => set({ note: e.target.value })} />
          </div>
        )}

        {opt('chat', <MessageCircle className="h-[18px] w-[18px]" />, 'Үгүй, зөвлөгөө хэрэгтэй', 'Захиалгын дараа манай ажилтан холбогдож, юу хэрэгтэйг тодруулна')}
        {value.mode === 'chat' && (
          <div className="ml-1 space-y-2 border-l-2 border-blue-100 pl-4">
            <textarea rows={3} className="w-full rounded-xl border border-gray-200 px-3 py-2 text-[13.5px] outline-none focus:border-blue-600" placeholder={`Юу хэвлүүлэх вэ? Ямар мэдээлэл орох, хэзээ хэрэгтэй… ${productName ? `(${productName})` : ''}`} value={value.note} onChange={(e) => set({ note: e.target.value })} />
            <div className="flex flex-wrap gap-2 text-[13px]">
              <button type="button" onClick={() => window.dispatchEvent(new Event('bizprint:open-chat'))} className="inline-flex items-center gap-1.5 rounded-full border border-gray-300 px-3 py-1.5 hover:border-blue-600"><MessageCircle className="h-4 w-4" /> Одоо чатлах</button>
              <a href={`tel:${brand.phone.replace(/\D/g, '')}`} className="inline-flex items-center gap-1.5 rounded-full border border-gray-300 px-3 py-1.5 hover:border-blue-600"><Phone className="h-4 w-4" /> {brand.phone}</a>
            </div>
          </div>
        )}

        {opt('design', <Palette className="h-[18px] w-[18px]" />, 'Загвар гаргуулах', 'Манай дизайнер хийж, танд батлуулна. Энгийн эх бэлтгэл үнэгүй, том ажилд үнэ тохирно')}
        {value.mode === 'design' && (
          <div className="ml-1 space-y-2 border-l-2 border-blue-100 pl-4">
            {templatesHref && (
              <Link href={templatesHref} className="flex items-center justify-between rounded-xl bg-blue-50 px-3 py-2.5 text-[13.5px] text-blue-800">
                <span>Бэлэн загвараас сонгоод өөрөө бөглөх</span><span className="font-medium">Загварууд →</span>
              </Link>
            )}
            <textarea rows={3} className="w-full rounded-xl border border-gray-200 px-3 py-2 text-[13.5px] outline-none focus:border-blue-600" placeholder="Юу орох вэ: байгууллагын нэр, утас, хаяг, гарчиг, өнгө, жишээ загвар…" value={value.note} onChange={(e) => set({ note: e.target.value })} />
            {logged ? (
              <label className="flex cursor-pointer items-center gap-2 text-[13px] text-gray-700">
                <Upload className="h-4 w-4 text-blue-700" /> Лого, зураг, жишээ хавсаргах
                <input type="file" multiple accept={ACCEPT} className="hidden" disabled={!!busy} onChange={async (e) => {
                  const list = e.target.files
                  if (!list?.length) return
                  onUploading?.(true)
                  try {
                    const added: ArtworkFile[] = []
                    for (const f of [...list]) added.push(await upload(f))
                    onChange({ ...value, files: [...value.files, ...added] })
                  } catch (x) { setErr((x as Error).message) } finally { setBusy(null); onUploading?.(false) }
                }} />
                {busy && <span className="text-gray-500">{busy.pct}%</span>}
              </label>
            ) : <p className="text-[12.5px] text-gray-500">Лого, зургаа захиалгын дараа илгээж болно.</p>}
            {value.files.length > 0 && <p className="text-[12.5px] text-green-700">{value.files.length} файл хавсаргасан</p>}
            <p className="text-[12.5px] text-gray-500">Дэлгэрэнгүй бөглөх бол <Link className="text-blue-700 underline" href="/brief">эх бэлтгэлийн хүсэлт</Link>.</p>
          </div>
        )}
      </div>
      {err && <p className="mt-2 rounded-lg bg-red-50 p-2.5 text-[13px] text-red-700">{err}</p>}
    </section>
  )
}
