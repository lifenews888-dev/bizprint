'use client'
/**
 * Админ — нэрийн хуудасны засагддаг загвар:
 *   текстгүй дэвсгэр (нүүр/ар) оруулах → бэлдэц сонгох → талбаруудыг чирж байрлуулах → идэвхжүүлэх.
 * Олон дэвсгэрийг нэг дор оруулж ноорог загвар болгоно (BP-NC-xxx нэртэй бол хуучин загвартай холбогдоно).
 * Үнэ: «Бүтээгдэхүүн, үнэ, ангилал» → Нэрийн хуудас (BC-01…10 материал, BC-A1/A2 нэмэлт).
 */
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Check, Copy, Eye, EyeOff, ImagePlus, Loader2, Plus, QrCode, Save, Square, Trash2, Type, Upload } from 'lucide-react'
import CardCanvas from '@/components/bizcard/CardCanvas'
import CardThumb from '@/components/bizcard/CardThumb'
import ElementPanel from '@/components/bizcard/ElementPanel'
import { apiFetch } from '@/lib/api'
import { uploadFile } from '@/lib/bizcard/api'
import { CARD_STARTERS, DECO_STARTERS } from '@/lib/bizcard/starters'
import { FIELDS, PRESETS, SAMPLE, STARTERS as BASE_STARTERS, applyPreset, clone, fieldLabel, fromPreset, uid, type Design, type DesignRow, type El, type FieldKey, type Side, type TextEl } from '@/lib/bizcard/design'
import { BIZCARD_COUNT } from '@/lib/bizcard-templates'
import { imagePalette, loadImage } from '@/lib/bizcard/render'
import { COLORS, INDUSTRIES, STYLES, autoName, colorName, designColors, industryName, styleName } from '@/lib/bizcard/taxonomy'

const unwrap = <T,>(r: unknown): T => (r && typeof r === 'object' && 'success' in (r as object) && 'data' in (r as object) ? (r as { data: T }).data : (r as T))
const inp = 'w-full rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-[13px] outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100'
const btn = 'inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-medium transition disabled:opacity-50'
const KIND: Record<El['kind'], string> = { text: 'Текст', logo: 'Лого', qr: 'QR', rect: 'Дөрвөлжин', line: 'Зураас', image: 'Зураг', stamps: 'Тамганы дугуйнууд' }

type Facets = { industry?: string | null; style?: string | null; colors?: string[] }
type Draft = Omit<DesignRow, 'id'> & Facets & { id?: string }
type AdminRow = DesignRow & Facets
const blank = (): Draft => ({ code: '', name: 'Шинэ загвар', category: 'Энгийн', industry: null, style: 'modern', colors: [], tags: [], design: fromPreset('left'), thumb_url: null, legacy_code: null, is_active: false, sort_order: 100 })

const STARTERS = [...BASE_STARTERS, ...DECO_STARTERS, ...CARD_STARTERS]

