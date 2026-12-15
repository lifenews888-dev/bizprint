'use client'

/**
 * Сайтын каталог — бүтээгдэхүүн, үнэ, ангиллын НЭГ эх сурвалж.
 * Энд хадгалахад: сайтын дэлгүүр, тооцоолуур, нүүр хуудас, сагс/checkout-ийн үнийн шалгалт,
 * Facebook feed, sitemap бүгд ~1 минутын дотор шинэ үнээр ажиллана (хувилбар бүр түүхэнд үлдэнэ).
 */
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, Check, ChevronDown, ChevronRight, Copy, Eye, EyeOff, History, Loader2, RotateCcw, Save, Search, Tags } from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { bundledCatalog, fmt, type CatalogDoc, type Item, type ProductType } from '@/lib/pricing'
import { TAGS, tagsOf } from '@/lib/pricing/tags'

type Type = ProductType & { hidden?: boolean }
type Doc = CatalogDoc
type Ver = { id: number; version: string; note: string | null; created_by: string | null; created_at: string; items: number; types: number }
type Tab = 'products' | 'categories' | 'history'

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x))
/** API зарим үед {success, data}-аар ороодог, заримдаа шууд буцаадаг — хоёуланг нь хүлээн авна */
const unwrap = <T,>(r: unknown): T => (r && typeof r === 'object' && 'success' in (r as object) && 'data' in (r as object) ? (r as { data: T }).data : (r as T))
const UNIT: Record<string, string> = { m2: 'м²', pcs: 'ширхэг', pack: 'багц', tier: 'шатлал', lm: 'урт метр' }
const input = 'w-full rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-[13px] outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100'
const btn = 'inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-medium transition disabled:opacity-50'

function startPrice(t: Type, byCode: Map<string, Item>) {
  const ps = t.codes.map((c) => byCode.get(c)).filter(Boolean).map((i) => (i!.unit === 'tier' ? i!.tiers?.[0]?.inc ?? i!.inc : i!.inc))
  return ps.length ? Math.min(...ps) : 0
}

