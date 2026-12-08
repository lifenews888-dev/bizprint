'use client'

/**
 * Сайтын цэс — НЭГ эх сурвалж. Энд засаж хадгалсан нь сайтын толгойн цэс, «Бүтээгдэхүүн» том цэс,
 * гар утасны цэсэнд ~1 минутын дотор шууд гарна. Хадгалалт нь сайтын каталогтой нэг баримтад (`menu`)
 * орох тул хувилбар бүр Каталогийн «Түүх»-д үлдэж, буцааж сэргээж болно.
 * Том цэсний ангилал, дэд ангилал = каталогийн ангилал, бараа (Каталог, үнэ хэсгээс засна).
 */
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowDown, ArrowUp, Eye, EyeOff, Loader2, Plus, RotateCcw, Save, Trash2 } from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { bundledCatalog, type CatalogDoc } from '@/lib/pricing'
import { DEFAULT_MENU, normalizeMenu, type NavLink, type SiteMenu } from '@/lib/pricing/menu'
import { MegaMenu } from '@/components/site/SiteNav'

const unwrap = <T,>(r: unknown): T => (r && typeof r === 'object' && 'success' in (r as object) && 'data' in (r as object) ? (r as { data: T }).data : (r as T))
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x))
const input = 'w-full rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-[13px] outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100'
const btn = 'inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-medium transition disabled:opacity-50'
const icon = 'rounded-md p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-900 disabled:opacity-30'

type ListKey = 'nav' | 'extra' | 'links'