export default function AdminBizcardDesigns() {
  const [rows, setRows] = useState<AdminRow[]>([])
  const [loading, setLoading] = useState(true)
  const [edit, setEdit] = useState<Draft | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [bulk, setBulk] = useState<{ files: File[]; preset: string; tone: 'light' | 'dark'; category: string; industry: string; style: string } | null>(null)
  const [lf, setLf] = useState({ industry: '', style: '', status: '' })
  const [busy, setBusy] = useState('')

  async function load() {
    setLoading(true)
    try { setRows(unwrap<AdminRow[]>(await apiFetch('/bizcard-designs/admin/all')) || []) } catch (e) { setMsg({ ok: false, text: (e as Error).message }) }
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  async function toggle(r: DesignRow) {
    await apiFetch(`/bizcard-designs/admin/${r.id}`, { method: 'PATCH', body: { is_active: !r.is_active } })
    setRows((xs) => xs.map((x) => (x.id === r.id ? { ...x, is_active: !r.is_active } : x)))
  }
  async function remove(r: DesignRow) {
    await apiFetch(`/bizcard-designs/admin/${r.id}`, { method: 'DELETE' })
    setRows((xs) => xs.filter((x) => x.id !== r.id))
  }

  /** Олон дэвсгэр: «нэр-f.jpg / нэр-b.jpg» эсвэл «нэр_front / нэр_back» хос болгоно */
  async function runBulk() {
    if (!bulk) return
    const groups = new Map<string, { f?: File; b?: File }>()
    for (const f of bulk.files) {
      const base = f.name.replace(/\.[a-z0-9]+$/i, '')
      const m = /^(.*?)[-_ ]?(f|b|front|back|nuur|ar)$/i.exec(base)
      const key = m ? m[1] : base
      const side = m && /^(b|back|ar)$/i.test(m[2]) ? 'b' : 'f'
      const g = groups.get(key) || {}
      g[side] = f
      groups.set(key, g)
    }
    let n = 0
    for (const [key, g] of groups) {
      if (!g.f) continue
      n++
      setBusy(`${n}/${groups.size}: ${key}`)
      try {
        const front = await uploadFile(g.f, `bcd-${Date.now()}-${g.f.name}`)
        const back = g.b ? await uploadFile(g.b, `bcd-${Date.now()}-${g.b.name}`) : null
        const legacy = /BP-NC-\d{3}/i.exec(key)?.[0]?.toUpperCase() || null
        const design = fromPreset(bulk.preset, { tone: bulk.tone, frontBg: front, backBg: back })
        await Promise.all([loadImage(front), back ? loadImage(back) : null])
        const colors = designColors(design, { front: imagePalette(front), back: back ? imagePalette(back) : null })
        const name = autoName(colors, bulk.industry, bulk.style) + (legacy ? ` (${legacy})` : '')
        await apiFetch('/bizcard-designs/admin', { method: 'POST', body: { name, category: bulk.category || 'Энгийн', industry: bulk.industry || null, style: bulk.style || null, colors, design, legacy_code: legacy, is_active: false } })
      } catch (e) {
        setMsg({ ok: false, text: `${key}: ${(e as Error).message}` })
      }
    }
    setBusy('')
    setBulk(null)
    setMsg({ ok: true, text: `${n} ноорог загвар үүслээ. Тус бүрийг нээж талбаруудыг тааруулаад «Идэвхтэй» болгоно уу.` })
    load()
  }

  if (edit) return <DesignEditor initial={edit} onClose={(changed) => { setEdit(null); if (changed) load() }} />

  const active = rows.filter((r) => r.is_active).length
  return (
    <div className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Нэрийн хуудасны загвар</h1>
          <p className="mt-1 max-w-3xl text-[13px] text-gray-500">
            Хэрэглэгч сайт дээр (<a className="underline" href="/business-cards" target="_blank" rel="noreferrer">/business-cards</a>) загвар сонгож мэдээллээ бөглөхөд хэвлэлийн PDF автоматаар гарна.
            Загвар = текстгүй дэвсгэр + байрлуулсан талбарууд. Үнэ нь <Link className="underline" href="/admin/site-catalog">«Бүтээгдэхүүн, үнэ, ангилал» → Нэрийн хуудас</Link>-аас.
            {' '}{rows.length} загвар, {active} идэвхтэй · мөн {STARTERS.length} эхлэлийн загвар, дизайнераар хийлгэх {BIZCARD_COUNT} загвар сайтад байна.
          </p>
        </div>
        <div className="flex gap-2">
          <label className={`${btn} cursor-pointer border border-gray-200 bg-white text-gray-700 hover:bg-gray-50`}>
            <Upload className="h-4 w-4" /> Олон дэвсгэр оруулах
            <input type="file" multiple accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => e.target.files?.length && setBulk({ files: [...e.target.files], preset: 'left', tone: 'light', category: 'Энгийн', industry: '', style: 'modern' })} />
          </label>
          <button className={`${btn} bg-blue-600 text-white hover:bg-blue-700`} onClick={() => setEdit(blank())}><Plus className="h-4 w-4" /> Шинэ загвар</button>
        </div>
      </div>

      {msg && <div className={`rounded-xl border p-3 text-[13px] ${msg.ok ? 'border-green-200 bg-green-50 text-green-800' : 'border-red-200 bg-red-50 text-red-700'}`}>{msg.text}</div>}

      {bulk && (
        <div className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/60 p-4 text-[13px]">
          <p className="font-medium text-gray-900">{bulk.files.length} файл сонгосон. «нэр-f / нэр-b» (эсвэл _front/_back) нэртэй бол нүүр, ар хос болно. BP-NC-001 гэх мэт нэртэй бол хуучин загвартай холбогдоно.</p>
          <div className="flex flex-wrap items-center gap-3">
            <label>Бэлдэц <select className={`${inp} w-auto`} value={bulk.preset} onChange={(e) => setBulk({ ...bulk, preset: e.target.value })}>{PRESETS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
            <label>Текст <select className={`${inp} w-auto`} value={bulk.tone} onChange={(e) => setBulk({ ...bulk, tone: e.target.value as 'light' | 'dark' })}><option value="light">Бараан текст (цайвар дэвсгэр)</option><option value="dark">Цагаан текст (бараан дэвсгэр)</option></select></label>
            <label>Салбар <select className={`${inp} w-auto`} value={bulk.industry} onChange={(e) => setBulk({ ...bulk, industry: e.target.value })}><option value="">— Ерөнхий —</option>{INDUSTRIES.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
            <label>Хэв маяг <select className={`${inp} w-auto`} value={bulk.style} onChange={(e) => setBulk({ ...bulk, style: e.target.value })}>{STYLES.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
            <span className="text-gray-500">Өнгө, нэр автоматаар тогтоно</span>
            <button className={`${btn} bg-blue-600 text-white`} disabled={!!busy} onClick={runBulk}>{busy ? <><Loader2 className="h-4 w-4 animate-spin" /> {busy}</> : 'Ноорог үүсгэх'}</button>
            <button className={`${btn} border border-gray-200 bg-white`} disabled={!!busy} onClick={() => setBulk(null)}>Болих</button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-2 p-8 text-gray-500"><Loader2 className="h-4 w-4 animate-spin" /> Ачаалж байна…</div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center text-[13px] text-gray-500">
          Загвар алга. «Шинэ загвар» эсвэл «Олон дэвсгэр оруулах»-аар эхэлнэ үү. Эсвэл эхлэлийн загвараас хуулж эхэлж болно:
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {STARTERS.map((s) => <button key={s.code} className={`${btn} border border-gray-200`} onClick={() => setEdit({ ...blank(), name: s.name, category: s.category, industry: s.industry, style: s.style, design: s.design() })}><Copy className="h-3.5 w-3.5" />{s.name}</button>)}
          </div>
        </div>
      ) : (
        <>
        <div className="flex flex-wrap items-center gap-2 text-[13px]">
          <select className={`${inp} w-auto`} value={lf.industry} onChange={(e) => setLf({ ...lf, industry: e.target.value })}><option value="">Бүх салбар</option><option value="-">Салбаргүй</option>{INDUSTRIES.map((x) => <option key={x.id} value={x.id}>{x.name} ({rows.filter((r) => r.industry === x.id).length})</option>)}</select>
          <select className={`${inp} w-auto`} value={lf.style} onChange={(e) => setLf({ ...lf, style: e.target.value })}><option value="">Бүх хэв маяг</option>{STYLES.map((x) => <option key={x.id} value={x.id}>{x.name} ({rows.filter((r) => r.style === x.id).length})</option>)}</select>
          <select className={`${inp} w-auto`} value={lf.status} onChange={(e) => setLf({ ...lf, status: e.target.value })}><option value="">Бүгд</option><option value="on">Идэвхтэй</option><option value="off">Ноорог</option></select>
        </div>
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {rows.filter((r) => (!lf.industry || (lf.industry === '-' ? !r.industry : r.industry === lf.industry)) && (!lf.style || r.style === lf.style) && (!lf.status || (lf.status === 'on') === r.is_active)).map((r) => (
            <li key={r.id} className={`rounded-xl border bg-white p-3 ${r.is_active ? 'border-gray-200' : 'border-dashed border-gray-300 opacity-80'}`}>
              <button className="block w-full" onClick={() => setEdit(clone(r))}><CardThumb side={r.design.front} /></button>
              <div className="mt-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-medium text-gray-900">{r.name}</div>
                  <div className="text-[11.5px] text-gray-500">{r.code} · {industryName(r.industry) || 'Салбаргүй'}{r.style ? ` · ${styleName(r.style)}` : ''}{r.legacy_code ? ` · ${r.legacy_code}` : ''}</div>
                </div>
                <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10.5px] font-medium ${r.is_active ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-500'}`}>{r.is_active ? 'Идэвхтэй' : 'Ноорог'}</span>
              </div>
              <div className="mt-2 flex gap-1">
                <button className={`${btn} flex-1 justify-center border border-gray-200 py-1.5`} onClick={() => setEdit(clone(r))}>Засах</button>
                <button className={`${btn} border border-gray-200 py-1.5`} title={r.is_active ? 'Нуух' : 'Идэвхжүүлэх'} onClick={() => toggle(r)}>{r.is_active ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
                <button className={`${btn} border border-gray-200 py-1.5`} title="Хуулбар" onClick={() => setEdit({ ...clone(r), id: undefined, code: '', name: `${r.name} (хуулбар)`, is_active: false })}><Copy className="h-4 w-4" /></button>
                <DeleteButton onConfirm={() => remove(r)} />
              </div>
            </li>
          ))}
        </ul>
        </>
      )}
    </div>
  )
}

function DeleteButton({ onConfirm }: { onConfirm: () => void }) {
  const [ask, setAsk] = useState(false)
  return ask
    ? <button className={`${btn} bg-red-600 py-1.5 text-white`} onClick={() => { setAsk(false); onConfirm() }} onBlur={() => setAsk(false)}>Устгах уу?</button>
    : <button className={`${btn} border border-gray-200 py-1.5 text-red-600`} title="Устгах" onClick={() => setAsk(true)}><Trash2 className="h-4 w-4" /></button>
}

/* ---------------- Загвар засварлагч ---------------- */
function DesignEditor({ initial, onClose }: { initial: Draft; onClose: (changed: boolean) => void }) {
  const [d, setD] = useState<Draft>(initial)
  const [sideKey, setSideKey] = useState<'front' | 'back'>('front')
  const [selected, setSelected] = useState<string | null>(null)
  const [sample, setSample] = useState(true)
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [saved, setSaved] = useState(false)
  const data = useMemo(() => (sample ? { ...SAMPLE, logo: undefined } : {}), [sample])

  const design = d.design
  const side = sideKey === 'back' ? design.back : design.front
  const setDesign = (fn: (x: Design) => Design) => setD((o) => ({ ...o, design: fn(o.design) }))
  const setSide = (fn: (s: Side) => Side) => setDesign((x) => (sideKey === 'back' ? { ...x, back: x.back ? fn(x.back) : x.back } : { ...x, front: fn(x.front) }))
  const changeEl = (el: El) => setSide((s) => ({ ...s, els: s.els.map((e) => (e.id === el.id ? el : e)) }))
  const sel = side?.els.find((e) => e.id === selected) || null
  const add = (el: El) => { setSide((s) => ({ ...s, els: [...s.els, el] })); setSelected(el.id) }
  const move = (id: string, dir: -1 | 1) => setSide((s) => {
    const i = s.els.findIndex((e) => e.id === id)
    const j = i + dir
    if (i < 0 || j < 0 || j >= s.els.length) return s
    const els = [...s.els];
    [els[i], els[j]] = [els[j], els[i]]
    return { ...s, els }
  })

  async function onBg(f?: File) {
    if (!f) return
    setBusy('Дэвсгэр хуулж байна…')
    try {
      const url = await uploadFile(f, `bcd-${Date.now()}-${f.name}`)
      setDesign((x) => (sideKey === 'back' ? { ...x, back: { ...(x.back || { bgColor: '#ffffff', els: [] }), bg: url } } : { ...x, front: { ...x.front, bg: url } }))
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }) }
    setBusy('')
  }
  async function onImage(f?: File) {
    if (!f) return
    setBusy('Зураг хуулж байна…')
    try { add({ id: uid(), kind: 'image', src: await uploadFile(f, `bcd-${Date.now()}-${f.name}`), x: 6, y: 6, w: 20, h: 12 }) } catch (e) { setMsg({ ok: false, text: (e as Error).message }) }
    setBusy('')
  }

  async function save(activate?: boolean) {
    setBusy('Хадгалж байна…'); setMsg(null)
    try {
      let thumb = d.thumb_url
      try {
        const { buildThumb } = await import('@/lib/bizcard/pdf')
        const b = await buildThumb(d.design, SAMPLE)
        if (b) thumb = await uploadFile(b, `bcd-thumb-${Date.now()}.jpg`)
      } catch { /* жижиг зураг гараагүй ч хадгална */ }
      const colors = d.colors?.length ? d.colors : detectColors(d.design)
      const body = { name: d.name, category: industryName(d.industry) || d.category, industry: d.industry || null, style: d.style || null, colors, tags: d.tags, design: d.design, thumb_url: thumb, legacy_code: d.legacy_code, sort_order: d.sort_order, is_active: activate ?? d.is_active, ...(d.id ? {} : { code: d.code || undefined }) }
      const r = unwrap<DesignRow>(d.id ? await apiFetch(`/bizcard-designs/admin/${d.id}`, { method: 'PATCH', body }) : await apiFetch('/bizcard-designs/admin', { method: 'POST', body }))
      setD({ ...d, ...r, design: r.design })
      setSaved(true)
      setMsg({ ok: true, text: `Хадгаллаа: ${r.code}${r.is_active ? ' — сайтад харагдаж байна' : ' (ноорог)'}` })
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }) }
    setBusy('')
  }

  return (
    <div className="mx-auto max-w-[1400px] space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button className="inline-flex items-center gap-1 text-[13px] text-gray-600 hover:text-gray-900" onClick={() => onClose(saved)}><ArrowLeft className="h-4 w-4" /> Бүх загвар</button>
        <div className="flex flex-wrap items-center gap-2">
          {d.code && d.is_active && <a className="text-[12.5px] text-blue-700 underline" href={`/business-cards/design?t=${d.code}`} target="_blank" rel="noreferrer">Сайт дээр турших ↗</a>}
          <button className={`${btn} border border-gray-200 bg-white`} disabled={!!busy} onClick={() => save()}><Save className="h-4 w-4" /> Хадгалах</button>
          {!d.is_active && <button className={`${btn} bg-blue-600 text-white`} disabled={!!busy} onClick={() => save(true)}><Check className="h-4 w-4" /> Хадгалаад идэвхжүүлэх</button>}
          {d.is_active && <button className={`${btn} border border-gray-200 bg-white`} disabled={!!busy} onClick={() => save(false)}><EyeOff className="h-4 w-4" /> Сайтаас нуух</button>}
        </div>
      </div>
      {busy && <div className="flex items-center gap-2 text-[13px] text-gray-600"><Loader2 className="h-4 w-4 animate-spin" />{busy}</div>}
      {msg && <div className={`rounded-xl border p-3 text-[13px] ${msg.ok ? 'border-green-200 bg-green-50 text-green-800' : 'border-red-200 bg-red-50 text-red-700'}`}>{msg.text}</div>}

      <div className="grid gap-5 xl:grid-cols-[320px_1fr_300px]">
        {/* Тохиргоо */}
        <aside className="space-y-3 rounded-xl border border-gray-200 bg-white p-4 text-[12.5px] text-gray-600">
          <label className="block">Нэр
            <div className="flex gap-1">
              <input className={inp} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
              <button className="shrink-0 rounded-lg border border-gray-200 px-2 text-[11.5px] hover:bg-gray-50" title="Өнгө, салбараар нэрлэх (Vistaprint маяг)" onClick={() => setD({ ...d, name: autoName(d.colors?.length ? d.colors : detectColors(d.design), d.industry, d.style) })}>Автомат</button>
            </div>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">Код<input className={inp} disabled={!!d.id} placeholder="автомат" value={d.code} onChange={(e) => setD({ ...d, code: e.target.value.toUpperCase() })} /></label>
            <label className="block">Дараалал<input type="number" className={inp} value={d.sort_order} onChange={(e) => setD({ ...d, sort_order: Number(e.target.value) || 0 })} /></label>
          </div>
          <label className="block">Салбар
            <select className={inp} value={d.industry || ''} onChange={(e) => setD({ ...d, industry: e.target.value || null })}>
              <option value="">— Ерөнхий (бүх салбарт) —</option>
              {INDUSTRIES.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </label>
          <label className="block">Хэв маяг
            <select className={inp} value={d.style || ''} onChange={(e) => setD({ ...d, style: e.target.value || null })}>
              <option value="">—</option>
              {STYLES.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </label>
          <div>
            <div className="flex items-center justify-between">Өнгө <button className="text-[11.5px] text-blue-700 underline" onClick={() => setD({ ...d, colors: detectColors(d.design) })}>автоматаар таних</button></div>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {COLORS.map((c) => {
                const on = (d.colors || []).includes(c.id)
                return <button key={c.id} title={c.name} onClick={() => setD({ ...d, colors: on ? (d.colors || []).filter((x) => x !== c.id) : [...(d.colors || []), c.id] })} className={`h-6 w-6 rounded-full border ${on ? 'ring-2 ring-blue-600 ring-offset-1' : 'border-gray-300'}`} style={{ background: c.hex }} />
              })}
            </div>
            <p className="mt-1 text-[11px] text-gray-400">{(d.colors || []).map(colorName).join(', ') || 'Хадгалахад автоматаар танина'}</p>
          </div>
          <label className="block">Хуучин загварын код (BP-NC-…)<input className={inp} placeholder="заавал биш" value={d.legacy_code || ''} onChange={(e) => setD({ ...d, legacy_code: e.target.value.toUpperCase() || null })} /></label>

          <hr />
          <p className="font-medium text-gray-800">Бэлдэц (талбаруудын байрлал)</p>
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => <button key={p.id} className="rounded-full border border-gray-200 px-2.5 py-1 hover:border-blue-500" onClick={() => { setDesign((x) => applyPreset(x, p.id)); setSelected(null) }}>{p.name}</button>)}
          </div>

          <hr />
          <p className="font-medium text-gray-800">{sideKey === 'front' ? 'Нүүр' : 'Ар'} талын дэвсгэр</p>
          {side ? (
            <>
              <label className={`${btn} w-full cursor-pointer justify-center border border-dashed border-gray-300 hover:border-blue-500`}>
                <ImagePlus className="h-4 w-4" /> {side.bg ? 'Дэвсгэр солих' : 'Дэвсгэр зураг оруулах'}
                <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => onBg(e.target.files?.[0])} />
              </label>
              <p className="text-[11.5px] text-gray-500">96×61 мм (тал бүр 3 мм bleed), 300 dpi → 1134×720 px, текстгүй.</p>
              <div className="flex items-center gap-2">Өнгө <input type="color" value={side.bgColor} onChange={(e) => setSide((s) => ({ ...s, bgColor: e.target.value }))} />
                {side.bg && <button className="text-red-600 underline" onClick={() => setSide((s) => ({ ...s, bg: null }))}>зураг хасах</button>}
              </div>
              {sideKey === 'back' && <button className="text-red-600 underline" onClick={() => { setDesign((x) => ({ ...x, back: null })); setSideKey('front') }}>Ар талгүй болгох</button>}
            </>
          ) : (
            <button className={`${btn} border border-gray-200`} onClick={() => setDesign((x) => ({ ...x, back: fromPreset('left').back }))}><Plus className="h-4 w-4" /> Ар тал нэмэх</button>
          )}
        </aside>

        {/* Талбай */}
        <section className="space-y-3 rounded-xl border border-gray-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex rounded-full bg-gray-100 p-1 text-[13px]">
              {(['front', 'back'] as const).map((w) => (
                <button key={w} onClick={() => { setSideKey(w); setSelected(null) }} className={`rounded-full px-4 py-1.5 ${sideKey === w ? 'bg-white font-medium shadow-sm' : 'text-gray-500'}`}>{w === 'front' ? 'Нүүр' : 'Ар'}</button>
              ))}
            </div>
            <label className="flex items-center gap-1.5 text-[12.5px] text-gray-600"><input type="checkbox" checked={sample} onChange={(e) => setSample(e.target.checked)} /> Жишээ мэдээлэл</label>
          </div>
          {side ? (
            <CardCanvas side={side} data={data} selected={selected} onSelect={setSelected} onChange={changeEl} />
          ) : (
            <div className="flex aspect-[96/61] items-center justify-center rounded-md border border-dashed text-[13px] text-gray-500">Ар талгүй загвар</div>
          )}
          {side && (
            <div className="flex flex-wrap gap-1.5 text-[12.5px]">
              <AddText onAdd={(k) => add({ id: uid(), kind: 'text', key: k, text: k === 'custom' ? 'Текст' : undefined, x: 6, y: 20, w: 50, size: 8, font: firstFont(side), weight: 400, color: firstColor(side), align: 'left', icon: FIELDS.find((f) => f.key === k)?.icon || null })} />
              <button className={`${btn} border border-gray-200 py-1.5`} onClick={() => add({ id: uid(), kind: 'logo', x: 6, y: 5, w: 22, h: 10, align: 'left' })}><ImagePlus className="h-3.5 w-3.5" /> Логоны байр</button>
              <button className={`${btn} border border-gray-200 py-1.5`} onClick={() => add({ id: uid(), kind: 'qr', x: 66, y: 32, w: 18, color: '#000000', bg: '#ffffff' })}><QrCode className="h-3.5 w-3.5" /> QR байр</button>
              <button className={`${btn} border border-gray-200 py-1.5`} onClick={() => add({ id: uid(), kind: 'rect', x: 0, y: 50, w: 90, h: 5, color: '#0b5cff' })}><Square className="h-3.5 w-3.5" /> Дөрвөлжин</button>
              <button className={`${btn} border border-gray-200 py-1.5`} onClick={() => add({ id: uid(), kind: 'line', x: 6, y: 28, w: 14, h: 0.5, color: '#0b5cff' })}>— Зураас</button>
              <button className={`${btn} border border-gray-200 py-1.5`} onClick={() => add({ id: uid(), kind: 'stamps', x: 6, y: 20, w: 58, h: 25, count: 10, color: firstColor(side) })}>◯ Тамганы дугуй</button>
              <label className={`${btn} cursor-pointer border border-gray-200 py-1.5`}><Upload className="h-3.5 w-3.5" /> Зураг/дүрс<input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => onImage(e.target.files?.[0])} /></label>
            </div>
          )}
        </section>

        {/* Элементүүд */}
        <aside className="space-y-3">
          {sel && <ElementPanel el={sel} admin onChange={changeEl} onDelete={() => { setSide((s) => ({ ...s, els: s.els.filter((e) => e.id !== sel.id) })); setSelected(null) }} />}
          <div className="rounded-xl border border-gray-200 bg-white">
            <p className="border-b border-gray-100 px-3 py-2 text-[12px] font-semibold text-gray-600">Давхаргууд (дээрээс доош зурагдана)</p>
            <ul className="max-h-[420px] divide-y divide-gray-50 overflow-y-auto text-[12.5px]">
              {side?.els.map((e) => (
                <li key={e.id} className={`flex items-center gap-2 px-3 py-1.5 ${selected === e.id ? 'bg-blue-50' : ''}`}>
                  <button className="flex flex-1 items-center gap-2 text-left" onClick={() => setSelected(e.id)}>
                    {e.kind === 'text' ? <Type className="h-3.5 w-3.5 text-gray-400" /> : <Square className="h-3.5 w-3.5 text-gray-400" />}
                    {e.kind === 'text' ? (e.key === 'custom' ? `«${e.text || ''}»` : fieldLabel(e.key)) : KIND[e.kind]}
                  </button>
                  <button className="text-gray-400 hover:text-gray-700" onClick={() => move(e.id, -1)}>↑</button>
                  <button className="text-gray-400 hover:text-gray-700" onClick={() => move(e.id, 1)}>↓</button>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-[11.5px] leading-5 text-gray-500">Улаан хүрээ — тайралт, цэнхэр тасархай — текст, лого байх ёстой бүс. Хоосон талбар (жишээ нь «Утас 2») хэвлэгдэхгүй.</p>
        </aside>
      </div>
    </div>
  )
}

const firstText = (s: Side) => s.els.find((e): e is TextEl => e.kind === 'text')
const firstFont = (s: Side) => firstText(s)?.font || 'Montserrat'
const firstColor = (s: Side) => firstText(s)?.color || '#1f2937'

function AddText({ onAdd }: { onAdd: (k: FieldKey | 'custom') => void }) {
  return (
    <select className="rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-[12.5px]" value="" onChange={(e) => e.target.value && onAdd(e.target.value as FieldKey | 'custom')}>
      <option value="">+ Текстийн талбар…</option>
      {FIELDS.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
      <option value="custom">Тогтмол текст</option>
    </select>
  )
}


/** Загварын өнгийг дэвсгэр зураг, дүрс, текстээс таних (зураг ачаалагдсан байх) */
function detectColors(d: Design) {
  return designColors(d, { front: imagePalette(d.front.bg), back: imagePalette(d.back?.bg) })
}