export default function SiteCatalogPage() {
  const [doc, setDoc] = useState<Doc | null>(null)
  const [saved, setSaved] = useState<string>('')
  const [meta, setMeta] = useState<{ id?: number; version?: string; updated_at?: string } | null>(null)
  const [fromBundle, setFromBundle] = useState(false)
  const [tab, setTab] = useState<Tab>('products')
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [history, setHistory] = useState<Ver[]>([])

  async function load() {
    try {
      const r = unwrap<{ id?: number; version?: string; updated_at?: string; data: Doc | null }>(await apiFetch('/site-catalog', { auth: false, cache: 'no-store' }))
      const d = r?.data
      if (d) {
        setDoc(clone(d)); setSaved(JSON.stringify(d)); setMeta(r); setFromBundle(false)
      } else {
        const b = clone(bundledCatalog) as Doc
        setDoc(b); setSaved(''); setMeta(null); setFromBundle(true)
      }
    } catch (e) {
      setMsg({ ok: false, text: 'Каталог татаж чадсангүй: ' + (e as Error).message })
    }
  }
  async function loadHistory() {
    try {
      const r = unwrap<Ver[]>(await apiFetch('/site-catalog/admin/history'))
      setHistory(Array.isArray(r) ? r : [])
    } catch { setHistory([]) }
  }
  useEffect(() => { load(); loadHistory() }, [])

  const dirty = !!doc && JSON.stringify(doc) !== saved
  const byCode = useMemo(() => new Map((doc?.items || []).map((i) => [i.code, i])), [doc])

  function patchDoc(fn: (d: Doc) => void) {
    setDoc((d) => { if (!d) return d; const n = clone(d); fn(n); return n })
  }
  const patchType = (slug: string, fn: (t: Type) => void) => patchDoc((d) => { const t = d.types.find((x) => x.slug === slug); if (t) fn(t) })
  const patchItem = (code: string, fn: (i: Item) => void) => patchDoc((d) => { const i = d.items.find((x) => x.code === code); if (i) fn(i) })

  async function save() {
    if (!doc) return
    setBusy(true); setMsg(null)
    try {
      const r = unwrap<{ id: number; version: string; items: number; types: number }>(await apiFetch('/site-catalog', { method: 'PUT', body: { data: doc, note: note || (fromBundle ? 'Анхны хувилбар (сайтын catalog.json-оос)' : null) } }))
      setMsg({ ok: true, text: `Хадгаллаа (#${r?.id}, ${r?.types} бүтээгдэхүүн, ${r?.items} үнэ). Сайт ~1 минутын дотор шинэчлэгдэнэ.` })
      setNote('')
      await load(); await loadHistory()
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message })
    } finally { setBusy(false) }
  }

  async function restore(id: number) {
    setBusy(true); setMsg(null)
    try {
      await apiFetch(`/site-catalog/admin/${id}/restore`, { method: 'POST' })
      setMsg({ ok: true, text: `#${id} хувилбарыг сэргээлээ.` })
      await load(); await loadHistory()
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }) } finally { setBusy(false) }
  }

  if (!doc) return <div className="flex items-center gap-2 p-8 text-gray-500"><Loader2 className="h-4 w-4 animate-spin" /> Ачаалж байна…</div>

  const types = doc.types as Type[]
  const shown = types.filter((t) => (!cat || t.cat === cat) && (!q || `${t.name} ${t.slug} ${t.codes.join(' ')}`.toLowerCase().includes(q.toLowerCase())))

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Сайтын каталог, үнэ</h1>
          <p className="mt-1 max-w-2xl text-[13px] text-gray-500">
            Сайтын дэлгүүр, тооцоолуур, нүүр хуудас, сагс, Facebook feed бүгд энэ жагсаалтаар ажиллана. Үнэ бүгд НӨАТ орсон.
            {meta?.id ? <> Одоогийн хувилбар: <b>#{meta.id}</b> · {meta.version}</> : null}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input className={`${input} w-56`} placeholder="Юу өөрчилсөн тэмдэглэл (заавал биш)" value={note} onChange={(e) => setNote(e.target.value)} />
          <button className={`${btn} border border-gray-200 bg-white text-gray-700 hover:bg-gray-50`} disabled={!dirty || busy} onClick={() => { setDoc(saved ? JSON.parse(saved) : clone(bundledCatalog) as Doc) }}>
            <RotateCcw className="h-4 w-4" /> Буцаах
          </button>
          <button className={`${btn} bg-blue-600 text-white hover:bg-blue-700`} disabled={(!dirty && !fromBundle) || busy} onClick={save}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} {fromBundle ? 'Админ руу оруулж эхлүүлэх' : 'Хадгалах'}
          </button>
        </div>
      </div>

      {fromBundle && (
        <div className="flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[13px] text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          Админ дээр хадгалсан хувилбар хараахан алга — сайт кодонд багцалсан албан үнийн жагсаалтаар ({bundledCatalog.version}) ажиллаж байна.
          «Админ руу оруулж эхлүүлэх» дарвал яг одоогийн үнээр эхний хувилбар үүсч, цаашид эндээс засна.
        </div>
      )}
      {msg && (
        <div className={`flex gap-2 rounded-xl border p-3 text-[13px] ${msg.ok ? 'border-green-200 bg-green-50 text-green-800' : 'border-red-200 bg-red-50 text-red-700'}`}>
          {msg.ok ? <Check className="h-4 w-4 shrink-0" /> : <AlertTriangle className="h-4 w-4 shrink-0" />} {msg.text}
        </div>
      )}
      {dirty && !fromBundle && <div className="text-[12px] font-medium text-blue-700">● Хадгалаагүй өөрчлөлт байна</div>}

      <div className="flex gap-1 border-b border-gray-200">
        {([['products', `Бүтээгдэхүүн, үнэ (${types.length})`], ['categories', `Ангилал (${doc.categories.length})`], ['history', `Түүх (${history.length})`]] as [Tab, string][]).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`-mb-px border-b-2 px-3 py-2 text-[13px] font-medium ${tab === k ? 'border-blue-600 text-blue-700' : 'border-transparent text-gray-500 hover:text-gray-800'}`}>{l}</button>
        ))}
      </div>

      {tab === 'products' && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-400" />
              <input className={`${input} pl-8`} placeholder="Нэр, slug, код (BP-077)…" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <select className={`${input} w-auto`} value={cat} onChange={(e) => setCat(e.target.value)}>
              <option value="">Бүх ангилал</option>
              {doc.categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          {doc.categories.filter((c) => shown.some((t) => t.cat === c)).map((c) => (
            <section key={c} className="overflow-hidden rounded-xl border border-gray-200 bg-white">
              <div className="bg-gray-50 px-4 py-2 text-[12px] font-semibold uppercase tracking-wide text-gray-500">{c}</div>
              <ul className="divide-y divide-gray-100">
                {shown.filter((t) => t.cat === c).map((t) => (
                  <li key={t.slug}>
                    <button className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-blue-50/40" onClick={() => setOpen(open === t.slug ? null : t.slug)}>
                      {open === t.slug ? <ChevronDown className="h-4 w-4 text-gray-400" /> : <ChevronRight className="h-4 w-4 text-gray-400" />}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={t.img[0] || '/catalog-img/bizcard-1.jpg'} alt="" className="h-10 w-10 rounded-md bg-gray-100 object-cover" />
                      <span className="min-w-0 flex-1">
                        <span className={`block truncate text-[14px] font-medium ${t.hidden ? 'text-gray-400 line-through' : 'text-gray-900'}`}>{t.name}</span>
                        <span className="block text-[12px] text-gray-500">/{t.slug} · {t.codes.length} сонголт</span>
                      </span>
                      {t.hidden && <span className="rounded bg-gray-100 px-2 py-0.5 text-[11px] text-gray-500">Нуусан</span>}
                      <span className="text-[13px] text-gray-700">{fmt(startPrice(t, byCode))}-с</span>
                    </button>
                    {open === t.slug && <TypeEditor t={t} doc={doc} byCode={byCode} patchType={patchType} patchItem={patchItem} patchDoc={patchDoc} />}
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {!shown.length && <p className="p-6 text-center text-[13px] text-gray-500">Олдсонгүй</p>}
        </div>
      )}

      {tab === 'categories' && <CategoryEditor doc={doc} patchDoc={patchDoc} />}

      {tab === 'history' && (
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
          {!history.length && <p className="p-6 text-center text-[13px] text-gray-500">Түүх хоосон — эхний хадгалалтаас эхэлнэ.</p>}
          <ul className="divide-y divide-gray-100">
            {history.map((h, i) => (
              <li key={h.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-[13px]">
                <History className="h-4 w-4 text-gray-400" />
                <span className="font-medium text-gray-900">#{h.id}</span>
                <span className="text-gray-700">{h.version}</span>
                <span className="text-gray-500">{new Date(h.created_at).toLocaleString('mn-MN')}</span>
                <span className="text-gray-500">{h.created_by || ''}</span>
                <span className="flex-1 text-gray-600">{h.note || ''} · {h.types} бүтээгдэхүүн, {h.items} үнэ</span>
                {i === 0 ? <span className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">Идэвхтэй</span> : <RestoreButton onConfirm={() => restore(h.id)} disabled={busy} />}
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-[12px] text-gray-400">
        Хуучин өгөгдлийн сангийн бараа: <Link className="underline" href="/admin/products">/admin/products</Link> · Prinity дээр засварласан нэр, тайлбар, зураг энэ каталогийн дээрээс давхарлан харагдана.
      </p>
    </div>
  )
}

function RestoreButton({ onConfirm, disabled }: { onConfirm: () => void; disabled?: boolean }) {
  const [ask, setAsk] = useState(false)
  return ask ? (
    <span className="flex gap-1">
      <button className={`${btn} bg-blue-600 py-1 text-white`} disabled={disabled} onClick={() => { setAsk(false); onConfirm() }}>Тийм, сэргээх</button>
      <button className={`${btn} border border-gray-200 py-1`} onClick={() => setAsk(false)}>Болих</button>
    </span>
  ) : (
    <button className={`${btn} border border-gray-200 py-1 text-gray-700 hover:bg-gray-50`} disabled={disabled} onClick={() => setAsk(true)}><RotateCcw className="h-3.5 w-3.5" /> Сэргээх</button>
  )
}

function TypeEditor({ t, doc, byCode, patchType, patchItem, patchDoc }: {
  t: Type; doc: Doc; byCode: Map<string, Item>
  patchType: (slug: string, fn: (t: Type) => void) => void
  patchItem: (code: string, fn: (i: Item) => void) => void
  patchDoc: (fn: (d: Doc) => void) => void
}) {
  const items = [...t.codes, ...(t.addons || [])].map((c) => byCode.get(c)).filter(Boolean) as Item[]
  function duplicate(it: Item) {
    patchDoc((d) => {
      let n = 2
      while (d.items.some((x) => x.code === `${it.code}-${n}`)) n++
      const code = `${it.code}-${n}`
      d.items.push({ ...clone(it), code, option: `${it.option} (шинэ)` })
      const tt = d.types.find((x) => x.slug === t.slug)!
      if (it.addon && tt.addons) tt.addons.push(code); else tt.codes.push(code)
    })
  }
  function removeOption(code: string) {
    patchDoc((d) => {
      const tt = d.types.find((x) => x.slug === t.slug)!
      if (tt.codes.length <= 1 && tt.codes.includes(code)) return
      tt.codes = tt.codes.filter((c) => c !== code)
      if (tt.addons) tt.addons = tt.addons.filter((c) => c !== code)
      if (!d.types.some((x) => x.codes.includes(code) || x.addons?.includes(code))) d.items = d.items.filter((i) => i.code !== code)
    })
  }
  return (
    <div className="space-y-4 border-t border-gray-100 bg-gray-50/60 px-4 py-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-[12px] text-gray-500">Нэр
          <input className={input} value={t.name} onChange={(e) => patchType(t.slug, (x) => { x.name = e.target.value })} />
        </label>
        <div className="grid grid-cols-[1fr_90px] gap-2">
          <label className="text-[12px] text-gray-500">Ангилал
            <select className={input} value={t.cat} onChange={(e) => patchType(t.slug, (x) => { x.cat = e.target.value; x.catSlug = doc.categorySlugs[e.target.value] })}>
              {doc.categories.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label className="text-[12px] text-gray-500">Дараалал
            <input type="number" className={input} value={t.sort} onChange={(e) => patchType(t.slug, (x) => { x.sort = Number(e.target.value) || 0 })} />
          </label>
        </div>
        <label className="text-[12px] text-gray-500 sm:col-span-2">Тайлбар
          <textarea rows={2} className={input} value={t.about || ''} onChange={(e) => patchType(t.slug, (x) => { x.about = e.target.value })} />
        </label>
        <label className="text-[12px] text-gray-500 sm:col-span-2">Зураг (мөр бүрт нэг холбоос; эхнийх нь нүүр зураг)
          <textarea rows={2} className={`${input} font-mono text-[12px]`} value={t.img.join('\n')} onChange={(e) => patchType(t.slug, (x) => { x.img = e.target.value.split('\n').map((s) => s.trim()).filter(Boolean) })} />
        </label>
        {t.note !== undefined && (
          <label className="text-[12px] text-gray-500 sm:col-span-2">Тэмдэглэл (барааны хуудсанд)
            <input className={input} value={t.note || ''} onChange={(e) => patchType(t.slug, (x) => { x.note = e.target.value })} />
          </label>
        )}
        <div className="flex flex-wrap items-center gap-4 text-[12.5px] text-gray-700 sm:col-span-2">
          <span className="text-gray-500">Дэлгүүрийн шошго:</span>
          {TAGS.map(([k, l, c]) => (
            <label key={k} className="flex cursor-pointer items-center gap-1.5">
              <input type="checkbox" checked={tagsOf(t).includes(k)} onChange={(e) => patchType(t.slug, (x) => { const cur = tagsOf(x); x.tags = e.target.checked ? [...cur, k] : cur.filter((y) => y !== k) })} />
              <span className="h-2 w-2 rounded-full" style={{ background: c }} /> {l}
            </label>
          ))}
          <span className="text-gray-400">«Хямдралтай»-г зөвхөн бодит урамшуулалтай үед</span>
        </div>
        <div className="flex items-center gap-3 sm:col-span-2">
          <button className={`${btn} border border-gray-200 bg-white text-gray-700`} onClick={() => patchType(t.slug, (x) => { x.hidden = !x.hidden || undefined })}>
            {t.hidden ? <><Eye className="h-4 w-4" /> Сайтад харуулах</> : <><EyeOff className="h-4 w-4" /> Сайтаас нуух</>}
          </button>
          <a className="text-[12px] text-blue-700 underline" href={`/product/${t.slug}`} target="_blank" rel="noreferrer">Сайт дээр харах ↗</a>
          <a className="text-[12px] text-blue-700 underline" href={`/admin/partners?product=${t.slug}`}>Хийдэг газрууд, хамтрагч →</a>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
        <table className="w-full min-w-[760px] text-[13px]">
          <thead className="bg-gray-50 text-left text-[11px] uppercase tracking-wide text-gray-500">
            <tr><th className="px-2 py-2">Код</th><th className="px-2">Төрөл</th><th className="px-2">Сонголт</th><th className="px-2">Нэгж</th><th className="px-2">Үнэ (НӨАТ-тэй)</th><th className="px-2">Нэмэлт</th><th className="px-2" /></tr>
          </thead>
          <tbody className="divide-y divide-gray-100 align-top">
            {items.map((it) => (
              <tr key={it.code}>
                <td className="px-2 py-2 font-mono text-[12px] text-gray-500">{it.code}{it.addon ? <div className="text-[10px] text-amber-600">нэмэлт</div> : null}</td>
                <td className="px-2 py-2"><input className={input} value={it.family || ''} onChange={(e) => patchItem(it.code, (x) => { x.family = e.target.value })} /></td>
                <td className="px-2 py-2"><input className={input} value={it.option || ''} onChange={(e) => patchItem(it.code, (x) => { x.option = e.target.value })} /></td>
                <td className="px-2 py-2 text-gray-600">{UNIT[it.unit] || it.unit}{it.unit === 'pack' && <input type="number" className={`${input} mt-1 w-20`} title="Багцад орох тоо" value={it.pack ?? ''} onChange={(e) => patchItem(it.code, (x) => { x.pack = Number(e.target.value) || null })} />}</td>
                <td className="px-2 py-2"><PriceCell it={it} patchItem={patchItem} /></td>
                <td className="px-2 py-2"><Extras it={it} patchItem={patchItem} /></td>
                <td className="px-2 py-2">
                  <div className="flex gap-1">
                    <button title="Сонголт хуулах" className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700" onClick={() => duplicate(it)}><Copy className="h-4 w-4" /></button>
                    <button title="Энэ бүтээгдэхүүнээс хасах" className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-600" onClick={() => removeOption(it.code)}>✕</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function PriceCell({ it, patchItem }: { it: Item; patchItem: (code: string, fn: (i: Item) => void) => void }) {
  if (it.unit === 'tier') {
    return (
      <div className="space-y-1">
        {(it.tiers || []).map((tr, k) => (
          <div key={k} className="flex items-center gap-1">
            <input type="number" className={`${input} w-20`} title="Хамгийн бага тоо" value={tr.min} onChange={(e) => patchItem(it.code, (x) => { x.tiers![k].min = Number(e.target.value) || 0 })} />
            <span className="text-gray-400">ш+</span>
            <input type="number" className={`${input} w-24`} value={tr.inc} onChange={(e) => patchItem(it.code, (x) => { x.tiers![k].inc = Number(e.target.value) || 0; if (k === 0) x.inc = x.tiers![0].inc })} />
            <button className="text-gray-300 hover:text-red-500" title="Шатлал хасах" onClick={() => patchItem(it.code, (x) => { if (x.tiers!.length > 1) x.tiers!.splice(k, 1) })}>✕</button>
          </div>
        ))}
        <button className="text-[12px] text-blue-700" onClick={() => patchItem(it.code, (x) => { const last = x.tiers![x.tiers!.length - 1]; x.tiers!.push({ min: (last?.min || 1) * 2, inc: last?.inc || x.inc }) })}>+ шатлал</button>
      </div>
    )
  }
  return (
    <div className="flex items-center gap-1">
      <input type="number" className={`${input} w-28`} value={it.inc} onChange={(e) => patchItem(it.code, (x) => { x.inc = Number(e.target.value) || 0 })} />
      <span className="whitespace-nowrap text-[11px] text-gray-400">/{it.unit === 'm2' ? 'м²' : it.unit === 'lm' ? 'м' : it.unit === 'pack' ? 'багц' : 'ш'}</span>
    </div>
  )
}

function Extras({ it, patchItem }: { it: Item; patchItem: (code: string, fn: (i: Item) => void) => void }) {
  return (
    <div className="space-y-1 text-[12px]">
      {it.unit === 'm2' && (
        <>
          {(it.presets || []).map((p, k) => (
            <div key={k} className="flex items-center gap-1">
              <span className="w-16 text-gray-500">{p.w}×{p.h}м</span>
              <input type="number" className={`${input} w-24`} placeholder="тооцоогоор" title="Бэлэн хэмжээний үнэ (хоосон бол м²-аар бодно)" value={p.inc ?? ''} onChange={(e) => patchItem(it.code, (x) => { const v = Number(e.target.value); x.presets![k].inc = v > 0 ? v : undefined })} />
            </div>
          ))}
          {it.rope != null && (
            <label className="flex items-center gap-1 text-gray-500">Олс, бөгж /м²
              <input type="number" className={`${input} w-20`} value={it.rope} onChange={(e) => patchItem(it.code, (x) => { x.rope = Number(e.target.value) || 0 })} />
            </label>
          )}
        </>
      )}
      {it.min != null && (
        <label className="flex items-center gap-1 text-gray-500">Доод тоо
          <input type="number" className={`${input} w-20`} value={it.min} onChange={(e) => patchItem(it.code, (x) => { x.min = Number(e.target.value) || 0 })} />
        </label>
      )}
    </div>
  )
}

function CategoryEditor({ doc, patchDoc }: { doc: Doc; patchDoc: (fn: (d: Doc) => void) => void }) {
  const [names, setNames] = useState<Record<string, string>>({})
  function rename(old: string) {
    const nw = (names[old] || '').trim()
    if (!nw || nw === old || doc.categories.includes(nw)) return
    patchDoc((d) => {
      d.categories = d.categories.map((c) => (c === old ? nw : c))
      d.categorySlugs[nw] = d.categorySlugs[old]
      delete d.categorySlugs[old]
      for (const t of d.types) if (t.cat === old) t.cat = nw
      for (const i of d.items) if (i.cat === old) i.cat = nw
    })
    setNames((n) => ({ ...n, [old]: '' }))
  }
  function move(k: number, dir: -1 | 1) {
    patchDoc((d) => { const j = k + dir; if (j < 0 || j >= d.categories.length) return; [d.categories[k], d.categories[j]] = [d.categories[j], d.categories[k]] })
  }
  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
      <p className="border-b border-gray-100 px-4 py-3 text-[12px] text-gray-500">
        <Tags className="mr-1 inline h-3.5 w-3.5" />Сайтын цэс, дэлгүүрийн ангилал. Нэр солиход доторх бүх бүтээгдэхүүн дагана; холбоос (slug) өөрчлөгдөхгүй тул хуучин линк ажилласаар.
      </p>
      <ul className="divide-y divide-gray-100">
        {doc.categories.map((c, k) => (
          <li key={c} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-[13px]">
            <span className="w-6 text-gray-400">{k + 1}</span>
            <input className={`${input} w-64`} placeholder={c} value={names[c] ?? ''} onChange={(e) => setNames((n) => ({ ...n, [c]: e.target.value }))} onBlur={() => rename(c)} onKeyDown={(e) => e.key === 'Enter' && rename(c)} />
            <span className="font-medium text-gray-900">{c}</span>
            <span className="text-gray-400">/shop/category/{doc.categorySlugs[c]}</span>
            <span className="flex-1 text-right text-gray-500">{doc.types.filter((t) => t.cat === c).length} бүтээгдэхүүн</span>
            <button className="rounded px-2 text-gray-400 hover:bg-gray-100" onClick={() => move(k, -1)}>↑</button>
            <button className="rounded px-2 text-gray-400 hover:bg-gray-100" onClick={() => move(k, 1)}>↓</button>
          </li>
        ))}
      </ul>
    </div>
  )
}
