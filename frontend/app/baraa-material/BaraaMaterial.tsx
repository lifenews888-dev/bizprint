'use client'
import { useEffect, useMemo, useState } from 'react'
import { Clock, PackageSearch, Search, Truck } from 'lucide-react'
import { apiFetch } from '@/lib/api'

/** «Захиалгаар нийлүүлнэ» — импортын бараа материал (нийлүүлэгч, ¥ үнэ харагдахгүй) */
type Item = { id: string; code: string; section: string; grp: string; grp_note?: string; name_mn: string; usage?: string; unit: string; image?: string; image2?: string; price_mnt: number | null }
type Data = { lead_days: string; priced: boolean; sections: { name: string; count: number }[]; items: Item[] }

const money = (n: number) => `${n.toLocaleString('en-US')}₮`
const inp = 'w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-base'

export default function BaraaMaterial() {
  const [data, setData] = useState<Data | null>(null)
  const [err, setErr] = useState('')
  const [q, setQ] = useState('')
  const [section, setSection] = useState('')
  const [form, setForm] = useState<{ item: Item; qty: string; name: string; phone: string; note: string } | null>(null)
  const [sent, setSent] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    apiFetch<Data>('/sourcing', { auth: false }).then(setData).catch(() => setErr('Бараа ачаалж чадсангүй. Түр хүлээгээд дахин оролдоно уу.'))
  }, [])

  const groups = useMemo(() => {
    const s = q.trim().toLowerCase()
    const m = new Map<string, { section: string; grp: string; note?: string; image?: string; image2?: string; usage?: string; items: Item[] }>()
    for (const it of data?.items || []) {
      if (section && it.section !== section) continue
      if (s && !`${it.grp} ${it.name_mn} ${it.section}`.toLowerCase().includes(s)) continue
      const k = `${it.section}|${it.grp}`
      if (!m.has(k)) m.set(k, { section: it.section, grp: it.grp, note: it.grp_note, image: it.image, image2: it.image2, usage: it.usage, items: [] })
      m.get(k)!.items.push(it)
    }
    return [...m.values()]
  }, [data, q, section])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form) return
    setBusy(true); setErr('')
    try {
      await apiFetch('/sourcing/request', { method: 'POST', auth: false, body: JSON.stringify({ item_id: form.item.id, qty: Number(form.qty) || 1, customer_name: form.name, customer_phone: form.phone, note: form.note }) })
      setSent(`${form.item.name_mn} — хүсэлт хүлээн авлаа. Манай менежер тантай холбогдож үнэ, хугацааг баталгаажуулна.`)
      setForm(null)
    } catch (e: any) { setErr(e?.message || 'Илгээж чадсангүй') } finally { setBusy(false) }
  }

  return (
    <main className="min-h-screen bg-[#F7F7F5] text-gray-900">
      <section className="bg-white">
        <div className="mx-auto max-w-6xl px-4 py-10 md:py-14">
          <p className="text-sm font-semibold text-[#D9531F]">Бараа материал</p>
          <h1 className="mt-2 max-w-3xl text-3xl font-bold leading-tight md:text-5xl">Хэвлэл, хаяг рекламын бүх бараа материалыг захиалгаар нийлүүлнэ</h1>
          <p className="mt-4 max-w-2xl text-lg text-gray-600">Стенд, тугны иш, суурь, баннер, наалт, хавтан, бэх, тоног төхөөрөмж — үйлдвэрээс шууд захиалж, Улаанбаатарт хүргэнэ.</p>
          <div className="mt-6 flex flex-wrap gap-x-8 gap-y-3 text-sm text-gray-700">
            <span className="inline-flex items-center gap-2"><PackageSearch className="h-5 w-5 text-[#D9531F]" />{data ? data.items.length : '…'} нэр төрлийн бараа</span>
            <span className="inline-flex items-center gap-2"><Clock className="h-5 w-5 text-[#D9531F]" />Хүргэлт {data?.lead_days || '14–25 хоног'}</span>
            <span className="inline-flex items-center gap-2"><Truck className="h-5 w-5 text-[#D9531F]" />Карго, гаальтай нь</span>
          </div>
        </div>
      </section>

      <div className="sticky top-0 z-10 border-b border-gray-200 bg-[#F7F7F5]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-3 md:flex-row">
          <label className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Бараа хайх: роллап, усан суурь, бэх…" className={`${inp} pl-10`} />
          </label>
          <select value={section} onChange={(e) => setSection(e.target.value)} className={`${inp} md:w-72`}>
            <option value="">Бүх бүлэг</option>
            {data?.sections.map((s) => <option key={s.name} value={s.name}>{s.name} ({s.count})</option>)}
          </select>
        </div>
      </div>

      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
        {sent && <div className="rounded-2xl bg-emerald-50 px-5 py-4 text-emerald-900">{sent}</div>}
        {err && <div className="rounded-2xl bg-red-50 px-5 py-4 text-red-800">{err}</div>}
        {!data && !err && <p className="py-16 text-center text-gray-500">Ачаалж байна…</p>}
        {groups.map((g) => (
          <article key={`${g.section}|${g.grp}`} className="overflow-hidden rounded-3xl border border-gray-200 bg-white">
            <header className="px-5 pt-5">
              <p className="text-xs font-semibold text-[#D9531F]">{g.section}</p>
              <h2 className="mt-1 text-2xl font-bold">{g.grp}</h2>
            </header>
            {[g.image, g.image2].filter(Boolean).map((src) => <img key={src} src={src} alt={g.grp} loading="lazy" className="mt-4 block w-full border-y border-gray-100" />)}
            <ul className="divide-y divide-gray-100">
              {g.items.map((it) => (
                <li key={it.id} className="flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <span>{it.name_mn}</span>
                  <span className="flex items-center gap-3">
                    <span className="whitespace-nowrap font-bold">{it.price_mnt != null ? <>{money(it.price_mnt)}<span className="text-sm font-normal text-gray-500"> /{it.unit}</span></> : <span className="text-sm font-medium text-gray-500">Үнийн санал авах</span>}</span>
                    <button onClick={() => { setSent(''); setForm({ item: it, qty: '1', name: '', phone: '', note: '' }) }} className="min-h-[44px] whitespace-nowrap rounded-full bg-[#D9531F] px-4 py-2 text-sm font-semibold text-white">Захиалгаар авах</button>
                  </span>
                </li>
              ))}
            </ul>
            {(g.usage || g.note) && (
              <details className="border-t border-gray-100 px-5 py-4">
                <summary className="cursor-pointer font-semibold">Хэрэглэх арга, анхаарах зүйл</summary>
                {g.usage && <p className="mt-2 text-gray-700">{g.usage}</p>}
                {g.note && <p className="mt-2 text-sm text-gray-500">{g.note}</p>}
              </details>
            )}
          </article>
        ))}
        {data && !groups.length && <p className="py-16 text-center text-gray-500">Илэрц олдсонгүй. Өөр үгээр хайгаарай.</p>}
      </div>

      {form && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onClick={() => setForm(null)}>
          <form onSubmit={submit} className="w-full max-w-md space-y-3 rounded-t-3xl bg-white p-5 sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-xl font-bold">Захиалгаар авах</h3>
            <p className="text-sm text-gray-600">{form.item.grp} — {form.item.name_mn}</p>
            <label className="block text-sm font-medium">Тоо хэмжээ ({form.item.unit})<input type="number" min={1} value={form.qty} onChange={(e) => setForm({ ...form, qty: e.target.value })} className={inp} required /></label>
            <label className="block text-sm font-medium">Таны нэр<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inp} required /></label>
            <label className="block text-sm font-medium">Утас<input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inp} required /></label>
            <label className="block text-sm font-medium">Тайлбар (хэмжээ, өнгө)<textarea value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} rows={2} className={inp} /></label>
            <p className="text-xs text-gray-500">Хүсэлт илгээсний дараа менежер холбогдож эцсийн үнэ, хугацааг баталгаажуулна.</p>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setForm(null)} className="min-h-[44px] rounded-full border border-gray-300 px-4">Болих</button>
              <button disabled={busy} className="min-h-[44px] rounded-full bg-[#D9531F] px-5 font-semibold text-white disabled:opacity-50">{busy ? 'Илгээж байна…' : 'Хүсэлт илгээх'}</button>
            </div>
          </form>
        </div>
      )}
    </main>
  )
}
