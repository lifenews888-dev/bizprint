'use client'
import { useEffect, useMemo, useState } from 'react'
import { apiFetch } from '@/lib/api'
import { AdminPageHeader } from '@/components/admin/AdminPageHeader'
import { catalog } from '@/lib/pricing'

type Vendor = { id: string; company_name: string; contact_email: string | null; phone: string | null; status: string; accepts_orders: boolean }
type Routing = { types: Record<string, string>; categories: Record<string, string>; cost_rates: Record<string, number> }

/**
 * Түнш үйлдвэрийн хуваарилалт: каталогийн ангилал / төрөл бүр аль үйлдвэрт очихыг заана.
 * Захиалга «Баталгаажсан» болох (эсвэл төлбөр орох) үед мөр бүр энэ дүрмээр үйлдвэрт очиж, үйлдвэрт имэйл явна.
 * Төрлийн дүрэм ангиллын дүрмээс давуу. Дүрэмгүй мөрийг админ гараар ононо.
 */

// Анхны санал: үйлдвэрийн нэрээр таньж бөглөнө (админ хадгалахаас өмнө засна)
const PRESET: Array<{ match: RegExp; types: string[] }> = [
  { match: /монлойс|mloys|monloys/i, types: ['bizcard', 'brochure', 'folder', 'poster', 'menu', 'book', 'letterhead', 'calendar', 'paperbag'] },
  {
    match: /стар|star/i,
    types: ['flagindoor', 'flagoutdoor', 'lflag', 'featherflag', 'tableflag', 'wallflag', 'tablecloth', 'xstand', 'sticker', 'window', 'uvdtf', 'pvcboard', 'idcard', 'keychain'],
  },
  { match: /омагүн|омагун|omagun/i, types: ['banner', 'backdrop', 'lightbox', 'letters', 'acrylic', 'metal', 'doorsign'] },
]

