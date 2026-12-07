'use client'
import { Suspense, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { apiFetch } from '@/lib/api'
import { AdminPageHeader } from '@/components/admin/AdminPageHeader'
import {
  SERVICES, STATUS, PRODUCT_SERVICES, mergeSeed, partnershipLetter, mailto, mapsLink,
  type Partner, type Service, type Status,
} from '@/lib/partners/directory'

/**
 * Хамтрагч хайх, албан бичиг — хэвлэх үйлдвэр, дараах ажил, цаас, савлагааны газрууд.
 * Өгөгдөл: /settings → partners_directory (JSON). Зөвхөн админ.
 * «Албан бичиг» товч нь имэйлийн ноорог нээнэ — илгээхийг админ өөрөө шийднэ.
 */

const KEY = 'partners_directory'
const btn = 'inline-flex items-center justify-center rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition disabled:opacity-50'
const inp = 'w-full rounded-xl border border-border bg-background px-3 py-2 text-sm'
const today = () => new Date().toISOString().slice(0, 10)
const uid = () => `p${Date.now().toString(36)}`

export default function PartnersPage() {
  return <Suspense><PartnersInner /></Suspense>
}

function PartnersInner() {
  const sp = useSearchParams()
  const product = sp.get('product') || ''
  const [list, setList] = useState<Partner[]>([])
  const [loaded, setLoaded] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [msg, setMsg] = useState('')
  const [service, setService] = useState<Service | ''>((sp.get('service') as Service) || '')
  const [status, setStatus] = useState<Status | ''>('')
  const [q, setQ] = useState('')
  const [sel, setSel] = useState<Set<string>>(new Set())
  const [letterFor, setLetterFor] = useState<Partner[] | null>(null)
  const [edit, setEdit] = useState<Partner | null>(null)

  useEffect(() => {
    apiFetch<Record<string, string>>('/settings')
      .then((all) => {
        let saved: Partner[] | null = null
        try { saved = all?.[KEY] ? JSON.parse(all[KEY]) : null } catch { saved = null }
        setList(mergeSeed(saved))
        if (!saved) setDirty(true)
      })
      .catch(() => { setList(mergeSeed(null)); setMsg('Хадгалсан жагсаалтыг уншиж чадсангүй — анхны жагсаалтыг харуулж байна') })
      .finally(() => setLoaded(true))
  }, [])

  const productServices = product ? PRODUCT_SERVICES[product] || [] : []
  const shown = useMemo(() => list.filter((p) =>
    (!service || p.services.includes(service)) &&
    (!productServices.length || p.services.some((s) => productServices.includes(s))) &&
    (!status || p.status === status) &&
    (!q || `${p.name} ${p.about || ''} ${(p.phones || []).join(' ')} ${p.email || ''}`.toLowerCase().includes(q.toLowerCase())),
  ), [list, service, status, q, productServices])

  const patch = (id: string, f: (p: Partner) => Partner) => { setList((l) => l.map((p) => (p.id === id ? f(p) : p))); setDirty(true) }
  const save = async () => {
    setMsg('Хадгалж байна…')
    try {
      await apiFetch('/settings', { method: 'POST', body: { key: KEY, value: JSON.stringify(list), type: 'json', label: 'Хэвлэлийн хамтрагчдын жагсаалт' } })
      setDirty(false); setMsg('Хадгаллаа')
    } catch (e) { setMsg(`Хадгалж чадсангүй: ${(e as Error).message}`) }
  }
  const counts = useMemo(() => Object.fromEntries(Object.keys(STATUS).map((s) => [s, list.filter((p) => p.status === s).length])), [list])

  const selected = list.filter((p) => sel.has(p.id))
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })

  return (
    <div className="mx-auto max-w-[1200px]">
      <AdminPageHeader title="Хамтрагч хайх, албан бичиг" description="Хэвлэх үйлдвэр, дараах ажил (нугалаа, лак, тигел, эмбосс, хавтаслалт), цаас, савлагааны газрууд. Эх сурвалж бүр холбоостой.">
        <button className={`${btn} border border-border`} onClick={() => setEdit({ id: uid(), name: '', services: [], status: 'new' })}>+ Шинэ газар</button>
        <button className={`${btn} bg-[#D9531F] text-white`} disabled={!dirty} onClick={save}>Хадгалах</button>
      </AdminPageHeader>
      {msg && <p className="mb-3 text-sm text-muted-foreground">{msg}</p>}

      {product && (
        <div className="mb-4 rounded-xl border border-[#D9531F]/30 bg-[#D9531F]/5 px-4 py-3 text-sm">
          <b>/{product}</b> бүтээгдэхүүнд хэрэгтэй: {productServices.map((s) => SERVICES[s]).join(', ') || '—'}.{' '}
          <a href="/admin/partners" className="underline">Бүгдийг харах</a>
        </div>
      )}

      <div className="mb-4 flex flex-wrap gap-2">
        {(Object.keys(STATUS) as Status[]).map((s) => (
          <button key={s} onClick={() => setStatus(status === s ? '' : s)} className={`${btn} ${status === s ? 'ring-2 ring-[#D9531F]' : ''} ${STATUS[s][1]}`}>
            {STATUS[s][0]} · {counts[s] || 0}
          </button>
        ))}
      </div>

      <div className="mb-4 grid gap-2 sm:grid-cols-[1fr_260px]">
        <input className={inp} placeholder="Нэр, утас, имэйлээр хайх" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className={inp} value={service} onChange={(e) => setService(e.target.value as Service | '')}>
          <option value="">Бүх үйлчилгээ</option>
          {(Object.keys(SERVICES) as Service[]).map((s) => <option key={s} value={s}>{SERVICES[s]}</option>)}
        </select>
      </div>

      {selected.length > 0 && (
        <div className="sticky top-2 z-10 mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-white px-4 py-2.5 shadow-sm">
          <span className="text-sm">{selected.length} газар сонгосон · имэйлтэй нь {selected.filter((p) => p.email).length}</span>
          <button className={`${btn} bg-[#D9531F] text-white`} onClick={() => setLetterFor(selected)}>Албан бичиг бэлтгэх</button>
          <button className={`${btn} border border-border`} onClick={() => setSel(new Set())}>Цуцлах</button>
        </div>
      )}

      {!loaded ? <p className="text-sm text-muted-foreground">Ачаалж байна…</p> : (
        <div className="overflow-hidden rounded-2xl border border-border bg-white">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-[12px] uppercase tracking-wide text-gray-500">
              <tr><th className="w-8 px-3 py-2"><input type="checkbox" checked={shown.length > 0 && shown.every((p) => sel.has(p.id))} onChange={(e) => setSel(e.target.checked ? new Set(shown.map((p) => p.id)) : new Set())} /></th><th className="px-3 py-2">Байгууллага</th><th className="px-3 py-2">Холбоо барих</th><th className="px-3 py-2">Төлөв</th><th className="px-3 py-2"></th></tr>
            </thead>
            <tbody>
              {shown.map((p) => (
                <tr key={p.id} className="border-t border-border align-top">
                  <td className="px-3 py-3"><input type="checkbox" checked={sel.has(p.id)} onChange={() => toggle(p.id)} /></td>
                  <td className="px-3 py-3">
                    <b className="block">{p.name}</b>
                    <div className="mt-1 flex flex-wrap gap-1">{p.services.map((s) => <span key={s} className={`rounded-full px-2 py-0.5 text-[11px] ${productServices.includes(s) || service === s ? 'bg-[#D9531F]/10 text-[#B8431A]' : 'bg-gray-100 text-gray-600'}`}>{SERVICES[s]}</span>)}</div>
                    {p.about && <p className="mt-1.5 max-w-[460px] text-[12.5px] text-gray-600">{p.about}</p>}
                    {p.note && <p className="mt-1 max-w-[460px] rounded-lg bg-amber-50 px-2 py-1 text-[12.5px] text-amber-900">Тэмдэглэл: {p.note}</p>}
                    {p.source && <a href={p.source.startsWith('http') ? p.source : undefined} target="_blank" rel="noreferrer" className="mt-1 block text-[11.5px] text-gray-400 underline">Эх сурвалж: {p.source.replace(/^https?:\/\//, '').slice(0, 70)}</a>}
                  </td>
                  <td className="px-3 py-3 text-[13px]">
                    {(p.phones || []).map((t) => <a key={t} href={`tel:${t.replace(/\D/g, '')}`} className="block hover:underline">{t}</a>)}
                    {p.email && <a href={`mailto:${p.email}`} className="block text-blue-700 hover:underline">{p.email}</a>}
                    <div className="mt-1 flex flex-wrap gap-2 text-[12px]">
                      {p.website && <a href={p.website} target="_blank" rel="noreferrer" className="text-blue-700 underline">Вэб</a>}
                      {p.facebook && <a href={p.facebook} target="_blank" rel="noreferrer" className="text-blue-700 underline">Facebook</a>}
                      <a href={mapsLink(p.name)} target="_blank" rel="noreferrer" className="text-blue-700 underline">Газрын зураг</a>
                    </div>
                    {p.address && <p className="mt-1 max-w-[260px] text-[12px] text-gray-500">{p.address}</p>}
                  </td>
                  <td className="px-3 py-3">
                    <select value={p.status} onChange={(e) => patch(p.id, (x) => ({ ...x, status: e.target.value as Status, log: [...(x.log || []), { at: today(), text: `Төлөв: ${STATUS[e.target.value as Status][0]}` }] }))} className={`rounded-full border-0 px-2 py-1 text-[12px] ${STATUS[p.status][1]}`}>
                      {(Object.keys(STATUS) as Status[]).map((s) => <option key={s} value={s}>{STATUS[s][0]}</option>)}
                    </select>
                    {p.log?.length ? <p className="mt-1 text-[11.5px] text-gray-500">{p.log[p.log.length - 1].at}: {p.log[p.log.length - 1].text}</p> : null}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right">
                    <button className={`${btn} bg-[#D9531F] text-white`} onClick={() => setLetterFor([p])}>Албан бичиг</button>
                    <button className={`${btn} ml-1 border border-border`} onClick={() => setEdit(p)}>Засах</button>
                  </td>
                </tr>
              ))}
              {!shown.length && <tr><td colSpan={5} className="px-4 py-8 text-center text-sm text-muted-foreground">Энэ шүүлтэд газар алга</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {letterFor && (
        <LetterModal partners={letterFor} focus={productServices.length ? productServices : service ? [service] : undefined}
          onClose={() => setLetterFor(null)}
          onSent={(ids) => { setList((l) => l.map((p) => ids.includes(p.id) ? { ...p, status: p.status === 'new' || p.status === 'incomplete' ? 'letter_sent' : p.status, log: [...(p.log || []), { at: today(), text: 'Албан бичгийн имэйл нээсэн' }] } : p)); setDirty(true); setSel(new Set()) }} />
      )}
      {edit && (
        <EditModal p={edit} onClose={() => setEdit(null)} onSave={(np) => { setList((l) => l.some((x) => x.id === np.id) ? l.map((x) => (x.id === np.id ? np : x)) : [np, ...l]); setDirty(true); setEdit(null) }}
          onDelete={(id) => { if (window.confirm('Жагсаалтаас хасах уу?')) { setList((l) => l.filter((x) => x.id !== id)); setDirty(true); setEdit(null) } }} />
      )}
    </div>
  )
}

function LetterModal({ partners, focus, onClose, onSent }: { partners: Partner[]; focus?: Service[]; onClose: () => void; onSent: (ids: string[]) => void }) {
  const one = partners.length === 1
  const base = partnershipLetter(one ? partners[0] : { name: 'Танай байгууллага', services: focus?.length ? focus : Array.from(new Set(partners.flatMap((p) => p.services))) }, focus)
  const [subject, setSubject] = useState(base.subject)
  const [body, setBody] = useState(base.body)
  const withMail = partners.filter((p) => p.email)
  const noMail = partners.filter((p) => !p.email)
  const [copied, setCopied] = useState(false)
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-[760px] overflow-auto rounded-2xl bg-white p-5" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between"><b className="text-lg">Хамтран ажиллах албан бичиг</b><button onClick={onClose} aria-label="Хаах" className="text-xl">✕</button></div>
        <p className="mb-2 text-[13px] text-gray-600">Хүлээн авагч: {partners.map((p) => p.name).join(', ')}</p>
        <input className={`${inp} mb-2`} value={subject} onChange={(e) => setSubject(e.target.value)} />
        <textarea className={`${inp} h-[380px] font-[inherit] leading-relaxed`} value={body} onChange={(e) => setBody(e.target.value)} />
        {noMail.length > 0 && <p className="mt-2 text-[12.5px] text-amber-700">Имэйлгүй: {noMail.map((p) => p.name).join(', ')} — текстийг хуулж Facebook, утсаар илгээнэ үү.</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          {withMail.length > 0 && (
            <a className={`${btn} bg-[#D9531F] text-white`} href={mailto(withMail.map((p) => p.email!), subject, body, withMail.length > 1)} onClick={() => onSent(withMail.map((p) => p.id))}>
              {withMail.length > 1 ? `Имэйлээр нээх (${withMail.length}, нууц хуулбараар)` : 'Имэйлээр нээх'}
            </a>
          )}
          <button className={`${btn} border border-border`} onClick={() => { navigator.clipboard?.writeText(`${subject}\n\n${body}`).then(() => setCopied(true)).catch(() => {}) }}>{copied ? 'Хуулсан' : 'Текст хуулах'}</button>
          <button className={`${btn} border border-border`} onClick={() => {
            const w = window.open('', '_blank'); if (!w) return
            w.document.write(`<html><head><title>${subject}</title><style>body{font:12pt/1.6 'Times New Roman',serif;max-width:170mm;margin:25mm auto;white-space:pre-wrap}</style></head><body>${body.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</body></html>`)
            w.document.close(); w.print()
          }}>Хэвлэх / PDF</button>
          {noMail.length > 0 && <button className={`${btn} border border-border`} onClick={() => { onSent(noMail.map((p) => p.id)); onClose() }}>Имэйлгүйд илгээснээр тэмдэглэх</button>}
        </div>
        <p className="mt-3 text-[12px] text-gray-500">Имэйл таны шуудангийн программд ноорог болж нээгдэнэ — илгээх товчийг та өөрөө дарна. Нээсэн газрын төлөв «Албан бичиг явуулсан» болно (Хадгалах дарна уу).</p>
      </div>
    </div>
  )
}

function EditModal({ p, onClose, onSave, onDelete }: { p: Partner; onClose: () => void; onSave: (p: Partner) => void; onDelete: (id: string) => void }) {
  const [x, setX] = useState<Partner>(p)
  const set = <K extends keyof Partner>(k: K, v: Partner[K]) => setX((o) => ({ ...o, [k]: v }))
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-[640px] overflow-auto rounded-2xl bg-white p-5" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between"><b className="text-lg">{p.name || 'Шинэ газар'}</b><button onClick={onClose} aria-label="Хаах" className="text-xl">✕</button></div>
        <div className="grid gap-2.5">
          <label className="text-[13px]">Нэр<input className={inp} value={x.name} onChange={(e) => set('name', e.target.value)} /></label>
          <label className="text-[13px]">Утас (таслалаар)<input className={inp} value={(x.phones || []).join(', ')} onChange={(e) => set('phones', e.target.value.split(',').map((s) => s.trim()).filter(Boolean))} /></label>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <label className="text-[13px]">Имэйл<input className={inp} value={x.email || ''} onChange={(e) => set('email', e.target.value.trim() || undefined)} /></label>
            <label className="text-[13px]">Вэб<input className={inp} value={x.website || ''} onChange={(e) => set('website', e.target.value.trim() || undefined)} /></label>
          </div>
          <label className="text-[13px]">Facebook / Instagram<input className={inp} value={x.facebook || ''} onChange={(e) => set('facebook', e.target.value.trim() || undefined)} /></label>
          <label className="text-[13px]">Хаяг<input className={inp} value={x.address || ''} onChange={(e) => set('address', e.target.value || undefined)} /></label>
          <label className="text-[13px]">Танилцуулга<textarea rows={2} className={inp} value={x.about || ''} onChange={(e) => set('about', e.target.value || undefined)} /></label>
          <label className="text-[13px]">Үнэ, нөхцөлийн тэмдэглэл<textarea rows={3} className={inp} value={x.note || ''} onChange={(e) => set('note', e.target.value || undefined)} placeholder="Ж: нугалаа А4 1000ш — ..., хөнгөлөлт 10%" /></label>
          <label className="text-[13px]">Эх сурвалж<input className={inp} value={x.source || ''} onChange={(e) => set('source', e.target.value || undefined)} /></label>
          <div className="text-[13px]">Үйлчилгээ
            <div className="mt-1 flex flex-wrap gap-1.5">
              {(Object.keys(SERVICES) as Service[]).map((s) => (
                <label key={s} className={`cursor-pointer rounded-full border px-2.5 py-1 text-[12px] ${x.services.includes(s) ? 'border-[#D9531F] bg-[#D9531F]/10' : 'border-border'}`}>
                  <input type="checkbox" className="hidden" checked={x.services.includes(s)} onChange={(e) => set('services', e.target.checked ? [...x.services, s] : x.services.filter((y) => y !== s))} />{SERVICES[s]}
                </label>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-4 flex justify-between">
          <button className={`${btn} text-red-600 hover:bg-red-50`} onClick={() => onDelete(x.id)}>Хасах</button>
          <button className={`${btn} bg-[#D9531F] text-white`} disabled={!x.name.trim()} onClick={() => onSave({ ...x, name: x.name.trim() })}>Болсон</button>
        </div>
      </div>
    </div>
  )
}