export default function SiteMenuPage() {
  const [doc, setDoc] = useState<CatalogDoc | null>(null)
  const [menu, setMenu] = useState<SiteMenu>(DEFAULT_MENU)
  const [cats, setCats] = useState<string[]>([])
  const [saved, setSaved] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  async function load() {
    try {
      const r = unwrap<{ data: CatalogDoc | null }>(await apiFetch('/site-catalog', { auth: false, cache: 'no-store' }))
      const d = r?.data ? clone(r.data) : (clone(bundledCatalog) as CatalogDoc)
      const m = normalizeMenu((d as { menu?: unknown }).menu)
      setDoc(d); setMenu(m); setCats([...d.categories]); setSaved(JSON.stringify({ m, c: d.categories }))
    } catch (e) {
      setMsg({ ok: false, text: 'Татаж чадсангүй: ' + (e as Error).message })
    }
  }
  useEffect(() => { load() }, [])

  const dirty = useMemo(() => !!doc && JSON.stringify({ m: menu, c: cats }) !== saved, [doc, menu, cats, saved])
  const typesIn = (c: string) => (doc?.types || []).filter((t) => t.cat === c && !(t as { hidden?: boolean }).hidden).length

  const upd = (k: ListKey, fn: (l: NavLink[]) => void) => setMenu((m) => { const n = clone(m); fn(n[k] as NavLink[]); return n })
  const move = <T,>(a: T[], i: number, d: number) => { const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]] }

  async function save() {
    if (!doc) return
    setBusy(true); setMsg(null)
    try {
      const next = { ...doc, categories: cats, menu }
      await apiFetch('/site-catalog', { method: 'PUT', body: { data: next, note: note || 'Сайтын цэс засав' } })
      setDoc(next); setSaved(JSON.stringify({ m: menu, c: cats })); setNote('')
      setMsg({ ok: true, text: 'Хадгаллаа. Сайт дээр ~1 минутын дотор шинэчлэгдэнэ.' })
    } catch (e) {
      setMsg({ ok: false, text: 'Хадгалж чадсангүй: ' + (e as Error).message })
    } finally { setBusy(false) }
  }

  if (!doc) return <div className="flex items-center gap-2 p-8 text-gray-500"><Loader2 className="h-4 w-4 animate-spin" /> Ачаалж байна…</div>

  // Энгийн функц (компонент биш) — бичих үед input-ийн focus алдагдахгүй
  const list = (k: ListKey, title: string, hint: string, mega = false) => {
    const rows = menu[k] as NavLink[]
    return (
      <section className="rounded-2xl border border-gray-200 bg-white p-5">
        <div className="mb-1 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-gray-900">{title}</h2>
          <button className={`${btn} border border-gray-200 text-gray-700 hover:bg-gray-50`} onClick={() => upd(k, (l) => { l.push({ label: 'Шинэ холбоос', href: '/' }) })}><Plus className="h-3.5 w-3.5" /> Нэмэх</button>
        </div>
        <p className="mb-3 text-[12.5px] text-gray-500">{hint}</p>
        <div className="space-y-2">
          {rows.map((x: NavLink, i) => (
            <div key={i} className={`grid grid-cols-[1fr_1fr_auto] items-center gap-2 rounded-xl border p-2 ${x.hidden ? 'border-dashed border-gray-200 opacity-60' : 'border-gray-100'}`}>
              <input className={input} value={x.label} placeholder="Нэр" onChange={(e) => upd(k, (l) => { l[i].label = e.target.value })} />
              <input className={`${input} font-mono`} value={x.href} placeholder="/хаяг" onChange={(e) => upd(k, (l) => { l[i].href = e.target.value })} />
              <div className="flex items-center">
                {mega && (
                  <label className="mr-2 flex cursor-pointer items-center gap-1 text-[12px] text-gray-600" title="Энэ цэс дээр бүтээгдэхүүний том цэс нээгдэнэ">
                    <input type="radio" name="mega" checked={!!x.mega} onChange={() => upd(k, (l) => { l.forEach((y, j) => { if (j === i) { y.mega = true; delete y.tools } else delete y.mega }) })} className="accent-orange-600" /> Том цэс
                  </label>
                )}
                {mega && (
                  <label className="mr-2 flex cursor-pointer items-center gap-1 text-[12px] text-gray-600" title="Энэ цэс дээр «Загвар бүтээх» доош цэс (нэрийн хуудас, флаер, бланк, каталог…) нээгдэнэ">
                    <input type="checkbox" checked={!!x.tools} onChange={() => upd(k, (l) => { const on = !l[i].tools; l.forEach((y, j) => { if (j === i && on) { y.tools = true; delete y.mega } else delete y.tools }) })} className="accent-orange-600" /> Загварын цэс
                  </label>
                )}
                <button className={icon} title={x.hidden ? 'Харуулах' : 'Нуух'} onClick={() => upd(k, (l) => { if (l[i].hidden) delete l[i].hidden; else l[i].hidden = true })}>{x.hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
                <button className={icon} disabled={i === 0} onClick={() => upd(k, (l) => move(l, i, -1))}><ArrowUp className="h-4 w-4" /></button>
                <button className={icon} disabled={i === rows.length - 1} onClick={() => upd(k, (l) => move(l, i, 1))}><ArrowDown className="h-4 w-4" /></button>
                <button className={`${icon} hover:text-red-600`} onClick={() => upd(k, (l) => { l.splice(i, 1) })}><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
          ))}
          {!rows.length && <p className="text-[13px] text-gray-400">Хоосон</p>}
        </div>
      </section>
    )
  }

  return (
    <div className="mx-auto max-w-[1200px] space-y-5 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-gray-900">Сайтын цэс</h1>
          <p className="mt-1 max-w-[720px] text-[13.5px] text-gray-500">
            Сайтын толгойн цэс, «{menu.nav.find((n) => n.mega)?.label || 'Бүтээгдэхүүн'}» том цэс, гар утасны цэс бүгд эндээс. Том цэсний ангилал, дэд ангилал нь каталогийн ангилал, бараанаас автоматаар гарна —
            ангиллыг нэрлэх, нэмэх, бараа нэмэх бол <Link href="/admin/site-catalog" className="font-medium text-orange-600 hover:underline">Каталог, үнэ</Link> хэсэгт.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input className={`${input} w-56`} placeholder="Юу өөрчилсөн тэмдэглэл (заавал биш)" value={note} onChange={(e) => setNote(e.target.value)} />
          <button className={`${btn} border border-gray-200 text-gray-700 hover:bg-gray-50`} disabled={!dirty || busy} onClick={load}><RotateCcw className="h-3.5 w-3.5" /> Буцаах</button>
          <button className={`${btn} bg-orange-600 text-white hover:bg-orange-700`} disabled={!dirty || busy} onClick={save}>{busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Хадгалах</button>
        </div>
      </div>
      {msg && <div className={`rounded-xl px-4 py-2.5 text-[13.5px] ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>{msg.text}</div>}

      <div className="grid gap-5 lg:grid-cols-2">
        {list('nav', 'Толгойн цэс', 'Компьютер дээрх дээд мөр. «Том цэс» сонгосон цэс дээр бүтээгдэхүүний том цэс нээгдэнэ.', true)}
        <section className="rounded-2xl border border-gray-200 bg-white p-5">
          <h2 className="mb-1 text-[15px] font-semibold text-gray-900">Том цэсний ангилал ({cats.length})</h2>
          <p className="mb-3 text-[12.5px] text-gray-500">Дараалал нь том цэс, дэлгүүр, гар утасны цэсэнд ижил. Ангилал бүрийн доор бараанууд нь автоматаар жагсана.</p>
          <div className="max-h-[420px] space-y-1 overflow-y-auto pr-1">
            {cats.map((c, i) => (
              <div key={c} className="flex items-center gap-2 rounded-lg border border-gray-100 px-2.5 py-1.5 text-[13.5px]">
                <span className="w-5 text-gray-400">{i + 1}</span>
                <span className="flex-1 text-gray-900">{c}</span>
                <span className="text-[12px] text-gray-500">{typesIn(c)} бүтээгдэхүүн</span>
                <button className={icon} disabled={i === 0} onClick={() => setCats((a) => { const n = [...a]; move(n, i, -1); return n })}><ArrowUp className="h-4 w-4" /></button>
                <button className={icon} disabled={i === cats.length - 1} onClick={() => setCats((a) => { const n = [...a]; move(n, i, 1); return n })}><ArrowDown className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
        </section>
        {list('links', 'Том цэсний доод холбоос', 'Том цэсний доод мөрний баруун талд (Флаер өөрөө бэлдэх, Каталог PDF, Бүх бараа г.м.).')}
        {list('extra', 'Гар утасны нэмэлт холбоос', 'Гар утасны цэсэнд толгойн цэсний доор нэмэгдэнэ.')}
        <section className="rounded-2xl border border-gray-200 bg-white p-5 lg:col-span-2">
          <h2 className="mb-3 text-[15px] font-semibold text-gray-900">Тохиргоо</h2>
          <div className="flex flex-wrap items-center gap-6 text-[13.5px] text-gray-800">
            <label className="flex cursor-pointer items-center gap-2"><input type="checkbox" className="accent-orange-600" checked={menu.useCases} onChange={(e) => setMenu((m) => ({ ...m, useCases: e.target.checked }))} /> «Салбараар» мөр харуулах (Ресторан, кафе, Сургууль …)</label>
            <label className="flex items-center gap-2">Нэг ангилалд дэд ангилал
              <input type="number" min={3} max={40} className={`${input} w-20`} value={menu.maxSubs} onChange={(e) => setMenu((m) => ({ ...m, maxSubs: Number(e.target.value) || 10 }))} />
              -аас олон бол эхний 5-ыг харуулж «Бүгдийг үзэх» гэнэ</label>
          </div>
        </section>
      </div>

      <section>
        <h2 className="mb-2 text-[15px] font-semibold text-gray-900">Урьдчилан харах (хадгалаагүй өөрчлөлттэй)</h2>
        <div className="rounded-2xl bg-gray-50 p-3">
          <div className="mb-2 flex flex-wrap gap-4 rounded-xl border border-gray-200 bg-white px-4 py-2 text-[14px] text-gray-700">
            {menu.nav.filter((n) => !n.hidden).map((n, i) => <span key={i} className={n.mega ? 'font-semibold text-gray-900' : ''}>{n.label}{n.mega ? ' ▾' : ''}</span>)}
          </div>
          <MegaMenu open preview onPick={() => {}} menu={normalizeMenu(menu)} categories={cats} />
        </div>
      </section>
    </div>
  )
}