export default function VendorRoutingPage() {
  const [vendors, setVendors] = useState<Vendor[]>([])
  const [routing, setRouting] = useState<Routing>({ types: {}, categories: {}, cost_rates: {} })
  const [saved, setSaved] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => {
    apiFetch<{ routing: Routing; vendors: Vendor[] }>('/admin/vendor-routing')
      .then((d) => {
        setVendors(d.vendors || [])
        const r: Routing = { types: d.routing?.types || {}, categories: d.routing?.categories || {}, cost_rates: d.routing?.cost_rates || {} }
        setRouting(r)
        setSaved(JSON.stringify(r))
      })
      .catch((e) => setMsg({ ok: false, text: e?.message || 'Ачаалж чадсангүй' }))
      .finally(() => setLoading(false))
  }, [])

  const dirty = JSON.stringify(routing) !== saved
  const name = (id?: string) => vendors.find((v) => v.id === id)?.company_name || ''

  const groups = useMemo(
    () => catalog.categories.map((cat) => ({ cat, slug: catalog.categorySlugs[cat], types: catalog.types.filter((t) => t.cat === cat).sort((a, b) => a.sort - b.sort) })),
    [],
  )

  const effective = (typeSlug: string, catSlug: string) => routing.types[typeSlug] || routing.categories[catSlug] || ''
  const counts = useMemo(() => {
    const c: Record<string, number> = {}
    let none = 0
    for (const g of groups) for (const t of g.types) {
      const v = effective(t.slug, g.slug)
      if (v) c[v] = (c[v] || 0) + 1
      else none++
    }
    return { c, none }
  }, [routing, groups]) // eslint-disable-line react-hooks/exhaustive-deps

  const setType = (slug: string, id: string) => setRouting((r) => {
    const types = { ...r.types }
    if (id) types[slug] = id
    else delete types[slug]
    return { ...r, types }
  })
  const setRate = (slug: string, v: string) => setRouting((r) => {
    const cost_rates = { ...r.cost_rates }
    const n = Number(v)
    if (v.trim() && Number.isFinite(n) && n > 0 && n <= 100) cost_rates[slug] = n
    else delete cost_rates[slug]
    return { ...r, cost_rates }
  })
  const setCat = (slug: string, id: string) => setRouting((r) => {
    const categories = { ...r.categories }
    if (id) categories[slug] = id
    else delete categories[slug]
    return { ...r, categories }
  })

  const applyPreset = () => {
    const types: Record<string, string> = { ...routing.types }
    const missing: string[] = []
    for (const p of PRESET) {
      const v = vendors.find((x) => p.match.test(x.company_name || ''))
      if (!v) { missing.push(String(p.match).split('|')[0].replace(/[/^]/g, '')); continue }
      for (const t of p.types) types[t] = v.id
    }
    setRouting((r) => ({ ...r, types }))
    setMsg(missing.length
      ? { ok: false, text: `Санал бөглөгдлөө, гэхдээ эдгээр үйлдвэр бүртгэлгүй байна: ${missing.join(', ')}. «Үйлдвэр, түнш» хэсэгт нэмээд дахин дарна уу.` }
      : { ok: true, text: 'Санал болгох хуваарилалт бөглөгдлөө. Шалгаад «Хадгалах» дарна уу.' })
  }

  const save = async () => {
    setBusy(true)
    setMsg(null)
    try {
      const r = await apiFetch<Routing>('/admin/vendor-routing', { method: 'PUT', body: JSON.stringify(routing), headers: { 'Content-Type': 'application/json' } })
      setRouting(r)
      setSaved(JSON.stringify(r))
      setMsg({ ok: true, text: 'Хадгаллаа. Дараагийн баталгаажсан захиалгаас эхлэн үйлдвэрүүдэд автоматаар очно.' })
    } catch (e: any) {
      setMsg({ ok: false, text: e?.message || 'Хадгалж чадсангүй' })
    } finally {
      setBusy(false)
    }
  }

  const active = vendors.filter((v) => v.accepts_orders)
  const select = (value: string, onChange: (id: string) => void, placeholder: string, muted = false) => (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`w-full rounded-lg border border-border bg-background px-3 py-2 text-sm ${muted && !value ? 'text-muted-foreground' : ''}`}
    >
      <option value="">{placeholder}</option>
      {vendors.map((v) => (
        <option key={v.id} value={v.id}>{v.company_name}{v.accepts_orders ? '' : ' (захиалга авахгүй)'}</option>
      ))}
    </select>
  )

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Үйлдвэрийн хуваарилалт"
        description="Бүтээгдэхүүн бүр аль түнш үйлдвэрт очих, үйлдвэрт үнийн хэдэн хувь төлөхийг заана (% хоосон бол үйлдвэрийн шимтгэлээр). Захиалга баталгаажмагц мөр бүр тохирох үйлдвэрт очиж, имэйл явна."
      >
        <div className="flex gap-2">
          <button onClick={applyPreset} disabled={loading || !vendors.length} className="whitespace-nowrap rounded-full border border-border px-4 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-50">
            Санал болгох тохиргоо
          </button>
          <button onClick={save} disabled={!dirty || busy} className="whitespace-nowrap rounded-full bg-[#D9531F] px-5 py-2 text-sm font-semibold text-white hover:bg-[#B8431A] disabled:opacity-50">
            {busy ? 'Хадгалж байна…' : dirty ? 'Хадгалах' : 'Хадгалагдсан'}
          </button>
        </div>
      </AdminPageHeader>

      {msg && (
        <div className={`rounded-xl px-4 py-3 text-sm ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`}>{msg.text}</div>
      )}

      {!loading && (
        <div className="flex flex-wrap gap-2">
          {active.map((v) => (
            <span key={v.id} className="rounded-full bg-[#D9531F]/10 px-3 py-1 text-xs font-semibold text-[#B8431A]">
              {v.company_name}: {counts.c[v.id] || 0} төрөл{!v.contact_email ? ' · имэйлгүй' : ''}
            </span>
          ))}
          <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">Гараар: {counts.none} төрөл</span>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-muted-foreground">Ачаалж байна…</p>
      ) : !vendors.length ? (
        <p className="text-sm text-muted-foreground">Үйлдвэр бүртгэлгүй байна. Эхлээд «Үйлдвэр, түнш» хэсэгт үйлдвэрүүдээ нэмнэ үү.</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {groups.map((g) => (
            <section key={g.slug} className="rounded-2xl border border-border bg-card p-4">
              <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="text-base font-bold">{g.cat}</h2>
                <div className="sm:w-60">{select(routing.categories[g.slug] || '', (id) => setCat(g.slug, id), 'Ангиллаар: гараар', true)}</div>
              </div>
              <ul className="divide-y divide-border">
                {g.types.map((t) => {
                  const own = routing.types[t.slug] || ''
                  const inherited = !own && routing.categories[g.slug] ? name(routing.categories[g.slug]) : ''
                  return (
                    <li key={t.slug} className="flex flex-col gap-1.5 py-2 sm:flex-row sm:items-center sm:justify-between">
                      <span className="text-sm">{t.name}</span>
                      <div className="flex gap-2 sm:w-80">
                        <div className="flex-1">{select(own, (id) => setType(t.slug, id), inherited ? `Ангиллаас: ${inherited}` : 'Гараар оноох', true)}</div>
                        <label className="flex w-20 shrink-0 items-center rounded-lg border border-border bg-background px-2" title="Үйлдвэрийн үнэ — үйлчлүүлэгчийн үнийн хувь. Хоосон бол үйлдвэрийн шимтгэлээр.">
                          <input inputMode="numeric" value={routing.cost_rates[t.slug] ?? ''} onChange={(e) => setRate(t.slug, e.target.value.replace(/[^\d.]/g, ''))}
                            placeholder="—" aria-label={`${t.name}: үйлдвэрийн үнэ, %`} className="w-full bg-transparent py-2 text-right text-sm outline-none" />
                          <span className="pl-1 text-xs text-muted-foreground">%</span>
                        </label>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      <div className="sticky bottom-3 z-30 rounded-2xl border border-border bg-background/95 px-4 py-3 shadow-lg backdrop-blur">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-muted-foreground">{dirty ? 'Хадгалаагүй өөрчлөлт байна' : 'Хадгалагдсан'}</span>
          <button onClick={save} disabled={!dirty || busy} className="rounded-full bg-[#D9531F] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#B8431A] disabled:opacity-50">
            {busy ? 'Хадгалж байна…' : 'Хадгалах'}
          </button>
        </div>
      </div>
    </div>
  )
}
